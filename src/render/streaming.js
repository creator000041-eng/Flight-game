
const chunks=new Map(),SIZE=960,pending=new Map(),finished=[];let tick=0,renderScale=1,fps=60,epoch=0,worker=null,workerURL=null,meshBytes=0;
const terrainIndices=new Map();
function gridBuffer(data,segments){
 let shared=terrainIndices.get(segments);
 if(!shared){
  const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.indices,gl.STATIC_DRAW);
  shared={ib,refs:0,bytes:data.indices.byteLength};
  terrainIndices.set(segments,shared);meshBytes+=shared.bytes;
 }
 shared.refs++;return shared.ib;
}
function freeMesh(m){gl.deleteBuffer(m.b);if(m.styleB)gl.deleteBuffer(m.styleB);if(m.water)gl.deleteBuffer(m.water.b);if(m.seamIB)gl.deleteBuffer(m.seamIB);if(m.baseIB){const shared=terrainIndices.get(m.segments);
 if(shared&&!--shared.refs){gl.deleteBuffer(shared.ib);terrainIndices.delete(m.segments);meshBytes-=shared.bytes}
 meshBytes-=(m.bytes||0)+(m.seamBytes||0);}}
function clearTerrain(){terrainSeamLayout="";if(!begun)prepareValley();epoch++;pending.clear();finished.length=0;for(let m of chunks.values())freeMesh(m);chunks.clear();}
function uploadTerrain(data){let segments=Math.round((Math.sqrt(data.indices.length/6+4)-2));let N=segments+1,heights=new Float32Array(N*N);for(let i=0;i<heights.length;i++)heights[i]=data.vertices[i*6+1];let b=gl.createBuffer(),ib=gridBuffer(data,segments);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data.vertices,gl.STATIC_DRAW);let styleB=null;if(data.styleNormals){styleB=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,styleB);gl.bufferData(gl.ARRAY_BUFFER,data.styleNormals,gl.STATIC_DRAW);}let water=null;if(data.water&&data.water.length){water=mesh(data.water);Object.assign(water,{x0:data.x0,z0:data.z0,local:true});}let size=data.vertices[segments*6],air=size>=SIZE,sourceBytes=data.vertices.byteLength+(data.styleNormals?.byteLength||0),bytes=sourceBytes*(air?2:1)+heights.byteLength+(data.water?data.water.byteLength:0);meshBytes+=bytes;return {b,ib,baseIB:ib,baseN:data.indices.length,runwayProtected:air&&size<=SIZE&&runwayTile(data.x0+size*.5,data.z0+size*.5,size),baseVertices:air?data.vertices:null,baseNormals:air?data.styleNormals:null,serial:++terrainMeshSerial,styleB,water,n:data.indices.length,x0:data.x0,z0:data.z0,minY:data.minY,maxY:data.maxY,bytes,used:tick,segments,heights,size,reflectionSamples:waterPlaneSamples(data,segments)};}
function makeWorker(){try{workerURL=URL.createObjectURL(new Blob([WORKER_CODE],{type:'text/javascript'}));worker=new Worker(workerURL);worker.onmessage=e=>{let d=e.data;if(d.epoch!==epoch)return;if(d.error){worker.terminate();worker=null;pending.clear();return}finished.push(d)};worker.onerror=()=>{worker.terminate();worker=null;pending.clear()};}catch(e){worker=null;}}
makeWorker();
function terrainUploadBudget(ms){
 return ms>45?{count:1,time:1}:ms>24?{count:2,time:1.5}:{count:4,time:2.5};
}
function flushTerrain(ms=16){const budget=terrainUploadBudget(ms);let start=performance.now(),n=0;while(finished.length&&n<budget.count&&(n===0||performance.now()-start<budget.time)){let d=finished.shift();if(d.epoch!==epoch)continue;pending.delete(d.key);if(chunks.has(d.key))continue;chunks.set(d.key,uploadTerrain(d));n++;}}
// Sparse deterministic settlement sites. Shared by main renderer and scenery worker.


// Persistent progression. No purchases or network connection required.
const SHIP_LEVEL_MAX=5,PROGRESS_KEY='flight.expedition.progress.v1';
let progress={engine:0,steer:0,unlimited:false,claimed:{},legendary:{},cosmetics:{},skin:"stock",badges:{},announced:{},trailMetres:0},saveAvailable=true;
try{let p=JSON.parse(localStorage.getItem(PROGRESS_KEY)||'null');if(p&&typeof p==='object'){progress.trailMetres=Number.isFinite(p.trailMetres)?Math.max(0,p.trailMetres):0;
 for(const id of ['survey','recovery','nightRide']){
  if(typeof p.badges?.[id]==='string')progress.badges[id]=p.badges[id];
  if(p.announced?.[id])progress.announced[id]=1;
 }progress.bicycle=p.bicycle===true;progress.floodlights=p.floodlights===true;progress.shipDark=p.shipDark===true;progress.bikeDark=p.bikeDark===true;progress.engine=clamp(Math.floor(Number(p.engine)||0),0,SHIP_LEVEL_MAX);progress.steer=clamp(Math.floor(Number(p.steer)||0),0,SHIP_LEVEL_MAX);progress.unlimited=p.unlimited===true&&progress.engine===SHIP_LEVEL_MAX&&progress.steer===SHIP_LEVEL_MAX;if(p.claimed&&typeof p.claimed==='object'&&!Array.isArray(p.claimed))progress.claimed=p.claimed;if(p.legendary&&typeof p.legendary==='object'&&!Array.isArray(p.legendary))progress.legendary=p.legendary;if(p.cosmetics&&typeof p.cosmetics==='object'&&!Array.isArray(p.cosmetics))progress.cosmetics=p.cosmetics;if(typeof p.skin==='string')progress.skin=p.skin;}}catch(e){saveAvailable=false;}

// Extend refinement on capable systems, including accounts with older
// saved quality presets. Adaptive resolution scales the *extra* reach down
// smoothly as performance falls; the original LOD thresholds remain the floor.
function terrainDetailReach(quality,grounded,scale=1){
 const base=grounded?1:([1,1.10,1.20][quality]??1);
 return base*lodAreaMultiplier(quality,scale);
}
function lodAreaMultiplier(quality,scale=1){
 const bonus=[0,.12,.20][quality]??0;
 const headroom=Math.max(0,Math.min(1,(scale-.8)/.2));
 return 1+bonus*headroom;
}
function currentLodScale(){
 return cfg.adaptive?(onGround()?groundRenderScale:renderScale):1;
}
function groundSceneryReach(){
 return cfg.groundRange*lodAreaMultiplier(cfg.quality,currentLodScale());
}
function terrainLodMix(previous,split,seconds){
 const target=split?1:0;
 const step=Math.max(0,Math.min(.075,seconds))/.45;
 if(Math.abs(target-previous)<=step+1e-9)return target;
 return target>previous?previous+step:previous-step;
}

// Visual transitions are opportunistic. During frame stalls, render the
// ready leaf directly rather than multiplying geometry and fragment work.
function lodTransitionBudget(quality,seconds){
 if(quality===0||seconds>.075)return 0;
 if(seconds>.033)return quality===2?2:1;
 return quality===2?5:3;
}
