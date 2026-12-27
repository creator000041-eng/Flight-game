// Keep the previous checkpoint authoritative until the mechanism finishes.
// A reload or an interrupted transfer always leaves the object available.
let fieldAction=null;
function startFieldAction(job,kind){
 fieldAction={job,kind,t:0,seconds:kind==='salvage'?1.45:kind==='lens'||job.bearing!==undefined?1.65:1.15};
 routeHudTime=-1;
 return true;
}
function stepFieldAction(dt){
 const a=fieldAction,{job,kind}=a;
 const close=kind==='salvage'?swim&&readyToRecover(campaignTarget(job)):
  kind==='strap'?park&&!swim&&localDistance(bucklePoint())<6:nearFieldPoint(job);
 if(!campaignOn()||operation()!==job||mode!=='walk'||tumble||riding||!close){
  fieldAction=null;routeHudTime=-1;return;
 }
 if(!held('loot')){
  a.t=Math.max(0,a.t-2*dt/a.seconds);
  if(!a.t){fieldAction=null;routeHudTime=-1}
  return;
 }
 a.t=Math.min(1,a.t+dt/a.seconds);
 if(a.t<1)return;
 fieldAction=null;
 if(kind==='strap'){
  routeState.loose=false;roughTime=0;saveRoute('Lens secured');return;
 }
 if(job.point==='pilot'){
  const s=stations[job.site];
  courierPath.length=0;
  courierPath.push([s.x+34,s.y,s.z+36]);
 }
 advanceRoute();
}

// Local origins are hinges, axles or the bottom of a portable item.
// Reuse the ship's rigid transform uniforms, keeping vertices on the GPU.
const fieldParts=new Map();
function fieldPart(camera,id,p,turn=0,tilt=0,size=1,spin=0){
 let m=fieldParts.get(id);
 if(!m){
  const vertices=partGeometry(id);
  m=mesh(vertices);fieldParts.set(id,m);
 }
 const c=Math.cos(turn)*size,s=Math.sin(turn)*size,a=Math.cos(tilt),b=Math.sin(tilt);
 const co=Math.cos(spin),si=Math.sin(spin);
 gl.uniform3fv(u.shipR,[c*co+s*b*si,a*size*si,-s*co+c*b*si]);
 gl.uniform3fv(u.shipU,[s*b*co-c*si,a*size*co,c*b*co+s*si]);
 gl.uniform3fv(u.shipF,[s*a,-b*size,c*a]);
 gl.uniform3fv(u.shipOffset,sub(p,camera));
 gl.uniform1f(u.shipMode,1);draw(m);gl.uniform1f(u.shipMode,0);
}
function partGeometry(id){
 const arr=[],{block:B,column:C,quad}=geometryBuilder(arr);
 const ink=artMaterial(44,siteDark),gold=artMaterial(44,siteGold),white=siteSnow,teal=artMaterial(32,siteGreen),red=artMaterial(32,[.87,.22,.07]),paper=[.92,.81,.57];
 const button=c=>artRetag(42,c),frame=c=>artRetag(48,c);
 switch(id){
 case 'scope':scopeTube(quad,-3.55,0,20);break;
 case 'shutter':
  B(0,0,0,2,5,.48,teal);B(0,1.3,.56,.42,.85,.1,gold);
  for(let i=-3;i<=3;i++)B(i*.53,0,.49,.035,5,.03,ink);
  break;
 case 'salvage':{
  const s=stations.bay,base=salvagePoint(s,0)[1];
  for(const b of s.features)if(b.wet&&b.hide===1)
   B(b.x,b.y+s.y-base,b.z-170,b.w,b.h,b.d,siteFeatureMaterial(b));
  break;
 }
 case 'lever':
  B(0,0,0,.055,.52,.055,ink);B(0,.41,0,.27,.15,.09,button(red));
  for(const k of [-1,1])B(k*.24,.42,0,.025,.13,.1,button(white));
  break;
 case 'needle':
  B(0,-.09,0,.032,.49,.04,white);B(0,.34,0,.063,.09,.043,red);break;
 case 'needleBase':
  B(0,-.22,0,.29,.28,.33,ink);B(0,0,0,.27,.09,.31,button(gold));break;
 case 'dial':
  C(0,0,0,.46,.08,.46,gold,24);C(0,.08,0,.4,.04,.4,ink,24);
  for(let j=0;j<12;j++)B(.32*Math.cos(j*Math.PI/6),.12,.32*Math.sin(j*Math.PI/6),.023,.03,.023,white);
  B(0,.15,.14,.04,.045,.21,button(red));B(0,.15,-.14,.04,.045,.15,button(white));
  break;
 case 'page':
  B(.28,0,0,.28,.035,.35,paper);
  for(let i=-3;i<=3;i++)B(.26,.036,i*.075,.19-(i%3)*.02,.009,.009,i===-3?red:teal);
  break;
 case 'tray':
  B(0,-.1,0,.65,.1,.60,ink);B(0,-.09,-.435,.52,.055,.012,gold);
  for(const k of [-1,1])B(k*.59,-.018,0,.025,.021,.52,teal);
  for(const k of [-1,1])B(k*.45,0,-.51,.075,.018,.045,button(white));
  break;
 case 'glass':
  C(0,0,0,.33,.11,.33,gold,20);C(0,.11,0,.29,.12,.21,artMaterial(24,[.16,.62,.72]),20);
  C(.1,.23,.07,.055,.01,.045,white,10);break;
 case 'motor':
  C(0,0,0,.26,.53,.26,teal,12);
  for(let j=0;j<4;j++)C(0,j*.12,0,.31,.045,.31,ink,12);
  C(0,.53,0,.08,.2,.08,gold);break;
 case 'radio':case 'battery':case 'kit':
  const shell=id==='kit'?[.76,.21,.14]:id==='battery'?[.57,.44,.22]:[.18,.36,.38];
  B(0,0,0,.39,.51,.22,artMaterial(32,shell));
  for(const k of [-1,1]){
   B(k*.352,0,0,.036,.51,.23,ink);
   B(0,.055,k*.223,.345,.045,.012,ink);
   B(0,.457,k*.223,.345,.035,.012,id==='kit'?frame(white):ink);
  }
  for(const k of [-1,1])B(k*.15,.51,0,.035,.11,.035,ink);
  B(0,.62,0,.19,.05,.035,button(ink));
  for(const k of [-1,1]){
   if(id==='kit'){
    B(0,.26,k*.23,.15,.085,.014,white);B(0,.15,k*.23,.043,.3,.014,white);
   }else{
    B(0,.23,k*.23,.29,.2,.015,ink);
    for(let j=0;j<5;j++)B(j*.09-.2,.26,k*.25,.022,.1,.014,button(j<3?gold:white));
   }
  }
  if(id==='radio'){
   C(.31,.5,0,.023,.52,.012,ink);
   B(-.16,.31,-.254,.12,.105,.016,artMaterial(24,[.21,.57,.58]));
   for(let j=0;j<4;j++)B(.11+j*.043,.29,-.254,.013,.126,.014,button(white));
   C(-.26,.52,0,.055,.045,.055,button(gold),10);
  }else if(id==='battery'){
   for(const k of [-1,1])C(k*.25,.51,0,.06,.035,.06,button(k<0?red:white),10);
   for(let j=0;j<5;j++)B(.08*j-.16,.33,-.254,.024,.035,.012,button(j<3?gold:ink));
  }else{
   for(const k of [-1,1])B(k*.29,.17,-.254,.037,.24,.012,frame(white));
   B(0,.34,-.254,.16,.038,.012,button(gold));
  }
  break;
 case 'flag':
  B(.45,0,0,.45,.42,.028,artMaterial(36,[.87,.22,.07]));B(.21,0,0,.09,.425,.032,artMaterial(36,white));
  B(.88,.1,0,.16,.23,.025,gold);break;
 case 'dish':
  for(let k=-4;k<=4;k++)B(k*1.2,.1*k*k,0,.6,.27,3-.12*k*k,k%2?white:teal);
  C(0,0,0,.15,2.6,.12,ink);C(0,2.6,0,.43,.6,.43,gold);break;
 case 'beacon':
  C(0,0,0,.34,.13,.32,ink);C(0,.13,0,.23,.38,.23,red);
  C(0,.51,0,.23,.16,.16,gold);C(0,.67,0,.18,.05,.18,ink);break;
 case 'recorder':
  B(0,0,0,.48,.44,.27,artMaterial(32,[.22,.41,.40]));B(0,.02,-.27,.44,.39,.022,ink);
  for(const k of [-1,1]){B(k*.43,.015,0,.045,.42,.28,gold);B(k*.18,.435,0,.065,.043,.11,ink);}
  B(0,.235,-.295,.37,.145,.014,artMaterial(24,[.18,.37,.35]));
  for(let i=-5;i<=5;i++)B(i*.061,.255,-.312,.012,.025+.065*Math.abs(Math.sin(i*2.1)),.011,white);
  for(let j=0;j<5;j++)B(.09*j-.18,.03,-.3,.026,.05,.02,button(j===4?red:white));
  break;
 case 'spool':
  C(0,0,0,.14,.04,.14,button(white),16);B(0,.04,0,.024,.014,.115,ink);
  C(0,.054,0,.043,.014,.043,gold);break;
 case 'vane':
  B(0,0,0,.82,.075,.62,ink);B(0,.075,-.4,.81,.03,.11,gold);
  for(const k of [-1,1])B(k*.64,.07,0,.036,.04,.56,white);
  break;
 case 'mast':
  C(0,0,0,.32,10,.18,ink);
  for(let i=0;i<5;i++)C(0,2*i,0,.34-i*.03,.9,.34-i*.03,white);
  break;
 default:throw Error('Missing field part '+id);
 }
 return arr;
}
function drawOptics(s,camera){
 const rotating=fieldAction?.kind==='lens'&&stations[fieldAction.job.site]===s;
 const t=rotating?smooth(.15,.95,fieldAction.t):0;
 const bearing=rotating?fieldAction.job.bearing:undefined;
 // The barrel points down local -Z. Keep the last calibrated bearing.
 const home=Math.atan2(stations.mesa.x-s.x,stations.mesa.z-s.z);
 const final=s===stations.summit&&pastStep(38,3)?home-Math.PI:0;
 const angle=bearing===undefined?final:Math.atan2(Math.sin(bearing-Math.PI),Math.cos(bearing-Math.PI))*t;
 fieldPart(camera,'scope',[s.x,s.y+3.55,s.z-33],angle,.24*Math.sin(t*Math.PI));
}
function drawMovingCases(camera){
 if(swim){
  const s=outpostAt(camera[0],camera[2]);
  if(!s?.sea)return;
  for(const offset of s===stations.bay?[0,16]:[0]){
   if(siteState(s)&(offset?2:1))continue;
   const p=salvagePoint(s,offset);
   if(fieldAction?.kind==='salvage'&&fieldAction.job.offset===offset){
    const t=fieldAction.t;
    p[1]+=smooth(0,.55,t)*.72;
    for(const i of [0,2])p[i]=lerp(p[i],camera[i],.44*smooth(.4,1,t));
   }
   fieldPart(camera,'salvage',p);
  }
 }else{
  const s=stations.vault;
  if(!siteState(s)&&Math.hypot(camera[0]-s.x,camera[2]-s.z)<8500){
   const lift=fieldAction?.job.site==='vault'&&fieldAction.kind==='west'?smooth(.38,1,fieldAction.t):0;
   fieldPart(camera,'shutter',[s.x,s.y+5*lift,s.z-33]);
  }
 }
}
function benchPosition(job){
 const p=campaignTarget(job);
 const offset={dock:.91,rack:1.22,tower:.39,power:.11,pilot:1.13,wreck:1.25,cabin:.45,
  west:-1.24,east:-1.24,vault:-1,lens:-1.36};
 p[2]+=offset[job.point];
 p[1]+=job.point==='rack'?.28:job.point==='pilot'?-.08:job.point==='vault'?.14:0;
 return p;
}
function drawWorkbench(camera,job,t=fieldAction?.t||0){
 const p=benchPosition(job),kind=job.prop;
 const turn=job.point==='vault'||job.point==='east'||job.point==='west'||job.point==='lens'?Math.PI:0;
 const at=(x,y,z)=>[p[0]+x,p[1]+y,p[2]+z*Math.cos(turn)];
 const part=(id,point=p,rotation=turn,tilt=0,size=1)=>fieldPart(camera,id,point,rotation,tilt,size);
 const reach=smooth(.12,.87,t),arc=Math.sin(Math.PI*reach);
 if(kind==='power'||kind==='tower'||kind==='rack'){
  part('needleBase',at(0,.08,.23));
  part('lever',at(0,0,-.12),turn,-.55-1.94*reach);
 }else if(kind==='east'||kind==='west'||kind==='lens'){
  // A bearing wheel, mounted vertically against the engraved face.
  const angle=(kind==='west'?-1:1)*reach*2.4;
  part('dial',p,turn,-Math.PI/2,.95);
  fieldPart(camera,'needle',at(0,0,-.21),turn,0,.8,angle);
  if(kind==='lens')part('glass',at(0,.38+.21*reach,-.55+.48*reach),turn,-Math.PI/2,.72);
 }else{
  part('tray',at(0,-.18,0));
  if(kind==='recorder'){
   part('recorder',at(0,-.18,0));
   for(const k of [-1,1])fieldPart(camera,'spool',at(k*.195,.09,-.3),0,-Math.PI/2,1,reach*11);
  }else if(['book','chart','deliverChart','wreck','vault'].includes(kind)){
   const transfer=kind==='deliverChart'?1-reach:kind==='chart'||kind==='vault'?reach:0;
   const hinge=at(0,-.165+.28*arc+.14*transfer,-.58*transfer);
   part('page',hinge,0);part('page',hinge,Math.PI,.03);
   fieldPart(camera,'page',at(0,hinge[1]-p[1]+.045,-.58*transfer),0,0,1,Math.PI*reach);
  }else{
   const id=({pilot:'kit',deliverKit:'kit',deliverGlass:'glass',deliverMotor:'motor',deliverRadio:'radio',relay:'battery'})[kind]||kind;
   const give=kind.startsWith('deliver')||kind==='relay'||kind==='pilot';
   const v=give?1-reach:reach;
   part(id,at(0,-.18+.38*arc+.15*v,-.86*v),turn+.45*arc,-.25*arc);
  }
 }
}
// Installed hardware is derived from the checkpoint, including after reload.
// Only visit the equipment belonging to nearby, already drawn stations.
const installations=new Map();
operationsBook.forEach((mission,index)=>mission.steps.forEach((job,step)=>{
 if(!['power','tower','deliverMotor','deliverRadio','relay','deliverGlass','deliverKit','deliverChart'].includes(job.prop))return;
 const site=stations[job.site];
 if(!installations.has(site))installations.set(site,[]);
 installations.get(site).push({job,index,step});
}));
function drawInstalled(s,camera){
 const equipment=installations.get(s);
 if(!equipment)return;
 const activeJob=campaignOn()?operation():null;
 const occupied=new Set();
 if(stations[activeJob?.site]===s)occupied.add(activeJob.point);
 for(let i=equipment.length-1;i>=0;i--){
  const {job,index,step}=equipment[i];
  if(!pastStep(index,step)||occupied.has(job.point))continue;
  drawWorkbench(camera,job,1);
  occupied.add(job.point);
 }
}
function drawFieldActions(camera){
 drawMovingCases(camera);
 if(cacheMotion)drawCacheMotion(camera);
 if(!campaignOn()||swim)return;
 const job=operation(),s=stations[job.site];
 if(routeState.loose&&park&&mode==='walk'){
  const t=fieldAction?.kind==='strap'?fieldAction.t:0;
  const p=bucklePoint();
  fieldPart(camera,'needleBase',p,park.yaw);
  fieldPart(camera,'lever',p,park.yaw,-.5-1.9*smooth(0,1,t));
  return;
 }
 if(job.type==='touch'&&townDist(s)<1000){drawWorkbench(camera,job);return}
 if(job.type==='ride'&&townDist(s)<950){
  const [x,y,z]=s.signs[job.back?s.signs.length-1-routeState.post:routeState.post];
  fieldPart(camera,'flag',[s.x+x,s.y+y+2.17,s.z+z],Math.atan2(windX,windZ)-Math.PI/2+.22*Math.sin(routeClock*6));
 }
 if(job.type==='land'&&!s.strip&&townDist(s)<2500){
  const x=s.x+47,z=s.z+22;
  fieldPart(camera,'mast',[x,s.y,z]);
  fieldPart(camera,'flag',[x,s.y+9,z],Math.atan2(windX,windZ)-Math.PI/2+.18*Math.sin(routeClock*5),0,2.6);
 }
 if(job.type==='scan'&&!job.balloon&&townDist(s)<5500){
  const p=[s.x-48,s.y,s.z-40];
  fieldPart(camera,'mast',p);p[1]+=10;
  fieldPart(camera,'dish',p,routeClock*1.25,.38+.61*holdSeconds/job.seconds);
 }
 if(job.type==='race'){
  const [x,z]=gorgeLine[gorgeLeg];
  if(Math.hypot(x-pos[0],z-pos[2])<4000)for(const side of [-1,1]){
   const a=x+side*205,h=height(a,z);
   fieldPart(camera,'mast',[a,h,z],0,0,3);
   fieldPart(camera,'flag',[a,h+29,z],.32*Math.sin(routeClock*4),0,9);
  }
 }
}

// Optional finds use the same simulation clock as campaign equipment.
// Repeat the normal proximity and ownership checks when the item is lifted.
let cacheMotion=null;
function beginCacheMotion(p,id){
 cacheMotion={p,id,t:0,origin:pos.slice()};
 return true;
}
function stepCacheMotion(dt){
 const a=cacheMotion;
 if(tumble||swim||riding||mode!=='walk'||localDistance(a.origin)>1.2){
  cacheMotion=null;return;
 }
 a.t=Math.min(1,a.t+dt);
 if(a.t===1){cacheMotion=null;lootTown(true)}
}
function drawCacheMotion(camera){
 const {p,id,t}=cacheMotion,k=smooth(0,1,t);
 const point=p.map((v,i)=>lerp(v,camera[i],.5*k));
 point[1]+=.45*Math.sin(k*Math.PI);
 fieldPart(camera,id,point,k*3,.45*k,.72);
}

// Survey vanes on the rear fuselage deploy as the pilot steadies the aircraft.
// drawShip has already supplied its body axes and offset.
function drawSurveyVanes(right,up,forward){
 if(!campaignOn()||mode!=='flight'||cockpit||photo)return;
 const goal=holdTime(operation());
 if(!goal)return;
 const angle=.12+smooth(0,1,holdSeconds/goal)*.88;
 const a=Math.cos(angle),b=Math.sin(angle);
 const axes=(v,w)=>up.map((n,i)=>n*v+forward[i]*w);
 gl.uniform3fv(u.shipU,axes(a,b));gl.uniform3fv(u.shipF,axes(-b,a));
 let m=fieldParts.get('vane');
 if(!m){m=mesh(partGeometry('vane'));fieldParts.set('vane',m)}
 for(const k of [-1,1]){
  gl.uniform3fv(u.shipOffset,pos.map((v,i)=>v-currentCamera[i]+right[i]*k*.84+up[i]*.65-forward[i]*5.4));
  draw(m);
 }
}

function bucklePoint(){
 return [park.p[0]-2.38*Math.sin(park.yaw),park.p[1]-1.23,park.p[2]-2.38*Math.cos(park.yaw)];
}
// Briefly frame the mechanism without changing the saved bearing.
function actionView(camera,forward){
 const a=fieldAction||cacheMotion;
 if(!a||photo||mode!=='walk')return forward;
 const p=a.kind==='strap'?bucklePoint():a.p||(a.kind==='salvage'?campaignTarget(a.job):benchPosition(a.job));
 const [x,y,z]=sub(p,camera),range=Math.hypot(x,z);
 if(range<.55)return forward;
 const w=smooth(0,.32,a.t)*(1-smooth(.72,1,a.t));
 const delta=Math.atan2(x,z)-yaw;
 const heading=yaw+w*Math.atan2(Math.sin(delta),Math.cos(delta));
 const elevation=lerp(Math.asin(clamp(forward[1],-1,1)),Math.atan2(y,range),w);
 return [Math.sin(heading)*Math.cos(elevation),Math.sin(elevation),Math.cos(heading)*Math.cos(elevation)];
}
