// Exercise the actual tile selection path across motion and quality changes.
// Optional paired selection-only CPU benchmark (not rendering FPS).
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
const baseline=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
const read=(p,b)=>b?execFileSync('git',['show',b+':'+p],{encoding:'utf8',maxBuffer:10e6}):fs.readFileSync(p,'utf8');
const game=read('dist/game.js');
const worker=JSON.parse(game.split('\n').find(s=>s.startsWith('const WORKER_CODE=')).slice('const WORKER_CODE='.length,-1));
function makeContext(base){
 const startup=read('src/core/startup.js',base),frame=read('src/core/frame.js',base),stream=read('src/render/streaming.js',base);
 const c=vm.createContext({assert});
 vm.runInContext(worker+'\nconst SIZE=960,cfg={quality:1,groundDetail:1};let resolutionCalls=0,townCalls=0,runwayCalls=0;\n'+
 startup.slice(startup.indexOf('function runwayApproachTile'),startup.indexOf('const initialTiles'))+
 stream.slice(stream.indexOf('function terrainDetailReach'),stream.indexOf('function groundSceneryReach'))+
 stream.slice(stream.indexOf('function terrainLodMix'))+
 `\nconst originalResolution=resolutionFor,originalTown=townAt,originalRunway=runwayTile;
 resolutionFor=(...a)=>{resolutionCalls++;return originalResolution(...a)};
 townAt=(...a)=>{townCalls++;return originalTown(...a)};
 runwayTile=(...a)=>{runwayCalls++;return originalRunway(...a)};
 let lodX=0,lodZ=0,grounded=false,swim=false,photo=null,zoomLOD=1,localVillage=null,tick=0,realDt=.016,active=true,scale=1;
 const chunks=new Map(),onGround=()=>grounded,renderScale=1,groundRenderScale=1;
 currentLodScale=()=>scale;
 `+frame.slice(frame.indexOf('function node('),frame.indexOf('let buildStart='))+
 `\n// Deterministic mock residency: some leaves become ready only after requests.
 const ready=tile=>{let m=chunks.get(tile.k);if(!m){m={id:tile.k,requested:tick,used:tick};chunks.set(tile.k,m);}m.used=tick;return tick-m.requested>=1;};
 const visible=tile=>tile.dist<tile.size*4.5+550;
 function select(x,z,q,g,groundMode,water,lod,zoom,dt,record){
   lodX=x;lodZ=z;cfg.quality=q;cfg.groundDetail=g;grounded=groundMode;swim=water;scale=lod;zoomLOD=zoom;realDt=dt;
   localVillage=grounded?townAt(x,z,650):null;tick++;
   let nextGroundLeaves=new Map(),groundVisible=[];
 `+frame.slice(frame.indexOf('let terrainLeaves=[];'),frame.indexOf('\nlet roots='))+
 `\n const root=15360,rx=Math.floor(lodX/root),rz=Math.floor(lodZ/root),roots=[];
 for(let j=rz-3;j<=rz+3;j++)for(let i=rx-3;i<=rx+3;i++){const n=node(i,j,root);if(visible(n))roots.push(n);}
 roots.sort((a,b)=>a.dist-b.dist);
 for(const n of roots)visit(n,true);
 if(tick%16===0)for(const [k,m] of chunks)if(tick-m.used>32)chunks.delete(k);
 if(record)return [terrainLeaves.map(v=>[v.m.id,v.mask]),[...nextGroundLeaves].map(([k,m])=>[k,m.id]),groundVisible.map(v=>[v.tile.k,v.tile.dist])];
 return terrainLeaves.length;
 }
 function run(record,frames=26){
  // Movement on foot, zoom, airborne near settlements/runways, distant
  // positive/negative coordinates with varying scale and quality, swimming,
  // and settings changes. GPU rendering is not part of this test.
  chunks.clear();if(typeof terrainNodes!=='undefined')terrainNodes.clear();tick=0;resolutionCalls=townCalls=runwayCalls=0;
  const out=[];
  for(let quality=0;quality<3;quality++)for(let groundDetail=0;groundDetail<3;groundDetail++){
    for(const [x,z,ground,water,step,zoom] of [[7990,7994,true,false,1.3,1],[-38960,21430,false,false,190,1],[-122060,-265092,true,false,12,2.4],[180000,-290000,true,false,6,1],[60000,-276060,true,true,3,1],[-860000,330000,false,false,245,1]]){
      for(let i=0;i<frames;i++){const r=select(x+i*step,z-i*step*.3,quality,groundDetail,ground,water,i%2?.82:1,zoom,i%7?.016:.075,record);if(record)out.push(r);}
    }
  }
  return {out,resolutionCalls,townCalls,runwayCalls,entries:typeof terrainNodes==='undefined'?0:terrainNodes.size};
 }
 `,c);
 return c;
}
const now=makeContext(),old=baseline?makeContext(baseline):null;
const actual=vm.runInContext('run(true,8)',now);
function digest(data){return createHash('sha256').update(JSON.stringify(data)).digest('hex');}
const result={frames:actual.out.length,drawnLeaves:actual.out.reduce((n,v)=>n+v[0].length,0),digest:digest(actual.out)};
assert.equal(result.digest,'cd3f2926442e80c888e26cae32e99ddf79dc19de7732ddabae2eb071b986f8de','reference terrain selection and ground-leaf sequence');
if(old){
 const before=vm.runInContext('run(true,8)',old);
 assert.equal(digest(before.out),result.digest,'selected leaves, masks, ground keys and distances are identical');
 console.log('Selection queries:',{before:{resolution:before.resolutionCalls,town:before.townCalls,runway:before.runwayCalls},after:{resolution:actual.resolutionCalls,town:actual.townCalls,runway:actual.runwayCalls}});
}
vm.runInContext(`
 // Verify camera-relative distance and cache bounds after long travel;
 // test exact resolution independent of previous quality or mesh residency.
 for(let q=0;q<3;q++)for(let g=0;g<3;g++){
  cfg.quality=q;cfg.groundDetail=g;
  for(const size of [60,120,240,480,960,1920,3840,7680,15360])for(const [x,z] of [[8000,8000],[-38921,21434],[-122060,-265092],[0,0],[-1e6,1e6]]){
    const i=Math.floor(x/size),j=Math.floor(z/size),v=terrainNode(i,j,size,x,z);
    assert.equal(v.segments,originalResolution(i,j,size));
    assert.equal(v.k,[i,j,size,v.segments].join(','));
    assert.equal(runwayApproachTile(v),size>SIZE&&v.dist<=10000+size/2&&originalRunway(v.cx,v.cz,size));
    assert.equal(v.dist,Math.max(Math.abs(v.cx-x),Math.abs(v.cz-z)));
    const a=terrainNode(i,j,size,x+190,z-200);
    assert.equal(a.dist,Math.max(Math.abs(a.cx-x-190),Math.abs(a.cz-z+200)));
  }
 }
 for(let i=0;i<terrainNodeLimit*2;i++)terrainNode(i,-i,15360,0,0);
 assert.equal(terrainNodes.size,terrainNodeLimit);
 cfg.quality=0;terrainNode(0,0,60,0,0);assert.equal(terrainNodes.size,1);
 `,now);
console.log('Terrain selection motion and cache contract:',result);
if(old){
 // Remove instrumentation from timing runs; query counts were measured separately.
 for(const ctx of [now,old])vm.runInContext('resolutionFor=originalResolution;townAt=originalTown;runwayTile=originalRunway;',ctx);
 function measure(ctx){const cpu=process.cpuUsage(),t=performance.now();vm.runInContext('run(false,26)',ctx);const r=process.cpuUsage(cpu);return {wall:performance.now()-t,cpu:(r.user+r.system)/1000};}
 for(let i=0;i<2;i++){measure(now);measure(old);}
 const a=[],b=[];
 for(let i=0;i<5;i++)for(const [ctx,out] of i%2?[[old,b],[now,a]]:[[now,a],[old,b]])out.push(measure(ctx));
 const med=(v,k)=>Math.round(v.map(a=>a[k]).sort((a,b)=>a-b)[v.length>>1]*10)/10;
 console.log('Quadtree selection CPU benchmark:',{medianCpuBefore:med(b,'cpu'),medianCpuAfter:med(a,'cpu'),medianWallBefore:med(b,'wall'),medianWallAfter:med(a,'wall')});
}
