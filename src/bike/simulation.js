function bikeStep(dt){
 // Accumulate fractional ticks instead of changing the physics on 90/144 Hz displays.
 ride.clock+=dt*120;
 const count=Math.floor(ride.clock+1e-8),step=1/120;
 if(!count)return;
 ride.clock-=count;
 dt=count*step;
 bikeCandidates(dt);
 landingBob*=Math.exp(-dt*12);
 const pedal=held('forward'),brake=held('back'),cap=16;
 if(!ride.air&&!ride.pop)ride.pitchInput=0;
 const turn=Number(held('right')||held('lookRight'))-Number(held('left')||held('lookLeft'));
 pitch=clamp(pitch+((held('lookUp')?1:0)-(held('lookDown')?1:0))*dt*1.4,-1.4,1.4);
 const [loss,grip]=bikeSurface(pos[0],pos[2]);
 let h=footGround(pos[0],pos[2]);
 for(let k=0;k<count;k++){
  const v=bikeSpeed;
  ride.lock=Math.max(0,ride.lock-step);
  if(!ride.air)bikeSteer(step,turn,brake,grip);
  else{
   const airInput=clamp(turn+ride.mouse,-1,1);
   ride.mouse*=Math.exp(-step*7);
   ride.turn+=(airInput-ride.turn)*(-Math.expm1(-step*11));
   const rate=.35*(1.88-.84*ride.horizontal/(ride.horizontal+18));
   yaw+=rate*ride.turn*step;
   ride.bank+=(ride.turn*.34-ride.bank)*(-Math.expm1(-step*7));
   ride.steer+=(ride.turn*.15-ride.steer)*(-Math.expm1(-step*10));
  }
  ride.scrape=Math.max(0,ride.scrape-step);
  const dx=Math.sin(yaw-ride.slip),dz=Math.cos(yaw-ride.slip);
  const sample=d=>footGround(pos[0]+dx*d,pos[2]+dz*d);
  const span=.65+Math.min(1.85,.023*v);
  const frontSample=ride.air&&!ride.pop?0:sample(span);
  const slope=ride.air&&!ride.pop?0:(frontSample-sample(-span))/(2*span);
  const normal=1/Math.hypot(1,slope);
  if(!ride.air){
   const rearSlope=v>=45?slope:(h-sample(-.55))/.55;
   ride.grade+=(Math.atan(slope)-ride.grade)*(-Math.expm1(-step*16));
   
   ride.tilt+=(-ride.tilt)*(-Math.expm1(-step*12));
   const launchSlope=ride.tracked?ride.prev:rearSlope;
   const run=v/Math.hypot(1,launchSlope);
   const look=run*step/Math.max(1,Math.ceil(run*step/.15));
   // Require a sustained break in grade rather than a single noisy triangle.
   const lip=v>3&&ride.tracked&&ride.lock<=0&&h>.5?sample(look):0;
   const crest=lip>0&&
     h+launchSlope*look-lip>.002+5*(look/Math.max(.1,run))**2&&
     h+launchSlope*span-frontSample>.12+.5*9.81*(span/Math.max(1,run))**2;
   if(ride.pop||(ride.lock<=0&&crest)){
    ride.airTime=0;ride.manual=0;
    ride.air=1;ride.alt=h+ride.lift;ride.spinSpeed=v;
    ride.shoreX=pos[0];ride.shoreZ=pos[2];ride.bobAngle=0;
    const tangent=ride.pop?slope:launchSlope;
    ride.horizontal=v/Math.hypot(1,tangent);
    ride.vertical=ride.horizontal*tangent;
    if(ride.pop)bikeKick(Math.atan(tangent));
    ride.vY=ride.contact=0;
   }
   ride.prev=lerp(rearSlope,slope,.85*smooth(12,45,v));ride.tracked=1;
  }
  if(ride.air){
   if(ride.pop>0&&!ride.manual&&(ride.airTime<.16||ride.lift<.55)){
    bikeKick(Math.atan(slope));
   }
   ride.airTime+=step;
   ride.pop=Math.max(0,ride.pop-step);
   const change=ride.pitchInput*(-Math.expm1(-step*22));
   ride.pitchInput-=change;
   ride.tilt=clamp(ride.tilt+change,-.78,.85);
   ride.tilt*=Math.exp(-step*.87);
   ride.grade+=(Math.atan2(ride.vertical,Math.max(4,ride.horizontal))-ride.grade)*(-Math.expm1(-step*4));
   h=bikeJumpStep(step,dx,dz,h,brake);
   if(!riding)return;
   continue;
  }
  bikeSpeed=rollingSpeed(v,step,slope,pedal,brake,cap,loss,grip,ride.turn*ride.turn);
  const distanceStep=(v+bikeSpeed)*.5*step*normal;
  // Short swept samples protect narrow posts and walls even above 300 km/h.
  const n=Math.max(1,Math.ceil(distanceStep/.18)),ds=distanceStep/n;
  for(let i=0;i<n;i++){
   const x=pos[0]+dx*ds,z=pos[2]+dz*ds;
   const reach=.65*normal,fx=x+dx*reach,fz=z+dz*reach;
   const wheelHit=!bikeContact(x,z,dx,dz,bikeSpeed*normal,reach);
   const frontBlocked=!wheelHit&&ds>0&&groundBlocked(fx,fz,true);
   if(wheelHit||frontBlocked||(ds>0&&groundBlocked(x,z,true))){
    if(bikeSpeed>=2.2){
     if(!wheelHit){
      if(frontBlocked)wallNormal(fx,fz);else wallNormal(x,z);
     }
     if(graze(dx,dz))break;
     const face=ride.hitFace;
     bikeImpact(dx,dz,face,Math.atan(slope),brake);return;
    }
    bikeSpeed=0;ride.slip=0;bikeSuspension(step/n,0,0,0);break;
   }
   const y=ds>0?footGround(x,z):h;
   if(ds>0&&(y<=0||bikeDeepWater(x,z,y))){
    bikeSpeed=0;ride.slip=0;msg('WATER EDGE · TURN BACK OR DISMOUNT');break;
   }
   bikeSuspension(step/n,y-h,slope,ds);
   const travel=Math.hypot(ds,y-h);
   bikeSpin=(bikeSpin+travel/.34)%(2*Math.PI);
   if(pedal&&!brake&&bikeSpeed<=cap)ride.crank=(ride.crank+travel/1.32)%(2*Math.PI);
   pos[0]=x;pos[2]=z;h=y;
  }
 }
 // Look down the trail, not into the front wheel. Stay level over small rocks.
 const range=clamp(4+bikeSpeed*.12,4,15);
 const ahead=ride.air?h:footGround(pos[0]+Math.sin(yaw)*range,pos[2]+Math.cos(yaw)*range);
 ride.base=h;
 const angle=ride.air?ride.grade:.52*ride.grade+.48*Math.atan2(ahead-h,range);
 const steep=smooth(.10,1.15,-angle);
 ride.look+=(clamp(angle*(angle<0?.76:.53),-1.08,.64)-ride.look)*(-Math.expm1(-dt*7));
 ride.height+=(steep*2.25-ride.height)*(-Math.expm1(-dt*9));
 pos[1]=h+1.86+ride.height+ride.eye+.27*Math.sin(ride.tilt);
 walkVX=walkVZ=walkBob=walkSway=jumpHeight=jumpVelocity=0;jumpQueued=false;
}
