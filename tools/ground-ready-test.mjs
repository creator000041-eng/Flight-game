// The actual choice of quadtree leaves must make groundReady attainable,
// even with every tile resident at Low detail and exact negative boundaries.
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';
const base=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
const read=(p,b)=>b?execFileSync('git',['show',b+':'+p],{encoding:'utf8',maxBuffer:10e6}):fs.readFileSync(p,'utf8');
function makeContext(ref){
 const frame=read('src/core/frame.js',ref),startup=read('src/core/startup.js',ref),stream=read('src/render/streaming.js',ref),ground=read('src/render/ground-streaming.js',ref),bundle=read('dist/game.js',ref),prefix='const WORKER_CODE=';
 const worker=JSON.parse(bundle.split('\n').find(l=>l.startsWith(prefix)).slice(prefix.length,-1));
 const ctx=vm.createContext({assert});
 vm.runInContext(worker+'\nconst SIZE=960,cfg={quality:0,groundDetail:0,adaptive:0};\n'+startup.slice(startup.indexOf('function runwayApproachTile'),startup.indexOf('const initialTiles'))+stream.slice(stream.indexOf('function terrainDetailReach'))+ground.slice(ground.indexOf('function groundReady('),ground.indexOf('function groundBlocked('))+`
 let lodX=0,lodZ=0,grounded=true,landingApproach=false,swim=false,photo=null,zoomLOD=1,localVillage=null,tick=1,realDt=.016,active=true,groundLeaves=new Map(),pos=[0,0,0];
 const chunks=new Map(),onGround=()=>grounded&&!landingApproach,renderScale=1,groundRenderScale=1;
 function node(x,z,size){return terrainNode(x,z,size,lodX,lodZ);}
 let withheld=null;
 function ready(tile){if(tile.k===withheld)return false;let m=chunks.get(tile.k);if(!m){m={id:tile.k,size:tile.size,x0:tile.x*tile.size,z0:tile.z*tile.size,segments:tile.segments,used:tick};chunks.set(tile.k,m);}return true;}
 function visible(tile){return tile.dist<Math.max(95,tile.size*.72)||tile.dist<tile.size*2.8+1000;}
 function select(x,z,q,g,options={}){
  lodX=x;lodZ=z;pos=[x,0,z];cfg.quality=q;cfg.groundDetail=g;grounded=options.grounded!==false;landingApproach=!!options.landing;swim=!!options.swim;photo=options.photo?{}:null;localVillage=null;
  chunks.clear();tick++;withheld=options.withheld||null;
  let nextGroundLeaves=new Map(),groundVisible=[];
 `+frame.slice(frame.indexOf('let terrainLeaves=[];'),frame.indexOf('\nlet roots='))+`
  const root=15360,rx=Math.floor(x/root),rz=Math.floor(z/root),roots=[];
  for(let j=rz-1;j<=rz+1;j++)for(let i=rx-1;i<=rx+1;i++)roots.push(node(i,j,root));
  roots.sort((a,b)=>a.dist-b.dist);for(const t of roots)visit(t,true);
  groundLeaves=nextGroundLeaves;
  return {ready:groundReady(),leaves:terrainLeaves.map(({m,mask})=>[m.id,mask]),keys:[...groundLeaves.keys()]};
 }
 const positions=[];
 // 960 m corner and 240 m interior boundary, both signs. Include the
 // exact half-open edge, +/- one ulp-scale perturbation, and safe offsets.
 for(const [X,Z] of [[192000,192000],[-192000,-192000],[192240,-192240]])for(const dx of [-18.000001,-18,-17.999999,-12,-7.5,-1,0,1,7.5,12,17.999999,18,18.000001])for(const dz of [-18,-12,-1,0,1,12,18])positions.push([X+dx,Z+dz]);
 function all(){const records=[];for(let q=0;q<3;q++)for(let g=0;g<3;g++)for(const [x,z] of positions){const r=select(x,z,q,g);records.push({x,z,q,g,...r});}return records;}
 function other(){const out=[];for(let q=0;q<3;q++)for(let g=0;g<3;g++)for(const [x,z] of positions.filter((_,i)=>i%25===0))for(const opt of [{grounded:false},{photo:true},{swim:true},{landing:true}])out.push(select(x,z,q,g,opt));return out;}
 `,ctx);return ctx;
}
const now=makeContext(),old=base?makeContext(base):null;
const results=vm.runInContext('all()',now),before=old?vm.runInContext('all()',old):null;
const failures=results.filter(r=>!r.ready);
if(before){const failed=before.filter(r=>!r.ready);assert.ok(failed.length>0,'baseline must reproduce ground-ready starvation');console.log('Original fully resident but not ready:',{count:failed.length,examples:failed.slice(0,3).map(({x,z,q,g,keys})=>({x,z,q,g,near:keys.filter(k=>k.endsWith(',60')).slice(0,8)}))});}
console.log('Ground-ready boundary coverage:',{cases:results.length,failures:failures.length,first:failures[0]&&{x:failures[0].x,z:failures[0].z,q:failures[0].q,g:failures[0].g}});
assert.equal(failures.length,0,'all required local 60m leaves selected');
if(before){
 let changed=0,extra=0,maxExtra=0,extraTriangles=0,maxExtraTriangles=0;
 const triangles=r=>r.leaves.reduce((n,[id])=>{const S=Number(id.split(',')[3]);return n+2*S*S+8*S;},0);
 for(let i=0;i<results.length;i++){
  const a=results[i],b=before[i];const current=new Set(a.leaves.map(v=>v[0]));
  const removed=b.leaves.filter(v=>!current.has(v[0]));if(removed.length)changed++;
  extra+=a.leaves.length-b.leaves.length;maxExtra=Math.max(maxExtra,a.leaves.length-b.leaves.length);const delta=triangles(a)-triangles(b);extraTriangles+=delta;maxExtraTriangles=Math.max(maxExtraTriangles,delta);
  for(const [id] of removed){const [x,z,size]=id.split(',').map(Number);assert.ok(size>60&&x*size<=a.x+18&&(x+1)*size>a.x-18&&z*size<=a.z+18&&(z+1)*size>a.z-18,'only replace a required ancestor');}
 }
 assert.equal(JSON.stringify(vm.runInContext('other()',now)),JSON.stringify(vm.runInContext('other()',old)),'airborne, landing approach, swim and photo selection unchanged');
 console.log('Targeted local refinement:',{changed,extraLeaves:extra,maxExtra,extraNominalTriangles:extraTriangles,maxExtraTriangles});
}
// Delayed mandatory child must preserve parent coverage until complete.
const test=vm.runInContext(`
 const x=192000-12,z=192000-12;cfg.quality=cfg.groundDetail=0;
 const child=node(Math.floor((x+18)/60),Math.floor((z+18)/60),60);
 const waiting=select(x,z,0,0,{withheld:child.k}),done=select(x,z,0,0);
 assert.equal(waiting.ready,false);assert.equal(done.ready,true);
 const key=waiting.keys.find(k=>{const [i,j,s]=k.split(',').map(Number);return (x+18)>=i*s&&(x+18)<(i+1)*s&&(z+18)>=j*s&&(z+18)<(j+1)*s;});
 assert.ok(key&&Number(key.split(',')[2])>60,'retain real coarse coverage while delayed');
 ({waiting:waiting.keys.length,done:done.keys.length,coarse:key})
`,now);console.log('Required leaf wait and coverage:',test);
