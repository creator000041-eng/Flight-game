import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const seam=fs.readFileSync('src/render/terrain-seams.js','utf8');
const controller=fs.readFileSync('src/render/seam-streaming.js','utf8');
const worker=seam+fs.readFileSync('src/workers/seams.js','utf8');
const stream=fs.readFileSync('src/render/streaming.js','utf8');
const activeWorkers=[],posted=[],transfers=[];
class TestWorker{
 constructor(){this.pending=[];this.dead=false;this.ctx=vm.createContext({postMessage:data=>{this.result=structuredClone(data)},onmessage:null});vm.runInContext(worker,this.ctx);activeWorkers.push(this);}
 postMessage(job,transfer=[]){assert.ok(!this.dead);
  const bytes=transfer.reduce((n,b)=>n+b.byteLength,0),copy=structuredClone(job,{transfer});
  assert.ok(transfer.every(b=>b.byteLength===0),'transfer detaches only copied buffers');
  transfers.push({count:transfer.length,bytes});posted.push(copy);this.pending.push(copy);
 }
 pump(){assert.ok(this.pending.length&&!this.dead);this.ctx.onmessage({data:this.pending.shift()});this.onmessage({data:this.result});}
 terminate(){this.dead=true;}
}
const ctx=vm.createContext({assert,console,Worker:TestWorker,URL:{createObjectURL:()=>1,revokeObjectURL:()=>{}},Blob:class{},SEAM_CODE:'test',activeWorkers,posted,transfers});
vm.runInContext(`
const cfg={quality:1};let tick=0,meshBytes=0,clock=0,uploads=0,bound=null;
const performance={now:()=>clock};
const gl={ARRAY_BUFFER:1,ELEMENT_ARRAY_BUFFER:2,STATIC_DRAW:3,
 createBuffer(){return {deleted:false}},bindBuffer(_,b){assert.ok(!b.deleted);bound=b},
 bufferData(_,data){assert.ok(bound&&!bound.deleted);bound.data=data.slice();uploads++},
 deleteBuffer(b){assert.ok(b&&!b.deleted,'buffer deleted exactly once');b.deleted=true}};
`+seam+controller+stream.slice(stream.indexOf('function terrainUploadBudget'),stream.indexOf('function flushTerrain'))+`
let serial=0;
function tile(x,z,size,s,offset=0,runway=false){
 const v=new Float32Array((s+1)**2*6),norm=new Int8Array((s+1)**2*2);
 for(let j=0;j<=s;j++)for(let i=0;i<=s;i++){
  const q=j*(s+1)+i,X=x+i*size/s,Z=z+j*size/s;
  v.set([i*size/s,1300+350*Math.sin(X/1400)*Math.cos(Z/610)+offset,j*size/s,.3,.5,.7],q*6);
  norm[q*2]=Math.round(20*Math.sin(X/720));norm[q*2+1]=Math.round(20*Math.cos(Z/300));
 }
 const m={serial:++serial,x0:x,z0:z,size,segments:s,runwayProtected:runway,baseVertices:v,baseNormals:norm,
  b:{data:v.slice(),deleted:false},styleB:{data:norm.slice(),deleted:false},baseIB:{deleted:false},baseN:123,n:123};
 m.baseB=m.b;m.baseStyleB=m.styleB;m.ib=m.baseIB;
 return m;
}
const leaf=m=>({m,mask:0}),left=tile(-1920,0,1920,13),right=tile(0,0,1920,17,12);
const children=[tile(0,0,960,23,8),tile(960,0,960,20,-8),tile(0,960,960,21,4),tile(960,960,960,26,-7)];
const old=[left,right].map(leaf),next=[left,...children].map(leaf);
assert.ok(seamCovers(old,next));assert.ok(seamCovers(next,old));
assert.ok(!seamCovers(next.slice(0,-1),old));
assert.ok(!seamCovers(old,[leaf(tile(1920,0,1920,15))]));
function equalTyped(a,b){assert.equal(a.length,b.length);for(let i=0;i<a.length;i++)assert.equal(a[i],b[i]);}
function exact(leaves){
 const plan=seamPlan(leaves.filter(e=>e.mask>=0).map(e=>e.m),leaves.filter(e=>e.mask<0).map(e=>e.m));
 for(const [m,p] of plan){
  const expected=seamGeometry(m,p);
  if(expected){
   assert.ok(m.seamIB&&!m.seamIB.deleted,'matched stitched geometry');
   equalTyped(expected.vertices,m.b.data);equalTyped(expected.styleNormals,m.styleB.data);equalTyped(expected.indices,m.ib.data);
   assert.equal(JSON.stringify(m.seamStage.drawBounds),JSON.stringify(expected.drawBounds),'installed bounds follow the exact staged geometry');
  }else {assert.equal(m.b,m.baseB,'base geometry');assert.equal(m.seamStage,null,'base geometry restores base bounds');}
  assert.ok(!m.baseB.deleted&&!m.baseStyleB.deleted);
 }
}
let shown=selectTerrainSeams(old,false);assert.equal(shown,old);exact(shown);
const oldHandles=old.map(e=>e.m.b),oldMask=terrainSeamLayout,initialUploads=uploads;
tick++;shown=selectTerrainSeams(next,false);assert.equal(shown,old);assert.equal(uploads,initialUploads);assert.equal(terrainSeamLayout,oldMask);
assert.equal(activeWorkers.length,1);assert.equal(posted.length,1);
assert.ok(posted[0].tiles.every(t=>t.source));
activeWorkers[0].pump();
assert.ok(seamJob.changes.length>1);const changes=seamJob.changes.length;
let stagingFrames=0;
while(!seamReady(seamJob)){
 const b=beginStreamBatch(60);flushSeamStages(b);stagingFrames++;assert.ok(b.uploaded<=1);
 if(!seamReady(seamJob)){tick++;shown=selectTerrainSeams(next,false);assert.equal(shown,old);assert.deepEqual(old.map(e=>e.m.b),oldHandles);assert.equal(terrainSeamLayout,oldMask);}
 assert.ok(stagingFrames<30);
}
tick++;shown=selectTerrainSeams(next,false);assert.equal(shown,next);exact(shown);
assert.equal(seamStats.committed,1);assert.equal(seamJob,null);assert.ok(stagingFrames>=2);assert.equal(terrainSeamLayout,terrainSeamKey(next));
// Stable frames neither start a job nor upload geometry.
const stableUploads=uploads;for(let i=0;i<10;i++){tick++;assert.equal(selectTerrainSeams(next,false),next);}assert.equal(uploads,stableUploads);assert.equal(posted.length,1);
// Change to a dithered parent/child transition. Reuse all known source arrays.
const transition=[...next.map(e=>e.m===left?e:{...e,mask:.4}),{m:right,mask:-.4}];
tick++;assert.equal(selectTerrainSeams(transition,false),next);
assert.ok(posted[1].tiles.filter(t=>t.serial!==right.serial).every(t=>!t.source));
activeWorkers[0].pump();
while(!seamReady(seamJob))flushSeamStages(beginStreamBatch(60));
tick++;shown=selectTerrainSeams(transition,false);exact(shown);assert.equal(shown,transition);
// A pending transition may return to the old layout or expand into a
// new territory. Cancel it, free staged buffers, and render complete exact
// coverage synchronously in the same frame.
tick++;selectTerrainSeams(old,false);activeWorkers[0].pump();flushSeamStages(beginStreamBatch(60));
const discard=seamJob.stages.flatMap(c=>c.stage?[c.stage.b,c.stage.ib]:[]);
const outside=tile(1920,0,1920,15,2),expanded=[...old,leaf(outside)];
tick++;shown=selectTerrainSeams(expanded,false);assert.equal(shown,expanded);exact(shown);assert.ok(discard.every(b=>b.deleted));
assert.equal(seamJob,null);
// Worker failure, stalls, and reset cannot leave staged work installed.
tick++;selectTerrainSeams([...next,leaf(outside)],false);assert.ok(seamJob);
activeWorkers[0].onerror();assert.ok(seamWorkerFailed);assert.equal(seamJob,null);
tick++;shown=selectTerrainSeams([...next,leaf(outside)],false);exact(shown);
const beforeGroundUploads=uploads;
tick++;selectTerrainSeams([...old,...children.map(leaf),leaf(outside)],true);
assert.equal(uploads,beforeGroundUploads,'ground restoration is pointer swap only');
for(const m of [left,right,outside,...children]){assert.equal(m.b,m.baseB);assert.equal(m.styleB,m.baseStyleB);assert.equal(m.seamIB,null);}
assert.equal(meshBytes,0,'all extra staged/active GPU allocation reclaimed');
// A late message from a cancelled, still-running job is ignored. A
// runway-protected leaf is never deferred behind the previous partition.
seamWorkerFailed=false;resetSeamStreaming();tick++;
selectTerrainSeams(old,false);tick++;selectTerrainSeams(next,false);
const late=activeWorkers.at(-1);assert.ok(seamJob.waiting);
tick++;assert.equal(selectTerrainSeams(expanded,false),expanded);const expandedKey=terrainSeamLayout;
assert.ok(seamJob.cancelled);late.pump();assert.equal(seamJob,null);assert.equal(terrainSeamLayout,expandedKey);exact(expanded);
const runway=tile(0,0,960,60,0,true);
const runwayTarget=[left,runway,...children.slice(1),outside].map(leaf);
assert.ok(seamRunwayNeeded(expanded,runwayTarget));
tick++;assert.equal(selectTerrainSeams(runwayTarget,false),runwayTarget);exact(runwayTarget);
assert.equal(seamJob,null);
// An unavailable or stalled worker fails safely and leaves no indefinitely
// frozen partition.
tick++;selectTerrainSeams(expanded,false);assert.ok(seamJob?.waiting);
clock+=5001;tick++;assert.equal(selectTerrainSeams(expanded,false),expanded);
assert.ok(seamWorkerFailed);assert.equal(seamStats.lastFailure,'worker response timed out');exact(expanded);
selectTerrainSeams([...expanded,...children.map(leaf),leaf(runway)],true);assert.equal(meshBytes,0);

// A large cold partition goes through a real structuredClone transfer in
// this mock; original immutable main arrays and ground restoration survive.
seamWorkerFailed=false;resetSeamStreaming();cfg.quality=1;
const parents=[],wide=[];
for(let j=0;j<3;j++)for(let i=0;i<2;i++){
 const x=(i-1)*1920,z=(j-1)*1920;parents.push(leaf(tile(x,z,1920,20)));
 for(let b=0;b<2;b++)for(let a=0;a<2;a++)wide.push(leaf(tile(x+a*960,z+b*960,960,90+(a+b)%2,a*4+b*3)));
}
const bytes=wide.reduce((n,{m})=>n+m.baseVertices.byteLength+m.baseNormals.byteLength,0);
assert.ok(bytes>=4*1048576&&bytes<8*1048576);
const beforeTransfer=seamStats.sourceTransfers;
selectTerrainSeams(parents,false);assert.ok(seamCovers(parents,wide));
tick++;assert.equal(selectTerrainSeams(wide,false),parents);
assert.equal(seamStats.sourceTransfers,beforeTransfer+1);assert.equal(transfers.at(-1).bytes,bytes);
assert.equal(transfers.at(-1).count,wide.length*2);
for(const {m} of wide){equalTyped(m.baseVertices,m.baseB.data);equalTyped(m.baseNormals,m.baseStyleB.data);}
const large=activeWorkers.at(-1);large.pump();
while(!seamReady(seamJob))flushSeamStages(beginStreamBatch(60));
tick++;assert.equal(selectTerrainSeams(wide,false),wide);exact(wide);
const reuse=wide.map(e=>({...e,mask:.5})); // same physical partition, no extra bytes.
assert.equal(terrainSeamKey(reuse),terrainSeamKey(wide));
selectTerrainSeams(wide,true);assert.equal(meshBytes,0);
for(const {m} of wide){equalTyped(m.baseVertices,m.baseB.data);equalTyped(m.baseNormals,m.baseStyleB.data);}
// Failure after transferring copies must still use intact main originals.
seamWorkerFailed=false;resetSeamStreaming();selectTerrainSeams(parents,false);
tick++;selectTerrainSeams(wide,false);assert.equal(seamStats.sourceTransfers,beforeTransfer+2);
activeWorkers.at(-1).onerror();assert.ok(seamWorkerFailed);
tick++;assert.equal(selectTerrainSeams(wide,false),wide);exact(wide);
selectTerrainSeams(wide,true);assert.equal(meshBytes,0);
for(const {m} of wide){equalTyped(m.baseVertices,m.baseB.data);equalTyped(m.baseNormals,m.baseStyleB.data);}
seamWorkerFailed=false;cfg.quality=0;resetSeamStreaming();
const transferBeforeCap=seamStats.sourceTransfers;
assert.equal(requestSeamJob([...wide,...wide], 'over-cap'),false);
assert.equal(seamStats.sourceTransfers,transferBeforeCap);assert.equal(seamWorker,null);
console.log('Large seam source transfer:',{bytes,sourceTransfers:seamStats.sourceTransfers,sourceTransferBytes:seamStats.sourceTransferBytes,originalsIntact:true,capped:true});
console.log('Async seam transaction: byte-identical geometry, '+changes+' changed meshes, '+stagingFrames+' staging frames, no partial installs; source reuse and fallback paths passed.');
`,ctx);
