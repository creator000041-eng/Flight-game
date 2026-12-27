// Local planar reflections. The small mirrored view uses only already
// streamed, opaque terrain and scenery; no second world traversal or loading.
function waterPlaneSamples(data,segments){
 const out=[],water=data.water||[],triangles=Math.floor(water.length/18);
 const stride=Math.max(1,Math.ceil(triangles/18));
 for(let i=0;i<triangles;i+=stride){
  const a=i*18,b=a+6,c=a+12;
  const lo=Math.min(water[a+1],water[b+1],water[c+1]),hi=Math.max(water[a+1],water[b+1],water[c+1]);
  if(hi-lo>.65)continue; // steep rivers retain the existing sky reflection
  out.push([data.x0+(water[a]+water[b]+water[c])/3,(water[a+1]+water[b+1]+water[c+1])/3,data.z0+(water[a+2]+water[b+2]+water[c+2])/3]);
 }
 // Ocean surfaces are in the terrain mesh, not the inland water buffer.
 const N=segments+1,step=Math.max(1,Math.floor(segments/4));
 for(let j=0;j<N;j+=step)for(let i=0;i<N;i+=step){
  const a=(j*N+i)*6,v=data.vertices;
  if(v[a+3]<0&&Math.abs(v[a+1])<.1)out.push([data.x0+v[a],v[a+1],data.z0+v[a+2]]);
 }
 return out;
}
function choosePlanarWater(meshes,camera,forward,right,up,aspect,focal,previous){
 let best=null,score=Infinity;
 for(const m of meshes)for(const p of m.reflectionSamples||[]){
  const dy=p[1]-camera[1],height=-dy;
  if(height<.25||height>420)continue;
  const dx=p[0]-camera[0],dz=p[2]-camera[2];
  if(Math.abs(dx)>1800||Math.abs(dz)>1800)continue;
  // Camera-axis dot products keep the original scalar order. Do not
  // allocate an array or evaluate the exact range for a rejected sample.
  const depth=dx*forward[0]+dy*forward[1]+dz*forward[2];
  if(depth<.7||Math.abs(dx*right[0]+dy*right[1]+dz*right[2])*focal>depth*aspect*1.6||Math.abs(dx*up[0]+dy*up[1]+dz*up[2])*focal>depth*1.6)continue;
  const range=Math.hypot(dx,dy,dz);if(range>1800)continue;
  const rank=range*(previous!==undefined&&Math.abs(previous-p[1])<.35?.79:1);
  if(rank<score){score=rank;best=p;}
 }
 return best;
}
function mirroredWaterView(camera,forward,right,up,plane){
 const invertY=v=>[v[0],-v[1],v[2]];
 return {eye:[camera[0],2*plane-camera[1],camera[2]],forward:invertY(forward),right:invertY(right),up:invertY(up)};
}
function reflectionMeshDistance(m,camera,size=m.size||0){
 const x=(m.x0||0)+size*.5-camera[0],z=(m.z0||0)+size*.5-camera[2];
 return Math.hypot(Math.max(0,Math.abs(x)-size*.5),Math.max(0,Math.abs(z)-size*.5));
}
// Camera-relative origin is subtracted on the CPU in double precision,
// just like the main draw. Avoid p + worldOrigin - eye float cancellation.
function reflectionOrigin(m,eye){
 return [(m.x0||0)-eye[0],-eye[1],(m.z0||0)-eye[2]];
}
// Quantize the long side and preserve the viewport aspect instead of
// independently clamping width/height into an almost square FBO at HD.
// Small resolution adjustments no longer recreate the FBO each frame.
function planarTargetSize(w,h){
 const long=Math.min(256,Math.max(96,Math.floor(Math.max(w,h)*.28/32)*32));
 const ratio=Math.round(Math.min(w,h)/Math.max(w,h)*64)/64;
 const short=Math.max(32,Math.round(long*ratio/8)*8);
 return w>=h?[long,short]:[short,long];
}
// A cached reflection fades into the sky approximation as it grows stale
// or the player moves/turns beyond the useful camera reprojection range.
function planarFreshness(view,camera,forward,time){
 const curve=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
 const moved=Math.hypot(...camera.map((v,i)=>v-view.camera[i]));
 const heading=dot(forward,view.forward.map((v,i)=>i===1?-v:v));
 return (1-curve(.18,.60,Math.max(0,time-view.time)))*(1-curve(60,260,moved))*curve(.80,.98,heading);
}
const reflectionVS=`attribute vec3 p,color;uniform vec3 viewForward,viewRight,viewUp,origin;
uniform float aspect,focal;varying vec3 tint;varying float altitude,depth,water,fir;varying vec2 firUV;
void main(){
 vec3 d=p+origin;altitude=p.y;depth=dot(d,viewForward);water=color.r<0.||color.b<0.?1.:0.;
 tint=abs(color);fir=2.*step(28.,color.r)*step(color.r,28.999);firUV=floor(color.gb-2.)*.0009765625;
 if(tint.r>=8.&&tint.r<28.||tint.r>=30.&&tint.r<50.)tint.r=mod(tint.r,2.);
 if(((color.r>=12.&&color.r<13.)||(color.r>=28.&&color.r<29.))&&color.g>=2.&&color.b>=2.)tint.gb=fract(color.gb);
 else if(tint.g>2.)tint.g=.714*tint.r;
 float z=depth;gl_Position=vec4(dot(d,viewRight)*focal/aspect,dot(d,viewUp)*focal,${projection},z);
}`;
const reflectionFS=`${depthHeader}precision highp float;varying vec3 tint;varying float altitude,depth,water,fir;varying vec2 firUV;
uniform vec3 fog;uniform float plane,dayLight;uniform sampler2D importedModelAtlas;
void main(){
 if(depth<.08||water>.05||altitude<plane+.035)discard;
 vec3 surface=tint;if(fir>1.5){vec4 t=texture2D(importedModelAtlas,firUV);if(t.a<.15)discard;surface=t.rgb*(.86+.28*fract(tint.r));}
 vec3 col=clamp(surface,0.,1.)*mix(vec3(.37,.50,.73),vec3(1.),dayLight)*(.28+.72*dayLight);
 float haze=1.-exp(-max(0.,depth)*.000065);
 ${depthWrite}
 gl_FragColor=vec4(mix(col,fog,haze),1.);
}`;
let planarProgram=null,planarP=-1,planarC=-1,planarU={},planarTarget=null,planarView=null,planarError=false,reflectionTerrain=[];
const planarFallback=gl.createTexture();
gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,planarFallback);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
gl.uniform1i(u.planarTexture,0);
function releasePlanarTarget(){
 if(planarTarget){gl.deleteTexture(planarTarget.texture);gl.deleteRenderbuffer(planarTarget.depth);gl.deleteFramebuffer(planarTarget.frame);}
 planarTarget=null;planarView=null;
}
function ensurePlanarTarget(w,h){
 // The audit's aspect-preserving quantization must govern the actual FBO,
 // not just the standalone sizing helper used by tests.
 const [width,height]=planarTargetSize(w,h);
 if(planarTarget&&planarTarget.width===width&&planarTarget.height===height)return true;
 if(!planarProgram){
  planarProgram=gl.createProgram();gl.attachShader(planarProgram,shader(gl.VERTEX_SHADER,reflectionVS));gl.attachShader(planarProgram,shader(gl.FRAGMENT_SHADER,reflectionFS));gl.linkProgram(planarProgram);
  if(!gl.getProgramParameter(planarProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(planarProgram));
  planarP=gl.getAttribLocation(planarProgram,'p');planarC=gl.getAttribLocation(planarProgram,'color');
  for(const key of ['viewForward','viewRight','viewUp','origin','aspect','focal','fog','plane','dayLight','importedModelAtlas'])planarU[key]=gl.getUniformLocation(planarProgram,key);
 }
 releasePlanarTarget();
 let texture=null,frame=null,depth=null,ok=false;
 try{
  texture=gl.createTexture();frame=gl.createFramebuffer();depth=gl.createRenderbuffer();
  if(!texture||!frame||!depth)return false;
  gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);
  for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,frame);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
  gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,width,height);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
  ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
  if(ok)planarTarget={texture,frame,depth,width,height};
  return ok;
 }finally{
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindRenderbuffer(gl.RENDERBUFFER,null);
  if(!ok){if(texture)gl.deleteTexture(texture);if(frame)gl.deleteFramebuffer(frame);if(depth)gl.deleteRenderbuffer(depth);gl.bindTexture(gl.TEXTURE_2D,planarFallback);}
 }
}
function recordReflectionTerrain(m,camera){
 if(cfg.effects<2||cfg.quality<2||swim||planarError||reflectionTerrain.length>=160)return;
 if(reflectionMeshDistance(m,camera)<4500)reflectionTerrain.push(m);
}
function reflectionDistanceOrder(meshes,camera){
 // Compute the original sort key only once per mesh. Stable ties retain
 // the existing traversal order and therefore the same draw budget.
 return meshes.map(m=>({m,d:reflectionMeshDistance(m,camera)})).sort((a,b)=>a.d-b.d).map(v=>v.m);
}
function staticReflectionMeshes(camera){
 const list=[];
 const add=(m,size)=>{if(m&&m.n&&reflectionMeshDistance(m,camera,size)<1700)list.push(m);};
 for(const m of groundScenery.values())if(m.used>=tick-1)add(m,120);
 for(const m of detailCache.values())if(m.used>=tick-1)add(m,DETAIL);
 for(const e of townMeshes.values())add(e.mesh,120);
 for(const e of stationMeshes.values())add(e.base,120);
 for(const e of landmarkMeshes.values())add(e.mesh,80);
 return reflectionDistanceOrder(list,camera);
}
function renderPlanarScene(camera,forward,right,up,fog,w,h,time,plane,terrain){
 const view=mirroredWaterView(camera,forward,right,up,plane),aspect=w/h,focal=viewFocal;
 const target=planarTarget;
 gl.bindFramebuffer(gl.FRAMEBUFFER,target.frame);gl.viewport(0,0,target.width,target.height);
 gl.clearColor(...fog,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 drawSky(view.eye,view.forward,view.right,view.up,fog,aspect,time);
 gl.useProgram(planarProgram);gl.uniform1i(planarU.importedModelAtlas,2);gl.disableVertexAttribArray(pa);gl.disableVertexAttribArray(ca);gl.enableVertexAttribArray(planarP);gl.enableVertexAttribArray(planarC);
 for(const [key,value] of [['viewForward',view.forward],['viewRight',view.right],['viewUp',view.up],['fog',fog]])gl.uniform3fv(planarU[key],value);
 gl.uniform1f(planarU.aspect,aspect);gl.uniform1f(planarU.focal,focal);gl.uniform1f(planarU.plane,plane);gl.uniform1f(planarU.dayLight,worldLight);
 let tris=0,draws=0;
 const render=m=>{
  if(!m.n||!gl.isBuffer(m.b)||draws>=44||tris+m.n/3>100000)return;
  gl.uniform3fv(planarU.origin,reflectionOrigin(m,view.eye));
  gl.bindBuffer(gl.ARRAY_BUFFER,m.b);gl.vertexAttribPointer(planarP,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(planarC,3,gl.FLOAT,false,24,12);
  if(m.ib){if(!gl.isBuffer(m.ib))return;gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_SHORT,0);}
  else gl.drawArrays(gl.TRIANGLES,0,m.n);
  tris+=m.n/3;draws++;
 };
 for(const m of reflectionDistanceOrder(terrain.filter(m=>m.maxY>plane+.04),camera).slice(0,30))render(m);
 for(const m of staticReflectionMeshes(camera).slice(0,14))render(m);
 gl.disableVertexAttribArray(planarP);gl.disableVertexAttribArray(planarC);gl.useProgram(program);gl.enableVertexAttribArray(pa);gl.enableVertexAttribArray(ca);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
 planarView={...view,plane,aspect,focal,camera:camera.slice(),time,draws};
}
function updatePlanarReflection(camera,forward,right,up,fog,w,h,time,seconds){
 const terrain=reflectionTerrain;reflectionTerrain=[];
 gl.useProgram(program);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,planarFallback);
 gl.uniform4f(u.planarInfo,0,0,1,1);
 // Disabling the feature releases its now-unused color/depth targets.
 // Transient dry views and dives retain their small FBO for a quick return.
 if(cfg.effects<2||cfg.quality<2){releasePlanarTarget();return;}
 if(planarError||swim||!terrain.length){planarView=null;return;}
 const budget=photo||seconds<=(cfg.adaptive?.055:.090)&&fps>=(cfg.adaptive?24:14);
 if(!budget&&(!planarView||planarFreshness(planarView,camera,forward,time)<.001)){planarView=null;return;}
 // Keep a valid cached scene through brief performance dips; no extra
 // reflection draw is issued while the budget gate is closed.
 const target=choosePlanarWater(terrain,camera,forward,right,up,w/h,viewFocal,planarView?.plane);
 if(!target){planarView=null;return;}
 try{
  if(budget&&!ensurePlanarTarget(w,h)){planarError=true;return;}
  const changed=!planarView||Math.abs(target[1]-planarView.plane)>.35;
  const moved=planarView?Math.hypot(...camera.map((v,i)=>v-planarView.camera[i])):Infinity;
  const age=planarView?time-planarView.time:Infinity;
  if(budget&&(changed||age>.18||age>.075&&(moved>2.5||dot(forward,planarView.forward.map((v,i)=>i===1?-v:v))<.996)))
   renderPlanarScene(camera,forward,right,up,fog,w,h,time,target[1],terrain);
  const v=planarView;if(!v||Math.abs(target[1]-v.plane)>.35)return;
  const freshness=planarFreshness(v,camera,forward,time);
  if(freshness<.001){planarView=null;return;}
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,planarTarget.texture);
  gl.uniform4f(u.planarInfo,v.plane,.86*freshness,v.aspect,v.focal);
  gl.uniform3fv(u.planarOffset,camera.map((x,i)=>x-v.eye[i]));
  gl.uniform3fv(u.planarForward,v.forward);gl.uniform3fv(u.planarRight,v.right);gl.uniform3fv(u.planarUp,v.up);
 }catch(e){
  // A driver/FBO failure must never leave the main framebuffer or shader bound.
  planarError=true;releasePlanarTarget();gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
  gl.useProgram(program);if(planarP>=0)gl.disableVertexAttribArray(planarP);if(planarC>=0)gl.disableVertexAttribArray(planarC);
  gl.enableVertexAttribArray(pa);gl.enableVertexAttribArray(ca);gl.bindTexture(gl.TEXTURE_2D,planarFallback);gl.uniform4f(u.planarInfo,0,0,1,1);
 }
}
