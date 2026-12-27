function cancelSettings(){
 editing=null;progress.skin=savedSkin;saveProgress();$('settings').style.display='none';menu.style.display='grid';updateQuickGuide();
}
let savedSkin=progress.skin;
$('cancelSettings').onclick=cancelSettings;
syncSession();

// Begin refining before the station mesh enters its 8.5 km draw range.
function runwayApproachTile(tile){
 return tile.size>SIZE&&tile.dist<=10000+tile.size/2&&(tile.runway??runwayTile(tile.cx,tile.cz,tile.size));
}
// The nearest 60 m Low grid uses 5 m cells; a 120 m Low tile used
// 10 m cells, which can miss the narrow graded lane and bury its dirt
// ribbon. Mark only the intermediate tiles crossed by a real trail.
// The routes are world-fixed. A 3 m expanded tile contains the entire
// 2.7 m half-width ribbon (including its outer turn joins).
const trailSupport120=new Map(); // numeric x column -> Set of numeric z rows
for(const s of stationList)if(s.trail)for(let i=1;i<s.trail.length;i++){
 const a=s.trail[i-1],b=s.trail[i],ax=s.x+a[0],az=s.z+a[2],bx=s.x+b[0],bz=s.z+b[2],dx=bx-ax,dz=bz-az;
 for(let z=Math.floor((Math.min(az,bz)-3)/120);z<=Math.floor((Math.max(az,bz)+3)/120);z++)
 for(let x=Math.floor((Math.min(ax,bx)-3)/120);x<=Math.floor((Math.max(ax,bx)+3)/120);x++){
  const x0=x*120-3,x1=(x+1)*120+3,z0=z*120-3,z1=(z+1)*120+3;
  let lo=0,hi=1;
  if(dx){const u=(x0-ax)/dx,v=(x1-ax)/dx;lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));}
  else if(ax<x0||ax>x1)continue;
  if(dz){const u=(z0-az)/dz,v=(z1-az)/dz;lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));}
  else if(az<z0||az>z1)continue;
  if(lo<=hi){let rows=trailSupport120.get(x);if(!rows)trailSupport120.set(x,rows=new Set());rows.add(z);}
 }
}
function resolutionFor(x,z,size){
 // Match the adjoining Low 60 m mesh's 5 m grid only on these tiles.
 if(size===120&&cfg.groundDetail===0&&trailSupport120.get(x)?.has(z))return 24;
 if(size>SIZE){
  const base=(size===1920?[13,18,24]:[10,14,20])[cfg.quality];
  // The opening lake and cliffs are the most conspicuous coarse meshes
  // during streaming. Refine only the handful covering the scenic basin.
  const touchesLake=x*size<8870&&(x+1)*size>5300&&z*size<8650&&(z+1)*size>6980;
  return cfg.quality>0&&touchesLake&&size<=3840?Math.max(base,size===1920?32:24):base;
 }
 // Keep intermediate town tiles graded while the 1 m grid streams.
 if(size>=60&&size<=480&&townAt((x+.5)*size,(z+.5)*size,size/2)){
  if(size===60)return 60;
  return Math.max(size/10,(size===120?[12,24,40]:[10,16,24])[cfg.groundDetail]);
 }
 if(size>=240){
  const base=size===SIZE?[20,40,60][cfg.quality]:[10,16,24][cfg.groundDetail];
  return runwayTile((x+.5)*size,(z+.5)*size,size)?Math.max(base,Math.ceil(size/runwayCell)):base;
 }

 return (size<=120?[12,24,40]:[10,16,24])[cfg.groundDetail];
}
// Reuse immutable quadtree coordinates, resolution and key. Only distance
// changes as the camera moves. These nodes are consumed within the frame;
// worker messages clone them, and groundLeaves retains only mesh handles.
// Terrain/site definitions are world-fixed;
// graphics-setting changes reset the bounded metadata cache independently
// of streamed GPU meshes. No leaf or visibility decision is cached.
const terrainNodeLimit=4096,terrainNodes=new Map();
let terrainNodeQuality,terrainNodeGroundDetail;
function terrainNode(x,z,size,lodX,lodZ){
 if(terrainNodeQuality!==cfg.quality||terrainNodeGroundDetail!==cfg.groundDetail){
  terrainNodes.clear();terrainNodeQuality=cfg.quality;terrainNodeGroundDetail=cfg.groundDetail;
 }
 const id=x+','+z+','+size;
 let tile=terrainNodes.get(id);
 if(!tile){
  const cx=(x+.5)*size,cz=(z+.5)*size,segments=resolutionFor(x,z,size);
  tile={x,z,size,segments,cx,cz,dist:0,k:id+','+segments,runway:size>SIZE&&runwayTile(cx,cz,size)};
  if(terrainNodes.size>=terrainNodeLimit)terrainNodes.delete(terrainNodes.keys().next().value);
  terrainNodes.set(id,tile);
 }
 tile.dist=Math.max(Math.abs(tile.cx-lodX),Math.abs(tile.cz-lodZ));
 return tile;
}
// Queue the opening view in the order its quadtree branches become usable.
// Only the initial corridor is prepared while the static title is visible.
const initialTiles=[];
function prepareValley(){
 initialTiles.length=0;
 initialTiles.push([Math.floor(pos[0]/15360),Math.floor(pos[2]/15360),15360]);
 const seen=new Set();
 for(let size=7680;size>=SIZE;size/=2){
  for(const [x,z] of continued?[[pos[0],pos[2]],[pos[0]+Math.sin(yaw)*1530,pos[2]+Math.cos(yaw)*1530]]:[[6080,8000],[7760,8000],[8410,8000],[7300,7400],[7170,9010]]){
   let left=2*Math.floor(x/(2*size)),low=2*Math.floor(z/(2*size));
   for(let i=0;i<4;i++){
    const a=left+i%2,b=low+Math.floor(i/2),key=a+','+b+','+size;
    if(!seen.has(key)){seen.add(key);initialTiles.push([a,b,size])}
   }
  }
 }
}
prepareValley();
function warmup(){
 flushTerrain();flushScenery();
 if(chunks.size)cgTerrainReady();
 if(!worker)return;
 while(initialTiles.length&&pending.size<6){
  const [x,z,size]=initialTiles.shift(),segments=resolutionFor(x,z,size),k=x+','+z+','+size+','+segments;
  if(chunks.has(k)||pending.has(k))continue;
  pending.set(k,tick);worker.postMessage({x,z,size,segments,k,epoch});
 }
}
let nextGroundFrame=0;
// Point-mass flight in SI units. yaw and pitch orient the velocity relative
// to the air. The wing tilts the lift vector, and the nose can lead the path.
