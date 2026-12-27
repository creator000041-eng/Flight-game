function flightSurface(x,z){
 const mix=biomeMix(x,z),raw=naturalHeight(x,z,mix),pool=hydrology(x,z,raw,mix[0]);
 return Math.max(0,pool&&pool.depth>0?pool.level:terraceHeight(x,z,pool?pool.h:raw));
}
// Landing planning and ordinary flight share the same solid-object clearances.
function airSolidObstacle(x,y,z){return townObstacle(x,z,y,5)||stationBlocked(x,z,y,4)||landmarkFlightObstacle(x,y,z);}
function airAdvance(dt){
 const bank=Number(!!held('turnRight'))-Number(!!held('turnLeft'));
 const elevator=(Number(!!held('pitchUp'))-Number(!!held('pitchDown')))*(invertPitch?-1:1);
 const braking=!!held('brake'),power=!braking&&!!held('boost');
 const steering=progress.steer/SHIP_LEVEL_MAX,engine=progress.engine/SHIP_LEVEL_MAX;
 const brakeUpgrade=1+(routeState.index>=6?.08:0)+.10*Number(progress.badges.survey==='Advanced airbrake')+.10*Number(progress.badges.recovery==='Advanced airbrake');
 const ox=pos[0],oy=pos[1],oz=pos[2];
 air.carry+=dt;
 while(air.carry+1e-10>=AIR_STEP){
  air.carry-=AIR_STEP;
  updateWind(AIR_STEP);
  airForces(AIR_STEP,bank,elevator,power,braking,steering,engine,brakeUpgrade);
  const v=speed*Math.cos(pitch);
  pos[0]+=AIR_STEP*(Math.sin(yaw)*v+windX);
  pos[1]+=AIR_STEP*(Math.sin(pitch)*speed+windY);
  pos[2]+=AIR_STEP*(Math.cos(yaw)*v+windZ);
 }
 const dx=pos[0]-ox,dy=pos[1]-oy,dz=pos[2]-oz,travel=Math.hypot(dx,dy,dz);
 if(!travel)return;
 // Sweep the short arc's chord. Keep expensive terrain sampling at spatial
 // intervals rather than repeating it at the physics step frequency.
 const samples=Math.min(oy,pos[1])>18000?0:Math.min(4096,Math.max(1,Math.ceil(travel/5)));
 const radius=3.2+4.8*Math.abs(Math.sin(roll));
 for(let j=1;j<=samples;j++){
  const u=j/samples,x=ox+dx*u,y=oy+dy*u,z=oz+dz*u;
  const mix=biomeMix(x,z),raw=naturalHeight(x,z,mix);
  if(y>=Math.max(0,raw)+75)continue;
  const pool=hydrology(x,z,raw,mix[0]),floor=pool&&pool.depth>0?pool.level:terraceHeight(x,z,pool?pool.h:raw);
  if(y<Math.max(0,floor)+radius||airSolidObstacle(x,y,z)){
   pos=[x,y,z];distance+=travel*u;audioImpact('crash',Math.hypot(...airVelocity()));crashed=true;active=false;syncSession();cgPlay(false);keys={};
   document.querySelector('#crashStats').textContent='Impact speed '+Math.round(3.6*Math.hypot(...airVelocity())).toLocaleString()+' km/h · Distance '+(distance/1000).toFixed(2)+' km';
   document.querySelector('#crash').style.display='grid';return;
  }
 }
 distance+=travel;

 air.probe-=dt;air.terrain=Math.max(0,air.terrain-dt);
 if(air.probe<=0){
  air.probe=.125;
  const v=airVelocity(),look=Math.min(2.4,2800/Math.max(.1,speed));
  for(let j=1;j<=6;j++){
   const t=j*look/6;
   if(pos[1]+v[1]*t>18000)continue;
   if(pos[1]+v[1]*t-.5*G0*air.separation*t*t<flightSurface(pos[0]+v[0]*t,pos[2]+v[2]*t)+radius+5){air.terrain=.36;break}
  }
 }
}
