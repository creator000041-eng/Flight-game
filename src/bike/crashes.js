function overBars(v,face,grade,braking){
 const back=braking?.76:.64,above=.82,r2=back*back+above*above;
 const rise=Math.max(0,Math.sqrt(r2)-(above*Math.cos(grade)-back*Math.sin(grade)));
 const closing=v*face,forwardLoss=closing*face;
 const rotational=(above*forwardLoss)**2/(2*r2);
 return face>.46&&rotational>9.81*rise+4.2;
}
let tumble=null;
function bikeImpact(dx,dz,face,grade,braking){
 const v=bikeSpeed,kmh=Math.round(v*3.6);
 riding=false;bikeSpeed=0;walkVX=walkVZ=jumpVelocity=jumpHeight=0;
 jumpQueued=false;ride.impact=.55;
 audioImpact('bikeCrash',v*face);
 const groundY=footGround(pos[0],pos[2]);
 if(!ride.air&&!overBars(v,face,grade,braking)){
  landingBob=.48;pos[1]=groundY+1.72;
  msg('BIKE CRASH · '+kmh+' KM/H · '+keyLabel(bindings.bike.find(Boolean))+' TO REMOUNT ON CLEAR GROUND');
  return;
 }
 // Tangential momentum and upward rotation around the stopped front wheel.
 const angle=clamp(.56*grade+.66*face,.17,.90);
 const release=.78*v/(1+v/45),forward=release*Math.cos(angle);
 tumble={shore:ride.air?[ride.shoreX,ride.shoreZ]:null,x:pos[0],z:pos[2],yaw,grade,bank:ride.bank,kmh,
  vx:dx*forward,vz:dz*forward,vy:ride.air?clamp(ride.vertical*.6+release*.23,-14,7):release*Math.sin(angle)+clamp(ride.vY,0,1.4),
  feet:groundY+Math.max(.16,ride.lift),time:0,landed:0,
  eye:pos[1]-groundY-Math.max(.16,ride.lift),view:ride.look};
 landingBob=0;
 msg('OVER THE BARS · '+kmh+' KM/H');
}
// Resolve secondary contacts against trunks, boulders and buildings.
// Low rocks can pass under the rider. A solid wall catches the rider.
function riderContact(x,z,feet,floor){
 if(groundBlocked(x,z,true,feet))return true;
 for(const p of groundColliders){
  const X=x-p.x,Z=z-p.z;
  if(Math.abs(X)>p.r+.4||Math.abs(Z)>p.r+.4)continue;
  const rx=(p.rock||p.trunk||p.r)+.22,rz=(p.rz||p.trunk||p.r)+.22;
  const q=(X/rx)**2+(Z/rz)**2;
  if(q>=1||q>=((pos[0]-p.x)/rx)**2+((pos[2]-p.z)/rz)**2)continue;
  // Bent knees clear the lip during a forward rotation, then extend again.
  const tuck=tumble.landed?0:.39*smooth(-3,0,tumble.vy);
  if((p.rise||p.treeHeight)&&feet+tuck>floor+(p.rise||p.treeHeight)*(p.rock?Math.sqrt(1-q):1))continue;
  return true;
 }
 return false;
}
function riderStep(dt){
 const t=tumble;
 jumpQueued=false;
 const count=Math.max(1,Math.ceil(dt*120-1e-8),Math.ceil(dt*Math.hypot(t.vx,t.vz)/.12));
 const step=dt/count;
 for(let i=0;i<count;i++){
  t.time+=step;
  const speed=Math.hypot(t.vx,t.vz);
  const decay=t.landed?Math.max(0,1-13*step/Math.max(.001,speed)):Math.exp(-.29*step);
  t.vx*=decay;t.vz*=decay;
  if(!t.landed){t.feet+=t.vy*step-4.905*step*step;t.vy-=9.81*step;}
  let x=pos[0]+t.vx*step,z=pos[2]+t.vz*step;
  let floor=footGround(x,z);
  if(speed>.001&&(riderContact(x,z,t.feet,floor)||floor<=0||bikeDeepWater(x,z,floor)||
      (t.landed&&Math.abs(floor-t.feet)>.26))){
   // Rebound from tall obstacles instead of passing through them.
   const rebound=t.landed?0:-.14;
   if(!t.landed&&t.vy>0)t.vy*=.54;
   t.vx*=rebound;t.vz*=rebound;
   x=pos[0];z=pos[2];floor=footGround(x,z);
   if(!t.landed)ride.impact=Math.max(.26,ride.impact);
  }
  pos[0]=x;pos[2]=z;
  if(!t.landed&&t.feet<=floor){
   audioImpact('hit',Math.abs(t.vy));t.landed=step;t.vx*=.32;t.vz*=.32;t.vy=0;
   ride.impact=t.bail?.13:.46;
  }else if(t.landed)t.landed+=step;
  if(t.landed)t.feet=floor;
  const brace=smooth(0,.25,t.time),recover=smooth(.12,.68,t.landed);
  const low=lerp(t.eye,1.16,brace)-.45*Math.sin(Math.PI*smooth(0,.32,t.landed));
  pos[1]=t.feet+lerp(low,1.72,recover);
  if(t.landed>=.68){
   if(groundBlocked(pos[0],pos[2])||waterAt(pos[0],pos[2])){
    const spot=clearDismount(pos[0],pos[2]);
    if(spot)pos=spot;
    else if(t.shore){pos=[t.shore[0],footGround(...t.shore)+1.72,t.shore[1]];}
    else pos[1]=floor+1.72;
   }else pos[1]=floor+1.72;
   tumble=null;
   if(t.bail){msg('ON FOOT · '+keyLabel(bindings.bike.find(Boolean))+' SUMMON BIKE');return;}
   msg('BIKE CRASH · '+t.kmh+' KM/H · '+keyLabel(bindings.bike.find(Boolean))+' TO REMOUNT ON CLEAR GROUND');
   return;
  }
 }
}
function riderPitch(){
 const t=tumble;
 if(t.bail)return clamp(pitch+t.view*(1-smooth(0,.55,t.time)),-1.4,1.4);
 const offset=lerp(t.view,-.44,smooth(0,.38,t.time))+.18*Math.sin(Math.PI*smooth(0,.23,t.time));
 return clamp(pitch+offset*(1-smooth(.08,.68,t.landed)),-1.4,1.4);
}
const ride={clock:0,base:0,shoreX:0,shoreZ:0,spinSpeed:0,nx:0,nz:0,scrape:0,pitchInput:0,manual:0,airTime:0,air:0,alt:0,vertical:0,horizontal:0,tilt:0,pop:0,lock:0,prev:0,tracked:0,hitFace:0,height:0,look:0,eye:0,eyeV:0,cooldown:0,compression:0,bobAngle:0,turn:0,front:0,rear:0,lift:0,vY:0,impact:0,contact:0,steer:0,bank:0,grade:0,mouse:0,crank:0,slip:0};
const bikeTownSurface=[.16,9],bikeSurfaces=names.map(name=>{
 if(/ICE |GLACIAL|FROZEN/.test(name))return [.12,3.4];
 if(/DUNE|SAND |WETLAND|MARSH/.test(name))return [.89,5];
 if(/FOREST|TAIGA|WOOD|JUNGLE|MEADOW|PLAINS/.test(name))return [.48,7];
 return [.32,8];
});
