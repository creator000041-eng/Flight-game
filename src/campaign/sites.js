// One set of local boxes supplies the mesh and the solid volumes. Underwater
// structures use absolute depth, converted here to the same station frame.
const siteStone=[.64,.57,.42],siteDark=[.14,.21,.23],siteGold=[.95,.61,.19],
 siteGreen=[.08,.41,.39],siteWood=[.43,.26,.15],siteSnow=[.89,.91,.85];
// Site features are initialized in the save/geometry VM as well as the
// renderer, so keep these surface colors plain here; trim uses existing tags.
function siteTint(c,f){return c.map(v=>Math.min(.999,v*f));}
function siteSurface(tag,c){return [tag+c[0],c[1],c[2]];}
function siteState(s){
 if(s===stations.vault)return routeState.index>33||routeState.index===33&&routeState.step>=3?1:0;
 if(s===stations.bay)return Number(pastStep(25,0))+2*Number(pastStep(32,2));
 if(s===stations.cape)return Number(pastStep(37,1));
 if(s===stations.wreck)return Number(pastStep(28,0));
 return 0;
}
function pastStep(index,step){
 return routeState.index>index||routeState.index===index&&routeState.step>step;
}
function siteBox(s,x,y,z,w,h,d,color,options={}){
 (s.features??=[]).push({x,y,z,w,h,d,color,...options});
}
function siteFeatureMaterial(b){
 const c=b.color;
 if(artTagOf(c))return c;
 if(c===siteStone)return artMaterial(26,c);
 if(c===siteWood)return artMaterial(18,c);
 if(c===siteDark)return artMaterial(30,c);
 if(c===siteGreen||b.hide&&!b.trim&&c!==siteGold)return artMaterial(32,c);
 return c; // Preserve small indicator markers and explicitly assigned tags.
}
function drawFeatures(s,box,detail,submerged){
 const state=siteState(s);
 for(const b of s.features){
  if(b.hide&&(b.wet||s===stations.vault))continue; // Draw movable parts separately.
  if(!!b.wet!==submerged||(b.hide&state)||b.trim&&!detail)continue;
  box(b.x,b.y,b.z,b.w,b.h,b.d,siteFeatureMaterial(b));
 }
}
// Immutable local collision footprints are indexed once per source list.
// Buckets cover the maximum normal landing/interaction padding; unusual
// padding uses the full exact list. The narrow-phase test stays authoritative.
const siteCollisionIndexes=new WeakMap(),siteCollisionCell=32,siteCollisionMaxPad=12,siteNoColliders=Object.freeze([]);
function siteCollisionCandidates(boxes,x,z,pad){
 if(boxes.length<=8||!Number.isFinite(pad)||pad<0||pad>siteCollisionMaxPad||!Number.isFinite(x)||!Number.isFinite(z))return boxes;
 let entry=siteCollisionIndexes.get(boxes);
 if(!entry||entry.count!==boxes.length){
  const columns=new Map(),p=siteCollisionMaxPad+.000001;
  for(const b of boxes){
   const x0=Math.floor((b.x-b.w-p)/siteCollisionCell),x1=Math.floor((b.x+b.w+p)/siteCollisionCell);
   const z0=Math.floor((b.z-b.d-p)/siteCollisionCell),z1=Math.floor((b.z+b.d+p)/siteCollisionCell);
   for(let i=x0;i<=x1;i++){
    let column=columns.get(i);if(!column)columns.set(i,column=new Map());
    for(let j=z0;j<=z1;j++){
     let list=column.get(j);if(!list)column.set(j,list=[]);list.push(b);
    }
   }
  }
  entry={count:boxes.length,columns};siteCollisionIndexes.set(boxes,entry);
 }
 return entry.columns.get(Math.floor(x/siteCollisionCell))?.get(Math.floor(z/siteCollisionCell))||siteNoColliders;
}
function featureHit(s,x,z,bottom,pad,swimming=false){
 const state=siteState(s);
 for(const b of siteCollisionCandidates(s.features,x,z,pad)){
  if(b.trim||!!b.wet!==swimming||b.hide&state)continue;
  if(Math.abs(x-b.x)>=b.w+pad||Math.abs(z-b.z)>=b.d+pad)continue;
  const base=s.y+b.y;
  if(swimming){
   if(bottom+pad>base&&bottom-pad<base+b.h)return true;
  }else if(bottom<base+b.h&&(!b.overhead||bottom+2.7>base||pad>=3))return true;
 }
 return false;
}
function wreckBlocked(x,y,z){
 const s=outpostAt(x,z);
 return !!s?.sea&&featureHit(s,x-s.x,z-s.z,y,.32,true);
}
function buildVault(s){
 const add=(...args)=>siteBox(s,...args);
 // Porch, paired shutters and a covered reading room, open after both locks.
 add(0,0,-33,2,5,.48,siteGreen,{hide:1});
 add(0,1.3,-32.44,.42,.85,.1,siteSurface(44,siteGold),{hide:1});
 for(const k of [-1,1]){
  add(k*6,0,-42,.65,6,9,siteStone);
  add(k*4,0,-33,2,5,.75,siteStone);
  for(let j=0;j<4;j++){
   add(k*4.65,0,-36-j*4,.55,5.5,.55,siteDark);
   add(k*4.65,4.65,-36-j*4,.7,.28,.7,siteGold,{overhead:true});
  }
  add(k*3.1,4.9,-42,3,1.3,9,siteStone,{overhead:true});
 }
 add(0,0,-51,6,6,.7,siteStone);
 add(0,0,-48,1.3,1.1,.75,siteDark);
 add(0,1.1,-48,1.2,.14,.7,siteGold);
 for(let j=-3;j<=3;j++)add(j*.28,1.24,-48,.08,.035,.43,siteSurface(42,siteGreen),{trim:true});
}
function buildSalvage(s,offset){
 const b=salvagePoint(s,offset)[1]-s.y-1.3;
 const add=(x,y,z,w,h,d,color,options)=>siteBox(s,offset+x,b+y,170+z,w,h,d,color,{wet:true,...options});
 // Open bow to the south. A submerged listening room and a ribbed cargo hold.
 const lab=s!==stations.wreck&&!offset;
 for(const k of [-1,1]){
  for(let j=-3;j<=3;j++){
   add(k*3,-1,j*1.6,.22,4.8,.19,lab?siteGreen:siteWood);
   if(!lab)add(k*2.55,3.45,j*1.6,.68,.22,.23,siteDark);
  }
  add(k*3,-1,0,.18,2.3,5,siteDark);
  add(k*3,3.4,0,.22,.28,5,siteGold);
  add(k*2.3,-1,-5,.65,4.6,.23,siteDark);
  for(let j=0;j<12;j++){
   const x=k*(4.5+2*Math.sin(j*7)),z=j-6;
   const floor=naturalHeight(s.x+offset+x,s.z+170+z)-s.y-b;
   add(x,floor-.28,z,.065,.7+(j%5)*.3,.09,j%2?siteGreen:[.19,.39,.22],{trim:true});
  }
 }
 if(lab){
  add(0,3.6,0,3.3,.25,5.3,siteGreen);
  add(0,-1,5,3,4.6,.3,siteDark);
  for(let j=-2;j<=2;j++)add(j,1.8,4.62,.39,.72,.12,siteGold);
 }else{
  add(0,-1,4.6,.24,10,.24,siteWood);
  add(0,5,4.6,2,.18,.16,siteWood);
  for(let i=0;i<4;i++)add(.3+i*.3,3.6+i*.3,4.6,.16,1.4-i*.3,.06,siteSnow);
 }
 const hide=offset?2:1;
 add(0,-.7,0,.95,1.15,.86,siteDark);
 add(0,.45,0,.8,1.28,.65,[.99,.33,.07],{hide});
 // Sealed instrument panel, latches, lifting handle and signal lamps.
 const hardware={hide,trim:true};
 for(const k of [-1,1]){
  add(0,1.06+k*.51,0,.84,.09,.68,siteDark,hardware);
  add(k*.52,1.38,-.72,.105,.19,.04,siteSurface(44,siteStone),hardware);
  add(k*.29,1.73,0,.05,.18,.08,siteSurface(44,siteDark),hardware);
 }
 add(0,1.88,0,.34,.08,.08,siteSurface(42,siteDark),hardware);
 add(0,.82,-.67,.37,.47,.04,siteSurface(48,siteDark),hardware);
 add(0,.88,-.72,.3,.34,.02,siteSurface(24,siteGreen),hardware);
 for(let i=-2;i<=2;i++)add(.103*i,.92,-.75,.024,.12+.12*Math.cos(i),.013,siteSnow,hardware);
 for(let j=0;j<4;j++)add(.15*j-.24,1.35,-.66,.038,.078,.025,siteSurface(42,j===3?siteGold:siteSnow),hardware);
 for(const k of [-1,1])add(k*.52,.43,0,.065,1.34,.69,siteGold,{hide});
}
function buildTrailLandmarks(s){
 const pass=s===stations.pass;
 for(const j of [2,4,6]){
  const [x,y,z]=s.trail[j];
  // A broad opening across the east-west switchbacks.
  for(const k of [-1,1]){
   siteBox(s,x,y-4,z+12*k,1.2,10,1.25,pass?siteSurface(26,siteStone):siteSurface(18,siteWood));
   for(let band=0;band<2;band++)siteBox(s,x,y-.4+band*4.25,z+12*k,1.205,.19,1.255,pass?siteDark:siteGold,{trim:true});
   siteBox(s,x,y+5,z+k*10,1.4,1.3,2.7,siteDark,{overhead:true});
  }
  siteBox(s,x,y+6,z,1.35,1.45,13.5,pass?siteSurface(26,siteStone):siteSurface(18,siteWood),{overhead:true});
 }
 if(!pass){
  for(const k of [-1,1]){
   for(let i=0;i<6;i++){
    const x=40+i*1.7;
    siteBox(s,x,-1,-33+k*3,.65,2.4,.3,siteWood);
    siteBox(s,x,1.4,-33+k*3,.66,.22,.3,siteGold);
    if(k===1)siteBox(s,x,.09,-33,.78,.27,3,siteWood);
   }
  }
 }
}
buildVault(stations.vault);
buildSalvage(stations.cape,0);
buildSalvage(stations.bay,0);
buildSalvage(stations.bay,16);
buildSalvage(stations.wreck,0);
buildTrailLandmarks(stations.pass);
buildTrailLandmarks(stations.saddle);
buildTrailLandmarks(stations.pine);

// Tether-free sonde. Its mesh and the flight instrument share the same drift.
let sondeMesh=null;
function drawBalloon(camera){
 const p=balloonPosition();
 if(Math.abs(camera[0]-p[0])>7500||Math.abs(camera[2]-p[2])>7500)return;
 if(!sondeMesh){
  const arr=[],{column,block}=geometryBuilder(arr);
  const radii=[1,5,8,9,8.5,6.5,0];
  for(let i=0;i<6;i++)column(0,-11+i*3.5,0,radii[i],3.5,radii[i+1],artMaterial(36,i%2?siteSnow:siteGold),14);
  column(0,-17,0,.15,6,.15,artMaterial(30,siteDark));
  block(0,-19,0,1.15,2,1.15,artMaterial(32,siteGreen));
  sondeMesh=mesh(arr);
 }
 gl.uniform3fv(u.shipR,[1,0,0]);gl.uniform3fv(u.shipU,[0,1,0]);gl.uniform3fv(u.shipF,[0,0,1]);
 gl.uniform3fv(u.shipOffset,sub(p,camera));
 gl.uniform1f(u.shipMode,1);draw(sondeMesh);gl.uniform1f(u.shipMode,0);
}

// Each station has a silhouette visible on a low approach.
function fieldLandmarks(){
 const pine=stations.pine;
 for(const x of [-49,-43])for(const z of [-41,-35])siteBox(pine,x,-1,z,.35,15,.35,siteWood);
 siteBox(pine,-46,13,-38,4.5,.65,4.5,siteWood,{overhead:true});
 siteBox(pine,-46,13.65,-38,3.5,3,3.5,siteGreen,{overhead:true});
 siteBox(pine,-46,15,-38,3.55,1.1,3.55,siteGold,{overhead:true});
 siteBox(pine,-46,16.6,-38,4.4,.6,4.4,siteDark,{overhead:true});
 const ice=stations.ice;
 for(let j=0;j<5;j++){
  const x=-27+j*14;
  siteBox(ice,x,-.2,44,.16,3,.16,siteDark);
  siteBox(ice,x+.8,2,44,.76,.72,.07,siteGold,{trim:true});
 }
 for(const [s,roof,wall,accent] of [
   [stations.peak,[.65,.68,.68],[.25,.34,.38],[.41,.63,.64]],
   [stations.cape,[.38,.56,.55],[.22,.41,.43],[.75,.64,.40]],
   [stations.summit,[.78,.79,.72],[.39,.39,.36],[.65,.39,.23]]
  ]){
  // Distinct painted observatory shells, built over exactly the old boxes.
  // Thin exterior trim is decorative and never participates in collisions.
  for(let j=0;j<7;j++){
   const r=Math.sqrt(49-j*j);
   siteBox(s,39,4+j,-36,r,1,r,siteSurface(16,siteTint(roof,j%2?.92:1.04)));
  }
  siteBox(s,39,-1,-36,7,5,7,siteSurface(14,wall));
  siteBox(s,39,4,-29,1.1,5,.18,siteSurface(48,accent));
  siteBox(s,39,7,-27,1,1.7,3,siteDark);
  for(const side of [-1,1]){
   siteBox(s,39,3.52,-36+side*7.01,6.97,.24,.025,siteSurface(48,accent),{trim:true});
   for(const j of [-1,1])siteBox(s,39+j*4,.7,-36+side*7.018,1.32,1.72,.026,siteSurface(48,siteDark),{trim:true});
   siteBox(s,39+side*7.012,.92,-36,.026,1.47,4.3,siteSurface(24,[.25,.39,.43]),{trim:true});
   for(let j=-2;j<=2;j++)siteBox(s,39+side*7.04,.92,-36+j*1.65,.022,1.47,.045,siteSurface(48,accent),{trim:true});
  }
 }
 for(const s of [stations.bay,stations.wreck]){
  // The torn sail breaks the surface directly above the wreck's mast.
  const mast=s===stations.bay?16:0;
  siteBox(s,mast,-s.y-1,174.6,.25,12,.25,siteWood);
  siteBox(s,mast,-s.y+9.5,174.6,4.3,.15,.15,siteDark);
  for(let j=0;j<6;j++){
   const low=2+j*.85+(j===2?1.7:0);
   siteBox(s,mast+.55+j*.62,-s.y+low,174.6,.31,9.5-low,.09,j===4?siteGold:siteSnow);
  }
 }
 for(const s of stationList.filter(s=>s.sea)){
  // Shore beacons leave an unobstructed lane north from the apron.
  for(const x of [-6,6]){
   const y=height(s.x+x,s.z+94)-s.y;
   siteBox(s,x,y-1,94,.2,4,.2,siteDark);
   siteBox(s,x,y+2.9,94,.38,.7,.38,siteGold);
  }
 }
 for(const s of [stations.bluff,stations.meadow]){
  for(const k of [-1,1]){
   siteBox(s,k*39,-.3,0,.14,5,.14,siteWood);
   siteBox(s,k*39+.87,3,0,.86,1.52,.07,s===stations.bluff?siteGold:siteGreen,{trim:true});
  }
 }
 const storm=stations.storm;
 for(let j=-2;j<=2;j++){
  siteBox(storm,-43+j*2,4,39,.98,1+Math.abs(j),2,siteSnow);
 }
 siteBox(storm,-43,-1,39,.9,6,.9,siteDark);
 siteBox(storm,-43,5,39,.17,4,.17,siteGold);
}
fieldLandmarks();

// Telescope barrel and brass fittings share a tilted axis. A wide iron
// collar supports the eyepiece, with the objective pointing uphill.
function fieldTelescope(box,pole,quad,y,detail){
 const brass=artMaterial(30,[.84,.53,.18]),blue=artMaterial(32,[.07,.23,.27]),rim=artMaterial(30,[.52,.33,.12]);
 pole(0,-.2,-33,2.95,.6,siteDark,2.7);
 pole(0,.4,-33,1.9,.26,brass,1.65);
 pole(0,.65,-33,1.45,1.5,blue,.76);
 for(const k of [-1,1]){
  box(k*1.05,1.3,-33,.18,2.4,.52,siteDark);
  box(k*1.05,1.74,-32.46,.12,1.75,.035,brass);
 }
 pole(0,1.9,-33,1.53,.3,rim);
 pole(0,2.2,-33,.58,.9,siteDark);
 if(detail)drawScopeBase(box);
 else scopeTube(quad,y,-33,10);
}
function scopeTube(quad,y,z,n){
 const brass=artMaterial(30,[.84,.53,.18]),blue=artMaterial(32,[.07,.23,.27]),rim=artMaterial(30,[.52,.33,.12]);
 function end(t,r,j){
  const a=2*Math.PI*j/n,u=Math.sin(a)*r;
  return [Math.cos(a)*r,y+3.55+.6*t+.8*u,z-.8*t+.6*u];
 }
 function band(t,v,r,q,color){
  for(let j=0;j<n;j++){
   const f=.73+.27*Math.sin(Math.PI*(j+.5)/n);
   quad(end(t,r,j),end(t,r,j+1),end(v,q,j+1),end(v,q,j),artShade(color,f));
  }
 }
 band(-3,-2,.25,.25,artMaterial(30,siteDark));
 band(-3,-3,.25,0,brass);
 band(-3.01,-3.01,.17,0,artMaterial(24,[.06,.14,.18]));
 band(-2,-1.4,.25,.77,brass);
 band(-1.4,2.8,.77,1.06,blue);
 for(const t of [-1.4,-1.15,.28,.6,2.53]){
  const r=.81+.07*(t+1.4);
  band(t,t+.16,r,r,brass);
  band(t,t,r,r-.08,rim);
  band(t+.16,t+.16,r,r-.08,rim);
 }
 band(2.8,3.18,1.12,1.12,brass);
 band(3.18,3.18,1.12,.95,rim);
 band(3.16,3.16,.96,0,artMaterial(24,[.2,.57,.63]));
}
function drawScopeBase(box){
 for(let j=0;j<24;j++){
  const a=j*Math.PI/12;
  box(2.42*Math.sin(a),.4,-33+2.42*Math.cos(a),.06,.045,.06,j%6?siteStone:siteGold);
 }
 box(0,.56,-31.12,.64,.6,.14,artMaterial(48,siteDark));
 box(0,.66,-30.97,.5,.37,.03,artMaterial(24,siteGreen));
 for(let j=-3;j<=3;j++)box(.12*j,.77,-30.92,.024,j===0?.24:.12,.025,artMaterial(42,siteGold));
}

// The five bearings on the back wall point to the tide chart. The design
// is cut into concentric bands so the relief reads from the doorway.
function atlasRoom(box,quad,y,detail){
 const lapis=[.07,.24,.28],gold=[.98,.72,.34],bone=[.88,.79,.60];
 box(0,.22,-50.18,4,4.58,.18,siteDark);
 box(0,.41,-49.98,3.75,4.19,.04,lapis);
 for(const k of [-1,1]){
  box(k*3.7,.38,-49.91,.055,4.22,.04,artMaterial(44,gold));
  box(0,2.48+k*2.08,-49.91,3.72,.085,.04,artMaterial(44,gold));
  for(let j=0;j<3;j++)box(k*(2.4+j*.34),1.88+j*.23,-49.87,.058,1.25-j*.46,.04,bone);
 }
 function vertex(a,r,z=-49.84){return [r*Math.sin(a),y+2.55+r*Math.cos(a),z]}
 const n=detail?48:24;
 for(let i=0;i<n;i++){
  const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;
  for(const r of [1.55,1.82])quad(vertex(a,r),vertex(b,r),vertex(b,r+.045),vertex(a,r+.045),gold);
  if(detail)quad(vertex(a,1.6),vertex(a+.04,1.6),vertex(a+.04,1.74),vertex(a,1.74),i%4?siteStone:bone);
 }
 for(let j=0;j<10;j++){
  const a=j*Math.PI/5;
  quad(vertex(a-.31,.41),vertex(a,j%2?.9:1.45),vertex(a+.31,.41),vertex(a,.2),j%2?siteGreen:gold);
 }
 if(!detail)return;
 for(let i=-3;i<=3;i++)for(let j=0;j<11;j++){
  const c=(i+j)%2?[.29,.32,.30]:[.34,.36,.32];
  box(i*1.4,-.15,-34-j*1.5,.693,.22,.742,c);
 }
 for(const k of [-1,1]){
  box(0,.15+k*.09,-48,1.38,.1,.83,siteStone);
  box(k*.96,.26,-47.25,.085,.76,.025,artMaterial(44,gold));
  box(k*1.08,1.24,-48,.08,.13,.69,bone);
 }
 box(0,.46,-47.24,.61,.38,.035,lapis);
 for(let i=-2;i<=2;i++)box(i*.17,.57,-47.19,.04,i%2?.23:.15,.025,artMaterial(42,gold));
}
