// Decide whether this deterministic cell can contain a tree before doing
// expensive height, bank and water checks for a distant-only tile.
const detailTreeBiomes=new Set([1,4,8,11,13,17,18,24,25,30,32,33,43,48,51,59,60,66,67,69,71,73,82,84,86,90,91,93,97,99,102]);
const detailDenseTrees=new Set([1,30,33,48,66,67,69,71,73,82,84,86,90,91,93,97,99,102]);
function detailTreeCandidate(k,chance){
 return detailTreeBiomes.has(k)&&chance<(detailDenseTrees.has(k)?.94:k===17?.18:k===25?.14:.36);
}
function detailTile(ix,iz,distant=false){let arr=[];const x0=ix*DETAIL,z0=iz*DETAIL,groundCache=new Map(),wetCache=new Map();function wetVertex(x,z){let key=x+","+z;if(!wetCache.has(key))wetCache.set(key,waterAt(x,z)>.5||ground(x,z)<=0?1:0);return wetCache.get(key)}function ground(x,z){let k=x+","+z;if(groundCache.has(k))return groundCache.get(k);let h=Math.max(0,height(x,z));groundCache.set(k,h);return h;}
// Special biome props use their own surface type, not plain vertex color.
function cone(x,y,z,r,h,col,n,material){let top=[x,y+h,z];for(let i=0;i<n;i++){let a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;tri(arr,[x+r*Math.cos(a),y,z+r*Math.sin(a)],[x+r*Math.cos(b),y,z+r*Math.sin(b)],top,material(col.map(v=>v*(.78+.22*(i%3)/2))))}}
function rock(x,y,z,r,h,col,k=0){
 const shape=geologyStyle(k).form,seed=Math.floor(hash(Math.floor(x),Math.floor(z))*1e6),q=sceneryRockProfile(seed,shape);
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
function scrub(x,y,z,r,h,k){
 const col=groundCoverStyle(k).shrub,seed=Math.floor(hash(Math.floor(x),Math.floor(z))*1e6),phase=hash(seed,871)*6.2831853;
 const shape=Math.floor(hash(seed,872)*3),top=[x+r*.14*Math.cos(phase),y+h*[.72,.93,1][shape],z+r*.14*Math.sin(phase)];
 const pts=Array.from({length:5},(_,i)=>{const a=phase+i*2*Math.PI/5,rr=r*(.70+.30*hash(seed+i,873));return [x+rr*Math.cos(a),y+h*.16*hash(seed+i,874),z+rr*Math.sin(a)]});
 for(let i=0;i<5;i++)tri(arr,pts[i],pts[(i+1)%5],top,sceneryPlantMaterial(col.map(v=>v*(.73+.34*hash(seed+i,875)))));
}
function box(x,y,z,sx,sy,sz,col){let p=[[x-sx,y,z-sz],[x+sx,y,z-sz],[x+sx,y,z+sz],[x-sx,y,z+sz],[x-sx,y+sy,z-sz],[x+sx,y+sy,z-sz],[x+sx,y+sy,z+sz],[x-sx,y+sy,z+sz]],faces=[[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]];for(let f of faces){tri(arr,p[f[0]],p[f[1]],p[f[2]],col);tri(arr,p[f[0]],p[f[2]],p[f[3]],col)}}
function hoodoo(x,y,z,r,h,col,k){for(let n=0;n<3;n++)rock(x,y+h*n*.22,z,r*(1-.18*n),h*.28,col.map(v=>v*(1+.05*n)),k);rock(x,y+h*.72,z,r*.85,h*.18,col.map(v=>v*1.08),k);}
function mushroom(x,y,z,r,h){cone(x,y,z,r*.16,h*.72,[.76,.68,.57],6,sceneryOrganicMaterial);for(let i=0;i<8;i++){let a=i*Math.PI/4,b=(i+1)*Math.PI/4;tri(arr,[x,y+h,z],[x+Math.cos(a)*r,y+h*.84,z+Math.sin(a)*r],[x+Math.cos(b)*r,y+h*.84,z+Math.sin(b)*r],sceneryOrganicMaterial([.67,.24,.58]))}}
// Project the same trunk onto the active flight grid. The cheap and
// detailed representations sample identical cells, even at negative X/Z.
function flightBase(x,z){
 let st=SIZE/[20,40,60][cfg.quality],ax=Math.floor(x/st)*st,az=Math.floor(z/st)*st,fx=(x-ax)/st,fz=(z-az)/st;let wa=wetVertex(ax,az),wb=wetVertex(ax+st,az),wc=wetVertex(ax,az+st),wd=wetVertex(ax+st,az+st),wet=fx+fz<=1?wa*(1-fx-fz)+wb*fx+wc*fz:wd*(fx+fz-1)+wc*(1-fx)+wb*(1-fz);if(wet>.08)return null;let A=ground(ax,az),B=ground(ax+st,az),C=ground(ax,az+st),D=ground(ax+st,az+st);let y=fx+fz<=1?A+(B-A)*fx+(C-A)*fz:D+(C-D)*(1-fx)+(B-D)*(1-fz);return y-1;
}
const grove=lumenRange(x0+240,z0+240)<2850;
const retention=(grove?[0,.18,.62,1]:[0,.045,.13,.32])[cfg.density]||0;
const density=cfg.groundPlants||cfg.density;
for(let j=0;j<DETAIL/6;j+=4)for(let i=0;i<DETAIL/6;i+=4){
 const gx=x0/6+i,gz=z0/6+j;
 if(hash(gx+913,gz-721)>retention)continue;
 const r=plantRandom(gx,gz,3);
 if(r>.98*[0,.55,.8,1][density])continue;
 const x=plantCoordinate(gx,gz,1),z=plantCoordinate(gx,gz,2);
 if(townClearing(x,z))continue;
 const mix=biomeMix(x,z),k=mix[0],f=localFeature(x,z,k);
 if(!(evergreen.has(k)||broadleaf.has(k)||f&&f.kind===1))continue;
 const y=height(x,z,mix);
 if(y<2)continue;
 const h=woodlandHeight(gx,gz,x,y,z,k,f,0,r,density);
 if(!h||Math.max(Math.abs(height(x+1,z)-y),Math.abs(height(x,z+1)-y))>=.9)continue;
 if(!dryFootprint(x,z,2.5,k,false,mix))continue;
 const base=flightBase(x,z);
 if(base===null)continue;
 const species=lumenRange(x,z)<2850?lumenTreeSpecies(x,z,y):f&&f.kind===1?25:k;
 const tier=distant?-1:cfg.groundTextures===3&&cfg.density===3?1:0;
 woodlandTree(arr,x,base,z,h,species,Math.floor(plantRandom(gx,gz,7)*1000000),tier,cfg.quality>0&&cfg.importedAsset===true);
}
// Retain the existing non-tree decoration budget and exclusion masks.
let grid=(grove?[0,8,18,22]:[0,4,7,11])[cfg.density]||4;
if(!distant)for(let j=0;j<grid;j++)for(let i=0;i<grid;i++){
let gx=ix*grid+i,gz=iz*grid+j,x=x0+(i+.12+.76*hash(gx+98,gz))*DETAIL/grid,z=z0+(j+.12+.76*hash(gx,gz+81))*DETAIL/grid;if(hash(gx+913,gz-721) > (grove?.075+(cfg.quality>0?.78:.68)*lumenForestCover(x,z):.28+.65*noise(x/850,z/850)**2))continue;let mx=biomeMix(x,z),pick=hash(gx+100,gz-25),k=mx[0];for(let q=0;q<mx[1].length;q++){pick-=mx[2][q];if(pick<=0){k=mx[1][q];break}}let chance=hash(gx+11,gz-43),treeCandidate=detailTreeCandidate(k,chance);if(treeCandidate)continue;let y=height(x,z,mx),h=(7+hash(gx-21,gz+31)*17)*(grove?1.42:1);if(y<4||townClearing(x,z,Math.max(4,h*.34))||!dryFootprint(x,z,Math.max(4,h*.34),mx[0],false,mx))continue;let slope=Math.max(Math.abs(height(x+8,z)-y),Math.abs(height(x,z+8)-y));if(slope>(grove?6:13)&&![2,8,20,28,29].includes(k))continue;
y=flightBase(x,z);if(y===null)continue;
if(k===19&&chance<.45){for(let q=0;q<3;q++)cone(x+q*2,y,z-q*2,1.2+q*.6,h*(.9+q*.25),[.48,.73,.78],5,sceneryGlassMaterial)}
else if([7,16,29,36,44,52,56].includes(k)&&chance<.22){cone(x,y,z,2+h*.2,h*.9,[.72,.82,.85],5,sceneryGlassMaterial)}
else if([6,26,38,53,61].includes(k)&&chance<.22){box(x,y,z,.7,h*.55,.7,sceneryPlantMaterial([.24,.39,.19]));box(x+1.7,y+h*.25,z,1.6,.7,.65,sceneryPlantMaterial([.24,.39,.19]));box(x+3,y+h*.25,z,.65,h*.25,.65,sceneryPlantMaterial([.24,.39,.19]))}
else if(k===21&&chance<.22){mushroom(x,y,z,4+h*.24,4+h*.35)}
else if([2,10,15,28,31,41,45,54,55,61].includes(k)&&chance<.42){hoodoo(x,y,z,1.2+h*.14,5+h*.44,geologyColor(k,palettes[k],.55).map(v=>v*.86),k);}
else if([23,4,11].includes(k)&&chance<.20){rock(x,y,z,2.5+h*.20,h*.35,geologyColor(k,[.20,.22,.24],.55),k);}
else if([6,22,26].includes(k)&&chance<.28){cone(x,y,z,1.4+h*.05,2.8+h*.10,[.38,.48,.18],5,sceneryPlantMaterial)}
else if(chance<.22){let col=geologyColor(k,palettes[k],.52).map(v=>v*.78);rock(x,y,z,2+h*.22,h*.35,col,k)}
else if([5,13,17,1,22,24,32,34,46,47,59,63].includes(k)&&chance<.55){scrub(x,y,z,2.1,3.8,k)}
}
for(let i=0;i<arr.length;i+=6){arr[i]-=x0;arr[i+2]-=z0}const vertices=new Float32Array(arr);return {vertices,x0,z0,colliders:[],bounds:sceneBounds(vertices,x0,z0)}}
