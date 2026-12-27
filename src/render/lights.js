// Keep the same bounded shadow direction used by the fragment shader.
// Its elevation is clamped only for projection stability, not illumination.
function boundedSunDirection(phase){
 const angle=(phase-.25)*Math.PI*2;
 return norm([Math.cos(angle),Math.max(.16,Math.sin(angle)),.084]);
}
function updateBeams(camera,f,up){
 const parked=mode==='walk'&&park;
 gl.uniform3fv(u.sunDir,boundedSunDirection(expDay?expedition.clock:.5));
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

// One additive point batch, no screen texture or blur. A strip has 50
// fixtures. Only nearby powered strips and the two nozzles submit points.
const haloData=new Float32Array(7*102);
let haloCount=0,haloPass=null;
function queueHalo(x,y,z,size,r,g,b){
 const i=haloCount*7;
 if(i>=haloData.length)return;
 haloData[i]=x;haloData[i+1]=y;haloData[i+2]=z;haloData[i+3]=size;
 haloData[i+4]=r;haloData[i+5]=g;haloData[i+6]=b;
 haloCount++;
}
function queueRunwayLights(s,camera,d){
 if(d>1700||swim)return;
 const gain=(1-smooth(700,1700,d))*(.12+.64*(1-worldLight));
 for(const side of [-1,1])for(let i=-12;i<=12;i++){
  const end=Math.abs(i)>10;
  queueHalo(s.x-camera[0]+i*12,s.y+.48-camera[1],s.z-camera[2]+side*19,
   3.2,gain*(end?1:.41),gain*(end?.52:.8),gain*(end?.09:1));
 }
}
function queueExhaust(right,up,forward,camera){
 if(mode!=='flight'&&mode!=='takeoff'&&mode!=='landing')return;
 const gain=.29+.45*air.spool;
 for(const outlet of relicShipExhausts(selectedRelicAirframe())){
  const at=i=>pos[i]-camera[i]+outlet.x*right[i]+outlet.y*up[i]+(outlet.back-.025)*forward[i];
  const power=gain*Math.min(1,outlet.r);
  queueHalo(at(0),at(1),at(2),4.8*outlet.r,.13*power,.72*power,power);
 }
}
function makeHaloPass(){
 const p=gl.createProgram();
 gl.attachShader(p,shader(gl.VERTEX_SHADER,`
 uniform float viewportHeight;
 attribute vec4 source;
 attribute vec3 tint;
 uniform vec3 right,up,forward;
 uniform vec2 lens;
 varying vec3 light;
 varying float depth;
 void main(){
  vec3 d=source.xyz;
  float z=dot(d,forward);
  depth=z;
  gl_Position=vec4(dot(d,right)*lens.x,dot(d,up)*lens.y,${projection},z);
  float size=source.w*lens.y*viewportHeight*.5/max(.08,z);
  gl_PointSize=clamp(size,3.,86.);
  light=tint*smoothstep(.2,2.8,size);
 }`));
 gl.attachShader(p,shader(gl.FRAGMENT_SHADER,`${depthHeader}precision highp float;
 varying vec3 light;
 varying float depth;
 void main(){
  vec2 q=gl_PointCoord*2.-1.;
  float r2=dot(q,q);
  float edge=max(0.,1.-r2);
  ${depthWrite}
  gl_FragColor=vec4(light*edge*edge/(1.+7.*r2),1.);
 }`));
 gl.bindAttribLocation(p,pa,'source');gl.bindAttribLocation(p,ca,'tint');
 gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 const locations={};
 for(const name of ['right','up','forward','lens','viewportHeight'])locations[name]=gl.getUniformLocation(p,name);
 return {p,locations,buffer:gl.createBuffer()};
}
function drawHalos(forward,right,up,w,h){
 if(!haloCount)return;
 const {p,locations:l,buffer}=haloPass??=makeHaloPass();
 gl.useProgram(p);
 gl.uniform3fv(l.right,right);gl.uniform3fv(l.up,up);gl.uniform3fv(l.forward,forward);
 gl.uniform2f(l.lens,viewFocal*h/w,viewFocal);gl.uniform1f(l.viewportHeight,h);
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 gl.bufferData(gl.ARRAY_BUFFER,haloData.subarray(0,haloCount*7),gl.STREAM_DRAW);
 gl.vertexAttribPointer(pa,4,gl.FLOAT,false,28,0);gl.vertexAttribPointer(ca,3,gl.FLOAT,false,28,16);
 gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
 gl.drawArrays(gl.POINTS,0,haloCount);
 gl.disable(gl.BLEND);gl.depthMask(true);gl.useProgram(program);
 haloCount=0;
}
