function updateBeams(camera,f,up){
 const parked=mode==='walk'&&park;
 const angle=((expDay?expedition.clock:.5)-.25)*Math.PI*2;
 gl.uniform3fv(u.sunDir,norm([Math.cos(angle),Math.max(.16,Math.sin(angle)),.084]));
 const p0=parked?park.p:pos;
 gl.uniform4f(u.shipShade,p0[0]-camera[0],p0[2]-camera[2],p0[1]-camera[1],onGround()||mode==='landing'?.39:0);
 const shadowBike=riding?null:onGround()&&!swim?bicycleSite(townAt(pos[0],pos[2],100)):null;
 if(shadowBike||riding&&ride.lift<1){
  const a=riding?yaw:.7;
  gl.uniform4f(u.bikeShade,(shadowBike?shadowBike.x:pos[0])-camera[0],(shadowBike?shadowBike.z:pos[2])-camera[2],Math.sin(a),Math.cos(a));
 }else gl.uniform4f(u.bikeShade,9000,9000,1,0);
 if(progress.floodlights&&!progress.shipDark){
  const p=parked?park.p:pos;
  const dir=parked?[Math.sin(park.yaw),0,Math.cos(park.yaw)]:f;
  const vertical=parked?[0,1,0]:up;
  const dip=mode==='flight'?.19:mode==='landing'?.52:.12;
  const source=p.map((v,i)=>v-camera[i]+dir[i]*5-vertical[i]*.45);
  gl.uniform4f(u.shipLamp,...source,1800);
  gl.uniform3fv(u.shipBeam,norm(dir.map((v,i)=>v-vertical[i]*dip)));
 }else gl.uniform4f(u.shipLamp,0,0,0,0);
 if(riding&&!progress.bikeDark){
  const a=yaw+ride.steer*.72,b=ride.grade+ride.tilt-.103;
  const dx=Math.sin(a),dz=Math.cos(a),s=Math.sin(ride.grade+ride.tilt),c=Math.cos(ride.grade+ride.tilt);
  const offset=.55*c-1.08*s;
  gl.uniform4f(u.cycleLamp,pos[0]-camera[0]+dx*offset,ride.base+ride.lift+1.09*c+.55*s-camera[1],pos[2]-camera[2]+dz*offset,(progress.badges.nightRide?170:85)+Math.min(90,bikeSpeed*1.6));
  gl.uniform3fv(u.cycleBeam,[dx*Math.cos(b),Math.sin(b),dz*Math.cos(b)]);
 }else gl.uniform4f(u.cycleLamp,0,0,0,0);
}
let noticeKey='',noticeExpires=0,noticeWasBike=false;
