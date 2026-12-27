// Coordinates stay local to the station for precision. The solid footprints
// are shared by landing, walking and both bicycle contact solvers.
const stationBaseColliders=new WeakMap();
function stationSolidBoxes(s){
 let cached=stationBaseColliders.get(s);
 if(cached&&cached.trail===s.trail&&cached.signs===s.signs)return cached.boxes;
 const boxes=[],add=(x,z,w,d,h,y=0)=>boxes.push({x,z,w,d,h,y});
 if(s.rescue){
  add(-34,32,5,2.8,3);add(-36,37,1.5,4,1);add(36,36,1.6,1.3,2);add(41,40,3,3,3);
 }else{
  add(-30,36,1.4,1.3,16);add(28,41,7,4,6);add(-54,34,2,1.5,3);
  add(-12,44,7,5,8);add(10,41,2,1,2);
  if(s.ruins){add(-20,-32,1.75,1.75,7.55);add(20,-32,1.75,1.75,7.55);if(s!==stations.vault)add(0,-33,4.2,1.65,6.1);}
  if(s.lens)add(0,-33,3,3.6,7);
  if(s.strip)add(100,-30,.4,.4,8);
  if(s.trail){
   const [a,y,b]=s.trail.at(-1);add(a,b+10,5,4,6,y);
   for(const [u,v,w] of s.signs)add(u,w,.26,.26,2.3,v);
  }
 }
 stationBaseColliders.set(s,{trail:s.trail,signs:s.signs,boxes});return boxes;
}
function stationBlocked(x,z,bottom=-Infinity,pad=.42){
 const s=outpostAt(x,z);if(!s)return false;
 const X=x-s.x,Z=z-s.z;
 // Mission state, underwater gates and overhead checks still run through
 // the shared original narrow-phase feature collision.
 if(s.features&&featureHit(s,X,Z,bottom,pad))return true;
 for(const b of siteCollisionCandidates(stationSolidBoxes(s),X,Z,pad)){
  if(Math.abs(X-b.x)<b.w+pad&&Math.abs(Z-b.z)<b.d+pad&&bottom<s.y+b.y+b.h)return true;
 }
 return false;
}
// The same service buildings have local construction styles. Colors and
// roof profiles change, not their foundations, entrances or clearances.
function stationArtStyle(s){
 if(s===stations.mesa||s===stations.bluff)return {wall:[.63,.46,.29],roof:[.46,.25,.16],trim:[.84,.73,.55],door:[.23,.33,.29],rise:.72,canopy:[.45,.32,.18]};
 if(s.sea||s===stations.delta)return {wall:[.60,.69,.64],roof:[.15,.35,.38],trim:[.72,.82,.75],door:[.16,.35,.40],rise:1.45,canopy:[.11,.38,.40]};
 if(s.y>1900||s.weather)return {wall:[.37,.42,.44],roof:[.33,.40,.46],trim:[.79,.81,.82],door:[.53,.30,.17],rise:2,canopy:[.31,.40,.45]};
 if(s.ruins)return {wall:[.57,.51,.40],roof:[.31,.29,.23],trim:[.78,.68,.48],door:[.23,.41,.37],rise:1.05,canopy:[.28,.38,.31]};
 return {wall:[.47,.33,.22],roof:[.39,.31,.23],trim:[.72,.64,.46],door:[.15,.37,.34],rise:1.75,canopy:[.22,.35,.27]};
}
// Distinct boardwalk materials retain the exact graded riding lane.
function bridgeArt(s){
 if(s===stations.braid)return {deck:[.48,.40,.30],edge:[.28,.36,.36],joint:[.67,.59,.42],tag:18};
 if(s===stations.saddle)return {deck:[.49,.49,.43],edge:[.26,.34,.38],joint:[.68,.68,.61],tag:30};
 if(s===stations.pass)return {deck:[.55,.46,.34],edge:[.33,.29,.23],joint:[.74,.64,.48],tag:26};
 return {deck:[.51,.34,.19],edge:[.28,.23,.18],joint:[.72,.55,.31],tag:18};
}
function ruinArt(s){
 if(s===stations.reef)return {stone:[.73,.72,.58],base:[.40,.53,.48],trim:[.31,.48,.43],accent:[.70,.61,.39],courses:6};
 if(s===stations.archive)return {stone:[.69,.49,.31],base:[.41,.32,.24],trim:[.58,.36,.24],accent:[.86,.67,.38],courses:5};
 return {stone:[.49,.52,.51],base:[.27,.32,.34],trim:[.29,.47,.44],accent:[.74,.62,.35],courses:7};
}
function timberCrossing(s,leg){return leg===5||leg===6||s===stations.braid&&leg===9;}
// The dirt follows the same nearest-leg grade and terminal blend as the
// actual terrain and bicycle. Use a thin 13 cm visual clearance for the
// residual <=6 cm near-grid interpolation error, not to mask the former
// metre-high terminal grade disagreement. No physical surface is lifted.
// Subdivide only the shoulder/turn and terminal regions, where the grade
// isn't a single plane. Straight legs otherwise keep a cheap ribbon.
const dirtTrailLift=.13;
function dirtTrailPoint(s,x,z){
 return [x,(fieldSurface(s,s.x+x,s.z+z)??s.y)+dirtTrailLift,z];
}
function dirtTrailRibbon(s,i,quad,col){
 const [ax,,az]=s.trail[i-1],[bx,,bz]=s.trail[i],dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
 const point=(t,r)=>dirtTrailPoint(s,ax+t*dx-r*dz/len,az+t*dz+r*dx/len);
 // Short subdivisions match the curved blend near the cabin. Elsewhere
 // the nearest-leg surface is planar except close to each turn.
 const cuts=[0,Math.min(.5,4/len),Math.max(.5,1-4/len),1];
 const end=s.trail.at(-1);
 if(Math.hypot(bx-end[0],bz-end[2])<=36||Math.hypot(ax-end[0],az-end[2])<=36){
  const n=Math.ceil(len/1.5);for(let j=1;j<n;j++)cuts.push(j/n);
 }
 cuts.sort((a,b)=>a-b);
 let t=cuts[0],prev=[point(t,-2.7),point(t,0),point(t,2.7)];
 for(let k=1;k<cuts.length;k++){
  const u=cuts[k];if(u-t<1e-8)continue;
  const next=[point(u,-2.7),point(u,0),point(u,2.7)];
  quad(prev[0],next[0],next[1],prev[1],col);quad(prev[1],next[1],next[2],prev[2],col);
  prev=next;t=u;
 }
}
function dirtTrailJoin(s,i,emit,col){
 if(i<2||timberCrossing(s,i-1)&&timberCrossing(s,i))return;
 const [ax,,az]=s.trail[i-2],[bx,,bz]=s.trail[i-1],[cx,,cz]=s.trail[i];
 const ux=bx-ax,uz=bz-az,vx=cx-bx,vz=cz-bz,turn=ux*vz-uz*vx;
 if(Math.abs(turn)<1e-8)return;
 const side=-Math.sign(turn)*2.7,l=Math.hypot(ux,uz),r=Math.hypot(vx,vz);
 emit(dirtTrailPoint(s,bx,bz),dirtTrailPoint(s,bx-side*uz/l,bz+side*ux/l),dirtTrailPoint(s,bx-side*vz/r,bz+side*vx/r),col);
}
function makeStation(s,detail,lights=false,submerged=false){
 const arr=[],{block,quad,column}=geometryBuilder(arr);
 const slate=artMaterial(32,[.12,.18,.21]),iron=artMaterial(30,[.26,.34,.37]),ash=artMaterial(30,[.68,.72,.70]),chalk=[.9,.87,.75],
   rust=artMaterial(32,[.81,.29,.09]),amber=[1,.65,.19],wood=artMaterial(18,[.44,.28,.17]),sea=artMaterial(32,[.08,.41,.43]),glass=[.12,.26,.32];
 const y=s.y,style=stationArtStyle(s);
 const box=(x,b,z,w,h,d,c)=>block(x,y+b,z,w,h,d,c);
 const pole=(x,b,z,r,h,c,r2=r)=>column(x,y+b,z,r,h,r2,c,8);
 function house(x,b,z,w,d,roof){
  const rise=style.rise,wall=artMaterial(18,style.wall),frame=artMaterial(s.sea||s.weather||s.y>1900?48:46,style.trim),rim=frame;
  box(x,b-.9,z,w,1.35,d,iron);
  box(x,b+.45,z,w,3.7,d,wall);
  for(const side of [-1,1]){
   const a=[x-w-.6,y+b+4,z+side*(d+.6)],c=[x+w+.6,y+b+4,z+side*(d+.6)];
   quad(a,c,[c[0],y+b+4+rise,z],[a[0],y+b+4+rise,z],artMaterial(16,roof));
   const ex=x+side*w;
   tri(arr,[ex,y+b+4,z-d],[ex,y+b+4,z+d],[ex,y+b+4+rise,z],wall);
   if(detail){
    // The visible front and end elevations get trim, divided glazing,
    // and a slim fascia. All decorations hug existing wall/roof faces.
    box(x+side*w*.58,b+1.55,z-d-.09,w*.23,1.5,.09,artRetag(48,slate));
    for(const k of [-1,1])box(x+side*w*.58+k*w*.105,b+1.68,z-d-.2,w*.092,1.22,.04,artMaterial(24,[.43,.59,.59]));
    box(x+side*(w-.18),b+.45,z-d-.05,.14,3.6,.05,frame);
    box(x+side*(w+.03),b+1.7,z,d*.025,1.35,d*.23,frame);
    box(x+side*(w+.063),b+1.81,z,.018,1.10,d*.19,artMaterial(24,glass));
    box(x+side*(w+.081),b+1.81,z,.015,1.10,.045,frame);
    box(x,b+3.9,z+side*(d+.58),w+.58,.13,.035,rim);
    for(let j=-2;j<=2;j++){
     const px=x+j*w*.36,rz=z+side*(d+.57);
     // Seam ribbons sit just above the sloping surface, not in the air.
     quad([px-.035,y+b+4.02,rz],[px+.035,y+b+4.02,rz],[px+.035,y+b+4+rise+.025,z],[px-.035,y+b+4+rise+.025,z],artShade(artMaterial(16,roof),.73));
    }
   }
  }
  box(x,b+.38,z-d-.1,1,2.7,.12,artMaterial(18,style.door));
  box(x,b-.24,z-d-.65,1.45,.7,.55,wood);
  box(x+w*.6,b+4,z+1,.45,2.4,.4,iron);
  if(detail){
   box(x,b+3.12,z-d-.17,1.17,.16,.11,frame);
   for(const k of [-1,1])box(x+k*1.10,b+.4,z-d-.18,.055,2.72,.04,frame);
   for(let j=1;j<8;j++)box(x,b+j*.51,z-d-.016,w,.045,.016,artShade(artMaterial(46,style.wall),.75));
  }
 }
 function crate(x,b,z,w){
  box(x,b,z,w,w*1.6,w*.8,rust);
  for(const i of [-1,1]){
   box(x+i*w*.7,b-.025,z,.07,w*1.6+.05,w*.82,slate);
   box(x,b+w*(.8+i*.65),z,w*1.02,.07,w*.84,ash);
  }
  box(x,b+w*.61,z-w*.82,.23,.32,.04,chalk);
 }
 if(lights){
  for(const side of [-1,1])for(let i=-12;i<=12;i++)
   box(i*12,.21,side*19,.31,.26,.31,Math.abs(i)>10?amber:[.55,.89,1]);
  return arr;
 }
 if(s.features)drawFeatures(s,box,detail,submerged);
 if(submerged)return arr;
 if(s.rescue){
  // Broken courier plane with a sheared wing, exposed ribs and a trail of debris.
  box(-34,.15,32,4.8,1.45,1.45,ash);box(-32,1.51,32,1.7,.88,1.25,artMaterial(24,glass));
  box(-38,1.5,32,.8,2.2,.18,rust);
  for(const i of [-1,1]){
   const tip=32+(i<0?-2.6:9);
   quad([-37,y+1,32],[-33,y+1,32],[-35,y+.24,tip],[-37,y+.24,tip],slate);
   pole(-30+i*1.4,0,34,.26,1.5,rust);
  }
  for(let k=0;k<8;k++)box(-39+k*1.25,.21,30.54,.08,1.3,.09,iron);
  for(let j=0;j<12;j++)box(-29+j*3,-.01,33+Math.sin(j*9)*2,.26,.23,.17,j%3?iron:rust);
  // A-frame bivouac beside the injured courier.
  for(const i of [-1,1])quad([41+i*3,y,37],[41+i*3,y,43],[41,y+3,43],[41,y+3,37],artMaterial(36,i<0?[.81,.29,.09]:amber));
  tri(arr,[38,y,43],[44,y,43],[41,y+3,43],artMaterial(36,[.44,.28,.17]));
  crate(36,0,36,.82);pole(38,0,36,.16,1.2,ash);
  return arr;
 }
 if(detail){
  // Radio feed, stacked supply drums and the freight scale.
  for(let i=0;i<4;i++){
   const x=32+i*1.12;
   pole(x,.8,43,.48,1.4,i%2?sea:slate);
   for(const b of [1,1.85])pole(x,b,43,.495,.09,ash);
  }
  for(let i=0;i<3;i++)box(9+i,.1,41,.16,.63,.39,slate);
  for(let i=0;i<2;i++){
   const x=-15+i*6;
   box(x,1.41,38.8,1.7,.18,.38,slate);
   box(x,3.36,38.6,1.9,.13,.56,iron);
  }
  box(28,.9,40,1.54,.22,1.2,iron);
  for(let i=0;i<4;i++)box(22.3+i*.27,1.25,37.1,.075,1.1,.04,artMaterial(44,amber));
 }
 if(s.strip){
  box(0,-.45,0,runwayHalfLength,.56,18,artMaterial(22,[.20,.23,.24]));
  // Expansion joints and rubber laid down in the touchdown zones.
  if(detail){
   for(let j=-9;j<=9;j++)box(j*16,.11,0,.036,.009,15.7,[.145,.16,.17]);
   for(const side of [-1,1])for(const wheel of [-1,1]){
    for(let j=0;j<6;j++){
     const shade=.175+.006*j;
     box(side*(126-7*j),.11,wheel*(3.1+.055*j),3.5,.013,.24-.027*j,[shade,shade+.02,shade+.03]);
    }
   }
  }
  for(const side of [-1,1]){
   box(0,.11,side*16,151,.045,.19,chalk);
   for(let i=-4;i<=4;i++)box(side*140,.11,i*3,6,.05,.72,chalk);
   for(let i=-12;i<=12;i++)box(i*12,-.25,side*19,.35,.48,.35,iron);
  }
  for(let i=-7;i<=7;i++)box(i*17,.11,0,4.4,.05,.27,chalk);
  pole(100,0,-30,.22,8,ash,.09);
 }else{
  // Landing cross on a packed gravel apron.
  box(0,-.4,0,23,.51,21,artMaterial(20,[.38,.37,.30]));
  for(const i of [-1,1])box(i*6,.11,0,.78,.05,9,chalk);
  box(0,.11,0,6,.05,.8,chalk);
  for(const i of [-1,1]){
   box(0,.11,i*18,20,.04,.25,amber);
   box(i*20,.11,0,.25,.04,18,amber);
  }
 }
 house(-12,0,44,7,5,style.roof);
 box(-54,-.2,34,2,2.7,1.5,iron);
 box(-54,.08,32.4,1.9,.58,.16,artMaterial(48,amber));
 for(let i=-3;i<=3;i++)box(-54+i*.43,.92,32.45,.09,1.2,.08,artRetag(44,slate));
 // Segmented radio tower with signal cabinet and aerial.
 for(let i=0;i<8;i++)pole(-30,i*2,36,.5-i*.04,2,i%2?artMaterial(32,chalk):rust,.46-i*.04);
 box(-30,0,36,1.4,2.2,1.3,slate); box(-30,1,34.68,.83,.82,.06,sea);
 for(let k=0;k<3;k++)box(-30,11+k*1.7,36,2.4-k*.55,.13,.12,ash);
 box(-30,16,36,.23,.46,.23,amber);
 // Freight platform, rain canopy, pallet stacks and bicycle rack.
 box(28,-.5,41,7,1.28,4,wood);box(28,5,41,7.6,.28,4.6,artMaterial(32,style.canopy));
 for(const side of [-1,1]){
  for(const z of [37.3,44.7])box(28+side*6.55,.7,z,.16,4.4,.16,iron);
  crate(28+side*4.3,.8,40,1.31);
 }
 box(28,.7,36.98,7,.23,.09,amber);
 if(detail)for(const side of [-1,1])box(28,5.05,41+side*4.61,7.55,.16,.045,artMaterial(48,style.trim));
 for(let i=-2;i<=2;i++)box(10+i*.91,0,41,.06,1.1,.55,iron);
 box(10,1,41,2,.12,.62,sea);
 if(detail){
  for(let k=0;k<5;k++)box(24+k*2,.76,36.84,.28,.17,.05,slate);
  for(let k=0;k<6;k++)box(-31+k*.36,1.32,34.59,.10,.19,.04,artMaterial(42,k%3?amber:chalk));
 }
 if(s.trail){
  const trailDirt=artMaterial(20,geologyColor(region(s.x,s.z),[.47,.35,.22],.32));
  const [x,b,z]=s.trail.at(-1);
  house(x,b,z+10,5,4,style.roof);
  for(const [i,[a,h,c]] of s.trail.entries()){
   const [sx,sy,sz]=s.signs[i];
   box(sx,sy-.55,sz,.21,2.7,.21,wood);
   box(sx,sy+1.4,sz,.24,.49,.24,i%2?rust:sea);
   box(sx,sy+1.96,sz,.24,.22,.24,chalk);
   if(!i)continue;
   const [px,ph,pz]=s.trail[i-1],dx=a-px,dz=c-pz,len=Math.hypot(dx,dz);
   const v=(t,r,dh)=>[px+t*dx-r*dz/len,y+lerp(ph,h,t)+dh,pz+t*dz+r*dx/len];
   const planks=timberCrossing(s,i);
   if(planks){
    const style=bridgeArt(s),deck=artMaterial(style.tag,style.deck);
    // Continuous deck in both LODs, with finer plank strips only close up.
    // Never lift the riding surface or add a collision-free upright railing.
    for(const sign of [-1,1]){
     const edge=sign*2.7,inner=sign*2.42;
     quad(v(0,edge,-.78),v(1,edge,-.78),v(1,edge,.065),v(0,edge,.065),artMaterial(style.tag,style.edge));
     quad(v(0,inner,.071),v(1,inner,.071),v(1,edge,.071),v(0,edge,.071),artMaterial(style.tag,style.edge));
     if(detail)for(let k=0;k<7;k++){
      const t=(k+.5)/7;
      box(px+t*dx-edge*dz/len,lerp(ph,h,t)-.54,pz+t*dz+edge*dx/len,.10,.60,.10,style.joint);
     }
    }
    const n=detail?Math.ceil(len/1.35):1;
    for(let j=0;j<n;j++){
     const start=j/n,end=(j+1)/n;
     quad(v(start,-2.42,.07),v(end,-2.42,.07),v(end,2.42,.07),v(start,2.42,.07),
      artShade(deck,detail?.85+.30*hash(i*17+j,s.x):1));
     if(detail){const seam=Math.min(end,start+.035/len);
      quad(v(start,-2.42,.077),v(seam,-2.42,.077),v(seam,2.42,.077),v(start,2.42,.077),style.edge);
     }
    }
    for(const t of [.015,.975]){
     const end=Math.min(1,t+.23/len);
     quad(v(t,-2.7,.083),v(end,-2.7,.083),v(end,2.7,.083),v(t,2.7,.083),style.joint);
    }
   }else dirtTrailRibbon(s,i,quad,trailDirt);
   dirtTrailJoin(s,i,(a,b,c,col)=>tri(arr,a,b,c,col),trailDirt);

  }
 }
 if(s.ruins){
  const r=ruinArt(s),stone=artMaterial(26,r.stone),joint=artMaterial(26,r.base);
  for(const x of [-20,20]){
   box(x,0,-32,1.73,.47,1.73,joint);
   // Distinct courses, weathered masonry and capped corner pillars. The
   // overall height and footprint match the original solid columns.
   for(let j=0;j<r.courses;j++){
    const h=6.53/r.courses,b=.47+j*h,w=1.60-j/r.courses*.49;
    box(x,b,-32,w,h-.037,w,artShade(stone,.88+.22*hash(x+j,s.z)));
    box(x,b+h-.037,-32,w-.028,.037,w-.028,joint);
    if(detail){
     const side=x<0?1:-1,face=-32+w+.008;
     box(x+side*w*.28,b+.16,face,.045,h*.58,.014,r.trim);
     if(j%2===0)box(x,b+h*.60,face,w*.31,.063,.016,r.accent);
    }
   }
   box(x,7,-32,1.75,.55,1.75,joint);
   if(detail)box(x,7.28,-32,1.74,.13,1.74,r.accent);
  }
  for(const x of [-3,3]){
   for(let j=0;j<5;j++)box(x,j,-33,1,.963,1.5,artShade(stone,.87+.13*hash(x,j)));
   if(detail)for(let j=0;j<4;j++)box(x,.58+j*1.1,-31.49,.67,.11,.021,j%2?r.trim:r.accent);
  }
  box(0,5,-33,4.2,1.1,1.65,joint);
  box(0,5.68,-33,4.18,.15,1.65,stone);
  if(detail)for(let j=-4;j<=4;j++){
   box(j*.84,5.22,-31.344,.31,.31,.012,j%2?r.accent:r.trim);
   box(j*.84,5.55,-31.344,.32,.06,.012,r.stone);
  }
  if(s!==stations.vault){
   box(0,0,-33,2,5,1.15,slate);
   for(const x of [-1.35,0,1.35])box(x,.39,-31.84,.055,4.32,.018,artMaterial(44,r.trim));
   box(0,1,-31.8,.55,.9,.15,artMaterial(44,amber));
   if(detail)box(0,2.3,-31.81,1.21,.13,.026,r.accent);
  }
 }

 if(s===stations.vault)atlasRoom(box,quad,y,detail);
 if(s.lens)fieldTelescope(box,pole,quad,y,detail);
 return arr;
}
let personSite=null,stationMeshes=new Map(),freightMeshes=new Map(),signalMesh=null,personMesh=null,canopyMesh=null;
function freightGeometry(load){
 const a=[],{block:B}=geometryBuilder(a),ink=artMaterial(30,[.22,.26,.28]),white=[.85,.88,.81];
 const medicine=load==='Medicine',beacon=load==='Beacon',charts=load==='River charts'||/chart/i.test(load);
 const body=medicine?[.68,.26,.20]:beacon?[.84,.57,.19]:charts?[.34,.48,.46]:[.40,.50,.47];
 B(0,-1.62,-.6,1.35,.94,1.67,artMaterial(32,body));
 for(const z of [-1.9,.72])B(0,-1.66,z,1.42,1.07,.105,ink);
 for(const side of [-1,1]){
  B(side*1.34,-1.52,-.6,.045,.14,1.55,ink);
  B(side*1.34,-.87,-.6,.045,.13,1.55,ink);
  B(side*1.39,-1.25,-.6,.018,.26,.52,white);
  if(medicine){
   B(side*1.411,-1.21,-.6,.012,.16,.38,[.74,.18,.13]);
   B(side*1.412,-1.29,-.6,.012,.32,.10,[.74,.18,.13]);
  }else for(let k=0;k<4;k++)B(side*1.411,-1.22,-.96+k*.2,.012,.11,.052,ink);
 }
 return a;
}
function drawFreight(){
 if(!campaignOn()||!operation().load||operation().load==='Courier')return;
 const load=operation().load;
 let m=freightMeshes.get(load);if(!m){m=mesh(freightGeometry(load));freightMeshes.set(load,m);}
 draw(m);
}
function stationRenderKey(s,detail,state){return siteMeshKey('station',s.x+','+s.z,Number(detail)+':'+state);}
function stationLightsKey(s){return siteMeshKey('station',s.x+','+s.z,'lights');}
function drawStations(camera){
 drawFieldActions(camera);
 framedAnimal=null;
 if(!swim)drawBalloon(camera);
 for(const s of stationList){
  const d=Math.hypot(camera[0]-s.x,camera[1]-s.y,camera[2]-s.z);
  let m=stationMeshes.get(s);
  if(d>8500||swim&&(!s.sea||d>430)){
   if(m){parkSiteMesh(stationRenderKey(s,m.detail,m.state),m.base);parkSiteMesh(stationLightsKey(s),m.lights);stationMeshes.delete(s)}
   continue;
  }
  const detail=d<(m?.detail?1550:1250);
  const local=arr=>Object.assign(mesh(arr),{local:true,x0:s.x,z0:s.z});
  const submerged=!!swim,state=siteState(s)+(submerged?4:0);
  if(!m||detail!==m.detail||state!==m.state){
   const base=takeSiteMesh(stationRenderKey(s,detail,state))||local(makeStation(s,detail,false,submerged));
   const lights=m?.lights||(s.strip?takeSiteMesh(stationLightsKey(s))||local(makeStation(s,false,true)):null);
   if(m)parkSiteMesh(stationRenderKey(s,m.detail,m.state),m.base);
   m={state,base,detail,lights};
   stationMeshes.set(s,m);
  }
  draw(m.base);
  const powered=s===stations.mesa?routeState.index>=3:routeState.index>=12;
  if(m.lights&&powered){queueRunwayLights(s,camera,d);gl.uniform1f(u.runwayLight,1);draw(m.lights);gl.uniform1f(u.runwayLight,0)}
  if(!detail)continue;
  if(!swim&&d<160)drawInstalled(s,camera);
  if(!swim&&s.lens)drawOptics(s,camera);
  function place(obj,x,z){obj.x0=x;obj.z0=z;obj.local=true;draw(obj)}
  if(s.strip){
   if(!signalMesh){
    const a=[],{column}=geometryBuilder(a);
    for(let i=0;i<5;i++)column(0,i*.81,0,.66-i*.08,.81,.58-i*.08,artMaterial(36,i%2?[.99,.94,.8]:[1,.29,.06]));
    signalMesh=mesh(a);
   }
   const angle=Math.atan2(windX,windZ)+.09*Math.sin(routeClock*4),dx=Math.sin(angle),dz=Math.cos(angle);
   const down=.24+.53*(1-sat(Math.hypot(windX,windZ)/12)),flat=Math.sqrt(1-down*down);
   gl.uniform3fv(u.shipR,[dz,0,-dx]);gl.uniform3fv(u.shipU,[dx*flat,-down,dz*flat]);
   gl.uniform3fv(u.shipF,[dx*down,flat,dz*down]);gl.uniform3fv(u.shipOffset,sub([s.x+100,s.y+8,s.z-30],camera));
   gl.uniform1f(u.shipMode,1);draw(signalMesh);gl.uniform1f(u.shipMode,0);
  }
  if(s.species&&d<250){
   const [x,y,z]=specimen(s),bird=s.species==='eagle';
   drawCreature(s.species,Math.floor(routeClock*5)%4,x,bird?y:y-1,z,Math.PI/2+routeClock*(bird?.45:.12));
   if(!bird)for(const k of [-1,1])drawCreature('elk',Math.floor(routeClock*3+k+4)%4,x+6*k,y-1,z-6,Math.PI/2+routeClock*.12+k*.2);
  }
  if(s.rescue&&(s===stations.marsh?routeState.index<=4:routeState.index===23)){
   if(personMesh&&personSite!==s){gl.deleteBuffer(personMesh.b);personMesh=null}
   personSite=s;
   if(!personMesh){
    const a=[],{block,column}=geometryBuilder(a);
    for(const k of [-1,1]){
     block(34+k*.17,s.y,36,.13,.84,.15,artMaterial(36,[.16,.22,.27]));
     block(34+k*.37,s.y+.88,36,.085,.57,.15,artMaterial(36,[.88,.34,.12]));
    }
    block(34,s.y+.78,36,.27,.75,.21,artMaterial(36,[.96,.46,.14]));
    column(34,s.y+1.52,36,.21,.39,.25,[.82,.84,.83]);
    block(34,s.y+1.65,35.79,.19,.15,.06,[.08,.18,.22]);
    personMesh=mesh(a);
   }
   if(operation()?.type!=='escort')place(personMesh,s.x,s.z);
   else if(campaignOn()&&mode==='walk'&&courierPath.length&&localDistance(courierPath[0])>1.45){
    const [x,h,z]=courierPath[0];
    gl.uniform3fv(u.shipR,[1,0,0]);gl.uniform3fv(u.shipU,[0,1,0]);gl.uniform3fv(u.shipF,[0,0,1]);
    gl.uniform3fv(u.shipOffset,sub([x-34,h-s.y,z-36],camera));
    gl.uniform1f(u.shipMode,1);draw(personMesh);gl.uniform1f(u.shipMode,0);
   }
  }
 }
 if(fallingCrate){
  if(!canopyMesh){
   const a=[],{block,column,quad}=geometryBuilder(a);
   block(0,0,0,1.3,2,1.3,artMaterial(32,[.85,.31,.1]));
   column(0,7,0,6,1.8,4,artMaterial(36,[.96,.54,.14]),16);column(0,8.8,0,4,.95,1,artMaterial(36,[.94,.91,.82]),16);
   for(let i=0;i<8;i++){
    const x=Math.cos(i*Math.PI/4),z=Math.sin(i*Math.PI/4);
    quad([x,1,z],[6*x,7,6*z],[6*x+.06,7,6*z+.05],[x+.06,1,z+.05],artMaterial(36,[.5,.49,.42]));
   }
   canopyMesh=mesh(a);
  }
  const {start,s,t}=fallingCrate,v=sat(t/9);
  gl.uniform3fv(u.shipR,[1,0,0]);gl.uniform3fv(u.shipU,[0,1,0]);gl.uniform3fv(u.shipF,[0,0,1]);
  gl.uniform3fv(u.shipOffset,sub([lerp(start[0],s.x,v),lerp(start[1]-11,s.y+.2,v),lerp(start[2],s.z,v)],camera));
  gl.uniform1f(u.shipMode,1);draw(canopyMesh);gl.uniform1f(u.shipMode,0);
 }
}
