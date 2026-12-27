// Adaptive, low-resolution glow from the already-rendered scene.
// No additional scene traversal or framebuffer changes to the main renderer.
function bloomBudget(quality,effects,adaptive,frameSeconds,rate,scale,pixels,photoMode,underwater){
 if(quality<2||effects<2||underwater||pixels>3600000)return 0;
 if(photoMode)return 1;
 const floor=adaptive?24:15,limit=adaptive?.065:.100;
 return Math.max(0,Math.min(1,(rate-floor)/12,(limit-frameSeconds)/.024,adaptive?(scale-.72)/.20:1));
}
function bloomDimensions(w,h){
 const scale=Math.min(.25,384/w,216/h);
 return [Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale))];
}
const bloomVS=`attribute vec2 screen;varying vec2 uv;
void main(){uv=screen*.5+.5;gl_Position=vec4(screen,0.,1.);}`;
const bloomBrightFS=`precision mediump float;varying vec2 uv;uniform sampler2D source;uniform vec2 pixel;
vec3 bright(vec3 c){
 float luminance=dot(c,vec3(.2126,.7152,.0722));
 float peak=max(c.r,max(c.g,c.b));
 float mask=smoothstep(.68,.94,max(luminance,peak*.86));
 return c*mask*mask;
}
void main(){
 vec2 d=pixel*1.25;
 vec3 c=bright(texture2D(source,uv+vec2(d.x,d.y)).rgb)+bright(texture2D(source,uv+vec2(-d.x,d.y)).rgb)
       +bright(texture2D(source,uv+vec2(d.x,-d.y)).rgb)+bright(texture2D(source,uv-d).rgb);
 gl_FragColor=vec4(c*.25,1.);
}`;
const bloomBlurFS=`precision mediump float;varying vec2 uv;uniform sampler2D source;uniform vec2 axis;
void main(){
 vec3 c=texture2D(source,uv).rgb*.227027;
 c+=(texture2D(source,uv+axis*1.384615).rgb+texture2D(source,uv-axis*1.384615).rgb)*.316216;
 c+=(texture2D(source,uv+axis*3.230769).rgb+texture2D(source,uv-axis*3.230769).rgb)*.070270;
 gl_FragColor=vec4(c,1.);
}`;
const bloomCompositeFS=`precision mediump float;varying vec2 uv;uniform sampler2D source;uniform float strength;
void main(){gl_FragColor=vec4(texture2D(source,uv).rgb*strength,0.);}`;
let bloomPasses=null,bloomTargets=null,bloomFailed=false,bloomWarm=0,bloomIdleSince=null;
function createBloomProgram(fragment,uniforms){
 const p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,bloomVS));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS)){gl.deleteProgram(p);throw Error('Bloom shader link');}
 const locations={};for(const n of ['source',...uniforms])locations[n]=gl.getUniformLocation(p,n);
 return {p,a:gl.getAttribLocation(p,'screen'),locations};
}
function bloomTexture(w,h){
 const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 return texture;
}
function bloomLevel(w,h){
 const texture=bloomTexture(w,h),frame=gl.createFramebuffer();
 gl.bindFramebuffer(gl.FRAMEBUFFER,frame);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){gl.deleteTexture(texture);gl.deleteFramebuffer(frame);throw Error('Bloom framebuffer');}
 return {texture,frame};
}
function releaseBloomTargets(){
 if(!bloomTargets)return;
 gl.deleteTexture(bloomTargets.scene);
 for(const m of [bloomTargets.a,bloomTargets.b]){gl.deleteTexture(m.texture);gl.deleteFramebuffer(m.frame);}
 bloomTargets=null;
}
function prepareBloom(w,h){
 if(!bloomPasses){
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  bloomPasses={buffer,bright:createBloomProgram(bloomBrightFS,['pixel']),blur:createBloomProgram(bloomBlurFS,['axis']),composite:createBloomProgram(bloomCompositeFS,['strength'])};
 }
 if(bloomTargets&&bloomTargets.w===w&&bloomTargets.h===h)return;
 releaseBloomTargets();
 const [bw,bh]=bloomDimensions(w,h);let scene=null,a=null,b=null;
 try{
  scene=bloomTexture(w,h);a=bloomLevel(bw,bh);b=bloomLevel(bw,bh);
  bloomTargets={w,h,bw,bh,scene,a,b};
 }catch(e){
  if(scene)gl.deleteTexture(scene);for(const m of [a,b])if(m){gl.deleteTexture(m.texture);gl.deleteFramebuffer(m.frame);}
  throw e;
 }finally{gl.bindFramebuffer(gl.FRAMEBUFFER,null);}
}
function bloomDraw(pass,texture,values){
 gl.useProgram(pass.p);gl.enableVertexAttribArray(pass.a);gl.bindBuffer(gl.ARRAY_BUFFER,bloomPasses.buffer);gl.vertexAttribPointer(pass.a,2,gl.FLOAT,false,0,0);
 gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(pass.locations.source,0);
 for(const [name,value] of Object.entries(values)){if(Array.isArray(value))gl.uniform2fv(pass.locations[name],value);else gl.uniform1f(pass.locations[name],value);}
 gl.drawArrays(gl.TRIANGLES,0,3);gl.disableVertexAttribArray(pass.a);
}
function drawBloom(w,h,seconds){
 const goal=bloomBudget(cfg.quality,cfg.effects,cfg.adaptive,seconds,fps,currentLodScale(),w*h,photo,swim);
 // Fade the boost in; give up immediately on exceptionally slow frames.
 if(goal<=0||bloomFailed){
  bloomWarm=0;
  if(bloomIdleSince===null)bloomIdleSince=performance.now();
  // Avoid retaining a full-size scene texture indefinitely, especially
  // after the user selects a lower quality preset. Brief slowdowns don't
  // thrash allocation; a sustained idle interval frees the buffers.
  if(cfg.quality<2||cfg.effects<2||bloomFailed||performance.now()-bloomIdleSince>3000)releaseBloomTargets();
  return;
 }
 bloomIdleSince=null;
 bloomWarm=Math.min(goal,bloomWarm+.16);
 if(bloomWarm<.03)return;
 gl.activeTexture(gl.TEXTURE0);
 try{
  prepareBloom(w,h);
  const {scene,a,b,bw,bh}=bloomTargets;
  // Copy only the current main drawing buffer. It already contains the
  // reflected water, clouds, and world lights, but no HTML/2D HUD.
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,scene);
  gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,w,h);
  gl.disableVertexAttribArray(pa);gl.disableVertexAttribArray(ca);
  gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.disable(gl.BLEND);
  gl.viewport(0,0,bw,bh);gl.bindFramebuffer(gl.FRAMEBUFFER,a.frame);
  bloomDraw(bloomPasses.bright,scene,{pixel:[1/w,1/h]});
  gl.bindFramebuffer(gl.FRAMEBUFFER,b.frame);bloomDraw(bloomPasses.blur,a.texture,{axis:[1/bw,0]});
  gl.bindFramebuffer(gl.FRAMEBUFFER,a.frame);bloomDraw(bloomPasses.blur,b.texture,{axis:[0,1/bh]});
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.colorMask(true,true,true,false);
  bloomDraw(bloomPasses.composite,a.texture,{strength:bloomWarm*(.16+.06*(1-worldLight))});
 }catch(e){bloomFailed=true;releaseBloomTargets();}
 finally{
  // The world renderer must be usable next frame even after an FBO failure.
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
  gl.colorMask(true,true,true,true);gl.disable(gl.BLEND);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);
  gl.useProgram(program);gl.enableVertexAttribArray(pa);gl.enableVertexAttribArray(ca);
  gl.bindTexture(gl.TEXTURE_2D,planarView&&planarTarget?planarTarget.texture:planarFallback);
 }
}
