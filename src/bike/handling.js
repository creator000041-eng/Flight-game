function bikeSurface(x,z){return townAt(x,z)?bikeTownSurface:bikeSurfaces[region(x,z)];}
function rollingSpeed(v,dt,slope,pedal,brake,cap,resistance=.32,grip=8,corner=0){
 const normal=1/Math.hypot(1,slope),gravity=-9.81*slope*normal;
 // Rolling resistance depends on surface and wheel load. Wind drag fades
 // towards a finite value. On descents it only consumes part of the surplus.
 const roll=resistance*normal;
 const wind=1.65*v/(v+14);
 const coast=smooth(0,Math.max(.01,roll),gravity);
 const drag=lerp(wind,Math.min(wind,.38*Math.max(0,gravity-roll)),coast);
 const scrub=corner*(.16+.012*v);
 const stopping=brake?9+grip*.55+.08*v:0;
 let next=Math.max(0,v+(gravity-roll-drag-scrub-stopping)*dt);
 if(pedal&&!brake&&next<cap){
  const force=Math.min(grip,cap===16?4.1:3.3,42/Math.max(1,v));
  next=Math.min(cap,next+force*dt);
 }
 return next;
}
function bikeSteer(dt,turn,brake,grip){
 const v=bikeSpeed,fast=v/(v+18),traction=clamp(grip/8,.4,1);
 const input=clamp(turn+ride.mouse,-1,1);
 ride.mouse*=Math.exp(-dt*7);
 // Use an assisted heading rate at speed. Decouple it from the fork angle.
 const response=10+6*traction;
 ride.turn+=(input-ride.turn)*(-Math.expm1(-response*dt));
 const rate=ride.turn*(1.88-.84*fast)*(.69+.31*traction)*(brake?.88:1);
 const skid=ride.turn*fast*(.045+.19*(1-traction)+(brake?.055:0));
 ride.slip+=(skid-ride.slip)*(-Math.expm1(-dt*10));
 ride.steer=clamp(Math.atan2(1.3*rate,Math.max(2.7,v))+.055*ride.turn,-.63,.63);
 ride.bank+=(ride.turn*clamp(v/9,0,1)*(.43+.14*fast)-ride.bank)*(-Math.expm1(-dt*8));
 yaw+=rate*dt;
}
function bikeSuspension(dt,groundDelta,slope,ds){
 // Remove the normal descent along the slope before integrating the
 // vertical motion. A straight mountainside must never act like a jump.
 const drop=clamp(ds*slope-groundDelta,-.75,.75);
 const mean=(ride.front+ride.rear)*.5;
 const support=mean+.44*Math.abs(ride.front-ride.rear);
 const deflection=ride.front-ride.rear;
 const speed=bikeSpeed;
 if(support>ride.contact&&ride.lift<=support+.001){
  const compression=support-ride.contact;
  ride.vY=Math.max(ride.vY,Math.min(2.6,compression/dt*.58,speed*.24));
  // Charge a small energy loss for compression, once per unit of travel.
  bikeSpeed=Math.sqrt(Math.max(0,speed*speed-1.8*compression*Math.min(1,speed*speed)));
 }
 ride.contact=support;
 if(Math.abs(drop)>.007)ride.lift=clamp(ride.lift+drop,0,2.4);
 ride.vY-=15*dt;
 ride.lift+=ride.vY*dt;
 if(ride.lift<=support){
  if(ride.vY<-2.1&&ride.cooldown<=0){
   ride.compression=Math.min(.115,-ride.vY*.016);
   ride.cooldown=.22;
   audioImpact('spring',-ride.vY);
  }
  ride.lift=support;
  ride.vY=0;
 }
 ride.cooldown-=dt;
 ride.compression*=Math.exp(-dt*12);
 const target=clamp(Math.atan2(deflection,1.3)+ride.vY*.016,-.30,.30);
 ride.bobAngle+=(target-ride.bobAngle)*(-Math.expm1(-dt*22));
 // Critically damped eye movement is separate from wheel travel.
 const offset=ride.lift*.72-ride.compression;
 const omega=19,err=ride.eye-offset,j=ride.eyeV+omega*err,decay=Math.exp(-omega*dt);
 ride.eye=offset+(err+j*dt)*decay;
 ride.eyeV=(ride.eyeV-j*omega*dt)*decay;
}
function bikeViewPitch(){
 return clamp(pitch+ride.look+.18*ride.tilt,-1.43,1.38);
}
// On nearly vertical faces a vertical lift alone leaves the eye inside the
// bike. Maintain clearance in the direction of the surface normal too.
function bikeViewOrigin(){
 const slope=clamp(-ride.grade,0,Math.PI/2);
 const clearance=(1.86+ride.height)*Math.cos(slope);
 const forward=Math.max(0,1.90-clearance)*smooth(.65,1.16,slope);
 return [pos[0]+Math.sin(yaw)*forward,pos[1],pos[2]+Math.cos(yaw)*forward];
}
function bikeMouseSteer(dx){ride.mouse=clamp(ride.mouse+dx*.012,-1,1);}
function bikeMousePitch(dy){
 // Push forward to dip the front wheel, pull back to raise it.
 ride.pitchInput=clamp(ride.pitchInput+dy*.006,-1.4,1.4);
}
