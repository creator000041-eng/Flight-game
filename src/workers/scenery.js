
onmessage=e=>{let t=e.data;try{cfg=t.cfg;landing=t.landing;let g=t.kind==='ground'?groundTile(t.tile,t.m):detailTile(t.tile.x,t.tile.z,t.kind==='distant');postMessage({key:t.key,kind:t.kind,epoch:t.epoch,...g},[g.vertices.buffer])}catch(err){postMessage({key:t.key,kind:t.kind,epoch:t.epoch,error:String(err)})}};
// Sparse deterministic settlement sites. Shared by main renderer and scenery worker.

