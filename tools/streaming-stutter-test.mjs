import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const stream=fs.readFileSync('src/render/streaming.js','utf8');
const scenery=fs.readFileSync('src/render/ground-streaming.js','utf8');
const frame=fs.readFileSync('src/core/frame.js','utf8');
const ctx=vm.createContext({assert,console});
vm.runInContext(`
let time=0,tick=0,epoch=1,sceneEpoch=1;
const performance={now:()=>time},chunks=new Map(),pending=new Map(),finished=[],sceneDone=[],groundScenery=new Map(),detailCache=new Map();
let meshBytes=0;
const order=[];const flushSeamStages=()=>{};
const uploadTerrain=d=>{order.push('t'+d.key);time+=d.cost||0;meshBytes+=d.vertices.byteLength;return {used:tick,bytes:d.vertices.byteLength};};
const uploadScene=d=>{order.push('s'+d.key);time+=d.cost||0;return {used:tick,n:d.vertices.length/6};};
const freeMesh=m=>{meshBytes-=m.bytes;};
const data=(key,bytes,cost=0)=>({key,kind:'ground',epoch:1,vertices:new Uint8Array(bytes),indices:new Uint8Array(0),cost});
`+stream.slice(stream.indexOf('function terrainUploadBudget'),stream.indexOf('// Sparse deterministic settlement'))+
scenery.slice(scenery.indexOf('function flushScenery('),scenery.indexOf('function pruneFlightScenery('))+`
const KiB=1024;
// Both queues are ready, but one shared allowance, even with a costly upload.
for(let i=0;i<4;i++){finished.push(data(''+i,400*KiB));pending.set(''+i,0);}
sceneDone.push(data('a',500*KiB));
const first=flushWorldStreaming(16);
assert.equal(first.uploaded,3);assert.equal(first.uploadedBytes,1200*KiB);
assert.equal(sceneDone.length,1);assert.deepEqual(order,['t0','t1','t2']);
tick=1;const second=flushWorldStreaming(50);
assert.equal(second.uploaded,1);assert.equal(order.at(-1),'sa');
tick=2;const third=flushWorldStreaming(50);
assert.equal(third.uploaded,1);assert.equal(order.at(-1),'t3');
assert.equal(finished.length,0);assert.equal(pending.size,0);
// Oversize work progresses alone, even on a slow frame.
sceneDone.push(data('large',4*1024*KiB,4));finished.push(data('tiny',8*KiB));tick=3;
assert.equal(flushWorldStreaming(50).uploaded,1);assert.equal(order.at(-1),'slarge');
assert.equal(finished.length,1);tick=4;assert.equal(flushWorldStreaming(16).uploaded,1);
finished.push({...data('old',1),epoch:0},data('0',1),data('slow',16*KiB,5),data('after',16*KiB));tick=6;
assert.equal(flushWorldStreaming(16).uploaded,1);assert.equal(finished[0].key,'after');
// Amortized deletions: retain current geometry and eventually drain pressure.
chunks.clear();meshBytes=0;for(let i=0;i<30;i++){chunks.set(i,{used:i<5?500:0,bytes:1024});meshBytes+=1024;}
assert.equal(pruneTerrainCache(500,5*1024),6);
for(let i=0;i<4;i++)pruneTerrainCache(500,5*1024);
assert.equal(chunks.size,5);for(let i=0;i<5;i++)assert.ok(chunks.has(i));
const cache=new Map();for(let i=0;i<20;i++)cache.set(i,{used:i<4?500:0,n:100});
const p=pruneSceneryCache(cache,500,4*2400,240,()=>{},2,6);assert.equal(p.removed,6);
for(let i=0;i<3;i++)pruneSceneryCache(cache,500,4*2400,240,()=>{},2,6);
assert.equal(cache.size,4);
console.log('Shared upload budget: alternating queues, oversized progress, clock cutoff and bounded eviction passed.');
`,ctx);
const lod=stream.slice(stream.indexOf('function terrainDetailReach'));
const branch=frame.slice(frame.indexOf('let terrainLeaves=[];'),frame.indexOf('\nlet roots='));
vm.runInContext(`
const SIZE=960,cfg={quality:1,groundDetail:1,adaptive:0},chunks=new Map(),active=true,swim=false;
let grounded=false,photo=null,lodX=0,lodZ=0,realDt=.10,tick=1,zoomLOD=1,localVillage=null,nextGroundLeaves=new Map(),groundVisible=[];
const onGround=()=>grounded,renderScale=1,groundRenderScale=1;
const node=(x,z,size)=>({x,z,size,dist:size/2,cx:(x+.5)*size,cz:(z+.5)*size,k:[x,z,size].join(',')});
const ready=tile=>chunks.has(tile.k),visible=()=>true,runwayApproachTile=()=>false;
`+lod+branch+`
const parents=Array.from({length:8},(_,i)=>node(i,0,1920));
for(const p of parents){chunks.set(p.k,{id:p.k});for(let j=0;j<2;j++)for(let i=0;i<2;i++){
 const c=node(p.x*2+i,p.z*2+j,960);chunks.set(c.k,{id:c.k});
}}
function select(){terrainTransitions=0;terrainLeaves.length=0;for(const p of parents)visit(p,true);return terrainLeaves.length;}
for(let i=1;i<=8;i++)assert.equal(select(),8+i*3,'one topology step, all parents/children remain covered');
assert.equal(select(),32);
// Exact ground leaves remain immediate; landing never waits for the visual budget.
grounded=true;for(const p of parents){chunks.get(p.k).lodMix=0;chunks.get(p.k).split=false;}
assert.equal(select(),32);
console.log('Slow-flight quadtree burst: 8 simultaneous splits spread across 8 frames, complete coverage preserved.');
`,vm.createContext({assert,console}));
