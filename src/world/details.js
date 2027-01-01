function detailTile(ix,iz,distant=false){let arr=[];const x0=ix*DETAIL,z0=iz*DETAIL,groundCache=new Map(),wetCache=new Map();function wetVertex(x,z){let key=x+","+z;if(!wetCache.has(key))wetCache.set(key,waterAt(x,z)>.5||ground(x,z)<=0?1:0);return wetCache.get(key)}function ground(x,z){let k=x+","+z;if(groundCache.has(k))return groundCache.get(k);let h=Math.max(0,height(x,z));groundCache.set(k,h);return h;}
function rock(x,y,z,r,h,col,k,seed){
 const shape=geologyStyle(k).form,q=sceneryRockProfile(seed,shape);
 if(cfg.quality===0||q.variant===0){
  // Keep the cheapest six-triangle proxy on Low and some rounder rocks.
  const pts=Array.from({length:6},(_,i)=>{
   const a=q.phase+i*Math.PI/3,rr=.83+.17*hash(seed+i,856);
   return [x+r*rr*Math.cos(a),y,z+r*rr*Math.sin(a)];
  });
  const peak=[x+r*q.dx,y+h,z+r*q.dz];
  for(let i=0;i<6;i++)tri(arr,pts[i],pts[(i+1)%6],peak,sceneryStoneMaterial(col.map(v=>v*(.73+.27*hash(seed+i,857)))));
  return;
 }
 // Two offset ridge points split the old cone silhouette into a broad
 // broken slab / crag, with the same six triangles and no footprint growth.
 const pts=Array.from({length:4},(_,i)=>{
  const a=q.phase+i*Math.PI/2+.29,rr=.90+.10*hash(seed+i,858);
  return [x+r*rr*Math.cos(a),y,z+r*rr*Math.sin(a)];
 });
 const rx=Math.cos(q.phase)*r*q.cap*.66,rz=Math.sin(q.phase)*r*q.cap*.66;
 const A=[x-rx+r*q.dx*.3,y+h*q.ledge,z-rz+r*q.dz*.3],B=[x+rx+r*q.dx*.4,y+h,z+rz+r*q.dz*.4];
 const c=i=>sceneryStoneMaterial(col.map(v=>v*(.72+.26*hash(seed+i,859))));
 tri(arr,pts[0],pts[1],B,c(0));tri(arr,pts[1],pts[2],A,c(1));tri(arr,pts[1],A,B,c(2));
 tri(arr,pts[2],pts[3],A,c(3));tri(arr,pts[3],pts[0],B,c(4));tri(arr,pts[3],B,A,c(5));
}
function scrub(x,y,z,r,h,k,seed,tint){
 const col=localGroundCoverStyle(k,x,z,y).shrub.map(v=>clamp(v*tint,0,1)),phase=hash(seed,601)*6.2831853;
 const shape=Math.floor(hash(seed,872)*3),top=[x+r*.14*Math.cos(phase),y+h*[.72,.93,1][shape],z+r*.14*Math.sin(phase)];
 const pts=Array.from({length:5},(_,i)=>{const a=phase+i*2*Math.PI/5,rr=r*(.70+.30*hash(seed+i,873));return [x+rr*Math.cos(a),y+h*.16*hash(seed+i,874),z+rr*Math.sin(a)]});
 for(let i=0;i<5;i++)tri(arr,pts[i],pts[(i+1)%5],top,sceneryPlantMaterial(col.map(v=>v*(.73+.34*hash(seed+i,875)))));
}
function box(x,y,z,sx,sy,sz,col){let p=[[x-sx,y,z-sz],[x+sx,y,z-sz],[x+sx,y,z+sz],[x-sx,y,z+sz],[x-sx,y+sy,z-sz],[x+sx,y+sy,z-sz],[x+sx,y+sy,z+sz],[x-sx,y+sy,z+sz]],faces=[[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]];for(let f of faces){tri(arr,p[f[0]],p[f[1]],p[f[2]],col);tri(arr,p[f[0]],p[f[2]],p[f[3]],col)}}
// Project the same trunk onto the active flight grid. The cheap and
// detailed representations sample identical cells, even at negative X/Z.
function flightBase(x,z){
 let st=SIZE/[20,40,60][cfg.quality],ax=Math.floor(x/st)*st,az=Math.floor(z/st)*st,fx=(x-ax)/st,fz=(z-az)/st;let wa=wetVertex(ax,az),wb=wetVertex(ax+st,az),wc=wetVertex(ax,az+st),wd=wetVertex(ax+st,az+st),wet=fx+fz<=1?wa*(1-fx-fz)+wb*fx+wc*fz:wd*(fx+fz-1)+wc*(1-fx)+wb*(1-fz);if(wet>.08)return null;let A=ground(ax,az),B=ground(ax+st,az),C=ground(ax,az+st),D=ground(ax+st,az+st);let y=fx+fz<=1?A+(B-A)*fx+(C-A)*fz:D+(C-D)*(1-fx)+(B-D)*(1-fz);return y-1;
}
const grove=lumenRange(x0+240,z0+240)<2850;
const retention=(grove?[0,.18,.62,1]:[0,.045,.13,.32])[cfg.density]||0;
const density=cfg.groundPlants||cfg.density;
// Keep a contiguous draw range for each 60 m patch, including empty
// patches. A streamed leaf can then replace exactly its own proxies.
const ends=new Uint32Array(64);
for(let patch=0;patch<64;patch++){
 const xStart=(patch%8)*10,zStart=(patch>>3)*10;
 for(let j=zStart+(zStart%4);j<zStart+10;j+=4)for(let i=xStart+(xStart%4);i<xStart+10;i+=4){
  const gx=x0/6+i,gz=z0/6+j;
  if(hash(gx+913,gz-721)>retention)continue;
  const r=plantRandom(gx,gz,3);
  if(r>.98*[0,.55,.8,1][density])continue;
  const x=plantCoordinate(gx,gz,1),z=plantCoordinate(gx,gz,2);
  if(townClearing(x,z))continue;
  const mix=biomeMix(x,z),k=mix[0],f=localFeature(x,z,k);
  if((distant||r>=.36)&&!(evergreen.has(k)||broadleaf.has(k)||f&&f.kind===1))continue;
  const y=height(x,z,mix);
  if(y<2)continue;
  const h=woodlandHeight(gx,gz,x,y,z,k,f,0,r,density);
  if(!h&&(distant||r>=.36))continue;
  const slope=Math.max(Math.abs(height(x+1,z)-y),Math.abs(height(x,z+1)-y));
  const seed=Math.floor(plantRandom(gx,gz,7)*1000000);
  if(h&&slope<.9&&dryFootprint(x,z,2.5,k,false,mix)){
   const base=flightBase(x,z);
   if(base===null)continue;
   const species=lumenRange(x,z)<2850?lumenTreeSpecies(x,z,y):f&&f.kind===1?25:k;
   const tier=distant?-1:cfg.groundTextures===3&&cfg.density===3?1:0;
   woodlandTree(arr,x,base,z,h,species,seed,tier,cfg.quality>0&&cfg.importedAsset===true);
   continue;
  }
  if(distant)continue;
  const prop=scatterProp(gx,gz,k,slope,r);
  if(!prop||waterAt(x,z,k,mix))continue;
  const base=flightBase(x,z);
  if(base===null)continue;
  const Y=base+1,R=prop.radius,H=prop.height;
  if(prop.kind==='rock'){
   if(!specialOutcrop(arr,x,Y-R*.08,z,k,R,H,seed))rock(x,Y-R*.08,z,R,H,prop.color,k,seed);
  }else if(prop.kind==='cactus'){
   const green=sceneryPlantMaterial([.25,.40,.21]);
   box(x,Y-.1,z,H*.08,H,H*.08,green);
   for(const side of [-1,1])box(x+side*H*.20,Y+H*.40,z,H*.065,H*.35,H*.05,green);
  }else scrub(x,Y-.08,z,R,R*.74,k,seed,prop.tint);
 }
 ends[patch]=arr.length/6;
}
for(let i=0;i<arr.length;i+=6){arr[i]-=x0;arr[i+2]-=z0}const vertices=new Float32Array(arr);return {vertices,ends,x0,z0,colliders:[],bounds:sceneBounds(vertices,x0,z0)}}
