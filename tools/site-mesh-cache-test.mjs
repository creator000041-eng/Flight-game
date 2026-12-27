import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
const baseline=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
const read=(p,base)=>base?execFileSync('git',['show',base+':'+p],{encoding:'utf8',maxBuffer:10e6}):fs.readFileSync(p,'utf8');
function workerCode(base){const line=read('dist/game.js',base).split('\n').find(s=>s.startsWith('const WORKER_CODE='));return JSON.parse(line.slice('const WORKER_CODE='.length,-1));}
function compareSites(base){
 const context=vm.createContext({assert,console,performance});
 // These candidates use the real procedural terrain/hydrology, including
 // invalid sites and the initial settlement. No approximate heights.
 const out=vm.runInContext(workerCode(base)+`
 const originalRawHeight=rawHeight;let rawCalls=0,duplicates=0,seen=new Set();
 rawHeight=(...args)=>{rawCalls++;const k=args.slice(0,2).join(",");if(seen.has(k))duplicates++;seen.add(k);return originalRawHeight(...args);};
 const sites=[];let valid=0;
 const start=performance.now();
 const points=[[0,0],...Array.from({length:90},(_,i)=>[Math.floor(i/10)-4,i%10-5])];
 for(const [i,j] of points){
  const c=townCandidate(i,j);if(!c||TOWN_CACHE.has(c.id))continue;
  seen.clear();const s=townSite(c);sites.push([c.id,s]);if(s)valid++;
 }
 ({rawCalls,duplicates,sites,valid,ms:performance.now()-start});
 `,context);
 assert.ok(out.valid>0&&out.sites.length>out.valid);
 return out;
}
const actual=compareSites();
assert.equal(actual.duplicates,0,"town candidate rawHeight sampled once per coordinate");
if(baseline){
 const old=compareSites(baseline);
 assert.equal(JSON.stringify(actual.sites),JSON.stringify(old.sites),'exact town candidates and building floors');
 assert.ok(actual.rawCalls<old.rawCalls,'lower duplicate sampling');
 console.log('Town validation:',{candidates:actual.sites.length,valid:actual.valid,rawBefore:old.rawCalls,rawAfter:actual.rawCalls,duplicatesRemoved:old.duplicates,msBefore:Math.round(old.ms),msAfter:Math.round(actual.ms)});
}
function renderExercise(base){
 const vectors=read('src/core/vectors.js',base);
 const structures=read('src/campaign/structures.js',base);
 const bike=read('src/bike/equipment.js',base);
 const start=structures.indexOf('function stationRenderKey(')>=0?structures.indexOf('function stationRenderKey('):structures.indexOf('function drawStations(');
 // Exercise the real static station selection, mesh construction, light
 // storage and state transitions. Independent animation draws are excluded.
 const renderer=structures.slice(start,structures.indexOf('  const powered=',start))+'}}';
 const code=[workerCode(base),vectors.slice(0,vectors.indexOf('let currentCamera=')),vectors.slice(vectors.indexOf('function artMaterial(')),
  read('src/game/settlements.js',base),bike.slice(bike.indexOf('function workshop('),bike.indexOf('function bicycleSite(')),
  bike.slice(bike.indexOf('function lampKit('),bike.indexOf('function shedParts(')),
  read('src/world/landmarks.js',base),read('src/render/villages.js',base),
  read('src/game/diving.js',base),read('src/campaign/operations.js',base),read('src/campaign/sites.js',base),structures.slice(0,structures.indexOf('let personSite=')),renderer,
  ...(base?[]:[read('src/render/site-mesh-cache.js')])].join('\n');
 let uploads=0,deletions=0,digests=[],bound=null;
 const gl={ARRAY_BUFFER:1,STATIC_DRAW:2,createBuffer(){return {freed:false}},bindBuffer(_,b){bound=b},
  bufferData(_,a){assert.ok(bound&&!bound.freed);bound.data=a.slice();uploads++},
  deleteBuffer(b){assert.ok(b&&!b.freed,'one owner per GPU buffer');b.freed=true;deletions++}};
 const ctx=vm.createContext({assert,console,performance,gl,digests,counts:()=>({uploads,deletions}),
  draw(m){assert.ok(m.b&&!m.b.freed,'draw only active buffers');digests.push(createHash('sha256').update(Buffer.from(m.b.data.buffer,m.b.data.byteOffset,m.b.data.byteLength)).digest('hex'));}});
 const result=vm.runInContext(code+`
 let pos=[9500,700,8000],swim=false,sceneryZoom=1,lastTownBuild=-Infinity;
 const progress={claimed:{},floodlights:true},expedition={sites:{}},cfg={quality:1,groundView:15,groundRange:650},routeState={index:20,step:0};
 const townMeshes=new Map(),landmarkMeshes=new Map(),stationMeshes=new Map(),groundLeaves=new Map();
 const townList=[],lmList=[];
 function ground(x,z){return Math.max(0,height(x,z));}
 function walkGround(x,z){return ground(x,z);}
 function drawFieldActions(){} function drawBalloon(){}
 drawCascade=()=>{}; // waterfall is not part of the site mesh cache
 const s=townSite(townCandidate(0,0));assert.ok(s);
 townList.push(s);
 const lm={id:'lm:test',kind:'temple',i:3,j:4,x:30000,z:30000,y:ground(30000,30000)};
 lmList.push(lm);
 const middle=[s.x+1500,700,s.z],far=[s.x+25000,700,s.z+25000];
 const station=stations.vault,spos=[station.x+2000,station.y,station.z],near=[station.x+900,station.y,station.z];
 let t=0;
 function sites(){
  t+=200;drawTowns(t,false);drawLandmarks(t,false);
  if(typeof pruneSiteMeshCache==='function')pruneSiteMeshCache();
 }
 function stationAt(camera){drawStations(camera);if(typeof pruneSiteMeshCache==='function')pruneSiteMeshCache();}
 // Reenter exactly the same site repeatedly. Change gameplay-dependent
 // flags, verify the correct variant, and switch station LOD and water state.
 const started=performance.now();
 for(let i=0;i<5;i++){
  pos=middle;sites();assert.ok(townMeshes.has(s.id));pos=far;sites();assert.equal(townMeshes.size,0);
 }
 for(let i=0;i<3;i++){
  pos=[lm.x,200,lm.z];sites();assert.ok(landmarkMeshes.has(lm.id));pos=far.map((v,i)=>i===0?v+25000:v);sites();assert.equal(landmarkMeshes.size,0);
 }
 pos=middle;sites();progress.claimed[s.id]=true;sites();progress.claimed[s.id]=false;sites();
 // Grounded town geometry follows loaded footings and must not be kept.
 pos=[s.x,s.y+1.72,s.z];t+=200;drawTowns(t,true);const detailed=townMeshes.get(s.id).mesh.b;
 pos=far;t+=200;drawTowns(t,true);assert.ok(detailed.freed,'ground-dependent GPU buffer released');
 pos=[s.x,s.y+1.72,s.z];t+=200;drawTowns(t,true);assert.notEqual(townMeshes.get(s.id).mesh.b,detailed);

 pos=[lm.x,200,lm.z];sites();expedition.sites[lm.id]={looted:true};sites();expedition.sites[lm.id]={looted:false};sites();
 for(let i=0;i<5;i++){stationAt(spos);stationAt(near);stationAt(spos);stationAt(far);assert.equal(stationMeshes.size,0);}
 routeState.index=34;stationAt(near);routeState.index=20;stationAt(near);
 const strip=stations.mesa,stripView=[strip.x+2300,strip.y,strip.z];
 stationAt(stripView);const light=stationMeshes.get(strip).lights.b;
 stationAt(far);stationAt(stripView);
 if(typeof siteMeshCache!=='undefined')assert.equal(stationMeshes.get(strip).lights.b,light,'unchanged runway lights reused');

 // Submerged feature state cannot alias ordinary base geometry.
 const coast=stations.reef;stationAt([coast.x+100,coast.y,coast.z]);swim=true;stationAt([coast.x+100,coast.y,coast.z]);swim=false;stationAt([coast.x+100,coast.y,coast.z]);
 const elapsed=performance.now()-started,before=counts(),statsBefore=typeof siteMeshStats==='undefined'?null:{...siteMeshStats};
 if(typeof siteMeshCache!=='undefined'){
  assert.ok(siteMeshStats.hits>20);
  const active=new Set([...townMeshes.values()].map(e=>e.mesh.b).concat([...landmarkMeshes.values()].map(e=>e.mesh.b),[...stationMeshes.values()].flatMap(e=>[e.base.b,e.lights?.b])));
  for(const e of siteMeshCache.values())assert.ok(!active.has(e.mesh.b)&&!e.mesh.b.freed);
  // Cache pressure and active ownership: drain inactive meshes only.
  while(siteMeshCache.size)assert.ok(pruneSiteMeshCache(0,6)<=6);
  assert.equal(siteMeshBytes,0);for(const b of active)if(b)assert.ok(!b.freed);
  const tiny=[];
  for(let i=0;i<12;i++){const m={b:gl.createBuffer(),n:100};tiny.push(m);parkSiteMesh('tiny:'+i,m);}
  assert.equal(pruneSiteMeshCache(0,2),2);assert.ok(tiny[0].b.freed&&tiny[1].b.freed&&!tiny[2].b.freed);
  const newest=takeSiteMesh('tiny:11');assert.equal(newest,tiny[11]);assert.ok(!newest.b.freed);
  while(siteMeshCache.size)pruneSiteMeshCache(0,6);
  assert.ok(!newest.b.freed);gl.deleteBuffer(newest.b);
  const huge={b:gl.createBuffer(),n:1e7};parkSiteMesh('large',huge);assert.ok(huge.b.freed);
  assert.equal(siteMeshBytes,0);
 }
 ({...before,ms:elapsed,stats:statsBefore});
 `,ctx);
 return {...result,digests};
}
const rendered=renderExercise();
if(baseline){
 const previous=renderExercise(baseline);
 assert.deepEqual(rendered.digests,previous.digests,'exact drawn vertex streams and draw order on revisits/state changes');
 assert.ok(rendered.uploads<previous.uploads);
 console.log('Site revisit sequence:',{draws:rendered.digests.length,uploadsBefore:previous.uploads,uploadsAfter:rendered.uploads,deletesBefore:previous.deletions,deletesAfter:rendered.deletions,msBefore:Math.round(previous.ms),msAfter:Math.round(rendered.ms),cacheHits:rendered.stats.hits});
}else console.log('Site cache ownership, reentry, state and LOD checks:',rendered.stats);
