// Native edge smoothing is opt-in because multisampling can multiply the
// framebuffer cost. WebGL context attributes must be chosen before creation;
// changing this setting takes effect on the next page reload.
let nativeAA=false;try{nativeAA=JSON.parse(localStorage.getItem('flight.graphics.v2'))?.cfg?.antiAlias===1;}catch(e){}
const c=document.querySelector('#c'),gl=c.getContext('webgl',{antialias:nativeAA,powerPreference:"high-performance"})||(nativeAA?c.getContext('webgl',{antialias:false,powerPreference:"high-performance"}):null);const menu=document.querySelector('#menu'),stats=document.querySelector('#stats'),notice=document.querySelector('#notice');if(!gl){menu.innerHTML='<article>WebGL is unavailable. Enable hardware acceleration in your browser.</article>';throw Error('WebGL unavailable')}
c.addEventListener('webglcontextlost',e=>{e.preventDefault();active=false;keys={};cgPlay(false);try{saveLocation();saveProgress();saveExp();updateEnvAudio();if(gain&&ac)targetAudio(gain.gain,0,.1);}catch(_){}document.body.classList.remove('playing','photoMode');
 $('expPanel').style.display=$('settings').style.display=$('crash').style.display=$('photoHelp').style.display='none';
 menu.style.display='grid';menu.innerHTML='<article><h2>Graphics connection lost</h2><p>Reload to continue. Saved discoveries and upgrades are retained.</p><button id="recoverGraphics">RELOAD GAME</button></article>';document.getElementById('recoverGraphics').onclick=()=>location.reload();});
const derivatives=!!gl.getExtension("OES_standard_derivatives");const terrainTextureGrad=derivatives&&!!gl.getExtension("EXT_shader_texture_lod");const textureGradHeader=terrainTextureGrad?"#extension GL_EXT_shader_texture_lod : enable\n#define TERRAIN_EXPLICIT_GRAD 1\n":"";const derivativeHeader=derivatives?"#extension GL_OES_standard_derivatives : enable\n":"";const logDepth=!!gl.getExtension("EXT_frag_depth");const depthHeader=logDepth?"#extension GL_EXT_frag_depth : enable\n":"";const depthWrite=logDepth?"gl_FragDepthEXT=log2(1.0+max(0.0,depth))/log2(1.0+300000.0);":"";// Clip in linear eye space. A log transform on vertices behind the eye
// moves the far clip plane through large triangles that straddle the camera.
// The fragment shader still writes logarithmic depth when supported.
const projection="z*1.0000005-0.16";
const vs=`uniform float worldTime,groundTextures,groundMaterial;attribute vec3 p;attribute vec3 color;attribute vec2 terrainStyleNormal;varying vec2 styleNormalXZ;uniform vec3 eye,right,up,forward;uniform float aspect,focal;uniform vec3 shipOffset,tileOrigin,tileOffset,shipR,shipU,shipF;uniform float shipMode,tileMode;varying vec3 v;varying float waterMask,waterEdge;varying float depth;varying float altitude;varying vec2 worldXZ,detailXZ,foliageUV;varying vec3 eyeDelta;uniform float weatherHaze;
varying vec3 swell;
// Integer wave vectors repeat exactly at the 8192 m detail-coordinate wrap.
// Accumulate the two surface tangents along with the trochoidal displacement.
void gerstner(vec2 at,vec2 cycles,float amplitude,float offset,
              inout vec3 delta,inout vec3 tx,inout vec3 tz){
 vec2 axis=normalize(cycles);
 float k=length(cycles)*(6.283185307/8192.);
 float phase=dot(at,cycles)*(6.283185307/8192.)-sqrt(9.81*k)*worldTime+offset;
 float rise=amplitude*sin(phase),run=amplitude*cos(phase);
 delta+=vec3(.82*axis.x*run,rise,.82*axis.y*run);
 vec3 slope=k*vec3(-.82*axis.x*rise,run,-.82*axis.y*rise);
 tx+=axis.x*slope;
 tz+=axis.y*slope;
}
void oceanSurface(vec2 at,float strength,inout vec3 delta){
 vec3 tx=vec3(1.,0.,0.),tz=vec3(0.,0.,1.);
 gerstner(at,vec2(28.,15.),strength*1.24,0.,delta,tx,tz);
 gerstner(at,vec2(47.,-20.),strength*.79,1.72,delta,tx,tz);
 gerstner(at,vec2(33.,81.),strength*.45,4.31,delta,tx,tz);
 swell=vec3(normalize(cross(tz,tx)).xz,delta.y);
}
void main(){styleNormalXZ=shipMode>.5?vec2(p.y,0.):terrainStyleNormal;vec3 pp=shipMode>.5?shipR*p.x+shipU*p.y+shipF*p.z:p;altitude=shipMode>0.5?eye.y+shipOffset.y+pp.y:p.y;worldXZ=shipMode>0.5?eye.xz+shipOffset.xz+pp.xz:(tileMode>.5?p.xz+tileOrigin.xz:p.xz);detailXZ=p.xz+mod(tileOrigin.xz,8192.);vec3 d=shipMode>0.5?pp+shipOffset:(tileMode>.5?p+tileOffset:p-eye);if(color.r>=10.&&color.r<14.&&groundTextures>1.5&&dot(d,d)<40000.){
 float ripple=sin(worldTime*1.71+detailXZ.x*.53+detailXZ.y*.34+altitude*.9);
 float sway=sin(worldTime*.85+detailXZ.x*.19+detailXZ.y*.21);
 d.xz+=vec2(.048,.022)*(sway+ripple*(color.r>=12.?.63:.23))*(1.-smoothstep(120.,200.,length(d)));
}
swell=vec3(0.);
if(color.r< -1.){
 float exposure=(floor(-color.r)-2.)*.01;
 float strength=exposure*(1.-smoothstep(450.,1800.,length(d)))*(.86+.56*weatherHaze);
 if(strength>.001){
  vec3 offset=vec3(0.);
  oceanSurface(mod(detailXZ,8192.),strength,offset);
  d+=offset;
  altitude+=offset.y;
 }
}
eyeDelta=d;float z=dot(d,forward);float x=dot(d,right),y=dot(d,up);gl_Position=vec4(x/aspect*focal,y*focal,${projection},z);v=abs(color);if(color.r< -1.)v.r=fract(v.r);
waterMask=color.b<0.?-1.:(color.r<0.?1.:0.);
 // Foliage UVs and water currents share a varying: their materials
 // never occur on the same triangle. Zero is the calm/coast default.
 waterEdge=0.;foliageUV=vec2(color.r>=12.&&color.r<13.?-1.:0.);
 if(((color.r>=12.&&color.r<13.)||(color.r>=28.&&color.r<29.))&&color.g>=2.&&color.b>=2.){
  vec2 encodedUV=color.gb-2.;
  foliageUV=floor(encodedUV)*(color.r>=13.?0.0009765625:.125);
  v.gb=fract(encodedUV);
 }
 if(waterMask>.5&&color.g>=2.){
  waterEdge=clamp((floor(color.g)-2.)*.01,0.,1.);
  v.g=fract(color.g);
 }
 if(waterMask<-.5&&color.g>=2.){
  waterEdge=clamp((floor(color.g)-2.)*.125,0.,1.);
  foliageUV=vec2(1.,0.);v.g=fract(color.g);
 }
 if(waterMask>.5&&color.b>=2.){
  float currentBits=floor(color.b)-2.;
  foliageUV=(vec2(floor(currentBits/17.),mod(currentBits,17.))-8.)*.125;
  v.b=fract(color.b);
 }
 depth=z;}`;const fs=`${depthHeader}${derivativeHeader}${textureGradHeader}precision highp float;varying vec2 styleNormalXZ;varying vec3 v;varying float waterMask,waterEdge;varying float depth;varying float altitude;varying vec2 worldXZ,detailXZ,foliageUV;varying vec3 eyeDelta,swell;uniform vec3 fog;uniform vec3 eye;uniform float runwayLight,cloudShade,landPass;
uniform vec4 shipLamp,cycleLamp;
uniform vec4 treeShade[8];
uniform vec4 shipShade,bikeShade;
uniform vec3 sunDir;
uniform sampler2D planarTexture,importedModelAtlas,terrainMaterials,objectMaterials,equipmentMaterials;
uniform float shipMode,objectMaterialsReady,equipmentMaterialsReady;
uniform float terrainMaterialsReady;
uniform vec4 planarInfo;
uniform vec3 planarOffset,planarForward,planarRight,planarUp;
uniform vec3 shipBeam,cycleBeam;
// Coherent directional ripples: the same two phases drive color and the
// actual horizontal slope. The old scalar perturbed both normal axes in
// lockstep, so reflections slid diagonally instead of following the waves.
vec3 waterRipple(vec2 wave,float clock,bool normalDetail){
 float irregular=.34*sin(dot(wave,vec2(32.,19.))+clock*.23);
 float a=dot(wave,vec2(843.,470.))-clock*1.28+irregular;
 float b=dot(wave,vec2(1604.,-704.))-clock*1.77-irregular;
 float height=.61*sin(a)+.32*sin(b);
 vec2 slope=vec2(0.);
 if(normalDetail)slope=-.61*cos(a)*vec2(.874,.487)-.32*cos(b)*vec2(.916,-.402);
 return vec3(height,slope);
}
float spotlight(vec4 source,vec3 axis,float innerCos,float outerCos){
 vec3 delta=eyeDelta-source.xyz;
 float axial=dot(delta,axis);
 if(axial<=0.0||axial>=source.w)return 0.0;
 float dist2=max(.001,dot(delta,delta));
 float align=axial*inversesqrt(dist2);
 float edge=smoothstep(outerCos,innerCos,align);
 float core=smoothstep(innerCos,1.0,align);
 float fall=1.0-smoothstep(.04,1.0,sqrt(dist2)/source.w);
 return edge*(.52+.48*core)*fall;
}
uniform float lodFade,cloudVeil;
uniform float surfaceDetail,worldTime,groundMaterial,groundZoomFactor,qualityFX,sceneryReveal,groundTextures,groundPixels,effectAlpha,dayLight,weatherHaze,underSea,solarPhase;
float h(vec2 p){return fract(sin(dot(mod(p,4096.),vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
// Periodic, world-anchored mineral grains and mottled ground.
float gh3(vec3 p,float period){p=mod(p,period);p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float gn3(vec3 p,float period){vec3 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(mix(gh3(i,period),gh3(i+vec3(1,0,0),period),q.x),mix(gh3(i+vec3(0,1,0),period),gh3(i+vec3(1,1,0),period),q.x),q.y),mix(mix(gh3(i+vec3(0,0,1),period),gh3(i+vec3(1,0,1),period),q.x),mix(gh3(i+vec3(0,1,1),period),gh3(i+vec3(1,1,1),period),q.x),q.y),q.z);}
// Four ALU hashes rather than eight 3D corner samples for horizontal
// terrain. Wrap the lattice, not just the input, so both sides of
// each world-coordinate period interpolate to the same value.
float tnHash(vec2 p,float period){vec3 a=fract(vec3(mod(p,period),mod(p.x+p.y,period))*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float tn(vec2 q,float cell,float span){float period=span/cell;vec2 p=q/cell,i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(tnHash(i,period),tnHash(i+vec2(1.,0.),period),f.x),mix(tnHash(i+vec2(0.,1.),period),tnHash(i+vec2(1.,1.),period),f.x),f.y);}
// World-space triplanar projection. The normal determines the blend;
 // thresholded weights keep flat terrain and axis-aligned cliffs to one sample.
 vec3 terrainProjectionWeights(vec3 normal){
  vec3 w=max(abs(normal)-.18,vec3(0.));w*=w;
  return w/max(dot(w,vec3(1.)),.0001);
 }
 float terrainProjected(vec3 q,float cell,float span,vec3 w){
  // Without standard derivatives use isotropic 3D noise, not stretched XZ.
  if(dot(w,vec3(1.))<.5)return gn3(mod(q,span)/cell,span/cell);
  float t=0.;
  if(w.x>0.)t+=w.x*tn(q.zy+vec2(19.,43.),cell,span);
  if(w.y>0.)t+=w.y*tn(q.xz,cell,span);
  if(w.z>0.)t+=w.z*tn(q.xy+vec2(89.,17.),cell,span);
  return t;
 }
 // Preserve contrast up to half a cell per pixel, then retire that octave.
 float terrainBand(float cell,float footprint){return 1.-smoothstep(cell*.14,cell*.50,footprint);}
// Biome colors (including vertex-baked snow cover) already blend smoothly
// across the world. Prefer stone on slopes, and retain cold bright snow.
vec4 terrainPhotoWeights(vec3 color,float steep){
 float grass=smoothstep(.012,.105,color.g-color.r)*(1.-steep);
 float sand=smoothstep(.055,.23,color.r-color.b)*(1.-grass)*(1.-steep);
 float snow=smoothstep(.44,.76,min(color.r,min(color.g,color.b)))*
  smoothstep(-.035,.035,color.b-color.r)*(1.-.65*steep);
 vec4 w=vec4(max(steep,1.-max(grass,sand))*(1.-snow),grass*(1.-snow),sand*(1.-snow),snow);
 return w/max(.001,dot(w,vec4(1.)));
}
// A continuous, diagonal world-space domain warp. There are no tile IDs,
// square patch borders or sharp changes of orientation. The low-frequency
// noise only warps the coordinates and blend of two real, rotated samples.
float terrainTileHash(vec2 p,float period){
 vec3 a=fract(vec3(mod(p,period),mod(p.x+p.y,period))*.1031);
 a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
float terrainFlowNoise(vec2 uv,float period){
 vec2 i=floor(uv),f=fract(uv);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(terrainTileHash(i,period),terrainTileHash(i+vec2(1,0),period),f.x),
  mix(terrainTileHash(i+vec2(0,1),period),terrainTileHash(i+vec2(1,1),period),f.x),f.y);
}
vec4 terrainVariedSampleGrad(vec2 uv,float period,vec2 dx,vec2 dy){
 vec2 diagonal=vec2(uv.x+uv.y,uv.y-uv.x);
 float n=terrainFlowNoise(diagonal/8.+vec2(17.,31.),period/8.);
 float a=diagonal.x*.3926990817,b=diagonal.y*.7853981634;
 vec2 warp=vec2(sin(b+2.2*n)+.42*sin(a),cos(a-1.7*n)+.38*cos(b))*.90;
 vec2 rot=vec2(-uv.y,uv.x);
 vec2 first=uv+warp+vec2(.17,.29),second=rot+vec2(-warp.y,warp.x)*1.38+vec2(.61,.73);
 float blend=.19+.62*n;
 #ifdef TERRAIN_EXPLICIT_GRAD
 // The derivative of the original continuous world coordinates is
 // computed before per-material branching. A conservative bias filters
 // the smooth warp without a discontinuity at an old tile/LOD edge.
 vec4 A=texture2DGradEXT(terrainMaterials,first,dx*1.45,dy*1.45);
 vec4 B=texture2DGradEXT(terrainMaterials,second,vec2(-dx.y,dx.x)*1.45,vec2(-dy.y,dy.x)*1.45);
 return mix(A,B,blend);
 #else
 return mix(texture2D(terrainMaterials,first),texture2D(terrainMaterials,second),blend);
 #endif
}
vec4 terrainVariedSample(vec2 uv,float period){
 #ifdef TERRAIN_EXPLICIT_GRAD
 return terrainVariedSampleGrad(uv,period,dFdx(uv),dFdy(uv));
 #else
 return terrainVariedSampleGrad(uv,period,vec2(0.),vec2(0.));
 #endif
}
vec4 terrainPhotoProjectionSpan(vec3 q,vec3 w,float scale,vec2 offset,vec3 dx,vec3 dy,float span){
 vec4 value=vec4(0.);float period=span/scale;
 if(w.x>0.)value+=w.x*terrainVariedSampleGrad(q.zy/scale+offset+vec2(.27,.13),period,dx.zy/scale,dy.zy/scale);
 if(w.y>0.)value+=w.y*terrainVariedSampleGrad(q.xz/scale+offset,period,dx.xz/scale,dy.xz/scale);
 if(w.z>0.)value+=w.z*terrainVariedSampleGrad(q.xy/scale+offset+vec2(.61,.39),period,dx.xy/scale,dy.xy/scale);
 return value;
}
vec4 terrainPhotoProjection(vec3 q,vec3 w,float scale,vec2 offset,vec3 dx,vec3 dy){
 return terrainPhotoProjectionSpan(q,w,scale,offset,dx,dy,8192.);
}
float terrainPhotoDetailGrad(vec3 q,vec3 w,vec4 material,float footprint,vec3 dx,vec3 dy,vec3 regionalQ){
 float nearBlend=.82*(1.-smoothstep(.018,.24,footprint));
 float farBlend=smoothstep(.55,4.5,footprint);
 float midBlend=max(0.,1.-nearBlend-farBlend);
 vec4 value=vec4(0.);
 if(nearBlend>.001)value+=nearBlend*terrainPhotoProjection(q,w,4.,vec2(.17,.53),dx,dy);
 if(midBlend>.001)value+=midBlend*terrainPhotoProjection(vec3(-q.z,q.y,q.x),w.zyx,32.,vec2(.38,.07),vec3(-dx.z,dx.y,dx.x),vec3(-dy.z,dy.y,dy.x));
 // Above ~5 metres per pixel the 256 m detail map mostly mip-averages
 // to its neutral tint. Crossfade to a broad landscape photograph using
 // the longer world period; do not magnify near-ground grains or repeat
 // a 1024 m picture on the eight-kilometre local-coordinate wrap.
 float landscapeMix=smoothstep(5.,13.,footprint);
 if(farBlend*(1.-landscapeMix)>.001)value+=farBlend*(1.-landscapeMix)*terrainPhotoProjection(q,w,256.,vec2(.73,.31),dx,dy);
 if(farBlend*landscapeMix>.001)value+=farBlend*landscapeMix*terrainPhotoProjectionSpan(regionalQ,w,1024.,vec2(.19,.47),dx,dy,65536.);
 return dot(value-vec4(128./255.),material)*(1.-smoothstep(24.,75.,footprint));
}
float terrainPhotoDetail(vec3 q,vec3 w,vec4 material,float footprint){
 #ifdef TERRAIN_EXPLICIT_GRAD
 return terrainPhotoDetailGrad(q,w,material,footprint,dFdx(q),dFdy(q),q);
 #else
 return terrainPhotoDetailGrad(q,w,material,footprint,vec3(0.),vec3(0.),q);
 #endif
}
// Static-object photo maps use real surface orientation, not camera axes.
// Stone, gravel and asphalt reuse the existing terrain bank; other channels
// are bark, boards, plaster and slate in the compact object material bank.
vec4 objectPhotoTexel(vec2 uv,bool stone){
 if(stone)return texture2D(terrainMaterials,uv);
 return texture2D(objectMaterials,uv);
}
vec4 objectPhotoProjection(vec3 q,vec3 w,float scale,bool stone){
 vec4 value=vec4(0.);
 if(w.x>0.)value+=w.x*objectPhotoTexel(q.zy/scale+vec2(.17,.41),stone);
 if(w.y>0.)value+=w.y*objectPhotoTexel(q.xz/scale+vec2(.51,.13),stone);
 if(w.z>0.)value+=w.z*objectPhotoTexel(q.xy/scale+vec2(.33,.69),stone);
 return value;
}
float objectPhotoSignal(vec3 q,vec3 w,float tag,float footprint){
 bool stone=tag>=20.&&tag!=24.;
 float scale=tag==8.?1.:tag==14.?4.:tag==16.?4.:tag==18.?2.:tag==26.?2.:.5;
 if(tag==8.)q.y*=.5; // long grain follows a vertical trunk and limbs
 vec4 value;
 if(tag==26.){
  float broad=smoothstep(.055,.40,footprint);
  if(broad>.999)value=objectPhotoProjection(q,w,8.,true);
  else{value=objectPhotoProjection(q,w,scale,true);if(broad>.001)value=mix(value,objectPhotoProjection(q,w,8.,true),broad);}
 }else{
  float broad=tag!=8.?smoothstep(.09,.75,footprint):0.;
  if(broad>.999)value=objectPhotoProjection(q,w,scale*4.,stone);
  else{value=objectPhotoProjection(q,w,scale,stone);if(broad>.001)value=mix(value,objectPhotoProjection(q,w,scale*4.,stone),broad);}
 }
 vec4 channels=tag==8.?vec4(1,0,0,0):tag==14.?vec4(0,0,1,0):tag==16.?vec4(0,0,0,1):
  tag==18.?vec4(0,1,0,0):tag==20.?vec4(.66,0,.34,0):vec4(1,0,0,0);
 return dot(value-vec4(128./255.),channels);
}
// Equipment material functions.
// Material-specific equipment maps, in local space on every rigid moving
// object. One packed texel provides all four material channels.
vec4 equipmentProjection(vec3 q,vec3 w,float scale){
 vec4 value=vec4(0.);
 if(w.x>0.)value+=w.x*texture2D(equipmentMaterials,q.zy/scale+vec2(.17,.41));
 if(w.y>0.)value+=w.y*texture2D(equipmentMaterials,q.xz/scale+vec2(.51,.13));
 if(w.z>0.)value+=w.z*texture2D(equipmentMaterials,q.xy/scale+vec2(.33,.69));
 return value;
}
float equipmentSignal(vec3 q,vec3 w,float tag,float footprint){
 float scale=tag==30.?1.2:tag==32.?2.5:tag==34.?.19:.55;
 float broad=tag<34.?smoothstep(.08,.65,footprint):0.;
 vec4 value;
 if(broad>.999)value=equipmentProjection(q,w,scale*4.);
 else{value=equipmentProjection(q,w,scale);if(broad>.001)value=mix(value,equipmentProjection(q,w,scale*4.),broad);}
 vec4 channel=tag==30.?vec4(1,0,0,0):tag==32.?vec4(0,1,0,0):tag==34.?vec4(0,0,1,0):vec4(0,0,0,1);
 return dot(value-vec4(128./255.),channel);
}
// Small controls and narrow framing were previously sampling maps intended
// for whole building walls or ship hulls. Use actual centimetre-scale grain
// for buttons/knobs and decimetre-scale finish for joinery/painted trim.
float fixtureSignal(vec3 q,vec3 w,float tag,float footprint){
 float scale=tag==42.?.055:tag==44.?.19:tag==46.?.48:.55;
 float broad=tag>=46.?smoothstep(.025,.45,footprint):0.;
 vec4 value;
 if(tag==46.){
  if(broad>.999)value=objectPhotoProjection(q,w,scale*4.,false);
  else{value=objectPhotoProjection(q,w,scale,false);if(broad>.001)value=mix(value,objectPhotoProjection(q,w,scale*4.,false),broad);}
  return value.g-128./255.;
 }
 if(broad>.999)value=equipmentProjection(q,w,scale*4.);
 else{value=equipmentProjection(q,w,scale);if(broad>.001)value=mix(value,equipmentProjection(q,w,scale*4.),broad);}
 return (tag==42.?value.b:tag==44.?value.r:value.g)-128./255.;
}
// Surface gradient in world space: reconstruct a small normal perturbation
// from screen derivatives of the *existing* procedural height samples.
// The determinant handles reversed screen winding; cap slopes at silhouettes.
vec3 terrainBumpNormal(vec3 dx,vec3 dy,vec3 normal,vec2 dh){
 vec3 rx=cross(dy,normal),ry=cross(normal,dx);
 float det=dot(dx,rx);
 if(abs(det)<1.e-12)return normal;
 vec3 gradient=(rx*dh.x+ry*dh.y)/det;
 gradient*=min(1.,.68*inversesqrt(max(dot(gradient,gradient),1.e-12)));
 return normalize(normal-gradient);
}
float terrainBumpFade(float meters,float footprint){
 return (1.-smoothstep(280.,1900.,meters))*(1.-smoothstep(.8,5.,footprint));
}
// Soft occlusion falls off outside a rectangular foundation;
 // squared distances avoid a square root on each terrain pixel.
float foundationAO(vec2 delta,vec2 halfSize){
 vec2 gap=max(abs(delta)-halfSize,vec2(0.));
 return 1.-smoothstep(.04,9.,dot(gap,gap));
}
float cavityAO(float noiseValue){return 1.-smoothstep(-.40,-.04,noiseValue);}
// Bounded analytical projected shadow: sweep an approximate footprint
// opposite the sun, with a broader penumbra near the far end.
vec2 shadowReach(vec3 sun,float height){
 vec2 shift=-sun.xz*(height/max(.16,sun.y));
 return shift*min(1.,36.*inversesqrt(max(dot(shift,shift),.0001)));
}
float sweptShadow(vec2 p,vec2 shift,vec2 halfSize,float roundness,float start){
 // All penumbras remain inside this swept footprint plus the maximum
 // softness (.38 + .035 * 36 = 1.64 m). Reject away from nearby casters
 // before the segment projection and circular-distance square root.
 vec2 bound=halfSize+abs(shift)*.5+vec2(1.65);
 if(any(greaterThan(abs(p-.5*shift),bound)))return 0.;
 float along=clamp(dot(p,shift)/max(dot(shift,shift),.0001),start,1.);
 vec2 delta=p-shift*along;
 float softness=.38+.035*length(shift)*along;
 vec2 gap=max(abs(delta)-halfSize,vec2(0.));
 float circleGap=roundness>.5?max(0.,length(delta)-halfSize.x):0.;
 float dist2=roundness>.5?circleGap*circleGap:dot(gap,gap);
 return 1.-smoothstep(.01,softness*softness,dist2);
}
float shadowSunAmount(float phase,float light,float haze){
 return smoothstep(.015,.19,sin((phase-.25)*6.283185307))*light*(1.-.84*haze);
}
// Compact roughness/metalness approximation using the existing face
// normal; no per-material shader, textures, cubemap or new draw call.
// Lamps/printed graphics, matte wood/plaster, cloth and vegetation keep
// the inexpensive diffuse path.
vec2 finishRoughMetal(float tag){
 if(tag==24.)return vec2(.16,0.); // clear/tinted glazing
 if(tag==30.||tag==44.)return vec2(.36,.78); // exposed/aged metal
 if(tag==32.||tag==48.)return vec2(.58,.08); // painted metal/framing
 return vec2(.86,0.); // molded control/rubber finish
}
vec3 finishDirectSheen(vec3 tint,vec2 finish,float nh,float nv,float nl){
 float rough=finish.x,metal=finish.y;
 float edge=1.-clamp(nv,0.,1.);
 vec3 f0=mix(vec3(.04),clamp(tint,0.,1.),metal);
 vec3 fresnel=mix(f0,vec3(1.),edge*edge*edge*.35);
 float exponent=mix(84.,9.,rough);
 float strength=pow(max(.0,nh),exponent)*max(0.,nl)*(.64-.22*rough);
 return min(vec3(.19),fresnel*strength);
}
// Procedural leaflets on a diamond-shaped spray. The stem stays intact;
// subpixel leaf gaps gradually become a solid silhouette.
float leafCutout(vec2 uv,float footprint){
 float x=abs(uv.x*2.-1.);
 float taper=max(.14,1.-abs(uv.y*2.-1.)*.78);
 float side=x/taper;
 float row=fract(uv.y*4.5+step(.5,uv.x)*.5)-.5;
 vec2 leaf=vec2((side-.43)*2.12,(row+side*.23)*2.65);
 float lobes=1.-smoothstep(.76,1.12,dot(leaf,leaf));
 float stem=1.-smoothstep(.035,.095,x);
 float envelope=1.-smoothstep(.85,1.04,side);
 return mix(max(lobes,stem)*envelope,envelope,smoothstep(.045,.16,footprint));
}
float mist(vec2 p,float y){float weather=n(p/18000.+vec2(13.,81.));float patch=smoothstep(.31,.67,weather)*smoothstep(.18,.57,n(p/6300.+vec2(5.,17.)));float ceiling=400.+1750.*n(p/11000.+vec2(19.,23.));float low=exp(-max(y-100.,0.)/max(160.,ceiling*.48));float yNorm=(y-ceiling)/(160.+ceiling*.22);float layer=exp(-yNorm*yNorm);return patch*(.000092*low+.000060*layer);}
// Low-cost aerial perspective: analytic single scattering with an approximate
// sun-projected cloud-deck optical-depth sample only in the high-quality path.
vec3 volumeInscatter(float rangeM,float fogAmount,float alignment,float sunY,float sunlight,float haze,float veil,float low,float transmission){
 float phase=pow(alignment,5.)*.42+pow(alignment,15.)*.58;
 float path=smoothstep(65.,650.,rangeM)*fogAmount*(1.-smoothstep(.86,.998,fogAmount));
 float lit=phase*path*sunlight*(.58+.42*haze)*(.44+.56*low)*(1.-veil*.76)*transmission;
 vec3 hue=mix(vec3(.54,.66,.79),vec3(1.,.57,.25),1.-smoothstep(.09,.56,sunY));
 return hue*lit;
}
float lodThreshold(vec2 p){
 vec2 a=mod(floor(p),2.),b=mod(floor(p*.5),2.);
 return (4.*(2.*a.x+3.*a.y-4.*a.x*a.y)+(2.*b.x+3.*b.y-4.*b.x*b.y)+.5)/16.;
}
void main(){if(depth<.08)discard;
if(lodFade!=0.){
 float threshold=lodThreshold(gl_FragCoord.xy);
 if(lodFade>0.?threshold>=lodFade:threshold< -lodFade)discard;
}
if(underSea>.5&&waterMask>.5)discard;if(sceneryReveal<.999){vec2 p=mod(floor(gl_FragCoord.xy),4.);float threshold=mod(p.x*2.+p.y*3.+mod(p.x+p.y,2.)*7.,16.)/16.;if(sceneryReveal<0.?threshold< -sceneryReveal:sceneryReveal<=threshold)discard;}float d=max(depth,0.);float opticalD=d/max(1.,groundZoomFactor);
float rangeM=length(eyeDelta);float down=clamp((eye.y-altitude)/max(1.,rangeM),0.,1.);
float clearView=smoothstep(1800.,8500.,eye.y)*smoothstep(.12,.75,down);
float lowLayer=1.-smoothstep(80.,1650.,max(0.,mix(eye.y,altitude,.58)));
float dawn=1.-smoothstep(.09,.42,abs(sin((solarPhase-.25)*6.283185)));
float sceneSun=shadowSunAmount(solarPhase,dayLight,weatherHaze);
float density=mix(.000029,.000006,clearView)+.000055*weatherHaze;
density+=.000023*lowLayer*lowLayer*mix(1.,.30,clearView)+cloudVeil*.00115+.00009*dawn*(1.-clearView);
// Base haze that transmits less than 0.5% can't benefit from more noise.
// Keep the original two samples on High/Ultra and one on Balanced.
if(d>90.&&qualityFX>.5&&underSea<.5&&rangeM*density<5.30){
 float a=0.,b=0.;
 if(qualityFX>1.5){a=mist(mix(eye.xz,worldXZ,.35),mix(eye.y,altitude,.35));b=mist(mix(eye.xz,worldXZ,.78),mix(eye.y,altitude,.78));}
 else {a=mist(mix(eye.xz,worldXZ,.6),mix(eye.y,altitude,.6));b=a;}
 density+=(a+b)*.5*smoothstep(90.,400.,rangeM)*mix(1.,.30,clearView);
}
float f=1.-exp(-rangeM*density);bool imported=v.r>=28.&&v.r<29.;float timber=imported?13.:(v.r>=8.&&v.r<14.?v.r:0.);
float artTag=(v.r>=14.&&v.r<28.||v.r>=30.&&v.r<50.)?2.*floor(v.r*.5):0.;
vec3 surface=v;float fragmentAlpha=effectAlpha;
if(timber>0.||artTag>0.)surface.r=mod(v.r,2.);
 // Imported materials use packed UVs and one shared cutout texture.
 if(imported){
  vec4 tex=texture2D(importedModelAtlas,foliageUV);
  if(tex.a<mix(.18,.115,smoothstep(55.,1400.,opticalD)))discard;
  surface=tex.rgb*(.86+.28*fract(v.r));

 }
bool windowPane=v.g>2.;
if(windowPane)surface.g=.714*surface.r;
vec3 baseColor=surface;
if(landPass>.5&&underSea<.5&&rangeM>22000.&&f>.998){
 ${depthWrite}
 gl_FragColor=vec4(mix(clamp(surface,0.,1.),fog,.995),effectAlpha);return;
}

if(underSea>.5)f=1.-exp(-d*.040);vec3 materialPos=vec3(detailXZ.x,altitude,detailXZ.y);vec3 objectPos=shipMode>.5?vec3(detailXZ.x,styleNormalXZ.x,detailXZ.y):materialPos;float pixelFoot=max(.004,opticalD/max(100.,groundPixels)*1.9);float cliffWeight=0.;float landLight=1.;vec3 stableNormal=normalize(vec3(styleNormalXZ.x,sqrt(max(.0001,1.-dot(styleNormalXZ,styleNormalXZ))),styleNormalXZ.y));
vec3 terrainWeights=landPass>.5?terrainProjectionWeights(stableNormal):vec3(0.);
if(landPass>.5&&groundTextures>.5){
 cliffWeight=1.-smoothstep(.30,.78,abs(stableNormal.y));
 landLight=mix(1.,.90,groundMaterial*dayLight)+groundMaterial*sceneSun*(-.13+.37*max(0.,dot(stableNormal,sunDir)));
}
vec3 photoDx=vec3(0.),photoDy=vec3(0.);
${derivatives?`photoDx=dFdx(materialPos);photoDy=dFdy(materialPos);
vec3 landDx=vec3(0.),landDy=vec3(0.),landNormal=stableNormal;float bumpHeight=0.,bumpWeight=0.;
if(landPass>.5&&groundTextures>.5){landDx=dFdx(eyeDelta);landDy=dFdy(eyeDelta);pixelFoot=max(.004,max(length(landDx),length(landDy)));}`:''}if(surfaceDetail>.5&&d<6500.&&(groundMaterial>.001||waterMask>.05||d>150.)){float nearFade=1.-smoothstep(700.,6500.,d);if(waterMask>.25){vec2 q=mod(detailXZ,8192.);float wave=sin(q.x*.022+q.y*.013+worldTime*.7)*sin(q.y*.047-q.x*.021-worldTime*.4);surface+=vec3(.012,.019,.023)*wave*nearFade*waterMask;}else if(altitude>0.&&!(landPass>.5&&groundTextures>.5&&waterMask<.05&&underSea<.5)){vec2 q=mod(detailXZ,8192.);float grain=n(q/9.);surface*=1.+(grain-.5)*.11*nearFade;}}// Landscape, regional patches and mineral-scale detail share the same
 // world-space lattice at every LOD and flight/ground transition.
 if(landPass>.5&&groundTextures>.5&&waterMask<.05&&altitude>.02&&underSea<.5){
  float coverage=(1.-smoothstep(11000.,30000.,rangeM))*(1.-smoothstep(.88,.995,f));
  if(coverage>.001){
   vec3 texPos=mod(materialPos,8192.);
   vec2 q=texPos.xz;
   float footprint=pixelFoot;
   float steep=cliffWeight;
   float green=smoothstep(.015,.16,baseColor.g-baseColor.r)*(1.-steep);
   float sand=smoothstep(.025,.20,baseColor.r-baseColor.b)*(1.-green)*(1.-steep);
   float rock=max(steep,1.-max(green,sand));
   // Large variations aren't multiplied by the near-ground material reveal.
   float macroFade=terrainBand(512.,footprint);
   vec3 macroPos=mod(vec3(worldXZ.x,altitude,worldXZ.y),65536.);
   float macro=macroFade>.001?(terrainProjected(macroPos,512.,65536.,terrainWeights)-.5)*macroFade:0.;
   float midFade=terrainBand(64.,footprint);
   float mid=midFade>.001?(terrainProjected(texPos+vec3(116.,25.,332.),64.,8192.,terrainWeights)-.5)*midFade:0.;
   // Bridge the flight-distance gap between 64 m and 512 m detail.
   // The extra octave only runs as the 64 m layer begins to disappear.
   float regionalFade=terrainBand(128.,footprint)*(1.-midFade);
   float regional=regionalFade>.001?(terrainProjected(texPos+vec3(412.,73.,244.),128.,8192.,terrainWeights)-.5)*regionalFade:0.;
   float fieldFade=terrainBand(16.,footprint);
   float field=0.;
   if(fieldFade>.001)field=(terrainProjected(texPos+vec3(48.,61.,92.),16.,8192.,terrainWeights)-.5)*fieldFade;
   float relief=macro*.22+regional*.28+mid*.29+field*.28;
   float occlusion=0.;
   if(terrainMaterialsReady>.5&&dot(terrainWeights,vec3(1.))>.5){
    vec4 material=terrainPhotoWeights(baseColor,steep);
    float realDetail=terrainPhotoDetailGrad(materialPos,terrainWeights,material,footprint,photoDx,photoDy,macroPos);
    // Neutral luminance modulation preserves authored geology and biome
    // tints. Replace the costly fine noise octaves instead of stacking them.
    float contrast=dot(material,vec4(1.40,1.03,.94,.48));
    relief+=realDetail*contrast;
    if(groundTextures>1.5){
     occlusion=cavityAO(realDetail)*.09*(1.-material.a*.72);
     ${derivatives?`bumpWeight=terrainBumpFade(rangeM,footprint)*coverage;
     if(bumpWeight>.001)bumpHeight=field*.12+realDetail*mix(.065,.24,material.r);`:''}
    }
   }else if(groundTextures>1.5){
    occlusion=cavityAO(field/max(.001,fieldFade))*.065*fieldFade*(.35+.65*rock);
    ${derivatives?`bumpWeight=terrainBumpFade(rangeM,footprint)*coverage;
    // Rock has stronger relief than sand or soil.
    float bumpScale=mix(.62,1.35,rock);
    if(bumpWeight>.001)bumpHeight=field*.19*bumpScale;`:''}
    float stoneFade=terrainBand(4.,footprint);
    if(stoneFade>.001){
     float stone=terrainProjected(texPos+vec3(27.,51.,131.),4.,8192.,terrainWeights)-.5;
     float veins=1.-smoothstep(.10,.32,abs(stone));
     relief+=(stone*.35+(veins-.5)*.10*rock)*stoneFade;
     occlusion+=cavityAO(stone)*.11*stoneFade*(.35+.65*rock);
     ${derivatives?`if(bumpWeight>.001)bumpHeight+=(stone*.33+(veins-.5)*.055*rock)*stoneFade*bumpScale;`:''}
    }
    float fineFade=terrainBand(1.,footprint);
    if(fineFade>.001){
     float grain=terrainProjected(texPos+vec3(71.,29.,13.),1.,8192.,terrainWeights)-.5;
     relief+=(grain*.35+smoothstep(.18,.44,grain)*.10*rock)*fineFade;
     occlusion+=cavityAO(grain)*.065*fineFade;
     ${derivatives?`if(bumpWeight>.001)bumpHeight+=grain*.11*fineFade*bumpScale;
     // Wind-driven sand ripples, anchored to the same periodic lattice.
     // Use existing broad variation to break up straight parallel lines.
     if(bumpWeight>.001&&sand>.10){
      float rippleFade=terrainBand(.8,footprint);
      if(rippleFade>.001){
       float phase=dot(q,vec2(8192.,4096.))*(6.283185307/8192.)+field*3.4+mid*2.;
       bumpHeight+=sin(phase)*.018*sand*rippleFade;
      }
     }`:''}
    }
    float gritFade=terrainBand(.25,footprint);
    if(gritFade>.001){
     float grit=(terrainProjected(texPos,.25,8192.,terrainWeights)-.5)*gritFade;
     relief+=grit*.28;
     ${derivatives?`if(bumpWeight>.001)bumpHeight+=grit*.035*bumpScale;`:''}
    }
    float microFade=terrainBand(.0625,footprint);
    if(groundTextures>2.5&&microFade>.001){
     float micro=(terrainProjected(texPos+vec3(37.,8.,17.),.0625,8192.,terrainWeights)-.5)*microFade;
     relief+=micro*.24;
     ${derivatives?`if(bumpWeight>.001)bumpHeight+=micro*.008*bumpScale;`:''}
    }
   }
   vec3 hue=mix(vec3(.065,.045,.024),vec3(.017,.077,.022),green);
   hue=mix(hue,vec3(.074,.070,.062),rock);
   // Broad color variation on forest floors, dry sand and exposed stone.
   surface=clamp(surface*(1.+relief*coverage)+hue*(macro*.8+regional*.55+mid*.65+field*.45)*coverage,0.,1.);
   surface*=1.-min(.22,occlusion)*coverage;
  }
 }
 ${derivatives?`
 // Derivatives are taken outside the per-fragment detail branches. Do not
 // perturb water, architecture, or the existing geometry and collision.
 if(landPass>.5&&groundTextures>1.5&&underSea<.5){
  vec2 dh=vec2(dFdx(bumpHeight),dFdy(bumpHeight));
  if(bumpWeight>.001&&waterMask<.05){
   vec3 bumped=terrainBumpNormal(landDx,landDy,landNormal,dh);
   float direct=max(0.,dot(bumped,sunDir))-max(0.,dot(landNormal,sunDir));
   float intensity=bumpWeight*sceneSun;
   surface*=1.+clamp(direct,-.32,.32)*.66*intensity;
  }
 }`:''}
 if(artTag==0.&&timber==0.&&groundTextures>.5&&groundMaterial>.001&&(altitude>.02||underSea>.5)&&waterMask<.25&&opticalD<4500.&&!(landPass>.5&&waterMask<.05&&underSea<.5)){
vec3 q=mod(materialPos,8192.);float footprint=pixelFoot;
float wide=gn3(q*.125,1024.);float patch=gn3(q*.5,4096.);float fade=1.-smoothstep(800.,4500.,opticalD);
float green=smoothstep(.015,.16,v.g-v.r);float sand=smoothstep(.025,.20,v.r-v.b)*(1.-green);float rock=max(cliffWeight,1.-max(green,sand));
float relief=(wide-.5)*.32+(patch-.5)*.34*(1.-smoothstep(.35,1.5,footprint));
// Irregular mineral bedding, not vertical UV streaks. Height and both horizontal axes contribute.
if(cliffWeight>.04&&footprint<3.){float bedding=gn3(vec3(q.x*.16,q.y*.40,q.z*.16),1024.);relief+=(bedding-.5)*.24*cliffWeight*(1.-smoothstep(.5,3.,footprint));}
if(groundTextures>1.5&&footprint<.65){float grit=gn3(q*2.,16384.);float stones=smoothstep(.66,.9,grit);relief+=((grit-.5)*.38+stones*.12)*(1.-smoothstep(.10,.65,footprint));}
if(groundTextures>1.5&&footprint<.14){float fine=gn3(q*8.,65536.);relief+=(fine-.5)*.32*(1.-smoothstep(.025,.14,footprint));}
if(groundTextures>2.5&&footprint<.045){float micro=gn3(q*32.,262144.);relief+=(micro-.5)*.25*(1.-smoothstep(.008,.045,footprint));}
vec3 mineral=mix(vec3(.065,.047,.026),vec3(.023,.064,.018),green);mineral=mix(mineral,vec3(.075,.069,.060),rock);surface=clamp(surface*(1.+relief*fade*groundMaterial)+mineral*(patch-.5)*fade*groundMaterial,0.,1.);
}
// Genuine static surface textures on existing material IDs. Shape, color,
// alpha masks and physics are untouched; no extra material draw calls.
bool staticPhoto=false;
if(landPass<.5&&waterMask<.05&&groundTextures>.5&&opticalD<(groundTextures>1.5?2400.:1200.)&&
 ((artTag>0.&&artTag<28.&&artTag!=24.)||(timber>0.&&timber<9.))){
 float tag=timber>0.&&timber<9.?8.:artTag;
 bool stone=tag>=20.&&tag!=24.;
 if(stone?terrainMaterialsReady>.5:objectMaterialsReady>.5){
  ${derivatives?`vec3 dx=dFdx(objectPos),dy=dFdy(objectPos),normal=cross(dx,dy);
  float lengthN=length(normal);
  vec3 w=lengthN>.0000001?terrainProjectionWeights(normal/lengthN):vec3(0.,1.,0.);
  float objectFoot=max(.001,max(length(dx),length(dy)));`:`vec3 w=vec3(0.,1.,0.);float objectFoot=pixelFoot;`}
  float reach=groundTextures>1.5?2400.:1200.;
  float fade=tag==8.?1.-smoothstep(70.,400.,opticalD):1.-smoothstep(reach*.38,reach,opticalD);
  fade*=1.-smoothstep(1.2,6.,objectFoot);
  if(fade>.001){
   float signal=objectPhotoSignal(objectPos,w,tag,objectFoot);
   float contrast=tag==8.?1.48:tag==26.?1.35:tag==16.?1.18:tag==18.?1.20:tag==22.?.32:tag==14.?.95:.70;
   surface=clamp(surface*(1.+signal*contrast*fade),0.,1.);
   staticPhoto=true;
  }
 }
}
// Tagged architecture stays rigid; material grain is world-anchored and
// fades before its seams/grain become sub-pixel. No extra geometry or assets.
if(!staticPhoto&&artTag>0.&&artTag<28.&&groundTextures>1.5&&opticalD<420.){
 vec3 q=mod(objectPos,8192.);
 float rangeFade=1.-smoothstep(artTag>=20.&&artTag<=22.?110.:48.,artTag>=20.&&artTag<=22.?420.:185.,opticalD);
 float fineFade=1.-smoothstep(.075,.48,pixelFoot);
 if(rangeFade>.001){
  vec2 wall=vec2(q.x+q.z*.97,q.y);
  if(artTag==14.){
   float plaster=n(wall*.80);
   surface*=1.+(plaster-.5)*.16*rangeFade;
   if(fineFade>.01&&groundTextures>1.5)surface*=1.+(n(wall*9.)-.5)*.11*fineFade*rangeFade;
  }else if(artTag==16.){
   float seam=1.-smoothstep(.025,.085,abs(fract(q.x*1.15)-.5));
   float panel=n(q.xz*.20);
   surface*=1.+rangeFade*((panel-.5)*.18-seam*.16*fineFade);
  }else if(artTag==18.){
   float plank=1.-smoothstep(.025,.10,abs(fract(q.y*2.2)-.5));
   float grain=n(wall*vec2(6.8,.8));
   surface*=1.+rangeFade*((grain-.5)*.24*fineFade-.17*plank*fineFade);
  }else if(artTag==20.||artTag==22.){
   vec2 xy=q.xz;
   float worn=n(xy*.24), grit=fineFade>.01?n(xy*(artTag==22.?5.1:2.5)):.5;
   float amount=artTag==22.?.13:.28;
   surface*=1.+rangeFade*((worn-.5)*amount+(grit-.5)*amount*fineFade);
  }else if(artTag==24.&&!windowPane){
   // Devices without fragment derivatives retain a small sky tint. The
   // normal-aware path below handles glazing and direct glints once.
   ${derivatives?'':`float skyReflect=clamp(.5+.5*normalize(eyeDelta).y,0.,1.);
   vec3 skyGlass=mix(vec3(.15,.23,.28),vec3(.48,.67,.74),skyReflect)*(.40+.60*dayLight);
   surface=mix(surface,skyGlass,.20*rangeFade);`}
  }else if(artTag==26.){
   float strata=1.-smoothstep(.022,.085,abs(fract(q.y*1.35+.10*n(wall*.3))-.5));
   float stone=n(wall*1.2);
   surface*=1.+rangeFade*((stone-.5)*.22-.13*strata*fineFade);
  }
 }
}
// Moving vehicles, equipment, cloth and animal materials. p.y was
// passed through the terrain-style varying in shipMode; local XYZ remains
// stable while a wheel spins, a ship rolls or an instrument is rotated.
if(landPass<.5&&artTag>=30.&&groundTextures>.5&&waterMask<.05&&opticalD<(groundTextures>1.5?1800.:900.)){
 vec3 local=objectPos;
 ${derivatives?`vec3 dx=dFdx(local),dy=dFdy(local),nn=cross(dx,dy);
 vec3 ow=length(nn)>.0000001?terrainProjectionWeights(normalize(nn)):vec3(0.,1.,0.);
 float op=max(.001,max(length(dx),length(dy)));`:`vec3 ow=vec3(0.,1.,0.);float op=pixelFoot;`}
 float reach=groundTextures>1.5?1800.:900.;
 float fade=(artTag<34.||artTag>=46.)?1.-smoothstep(reach*.35,reach,opticalD):artTag==42.?1.-smoothstep(8.,40.,opticalD):1.-smoothstep(35.,180.,opticalD);
 fade*=1.-smoothstep(1.,4.,op);
 if(fade>.001){
  float signal=0.;
  if(artTag>=42.){
   bool ready=artTag==46.?objectMaterialsReady>.5:equipmentMaterialsReady>.5;
   float detailFade=artTag==42.?1.-smoothstep(.011,.060,op):artTag==44.?1.-smoothstep(.035,.22,op):1.;
   signal=ready?fixtureSignal(local,ow,artTag,op):(n(local.xz*45.+local.y*17.)-.5)*.23;
   float contrast=artTag==42.?1.35:artTag==44.?1.18:artTag==46.?1.38:1.13;
   surface*=1.+signal*contrast*fade*detailFade;
   if(artTag==42.||artTag==44.)surface+=vec3(max(0.,signal)*.025)*fade*detailFade;
  }else if(artTag<38.){
   signal=equipmentMaterialsReady>.5?equipmentSignal(local,ow,artTag,op):(n(local.xz*8.+local.y*3.)-.5)*.20;
   float contrast=artTag==30.?1.20:artTag==32.?.90:artTag==34.?1.25:1.12;
   surface*=1.+signal*contrast*fade;
   if(artTag==30.||artTag==32.){
    // Restrained highlight variation leaves paint colours intact.
    surface+=vec3(max(0.,signal)*.04)*dayLight*fade;
   }
  }else if(artTag==38.){
   // Directional short fur/feather grain, not a fabric photograph.
   float fine=1.-smoothstep(.015,.07,op);
   float grain=gn3(local*vec3(48.,22.,48.),8192.);
   float patches=gn3(local*vec3(9.,4.,9.),8192.);
   surface*=1.+fade*((patches-.5)*.15+(grain-.5)*.30*fine);
  }else{
   float fine=1.-smoothstep(.008,.05,op);
   float scales=gn3(local*vec3(42.,35.,42.),8192.);
   surface*=1.+fade*(scales-.5)*.24*fine;
  }
 }
}
// Actual leaf/grass luminance detail also covers the formerly plain shrub,
// fern, reed and grass geometry, and extends to tree crowns in low flight.
// Native alpha masks and imported foliage textures remain authoritative.
if(landPass<.5&&timber>=9.&&timber<13.&&groundTextures>.5&&terrainMaterialsReady>.5&&opticalD<720.&&underSea<.5){
 ${derivatives?`vec3 dn=cross(dFdx(eyeDelta),dFdy(eyeDelta));
 vec3 pw=length(dn)>.0000001?terrainProjectionWeights(normalize(dn)):vec3(0.,1.,0.);
 float pf=max(.001,max(length(dFdx(eyeDelta)),length(dFdy(eyeDelta))));`:`vec3 pw=vec3(0.,1.,0.);float pf=pixelFoot;`}
 float broad=smoothstep(.025,.28,pf);
 float grain=objectPhotoProjection(materialPos,pw,broad>.999?4.:.5,true).g;
 if(broad>.001&&broad<.999)grain=mix(grain,objectPhotoProjection(materialPos,pw,4.,true).g,broad);
 float fade=1.-smoothstep(130.,720.,opticalD);
 surface*=1.+(grain-128./255.)*.95*fade;
}
// Alpha-test leaf cards before evaluating expensive material shading.
 // Far-away trees use geometric silhouettes; no blending or sorting.
 if(timber>11.&&timber<13.&&foliageUV.x>=0.&&groundTextures>1.5&&opticalD<180.){
  float uvFoot=${derivatives?`max(fwidth(foliageUV.x),fwidth(foliageUV.y))`:`opticalD/max(100.,groundPixels)*.45`};
  float mask=leafCutout(foliageUV,uvFoot);
  if(mix(mask,1.,smoothstep(85.,180.,opticalD))<.45)discard;
 }
if(timber>0.&&timber<13.&&opticalD<165.&&groundTextures>.5){
 vec3 woodPos=mod(materialPos,2048.);
 float closeUp=1.-smoothstep(42.,165.,opticalD);
 float ultra=step(2.5,groundTextures);
 if(timber<9.&&!staticPhoto){
  // Bark furrows stretch along the trunk with irregular cross breaks.
  vec3 uvw=woodPos*vec3(7.,.85,7.);
  float grain=gn3(uvw,16384.);
  float cracks=1.-smoothstep(.23,.42,grain);
  float bark=(grain-.48)*.43-cracks*.29;
  if(ultra>.5&&opticalD<29.){
   float detail=gn3(uvw*vec3(4.,6.,4.),65536.);
   bark+=((detail-.5)*.41-.15*smoothstep(.70,.86,detail))*(1.-smoothstep(10.,29.,opticalD));
  }
  surface*=1.+bark*closeUp;
 }else if(timber>=9.){
  float clusters=gn3(woodPos*2.,4096.);
  float speckle=gn3(woodPos*7.,16384.);
  float pattern=mix(clusters,speckle,.48);
  if(ultra>.5&&opticalD<36.){
   float leaves=gn3(woodPos*vec3(22.,34.,22.),131072.);
   pattern=mix(pattern,leaves,.50*(1.-smoothstep(13.,36.,opticalD)));
  }
  if(timber>11.&&foliageUV.x<0.&&pattern<.42*closeUp)discard;
  surface*=1.+closeUp*((pattern-.5)*1.12+.13*smoothstep(.56,.71,speckle));
  if(groundTextures>1.5)surface*=1.-.13*cavityAO(clusters-.5)*closeUp;
  float backlight=max(0.,dot(normalize(eyeDelta),sunDir));
  surface+=vec3(.094,.101,.027)*backlight*backlight*sceneSun*closeUp*clusters;
 }
}
if(waterMask<-.5){
  // Cascading water has coherent downward streaks at two scales. Keep
  // contrast gentle; broad ribbons should read as water, not white bars.
  float broad=n(vec2(detailXZ.x*.052,altitude*.022+worldTime*1.15));
  float threads=n(vec2(detailXZ.x*.23+(broad-.5)*.28,altitude*.065+worldTime*3.3));
  if(foliageUV.x>.5){
   float mottled=.72+.28*threads;
   surface=mix(v,vec3(.79,.87,.86),.35*broad);
   fragmentAlpha*=waterEdge*mottled*.69;
   if(fragmentAlpha<.006)discard;
  }else{
   surface=mix(v,vec3(.82,.90,.90),.18+.22*broad+.14*threads);
   surface*=.91+.14*threads;
  }
 }
 if(waterMask>.05){float wet=smoothstep(.12,.82,waterMask);vec2 q=mod(detailXZ,8192.);float distFade=1.-smoothstep(120.,1800.,opticalD);float ripple=0.;
 // Advect wave crests and foam with the decoded world-space flow map.
 // Use the same displacement in every band; the original lake/ocean waves
 // remain exact for a zero current. Periodic q keeps tile boundaries clean.
 vec2 current=foliageUV;
 float currentWeight=smoothstep(.06,.26,length(current));
 // Bound displacement on a repeating phase, cross-fading into the
 // next phase only for the final two seconds. This prevents indefinite
 // stretching where neighbouring water vertices carry different currents.
 float phase=mod(worldTime,12.);
 float wrap=dot(current,current)>.000001?smoothstep(10.,12.,phase):0.;
 vec2 wave=(q-current*phase*2.5)*(6.283185307/8192.);
 vec2 nextWave=wave+current*(30.*6.283185307/8192.);
 // Keep the uniform global wind clock, reducing drift only during the
 // bounded phase, so spatially varying flow never magnifies over time.
 float windClock=worldTime-currentWeight*phase*.965;
 float nextClock=windClock+currentWeight*12.*.965;
 float micro=0.;vec2 rippleSlope=vec2(0.);
 bool reflective=qualityFX>.5&&groundTextures>1.5&&underSea<.5;
 if(distFade>.001&&pixelFoot<2.2){
  vec3 rip=waterRipple(wave,windClock,reflective);
  if(wrap>.001)rip=mix(rip,waterRipple(nextWave,nextClock,reflective),wrap);
  ripple=rip.x;
  rippleSlope=rip.yz*(1.-smoothstep(.25,2.2,pixelFoot));
  if(qualityFX>.5&&pixelFoot<.75){
   micro=sin(dot(wave,vec2(2371.,1847.))+windClock*1.91);
   if(wrap>.001)micro=mix(micro,sin(dot(nextWave,vec2(2371.,1847.))+nextClock*1.91),wrap);
   micro*=1.-smoothstep(.15,.75,pixelFoot);
  }
 }float viewUp=abs(altitude-eye.y)/max(1.,length(eyeDelta));float skyMix=pow(1.-clamp(viewUp,0.,1.),3.);vec3 liquid=mix(surface,mix(vec3(.12,.22,.31),vec3(.47,.66,.78),dayLight),skyMix*.60);liquid+=vec3(.025,.039,.044)*(ripple+.18*micro)*distFade*(1.-smoothstep(.25,2.2,pixelFoot));liquid=mix(liquid,liquid*vec3(.84,.94,.92),.12*(1.-skyMix));// Broad swell lighting remains visible on the fast preset.
 float facing=dot(swell.xy,eyeDelta.xz)/max(1.,length(eyeDelta));
 float waterSun=sceneSun;
 float swellLight=dot(swell.xy,sunDir.xz)*waterSun+(1.35*facing+.047*swell.z)*dayLight;
 liquid+=vec3(.37,.55,.61)*swellLight;
 float crest=smoothstep(1.38,2.25,swell.z+.22*ripple);
 liquid=mix(liquid,vec3(.66,.82,.87)*dayLight,crest*(.12+.34*weatherHaze));
 if(qualityFX>.5&&!reflective&&distFade>.01){
  float glint=max(0.,dot(reflect(normalize(eyeDelta),normalize(vec3(swell.x,1.,swell.y))),sunDir)+ripple*.024);
  liquid+=vec3(.23,.20,.14)*smoothstep(.935,1.02,glint)*waterSun*distFade;
 }
 if(reflective&&distFade>.005){
   // Reflect the sky gradient and sun across animated wave normals.
   vec3 incoming=normalize(eyeDelta);
   float fineWave=groundTextures>2.5?micro:0.;
   vec3 normal=normalize(vec3(swell.x+.060*rippleSlope.x+.018*fineWave,1.,swell.y+.060*rippleSlope.y+.014*fineWave*distFade));
   vec3 reflected=reflect(incoming,normal);
   float skyHeight=sqrt(clamp(reflected.y,0.,1.));
   vec3 skyTint=mix(fog,vec3(.126,.366,.578)*dayLight,skyHeight);
   float fresnel=.045+.58*pow(1.-clamp(-dot(incoming,normal),0.,1.),5.);
   float horizon=pow(1.-skyHeight,3.);
   skyTint+=vec3(.28,.105,.045)*horizon*dayLight*dawn*(1.-smoothstep(.0,.44,abs(sunDir.y)));
   // Actual reflected scene, projected through the cached mirrored view.
   // Only water near the selected local plane uses it.
   if(planarInfo.y>.001&&abs(altitude-swell.z-planarInfo.x)<2.5){
    vec3 rp=eyeDelta+planarOffset;
    float rz=dot(rp,planarForward);
    if(rz>.08){
     vec2 uv=vec2(dot(rp,planarRight)/planarInfo.z,dot(rp,planarUp))*planarInfo.w/rz*.5+.5;
     uv+=(rippleSlope*.006+vec2(micro*.002)+swell.xy*.14)*distFade;
     float edge=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
     if(edge>0.){
      float matchPlane=1.-smoothstep(.15,2.5,abs(altitude-swell.z-planarInfo.x));
      float strength=planarInfo.y*matchPlane*smoothstep(0.,.065,edge)*(1.-.55*weatherHaze);
      skyTint=mix(skyTint,texture2D(planarTexture,uv).rgb,strength);
     }
    }
   }
   liquid=mix(liquid,skyTint,fresnel*distFade);
   float flare=clamp(dot(reflected,sunDir),0.,1.);
   liquid+=mix(vec3(.48,.47,.36),vec3(.70,.37,.16),dawn)*pow(flare,mix(groundTextures>2.5?140.:90.,40.,weatherHaze))*waterSun*distFade;
  }
 float foam=smoothstep(.39,.75,v.r)*smoothstep(.28,.72,v.g);
 if(qualityFX>.5&&distFade>.01&&(foam>.01||waterEdge>.01)){
  float streak=.5+.5*sin(dot(wave,vec2(1186.,1786.))-windClock*2.6);
  float breakup=.5+.5*sin(dot(wave,vec2(391.,-641.))+windClock*.91);
  if(wrap>.001){
   streak=mix(streak,.5+.5*sin(dot(nextWave,vec2(1186.,1786.))-nextClock*2.6),wrap);
   breakup=mix(breakup,.5+.5*sin(dot(nextWave,vec2(391.,-641.))+nextClock*.91),wrap);
  }
  float shore=smoothstep(.16,.80,waterEdge)*(.34+.66*smoothstep(.22,.72,streak*breakup));
  float whitecap=foam*streak*.32;
  liquid=mix(liquid,mix(vec3(.64,.73,.72),vec3(.90,.95,.94),dayLight),min(.70,shore*.58+whitecap)*distFade);
 }
 surface=mix(surface,liquid,wet);}${depthWrite}
 surface*=mix(vec3(1.),vec3(1.12,1.015,.94),dawn*dayLight);

 ${derivatives?`
 if(landPass>.5&&qualityFX>.5&&groundMaterial<.999){
  vec3 normal=cross(dFdx(eyeDelta),dFdy(eyeDelta));
  normal*=inversesqrt(max(.00000001,dot(normal,normal)));
  if(normal.y<0.)normal=-normal;
  float light=dot(normal,sunDir);
  float hill=smoothstep(.012,.4,1.-normal.y);
  float strength=(1.-groundMaterial)*sceneSun*(1.-smoothstep(7500.,43000.,d));
  float slopeLight=(light-sunDir.y)*.21*strength;
  vec3 cool=vec3(.73,.85,1.)*(.036*hill*(1.-smoothstep(.02,.57,light)));
  float golden=dawn*dayLight*(1.-weatherHaze)*hill;
  vec3 directional=mix(vec3(.90,.96,1.12),vec3(1.19,1.055,.86),smoothstep(-.04,.67,light));
  surface=(surface*(1.+slopeLight)+cool*strength)*mix(vec3(1.),directional,golden*.72);
 }`:''}
 // Face normals from the camera-relative position follow moving meshes.
 // Terrain and water have their own light models.
 if(landPass<.5&&underSea<.5&&waterMask<.05&&timber<.5){
  // The solar direction is deliberately clamped for projected shadows,
  // but its daylight contribution must vanish below the actual horizon.
  float sunWeight=sceneSun;
  vec3 skyFill=mix(vec3(.90,.97,1.10),vec3(.97,1.,1.05),dayLight);skyFill*=mix(vec3(1.),vec3(.91,.96,1.12),dawn*dayLight*.55);
  vec3 keyTint=mix(vec3(1.,.98,.91),vec3(1.16,.77,.45),dawn);
  ${derivatives?`
  vec3 face=cross(dFdx(eyeDelta),dFdy(eyeDelta));
  face*=inversesqrt(max(dot(face,face),1.e-12));
  vec3 viewDir=-eyeDelta/max(.08,rangeM);
  if(dot(face,viewDir)<0.)face=-face;
  float key=max(0.,dot(face,sunDir));
  float skyAccess=.5+.5*face.y;
  float nv=clamp(dot(face,viewDir),0.,1.);
  float edge=1.-nv;
  float rim=edge*edge*edge*(1.-.94*skyAccess*skyAccess)*(1.-smoothstep(180.,1600.,rangeM));
  // Keep shaded faces legible under sky fill, with less artificial rim
  // wash. The direct term has the same bounded peak as before.
  surface*=skyFill*(.75+.15*skyAccess)+keyTint*(.30*key*sunWeight);
  surface+=rim*.023*skyFill;
  if(artTag==24.&&!windowPane&&groundTextures>.5){
   vec3 reflected=reflect(-viewDir,face);
   float skyReflect=smoothstep(-.18,.75,reflected.y);
   vec3 skyGlass=mix(vec3(.17,.23,.29),vec3(.50,.69,.82),skyReflect)*(.40+.60*dayLight);
   float glassFresnel=.10+.43*edge*edge*edge;
   surface=mix(surface,skyGlass,glassFresnel*(1.-smoothstep(50.,280.,opticalD)));
  }
  // Only shiny materials at resolvable ranges pay for a single normalized
  // half-vector and specular lobe. Low uses the original diffuse path.
  if(qualityFX>.5&&groundTextures>.5&&sunWeight>.01&&key>.001&&opticalD<300.&&
      (artTag==24.||artTag==30.||artTag==32.||artTag==42.||artTag==44.||artTag==48.)){
   vec3 halfVector=viewDir+sunDir;
   halfVector*=inversesqrt(max(.0001,dot(halfVector,halfVector)));
   vec2 finish=finishRoughMetal(artTag);
   surface+=finishDirectSheen(baseColor,finish,dot(face,halfVector),nv,key)*keyTint*sunWeight*(1.-smoothstep(75.,300.,opticalD));
  }
  `:`
  surface*=skyFill*.91+keyTint*.16*sunWeight;
  `}
 }
 surface*=landLight*mix(vec3(.54,.66,.91),vec3(1.),dayLight)*(.23+.77*dayLight);surface=mix(surface,surface*surface*(3.-2.*surface),.075*dayLight);if(dawn>.05&&d>20.){
  float warm=smoothstep(.13,.85,dot(sunDir,normalize(eyeDelta)));
  surface+=vec3(.14,.068,.025)*warm*dawn*dayLight*smoothstep(20.,870.,d);
 }
 if(underSea>.5){
  // Red light attenuates first. Keep a short, soft pool of light around
  // the diver so markings remain readable at dusk and on low settings.
  float meters=max(0.,-altitude);
  vec3 transmission=exp(-meters*vec3(.095,.037,.024));
  float lamp=1.-smoothstep(1.5,9.,d);
  surface*=mix(transmission,vec3(.91,.97,.98),lamp);
  surface+=baseColor*lamp*(.22+.48*(1.-dayLight));
  if(qualityFX>.5&&d<55.){
   vec2 q=materialPos.xz*.85+vec2(.24,-.19)*worldTime;
   float l=sin(q.x+sin(1.4*q.y))+.75*sin(1.6*q.y+.6*sin(q.x-worldTime*.4));
   float line=1.-smoothstep(.0,.21,abs(l));
   surface+=vec3(.08,.15,.13)*line*dayLight*transmission.g*(1.-smoothstep(20.,55.,d));
  }
 }
 // Eight local sources handle ambient contact and soft sun-directed
 // shadows with the existing shader, no shadow-map pass or new geometry.
 if(landPass>.5&&groundMaterial>.001&&groundTextures>1.5&&waterMask<.05&&underSea<.5&&dot(eyeDelta.xz,eyeDelta.xz)<2704.){
  float contact=0.,direct=0.;
  // The shading sun vector is clamped above the horizon elsewhere; use
  // the actual solar phase here so projected shadows disappear at night.
  float directSun=sceneSun;
  for(int i=0;i<8;i++){
   vec4 t=treeShade[i];vec2 p=eyeDelta.xz-t.xy;
   if(t.z>=1024.){
    float width=mod(t.z-1024.,32.);
    float height=floor((t.z-1024.)/32.)*.5;
    float halfDepth=floor(t.w)*.25;
    float weight=fract(t.w);
    if(weight>.001){
     float roundness=1.-step(.1,halfDepth);
     vec2 halfSize=vec2(width,mix(halfDepth,width,roundness));
     float base=roundness>.5?1.-smoothstep(width*width,(width+2.5)*(width+2.5),dot(p,p)):foundationAO(p,halfSize);
     contact=max(contact,weight*.32*base);
     if(directSun>.001)direct=max(direct,weight*.37*sweptShadow(p,shadowReach(sunDir,height),halfSize,roundness,0.));
    }
   }else if(t.w>.001){
    float r=max(.18,abs(t.z)),tree=step(0.,t.z);
    float radius=mix(r*1.32,max(.24,r*.07),tree);
    float base=1.-smoothstep(.08,1.,dot(p,p)/(radius*radius));
    float canopy=(1.-smoothstep(.010,.14,dot(p,p)/(r*r)))*tree;
    contact=max(contact,t.w*(.32*base+.11*canopy));
    if(directSun>.001){
     float projected;
     if(tree>.5){
      // Project the crown, not a solid rectangle from trunk to treetop.
      float crown=max(.6,r*.19);
      projected=sweptShadow(p,shadowReach(sunDir,r*.86),vec2(crown),1.,.42);
     }else projected=sweptShadow(p,shadowReach(sunDir,r*.72),vec2(r*.85),1.,0.);
     direct=max(direct,t.w*.31*projected);
    }
   }
  }
  float shade=contact*(.65+.35*dayLight)+direct*directSun*(1.-contact);
  surface*=1.-min(.60,shade)*groundMaterial*(1.-smoothstep(1764.,2704.,dot(eyeDelta.xz,eyeDelta.xz)));
 }
 if(groundMaterial>.001&&d<180.&&waterMask<.05){
 vec2 delta=eyeDelta.xz-shipShade.xy;
 float shade=shipShade.w*(1.-smoothstep(.0,1.,dot(delta,delta)/139.))*clamp(1.22-abs(eyeDelta.y-shipShade.z)*.056,0.,1.);
 delta=eyeDelta.xz-bikeShade.xy;
 vec2 local=vec2(dot(delta,bikeShade.zw),dot(delta,vec2(-bikeShade.w,bikeShade.z)));
 shade+=.35*(1.-smoothstep(.12,1.,dot(local*local,vec2(.67,5.4))));
 surface*=1.-shade*groundMaterial*(1.-smoothstep(135.,180.,d));
}
if(groundTextures>2.5&&qualityFX>1.5&&cloudShade>.5&&dayLight>.26&&d<24000.&&underSea<.5){
 // Broad, slowly drifting patches of cloud shade across both land and trees.
 vec2 patchPoint=worldXZ*.00067+vec2(-.008,.003)*worldTime;
 float cover=n(patchPoint)+.24*n(patchPoint*2.7);
 float penumbra=smoothstep(.58,.92,cover)*dayLight*(1.-smoothstep(9500.,24000.,d));
 surface*=vec3(1.)-vec3(.165,.135,.075)*penumbra;
}
if(shipLamp.w>0.0||cycleLamp.w>0.0){
 vec3 light=vec3(0.0);
 if(shipLamp.w>0.0)light+=vec3(.88,.96,1.0)*spotlight(shipLamp,shipBeam,.971,.835)*1.85;
 if(cycleLamp.w>0.0)light+=vec3(1.,.94,.81)*spotlight(cycleLamp,cycleBeam,.945,.74)*1.42;
 surface+=light*(.11+.75*min(baseColor,vec3(1.)))*(1.-.68*dayLight);
}
if(underSea<.5){
 // Tagged amber panes and hot exhaust cores retain their own radiance.
 if(windowPane)surface=mix(surface,vec3(1.,.66,.29),.88*(1.-dayLight));
 if(v.b>1.35&&v.g>1.)surface=max(surface,vec3(.38,.91,1.));
}
if(runwayLight>.5){
  surface=baseColor;
  f=min(f,.16+.62*smoothstep(2000.,19000.,d));
}
// Subtle aerial perspective: distant ridges cool toward sky color.
 // Fade the extra tint out at night, in weather and underwater; preserve
 // the existing horizon color and full fog at the far limit.
 float airDepth=(smoothstep(900.,18000.,rangeM)*(1.-smoothstep(.77,1.,f)))*dayLight*(1.-weatherHaze)*(.45+.55*(1.-down));
 vec3 aerialFog=underSea>.5?fog:mix(fog,fog*vec3(.92,1.015,1.09),airDepth*.70*(1.-dawn*.7));
 vec3 volumeLight=vec3(0.);
 if(qualityFX>.5&&underSea<.5&&runwayLight<.5&&rangeM>65.&&f>.012&&f<.998){
  float sunY=sin((solarPhase-.25)*6.283185);
  float sunlit=dayLight*smoothstep(.015,.22,sunY);
  float alignment=max(0.,dot(eyeDelta/max(1.,rangeM),sunDir));
  if(sunlit>.01&&alignment>.20){
   float transmission=1.;
   if(qualityFX>1.5&&surfaceDetail>.5&&cloudShade>.5){
    vec3 point=mix(eye,vec3(worldXZ.x,altitude,worldXZ.y),.58);
    float climb=max(0.,2300.-point.y);
    vec2 projected=point.xz+sunDir.xz*climb/max(.16,sunY);
    float cloud=smoothstep(.34,.72,n(projected*.00030+vec2(-.008,.003)*worldTime));
    transmission=mix(1.,.12+.88*(1.-cloud),clamp(climb/420.,0.,1.));
   }
   volumeLight=volumeInscatter(rangeM,f,alignment,sunY,sunlit,weatherHaze,cloudVeil,lowLayer,transmission)*(qualityFX>1.5?.42:.25);
  }
 }
 gl_FragColor=vec4(mix(surface,aerialFog,clamp(f,0.,.995))+volumeLight,fragmentAlpha);}`;function shader(t,s){let a=gl.createShader(t);gl.shaderSource(a,s);gl.compileShader(a);if(!gl.getShaderParameter(a,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(a));return a}let program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);let pa=gl.getAttribLocation(program,'p'),ca=gl.getAttribLocation(program,'color'),terrainStyleAttribute=gl.getAttribLocation(program,'terrainStyleNormal');gl.enableVertexAttribArray(pa);gl.enableVertexAttribArray(ca);const u={};for(let n of ['equipmentMaterials','equipmentMaterialsReady','objectMaterials','objectMaterialsReady','terrainMaterials','terrainMaterialsReady','importedModelAtlas','planarTexture','planarInfo','planarOffset','planarForward','planarRight','planarUp','lodFade','cloudVeil','landPass','cloudShade','runwayLight','sunDir','shipShade','bikeShade','shipLamp','shipBeam','cycleLamp','cycleBeam','eye','right','up','forward','aspect','focal','fog','shipOffset','shipMode','tileOrigin','tileOffset','tileMode','shipR','shipU','shipF','surfaceDetail','worldTime','groundMaterial','groundZoomFactor','qualityFX','sceneryReveal','groundTextures','groundPixels','effectAlpha','dayLight','solarPhase','weatherHaze','underSea'])u[n]=gl.getUniformLocation(program,n);gl.uniform1f(u.effectAlpha,1);gl.uniform1f(u.lodFade,0);gl.enable(gl.DEPTH_TEST);
