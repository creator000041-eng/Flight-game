
// Bounds are calculated in the worker, never by scanning a large mesh on
// the render thread. Only flight/distant tiles need this frustum metadata.
function sceneBounds(v,x0,z0){
 if(!v.length)return null;
 let x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity;
 for(let i=0;i<v.length;i+=6){
  x=Math.min(x,v[i]);X=Math.max(X,v[i]);y=Math.min(y,v[i+1]);Y=Math.max(Y,v[i+1]);z=Math.min(z,v[i+2]);Z=Math.max(Z,v[i+2]);
 }
 return [x+x0,y,z+z0,X+x0,Y,Z+z0];
}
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
 try{cfg=t.cfg;landing=t.landing;let g=t.kind==='ground'?groundTile(t.tile,t.m):detailTile(t.tile.x,t.tile.z,t.kind==='distant');postMessage({key:t.key,kind:t.kind,epoch:t.epoch,...g,bounds:t.kind==='ground'?null:sceneBounds(g.vertices,g.x0,g.z0)},[g.vertices.buffer])}
 catch(err){postMessage({key:t.key,kind:t.kind,epoch:t.epoch,error:String(err)})}
};
// Sparse deterministic settlement sites. Shared by main renderer and scenery worker.

