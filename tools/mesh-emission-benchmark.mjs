// Compare native geometry generation only, not actual renderer FPS.
// Run from repository root: node tools/mesh-emission-benchmark.mjs --compare-base=607ed25
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
const baseline=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
const read=(p,b)=>b?execFileSync('git',['show',b+':'+p],{encoding:'utf8',maxBuffer:10e6}):fs.readFileSync(p,'utf8');
const worker=b=>JSON.parse(read('dist/game.js',b).split('\n').find(s=>s.startsWith('const WORKER_CODE=')).slice('const WORKER_CODE='.length,-1));
const triSource=(p,b)=>{const s=read(p,b);return s.slice(s.indexOf('function tri('),s.indexOf(p.includes('vectors')?'function mesh(':'function meshHeight('));}
const encode=vm.runInNewContext(triSource('src/core/vectors.js')+';tri',{});
const workerEncode=vm.runInNewContext(triSource('src/workers/context.js')+';tri',{});
for(const fixture of [
 [[0,-0,1],[2,3,4],[5,6,7],[48.25,.6,.7]],
 [new Float32Array([-.5,2,3]),[4,5,6],new Float32Array([7,8,9]),[28.1,2.4,3.5]],
 [[0,1],[2,3,4],[5,6,7],[.3,.4,.5,.6]], // generic path retains prior behavior
 [[0,1,2],[3,4,5],[6,7,8],[Infinity,NaN,0]]
]){
 const expected=[];for(const p of fixture.slice(0,3))expected.push(...p,...fixture[3]);
 for(const tri of [encode,workerEncode]){const actual=[];tri(actual,...fixture);assert.deepEqual(actual,expected);}
}
// Verify the direct box emitter against the old five-face primitive,
// including material-specific shading and its exact vertex winding.
const vsrc=read('src/core/vectors.js');
const blocks=vm.runInNewContext(vsrc.slice(vsrc.indexOf('function artMaterial('))+
  ';({block:meshBlock,shade:artShade})',{});
for(const [x,y,z,sx,h,sz,col,f,r] of [
 [-20000,2300,40000,.14,2.8,.55,[46.29,.35,.17],.82,.68],
 [3.1,-50,-10,.7,1.2,2.6,[.5,.6,.2],.8,.65],
 [0,0,0,1,0,1,[24.2,4,.36],.8,.65]
]){
 const a=[x-sx,y,z-sz],b=[x+sx,y,z-sz],c=[x+sx,y,z+sz],d=[x-sx,y,z+sz],e=[x-sx,y+h,z-sz],g=[x+sx,y+h,z-sz],h1=[x+sx,y+h,z+sz],j=[x-sx,y+h,z+sz];
 const expected=[],actual=[];
 function face(A,B,C,D,color){for(const p of [A,B,C,A,C,D])expected.push(...p,...color);}
 face(a,b,g,e,blocks.shade(col,f));face(b,c,h1,g,blocks.shade(col,r));face(c,d,j,h1,blocks.shade(col,.9));face(d,a,e,j,blocks.shade(col,.76));face(e,g,h1,j,col);
 blocks.block(actual,x,y,z,sx,h,sz,col,f,r);assert.deepEqual(actual,expected);
}
function makeContext(base){
 const vector=read('src/core/vectors.js',base),aircraft=read('src/render/aircraft.js',base),station=read('src/campaign/structures.js',base);
 const context=vm.createContext({console,performance,assert});
 vm.runInContext([
  worker(base),vector.slice(0,vector.indexOf('function mesh(')),vector.slice(vector.indexOf('function artMaterial(')),
  read('src/game/settlements.js',base),read('src/bike/equipment.js',base),read('src/world/landmark-sites.js',base),
  read('src/world/landmarks.js',base),read('src/render/villages.js',base),aircraft.slice(0,aircraft.indexOf('function activeShipMesh(')),
  read('src/game/diving.js',base),read('src/campaign/operations.js',base),read('src/campaign/sites.js',base),
  station.slice(0,station.indexOf('let personSite=')),
  `
 const progress={claimed:{},floodlights:false},expedition={sites:{}},routeState={index:20,step:0};
 function ground(x,z){return Math.max(0,height(x,z));}
 function walkGround(x,z){return ground(x,z);}
 function mesh(a){return {data:new Float32Array(a),n:a.length/6};}
 const towns=[townSite(townCandidate(0,0))];
 for(let j=-5;j<=5&&towns.length<6;j++)for(let i=-5;i<=5&&towns.length<6;i++){
  const c=townCandidate(i,j);if(!c||c.id==='lumen')continue;
  const s=townSite(c);if(s)towns.push(s);
 }
 const landmarkFixtures=['temple','observatory','wreck','arch','monolith','crater','island'].map((kind,i)=>({kind,i,j:4,x:30000+i*800,z:30000,y:100,id:'mesh:'+kind}));
 landmarkFixtures.push(lmSite(lmCandidate(19,-16)));
 const tasks=[];
 for(const s of towns)for(const detail of [false,true])tasks.push({id:'town:'+s.id+':'+detail,run:()=>townGeometry(s,detail).data});
 for(const s of stationList)for(const detail of [false,true])tasks.push({id:'station:'+s.name+':'+detail,run:()=>new Float32Array(makeStation(s,detail))});
 for(const s of landmarkFixtures)tasks.push({id:'landmark:'+s.kind,run:()=>lmGeometry(s).data});
 function build(){return tasks.map(t=>[t.id,t.run()]);}
 function landmarkSamples(){
  const originalGround=ground,originalMix=biomeMix;let groundQueries=0,mixQueries=0;
  ground=(...a)=>{groundQueries++;return originalGround(...a)};
  biomeMix=(...a)=>{mixQueries++;return originalMix(...a)};
  try{for(const s of landmarkFixtures)lmGeometry(s);}finally{ground=originalGround;biomeMix=originalMix;}
  return {groundQueries,mixQueries};
 }
 function timedLandmarks(){let sum=0;for(let i=0;i<5;i++)for(const s of landmarkFixtures)sum+=lmGeometry(s).n;return sum;}
 function timed(){let sum=0;for(const t of tasks){const v=t.run();sum+=v.length;}return sum;}
 `
 ].join('\n'),context);
 return context;
}
const now=makeContext(),old=baseline?makeContext(baseline):null;
function hashGeometry(ctx){
 const out=vm.runInContext('build()',ctx),hash=createHash('sha256');let vertices=0;
 for(const [id,v] of out){assert.ok(v.every(Number.isFinite),id);assert.equal(v.length%18,0,id);hash.update(id);hash.update(Buffer.from(v.buffer,v.byteOffset,v.byteLength));vertices+=v.length/6;}
 return {fixtures:out.length,vertices,digest:hash.digest('hex')};
}
const result=hashGeometry(now);
if(old){
 assert.deepEqual(hashGeometry(old),result,'all packed vertex streams exactly identical');
 const b=vm.runInContext('landmarkSamples()',old),a=vm.runInContext('landmarkSamples()',now);
 console.log('Exact landmark sample queries:',{before:b,after:a});
}
assert.equal(result.digest,'2b9b056df7be18eb69a99680ed728a62973780d68c7227dd3b3cafbb90cb36a6');

function measure(ctx,code='timed()'){const cpu=process.cpuUsage(),t=performance.now(),n=vm.runInContext(code,ctx),used=process.cpuUsage(cpu);return {wall:performance.now()-t,cpu:(used.user+used.system)/1000,n};}
if(old){
 for(let i=0;i<2;i++){measure(now);measure(old);}
 const a=[],b=[];
 for(let i=0;i<7;i++)for(const [ctx,arr] of i%2?[[old,b],[now,a]]:[[now,a],[old,b]])arr.push(measure(ctx));
 const med=(x,k)=>Math.round(x.map(y=>y[k]).sort((a,b)=>a-b)[x.length>>1]*10)/10;
 console.log('Cold native mesh construction:',{...result,medianCpuBefore:med(b,'cpu'),medianCpuAfter:med(a,'cpu'),medianWallBefore:med(b,'wall'),medianWallAfter:med(a,'wall'),cpuBefore:b.map(x=>Math.round(x.cpu)),cpuAfter:a.map(x=>Math.round(x.cpu))});
 const landA=[],landB=[];
 for(let i=0;i<7;i++)for(const [ctx,arr] of i%2?[[old,landB],[now,landA]]:[[now,landA],[old,landB]])arr.push(measure(ctx,'timedLandmarks()'));
 console.log('Landmark-only benchmark (40 builds per run):',{medianCpuBefore:med(landB,'cpu'),medianCpuAfter:med(landA,'cpu'),medianWallBefore:med(landB,'wall'),medianWallAfter:med(landA,'wall')});
}else console.log('Native triangle and box emission checks:',result);

// Refinement may occur under a porch or exterior cache while the center
// tile remains unchanged. Exercise the real terrain sampler and town
// renderer, with deterministic miniature height grids replacing WebGL.
const walking=read('src/game/walking.js');
vm.runInContext(`
 let groundLeaves=new Map(),footTile=null,footMap=null; const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 `+walking.slice(walking.indexOf('function meshHeight('),walking.indexOf('// The HUD and landing controller')).replace('let footTile=null,footMap=null;','')+`
 const prevWalk=walkGround,seenCells=new Set();
 walkGround=(x,z)=>{seenCells.add(Math.floor(x/60)+','+Math.floor(z/60)+',60');return prevWalk(x,z)};
 for(const s of towns){
  seenCells.clear();const m=townGeometry(s,true);
  assert.deepEqual([...seenCells].sort(),m.footingCells.map(keys=>keys[0]).sort(),'all sampled cells tracked exactly');
  assert.equal(townGeometry(s,false).footingCells,undefined);
 }
 const s=towns[0],townList=[s],townMeshes=new Map();
 let pos=[s.x,s.y+1.72,s.z],swim=false,sceneryZoom=1,lastTownBuild=-Infinity;
 const cfg={groundView:15,groundRange:650},gl={deleteBuffer(m){assert.ok(!m.freed);m.freed=true}},draw=()=>{};
 drawCascade=()=>{};
 const originalMesh=mesh;mesh=a=>({...originalMesh(a),b:{freed:false}});
 const center=Math.floor(s.x/60)+','+Math.floor(s.z/60)+',60';
 const terrainFixture=(key,h,segments=2)=>{
  const [i,j,size]=key.split(',').map(Number);
  groundLeaves.set(key,{size,x0:i*size,z0:j*size,segments,heights:new Float32Array((segments+1)**2).fill(h)});
 };
 terrainFixture(center,s.y);
 drawTowns(200,true);const first=townMeshes.get(s.id);
 const outer=first.mesh.footingCells.find(keys=>keys[0]!==center);
 assert.ok(outer,'footing crosses central cell');
 // Unrelated loaded tile does not cause a reconstruction.
 terrainFixture('0,0,60',100);drawTowns(400,true);assert.equal(townMeshes.get(s.id),first);
 // A coarse mesh under an exterior point changes the actual footing.
 terrainFixture(outer[1],s.y-14);for(let i=0;i<8;i++)drawTowns(600+i*20,true);const coarse=townMeshes.get(s.id);
 assert.notEqual(coarse,first);assert.ok(first.mesh.b.freed);
 // Neighbor fine mesh advances without central tile ever changing.
 terrainFixture(outer[0],s.y-7,60);for(let i=0;i<8;i++)drawTowns(800+i*20,true);const fine=townMeshes.get(s.id);
 assert.notEqual(fine,coarse);assert.ok(coarse.mesh.b.freed);
 assert.notDeepEqual(fine.mesh.data,coarse.mesh.data,'actual foundation or path surface changes');
 const rebuilt=townGeometry(s,true);
 assert.deepEqual(fine.mesh.data,rebuilt.data,'replacement matches fresh current footing');
 terrainFixture(outer[0],s.y-7,60);drawTowns(1000,true);assert.equal(townMeshes.get(s.id),fine,'same deterministic resolution does not rebuild');
 groundLeaves.delete(outer[0]);footMap=footTile=null;for(let i=0;i<8;i++)drawTowns(1200+i*20,true);const fallback=townMeshes.get(s.id);
 assert.notEqual(fallback,fine);assert.deepEqual(fallback.mesh.data,coarse.mesh.data,'coarse fallback restored exactly');
 // Maintain original 100ms construction throttle; don't churn a mesh twice.
 terrainFixture(outer[0],s.y-7,60);for(let i=0;i<8;i++)drawTowns(1345+i*5,true);assert.equal(townMeshes.get(s.id),fallback);
 drawTowns(1500,true);assert.notEqual(townMeshes.get(s.id),fallback);
 const beforeBurst=townMeshes.get(s.id);
 for(let i=0;i<32;i++){terrainFixture(outer[0],s.y-7-i,10+i);drawTowns(1700+i*30,true);if(i<31)assert.equal(townMeshes.get(s.id),beforeBurst);}
 assert.notEqual(townMeshes.get(s.id),beforeBurst,'bounded wait under continuous churn');
 console.log('Town footing dependencies: exact sampled cells, noncentral refinement, reupload, rollback and throttle passed.');
 `,now);
