const fieldPoints={tower:[-30,34],dock:[28,36],rack:[10,39],power:[-54,32],pilot:[36,34],wreck:[-34,29]};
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
 if(job.type==='touch')return fieldPoint(s,job.point);
 if(job.type==='ride')return trailPoint(job);
 return [s.x,s.y+(job.type==='land'?4:job.type==='drop'?240:400),s.z];
}
function localDistance(p){return Math.hypot(pos[0]-p[0],pos[2]-p[2])}
function jobPosition(job){
 const s=stations[job.site];
 if(routeState.loose&&mode==='walk'&&park)return park.p.slice();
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
 const delta=Math.atan2(dx,dz)-yaw;
 return Math.round(Math.atan2(Math.sin(delta),Math.cos(delta))*180/Math.PI);
}
function campaignAction(){
 if(!campaignOn()||photo||tumble)return false;
 const job=operation(),s=stations[job.site];
 if(routeState.loose&&mode==='walk'&&!riding&&park&&localDistance(park.p)<24){
  routeState.loose=false;roughTime=0;saveRoute('Lens secured');return true;
 }
 if(job.type==='drop'&&mode==='flight'){
  if(!mayDrop(s)){msg('Level out · 95–450 m above the strip · Below 774 km/h');return true}
  fallingCrate={start:pos.slice(),s,t:0};advanceRoute();return true;
 }
 if(job.type!=='touch'||!nearFieldPoint(job))return false;
 if(job.point==='pilot'){
  courierPath.length=0;
  courierPath.push([s.x+34,s.y,s.z+36]);
 }
 if(job.point==='tower'&&Math.abs(radioError())>12){msg('Turn toward the signal to lock the radio');return true}
 if(routeState.loose){msg('Secure the lens beside your ship first');return true}
 advanceRoute();return true;
}
function flightCondition(job,s){
 switch(job.type){
  case 'power':return speed*3.6>=430;
  case 'trim':return Math.abs(roll)<.24&&Math.abs(pitch)<.105&&speed>65;
  case 'scan':return townDist(s)<job.radius&&pos[1]-s.y>70&&pos[1]-s.y<job.ceiling&&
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
 if(fallingCrate&&(fallingCrate.t+=dt)>9)fallingCrate=null;
 if(!campaignOn()||tumble)return;
 const job=operation(),s=stations[job.site];
 if(job.load==='Glass lens'&&mode==='flight'&&!routeState.loose){
  roughTime=Math.abs(roll)>1.05||Math.abs(air.load)>3.8?roughTime+dt:Math.max(0,roughTime-dt);
  if(roughTime>1.2){routeState.loose=true;saveRoute('Straps loose · Secure by your ship after landing')}
 }
 if(job.type==='land'){
  if(mode==='landed'&&(job.strip?onStrip(s):townDist(s)<job.radius))advanceRoute();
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
