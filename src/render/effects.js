// Local world-space particles. A fixed pool and one streaming point batch
// cover tire dust, waterfall spray and nearby weather; no per-particle meshes.
const particleLimit=176,particleStride=14,particleData=new Float64Array(particleLimit*particleStride),particleVertices=new Float32Array(particleLimit*8);
let particleCursor=0,particleSeed=19439,particlePass=null,particleFailed=false,particleCamera=null;
const particleEmitCarry=[0,0,0],particleLandmarks=new WeakMap();
function localParticleBudget(quality,effects,scale){
 if(!quality||effects<1)return 0;
 const cap=effects>1?particleLimit:96;
 return Math.round(cap*(.35+.65*Math.max(0,Math.min(1,(scale-.55)/.45))));
}
function particleRandom(){
 particleSeed=(Math.imul(particleSeed,1664525)+1013904223)>>>0;return particleSeed/4294967296;
}
function clearLocalParticles(){
 particleData.fill(0);particleEmitCarry.fill(0);particleCursor=0;
}
function emitLocalParticle(budget,x,y,z,vx,vy,vz,life,size,growth,r,g,b,alpha,type){
 if(!budget)return;
 const i=(particleCursor++%budget)*particleStride,p=particleData;
 p[i]=x;p[i+1]=y;p[i+2]=z;p[i+3]=vx;p[i+4]=vy;p[i+5]=vz;p[i+6]=life;p[i+7]=life;
 p[i+8]=size;p[i+9]=growth;p[i+10]=r;p[i+11]=g;p[i+12]=b;p[i+13]=alpha*type;
}
function emitParticleRate(slot,rate,dt,generate){
 if(rate<=0){particleEmitCarry[slot]=0;return;}
 particleEmitCarry[slot]+=rate*dt;
 const count=Math.min(6,Math.floor(particleEmitCarry[slot]));particleEmitCarry[slot]-=count;
 for(let i=0;i<count;i++)generate();
}
function advanceLocalParticles(camera,forward,dt,budget,light){
 const p=particleData,v=particleVertices;
 let count=0;
 for(let i=0;i<particleLimit*particleStride;i+=particleStride){
  if(i/particleStride>=budget){p[i+6]=0;continue;}
  const age=p[i+6]-dt;if(age<=0){p[i+6]=0;continue;}
  p[i+6]=age;p[i]+=p[i+3]*dt;p[i+1]+=p[i+4]*dt;p[i+2]+=p[i+5]*dt;
  const dx=p[i]-camera[0],dy=p[i+1]-camera[1],dz=p[i+2]-camera[2],d2=dx*dx+dy*dy+dz*dz;
  const depth=dx*forward[0]+dy*forward[1]+dz*forward[2];
  if(depth<.4||d2>190000)continue;
  const elapsed=p[i+7]-age,fade=Math.min(1,elapsed/.14,age/Math.max(.2,p[i+7]*.45));
  const distanceFade=1-Math.max(0,Math.min(1,(Math.sqrt(d2)-180)/250));
  const a=count++*8;
  v[a]=dx;v[a+1]=dy;v[a+2]=dz;v[a+3]=Math.max(.03,p[i+8]+p[i+9]*elapsed);
  v[a+4]=p[i+10]*light;v[a+5]=p[i+11]*light;v[a+6]=p[i+12]*light;v[a+7]=p[i+13]*fade*distanceFade;
 }
 return count;
}
function nearestParticleFalls(camera){
 let best=null,dist=420;
 if(Math.abs(camera[0]-7260)<650&&Math.abs(camera[2]-7555)<420&&Math.abs(camera[1]-171.5)<180){
  // Same four strips and foot of the spillway as drawCascade().
  for(const [base,width] of [[-192,74],[-99,177],[94,31],[158,56]]){
   const x=Math.max(7260+base*1.115,Math.min(7260+(base+width)*1.115,camera[0])),d=Math.hypot(x-camera[0],7555-camera[2]);
   if(d<dist){dist=d;best={x,y:171.8,z:7555,width:Math.min(14,width*.25),distance:d};}
  }
 }
 for(const l of lmList){
  if(l.kind!=='falls'||!l.edge||Math.hypot(l.x-camera[0],l.z-camera[2])>440)continue;
  let f=particleLandmarks.get(l);
  if(f===undefined){
   const e=l.edge,u=.76,bend=riverBend(e,u),x=e.x+e.dx*u-e.dz/e.L*bend,z=e.z+e.dz*u+e.dx/e.L*bend;
   const h=hydrology(x,z,naturalHeight(x,z),region(x,z));
   f=h?{x,y:h.level+.15,z,width:Math.min(e.width*.35,8)}:null;particleLandmarks.set(l,f||false);
  }
  if(!f)continue;
  const d=Math.hypot(f.x-camera[0],f.z-camera[2]);if(d<dist&&Math.abs(camera[1]-f.y)<150){dist=d;best={...f,distance:d};}
 }
 return best;
}
function makeLocalParticlePass(){
 const p=gl.createProgram();
 gl.attachShader(p,shader(gl.VERTEX_SHADER,`attribute vec4 source,particleTint;
 uniform vec3 right,up,forward;uniform vec2 lens;uniform float viewportHeight,pointLimit;
 varying vec4 tint;varying float depth;
 void main(){vec3 d=source.xyz;float z=dot(d,forward);depth=z;
 gl_Position=vec4(dot(d,right)*lens.x,dot(d,up)*lens.y,${projection},z);
 gl_PointSize=clamp(source.w*lens.y*viewportHeight*.5/max(.4,z),1.,pointLimit);
 tint=particleTint;}`));
 gl.attachShader(p,shader(gl.FRAGMENT_SHADER,`${depthHeader}precision highp float;
 varying vec4 tint;varying float depth;
 void main(){if(depth<.4)discard;vec2 q=gl_PointCoord*2.-1.;
 float rain=step(0.,-tint.a);q.x*=mix(1.,4.2,rain);
 float edge=max(0.,1.-dot(q,q));float a=abs(tint.a)*edge*edge;
 if(a<.006)discard;${depthWrite}gl_FragColor=vec4(tint.rgb,a);}`));
 gl.bindAttribLocation(p,pa,'source');gl.bindAttribLocation(p,ca,'particleTint');
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 const uniforms={};for(const n of ['right','up','forward','lens','viewportHeight','pointLimit'])uniforms[n]=gl.getUniformLocation(p,n);
 const size=gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE);
 return {p,uniforms,buffer:gl.createBuffer(),pointLimit:Math.min(64,size[1])};
}
function drawLocalParticles(dt,forward,right,up){
 const scale=cfg.adaptive?currentLodScale():1,budget=localParticleBudget(cfg.quality,cfg.effects,scale);
 if(!budget||swim||particleFailed){if(particleCamera)clearLocalParticles();particleCamera=null;return false;}
 const camera=currentCamera;
 if(!particleCamera||Math.hypot(camera[0]-particleCamera[0],camera[1]-particleCamera[1],camera[2]-particleCamera[2])>900)clearLocalParticles();
 particleCamera=camera.slice();
 dt=active?Math.max(0,Math.min(.075,dt)):0;
 const R=particleRandom,detail=budget/particleLimit;
 if(dt>0){
  const weather=worldWeather,nearWeather=onGround()&&expWeather&&weather.strength>.08&&['Snow','Sandstorm','Rain','Thunderstorm'].includes(weather.kind);
  const dust=riding&&!ride.air&&ride.lift<.38&&bikeSpeed>2.8&&!(weather.kind==='Rain'||weather.kind==='Thunderstorm')&&mode==='walk';
  emitParticleRate(0,dust?(4+Math.min(12,bikeSpeed*.52))*detail:0,dt,()=>{
   const dx=Math.sin(yaw-ride.slip),dz=Math.cos(yaw-ride.slip),off=(R()-.5)*.42;
   const biome=expedition.cells[expCell],snow=snowBiomes.has(biome),dry=dryBiomes.has(biome);
   const c=snow?[.83,.88,.92]:dry?[.71,.55,.34]:[.56,.48,.36];
   emitLocalParticle(budget,pos[0]-dx*.75+dz*off,ride.base+.14-Math.sin(ride.grade)*.55,pos[2]-dz*.75-dx*off,
    -dx*(.5+R()*1.9)+dz*off, .45+R()*.58,-dz*(.5+R()*1.9)-dx*off,.7+R()*.55,.30+R()*.35,.65,c[0],c[1],c[2],.26,1);
  });
  const falls=nearestParticleFalls(camera);
  emitParticleRate(1,falls?(14+6*detail)*detail*(1-Math.max(0,(falls.distance-140)/280)):0,dt,()=>{
   const x=falls.x+(R()-.5)*falls.width,z=falls.z+(R()-.5)*3;
   emitLocalParticle(budget,x,falls.y+R()*2,z,(R()-.5)*2,1.1+R()*2.4,1.5+R()*3,2.5+R()*1.8,2.4+R()*2.7,2.2,.83,.91,.94,.17,1);
  });
  emitParticleRate(2,nearWeather?weather.strength*detail*(weather.kind==='Snow'?36:weather.kind==='Sandstorm'?35:62):0,dt,()=>{
   const snow=weather.kind==='Snow',sand=weather.kind==='Sandstorm',rain=!snow&&!sand;
   const x=camera[0]+forward[0]*8+(R()-.5)*26,z=camera[2]+forward[2]*8+(R()-.5)*26;
   const y=camera[1]+(sand?-.9+R()*3:2+R()*7);
   const vx=(R()-.5)*.8+(sand?2.6:.25)+windX*.14,vz=(R()-.5)*.8+windZ*.14;
   emitLocalParticle(budget,x,y,z,vx,sand?.12:snow?-1.15:-8.5,vz,
    sand?2.5:snow?3.6:1.2,sand?.20+R()*.2:snow?.14+R()*.17:.60,sand?.20:0,
    sand?.78:.88,sand?.63:.94,sand?.41:1,sand?.16:snow?.62:.32,rain?-1:1);
  });
 }
 const count=advanceLocalParticles(camera,forward,dt,budget,.45+.55*worldLight);
 if(count){
  try{
   const {p,uniforms:u,buffer,pointLimit}=particlePass??=makeLocalParticlePass();
   gl.useProgram(p);gl.uniform3fv(u.right,right);gl.uniform3fv(u.up,up);gl.uniform3fv(u.forward,forward);
   gl.uniform2f(u.lens,viewFocal*c.height/c.width,viewFocal);gl.uniform1f(u.viewportHeight,c.height);gl.uniform1f(u.pointLimit,pointLimit);
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,particleVertices.subarray(0,count*8),gl.STREAM_DRAW);
   gl.vertexAttribPointer(pa,4,gl.FLOAT,false,32,0);gl.vertexAttribPointer(ca,4,gl.FLOAT,false,32,16);
   gl.enable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
   gl.drawArrays(gl.POINTS,0,count);
  }catch(e){particleFailed=true;clearLocalParticles();}
  finally{gl.disable(gl.BLEND);gl.depthMask(true);gl.useProgram(program);}
 }
 return !particleFailed&&onGround()&&budget>=60;
}
function drawExpFX(t,dt,cf,cr,cu){const localWeather=drawLocalParticles(dt,cf,cr,cu);ride.impact=Math.max(0,ride.impact-dt);const fxScale=cockpit&&mode==="flight"&&!photo?1:.65;let w=Math.round(innerWidth*fxScale),h=Math.round(innerHeight*fxScale);if(w!==fxW||h!==fxH){fxW=fxCanvas.width=w;fxH=fxCanvas.height=h;fxW=w;fxH=h;}let s=worldWeather.strength,kind=worldWeather.kind,cloud=mode==='flight'&&!photo?cloudEntry:0,need=(ride.impact>0&&!photo&&mode==="walk")||!!swim||(s>.03&&expWeather)||cloud>.005||(cockpit&&mode==='flight'&&!photo);if(!need&&!fxWasDrawn)return;fx.clearRect(0,0,w,h);fxWasDrawn=need;if(ride.impact>0&&!photo&&mode==="walk"){
 let edge=fx.createRadialGradient(w*.5,h*.5,h*.14,w*.5,h*.5,w*.58);
 edge.addColorStop(0,"transparent");edge.addColorStop(1,"rgba(98,30,20,"+ride.impact+")");
 fx.fillStyle=edge;fx.fillRect(0,0,w,h);
}if(swim){fx.fillStyle='rgba(13,92,111,.15)';fx.fillRect(0,0,w,h);for(let i=0;i<22;i++){let x=hash(i,18)*w,y=((hash(i,26)+t*.00006)%1)*h;fx.strokeStyle='#b6dce329';fx.beginPath();fx.arc(x,h-y,1+hash(i,3)*3,0,Math.PI*2);fx.stroke();}}else if(s>.03&&expWeather){let count=Math.round(s*[24,55,105][cfg.quality]);if(!localWeather&&(kind==='Rain'||kind==='Thunderstorm'||kind==='Snow'||kind==='Sandstorm')){let snow=kind==='Snow',sand=kind==='Sandstorm';fx.lineWidth=snow?1.8:1;for(let i=0;i<count;i++){let x=((hash(i,911)+t*.00006*(sand?2:.5))%1)*w,y=((hash(i,377)+t*(snow?.00012:.00065)*(1+hash(i,11)))%1)*h;fx.strokeStyle=snow?'rgba(245,250,255,.30)':sand?'rgba(234,194,135,.20)':'rgba(193,220,239,.22)';fx.beginPath();fx.moveTo(x,y);fx.lineTo(x+(snow?2:sand?18:3),y+(snow?2:sand?3:13));fx.stroke();}}if(worldWeather.storm>.5){let phase=(t*.001)%19;if(phase>18.8){let a=1-(phase-18.8)/.2;fx.fillStyle='rgba(220,235,255,'+(.19*a)+')';fx.fillRect(0,0,w,h);let x=w*(.22+.56*hash(Math.floor(t/19000),8)),y=h*.06;fx.strokeStyle='rgba(220,235,255,'+(.7*a)+')';fx.lineWidth=2;fx.beginPath();fx.moveTo(x,y);for(let j=0;j<8;j++){x+=(hash(j,Math.floor(t/19000))-.5)*w*.055;y+=h*.06;fx.lineTo(x,y);}fx.stroke();}}}if(cloud>.005){fx.fillStyle='rgba(220,230,237,'+Math.min(.17,cloud*.19)+')';fx.fillRect(0,0,w,h);}if(cockpit&&mode==='flight'&&!photo){let gradient=fx.createLinearGradient(0,h*.72,0,h);gradient.addColorStop(0,'#26343de8');gradient.addColorStop(1,'#090f16');fx.fillStyle=gradient;fx.beginPath();fx.moveTo(0,h);fx.lineTo(0,h*.88);fx.lineTo(w*.24,h*.78);fx.lineTo(w*.40,h*.73);fx.lineTo(w*.60,h*.73);fx.lineTo(w*.76,h*.78);fx.lineTo(w,h*.88);fx.lineTo(w,h);fx.fill();fx.strokeStyle='#1b2834';fx.lineWidth=9;fx.beginPath();fx.moveTo(0,h*.1);fx.lineTo(w*.18,h*.74);fx.moveTo(w,h*.1);fx.lineTo(w*.82,h*.74);fx.stroke();if(recordingMode)return;fx.fillStyle='#e0e3e4';fx.font=Math.max(11,w*.019)+'px monospace';fx.textAlign='center';fx.fillText(Math.round(speed*3.6)+' KM/H',w*.39,h*.88);fx.fillText(Math.round(pos[1])+' M',w*.61,h*.88);fx.font=Math.max(10,w*.012)+'px monospace';fx.fillText('HDG '+(Math.round(((yaw*180/Math.PI)%360+360)%360)%360).toString().padStart(3,'0')+'   |   MACH '+(speed/soundSpeed()).toFixed(2),w*.5,h*.94);const vel=airVelocity(),vs=Math.round(vel[1]);
fx.fillStyle='#d7dddb';fx.fillText(air.load.toFixed(1)+' G     '+(vs>0?'+':'')+vs+' M/S',w*.5,h*.805);
fx.strokeStyle='#d4d7d8';fx.lineWidth=1;
fx.beginPath();fx.moveTo(w*.47,h*.48);fx.lineTo(w*.49,h*.48);fx.lineTo(w*.5,h*.49);fx.lineTo(w*.51,h*.48);fx.lineTo(w*.53,h*.48);fx.stroke();fx.textAlign='left';}}
