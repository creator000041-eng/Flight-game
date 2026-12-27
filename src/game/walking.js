function randomSpawn(){let x=(Math.random()-.5)*2400000,z=(Math.random()-.5)*2400000,heading=Math.random()*Math.PI*2,top=Math.max(0,height(x,z));for(let i=1;i<=8;i++){let t=i*70;top=Math.max(top,height(x+Math.sin(heading)*t,z+Math.cos(heading)*t))}return {p:[x,top+260+Math.random()*220,z],heading};}
function valleySpawn(){return {p:[6080,519,8000],heading:Math.PI/2};}
let initialSpawn=valleySpawn();let pos=initialSpawn.p,yaw=initialSpawn.heading,pitch=0,roll=0,speed=85,target=85,distance=0,active=false,keys={},mouse=[0,0],ac,gain,last=0,flash=0,crashed=false,yawRate=0,pitchRate=0;let walkVX=0,walkVZ=0,walkPhase=0,walkBob=0,walkSway=0,jumpHeight=0,jumpVelocity=0,jumpQueued=false,landingBob=0;let launch=null,mode="flight",park=null,landing=null,groundMessage="",messageUntil=0;function msg(t){groundMessage=t;messageUntil=performance.now()+4000}function ground(x,z){return Math.max(0,height(x,z))}function meshHeight(m,x,z){let n=m.segments+1,step=m.size/m.segments,fx=clamp((x-m.x0)/step,0,m.segments),fz=clamp((z-m.z0)/step,0,m.segments),i=Math.min(m.segments-1,Math.floor(fx)),j=Math.min(m.segments-1,Math.floor(fz));fx-=i;fz-=j;let a=m.heights[j*n+i],b=m.heights[j*n+i+1],c=m.heights[(j+1)*n+i],d=m.heights[(j+1)*n+i+1];return fx+fz<=1?a+(b-a)*fx+(c-a)*fz:d+(c-d)*(1-fx)+(b-d)*(1-fz)}let footTile=null,footMap=null;
const walkingSizes=[60,120,240,480,960,1920,3840,7680,15360];
function walkGround(x,z){
 const site=outpostAt(x,z);
 if(site){
  const graded=fieldSurface(site,x,z);
  if(graded!==null)return graded;
  if(site.sea&&Math.abs(x-site.x)<24&&z-site.z>=58&&z-site.z<105)return ground(x,z);
 }
 if(footMap===groundLeaves&&footTile&&x>=footTile.x0&&x<footTile.x0+60&&z>=footTile.z0&&z<footTile.z0+60)return meshHeight(footTile,x,z);
 for(let size of walkingSizes){let m=groundLeaves.get(Math.floor(x/size)+','+Math.floor(z/size)+','+size);if(m){if(size===60){footMap=groundLeaves;footTile=m;}return meshHeight(m,x,z)}}return ground(x,z)}
// The HUD and landing controller use the same wind-aware stopping point.
function brakingPath(){
 const [vx,vy,vz]=airVelocity(),profile=landingProfile(vx,vy,vz);
 const travel=profile.time*brakeIntegral(1);
 return {vx,vy,vz,profile,stopX:pos[0]+vx*travel,stopZ:pos[2]+vz*travel,stopY:pos[1]+vy*travel};
}
function touchdownDistance(site){
 const {stopX,stopZ}=brakingPath();
 return Math.hypot(stopX-site.x,stopZ-site.z);
}
// Check the planned brake, lift, hover alignment and vertical descent with
// ordinary flight's solid clearances. The existing terrain lift and landing
// trajectory are untouched. The brake's maximum path derivative bounds
// the spatial sampling interval (quintic ease has maximum slope 1.875).
function landingCorridorBlocked(l){
 const {start,vx,vy,vz,brakeTime,brakeLift,stopX,stopY,stopZ,clearance,x,z,y}=l;
 if(airSolidObstacle(...start))return true;
 const n=Math.max(1,Math.ceil((Math.hypot(vx,vy,vz)*brakeTime+1.875*brakeLift)/5));
 for(let j=1;j<=n;j++){
  const q=j/n,travel=brakeTime*brakeIntegral(q),px=start[0]+vx*travel,pz=start[2]+vz*travel;
  const py=Math.max(start[1]+vy*travel+brakeLift*easeLanding(0,1,q),flightSurface(px,pz)+7);
  if(airSolidObstacle(px,py,pz))return true;
 }
 // At a fixed horizontal coordinate vertical sampling also protects
 // against non-monotone obstacles such as arches.
 const columnBlocked=(px,pz,from,to)=>{
  const count=Math.max(1,Math.ceil(Math.abs(to-from)/5));
  for(let j=0;j<=count;j++)if(airSolidObstacle(px,lerp(from,to,j/count),pz))return true;
  return false;
 };
 if(columnBlocked(stopX,stopZ,Math.max(stopY,flightSurface(stopX,stopZ)+7),clearance))return true;
 const m=Math.max(1,Math.ceil(Math.hypot(x-stopX,z-stopZ)/5));
 for(let j=1;j<=m;j++){
  const px=lerp(stopX,x,j/m),pz=lerp(stopZ,z,j/m);
  if(airSolidObstacle(px,Math.max(clearance,flightSurface(px,pz)+7),pz))return true;
 }
 return columnBlocked(x,z,clearance,y);
}
function landRequest(){if(mode==="landed"){let lift=95;for(let j=0;j<=22;j++){let d=j*5;lift=Math.max(lift,ground(pos[0]+Math.sin(yaw)*d,pos[2]+Math.cos(yaw)*d)-pos[1]+45)}launch={t:0,p:pos.slice(),lift};mode="takeoff";park=null;msg("TAKEOFF · LIFTING OFF");return}if(mode!=="flight")return;const reason=approachIssue();if(reason){msg(reason);messageUntil=performance.now()+1500;return;}messageUntil=0;let x=pos[0],z=pos[2],y=ground(x,z);if(pos[1]-y>2500){msg("DESCEND BELOW 2500 M ABOVE GROUND TO LAND");return}let {vx,vy,vz,profile,stopX,stopZ,stopY}=brakingPath();
const brakeTime=profile.time;
let best=null;
// Prefer the exact stop. Only search within one ship length if unsafe.
for(const radius of [0,4,8,12]){
 if(best)break;
 for(let i=0;i<(radius?12:1);i++){let a=i*Math.PI/6,px=stopX+radius*Math.cos(a),pz=stopZ+radius*Math.sin(a),h=ground(px,pz);if(h<5||stationBlocked(px,pz,h,12)||townObstacle(px,pz,h,12)||lmList.some(s=>Math.hypot(px-s.x,pz-s.z)<48)||!dryFootprint(px,pz,9))continue;let lo=h,hi=h;for(let dx of [-7,0,7])for(let dz of [-7,0,7]){let q=ground(px+dx,pz+dz);lo=Math.min(lo,q);hi=Math.max(hi,q)}if(hi-lo>25)continue;let exit=null;for(let j=0;j<12;j++){let angle=j*Math.PI/6,ex=px+Math.cos(angle)*12,ez=pz+Math.sin(angle)*12,eh=ground(ex,ez);if(eh<3||stationBlocked(ex,ez,eh)||townObstacle(ex,ez,eh)||landmarkBlocked(ex,ez)||waterAt(ex,ez)>.35)continue;let slope=Math.max(Math.abs(ground(ex+1,ez)-eh),Math.abs(ground(ex,ez+1)-eh));if(slope>1.5)continue;let rank=slope+Math.abs(eh-h)*.025;if(!exit||rank<exit.rank)exit={x:ex,z:ez,rank};}if(!exit)continue;let score=radius*2+(hi-lo)*2+Math.max(0,pos[1]-h-2500)*.6;if(!best||score<best.score)best={x:px,z:pz,y:hi+3,score,exit};}}if(!best){msg("NO CLEAR TOUCHDOWN · TRY FLAT, OPEN GROUND");return}if(pos[1]-best.y>2800){msg("LOWER YOUR ALTITUDE OR SPEED BEFORE LANDING");return;}
let clearance=Math.max(stopY,best.y+35),brakeLift=0;
// Check the complete stopping and return corridor at a bounded spatial interval.
let samples=Math.min(240,Math.max(16,Math.ceil(Math.hypot(stopX-x,stopZ-z)/8)));
for(let j=1;j<=samples;j++){let u=j/samples,travel=brakeTime*brakeIntegral(u),px=x+vx*travel,pz=z+vz*travel,base=pos[1]+vy*travel,required=flightSurface(px,pz)+lerp(7,35,easeLanding(0,1,u));brakeLift=Math.max(brakeLift,(required-base)/Math.max(.001,easeLanding(0,1,u)));}
// If the initial dive cannot be safely arrested, ask the player to pull up rather than teleport.
if(brakeLift>Math.max(450,Math.min(900,speed*.35))){msg("PULL UP OR SLOW DOWN BEFORE LANDING");return}
stopY+=Math.max(0,brakeLift);clearance=Math.max(clearance,stopY);
let returnDistance=Math.hypot(stopX-best.x,stopZ-best.z);samples=Math.min(180,Math.max(12,Math.ceil(returnDistance/9)));
for(let j=0;j<=samples;j++){let u=j/samples;clearance=Math.max(clearance,flightSurface(lerp(stopX,best.x,u),lerp(stopZ,best.z,u))+35);}
// Raise at the end of braking if needed, then translate at a safe hover altitude.
let liftTime=clamp(Math.sqrt(Math.max(0,clearance-stopY))*.16,.12,5),alignTime=.12+returnDistance/10,alignEnd=brakeTime+liftTime+alignTime;
const plan={...best,t:0,start:pos.slice(),initialSpeed:speed,clearance,heading:yaw,initialPitch:pitch,initialRoll:roll,brakeTime,profile,vx,vy,vz,brakeLift:Math.max(0,brakeLift),stopX,stopY,stopZ,liftTime,alignTime,alignEnd,descent:0,finalY:null};
if(landingCorridorBlocked(plan)){msg("PULL UP · OBSTACLE IN LANDING PATH");return}
landing=plan;groundReveal=0;mode="landing";yawRate=pitchRate=0;msg(profile.energy<.35?"LANDING · GENTLE APPROACH":profile.energy<.70?"LANDING · CONTROLLED BRAKING":"LANDING · HIGH SPEED BRAKING");}function tryPointerLock(){try{const r=c.requestPointerLock?.();if(r&&typeof r.catch==='function')r.catch(()=>{msg('MOUSE LOCK UNAVAILABLE · USE LOOK KEYS');});}catch(_){msg('MOUSE LOCK UNAVAILABLE · USE LOOK KEYS');}}
function board(){if(tumble)return;if(riding){msg("DISMOUNT THE BICYCLE FIRST");return;}if(swim){msg("RETURN TO SHORE BEFORE BOARDING");return;}if(mode==="landed"){if(!groundReady()){msg("PREPARING HIGH DETAIL TERRAIN · E to exit when ready");return;}park={p:pos.slice(),yaw};mode="walk";groundZoom=0;walkVX=walkVZ=walkPhase=walkBob=walkSway=jumpHeight=jumpVelocity=landingBob=0;jumpQueued=false;// The tree and rock tiles may have arrived since the landing was planned.
 let exit=null;
 for(const radius of [12,15,19,23]) {
  for(let j=-1;j<16;j++){
   const a=yaw+j*Math.PI/8,planned=j===-1&&radius===12&&landing?.exit;
   if(j<0&&!planned)continue;
   const x=planned?planned.x:park.p[0]+Math.cos(a)*radius,z=planned?planned.z:park.p[2]-Math.sin(a)*radius;
   const h=footGround(x,z);
   if(h<=2||groundBlocked(x,z,false,-Infinity,false)||waterAt(x,z))continue;
   if(Math.max(Math.abs(footGround(x+1,z)-h),Math.abs(footGround(x,z+1)-h))>1.5)continue;
   exit=[x,h+1.72,z];break;
  }
  if(exit)break;
 }
 if(!exit){mode='landed';park=null;msg('EXIT BLOCKED · TRY ANOTHER LANDING SITE');return;}
 pos=exit;expDistancePos=null;pitch=0;if(guideOn&&lumenRange(pos[0],pos[2])<220&&!progress.claimed.lumen)yaw=Math.atan2(7988-pos[0],8000-pos[2]);speed=0;tryPointerLock();}else if(mode==="walk"){if(Math.hypot(pos[0]-park.p[0],pos[2]-park.p[2])>30){msg("RETURN TO SHIP TO BOARD");return}pos=park.p.slice();expDistancePos=null;yaw=park.yaw;pitch=roll=0;mode="landed";document.exitPointerLock?.();}}document.addEventListener("mousemove",e=>{if(mode==="walk"&&active&&!photo&&document.pointerLockElement===c){if(riding){
 bikeMouseSteer(e.movementX);
 if(ride.air||ride.pop){bikeMousePitch(e.movementY);return;}
}else yaw+=e.movementX*.0025*Math.min(1,.90/viewFocal);pitch=clamp(pitch-e.movementY*.0025*Math.min(1,.90/viewFocal),-1.35,1.35)}});c.addEventListener("click",()=>{if(mode==="walk"&&active&&!photo&&document.pointerLockElement!==c)tryPointerLock()});c.addEventListener("wheel",e=>{if(mode!=="walk"||!active||photo)return;e.preventDefault();groundZoom=clamp(groundZoom-e.deltaY*(e.deltaMode===1?.045:e.deltaMode===2?.3:.0015),0,1)},{passive:false});// Original, offline ambient score: slowly voiced chords and sparse soft mallet notes.
let windX=0,windZ=0,windY=0,windClock=0;
