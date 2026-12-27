// Cache only inactive, deterministic site GPU meshes. Active maps keep
// their existing membership, so reflections/draws never include old sites.
// Grounded town meshes depend on streamed footing and are not retained.
const siteMeshCache=new Map();
let siteMeshBytes=0;
const siteMeshStats={hits:0,misses:0,parked:0,evicted:0};
function siteMeshLimit(quality=cfg.quality){return [2,6,12][quality]*1048576;}
function siteMeshKey(kind,id,variant){return kind+':'+id+':'+variant;}
function takeSiteMesh(key){
 const entry=siteMeshCache.get(key);
 if(!entry){siteMeshStats.misses++;return null;}
 siteMeshCache.delete(key);siteMeshBytes-=entry.bytes;siteMeshStats.hits++;
 return entry.mesh;
}
function parkSiteMesh(key,mesh){
 if(!mesh)return;
 const bytes=mesh.n*24;
 // Never retain an over-budget or invalid mesh. A single owner is
 // responsible for every inactive buffer until it is next taken.
 if(!Number.isFinite(bytes)||bytes<0||bytes>siteMeshLimit()){gl.deleteBuffer(mesh.b);return;}
 const previous=siteMeshCache.get(key);
 if(previous){
  if(previous.mesh===mesh)return;
  gl.deleteBuffer(previous.mesh.b);siteMeshBytes-=previous.bytes;
  siteMeshCache.delete(key);
 }
 siteMeshCache.set(key,{mesh,bytes});siteMeshBytes+=bytes;siteMeshStats.parked++;
}
function pruneSiteMeshCache(limit=siteMeshLimit(),maxRemove=6){
 // Insertion order is the inactive LRU: taking removes a key, parking
 // again makes it newest. Bound deletion bursts and leave active meshes
 // alone. Bytes can temporarily exceed the soft budget after a warp.
 let removed=0;
 for(const [key,entry] of siteMeshCache){
  if((siteMeshBytes<=limit&&siteMeshCache.size<=64)||removed>=maxRemove)break;
  gl.deleteBuffer(entry.mesh.b);siteMeshCache.delete(key);
  siteMeshBytes-=entry.bytes;removed++;siteMeshStats.evicted++;
 }
 return removed;
}
