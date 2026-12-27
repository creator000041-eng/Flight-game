
onmessage=e=>{
 const t=e.data;
 if(t.kind==='site-survey'){
  // Deterministic object data only; no buffers, no scenery epoch, no
  // dependency on worker cfg/landing. Preserve the scenery worker on error.
  try{
   const site=t.survey==='town'?townSite(t.candidate):t.survey==='landmark'?lmSite(t.candidate):null;
   postMessage({kind:'site-survey',survey:t.survey,id:t.candidate.id,token:t.token,site:site??null});
  }catch(err){postMessage({kind:'site-survey',survey:t.survey,id:t.candidate?.id,token:t.token,error:String(err)});}
  return;
 }
 try{cfg=t.cfg;landing=t.landing;let g=t.kind==='ground'?groundTile(t.tile,t.m):detailTile(t.tile.x,t.tile.z,t.kind==='distant');postMessage({key:t.key,kind:t.kind,epoch:t.epoch,...g,bounds:t.kind==='ground'?g.bounds:sceneBounds(g.vertices,g.x0,g.z0)},[g.vertices.buffer])}
 catch(err){postMessage({key:t.key,kind:t.kind,epoch:t.epoch,error:String(err)})}
};
// Sparse deterministic settlement sites. Shared by main renderer and scenery worker.

