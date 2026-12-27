// CPU stitching runs in a single lazy Worker. Keep rendering the previous
// valid partition while the new one is planned, built, and uploaded.
// Never mix old/new edge versions in one rendered partition.
let seamWorker=null,seamWorkerURL=null,seamWorkerFailed=false,seamKnown=new Set(),seamJob=null,seamSequence=0,seamCommitted=[];
const seamStats={requested:0,committed:0,fallbacks:0,cancelled:0,staged:0,workerFailures:0,lastFailure:null,sourceTransfers:0,sourceTransferBytes:0};
function seamFoot(m){return m.x0+','+m.z0+','+m.size;}
function seamCovers(cover,wanted){
 const have=new Set(cover.filter(e=>e.mask>=0).map(e=>seamFoot(e.m)));
 // Quadtree leaves are aligned even for negative world coordinates.
 function covered(x,z,size){
  for(let s=size;s<=15360;s*=2){
   if(have.has(Math.floor(x/s)*s+','+Math.floor(z/s)*s+','+s))return true;
  }
  if(size<=960)return false;
  const h=size/2;
  return covered(x,z,h)&&covered(x+h,z,h)&&covered(x,z+h,h)&&covered(x+h,z+h,h);
 }
 for(const {m,mask} of wanted)if(mask>=0&&!covered(m.x0,m.z0,m.size))return false;
 return true;
}
function seamRunwayNeeded(cover,wanted){
 const ids=new Set(cover.map(e=>e.m.serial));
 return wanted.some(e=>e.m.runwayProtected&&!ids.has(e.m.serial));
}
function seamDropJob(job){
 if(!job||job.cancelled)return;
 job.cancelled=true;seamStats.cancelled++;
 for(const c of job.stages)seamRelease(c.stage);
 job.stages=[];job.changes=null;
 if(!job.waiting&&seamJob===job)seamJob=null;
}
function resetSeamStreaming(){
 seamDropJob(seamJob);
 if(seamWorker)seamWorker.terminate();
 if(seamWorkerURL)URL.revokeObjectURL(seamWorkerURL);
 seamWorkerURL=null;seamWorker=null;seamJob=null;seamKnown.clear();seamCommitted=[];
 terrainSeamLayout="";
}
function failSeamWorker(reason){
 seamStats.workerFailures++;seamStats.lastFailure=String(reason||"worker error");
 resetSeamStreaming();seamWorkerFailed=true;
}
function ensureSeamWorker(){
 if(seamWorkerFailed)return false;
 if(seamWorker)return true;
 try{
  seamWorkerURL=URL.createObjectURL(new Blob([SEAM_CODE],{type:'text/javascript'}));
  seamWorker=new Worker(seamWorkerURL);const owner=seamWorker;
  seamWorker.onmessage=({data})=>{
   const j=seamJob;
   if(seamWorker!==owner||!j||j.id!==data.id)return;
   j.waiting=false;
   if(j.cancelled){seamJob=null;return;}
   if(data.error){failSeamWorker(data.error);return;}
   j.changes=data.changes;j.index=0;
  };
  seamWorker.onerror=seamWorker.onmessageerror=e=>{if(seamWorker===owner)failSeamWorker(e?.message||"worker message error");};
  return true;
 }catch(e){failSeamWorker(e);return false;}
}
function seamSourceArray(view,transfer){
 if(!view||!transfer)return view;
 // Copy only this typed view, never transfer/detach the authoritative
 // main-thread base array needed for fallback, terrain and collision.
 const copy=view.slice();
 transfer.push(copy.buffer);
 return copy;
}
function requestSeamJob(leaves,key){
 if(seamJob)return false;
 let sourceBytes=0,freshBytes=0;
 for(const {m} of leaves){
  const bytes=(m.baseVertices?.byteLength||0)+(m.baseNormals?.byteLength||0);
  sourceBytes+=bytes;
  if(!seamKnown.has(m.serial))freshBytes+=bytes;
 }
 // A worker needs its own immutable copies; don't make a second unbounded
 // terrain cache on low-memory systems. Rare huge selections stay exact
 // through the existing synchronous path.
 if(sourceBytes>[8,16,24][cfg.quality]*1048576){resetSeamStreaming();return false;}
 if(!ensureSeamWorker())return false;
 // Large cold batches spend measurable main-thread time inside structured
 // clone. Copy the exact new source views once and transfer ownership.
 // Small batches keep the original simpler clone path; copies are bounded
 // by the same source cap and never retained in the main transaction.
 const transfer=freshBytes>=4*1048576?[]:null;
 const id=++seamSequence,tiles=[],known=new Set(),byId=new Map();
 try{
  for(const {m,mask} of leaves){
   const fresh=!seamKnown.has(m.serial);
   known.add(m.serial);byId.set(m.serial,m);
   const tile={serial:m.serial,overlay:mask<0,version:m.seamVersion||0};
   if(fresh)tile.source={x0:m.x0,z0:m.z0,size:m.size,segments:m.segments,
    runwayProtected:m.runwayProtected,water:!!m.water,baseVertices:seamSourceArray(m.baseVertices,transfer),
    baseNormals:seamSourceArray(m.baseNormals,transfer)};
   // A synchronous fallback has no worker version, but can still reuse
   // an identical plan. Cloning is restricted to newly known/reset tiles.
   if((fresh||!tile.version)&&m.seamPlan)tile.previousPlan=m.seamPlan;
   tiles.push(tile);
  }
  seamJob={id,key,leaves:leaves.map(e=>({...e})),byId,waiting:true,started:performance.now(),stages:[],changes:null,index:0,cancelled:false};
  if(transfer){seamWorker.postMessage({id,tiles},transfer);seamStats.sourceTransfers++;seamStats.sourceTransferBytes+=freshBytes;}
  else seamWorker.postMessage({id,tiles});
  seamKnown=known;seamStats.requested++;return true;
 }catch(e){failSeamWorker(e);return false;}
}
// Stage at most one changed mesh per call using the existing combined
// terrain/scenery upload budget. Pure metadata/restores are inexpensive.
function flushSeamStages(batch){
 const j=seamJob;
 if(!j||j.waiting||j.cancelled||!j.changes)return;
 while(j.index<j.changes.length){
  const c=j.changes[j.index],m=j.byId.get(c.serial);
  if(!m||m.disposed){seamDropJob(j);return;}
  const d=c.data,bytes=d?d.vertices.byteLength+(m.baseStyleB||m.styleB?d.styleNormals.byteLength:0)+d.indices.byteLength:0;
  if(d&&!canStreamUpload(batch,bytes))return;
  let stage=null;
  try{stage=seamStage(d,!!(m.baseStyleB||m.styleB));}
  catch(e){failSeamWorker(e);return;}
  j.stages.push({m,stage,plan:c.plan});j.index++;c.data=null;
  if(d){spendStreamUpload(batch,bytes);seamStats.staged++;return;}
 }
}
function seamReady(j){return j&&!j.cancelled&&!j.waiting&&j.changes&&j.index===j.changes.length;}
function seamTouch(leaves){for(const {m} of leaves)m.used=tick;}
function selectTerrainSeams(leaves,grounded){
 // Ground/landing uses the authoritative original mesh immediately.
 if(grounded){
  if(seamWorker||seamJob)resetSeamStreaming();else seamCommitted=[];
  return updateTerrainSeams(leaves,true);
 }
 const key=terrainSeamKey(leaves);
 if(key===terrainSeamLayout){
  seamCommitted=leaves;seamTouch(leaves);
  // If the camera reverted to the already rendered layout, discard the
  // obsolete transaction instead of applying its staged buffers later.
  if(seamJob&&seamJob.key!==key)seamDropJob(seamJob);
  return leaves;
 }
 // A camera entering new territory cannot wait with missing terrain.
 // Also preserve immediate runway refinement and the no-worker fallback.
 if(!seamCommitted.length||seamWorkerFailed||!seamCovers(seamCommitted,leaves)||seamRunwayNeeded(seamCommitted,leaves)){
  seamDropJob(seamJob);seamStats.fallbacks++;
  seamCommitted=updateTerrainSeams(leaves,false);seamTouch(seamCommitted);return seamCommitted;
 }
 let j=seamJob;
 if(j&&j.waiting&&performance.now()-j.started>5000){
  failSeamWorker("worker response timed out");seamStats.fallbacks++;
  seamCommitted=updateTerrainSeams(leaves,false);seamTouch(leaves);return seamCommitted;
 }
 if(seamReady(j)){
  // While a job was being built the desired LOD may have moved again.
  // Apply it only if its partition still covers the whole desired region.
  if(seamCovers(j.leaves,leaves)&&!seamRunwayNeeded(j.leaves,leaves)){
   for(const c of j.stages)installTerrainSeam(c.m,c.stage,c.plan,j.id);
   for(const {m} of j.leaves)m.seamVersion=j.id;
   terrainSeamLayout=j.key;
   seamCommitted=j.key===key?leaves:j.leaves;
   seamStats.committed++;seamJob=null;
  }else seamDropJob(j);
 }
 if(!seamJob&&terrainSeamLayout!==key){
  if(!requestSeamJob(leaves,key)){
   seamStats.fallbacks++;seamCommitted=updateTerrainSeams(leaves,false);
  }
 }
 // Protect both the old displayed geometry and the pending selection from
 // cache eviction until a transaction is published or cancelled.
 if(seamJob&&!seamJob.cancelled)seamTouch(seamJob.leaves);
 seamTouch(seamCommitted);
 return seamCommitted;
}
