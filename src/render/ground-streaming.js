let sceneWorker=null,sceneEpoch=0,scenePending=new Map(),sceneDone=[],groundRenderScale=1,sceneError=false;
try{sceneWorker=new Worker(URL.createObjectURL(new Blob([SCENERY_CODE],{type:'text/javascript'})));sceneWorker.onmessage=e=>{let d=e.data;if(d.kind==='site-survey'){completeSiteSurvey(d);return;}if(d.epoch!==sceneEpoch)return;scenePending.delete(d.kind+':'+d.key);if(d.error){sceneError=true;sceneWorker.terminate();sceneWorker=null;scenePending.clear();failSiteSurveyWorker();return}sceneDone.push(d)};sceneWorker.onerror=()=>{sceneError=true;sceneWorker.terminate();sceneWorker=null;scenePending.clear();failSiteSurveyWorker()};}catch(e){sceneError=true;}
function invalidateScenery(){sceneEpoch++;scenePending.clear();sceneDone.length=0;}
function uploadScene(d){let g=mesh(d.vertices);g.x0=d.x0;g.z0=d.z0;g.local=true;g.colliders=d.colliders;g.ends=d.ends;g.heroTrees=d.heroTrees||[];g.bounds=d.bounds||null;g.used=tick;return g;}
function sceneWorkAvailable(){return scenePending.size+sceneDone.length+(siteSurveyPending?1:0)<3&&(!!sceneWorker||tick%8===0&&fallbackTick!==tick);}
function requestScene(kind,key,tile,m){let id=kind+':'+key;if(scenePending.has(id)||sceneDone.some(d=>d.kind===kind&&d.key===key)||scenePending.size+sceneDone.length+(siteSurveyPending?1:0)>=3)return false;if(sceneWorker){scenePending.set(id,tick);sceneWorker.postMessage({kind,key,tile:kind==='ground'?tile:{x:tile.x,z:tile.z},m:m?{x0:m.x0,z0:m.z0,size:m.size,segments:m.segments,heights:m.heights}:null,cfg:{...cfg,importedAsset:importedModelAtlasReady},landing,epoch:sceneEpoch});return true;} // fallback generates only one cheap tile every few frames
if(tick%8!==0||fallbackTick===tick)return false;fallbackTick=tick;let old=cfg;try{cfg={...cfg,importedAsset:false,groundDetail:0,groundPlants:Math.min(1,cfg.groundPlants),density:Math.min(1,cfg.density)};let d=kind==='ground'?groundTile(tile,m):detailTile(tile.x,tile.z,kind==='distant');(kind==='ground'?groundScenery:detailCache).set(key,uploadScene(d));return true;}finally{cfg=old;}}
let fallbackTick=-1;
function flightSceneStillUseful(d,center,settings,kmh,scale){
 const radius=flightSceneRadius(settings,kmh,scale);
 if(radius<=0)return false;
 const tail=Math.max(0,Math.min(1,(kmh-settings.cutoff)/(settings.off-settings.cutoff)));
 const outer=forestDetailRadius(radius,settings.quality,settings.density,tail);
 return Math.hypot(d.x0+DETAIL*.5-center[0],d.z0+DETAIL*.5-center[2])<=outer+DETAIL*2;
}
function flushScenery(batch=null){
 while(sceneDone.length){
  const d=sceneDone[0];
  if(d.epoch!==sceneEpoch||d.kind!=='ground'&&!flightSceneStillUseful(d,photo?photo.p:pos,cfg,photo||onGround()?0:speed*3.6,currentLodScale())){sceneDone.shift();continue;}
  const cache=d.kind==='ground'?groundScenery:detailCache;
  if(cache.has(d.key)){sceneDone.shift();continue;}
  const bytes=d.vertices.byteLength;
  if(!canStreamUpload(batch,bytes))return;
  sceneDone.shift();cache.set(d.key,uploadScene(d));spendStreamUpload(batch,bytes);
  return;
 }
}
// Byte pressure evicts only old, nonvisible geometry. Keep every mesh
// used in the last two frames so terrain/trees and colliders cannot vanish
// merely because the active view temporarily exceeds its cache target.
function pruneSceneryCache(cache,now,limit,maxAge,remove,protect=2,maxRemove=Infinity){
 let bytes=0,removed=0;
 for(const [k,m] of cache){
  if(now-m.used>maxAge&&removed<maxRemove){remove(m);cache.delete(k);removed++;}
  else bytes+=m.n*24;
 }
 if(bytes>limit&&removed<maxRemove){
  const candidates=[...cache].filter(([_,m])=>now-m.used>protect).sort((a,b)=>a[1].used-b[1].used);
  for(const [k,m] of candidates){
   remove(m);cache.delete(k);bytes-=m.n*24;removed++;
   if(bytes<=limit||removed>=maxRemove)break;
  }
 }
 return {bytes,removed};
}
function pruneFlightScenery(){
 if(tick%5!==0)return;
 pruneSceneryCache(detailCache,tick,[12,40,92][cfg.quality]*1048576,240,m=>gl.deleteBuffer(m.b),2,6);
}
const groundHeroMeshes=new Map();
function clearHeroTrees(){for(const m of groundHeroMeshes.values())gl.deleteBuffer(m.b);groundHeroMeshes.clear();}
function clearGroundScenery(){invalidateScenery();clearHeroTrees();if(gearMesh)gl.deleteBuffer(gearMesh.b);gearMesh=null;gearKey="";for(let m of groundScenery.values())gl.deleteBuffer(m.b);groundScenery.clear();groundLeaves.clear();footMap=footTile=null;groundColliders=[];}
function groundReady(){for(let dx of [-18,0,18])for(let dz of [-18,0,18])if(!groundLeaves.has(Math.floor((pos[0]+dx)/60)+','+Math.floor((pos[2]+dz)/60)+',60'))return false;return true}
function groundBlocked(x,z,solidOnly=false,bottom=-Infinity,allowExit=true){if(stationBlocked(x,z,bottom)||landmarkBlocked(x,z,bottom)||townObstacle(x,z,null,.45,bottom))return true;if(progress.unlimited)for(let r of relicList)if(!progress.cosmetics[r.type]&&(x-r.x)**2+(z-r.z)**2<.95**2&&(bottom===-Infinity||bottom<walkGround(r.x,r.z)+1.6))return true;if(park&&bottom<park.p[1]+4&&(x-park.p[0])**2+(z-park.p[2])**2<81)return true;if(solidOnly)return false;for(let p of groundColliders){if(p.bikeOnly)continue;if((x-p.x)**2+(z-p.z)**2<(p.r+.30)**2){if(bottom!==-Infinity&&p.rise&&bottom>footGround(p.x,p.z)+p.rise)continue;if(allowExit&&mode==='walk'&&(pos[0]-p.x)**2+(pos[2]-p.z)**2<(p.r+.30)**2&&(x-p.x)**2+(z-p.z)**2>(pos[0]-p.x)**2+(pos[2]-p.z)**2)continue;return true;}}return false}
const evergreen=new Set([1,11,30,48,66,71,82,84,86,98,102]),broadleaf=new Set([1,4,8,13,17,25,32,33,42,43,48,50,51,60,64,66,67,68,69,72,73,79,82,86,87,90,91,93,97,99,102]),lush=new Set([1,4,5,8,11,13,17,18,21,22,24,25,26,30,32,33,34,42,43,46,47,48,50,51,59,60,63,64,66,67,68,69,70,71,72,73,77,78,79,82,84,86,87,90,91,93,97,99,102]),sand=new Set([6,12,23,35,53,57,61,62,83,95,100,101]),arid=new Set([2,3,6,10,12,14,15,20,22,23,26,28,31,35,38,39,41,45,49,53,54,55,58,61,62,74,78,83,85,88,92,94,95,96,101]);
