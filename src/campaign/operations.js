const fieldPoints={west:[-20,-29],east:[20,-29],vault:[0,-47],lens:[0,-29],tower:[-30,34],dock:[28,36],rack:[10,39],power:[-54,32],pilot:[36,34],wreck:[-34,29]};
function fieldPoint(s,point){
 if(point==='cabin'){
  const [x,y,z]=s.trail.at(-1);
  return [s.x+x,s.y+y+1.4,s.z+z+5];
 }
 const [x,z]=fieldPoints[point];
 return [s.x+x,s.y+1.4,s.z+z];
}
function trailPoint(job){
 const s=stations[job.site],points=s.trail;
 const [x,y,z]=points[job.back?points.length-1-routeState.post:routeState.post];
 return [s.x+x,s.y+y+1.5,s.z+z];
}
function campaignTarget(job=operation()){
 if(!job)return null;
 if(job.type==='escort'&&park)return park.p.slice();
 const s=stations[job.site];if(!s)return null;
 if(job.balloon)return balloonPosition();
 if(job.type==='race')return gorgeTarget();
 if(job.type==='picture')return specimen(s);
 if(job.type==='dive')return salvagePoint(s,job.offset);
 if(job.type==='touch')return fieldPoint(s,job.point);
 if(job.type==='ride')return trailPoint(job);
 return [s.x,s.y+(job.type==='land'?4:job.type==='drop'?240:400),s.z];
}
function localDistance(p){return Math.hypot(pos[0]-p[0],pos[2]-p[2])}
function allowsFootArrival(job){
 // Passengers and runway drills require the aircraft itself.
 return job.type==='land'&&!job.strip&&job.load!=='Courier';
}
function jobPosition(job){
 const s=stations[job.site];
 if(job.type==='dive'&&mode==='walk'&&!swim&&townDist(s)<900)return [s.x,height(s.x,s.z+99)+1,s.z+99];
 if(['picture','dive'].includes(job.type)&&townDist(s)<900)return campaignTarget(job);
 if(routeState.loose&&mode==='walk'&&park)return bucklePoint();
 if(mode==='walk'&&park&&allowsFootArrival(job))return [s.x,s.y+1.4,s.z];
 if(mode==='walk'&&park&&(job.type!=='touch'&&job.type!=='ride'||s&&townDist(s)>900))return park.p.slice();
 if(mode==='flight'&&['touch','ride','escort'].includes(job.type))return [s.x,s.y+5,s.z];
 return campaignTarget(job);
}
function onStrip(s){
 return Math.abs(pos[0]-s.x)<148&&Math.abs(pos[2]-s.z)<19;
}
function mayDrop(s){
 return mode==='flight'&&townDist(s)<=580&&pos[1]-s.y>=95&&pos[1]-s.y<=450&&speed<=215&&Math.abs(roll)<.45;
}
function nearFieldPoint(job){
 const p=campaignTarget(job);
 return mode==='walk'&&!riding&&!swim&&!tumble&&localDistance(p)<=4.5&&Math.abs(pos[1]-p[1])<4;
}
function radioError(){
 const s=stations[operation().site],to=routeState.index===2?stations.marsh:routeState.index===7?s.trail.at(-1):routeState.index===9?stations.delta:stations.mesa;
 const dx=Array.isArray(to)?to[0]:to.x-s.x,dz=Array.isArray(to)?to[2]:to.z-s.z;
 const delta=(operation().bearing??Math.atan2(dx,dz))-yaw;
 return Math.round(Math.atan2(Math.sin(delta),Math.cos(delta))*180/Math.PI);
}
function readyToRecover(p){
 return localDistance(p)<2.8&&Math.abs(pos[1]-p[1])<1.7&&!wreckBlocked(...pos);
}
function campaignAction(){
 if(!campaignOn()||photo||tumble)return false;
 if(fieldAction)return true;
 const job=operation(),s=stations[job.site];
 if(routeState.loose&&mode==='walk'&&!riding&&!swim&&park&&localDistance(bucklePoint())<6){
  return startFieldAction(job,'strap');
 }
 if(job.type==='dive'&&swim){
  const p=campaignTarget(job);
  if(readyToRecover(p))startFieldAction(job,'salvage');
  else msg('Move closer to the orange case');
  return true;
 }
 if(job.type==='drop'&&mode==='flight'){
  if(!mayDrop(s)){msg('Level out · 95–450 m above the strip · Below 774 km/h');return true}
  fallingCrate={start:pos.slice(),s,t:0};advanceRoute();return true;
 }
 if(job.type!=='touch'||!nearFieldPoint(job))return false;
 if(job.bearing!==undefined&&Math.abs(radioError())>12){msg('Turn to align the instrument');return true}
 if(job.point==='tower'&&Math.abs(radioError())>12){msg('Turn toward the signal to lock the radio');return true}
 if(routeState.loose){msg('Secure the lens beside your ship first');return true}
 return startFieldAction(job,job.prop);
}
function flightCondition(job,s){
 switch(job.type){
  case 'power':return speed*3.6>=430;
  case 'trim':return Math.abs(roll)<.24&&Math.abs(pitch)<.105&&speed>65;
  case 'scan':return (job.balloon?localDistance(balloonPosition()):townDist(s))<job.radius&&pos[1]-s.y>70&&pos[1]-s.y<job.ceiling&&
   speed*3.6<=job.limit&&Math.abs(roll)<.55&&(!job.cockpit||cockpit);
  case 'arrival':return townDist(s)<4000&&Math.abs(roll)<.25&&speed<210&&pos[1]-s.y<1450;
  case 'glide':return townDist(s)<5200&&!held('boost')&&air.spool<.25;
  default:return false;
 }
}
function holdTime(job){return job.seconds||({trim:5,power:3,arrival:3,glide:4})[job.type]||0}
function campaignTick(dt){
 if(!active||photo)return;
 routeClock+=dt;
 if(cacheMotion)stepCacheMotion(dt);
 const elk=stations.meadow;
 const near=mode==='walk'&&Math.hypot(pos[0]-elk.x,pos[2]-elk.z+38)<12;
 elkRetreat+=((near?9:0)-elkRetreat)*(1-Math.exp(-dt*(near?1:.13)));
 if(fallingCrate&&(fallingCrate.t+=dt)>9)fallingCrate=null;
 if(fieldAction){stepFieldAction(dt);return}
 if(!campaignOn()||tumble)return;
 const job=operation(),s=stations[job.site];
 if(job.type==='race'){flyGorge(dt);return}
 if(job.load==='Glass lens'&&mode==='flight'&&!routeState.loose){
  roughTime=Math.abs(roll)>1.05||Math.abs(air.load)>3.8?roughTime+dt:Math.max(0,roughTime-dt);
  if(roughTime>1.2){routeState.loose=true;saveRoute('Straps loose · Secure by your ship after landing')}
 }
 if(job.type==='land'){
  const parked=mode==='landed'&&(job.strip?onStrip(s):townDist(s)<job.radius);
  const walked=mode==='walk'&&park&&allowsFootArrival(job)&&!swim&&!riding&&!routeState.loose&&
   townDist(s)<job.radius&&Math.abs(pos[1]-s.y)<12;
  if(parked||walked)advanceRoute();
  return;
 }
 if(job.type==='ride'&&mode==='walk'&&riding){
  const p=trailPoint(job);
  if(localDistance(p)<7&&Math.abs(pos[1]-p[1])<8){
   if(++routeState.post===s.trail.length)advanceRoute();
   else saveRoute('');
  }
  return;
 }
 if(job.type==='escort'){
  if(mode==='walk'&&townDist(s)<900){
   // Follow the route the player actually walked around the wreck.
   const last=courierPath.at(-1);
   if(!last||localDistance(last)>.55)courierPath.push([pos[0],pos[1]-1.72-jumpHeight,pos[2]]);
   if(courierPath.length>6)courierPath.shift();
  }
  if(mode==='landed'&&townDist(s)<900)advanceRoute();
  return;
 }
 const goal=holdTime(job);
 if(!goal)return;
 const steady=mode==='flight'&&!air.stalled&&flightCondition(job,s);
 holdSeconds=steady?holdSeconds+dt:Math.max(0,holdSeconds-dt*1.7);
 if(holdSeconds>=goal)advanceRoute();
}

// A timed run is one checkpoint. Reloading or leaving flight restarts the clock.
const gorgeLine=[[145400,-210000],[145650,-209250],[145820,-208750],
 [145810,-208250],[145990,-207500],[146140,-206750],[146250,-206000]];
let gorgeLeg=0,gorgeTime=0;
function resetGorge(){gorgeLeg=gorgeTime=0}
function gorgeTarget(){
 const [x,z]=gorgeLine[gorgeLeg];
 return [x,height(x,z)+210,z];
}
function flyGorge(dt){
 if(mode!=='flight'){resetGorge();return}
 if(gorgeLeg&&(gorgeTime+=dt)>65){resetGorge();msg('Time expired · Return to the south entrance');return}
 const [x,z]=gorgeLine[gorgeLeg];
 if(Math.abs(pos[2]+208000)>2400||Math.abs(pos[0]-145800)>1500){
  if(gorgeLeg)resetGorge();
  return;
 }
 const clearance=pos[1]-height(pos[0],pos[2]);
 // Keep the run in the valley between the turns, including the long straights.
 if(gorgeLeg){
  const [ax,az]=gorgeLine[gorgeLeg-1];
  const center=lerp(ax,x,sat((pos[2]-az)/(z-az)));
  if(Math.abs(pos[0]-center)>450||clearance>420||clearance<25||pos[2]<az-400||pos[2]>z+350){
   resetGorge();msg('Outside the course · Return to the south entrance');return;
  }
 }
 if(Math.hypot(pos[0]-x,pos[2]-z)>245||clearance<35||clearance>380||air.stalled||Math.cos(yaw)<=0)return;
 if(++gorgeLeg<gorgeLine.length)return;
 const elapsed=gorgeTime;
 const best=expedition.stats.gorgeBest;
 if(!best||elapsed<best)expedition.stats.gorgeBest=elapsed;
 resetGorge();
 if(replayingGorge)trackCampaign(false);else advanceRoute();
 msg('South Gorge · '+elapsed.toFixed(1)+' s · Best '+expedition.stats.gorgeBest.toFixed(1)+' s');
}
function balloonPosition(){
 const s=stations.storm;
 return [s.x+550*Math.sin(routeClock*.05),s.y+850+45*Math.sin(routeClock*.13),s.z+420*Math.cos(routeClock*.04)];
}
let elkRetreat=0;
function specimen(s){
 const bird=s.species==='eagle',a=routeClock*(bird?.45:.12);
 return [s.x+Math.sin(a)*(bird?12:4),s.y+(bird?12:1),s.z-38+Math.cos(a)*(bird?10:4)-(bird?0:elkRetreat)];
}
// Only animals submitted for the captured frame are eligible. Test the
// line of sight on shutter press, outside the regular simulation loop.
let framedAnimal=null;
function frameAnimal(kind,x,y,z){
 const [px,py,pz]=photo.p;
 const dx=x-px,dy=y+(kind==='elk'?1:0)-py,dz=z-pz;
 const d=Math.hypot(dx,dy,dz);
 if(d<8||d>45)return;
 const flat=Math.cos(photo.pitch);
 const alignment=(dx*Math.sin(photo.yaw)*flat+dy*Math.sin(photo.pitch)+dz*Math.cos(photo.yaw)*flat)/d;
 if(alignment<=.994||alignment<=(framedAnimal?.alignment??0))return;
 for(let j=1;j<d-.5;j+=.65){
  const u=j/d,a=px+dx*u,b=py+dy*u,c=pz+dz*u;
  if(b<=height(a,c)||stationBlocked(a,c,b,.05))return;
 }
 framedAnimal={kind,alignment,range:Math.round(d),biome:region(x,z)};
}
function recordSpecimen(){
 if(!photo)return;
 const job=campaignOn()&&operation().type==='picture'?operation():null;
 const a=framedAnimal;
 if(a){
  expedition.album[a.kind]={range:a.range,biome:a.biome};
  saveExp();
 }
 if(!job){
  if(a)$('photoHelp').textContent=a.kind.toUpperCase()+' · Journal updated · '+bindText('photo')+' to exit';
  return;
 }
 const s=stations[job.site];
 if(mode==='walk'&&townDist(s)<150&&a?.kind===s.species){
  advanceRoute();$('photoHelp').textContent='Survey recorded · '+bindText('photo')+' to exit';
 }else $('photoHelp').textContent='Stand near the field · Centre the '+s.species+' from 8–45 m · '+bindText('capture')+' to retry';
}
function salvagePoint(s,offset){
 const x=s.x+offset,z=s.z+170;
 return [x,naturalHeight(x,z)+1.3,z];
}
