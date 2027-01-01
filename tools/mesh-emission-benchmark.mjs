// Compare native geometry generation only, not actual renderer FPS.
// Run from repository root: node tools/mesh-emission-benchmark.mjs --compare-base=607ed25
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
const baseline=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
const trailBase=process.argv.find(a=>a.startsWith('--compare-trail-base='))?.split('=')[1];
const rampBase=process.argv.find(a=>a.startsWith('--compare-ramp-base='))?.split('=')[1];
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
// Suppress only the exterior doorway strip on both sides of an intended
// ramp update, retaining the original sill and every other emitter.
function stripRamps(source){
 const modern=source.indexOf(' // Exterior doorway ramp:');
 const start=modern>=0?modern:source.indexOf(' quad([x-doorHalf,f,fz],[x+doorHalf,f,fz],[x+doorHalf,y,lip]');
 const end=source.indexOf(' block(x,f+.002,z,2.35',start);
 assert.ok(start>=0&&end>start,'ramp emitter anchors');
 return source.slice(0,start)+source.slice(end);
}
function makeContext(base,withoutRamps=false){
 const vector=read('src/core/vectors.js',base),aircraft=read('src/render/aircraft.js',base),station=read('src/campaign/structures.js',base);
 const context=vm.createContext({console,performance,assert});
 vm.runInContext([
  worker(base),vector.slice(0,vector.indexOf('function mesh(')),vector.slice(vector.indexOf('function artMaterial(')),
  read('src/game/settlements.js',base),read('src/bike/equipment.js',base),read('src/world/landmark-sites.js',base),
  read('src/world/landmarks.js',base),withoutRamps?stripRamps(read('src/render/villages.js',base)):read('src/render/villages.js',base),aircraft.slice(0,aircraft.indexOf('function activeShipMesh(')),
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
 function buildNonDirt(){
  return build().map(([id,v])=>{
   const s=stationList.find(s=>s.trail&&(id==='station:'+s.name+':true'||id==='station:'+s.name+':false'));
   if(!s)return [id,v];
   const col=artMaterial(20,geologyColor(region(s.x,s.z),[.47,.35,.22],.32)).map(Math.fround),out=[];
   for(let i=0;i<v.length;i+=18)if(v[i+3]!==col[0]||v[i+4]!==col[1]||v[i+5]!==col[2])out.push(...v.subarray(i,i+18));
   return [id,new Float32Array(out)];
  });
 }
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
const now=makeContext(),old=(baseline||trailBase)?makeContext(baseline||trailBase):null;
function hashGeometry(ctx,nonDirt=false,withoutLumen=false){
 const out=vm.runInContext(nonDirt?'buildNonDirt()':'build()',ctx).filter(([id])=>!withoutLumen||!id.startsWith('town:lumen:')),hash=createHash('sha256');let vertices=0;
 for(const [id,v] of out){assert.ok(v.every(Number.isFinite),id);assert.equal(v.length%18,0,id);hash.update(id);hash.update(Buffer.from(v.buffer,v.byteOffset,v.byteLength));vertices+=v.length/6;}
 return {fixtures:out.length,vertices,digest:hash.digest('hex')};
}
const result=hashGeometry(now);
if(old){
 if(trailBase){const a=hashGeometry(now,true),b=hashGeometry(old,true);assert.deepEqual(a,b,'only the intended dirt surface may change');console.log('Exact non-dirt native geometry:',a);}
 else if(process.argv.includes('--lumen-art-change'))assert.deepEqual(hashGeometry(old,false,true),hashGeometry(now,false,true),'non-Lumen geometry identical');
 else assert.deepEqual(hashGeometry(old),result,'all packed vertex streams exactly identical');
 const b=vm.runInContext('landmarkSamples()',old),a=vm.runInContext('landmarkSamples()',now);
 console.log('Exact landmark sample queries:',{before:b,after:a});
}
if(rampBase){
 const a=hashGeometry(makeContext(null,true)),b=hashGeometry(makeContext(rampBase,true));
 assert.deepEqual(a,b,'all non-ramp geometry exactly identical');
 console.log('Exact non-ramp native geometry:',a);
}
assert.equal(result.digest,'0be7fa0e73a44cc2f4021231de2993babc5ce02bb210f5c6f5ea638c3d56fba0');

function measure(ctx,code='timed()'){const cpu=process.cpuUsage(),t=performance.now(),n=vm.runInContext(code,ctx),used=process.cpuUsage(cpu);return {wall:performance.now()-t,cpu:(used.user+used.system)/1000,n};}
if(baseline&&!process.argv.includes('--lumen-art-change')){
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
 let bound=null,patchBytes=0,patchCalls=0,fullBytes=0;
 const cfg={groundView:15,groundRange:650},gl={
  ARRAY_BUFFER:1,deleteBuffer(m){assert.ok(!m.freed);m.freed=true;},
  bindBuffer(_,m){assert.ok(!m.freed);bound=m;},
  bufferSubData(_,offset,data){assert.ok(!bound.freed&&offset%4===0&&offset+data.byteLength<=bound.data.byteLength);bound.data.set(data,offset/4);patchBytes+=data.byteLength;patchCalls++;}
 },draw=()=>{};
 drawCascade=()=>{};
 const originalMesh=mesh;mesh=a=>{const m=originalMesh(a);fullBytes+=m.data.byteLength;return {...m,b:{data:m.data,freed:false}}};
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
 assert.equal(coarse,first);assert.ok(!first.mesh.b.freed);const coarseData=coarse.mesh.data.slice(),coarseSig=coarse.footing;
 // Neighbor fine mesh advances without central tile ever changing.
 terrainFixture(outer[0],s.y-7,60);for(let i=0;i<8;i++)drawTowns(800+i*20,true);const fine=townMeshes.get(s.id);
 assert.equal(fine,coarse);assert.ok(!coarse.mesh.b.freed);
 assert.notDeepEqual(fine.mesh.data,coarseData,'actual foundation or path surface changes');
 const rebuilt=townGeometry(s,true);
 assert.deepEqual(fine.mesh.data,rebuilt.data,'replacement matches fresh current footing');
 terrainFixture(outer[0],s.y-7,60);drawTowns(1000,true);assert.equal(townMeshes.get(s.id),fine,'same deterministic resolution does not rebuild');
 groundLeaves.delete(outer[0]);footMap=footTile=null;for(let i=0;i<8;i++)drawTowns(1200+i*20,true);const fallback=townMeshes.get(s.id);
 assert.equal(fallback,fine);assert.equal(fallback.footing,coarseSig);assert.deepEqual(fallback.mesh.data,coarseData,'coarse fallback restored exactly');
 // Maintain original 100ms construction throttle; don't churn a mesh twice.
 terrainFixture(outer[0],s.y-7,60);for(let i=0;i<8;i++)drawTowns(1345+i*5,true);assert.equal(townMeshes.get(s.id),fallback);
 drawTowns(1500,true);assert.equal(townMeshes.get(s.id),fallback);assert.notEqual(fallback.footing,coarseSig);
 const beforeBurst=townMeshes.get(s.id),beforeSig=beforeBurst.footing;
 for(let i=0;i<32;i++){terrainFixture(outer[0],s.y-7-i,10+i);drawTowns(1700+i*30,true);if(i<31)assert.equal(townMeshes.get(s.id).footing,beforeSig);}
 assert.notEqual(townMeshes.get(s.id).footing,beforeSig,'bounded wait under continuous churn');
 // Geometry/topology guard validates all ranges before touching the buffer.
 const originalCount=first.mesh.footingPatches[0].count,priorCalls=patchCalls;
 first.mesh.footingPatches[0].count--;
 assert.equal(refreshTownFootingMesh(first.mesh),false);assert.equal(patchCalls,priorCalls);
 first.mesh.footingPatches[0].count=originalCount;
 const planCheck=first.mesh.footingPlanCurrent;first.mesh.footingPlanCurrent=()=>false;
 assert.equal(refreshTownFootingMesh(first.mesh),false);assert.equal(patchCalls,priorCalls);first.mesh.footingPlanCurrent=planCheck;
 // Variant changes still create a whole mesh; no old patch state leaks.
 progress.claimed[s.id]=true;drawTowns(3000,true);assert.notEqual(townMeshes.get(s.id),first);assert.ok(first.mesh.b.freed);
 progress.claimed[s.id]=false;drawTowns(3200,true);
 // Exact byte comparisons across actual site families, changing multiple
 // footing cells, including negative coordinates and coarse fallbacks.
 let totalFull=0,totalPatch=0,groups=0,patchMs=0,fullMs=0,staticBytes=0;
 for(const town of towns){
  groundLeaves.clear();footMap=footTile=null;
  const m=townGeometry(town,true);staticBytes+=m.footingPatches.reduce((n,p)=>n+p.values.byteLength,0);
  for(let j=0;j<3;j++){
   for(let k=0;k<m.footingCells.length;k++){
    const keys=m.footingCells[k];if(j===2&&k%2===0){groundLeaves.delete(keys[0]);continue;}
    terrainFixture(keys[0],town.y-4-j-k*.3,60);
   }
   footMap=footTile=null;
   const b=patchBytes,c=patchCalls,t0=performance.now();
   assert.ok(refreshTownFootingMesh(m));patchMs+=performance.now()-t0;
   const begin=performance.now(),fresh=townGeometry(town,true);fullMs+=performance.now()-begin;
   if(fresh.townRanges)fresh.townRanges.forEach(({bounds},i)=>{
    const actual=m.townRanges[i].bounds;
    for(let a=0;a<3;a++)assert.ok(actual[a]<=bounds[a]&&actual[a+3]>=bounds[a+3],'patched bounds enclose rebuilt geometry');
   });
   totalPatch+=patchBytes-b;groups+=patchCalls-c;totalFull+=fresh.data.byteLength;
   assert.deepEqual(m.data,fresh.data,'partial patch absolutely matches full regenerated draw stream');
  }
 }
 console.log('Town footing patch fixture:',{towns:towns.length,updates:towns.length*3,totalFull,totalPatch,groups,staticBytes,patchMs:Math.round(patchMs*10)/10,fullMs:Math.round(fullMs*10)/10});
 assert.ok(totalPatch<totalFull*.15,'partial uploads should be much smaller');
 console.log('Town footing dependencies: exact sampled cells, noncentral refinement, reupload, rollback and throttle passed.');
 `,now);
