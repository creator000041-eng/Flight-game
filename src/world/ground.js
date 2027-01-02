// Exact uploaded XYZ bounds, shared by scenery generation and hero meshes.
function sceneBounds(v,x0,z0){
 if(!v.length||v.length%6)return null;
 let x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity;
 // Bounds of the uploaded Float32 coordinates, not the pre-rounding
 // geometry. Scalar comparisons avoid six min/max calls per vertex.
 // Bad coordinates must not permit an otherwise visible mesh to be culled.
 for(let i=0;i<v.length;i+=6){
  const a=v[i],b=v[i+1],c=v[i+2];
  if(!(a>=x)){if(a!==a)return null;x=a;}if(a>X)X=a;
  if(!(b>=y)){if(b!==b)return null;y=b;}if(b>Y)Y=b;
  if(!(c>=z)){if(c!==c)return null;z=c;}if(c>Z)Z=c;
 }
 const bounds=[x+x0,y,z+z0,X+x0,Y,Z+z0];
 return bounds.every(Number.isFinite)?bounds:null;
}
const coverStyles=[
 {grass:[.24,.42,.16],width:1,height:1,bend:1,flowers:[[.83,.68,.30],[.63,.40,.72]],shrub:[.22,.36,.16]}, // default
 {grass:[.16,.35,.18],width:1.30,height:.86,bend:1.18,flowers:[[.78,.80,.69],[.57,.64,.32]],shrub:[.16,.33,.17]}, // forest fern/moss
 {grass:[.50,.42,.23],width:.78,height:.64,bend:1.18,flowers:[[.84,.66,.29],[.67,.40,.21]],shrub:[.37,.39,.22]}, // dry scrub
 {grass:[.27,.40,.24],width:.83,height:.85,bend:.75,flowers:[[.82,.79,.61],[.47,.52,.68]],shrub:[.25,.37,.25]}, // alpine tundra
 {grass:[.24,.48,.26],width:.78,height:1.16,bend:.60,flowers:[[.79,.71,.44],[.69,.74,.65]],shrub:[.19,.43,.23]}, // wetland reeds
 {grass:[.48,.48,.23],width:1.03,height:1.09,bend:1.14,flowers:[[.88,.70,.31],[.76,.62,.42]],shrub:[.32,.42,.20]}, // steppe/plains
 {grass:[.32,.38,.25],width:1.17,height:.73,bend:.90,flowers:[[.66,.38,.68],[.81,.55,.77]],shrub:[.37,.30,.37]}, // moor/heather
 {grass:[.29,.47,.20],width:1.38,height:1.06,bend:1.12,flowers:[[.82,.55,.30],[.72,.79,.48]],shrub:[.20,.43,.17]} // tropical ground
];
const coverByBiome=new Uint8Array(104);
for(const [style,ids] of [
 [1,[1,11,30,66,67,71,82,86,90,99,102]],
 [2,[2,3,6,10,12,14,15,20,25,26,28,31,35,38,39,41,45,49,53,54,55,58,61,62,72,74,78,83,85,88,92,94,95,96,101]],
 [3,[0,7,16,29,36,44,52,56,70,76,80,84,89,98,103]],
 [4,[13,32,43,46,50,51,60,63,64,69,91,97]],
 [5,[5,17,22,34,47,68,79]],
 [6,[18,24,59,75,87]],
 [7,[4,8,33,48,57,73,81,93,100]]
])for(const k of ids)coverByBiome[k]=style;
function groundCoverStyle(k){return coverStyles[coverByBiome[k]||0]}
// The opening valley uses the same meadow/woodland signal as the terrain
// palette. Only ground cover colors change; geometry/seed budgets remain.
const lumenMeadowCover={grass:[.29,.46,.22],width:1.13,height:.93,bend:1.05,flowers:[[.88,.77,.39],[.83,.80,.68]],shrub:[.25,.40,.22]};
function localGroundCoverStyle(k,x,z,y){
 return lumenRange(x,z)<2850&&y<1200&&lumenWoodland(x,z,y)<.40?lumenMeadowCover:groundCoverStyle(k);
}
// Keep the base footprint stable while varying the fractures and upper
// silhouette. One seed chooses a shape independently of the geology family.
function sceneryRockProfile(seed,form){
 const variants=[
  {cap:1.04,ledge:1.08,tilt:.05,rough:.08}, // rounded glacial erratic
  {cap:.80,ledge:.82,tilt:.26,rough:.14}, // fractured leaning boulder
  {cap:1.20,ledge:.66,tilt:.12,rough:.10}, // flat, layered slab
  {cap:.74,ledge:1.09,tilt:.30,rough:.18}  // angular ridge
 ];
 const v=variants[Math.floor(hash(seed,841)*4)],phase=hash(seed,842)*Math.PI*2;
 return {variant:Math.floor(hash(seed,841)*4),phase,cap:Math.min(.98,([.72,.92,.57,.81,.65][form]||.72)*v.cap),
  ledge:Math.min(.90,([.64,.79,.48,.70,.62][form]||.64)*v.ledge),
  dx:Math.cos(phase)*v.tilt,dz:Math.sin(phase)*v.tilt,rough:v.rough};
}
function sceneryPlantMaterial(c){return [10+Math.max(0,Math.min(.999,c[0])),c[1],c[2]];}
function sceneryStoneMaterial(c){return [26+Math.max(0,Math.min(.999,c[0])),c[1],c[2]];}
// Use the existing glossy material for solid ice/crystal (not a rock map).
// Mushroom stem/cap share the non-furred organic grain used for shells.
function sceneryGlassMaterial(c){return [24+Math.max(0,Math.min(.999,c[0])),c[1],c[2]];}
function sceneryOrganicMaterial(c){return [40+Math.max(0,Math.min(.999,c[0])),c[1],c[2]];}
// A six-metre world cell owns a single plant identity at every LOD.
// Keep the original hash channels and scatter order for ground collisions.
function plantRandom(a,b,c){return hash(a+Math.imul(c,137),b-Math.imul(c,193))}
function plantCoordinate(gx,gz,axis){
 return ((axis===1?gx:gz)+.14+.72*plantRandom(gx,gz,axis))*6;
}
function woodlandHeight(gx,gz,x,y,z,k,f,slope,r,density){
 const oasis=f&&f.kind===1,lumen=lumenRange(x,z)<2850;
 if(!(evergreen.has(k)||broadleaf.has(k)||oasis)||y>=(lumen?1680:2600)||slope>=.9)return 0;
 const dense=evergreen.has(k)||[1,33,48,66,67,69,73,82,86,90,93,97,99,102].includes(k);
 const patch=noise(x/45,z/45);
 const forest=lumen?lumenWoodland(x,z,y):smooth(.32,.68,noise(x/310+71,z/310-19)*.72+noise(x/85,z/85)*.28);
 const chance=oasis?.60:dense?(lumen?.035+.77*forest:.12+.70*forest):(.035+.25*forest);
 return r<chance*(.70+.40*patch)*[0,.55,.8,1][density]?5+(dense?22:15)*plantRandom(gx,gz,8):0;
}
// The near mesh and its airborne proxy resolve the same cell in the same
// priority order. Only the near mesh owns physics and fine surface detail.
function scatterProp(gx,gz,k,slope,r){
 if(slope<1.7&&r<.11+(arid.has(k)||snowBiomes.has(k)?.14:0)){
  const radius=.35+plantRandom(gx,gz,9)**2*2.5;
  const tint=.65+.45*plantRandom(gx,gz,10);
  const color=k===19?[.43,.72,.76]:geologyColor(k,palettes[k]).map(v=>clamp(v*tint,0,1));
  return {kind:'rock',radius,height:radius*(.55+plantRandom(gx,gz,11)*.7),color};
 }
 // Use unoccupied arid cells. The former r<.24 branch was swallowed by rocks below .25.
 if(slope<.8&&arid.has(k)&&!lush.has(k)&&![12,23,35,62].includes(k)&&r<.29)
  return {kind:'cactus',height:.45+plantRandom(gx,gz,11)*.75};
 if(lush.has(k)&&slope<1&&r<.36)
  return {kind:'shrub',radius:.3+plantRandom(gx,gz,10)*.9,tint:.88+.24*plantRandom(gx,gz,12)};
 return null;
}
// Ice, crystals and mushroom caps stay inside the same boulder footprint.
function specialOutcrop(arr,x,y,z,k,r,h,seed){
 if(k!==21&&k!==19&&![7,16,29,36,44,52,56].includes(k))return false;
 if(k!==19&&k!==21&&seed%3)return false;
 const fungus=k===21,phase=hash(seed,601)*6.2831853;
 const rim=(i,R,Y)=>[x+Math.cos(phase+i*Math.PI/3)*R,y+Y,z+Math.sin(phase+i*Math.PI/3)*R*.83];
 for(let i=0;i<6;i++){
  const light=.78+.22*(i%2);
  const col=fungus?sceneryOrganicMaterial([.67*light,.24,.18]):sceneryGlassMaterial([.52*light,.76*light,.85*light]);
  const lip=fungus?h*.68:h*.22;
  tri(arr,rim(i,r,lip),rim(i+1,r,lip),[x,y+h,z],col);
  const base=fungus?r*.28:r*.88,top=fungus?base:r;
  const stem=fungus?sceneryOrganicMaterial([.76,.68,.57]):col;
  const a=rim(i,base,-.18),b=rim(i+1,base,-.18),c=rim(i,top,lip),d=rim(i+1,top,lip);
  tri(arr,a,b,c,stem);tri(arr,c,b,d,stem);
  if(fungus)tri(arr,rim(i,r,lip),rim(i+1,r,lip),[x,y+lip,z],col);
 }
 return true;
}
function groundTile(t,m){let arr=[],colliders=[],heroTrees=[],x0=m.x0,z0=m.z0,S=t.size;const rnd=plantRandom,shade=(c,f)=>c.map(v=>clamp(v*f,0,1));function localBiome(x,z){return region(x,z)}
function emit(a,b,c,col){tri(arr,a,b,c,col)}
function ring(x,y,z,r,h,r2,col,n=7,lean=0){for(let i=0;i<n;i++){let a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n,A=[x+Math.cos(a)*r,y,z+Math.sin(a)*r],B=[x+Math.cos(b)*r,y,z+Math.sin(b)*r],C=[x+lean+Math.cos(b)*r2,y+h,z+Math.sin(b)*r2],D=[x+lean+Math.cos(a)*r2,y+h,z+Math.sin(a)*r2],c=sceneryPlantMaterial(shade(col,.76+.24*(.5+.5*Math.cos(a+.7))));emit(A,B,C,c);emit(A,C,D,c)}}
function lump(x,y,z,rx,ry,rz,col,seed,n=8,form=0){
 const q=sceneryRockProfile(seed,form),mid=[],upper=[];
 const top=[x+rx*q.dx*.8,y+ry,z+rz*q.dz*.8],bottom=[x,y-ry*.33,z];
 for(let i=0;i<n;i++){
  const a=q.phase+i*2*Math.PI/n+(hash(seed+i,535)-.5)*.15;
  const r=.87+.23*hash(seed+i,531),v=.82+.18*hash(seed+i,539);
  const ux=Math.cos(a)*q.cap*r+q.dx*.22,uz=Math.sin(a)*q.cap*r+q.dz*.22;
  mid.push([x+Math.cos(a)*rx*r,y+ry*q.rough*hash(seed+i,22),z+Math.sin(a)*rz*r]);
  upper.push([x+rx*Math.max(-1.08,Math.min(1.08,ux)),y+ry*q.ledge*v,z+rz*Math.max(-1.08,Math.min(1.08,uz))]);
 }
 for(let i=0;i<n;i++){
  const j=(i+1)%n,facet=.72+.24*(.5+.5*Math.cos(i*2*Math.PI/n+q.phase+.8))+.08*hash(seed,i+540),c=shade(col,facet);
  const band=form===1?.87+.08*hash(seed,812):.96;
  emit(mid[i],mid[j],upper[i],sceneryStoneMaterial(shade(c,band)));emit(mid[j],upper[j],upper[i],sceneryStoneMaterial(c));
  emit(upper[i],upper[j],top,sceneryStoneMaterial(shade(c,form===1?1.19:1.10)));emit(mid[j],mid[i],bottom,sceneryStoneMaterial(shade(c,.78)));
 }
}
// 72 triangles maximum, the same as the previous three six-sided lumps.
function shrub(x,y,z,R,col,seed,k){
 const plant=(a,b,c,tint)=>emit(a,b,c,sceneryPlantMaterial(tint));
 const style=coverByBiome[k]||0,variant=Math.floor(hash(seed,601)*4),phase=hash(seed,602)*6.2831853;
 if(style===1&&variant<2||style===7&&variant===0){
  // Six arched fern fronds, each with three pairs of tapered leaflets.
  for(let i=0;i<6;i++){
   const a=phase+i*Math.PI/3+.31*(hash(seed+i,604)-.5),dx=Math.cos(a),dz=Math.sin(a),length=R*(.78+.30*hash(seed+i,605)),height=R*(.45+.20*hash(seed+i,606));
   const point=t=>[x+dx*length*t,y+height*(Math.sin(t*Math.PI*.74)+.10*t),z+dz*length*t];
   for(let j=0;j<3;j++){
    const t=.16+j*.23,base=point(t),tip=point(t+.23),w=R*(.27-.05*j);
    for(let side of [-1,1]){
     const edge=[base[0]-dz*w*side+dx*length*.14,base[1]+R*.025,base[2]+dx*w*side+dz*length*.14];
     const stem=point(t+.11),c=shade(col,.74+.18*j+.14*hash(seed+i*7+j,609));
     plant(base,edge,stem,c);plant(stem,edge,tip,shade(c,side===1?1.09:.89));
    }
   }
  }
  return;
 }
 const profile=variant===0?[.83,.46]:variant===1?[.60,.92]:variant===2?[.76,.69]:[.53,1.02];
 for(let q=0;q<3;q++){
  const a=phase+q*2.094,b=R*(.24+.16*hash(seed+q,610)),cx=x+Math.cos(a)*b,cz=z+Math.sin(a)*b;
  const rx=R*profile[0]*(.83+.2*hash(seed+q,611)),ry=R*profile[1]*(.76+.28*hash(seed+q,612));
  const base=[cx,y-R*.05,cz],tip=[cx+Math.cos(a)*R*.11,y+ry,cz+Math.sin(a)*R*.11];
  for(let i=0;i<6;i++){
   const v=phase+i*Math.PI/3,b=v+Math.PI/3;
   const p=[cx+Math.cos(v)*rx,y+ry*.41,cz+Math.sin(v)*rx*.84],r=[cx+Math.cos(b)*rx,y+ry*.41,cz+Math.sin(b)*rx*.84];
   // Push each facet out into a distinct tuft instead of a flat pyramid.
   const lobe=.42+.17*hash(seed+q*6+i,614);
   const mid=[cx+(p[0]+r[0]-2*cx)*lobe,y+ry*(.63+.19*hash(seed+q*6+i,616)),cz+(p[2]+r[2]-2*cz)*lobe];
   const c=shade(col,.78+.32*hash(seed+q*6+i,615));
   plant(base,r,p,shade(c,.62));plant(p,r,mid,c);plant(p,mid,tip,shade(c,1.12));plant(mid,r,tip,shade(c,.97));
  }
 }
}
// Use the existing three triangles for the shaded base, folded blade
// and sunlit tip. Shared edges carry exactly the same material and color.
function bladeFace(a,b,c,A,B,C){
 arr.push(a[0],a[1],a[2],A[0],A[1],A[2],b[0],b[1],b[2],B[0],B[1],B[2],c[0],c[1],c[2],C[0],C[1],C[2]);
}
function grass(x,y,z,h,col,seed,reed=false,flower=false,style=coverStyles[0]){
 const shape=Math.floor(hash(seed,713)*4),cluster=hash(seed,714)*6.2831853;
 for(let i=0;i<(cfg.groundDetail===2?3:1);i++){
  const a=cluster+i*2.399963+(hash(seed+i,32)-.5)*.90,r=.04+hash(seed+i,45)*.14,dx=Math.cos(a),dz=Math.sin(a);
  const w=(reed?.025:.045)*(.55+.70*hash(seed+i,89))*style.width*[1,.6,1.42,.85][shape],H=h*(.58+.61*hash(seed+i,201))*style.height*[1,1.15,.76,.90][shape];
  const bend=style.bend*[.72,.35,1.18,1.50][shape]*(reed?.49:1),X=x+dx*r,Z=z+dz*r,Y=meshHeight(m,X,Z);
  const base=[X,Y-.09,Z],mid=[X+dx*H*.22*bend,Y+H*.58,Z+dz*H*.22*bend],tip=[X+dx*H*.62*bend,Y+H,Z+dz*H*.62*bend];
  const L=[base[0]-dz*w,base[1],base[2]+dx*w],R=[base[0]+dz*w,base[1],base[2]-dx*w],M=[mid[0]-dz*w*.7,mid[1],mid[2]+dx*w*.7],N=[mid[0]+dz*w*.7,mid[1],mid[2]-dx*w*.7];
  const tint=shade(col,.87+.26*hash(seed+i,715));
  const root=sceneryPlantMaterial(shade(tint,.53)),left=sceneryPlantMaterial(tint);
  const right=sceneryPlantMaterial(shade(tint,.86));
  const light=sceneryPlantMaterial(reed&&shape===1?[.43,.34,.19]:[tint[0]*1.43,tint[1]*1.25,tint[2]*1.04]);
  bladeFace(L,R,M,root,root,left);bladeFace(R,N,M,root,right,left);bladeFace(M,N,tip,left,right,light);
  if(flower&&i===0){
   const fc=style.flowers[hash(seed,45)>.5?1:0],rad=.075+.035*hash(seed,716);
   const heart=sceneryPlantMaterial([.78,.42,.09]);
   for(let j=0;j<5;j++){
    const a=j*1.257+cluster,H=tip[1]+.028+.027*Math.cos(a-cluster);
    const petal=sceneryPlantMaterial(shade(fc,j%2?1.06:.96));
    bladeFace(tip,[tip[0]+Math.cos(a)*rad,H,tip[2]+Math.sin(a)*rad],
     [tip[0]+Math.cos(a+1.1)*rad,H+.01,tip[2]+Math.sin(a+1.1)*rad],heart,petal,petal);
   }
  }
 }
}
function tree(x,y,z,h,k,seed){
 const tier=!cfg.groundDetail||S>=480?0:S>=240?1:S===60&&cfg.groundTextures===3&&cfg.groundDetail===2?3:2;
 const species=lumenRange(x,z)<2850?lumenTreeSpecies(x,z,y):k,imported=cfg.quality>0&&cfg.importedAsset===true;
 const first=arr.length/6;
 woodlandTree(arr,x,y,z,h,species,seed,tier,imported);
 if(imported&&S<=120&&cfg.groundDetail>0){
  const hero=treeHeroDescriptor(x,y,z,h,species,seed,tier);
  if(hero)heroTrees.push({...hero,first,count:arr.length/6-first});
 }
 const trunk=h*([4,25,51,57].includes(k)?.023:[67,90,99].includes(k)?.027:k===82?.046:.035);
 colliders.push({x,z,r:Math.max(.18,trunk*1.29),trunk,treeHeight:h});
}
// Large plants and boulders use stable world-space positions. Coarse tiles retain only larger objects.
let stride=Math.max(cfg.groundPlants===1?2:1,S<=120?1:S<=240?2:S<=480?4:8),nx=S/6;if(cfg.groundPlants)for(let j=0;j<nx;j+=stride)for(let i=0;i<nx;i+=stride){let gx=x0/6+i,gz=z0/6+j,x=plantCoordinate(gx,gz,1),z=plantCoordinate(gx,gz,2);let y=meshHeight(m,x,z),r=rnd(gx,gz,3),seed=Math.floor(rnd(gx,gz,7)*1000000);if(y<2||townClearing(x,z))continue;let mix=biomeMix(x,z),k=mix[0];if(waterAt(x,z,k,mix)>.10||landing&&Math.hypot(x-landing.x,z-landing.z)<22)continue;let f=localFeature(x,z,k);let slope=Math.max(Math.abs(meshHeight(m,x+1,z)-y),Math.abs(meshHeight(m,x,z+1)-y));
const treeHeight=woodlandHeight(gx,gz,x,y,z,k,f,slope,r,cfg.groundPlants);
// Reject the seeded tree chance before probing eight surrounding water points.
// The center passed waterAt above; no collision or shoreline check is skipped.
if(treeHeight&&dryFootprint(x,z,2.5,k,true)){
 tree(x,y,z,treeHeight,f&&f.kind===1?25:k,seed);
 continue;
}
const prop=scatterProp(gx,gz,k,slope,r);
if(!prop)continue;
if(prop.kind==='rock'){
 const R=prop.radius;
 if(!specialOutcrop(arr,x,y-R*.08,z,k,R,prop.height,seed))
  lump(x,y-R*.08,z,R,prop.height,R*.83,prop.color,seed,8,geologyStyle(k).form);
 colliders.push({x,z,r:R*1.05,rock:R,rz:R*.83,rise:R*(.47+rnd(gx,gz,11)*.7),bikeOnly:R<=.45});
}else if(prop.kind==='cactus'){
 const H=prop.height;
 ring(x,y-.1,z,H*.09,H,H*.06,[.25,.40,.21],7);
 for(let a of [-1,1])ring(x+a*H*.20,y+H*.40,z,H*.065,H*.35,H*.035,[.30,.43,.22],6,a*H*.08);
 // Small desert plants are visual cover, leaving traversal unchanged.
}else shrub(x,y-.08,z,prop.radius,shade(localGroundCoverStyle(k,x,z,y).shrub,prop.tint),seed,k);
}
// Close carpet: hundreds to thousands of separate three-dimensional blades, flowers, and stones per tile.
if(cfg.groundPlants>=2&&S<=120){let spacing=[5,3.4,2.0][cfg.groundDetail]*(cfg.groundPlants===3?1:1.35),stride=S===60?1:3,N=Math.round(S/spacing);for(let j=0;j<N;j+=stride)for(let i=0;i<N;i+=stride){let gx=Math.round(x0/spacing)+i,gz=Math.round(z0/spacing)+j,x=x0+(i+.05+.9*rnd(gx,gz,21))*spacing,z=z0+(j+.05+.9*rnd(gx,gz,22))*spacing,y=meshHeight(m,x,z),r=rnd(gx,gz,23),seed=Math.floor(rnd(gx,gz,24)*1e6);if(y<2||townClearing(x,z))continue;let mix=biomeMix(x,z),k=mix[0];if(waterAt(x,z,k,mix)>.10||landing&&Math.hypot(x-landing.x,z-landing.z)<10)continue;let f=localFeature(x,z,k);let slope=Math.max(Math.abs(meshHeight(m,x+.6,z)-y),Math.abs(meshHeight(m,x,z+.6)-y))/.6,patch=noise(x/12,z/12),snow=[16,52].includes(k)||snowBiomes.has(k)&&y>1200||y>3800;
if((lush.has(k)||f)&&!snow&&slope<1.2&&r<.55+patch*.40){let reed=!!f||[13,32,43,46,51,60,63,69].includes(k),style=localGroundCoverStyle(k,x,z,y),col=style.grass;grass(x,y,z,(reed?.48:.18)+rnd(gx,gz,25)*(reed?.65:.42),shade(col,.74+.43*rnd(gx,gz,26)),seed,reed,r<.09&&S===60,style)}else if(r<(snow||sand.has(k)?.10:.22)){let R=.07+rnd(gx,gz,25)*.22;lump(x,y-.02,z,R,R*.6,R*.8,shade(geologyColor(k,palettes[k],.5),.7+.5*rnd(gx,gz,26)),seed,5,geologyStyle(k).form)}else if(arid.has(k)&&!snow&&r<.18&&slope<.7){grass(x,y,z,.15+rnd(gx,gz,25)*.3,groundCoverStyle(k).grass,seed,false,false,groundCoverStyle(k))}}}
// Ground-only small features, separate from the ordinary plant density setting.
if(S<=240){let step=S<=120?12:24;for(let zz=step*.5;zz<S;zz+=step)for(let xx=step*.5;xx<S;xx+=step){let x=x0+xx,z=z0+zz,y=meshHeight(m,x,z),k=localBiome(x,z),f=localFeature(x,z,k),r=hash(Math.floor(x/step)+397,Math.floor(z/step)-133);if(y<3||townClearing(x,z))continue;
if(f&&f.water<.30&&f.d<.96&&r<.7&&dryFootprint(x,z,2,k)){if(f.kind===2){if(r<.24){ring(x,y-.12,z,.25,1.1,.08,[.27,.21,.13],5);ring(x+.6,y-.1,z,.17,.6,.03,[.30,.24,.15],4);colliders.push({x,z,r:.30,rise:.98},{x:x+.6,z,r:.20,rise:.5});}grass(x,y,z,1.1,groundCoverStyle(k).grass,Math.floor(r*1e6),true,false,groundCoverStyle(k));}else if(r<.15&&cfg.groundPlants<2&&dryFootprint(x,z,3,k))tree(x,y,z,7+r*35,25,Math.floor(r*1e6));}
let a=meshHeight(m,x+2,z)-meshHeight(m,x-2,z),b=meshHeight(m,x,z+2)-meshHeight(m,x,z-2),slope=Math.hypot(a,b)/4;
if(slope>.65&&slope<2.0&&r<.13&&cfg.groundPlants&&waterAt(x,z,k)<.06){let R=.5+r*7;lump(x,y-.10,z,R,R*.7,R*.65,[.43,.40,.35],Math.floor(r*1e6),5);colliders.push({x,z,r:R*1.05,rock:R,rz:R*.65,rise:R*.7-.10});}
}}
for(let i=0;i<arr.length;i+=6){arr[i]-=x0;arr[i+2]-=z0}const vertices=new Float32Array(arr);return {vertices,x0,z0,colliders,heroTrees,bounds:sceneBounds(vertices,x0,z0)};}
