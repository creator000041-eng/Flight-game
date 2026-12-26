

// CrazyGames v3: Basic Launch lifecycle only. No advertising or account integration.
let cgAPI=null,cgLoading=false,cgLoaded=false,cgWanted=false,cgReported=false,cgReady=false;
function cgCall(name){if(!cgAPI)return;try{const r=cgAPI.game[name]();if(r&&typeof r.catch==='function')r.catch(()=>{});}catch(_){} }
function cgSync(){if(!cgAPI)return;if(!cgLoaded&&cgReady){cgLoaded=true;cgCall('loadingStop');}let desired=cgWanted&&cgReady;if(desired!==cgReported){cgReported=desired;cgCall(desired?'gameplayStart':'gameplayStop');}}
function cgPlay(on){cgWanted=!!on;cgSync();}
function cgTerrainReady(){if(cgReady)return;cgReady=true;cgSync();}
function cgInit(){if(!/^https?:$/.test(location.protocol))return;let script=document.createElement('script');script.src='https://sdk.crazygames.com/crazygames-sdk-v3.js';script.async=true;script.onload=async()=>{try{const api=window.CrazyGames?.SDK;if(!api)return;await api.init();cgAPI=api;cgLoading=true;cgCall('loadingStart');cgSync();}catch(_){cgAPI=null;}};script.onerror=()=>{};document.head.appendChild(script);}
cgInit();

let flightError="";window.addEventListener("error",function(e){flightError="Game error: "+e.message;document.querySelector("#notice").style.opacity="1";document.querySelector("#notice").textContent=flightError;});
(function(){
const c=document.querySelector('#c'),gl=c.getContext('webgl',{antialias:false,powerPreference:"high-performance"});const menu=document.querySelector('#menu'),stats=document.querySelector('#stats'),notice=document.querySelector('#notice');if(!gl){menu.innerHTML='<article>WebGL is unavailable. Enable hardware acceleration in your browser.</article>';throw Error('WebGL unavailable')}
c.addEventListener('webglcontextlost',e=>{e.preventDefault();active=false;keys={};cgPlay(false);try{saveLocation();saveProgress();saveExp();updateEnvAudio();if(gain&&ac)targetAudio(gain.gain,0,.1);}catch(_){}document.body.classList.remove('playing','photoMode');
 $('expPanel').style.display=$('settings').style.display=$('crash').style.display=$('photoHelp').style.display='none';
 menu.style.display='grid';menu.innerHTML='<article><h2>Graphics connection lost</h2><p>Reload to continue. Saved discoveries and upgrades are retained.</p><button id="recoverGraphics">RELOAD GAME</button></article>';document.getElementById('recoverGraphics').onclick=()=>location.reload();});
const derivatives=!!gl.getExtension("OES_standard_derivatives");const derivativeHeader=derivatives?"#extension GL_OES_standard_derivatives : enable\n":"";const logDepth=!!gl.getExtension("EXT_frag_depth");const depthHeader=logDepth?"#extension GL_EXT_frag_depth : enable\n":"";const depthWrite=logDepth?"gl_FragDepthEXT=log2(1.0+max(0.0,depth))/log2(1.0+300000.0);":"";// Clip in linear eye space. A log transform on vertices behind the eye
// moves the far clip plane through large triangles that straddle the camera.
// The fragment shader still writes logarithmic depth when supported.
const projection="z*1.0000005-0.16";
const vs=`uniform float worldTime,groundTextures,groundMaterial;attribute vec3 p;attribute vec3 color;uniform vec3 eye,right,up,forward;uniform float aspect,focal;uniform vec3 shipOffset,tileOrigin,tileOffset,shipR,shipU,shipF;uniform float shipMode,tileMode;varying vec3 v;varying float waterMask,waterEdge;varying float depth;varying float altitude;varying vec2 worldXZ,detailXZ,foliageUV;varying vec3 eyeDelta;uniform float weatherHaze;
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
void main(){vec3 pp=shipMode>.5?shipR*p.x+shipU*p.y+shipF*p.z:p;altitude=shipMode>0.5?eye.y+shipOffset.y+pp.y:p.y;worldXZ=shipMode>0.5?eye.xz+shipOffset.xz+pp.xz:(tileMode>.5?p.xz+tileOrigin.xz:p.xz);detailXZ=p.xz+mod(tileOrigin.xz,8192.);vec3 d=shipMode>0.5?pp+shipOffset:(tileMode>.5?p+tileOffset:p-eye);if(color.r>=10.&&color.r<14.&&groundTextures>1.5&&dot(d,d)<40000.){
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
 depth=z;}`;const fs=`${depthHeader}${derivativeHeader}precision highp float;varying vec3 v;varying float waterMask,waterEdge;varying float depth;varying float altitude;varying vec2 worldXZ,detailXZ,foliageUV;varying vec3 eyeDelta,swell;uniform vec3 fog;uniform vec3 eye;uniform float runwayLight,cloudShade,landPass;
uniform vec4 shipLamp,cycleLamp;
uniform vec4 treeShade[8];
uniform vec4 shipShade,bikeShade;
uniform vec3 sunDir;
uniform sampler2D planarTexture,importedModelAtlas;
uniform vec4 planarInfo;
uniform vec3 planarOffset,planarForward,planarRight,planarUp;
uniform vec3 shipBeam,cycleBeam;
float waterRipple(vec2 wave,float clock){
 float irregular=.34*sin(dot(wave,vec2(32.,19.))+clock*.23);
 return .61*sin(dot(wave,vec2(843.,470.))-clock*1.28+irregular)+.32*sin(dot(wave,vec2(1604.,-704.))-clock*1.77-irregular);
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
if(underSea>.5&&waterMask>.5)discard;if(sceneryReveal<.999){vec2 p=mod(floor(gl_FragCoord.xy),4.);float threshold=mod(p.x*2.+p.y*3.+mod(p.x+p.y,2.)*7.,16.)/16.;if(sceneryReveal<=threshold)discard;}float d=max(depth,0.);float opticalD=d/max(1.,groundZoomFactor);
float rangeM=length(eyeDelta);float down=clamp((eye.y-altitude)/max(1.,rangeM),0.,1.);
float clearView=smoothstep(1800.,8500.,eye.y)*smoothstep(.12,.75,down);
float lowLayer=1.-smoothstep(80.,1650.,max(0.,mix(eye.y,altitude,.58)));
float dawn=1.-smoothstep(.09,.42,abs(sin((solarPhase-.25)*6.283185)));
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
float artTag=v.r>=14.&&v.r<28.?2.*floor(v.r*.5):0.;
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

if(underSea>.5)f=1.-exp(-d*.040);vec3 materialPos=vec3(detailXZ.x,altitude,detailXZ.y);float pixelFoot=max(.004,opticalD/max(100.,groundPixels)*1.9);float cliffWeight=0.;float landLight=1.;vec3 terrainWeights=vec3(0.);${derivatives?`vec3 landDx=vec3(0.),landDy=vec3(0.),landNormal=vec3(0.,1.,0.);float bumpHeight=0.,bumpWeight=0.;if(landPass>.5&&groundTextures>.5){landDx=dFdx(eyeDelta);landDy=dFdy(eyeDelta);vec3 nn=cross(landDx,landDy);float lenN=length(nn);if(lenN>1.e-12){landNormal=nn/lenN;if(landNormal.y<0.)landNormal=-landNormal;}terrainWeights=terrainProjectionWeights(landNormal);cliffWeight=1.-smoothstep(.30,.78,abs(landNormal.y));landLight=mix(1.,.77+.37*max(0.,dot(landNormal,sunDir)),groundMaterial*dayLight);pixelFoot=max(.004,max(length(landDx),length(landDy)));}`:''}if(surfaceDetail>.5&&d<6500.&&(groundMaterial>.001||waterMask>.05||d>150.)){float nearFade=1.-smoothstep(700.,6500.,d);if(waterMask>.25){vec2 q=mod(detailXZ,8192.);float wave=sin(q.x*.022+q.y*.013+worldTime*.7)*sin(q.y*.047-q.x*.021-worldTime*.4);surface+=vec3(.012,.019,.023)*wave*nearFade*waterMask;}else if(altitude>0.&&!(landPass>.5&&groundTextures>.5&&waterMask<.05&&underSea<.5)){vec2 q=mod(detailXZ,8192.);float grain=n(q/9.);surface*=1.+(grain-.5)*.11*nearFade;}}// Landscape, regional patches and mineral-scale detail share the same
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
   if(groundTextures>1.5){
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
   float intensity=bumpWeight*dayLight*(1.-.76*weatherHaze);
   surface*=1.+clamp(direct,-.32,.32)*.66*intensity;
  }
 }`:''}
 if(groundTextures>.5&&groundMaterial>.001&&(altitude>.02||underSea>.5)&&waterMask<.25&&opticalD<4500.&&!(landPass>.5&&waterMask<.05&&underSea<.5)){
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
// Tagged architecture stays rigid; material grain is world-anchored and
// fades before its seams/grain become sub-pixel. No extra geometry or assets.
if(artTag>0.&&groundTextures>1.5&&opticalD<420.){
 vec3 q=mod(materialPos,8192.);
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
   float skyReflect=clamp(.5+.5*normalize(eyeDelta).y,0.,1.);
   vec3 skyGlass=mix(vec3(.15,.23,.28),vec3(.48,.67,.74),skyReflect)*(.40+.60*dayLight);
   float shine=pow(max(0.,dot(normalize(eyeDelta),sunDir)),18.)*dayLight;
   surface=mix(surface,skyGlass,.20*rangeFade)+vec3(.07,.08,.08)*shine*rangeFade;
  }else if(artTag==26.){
   float strata=1.-smoothstep(.022,.085,abs(fract(q.y*1.35+.10*n(wall*.3))-.5));
   float stone=n(wall*1.2);
   surface*=1.+rangeFade*((stone-.5)*.22-.13*strata*fineFade);
  }
 }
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
 if(timber<9.){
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
 }else{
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
  surface+=vec3(.094,.101,.027)*backlight*backlight*dayLight*closeUp*clusters;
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
 float micro=0.;
 if(distFade>.001&&pixelFoot<2.2){
  ripple=waterRipple(wave,windClock);
  if(wrap>.001)ripple=mix(ripple,waterRipple(nextWave,nextClock),wrap);
  if(qualityFX>.5&&pixelFoot<.75){
   micro=sin(dot(wave,vec2(2371.,1847.))+windClock*1.91);
   if(wrap>.001)micro=mix(micro,sin(dot(nextWave,vec2(2371.,1847.))+nextClock*1.91),wrap);
   micro*=1.-smoothstep(.15,.75,pixelFoot);
  }
 }float viewUp=abs(altitude-eye.y)/max(1.,length(eyeDelta));float skyMix=pow(1.-clamp(viewUp,0.,1.),3.);vec3 liquid=mix(surface,mix(vec3(.12,.22,.31),vec3(.47,.66,.78),dayLight),skyMix*.60);liquid+=vec3(.025,.039,.044)*(ripple+.18*micro)*distFade*(1.-smoothstep(.25,2.2,pixelFoot));liquid=mix(liquid,liquid*vec3(.84,.94,.92),.12*(1.-skyMix));// Broad swell lighting remains visible on the fast preset.
 float facing=dot(swell.xy,eyeDelta.xz)/max(1.,length(eyeDelta));
 float swellLight=dot(swell.xy,sunDir.xz)+1.35*facing+.047*swell.z;
 liquid+=vec3(.37,.55,.61)*swellLight*dayLight;
 float crest=smoothstep(1.38,2.25,swell.z+.22*ripple);
 liquid=mix(liquid,vec3(.66,.82,.87)*dayLight,crest*(.12+.34*weatherHaze));
 if(qualityFX>.5&&distFade>.01){
  float glint=max(0.,dot(reflect(normalize(eyeDelta),normalize(vec3(swell.x,1.,swell.y))),sunDir)+ripple*.024);
  liquid+=vec3(.23,.20,.14)*smoothstep(.935,1.02,glint)*dayLight*distFade*(1.-weatherHaze);
 }
 if(qualityFX>.5&&groundTextures>1.5&&underSea<.5&&distFade>.005){
   // Reflect the sky gradient and sun across animated wave normals.
   vec3 incoming=normalize(eyeDelta);
   float fineWave=groundTextures>2.5?micro:0.;
   vec3 normal=normalize(vec3(swell.x+.042*ripple+.025*fineWave,1.,swell.y+.032*(ripple-fineWave*distFade)));
   vec3 reflected=reflect(incoming,normal);
   float skyHeight=sqrt(clamp(reflected.y,0.,1.));
   vec3 skyTint=mix(fog,vec3(.126,.366,.578)*dayLight,skyHeight);
   float fresnel=.045+.58*pow(1.-clamp(-dot(incoming,normal),0.,1.),5.);
   float horizon=pow(1.-skyHeight,3.);
   skyTint+=vec3(.28,.105,.045)*horizon*dayLight*(1.-smoothstep(.0,.44,abs(sunDir.y)));
   // Actual reflected scene, projected through the cached mirrored view.
   // Only water near the selected local plane uses it.
   if(planarInfo.y>.001&&abs(altitude-swell.z-planarInfo.x)<2.5){
    vec3 rp=eyeDelta+planarOffset;
    float rz=dot(rp,planarForward);
    if(rz>.08){
     vec2 uv=vec2(dot(rp,planarRight)/planarInfo.z,dot(rp,planarUp))*planarInfo.w/rz*.5+.5;
     uv+=(vec2(ripple,micro-ripple*.35)*.006+swell.xy*.14)*distFade;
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
   liquid+=mix(vec3(.48,.47,.36),vec3(.70,.37,.16),dawn)*pow(flare,groundTextures>2.5?140.:90.)*(1.-weatherHaze)*dayLight*distFade;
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
  float strength=(1.-groundMaterial)*dayLight*(1.-smoothstep(7500.,43000.,d))*(1.-weatherHaze*.7);
  float slopeLight=(light-sunDir.y)*.21*strength;
  vec3 cool=vec3(.73,.85,1.)*(.036*hill*(1.-smoothstep(.02,.57,light)));
  float golden=dawn*dayLight*(1.-weatherHaze)*hill;
  vec3 directional=mix(vec3(.90,.96,1.12),vec3(1.19,1.055,.86),smoothstep(-.04,.67,light));
  surface=(surface*(1.+slopeLight)+cool*strength)*mix(vec3(1.),directional,golden*.72);
 }`:''}
 // Face normals from the camera-relative position follow moving meshes.
 // Terrain and water have their own light models.
 if(landPass<.5&&underSea<.5&&waterMask<.05&&timber<.5){
  float sunWeight=dayLight*(1.-.76*weatherHaze);
  vec3 skyFill=mix(vec3(.90,.97,1.10),vec3(.97,1.,1.05),dayLight);skyFill*=mix(vec3(1.),vec3(.91,.96,1.12),dawn*dayLight*.55);
  vec3 keyTint=mix(vec3(1.,.98,.91),vec3(1.16,.77,.45),dawn);
  ${derivatives?`
  vec3 face=cross(dFdx(eyeDelta),dFdy(eyeDelta));
  face*=inversesqrt(max(dot(face,face),1.e-12));
  vec3 viewDir=-eyeDelta/max(.08,rangeM);
  if(dot(face,viewDir)<0.)face=-face;
  float key=max(0.,dot(face,sunDir));
  float skyAccess=.5+.5*face.y;
  float edge=1.-clamp(dot(face,viewDir),0.,1.);
  float rim=edge*edge*edge*(1.-.94*skyAccess*skyAccess)*(1.-smoothstep(180.,1600.,rangeM));
  surface*=skyFill*(.77+.11*skyAccess)+keyTint*(.30*key*sunWeight);
  surface+=rim*(.035*skyFill+.16*keyTint*sunWeight*key);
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
  float directSun=shadowSunAmount(solarPhase,dayLight,weatherHaze);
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
 gl_FragColor=vec4(mix(surface,aerialFog,clamp(f,0.,.995))+volumeLight,fragmentAlpha);}`;function shader(t,s){let a=gl.createShader(t);gl.shaderSource(a,s);gl.compileShader(a);if(!gl.getShaderParameter(a,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(a));return a}let program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);let pa=gl.getAttribLocation(program,'p'),ca=gl.getAttribLocation(program,'color');gl.enableVertexAttribArray(pa);gl.enableVertexAttribArray(ca);const u={};for(let n of ['importedModelAtlas','planarTexture','planarInfo','planarOffset','planarForward','planarRight','planarUp','lodFade','cloudVeil','landPass','cloudShade','runwayLight','sunDir','shipShade','bikeShade','shipLamp','shipBeam','cycleLamp','cycleBeam','eye','right','up','forward','aspect','focal','fog','shipOffset','shipMode','tileOrigin','tileOffset','tileMode','shipR','shipU','shipF','surfaceDetail','worldTime','groundMaterial','groundZoomFactor','qualityFX','sceneryReveal','groundTextures','groundPixels','effectAlpha','dayLight','solarPhase','weatherHaze','underSea'])u[n]=gl.getUniformLocation(program,n);gl.uniform1f(u.effectAlpha,1);gl.uniform1f(u.lodFade,0);gl.enable(gl.DEPTH_TEST);
// Generated by tools/art/import-models.py; 1024-square shared atlas.
const importedModelAtlasWebP="UklGRkwAAABXRUJQVlA4TEAAAAAv/8P/EAcQEREQCCT7m09QRP8z/vOf//znP//5z3/+85///Oc///nPf/7zn//85z//+c9//vOf//znP//5z/8N";
// One shared atlas for all opt-in static imported meshes; no per-object
// textures or draw calls. Keep procedural scenery if image decoding fails.
let importedModelAtlasReady=false;
const importedModelAtlas=gl.createTexture();
gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,importedModelAtlas);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,0]));
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
gl.uniform1i(u.importedModelAtlas,2);gl.activeTexture(gl.TEXTURE0);
const importedModelImage=new Image();
importedModelImage.onload=()=>{
 if(gl.isContextLost()||importedModelImage.width!==1024||importedModelImage.height!==1024)return;
 const activeTexture=gl.getParameter(gl.ACTIVE_TEXTURE);
 try{
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,importedModelAtlas);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,importedModelImage);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  importedModelAtlasReady=gl.getError()===gl.NO_ERROR;
 }finally{gl.activeTexture(activeTexture);}
 if(importedModelAtlasReady&&(scenePending.size||sceneDone.length||detailCache.size||groundScenery.size)){
  for(const m of detailCache.values())gl.deleteBuffer(m.b);
  detailCache.clear();clearGroundScenery();
 }
};
importedModelImage.src='data:image/webp;base64,'+importedModelAtlasWebP;
const skyVS=`attribute vec2 screen;varying vec2 uv;void main(){uv=screen;gl_Position=vec4(screen,0.,1.);}`;
const skyFS=`precision highp float;varying vec2 uv;uniform vec3 eye,forward,right,up,fog;uniform float aspect,clock,clouds,focal,dayLight,dayPhase,twilight,aurora,weatherHaze,underSea,cloudVeil,volumeFX;
float hash2(vec2 p){p=mod(p,4096.);return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash2(i),hash2(i+vec2(1.,0.)),f.x),mix(hash2(i+vec2(0.,1.)),hash2(i+vec2(1.,1.)),f.x),f.y);}
float fb(vec2 p){return noise2(p)*.53+noise2(p*2.03+17.)*.27+noise2(p*4.11-21.)*.13+noise2(p*8.23+9.)*.07;}
// A bounded approximation of light transmission through a drifting cloud deck.
float volumeTransmission(vec3 point,vec3 sun){
 float climb=max(0.,2300.-point.y);
 vec2 projected=point.xz+sun.xz*climb/max(.16,sun.y);
 vec2 weather=projected*.00030+vec2(-.008,.003)*clock;
 float cloud=smoothstep(.34,.72,noise2(weather));
 return mix(1.,.12+.88*(1.-cloud),clamp(climb/420.,0.,1.));
}
vec3 atmosphericLight(vec3 ray,vec3 sun,float alignment){
 // Analytic optical depth, with one or two light-path samples, not a ray march.
 float daylight=smoothstep(.015,.22,sun.y)*dayLight;
 float forwardLobe=pow(alignment,5.)*.42+pow(alignment,15.)*.58;
 float heightFade=exp(-max(eye.y,0.)*.00022);
 float viewLength=min(23000.,4200./max(.18,ray.y+.21));
 float optical=1.-exp(-viewLength*.00013*(.66+weatherHaze*.65));
 float transmission=1.;
 if(clouds>.5){
  transmission=volumeTransmission(eye+ray*(viewLength*.42),sun);
  if(volumeFX>1.5)transmission=mix(transmission,volumeTransmission(eye+ray*(viewLength*.78),sun),.45);
 }
 float scatter=optical*forwardLobe*heightFade*daylight*transmission*(.62+.38*weatherHaze);
 scatter*=smoothstep(-.02,.055,ray.y)*(1.-cloudVeil*.72);
 vec3 tint=mix(vec3(.57,.69,.82),vec3(1.,.58,.26),1.-smoothstep(.09,.56,sun.y));
 return tint*scatter*(volumeFX>1.5?.27:.16);
}
void main(){vec3 ray=normalize(forward+right*uv.x*aspect/focal+up*uv.y/focal);float elev=max(0.,ray.y);
 if(underSea>.5){
  gl_FragColor=vec4(mix(fog,vec3(.09,.32,.36),elev),1.);
  return;
 }
 vec3 col=mix(fog,mix(vec3(.008,.014,.040),vec3(.09,.335,.59),dayLight),pow(elev,.65));float ang=(dayPhase-.25)*6.283185;vec3 sun=normalize(vec3(cos(ang),sin(ang),.084));float sunDot=max(0.,dot(ray,sun));float moonDot=max(0.,dot(ray,-sun));float belt=exp(-max(0.,ray.y)*9.)*(1.-weatherHaze);
 col+=mix(vec3(.025,.014,.041),vec3(.17,.062,.017),sunDot)*twilight*belt;
 // A cooler anti-solar band sits below the warm twilight arch.
 float away=clamp(.5-.5*dot(ray.xz,sun.xz),0.,1.);
 float arch=1.-smoothstep(.0,.13,abs(ray.y-.105));
 col=mix(col,vec3(.59,.365,.41),arch*away*twilight*.28);
 // Directional golden horizon and a muted, cool sky opposite the sun.
 float sunset=twilight*(1.-weatherHaze);
 float ribbon=exp(-pow((ray.y-.065)/.115,2.));
 col+=vec3(.21,.075,.019)*pow(sunDot,3.)*ribbon*sunset;
 col=mix(col,vec3(.28,.31,.48),away*ribbon*sunset*.17);
 col=mix(col,fog,(1.-smoothstep(0.,.065,elev))*.32);
 col+=vec3(.10,.085,.05)*pow(sunDot,150.)*dayLight*(1.-weatherHaze);
 col+=vec3(1.,.475,.185)*pow(sunDot,14.)*twilight*.38;col+=vec3(.139,.044,.021)*exp(-elev*7.)*twilight*(.4+.6*sunDot);col+=vec3(1.,.94,.705)*smoothstep(.9983,.9988,sunDot)*(1.-weatherHaze*.8)*dayLight;col+=vec3(.73,.84,1.)*(smoothstep(.9992,.99965,moonDot)+.16*pow(moonDot,92.))*(1.-dayLight)*(1.-weatherHaze*.85);
 col+=vec3(.085,.047,.023)*exp(-elev*10.)*dayLight*(1.-weatherHaze);if(dayLight<.90&&ray.y>0.&&underSea<.5){vec2 st=vec2(atan(ray.z,ray.x),asin(clamp(ray.y,-1.,1.)))*220.;float star=step(.995,hash2(floor(st)))*(1.-smoothstep(.08,.26,length(fract(st)-.5)))*smoothstep(0.,.15,ray.y)*(1.-dayLight)*(1.-weatherHaze);col+=vec3(.7,.85,1.)*star;}col+=vec3(.13,.095,.045)*pow(sunDot,48.)*dayLight*(1.-weatherHaze)*smoothstep(-.09,.05,ray.y);if(aurora>.01&&ray.y>.0){float az=atan(ray.z,ray.x),wave=.28+.10*sin(az*5.+clock*.02)+.045*sin(az*13.);float arc=(ray.y-wave)/.055;float ribbon=exp(-arc*arc)*fb(vec2(az*14.,ray.y*8.-clock*.018));col+=mix(vec3(.09,.45,.27),vec3(.23,.16,.49),smoothstep(.28,.5,ray.y))*ribbon*aurora*1.8;}if(volumeFX>.5&&sunDot>.06&&sun.y>.015)col+=atmosphericLight(ray,sun,sunDot);col=mix(col,mix(vec3(.25,.32,.44),vec3(.78,.83,.87),dayLight),clamp(cloudVeil*.68,0.,.65));
gl_FragColor=vec4(col,1.);}`;
let skyProgram=gl.createProgram();gl.attachShader(skyProgram,shader(gl.VERTEX_SHADER,skyVS));gl.attachShader(skyProgram,shader(gl.FRAGMENT_SHADER,skyFS));gl.linkProgram(skyProgram);if(!gl.getProgramParameter(skyProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(skyProgram));let skyA=gl.getAttribLocation(skyProgram,'screen'),skyU={};for(let n of ['eye','forward','right','up','fog','aspect','clock','clouds','focal','dayLight','dayPhase','twilight','aurora','weatherHaze','underSea','cloudVeil','volumeFX'])skyU[n]=gl.getUniformLocation(skyProgram,n);let skyBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,skyBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
function drawSky(camera,cf,cr,cu,fog,aspect,time){gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.useProgram(skyProgram);gl.disableVertexAttribArray(pa);gl.disableVertexAttribArray(ca);gl.enableVertexAttribArray(skyA);gl.bindBuffer(gl.ARRAY_BUFFER,skyBuffer);gl.vertexAttribPointer(skyA,2,gl.FLOAT,false,0,0);for(let [n,v] of [['eye',camera],['forward',cf],['right',cr],['up',cu],['fog',fog]])gl.uniform3fv(skyU[n],v);gl.uniform1f(skyU.aspect,aspect);gl.uniform1f(skyU.focal,viewFocal);gl.uniform1f(skyU.clock,time);gl.uniform1f(skyU.clouds,cfg.clouds&&(!onGround()||cfg.groundClouds)?1:0);gl.uniform1f(skyU.volumeFX,cfg.effects>1&&currentLodScale()<.75?1:cfg.effects);gl.uniform1f(skyU.dayLight,worldLight);gl.uniform1f(skyU.dayPhase,expDay?expedition.clock:.5);gl.uniform1f(skyU.twilight,worldTwilight);gl.uniform1f(skyU.aurora,worldAurora);gl.uniform1f(skyU.weatherHaze,worldWeather.strength);gl.uniform1f(skyU.underSea,swim?1:0);gl.uniform1f(skyU.cloudVeil,!swim&&cfg.clouds&&(!onGround()||cfg.groundClouds)?cloudEntry:0);gl.drawArrays(gl.TRIANGLES,0,3);gl.disableVertexAttribArray(skyA);gl.useProgram(program);gl.enableVertexAttribArray(pa);gl.enableVertexAttribArray(ca);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);}

// Each slice has a fixed world-space footprint. The camera basis is only
// used for projection, so banking and pitching cannot rotate the cloud.
const cloudVS=`attribute vec2 corner;
uniform vec3 eye,forward,right,up;
uniform float aspect,level,angle,focal,rise;
uniform vec2 center,radii;
varying vec2 local;
varying vec3 relative,cloudNormal;
varying float depth;
void main(){
 local=corner;
 vec2 p=corner*radii;
 float c=cos(angle),s=sin(angle);
 vec2 q=vec2(c*p.x-s*p.y,s*p.x+c*p.y);
 relative=vec3(center.x-eye.x,level-eye.y,center.y-eye.z)+vec3(q.x,rise*corner.y,q.y);
 cloudNormal=normalize(vec3(-s*rise,-radii.y,c*rise));
 float z=dot(relative,forward);
 depth=z;
 gl_Position=vec4(dot(relative,right)/aspect*focal,dot(relative,up)*focal,${projection},z);
}`;
const cloudFS=`${depthHeader}precision highp float;varying float depth;varying vec2 local;varying vec3 relative,cloudNormal;uniform vec3 fog;uniform vec3 lightAxis;uniform float phase,flightSpeed,slice,kind,opacity,fade,dayLight;
float hash2(vec2 p){p=mod(p,4096.);return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash2(i),hash2(i+vec2(1.,0.)),f.x),mix(hash2(i+vec2(0.,1.)),hash2(i+vec2(1.,1.)),f.x),f.y);}
void main(){if(depth<.08)discard;float d=length(relative);float detail=(1.-smoothstep(1400.,6500.,flightSpeed))*(1.-smoothstep(18000.,65000.,d));vec2 p=local;float edge=(1.-smoothstep(.24,.98,length(p)+.19*(n(p*4.+phase)-.5)))*(1.-smoothstep(.76,.985,max(abs(p.x),abs(p.y))));float f=0.;float z=abs(slice);vec2 shift=vec2(phase,phase*.71);if(kind<.5){vec2 q=p*3.3+shift;f=.65*n(q)+.24*n(q*2.1+9.)+.11*mix(.5,n(q*5.),detail);f=smoothstep(.25,.63,f);}
else if(kind<1.5){vec2 q=p*vec2(3.,5.)+shift;f=smoothstep(.32,.66,.72*n(q)+.28*n(q*2.1));}
else if(kind<2.5){vec2 q=vec2(p.x*2.4,p.y*15.+sin(p.x*3.+phase)*1.6+p.x*p.x*2.)+shift;float fibers=n(q*vec2(1.,2.3));float body=n(q*vec2(.85,.43));f=smoothstep(.35,.75,.57*body+.43*fibers)*smoothstep(.18,.55,n(p*vec2(2.,4.)+shift));}
else if(kind<3.5){vec2 q=p*vec2(4.,5.)+shift;f=smoothstep(.38,.70,.72*n(q)+.28*n(q*2.3));}
else{vec2 q=p*3.8+shift;f=smoothstep(.23,.64,.73*n(q)+.27*n(q*2.2));}
float profile=1.-z*z*.60;// Per-fragment grazing fade prevents the nearby slice plane becoming a
 // bright knife-edge. A broader near fade hands off to the cloud volume veil.
 float angleFade=smoothstep(.012,kind<.5||kind>3.5?.19:.085,abs(dot(normalize(relative),cloudNormal)));
 float nearFade=smoothstep(80.,kind<.5||kind>3.5?850.:480.,d);
 float alpha=f*edge*profile*opacity*fade*angleFade*nearFade;float haze=1.-exp(-d*.000017);alpha*=1.-haze*.83;if(alpha<.004)discard;
 // Forward scattering on the sunward fringe of the cloud.
 float top=smoothstep(-100.,100.,-relative.y);float shade=n(p*3.+shift+vec2(.4,-.2));vec3 dark=kind>3.5?vec3(.38,.43,.51):vec3(.62,.67,.73);vec3 light=kind>3.5?vec3(.87,.89,.91):vec3(.99,.99,.97);vec3 cloud=mix(dark,light,clamp(.38+shade*.43+top*.25+slice*.13,0.,1.));float silver=pow(max(0.,dot(normalize(relative),lightAxis)),8.);
 cloud+=vec3(.34,.265,.18)*silver*(1.-smoothstep(.15,.85,f*edge))*dayLight;
 float sunset=(1.-smoothstep(.04,.36,abs(lightAxis.y)))*smoothstep(-.23,.05,lightAxis.y);
 cloud=mix(cloud,cloud*vec3(.90,.95,1.08),sunset*(1.-top)*.35);
 cloud+=vec3(.25,.105,.033)*sunset*(.32+.68*silver)*(.25+.75*top)*dayLight;
 ${depthWrite}cloud*=mix(vec3(.40,.52,.76),vec3(1.),dayLight)*(.24+.76*dayLight);gl_FragColor=vec4(mix(cloud,fog,haze),alpha);}`;
const cloudProgram=gl.createProgram();gl.attachShader(cloudProgram,shader(gl.VERTEX_SHADER,cloudVS));gl.attachShader(cloudProgram,shader(gl.FRAGMENT_SHADER,cloudFS));gl.linkProgram(cloudProgram);if(!gl.getProgramParameter(cloudProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(cloudProgram));const cloudA=gl.getAttribLocation(cloudProgram,'corner'),cloudU={};for(const n of ['eye','forward','right','up','fog','aspect','focal','level','angle','center','radii','phase','flightSpeed','slice','kind','opacity','fade','rise','dayLight','lightAxis'])cloudU[n]=gl.getUniformLocation(cloudProgram,n);const cloudBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,cloudBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,-1,1,1,-1,1]),gl.STATIC_DRAW);
// Stable, sparse weather cells. Cloud bases and dimensions vary independently by formation.
function cloudRandom(x,z,k){let n=Math.imul(x+Math.imul(k,317),374761393)^Math.imul(z-Math.imul(k,911),668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;}
let cloudLastTime=null;
function cloudEnvelope(s,camera){
 const dx=camera[0]-s.x,dz=camera[2]-s.z,c=Math.cos(s.angle),sn=Math.sin(s.angle);
 const u=(dx*c+dz*sn)/s.rx,v=(dz*c-dx*sn)/s.rz;
 const y=2*(camera[1]-s.base)/s.thick-1;
 const r=Math.sqrt(u*u+v*v+y*y);
 const q=clamp((r-.53)/.67,0,1);
 return .82*(1-q*q*(3-2*q));
}
function advanceCloudVeil(previous,target,seconds){
 const dt=clamp(seconds,0,.25);
 return clamp(previous+(target-previous)*(1-Math.exp(-dt*3.8)),0,.82);
}
function drawClouds(camera,cf,cr,cu,fog,aspect,time){
 const elapsed=cloudLastTime===null?.016:Math.max(0,time-cloudLastTime);cloudLastTime=time;
 if(swim||!cfg.clouds||(onGround()&&!cfg.groundClouds)){cloudEntry=0;return;}let cell=22000,range=Math.min(100000,Math.max(35000,(onGround()?cfg.groundView:cfg.view)*1000)),windX=time*7,windZ=time*2.4,ix=Math.floor((camera[0]-windX)/cell),iz=Math.floor((camera[2]-windZ)/cell),nr=Math.ceil((range+17000)/cell),systems=[],cone=Math.hypot(1,aspect)/viewFocal;for(let j=iz-nr;j<=iz+nr;j++)for(let i=ix-nr;i<=ix+nr;i++)for(let high=0;high<2;high++){
let R=k=>cloudRandom(i,j,k+high*101);let localWeather=!high&&expWeather?noise((i+.5)*cell/28000+expedition.clock*2,(j+.5)*cell/28000-expedition.clock*1.5):0;if(R(0)>(high?.52:localWeather>.70?.82:.38))continue;let x=(i+.12+.76*R(1))*cell+windX,z=(j+.12+.76*R(2))*cell+windZ,choice=R(3),kind=high?2:localWeather>.76?4:localWeather>.66?1:choice<.46?0:choice<.64?1:choice<.83?2:choice<.94?3:4,base,thick,rx,rz,opacity;
// Cumulus, stratus, cirrus, altocumulus, cumulonimbus.
if(kind===0){base=950+R(4)*1900;thick=450+R(5)*1400;rx=2200+R(6)*4500;rz=rx*(.65+.35*R(7));opacity=.78;}
else if(kind===1){base=450+R(4)*1000;thick=100+R(5)*260;rx=7000+R(6)*8000;rz=rx*(.35+.4*R(7));opacity=.43;}
else if(kind===2){base=7200+R(4)*6000;thick=70+R(5)*220;rx=6500+R(6)*12000;rz=rx*(.10+.24*R(7));opacity=.27+R(10)*.13;}
else if(kind===3){base=2600+R(4)*3000;thick=250+R(5)*550;rx=3500+R(6)*5500;rz=rx*(.55+.35*R(7));opacity=.48;}
else{base=1300+R(4)*1200;thick=2000+R(5)*2800;rx=4200+R(6)*4700;rz=rx*(.7+.3*R(7));opacity=.75;}
let dx=x-camera[0],dz=z-camera[2],dy=base+thick*.5-camera[1];
let dist=Math.hypot(dx,dy,dz),rad=1.32*Math.max(rx,rz)+thick;
if(dist>range+rad)continue;
let angle=R(8)*6.283,depth=dx*cf[0]+dy*cf[1]+dz*cf[2];
// Bound the viewport by its diagonal, independent of camera roll.
if(depth+rad<0 || Math.hypot(dx-cf[0]*depth,dy-cf[1]*depth,dz-cf[2]*depth)>
   Math.max(0,depth)*cone+rad*Math.hypot(1,cone))continue;
let fade=1-Math.max(0,Math.min(1,(dist-range*.72)/(range*.28+rad)));
systems.push({x,z,base,thick,rx,rz,kind,opacity,angle,phase:R(9)*200,dist,fade});
}
let inside=0;
for(const s of systems){
 if(Math.abs(camera[1]-(s.base+s.thick*.5))>s.thick*.65)continue;
 inside=Math.max(inside,cloudEnvelope(s,camera));
}
cloudEntry=advanceCloudVeil(cloudEntry,inside,elapsed);
systems.sort((a,b)=>a.dist-b.dist);let cq=onGround()&&cfg.groundClouds===1?0:cfg.quality;let layers=[];
let lowBudget=[4,9,20][cq],highBudget=[3,7,15][cq];
for(const s of systems){
 if(!lowBudget&&!highBudget)break;
 if(s.kind===2){if(!highBudget)continue;highBudget--}
 else{if(!lowBudget)continue;lowBudget--}
 let count=s.kind===2?2:s.kind===4?6:s.kind===0?5:3;if(s.dist>35000||cq===0)count=Math.min(count,cq===0?2:3);else if(cq===1)count=Math.min(count,4);if(s.dist>65000)count=Math.min(count,2);for(let i=0;i<count;i++){let t=count===1?.5:i/(count-1),slice=t*2-1,shape=s.kind===4?(t>.8?1.12:.65+.4*Math.sin(t*2.7)):s.kind===0?.67+.33*Math.sin(t*Math.PI):.94+.06*Math.sin(t*Math.PI),level=s.base+t*s.thick;
 // Opposing slopes give volume from the side and retain coverage overhead.
 const puff=s.kind===0||s.kind===4;
 const rise=(i%2?-1:1)*(puff?Math.max(.62*s.thick,.22*s.rx):s.thick*.48);
 const x=s.x+Math.cos(s.phase+i*2.4)*s.rx*.16,z=s.z+Math.sin(s.phase+i*2.4)*s.rz*.16;
 // Fade nearly edge-on sheets before they become bright diagonal lines.
 const angle=s.angle+(puff?i*1.2:0),width=s.rz*shape;
 const facing=Math.abs(width*(level-camera[1])+rise*(Math.sin(angle)*(x-camera[0])-Math.cos(angle)*(z-camera[2])));
 const incidence=facing/(Math.hypot(width,rise)*Math.max(1,Math.hypot(x-camera[0],level-camera[1],z-camera[2])));
 // Soften grazing views and skip sheets below the shader's alpha cutoff.
 const weight=clamp(incidence/(puff?.23:.075),0,1);
 const edgeFade=weight*weight*(3-2*weight);
 if(edgeFade*s.fade*s.opacity<.004)continue;
 layers.push({...s,x,z,level,slice,shape,rise,angle,fade:s.fade*edgeFade,
   depth:(x-camera[0])*cf[0]+(level-camera[1])*cf[1]+(z-camera[2])*cf[2]});
}}
if(!layers.length)return;layers.sort((a,b)=>b.depth-a.depth);gl.useProgram(cloudProgram);gl.disableVertexAttribArray(pa);gl.disableVertexAttribArray(ca);gl.enableVertexAttribArray(cloudA);gl.bindBuffer(gl.ARRAY_BUFFER,cloudBuffer);gl.vertexAttribPointer(cloudA,2,gl.FLOAT,false,0,0);for(const [n,v] of [['eye',camera],['forward',cf],['right',cr],['up',cu],['fog',fog]])gl.uniform3fv(cloudU[n],v);const solarAngle=((expDay?expedition.clock:.5)-.25)*Math.PI*2;
 gl.uniform3fv(cloudU.lightAxis,[Math.cos(solarAngle),Math.sin(solarAngle),.084]);
 gl.uniform1f(cloudU.aspect,aspect);gl.uniform1f(cloudU.focal,viewFocal);gl.uniform1f(cloudU.flightSpeed,speed);gl.uniform1f(cloudU.dayLight,worldLight);gl.enable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);for(const l of layers){gl.uniform1f(cloudU.rise,l.rise);gl.uniform2f(cloudU.center,l.x,l.z);gl.uniform2f(cloudU.radii,l.rx*l.shape,l.rz*l.shape);for(const n of ['level','angle','phase','slice','kind','opacity','fade'])gl.uniform1f(cloudU[n],l[n]);gl.drawArrays(gl.TRIANGLES,0,6);}gl.disable(gl.BLEND);gl.depthMask(true);gl.disableVertexAttribArray(cloudA);gl.useProgram(program);gl.enableVertexAttribArray(pa);gl.enableVertexAttribArray(ca);}

const presets={Low:{view:35,quality:0,density:1,near:1,far:.5,cutoff:5000,off:8500,alt:1500,resolution:65,clouds:0,adaptive:1},Balanced:{view:76.8,quality:1,density:2,near:2.4,far:1,cutoff:5000,off:10000,alt:3000,resolution:100,clouds:1,adaptive:1},High:{view:100,quality:2,density:3,near:3.4,far:1.6,cutoff:5000,off:12000,alt:4000,resolution:100,clouds:1,adaptive:1},Ultra:{view:150,quality:2,density:3,near:5,far:2.4,cutoff:5000,off:15000,alt:5000,resolution:125,clouds:1,adaptive:0}};presets.Potato={...presets.Low,view:20,resolution:50,density:0,near:.5,far:.48};const groundPresets={Potato:[0,180,10,1,50,0,0,30],Low:[0,350,15,1,65,0,0,30],Balanced:[1,650,25,2,100,1,1,60],High:[2,1050,40,3,100,1,2,60],Ultra:[2,1400,60,3,110,2,2,120]};for(let [name,p] of Object.entries(presets)){let [groundDetail,groundRange,groundView,groundPlants,groundResolution,groundClouds,effects,groundFps]=groundPresets[name];Object.assign(p,{groundDetail,groundRange,groundView,groundPlants,groundResolution,groundClouds,effects,groundFps,groundTextures:name==='Potato'?0:name==='Low'?1:name==='Ultra'?3:2});}const lowMemory=Number(navigator.deviceMemory)>0&&navigator.deviceMemory<=4;let presetName=lowMemory?'Low':'Balanced',cfg={...presets[presetName]};try{let saved=JSON.parse(localStorage.getItem('flight.graphics.v2'));if(saved&&saved.cfg){for(let k in cfg)if(Number.isFinite(saved.cfg[k]))cfg[k]=saved.cfg[k];presetName=saved.preset||'Custom'}}catch(e){}let invertPitch=0,spatialAudio=1;try{let p=JSON.parse(localStorage.getItem("flight.controls.v1"));if(p){invertPitch=p.invertPitch===1?1:0;spatialAudio=p.spatialAudio===0?0:1}}catch(e){}const $=id=>document.getElementById(id);for(const k in cfg){let el=$(k);if(!el)continue;if(el.tagName==='SELECT'){if(!Array.from(el.options).some(o=>Number(o.value)===cfg[k]))cfg[k]=presets.Balanced[k];}else{let lo=el.min!==''?Number(el.min):-Infinity,hi=el.max!==''?Number(el.max):Infinity;cfg[k]=Math.max(lo,Math.min(hi,cfg[k]));}}cfg.far=Math.min(cfg.near,cfg.far);cfg.off=Math.max(cfg.cutoff+100,cfg.off);const bindingGroups={Flight:[['pitchUp','Pitch up','KeyW','ArrowUp'],['pitchDown','Pitch down','KeyS','ArrowDown'],['turnLeft','Bank left','KeyA','ArrowLeft'],['turnRight','Bank right','KeyD','ArrowRight'],['boost','Thrust','ShiftLeft','ShiftRight'],['brake','Airbrake','Space','']],Ground:[['forward','Forward / pedal','KeyW',''],['back','Backward / brake','KeyS',''],['left','Walk / steer left','KeyA',''],['right','Walk / steer right','KeyD',''],['lookUp','Look up','ArrowUp',''],['lookDown','Look down','ArrowDown',''],['lookLeft','Look left','ArrowLeft',''],['lookRight','Look right','ArrowRight',''],['sprint','Sprint','ShiftLeft','ShiftRight'],['jump','Jump / bike hop','Space',''],['zoom','Hold zoom','KeyZ',''],['zoomReset','Reset zoom','KeyX',''],['loot','Collect salvage','KeyF',''],['bike','Discover / ride / dismount / bail out','KeyV','']],General:[['dismiss','Skip first flight','KeyK',''],['lights','Ship / bicycle lights','KeyN',''],['land','Land / take off','KeyL',''],['board','Exit / board','KeyE',''],['respawn','Random respawn','KeyR',''],['map','World map','KeyB',''],['journal','Discovery journal','KeyJ',''],['photo','Photo mode','KeyP',''],['capture','Capture screenshot','KeyH',''],['cockpit','Cockpit view','KeyC',''],['dive','Coastal diving','KeyG','']]};
const defaultBindings=Object.fromEntries(Object.values(bindingGroups).flat().map(([id,label,a,b])=>[id,[a,b]]));let bindings=JSON.parse(JSON.stringify(defaultBindings)),draftBindings,editing=null,musicEnabled=1;try{let saved=JSON.parse(localStorage.getItem('flight.bindings.v1'));if(saved){for(let id in bindings)if(Array.isArray(saved[id])&&saved[id].length===2&&saved[id].every(v=>typeof v==='string'))bindings[id]=saved[id];}for(let id of ['map','journal','photo','capture','cockpit','dive','bike'])if(!saved?.[id]){let used=new Set(Object.entries(bindings).filter(([k])=>k!==id&&!['map','journal','photo','capture','cockpit','dive','bike'].includes(k)).flatMap(([k,v])=>v));if(used.has(bindings[id][0]))bindings[id][0]=['KeyN','KeyU','KeyI','KeyO','KeyK','KeyV','Digit1','Digit2','Digit3','Digit4'].find(k=>!Object.values(bindings).some(v=>v.includes(k)))||'';}if(!saved?.dismiss&&Object.keys(bindings).some(k=>k!=='dismiss'&&bindings[k].includes('KeyK')))bindings.dismiss[0]=['Digit8','Digit9','Digit0','KeyQ','KeyU','KeyI','KeyO','KeyT'].find(k=>!Object.values(bindings).some(v=>v.includes(k)))||'';
 if(!saved?.lights&&Object.entries(bindings).some(([k,v])=>k!=='lights'&&v.includes('KeyN')))bindings.lights[0]=['KeyU','KeyI','KeyO','KeyK','Digit5'].find(k=>!Object.values(bindings).some(v=>v.includes(k)))||'';
let m=localStorage.getItem('flight.music.v1');if(m==='0')musicEnabled=0;}catch(e){}function held(id){return bindings[id].some(k=>k&&keys[k]);}function matches(id,code){return bindings[id].includes(code)&&!!code;}function keyLabel(k){return k?k.replace(/^Key/,'').replace(/^Digit/,'').replace('Arrow','').replace('ShiftLeft','Left Shift').replace('ShiftRight','Right Shift'):'—';}function renderBindings(){let host=$('bindings');host.replaceChildren();for(let [group,rows] of Object.entries(bindingGroups)){let h=document.createElement('div');h.className='bindHead';h.textContent=group;host.appendChild(h);for(let [id,label] of rows){let row=document.createElement('div');row.className='bindRow';let text=document.createElement('span');text.textContent=label;row.appendChild(text);for(let slot=0;slot<2;slot++){let b=document.createElement('button');b.type='button';b.textContent=editing&&editing.id===id&&editing.slot===slot?'Press key…':keyLabel(draftBindings[id][slot]);b.onclick=()=>{editing={id,slot,group};renderBindings();};row.appendChild(b);}host.appendChild(row);}}let h=document.createElement('small');h.textContent='Esc — Pause / resume (fixed). Mouse — look around. Scroll — zoom.';host.appendChild(h);}function captureBinding(e){if(!editing)return; e.preventDefault();if(e.repeat)return;let {id,slot,group}=editing;let k=e.code;if(k==='Escape'){editing=null;renderBindings();return;}if(['Tab','F5','F11','F12','MetaLeft','MetaRight','AltLeft','AltRight','ControlLeft','ControlRight'].includes(k)||!k){$('bindingStatus').textContent='This key is reserved. Choose another.';return;}let old=draftBindings[id][slot], groups=group==='General'?Object.values(bindingGroups).flat():[...bindingGroups[group],...bindingGroups.General];let conflicts=[];for(let [other] of groups)for(let n=0;n<2;n++)if(!(other===id&&n===slot)&&draftBindings[other][n]===k)conflicts.push([other,n]);if(conflicts.some(([other])=>group==='General'||bindingGroups.General.some(r=>r[0]===other))){$('bindingStatus').textContent='That key is already assigned to a general control.';return;}if(conflicts.some(([other,n])=>other!==id&&!old&&!draftBindings[other][1-n])){$('bindingStatus').textContent='That action needs at least one key. Reassign its key first.';return;}for(let [other,n] of conflicts)draftBindings[other][n]=old;draftBindings[id][slot]=k;editing=null;$('bindingStatus').textContent='Key updated. Apply to save.';renderBindings();}function fillSettings(){refreshExpSettings();$("musicEnabled").value=musicEnabled;draftBindings=JSON.parse(JSON.stringify(bindings));editing=null;$("bindingStatus").textContent="";renderBindings();$("invertPitch").value=invertPitch;$("spatialAudio").value=spatialAudio;for(let k in cfg)$(k).value=cfg[k];$('preset').value=presetName}function showSettings(){savedSkin=progress.skin;active=false;cgPlay(false);keys={};updateEnvAudio();document.querySelectorAll('#settings details').forEach(el=>el.open=false);fillSettings();refreshResetPanel();$('resetConfirm').hidden=true;$('resetResult').textContent='';$('settings').style.display='grid'}$('graphics').onclick=showSettings;$('resetBindings').onclick=()=>{draftBindings=JSON.parse(JSON.stringify(defaultBindings));editing=null;renderBindings();$('bindingStatus').textContent='Defaults restored. Apply to save.';};$('preset').onchange=()=>{let p=$('preset').value;if(presets[p]){for(let k in cfg)$(k).value=presets[p][k]}};for(let k in cfg)$(k).oninput=()=>{$('preset').value='Custom'};$('defaults').onclick=()=>{$('preset').value='Balanced';$('preset').onchange()};$('apply').onclick=()=>{applyExpSettings();editing=null;bindings=draftBindings;updateQuickGuide();musicEnabled=Number($('musicEnabled').value);try{localStorage.setItem('flight.bindings.v1',JSON.stringify(bindings));localStorage.setItem('flight.music.v1',String(musicEnabled));}catch(e){}invertPitch=Number($('invertPitch').value);spatialAudio=Number($('spatialAudio').value);try{localStorage.setItem('flight.controls.v1',JSON.stringify({invertPitch,spatialAudio}))}catch(e){}let previous={...cfg};for(let k in cfg){let el=$(k),v=Number(el.value);if(Number.isFinite(v))cfg[k]=Math.max(el.min===''||el.min===undefined?0:Number(el.min),Math.min(el.max===''||el.max===undefined?1e9:Number(el.max),v))}cfg.far=Math.min(cfg.near,cfg.far);cfg.off=Math.max(cfg.cutoff+100,cfg.off);presetName=$('preset').value;try{localStorage.setItem('flight.graphics.v2',JSON.stringify({cfg,preset:presetName}))}catch(e){}if(previous.quality!==cfg.quality||previous.groundDetail!==cfg.groundDetail){clearTerrain();clearGroundScenery()}else if(previous.groundTextures!==cfg.groundTextures||previous.groundPlants!==cfg.groundPlants||previous.groundRange!==cfg.groundRange)clearGroundScenery();if(previous.groundTextures!==cfg.groundTextures||previous.density!==cfg.density||previous.quality!==cfg.quality){for(let m of detailCache.values())gl.deleteBuffer(m.b);detailCache.clear();invalidateScenery()}$('settings').style.display='none';menu.style.display='grid';renderScale=1;groundRenderScale=1;};let seed=83;function hash(x,z){let n=Math.imul(x|0,374761393)+Math.imul(z|0,668265263)+seed|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296}function noise(x,z){let i=Math.floor(x),j=Math.floor(z),a=x-i,b=z-j;a=a*a*(3-2*a);b=b*b*(3-2*b);return (hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b}const names=['ALPINE GIANTS','TEMPERATE FOREST','SANDSTONE CANYONS','VOLCANIC BADLANDS','TROPICAL ARCHIPELAGO','GREAT PLAINS','DUNE SEA','FROZEN TUNDRA','KARST TOWERS','OCEAN ABYSS','RED MESAS','COASTAL FJORDS','SALT FLATS','EMERALD WETLANDS','BASALT PLATEAU','CRIMSON CRATERS','GLACIAL ICE SHEET','ROLLING SAVANNA','LAVENDER HIGHLANDS','CRYSTAL BARRENS','LAVA RIFTS','MUSHROOM BASIN','GOLDEN STEPPE','BLACK SAND COAST','MISTY MOORLANDS','OASIS BASIN','THORN SCRUB','MARBLE UPLANDS','CANYON LABYRINTH','STORM PEAKS','BOREAL TAIGA','BADLANDS','RIVER DELTA','TROPICAL RAINFOREST','LOESS HILLS','COASTAL DUNES','GLACIAL MORAINE','LIMESTONE PAVEMENT','HIGH DESERT','RIFT VALLEY','COASTAL CHALK CLIFFS','TABLE MOUNTAINS','LIMESTONE SINKHOLES','FLOODED KARST','FROST SHATTERED RIDGES','SANDSTONE DOMES','BRAIDED RIVER PLAINS','PAMPAS','CLOUD FOREST','BOULDER FIELDS','CALDERA LAKES','COASTAL LAGOONS','POLAR DESERT','RAIN SHADOW BASIN','SCORIA FIELDS','CUESTA RIDGES','SERRATED ALPINE RANGE','CORAL ATOLLS','LATERITE PLATEAU','HEATHER UPLANDS','MANGROVE COAST','WIND CARVED DESERT','GYPSUM DUNES','GLACIAL OUTWASH','MEANDERING FLOODPLAINS','RIVER GORGES','TEMPERATE RAINFOREST','ASPEN HIGHLANDS','COASTAL PRAIRIE','CYPRESS SWAMPS','GLACIAL LAKE DISTRICT','PINE BARRENS','KOPJE SAVANNA','BAMBOO HILLS','SANDSTONE ESCARPMENTS','ROCKY TIDAL FLATS','PERIGLACIAL STEPPE','VOLCANIC ISLANDS','DUNED GRASSLAND','LIMESTONE VALLEYS','HIMALAYAN MASSIFS','COASTAL SEA STACKS','REDWOOD VALLEYS','SALT CANYONS','ALPINE LAKE BASINS','BLACK BASALT COLUMNS','CLOUD-SWEPT TEPUI','MOSSY LAVA FIELDS','SANDSTONE SLOT CANYONS','SNOWY VOLCANIC RANGE','SILVER BIRCH HILLS','COASTAL MANGROVE ISLANDS','HIGH ANDES STEPPE','TROPICAL LIMESTONE RIDGES','PAINTED BADLANDS','INLAND SALT BASINS','WIND-SCULPTED GRANITE','FLOODED CYPRESS FOREST','GLACIAL CIRQUES','GOLDEN ASPEN CANYONS','CORAL SHELF','DESERT INSELBERGS','EMERALD ESCARPMENTS','ARCTIC FJORD WALLS'];
const palettes=[[.40,.43,.46],[.19,.34,.17],[.70,.36,.20],[.23,.21,.20],[.21,.48,.25],[.46,.58,.27],[.78,.57,.30],[.46,.48,.43],[.43,.48,.32],[.07,.23,.32],[.60,.29,.18],[.27,.38,.29],[.84,.82,.72],[.26,.43,.25],[.29,.30,.31],[.51,.26,.21],[.70,.82,.88],[.55,.51,.25],[.45,.40,.49],[.43,.57,.58],[.28,.20,.18],[.40,.34,.27],[.63,.53,.28],[.17,.18,.19],[.32,.39,.27],[.60,.48,.25],[.42,.45,.25],[.68,.68,.62],[.65,.30,.17],[.40,.44,.48],[.20,.32,.24],[.57,.40,.29],[.36,.48,.29],[.15,.35,.20],[.56,.52,.32],[.73,.66,.46],[.45,.48,.47],[.56,.59,.51],[.53,.43,.32],[.48,.43,.30],[0.72, 0.75, 0.68],[0.47, 0.37, 0.26],[0.43, 0.49, 0.34],[0.27, 0.47, 0.38],[0.48, 0.52, 0.55],[0.68, 0.37, 0.22],[0.48, 0.56, 0.4],[0.52, 0.59, 0.34],[0.18, 0.37, 0.24],[0.48, 0.46, 0.4],[0.32, 0.39, 0.32],[0.47, 0.6, 0.43],[0.66, 0.7, 0.7],[0.65, 0.49, 0.3],[0.29, 0.24, 0.21],[0.58, 0.43, 0.29],[0.48, 0.51, 0.54],[0.72, 0.72, 0.5],[0.58, 0.28, 0.17],[0.43, 0.38, 0.42],[0.22, 0.39, 0.24],[0.74, 0.56, 0.35],[0.85, 0.82, 0.72],[0.55, 0.58, 0.55],[0.32, 0.48, 0.27],[0.47, 0.39, 0.29],[0.15, 0.31, 0.2],[0.4, 0.49, 0.24],[0.46, 0.55, 0.3],[0.21, 0.35, 0.24],[0.35, 0.44, 0.4],[0.37, 0.43, 0.26],[0.55, 0.48, 0.28],[0.22, 0.43, 0.23],[0.65, 0.4, 0.26],[0.48, 0.49, 0.43],[0.51, 0.52, 0.43],[0.28, 0.34, 0.27],[0.59, 0.56, 0.34],[0.4, 0.48, 0.31],[0.43,0.47,0.5],[0.48,0.47,0.41],[0.22,0.32,0.19],[0.72,0.63,0.48],[0.36,0.47,0.44],[0.23,0.25,0.28],[0.32,0.39,0.27],[0.27,0.33,0.25],[0.76,0.39,0.25],[0.53,0.56,0.6],[0.43,0.52,0.34],[0.27,0.42,0.29],[0.52,0.48,0.34],[0.34,0.48,0.27],[0.68,0.41,0.35],[0.8,0.78,0.65],[0.53,0.53,0.5],[0.24,0.36,0.24],[0.54,0.62,0.68],[0.57,0.51,0.29],[0.46,0.65,0.55],[0.62,0.47,0.31],[0.29,0.43,0.24],[0.49,0.57,0.62]];
const flatBiomes=new Set([5,9,12,13,22,24,32,35,46,47,51,52,57,60,62,63,64,68,69,75,91,95,97,100]),wetBiomes=new Set([4,9,11,13,23,32,35,40,43,46,50,51,57,60,63,64,66,68,69,70,73,75,77,79,81,82,84,86,91,93,97,98,100,102,103]),snowBiomes=new Set([0,7,11,16,29,30,36,44,52,56,63,70,76,80,89,92,98,103]),dryBiomes=new Set([2,3,6,10,12,14,15,20,22,25,26,28,31,35,38,39,41,45,49,53,54,55,58,61,62,72,74,78,83,85,88,92,94,95,96,101]);
// Visual-only geology families. The indices refer to the fixed biome table.
// Shapes use the current terrain/scenery meshes and collision footprints.
const geologyStyles=[
 {stone:[.47,.48,.47],form:0,layer:.075,frequency:.21},
 {stone:[.65,.36,.20],form:1,layer:.18,frequency:.115}, // layered sandstone
 {stone:[.205,.225,.24],form:2,layer:.085,frequency:.29}, // fractured volcanic rock
 {stone:[.69,.69,.61],form:3,layer:.075,frequency:.18}, // pale limestone
 {stone:[.43,.49,.55],form:4,layer:.10,frequency:.28}, // granite and alpine scree
 {stone:[.82,.78,.67],form:1,layer:.085,frequency:.14}, // salt / gypsum
 {stone:[.57,.275,.205],form:1,layer:.15,frequency:.15} // iron-rich clay
];
const geologyByBiome=new Uint8Array(104);
for(const [family,biomes] of [
 [1,[2,10,28,31,41,45,55,74,88,94]],
 [2,[3,14,20,23,54,77,85,87,89]],
 [3,[8,27,37,40,42,43,57,79,93,100]],
 [4,[0,7,11,29,36,44,49,52,56,63,70,76,80,81,84,92,96,98,103]],
 [5,[12,62,83,95]],
 [6,[15,58,53,61,101]]
])for(const k of biomes)geologyByBiome[k]=family;
function geologyStyle(k){return geologyStyles[geologyByBiome[k]||0]}
function geologyColor(k,base,amount=.60){
 const stone=geologyStyle(k).stone;
 return base.map((v,i)=>v+(stone[i]-v)*amount);
}
function sat(v){return Math.max(0,Math.min(1,v))}function smooth(a,b,v){let t=sat((v-a)/(b-a));return t*t*(3-2*t)}function lerp(a,b,t){return a+(b-a)*t}function ridge(v){return 1-Math.abs(2*v-1)}
// Domain-warped regions. Narrow transitions keep large regional interiors intact.
// Cache the deterministic regional sites; only distances vary per sample.
const regionSites=new Map();
function regionalSites(i,j){let key=i+','+j,site=regionSites.get(key);if(site)return site;site=[];for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++){let u=i+a,v=j+b,k=hash(u+5021,v-9173)<.24?80+Math.floor(hash(u+7191,v+4327)*24):Math.floor(hash(u+319,v-227)*80);site.push([u+.16+.68*hash(u+71,v-18),v+.16+.68*hash(u-22,v+91),k]);}if(regionSites.size>=192)regionSites.delete(regionSites.keys().next().value);regionSites.set(key,site);return site;}
function biomeMix(x,z,onlyRegion=false){if(lumenRange(x,z)<4000)return onlyRegion?1:[1,[1],[1]];let X=x/104000+.8*(noise(x/125000+8,z/125000-19)-.5)+.48*(noise(x/34000,z/34000)-.5),Z=z/82000+.8*(noise(x/125000-41,z/125000+37)-.5)+.48*(noise(x/34000+37,z/34000-21)-.5),sites=regionalSites(Math.floor(X),Math.floor(Z)),best=Infinity,main=0,site;for(let s of sites){let dx=X-s[0],dz=Z-s[1],d=dx*dx+dz*dz;if(d<best){best=d;main=s[2];site=s;}}if(onlyRegion==='site')return site;if(onlyRegion)return main;let nd=Math.sqrt(best),cut=(nd+.16)**2,ids=[],ws=[],sum=0;for(let s of sites){let dx=X-s[0],dz=Z-s[1],d=dx*dx+dz*dz;if(d>cut)continue;let w=1-smooth(0,.16,Math.sqrt(d)-nd);if(w<=0)continue;let idx=ids.indexOf(s[2]);if(idx<0){ids.push(s[2]);ws.push(w)}else ws[idx]+=w;sum+=w;}for(let q=0;q<ws.length;q++)ws[q]/=sum;return [main,ids,ws,site];}
function region(x,z){return biomeMix(x,z,true);}
// Shared geological coordinates computed once even at biome boundaries.
function geo(x,z){let X=x+18000*(noise(x/44000+13,z/44000-7)-.5)+2900*(noise(x/9700-8,z/9700+21)-.5),Z=z+18000*(noise(x/44000-37,z/44000+19)-.5)+2900*(noise(x/9700+41,z/9700-14)-.5);let broad=noise(x/38000+71,z/38000-11),n=noise(X/12600,Z/12600),m=noise(X/2200+9,Z/2200-5),d=noise(X/360,Z/360);return {x,z,X,Z,broad,n,m,d}}
// Irregular, independently sized and offset circular geological features, without repeating sine grids.
function radial(X,Z,scale,tag){let i=Math.floor(X/scale),j=Math.floor(Z/scale),best=10,variant=.5;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){let a=i+dx,b=j+dz,px=(a+.13+.74*hash(a+tag,b-71))*scale,pz=(b+.13+.74*hash(a-34,b+tag))*scale,rad=scale*(.25+.29*hash(a+tag+12,b+94)),r=Math.hypot(X-px,Z-pz)/rad;if(r<best){best=r;variant=hash(a+92,b-tag)}}return [best,variant]}
function channel(X,Z,scale,tag){return Math.abs(noise(X/scale+tag,Z/scale-tag)-.5)*2}
const highRelief=new Set([0,2,3,8,10,11,14,20,27,28,29,36,38,39,41,44,45,50,53,55,56,65,74,79,80,83,85,86,88,89,92,93,96,98,99,101,102,103]);
const coastalRelief=new Set([4,11,23,40,43,51,57,75,77,81,91,100,103]);
function land(g,k){let h=landBase(g,k);if(h>0&&!flatBiomes.has(k)){let r=highRelief.has(k)?1.52:1.24;if(coastalRelief.has(k))r=1.14;let envelope=.82+.37*g.broad+.24*noise(g.x/62000+131,g.z/62000-191);h*=lerp(1,r*envelope,smooth(30,350,h));}h=Math.min(15000,h);if(h<30||![0,1,2,8,10,11,14,18,20,27,28,29,30,31,33,36,38,39,40,41,44,45,48,50,53,55,56,58,61,65,66,67,73,74,79].includes(k))return h;let {x,z,X,Z,broad:B}=g;let gate=smooth(.52,.72,noise(X/7200+103,Z/7200-31)),v=noise(X/1900+51,Z/1900-82)+.075*(noise(x/180,z/180)-.5),edge=smooth(.475,.505,v),relief=(55+240*B)*gate*smooth(30,160,h);return h+relief*edge;}
function landBase(g,k){let {x,z,X,Z,broad:B,n,m,d}=g;switch(k){
case 0:case 29:{let valley=channel(X,Z,10500,31),range=smooth(.045,.50,valley),r=ridge(noise(X/5100,Z/5100)),rr=ridge(noise(X/1400+19,Z/1400-13)),mass=1700+5400*B;return 110+range*(mass*(.36+.64*r**2)*(.74+.26*rr)+m*1050)+d*100+(k===29?450:0)}
case 1:return 55+300*n+230*m**1.4+45*d;
case 2:case 28:{let v=channel(X,Z,k===2?6800:3600,14),side=channel(X,Z,1750,82),wall=smooth(.018,.22,v)*(.72+.28*smooth(.03,.26,side)),h=wall*(900+3300*B);return 18+h*(.92+.08*noise(X/600,Z/600))+m*90;}
case 3:{let [r,v]=radial(X,Z,22000,77),cone=Math.max(0,1-r),crater=1-smooth(.10,.24,r),flanks=ridge(noise(X/2500,Z/2500));return 65+cone**1.4*(1800+4300*v)*(1-.55*crater)+flanks*160*cone+180*n+70*d;}
case 4:{let atoll=noise(X/7700,Z/7700),r=ridge(noise(X/2300,Z/2300));return (atoll-.57)*(650+2700*B)+Math.max(0,atoll-.6)*r*1300-28;}
case 5:return 18+65*n+35*m+3*d;
case 6:case 35:{let theta=6.28*noise(x/48000+25,z/48000),along=Math.cos(theta)*X+Math.sin(theta)*Z,phase=along/(k===6?410:280)+3*noise(X/5000,Z/5000),h=(.5+.5*Math.sin(phase))**2;return (k===6?60:2)+h*(k===6?35+340*B:18+80*B)+55*n;}
case 7:return 35+210*n+85*m+28*d-32*(1-smooth(.03,.19,channel(X,Z,2400,9)));
case 8:{let [r,v]=radial(X,Z,3200,52),tower=(1-smooth(.10,.65,r));return 22+tower**1.35*(450+2450*v)+95*m+40*d;}
case 9:return -1000-2700*B+900*n;
case 10:{let mesa=smooth(.39,.49,noise(X/6300,Z/6300)),edge=smooth(.1,.6,mesa);return 65+edge*(650+2200*B)+80*m+45*d;}
case 11:{let fjord=channel(X,Z,9300,45),wall=smooth(.075,.36,fjord),r=ridge(noise(X/4200,Z/4200));return -160+wall*(1100+4400*B)*(.45+.55*r)+70*d;}
case 12:return 7+3*n+1.3*m+.6*d;
case 13:return -15+32*n+21*m+4*d;
case 14:{let h=300+1800*n+550*m,step=160+180*B,a=h/step;return 70+step*(Math.floor(a)+smooth(.67,1,a%1))+55*d;}
case 15:{let [r,v]=radial(X,Z,15500,164),rim=Math.exp(-(((r-.67)/.16)**2));return 35+rim*(250+2300*v)+170*n-60*(1-smooth(.35,.6,r));}
case 16:return 250+1750*B+900*n+450*ridge(noise(X/3700,Z/3700));
case 17:return 55+240*n+155*m+25*d;
case 18:return 95+600*n+300*m**2+38*d;
case 19:{let [r,v]=radial(X,Z,2800,192);return 120+800*n+140*m+(1-smooth(.06,.65,r))**2*(350+1700*v);}
case 20:{let v=channel(X,Z,5200,92);return 55+smooth(.025,.34,v)*(800+3300*B)+180*m+70*d;}
case 21:return 70+420*n+230*m**2+25*d;
case 22:return 30+100*n+35*m+5*d;
case 23:{let shore=noise(X/11000,Z/11000);return (shore-.5)*850+80*m+35*d;}
case 24:return 35+200*n+100*m+16*d;
case 25:{let [r,v]=radial(X,Z,18000,229);return -20+smooth(.13,.8,r)*(280+650*v)+45*m;}
case 26:return 35+290*n+140*m+20*d;
case 27:return 140+700*n+400*m+900*smooth(.64,.83,noise(X/5500,Z/5500))+50*d;
case 30:return 80+450*n+260*m+35*d;
case 31:{let gully=channel(X,Z,1100,87),larger=channel(X,Z,6400,11);return 45+smooth(.015,.36,gully)*smooth(.04,.43,larger)*(450+1100*B)+55*d;}
case 32:return -9+25*n+18*m;
case 33:return 40+650*n+420*m**1.4+45*d;
case 34:return 45+580*n+240*m+22*d;
case 36:{let v=channel(X,Z,5800,15);return 40+smooth(.06,.55,v)*(450+1800*B)+220*m+55*d;}
case 37:return 80+450*n+150*m+35*d-30*(1-smooth(.01,.12,channel(X,Z,470,9)));
case 38:return 150+650*n+1000*smooth(.55,.85,noise(X/8300,Z/8300))+100*m+40*d;
case 39:{let rift=channel(X,Z,15000,95);return 50+smooth(.10,.28,rift)*(1200+2400*B)+120*m;}
case 40:{let coast=noise(X/17000,Z/17000);return -65+smooth(.43,.49,coast)*(130+420*B)+m*50;}
case 41:{let [r,v]=radial(X,Z,11500,340);return 80+(1-smooth(.42,.62,r))*(900+2900*v)+70*m;}
case 42:{let [r,v]=radial(X,Z,2400,341);return 350+700*n+170*m-(1-smooth(.12,.60,r))*(170+500*v);}
case 43:{let [r,v]=radial(X,Z,5100,342);return -85+(1-smooth(.10,.70,r))*(400+1800*v)+40*m;}
case 44:{let a=ridge(noise(X/4100,Z/4100)),b=ridge(noise(X/850,Z/850));return 240+a**2*(1300+2900*B)*(.55+.45*b)+120*m;}
case 45:{let [r,v]=radial(X,Z,6200,344);return 75+Math.max(0,1-r*r)**1.7*(450+2200*v)+65*m;}
case 46:{
 // Preserve the original submerged mission sites and their approach beaches.
 const plain=15+45*n+28*m;
 for(const s of diveShores){
  const r=Math.hypot(x-s.x,z-s.z-140);
  if(r>=660)continue;
  const a=channel(X,Z,6300,345),b=channel(X+900,Z,2700,37);
  return plain-(75*(1-smooth(.025,.17,a))+28*(1-smooth(.012,.09,b)))*(1-smooth(240,660,r));
 }
 return plain;
}
case 47:return 22+38*n+18*m+3*d;
case 48:{let r=ridge(noise(X/3900,Z/3900));return 300+1300*B+950*r*r+280*m;}
case 49:return 95+520*n+160*m+100*ridge(noise(X/650,Z/650))**3;
case 50:{let [r,v]=radial(X,Z,23000,350);return -140+smooth(.31,.62,r)*(600+1800*v)+Math.exp(-(((r-.70)/.14)**2))*1100*v+100*m;}
case 51:{let [r,v]=radial(X,Z,13000,351);return -45+smooth(.42,.53,r)*(100+250*v)+30*m;}
case 52:return 55+140*n+70*m+18*d;
case 53:{let [r,v]=radial(X,Z,33000,353);return 90+smooth(.25,.86,r)*(850+2400*v)+80*m;}
case 54:{let [r,v]=radial(X,Z,5500,354);return 100+Math.max(0,1-r)**1.55*(450+1200*v)-160*(1-smooth(.08,.23,r))+100*m;}
case 55:{let a=noise(X/6800,Z/6800)*5,frac=a%1;return 150+Math.floor(a)*220+smooth(.0,.85,frac)*210+80*m;}
case 56:{let a=ridge(noise(X/5400,Z/5400)),b=ridge(noise(X/1300,Z/1300)),v=channel(X,Z,12500,356);return 180+smooth(.03,.40,v)*a**2*(2500+4900*B)*(.5+.5*b)+120*m;}
case 57:{let [r,v]=radial(X,Z,11000,357);return -80+Math.exp(-(((r-.63)/.115)**2))*(105+85*v)+25*m;}
case 58:{let a=smooth(.40,.55,noise(X/9800,Z/9800));return 60+a*(600+1100*B)+100*m;}
case 59:return 130+650*n+220*m+35*d;
case 60:return -18+55*n+12*m;
case 61:{let a=channel(X,Z,2700,361),b=ridge(noise(X/730,Z/730));return 80+smooth(.04,.44,a)*(300+1700*B)*(.60+.4*b)+60*m;}
case 62:{let t=6.28*noise(x/41000+12,z/41000),a=(X*Math.cos(t)+Z*Math.sin(t))/260+4*noise(X/3000,Z/3000);return 25+(.5+.5*Math.sin(a))**2*(35+110*B)+15*n;}
case 63:return 40+190*n+75*m;
case 64:return 35+95*n+35*m;
case 65:return 180+smooth(.02,.40,channel(X,Z,4600,412))*(700+1800*B)+90*m;
case 66:return 180+1900*n*n+260*m;
case 67:return 350+1400*n+220*m;
case 68:return 24+95*n+35*m;
case 69:return 12+32*n+13*m;
case 70:return 65+380*n+110*m-220*(1-smooth(.35,1.1,radial(X,Z,6200,415)[0]));
case 71:return 60+220*n+70*m;
case 72:return 85+180*n+620*(1-smooth(.15,.85,radial(X,Z,3100,417)[0]));
case 73:return 160+1150*n*n+150*m;
case 74:return 150+(Math.floor((n+.13*m)*7)+smooth(.85,1,((n+.13*m)*7)%1))*180+80*m;
case 75:return -16+95*n+28*m;
case 76:return 80+350*n+90*m;
case 77:return -250+2300*(1-smooth(.15,1.2,radial(X,Z,14500,419)[0]))+90*m;
case 78:return 50+150*n+55*ridge(noise(X/490,Z/490));
case 79:return 130+smooth(.02,.65,channel(X,Z,3800,421))*(500+1000*n)+100*m;
case 80:{let r=ridge(noise(X/6700,Z/6700)),v=channel(X,Z,13500,480);return 550+smooth(.02,.48,v)*(3100+6500*B)*(.30+.70*r**2)+m*240;}
case 81:{let [r,v]=radial(X,Z,3600,481);return -120+(1-smooth(.25,.63,r))*(260+1300*v)+75*n;}
case 82:{let v=channel(X,Z,7500,482);return 75+smooth(.04,.42,v)*(400+1700*B)+300*m;}
case 83:{let v=channel(X,Z,4600,483);return 45+smooth(.01,.24,v)*(550+1800*B)+80*m;}
case 84:{let [r,v]=radial(X,Z,12500,484);return 120+smooth(.23,.86,r)*(850+3000*v)+240*m;}
case 85:{let a=noise(X/4600,Z/4600)*7;return 100+(Math.floor(a)+smooth(.77,1,a%1))*(140+120*B)+m*45;}
case 86:{let [r,v]=radial(X,Z,15500,486);return 90+(1-smooth(.47,.61,r))*(1300+3500*v)+120*m;}
case 87:{return 130+520*n+220*ridge(noise(X/750,Z/750))**3+65*d;}
case 88:{let v=channel(X,Z,3200,488),q=channel(X,Z,900,489);return 30+smooth(.012,.13,v)*smooth(.025,.23,q)*(900+2400*B)+70*m;}
case 89:{let [r,v]=radial(X,Z,17500,490);return 350+Math.max(0,1-r)**1.1*(2500+5200*v)*(1-.43*(1-smooth(.11,.24,r)))+180*m;}
case 90:{return 220+1050*n*n+440*m+45*d;}
case 91:return -19+58*smooth(.42,.67,n)+14*m;
case 92:{return 1100+2400*B+smooth(.04,.4,channel(X,Z,9000,492))*ridge(noise(X/3900,Z/3900))*(900+2100*n)+180*m;}
case 93:{let v=channel(X,Z,4200,493);return 70+smooth(.04,.38,v)*(450+2000*B)*(.45+.55*ridge(noise(X/1600,Z/1600)))+140*m;}
case 94:{return 100+smooth(.02,.37,channel(X,Z,1450,494))*(350+1250*B)+190*n+40*d;}
case 95:{let [r,v]=radial(X,Z,25000,495);return 12+smooth(.35,.9,r)*(220+800*v)+12*m;}
case 96:{let [r,v]=radial(X,Z,4500,496);return 180+500*n+Math.max(0,1-r*r)**2*(550+2200*v)+90*m;}
case 97:return -8+33*n+17*m;
case 98:{let [r,v]=radial(X,Z,7600,498);return 260+smooth(.24,.65,r)*(1300+3300*v)+250*ridge(noise(X/1300,Z/1300));}
case 99:{return 200+smooth(.03,.32,channel(X,Z,6100,499))*(500+2000*B)+130*m;}
case 100:{let [r,v]=radial(X,Z,14500,500);return -55+Math.exp(-(((r-.62)/.18)**2))*(65+45*v)+9*m;}
case 101:{let [r,v]=radial(X,Z,6400,501);return 50+Math.max(0,1-r)**1.35*(450+2500*v)+80*n;}
case 102:{let v=smooth(.44,.49,noise(X/8100,Z/8100));return 100+v*(700+2900*B)+220*m;}
case 103:{let v=channel(X,Z,11500,502),r=ridge(noise(X/4200,Z/4200));return -190+smooth(.045,.34,v)*(1800+5000*B)*(.40+.60*r)+95*m;}
default:return 0;
}}
// Deterministic, cached drainage graph. Each edge must descend and fit the natural landform.
function baseNaturalHeight(x,z,mix=biomeMix(x,z)){let g=geo(x,z),base=0,amp=0;for(let i=0;i<mix[1].length;i++){let k=mix[1][i],w=mix[2][i];base+=land(g,k)*w;amp+=(flatBiomes.has(k)?.08:1)*w}return base+micro(x,z)*amp;}
const extremeCache=new Map();
function extremeSite(i,j){let key=i+','+j;if(extremeCache.has(key))return extremeCache.get(key);let r=hash(i+27111,j-9287),choice=hash(i+192,j-36),f=null;if(r<=.29&&(choice>.82||choice<.12)){let x=(i+.22+.56*hash(i+1917,j+857))*24000,z=(j+.22+.56*hash(i-1239,j+738))*24000,h=baseNaturalHeight(x,z),rad=choice>.82?500+hash(i+42,j)*350:680+hash(i,j+71)*420;let rim=[];for(let q=0;q<8;q++){let a=q*Math.PI/4;rim.push(baseNaturalHeight(x+Math.cos(a)*rad,z+Math.sin(a)*rad));}if(choice>.82&&h>220&&h<6500&&Math.max(h,...rim)-Math.min(h,...rim)<180){f={x,z,rad,h,kind:'crater',depth:90+hash(i+88,j)*70};}else if(choice<.12&&h< -8&&h> -1600&&rim.every(v=>v< -4)){f={x,z,rad,h,kind:'island',peak:65+hash(i+18,j-12)*100};}}if(extremeCache.size>=512)extremeCache.delete(extremeCache.keys().next().value);extremeCache.set(key,f);return f;}
// East-facing valley. The plateau, cirque, lake bed and spillway share this
// elevation function in the terrain worker, scenery worker and game simulation.
function lumenRange(x,z){return Math.max(Math.abs(x-8000),Math.abs(z-8000))}
function lumenBed(x,z){
 const X=x-8000,Z=z-8000;
 if(X*X+Z*Z<=12544)return 202;
 const bend=Z-110*Math.sin(X*.0021);
 const ridge=noise(x/630,z/630),folds=noise(x/162,z/162);
 const shelf=1-smooth(460,1080,Math.abs(X+700));
 const arm=Math.abs(bend);
 const skirt=smooth(390,2120,arm+450*(ridge-.5));
 const crest=skirt*(540+720*ridge+185*folds+97*noise(x/64,z/64));
 const far=smooth(900,3950,X)*(155+490*ridge+230*folds);
 // Preserve the low valley and all landing grades. On the enclosing
 // mountains, replace circular cone summits with connected oblique ridges,
 // broad shoulders and alternating rock faces. Reuse existing noise.
 const oldPeak=(a,b,w,h)=>Math.max(0,1-Math.hypot(X-a,(Z-b)*.93)/w)*h;
 const oldSummits=oldPeak(2090,1740,1140,1320)+oldPeak(3100,-1590,1450,1350)+oldPeak(980,-1390,970,680)+oldPeak(-700,1450,1150,650);
 function ridgePeak(a,b,w,h,cos,sin){
  const dx=X-a,dz=Z-b,u=(dx*cos+dz*sin)/w,v=(-dx*sin+dz*cos)/(w*.69);
  const crooked=v+(ridge-.5)*.23+(folds-.5)*.10;
  const r=Math.hypot(u,crooked);if(r>=1)return 0;
  const shoulder=1-smooth(.12,1,r);
  const face=1-smooth(.025,.92,Math.abs(crooked));
  const taper=(.72+.28*face)*(.90+.17*folds);
  return h*shoulder*taper;
 }
 const ridges=ridgePeak(2090,1740,1230,1320,.83,.56)+ridgePeak(3100,-1590,1510,1350,.80,-.60)+ridgePeak(980,-1390,1000,680,.91,-.41)+ridgePeak(-700,1450,1180,650,.70,.714);
 const high=smooth(440,890,202+crest+oldSummits+far);
 let bed=202+crest+oldSummits+Math.max(-340,Math.min(170,ridges-oldSummits))*high*.88+far+21*folds+32*ridge+5*noise(x/34,z/34);
 const waterZ=-259+92*Math.sin(X/382);
 const lake=Math.hypot((X+970)/1020,(Z+242)/308);
 const river=Math.abs(Z-waterZ)/(84+60*ridge);
 const dist=Math.min(lake,river+.0009*Math.max(0,Math.abs(X+800)-1290));
 bed=lerp(138+25*dist,bed,smooth(.79,1.43,dist));
 const lip=smooth(514,563,-Z);
 const ledge=166+lip*(355+39*folds)+Math.max(0,-Z-610)*.28;
 bed=lerp(bed,ledge,shelf*smooth(425,493,-Z)*(1-smooth(720,1130,-Z)));
 bed=lerp(bed,140,shelf*(1-smooth(440,518,-Z))*smooth(305,400,-Z));
 return lerp(202,bed,smooth(112,243,Math.hypot(X,Z)));
}
// One visual language for the opening valley: deep evergreen stands,
// warm meadow clearings, cool granite and a muted alpine treeline. The
// forest signal matches the ground-scene scatter pattern.
function lumenForestCover(x,z){return smooth(.32,.68,noise(x/310+71,z/310-19)*.72+noise(x/85,z/85)*.28);}
function lumenTreeSpecies(x,z,h){
 const grove=noise(x/270+16,z/270-37);
 return h<680&&grove>.71?67:11;
}
const lumenGeology={layer:.055,frequency:.072};
function lumenSample(x,z){
 const h=lumenBed(x,z),d=171-h;
 const detail=noise(x/220,z/220),forest=lumenForestCover(x,z);
 const treeline=1-smooth(1200,1690,h),woodland=forest*treeline;
 const meadow=[.315+.040*detail,.425+.045*detail,.205+.035*detail];
 const pine=[.105+.033*detail,.235+.040*detail,.128+.033*detail];
 const scree=[.348,.369,.371],shore=[.49,.47,.365];
 const col=meadow.map((v,i)=>lerp(lerp(v,pine[i],woodland*.83),scree[i],smooth(1050,1730,h)*.82));
 // Exposed wet granite around the spillway reads as a rock face even
 // before fine terrain tiles arrive, rather than grass beneath the water.
 const spill=(1-smooth(240,420,Math.abs(x-7260)))*smooth(7340,7400,z)*(1-smooth(7545,7655,z))*smooth(175,245,h);
 const granite=[.255+.06*detail,.292+.05*detail,.31+.05*detail];
 for(let j=0;j<3;j++)col[j]=lerp(col[j],granite[j],spill*.95);
 if(h<190){const t=smooth(171,190,h);for(let j=0;j<3;j++)col[j]=lerp(shore[j],col[j],t)}
 return {h,river:d>0?1:0,pool:0,waterDepth:d,hasWater:true,waterLevel:171,waterGrade:.015,waterKind:3,col,snow:.94,dry:0,wet:.18+spill*.55,ice:0,salt:0,rock:.58+spill*.36,k:1,b:detail,lumen:true};
}
function extremeHeight(x,z,h){
 const reach=lumenRange(x,z);
 if(reach<5600)return lerp(lumenBed(x,z),h,smooth(4000,5600,reach));
 let i=Math.floor(x/24000),j=Math.floor(z/24000);let r=hash(i+27111,j-9287),choice=hash(i+192,j-36);if(r>.29||choice<=.82&&choice>=.12)return h;let cx=(i+.22+.56*hash(i+1917,j+857))*24000,cz=(j+.22+.56*hash(i-1239,j+738))*24000;if(Math.abs(x-cx)>1200||Math.abs(z-cz)>1200)return h;let f=extremeSite(i,j);if(!f)return h;let d=Math.hypot(x-f.x,z-f.z)/f.rad;if(d>=1)return h;let irregular=(noise(x/70,z/70)-.5)*5;if(f.kind==='crater'){let bowl=-f.depth*(1-smooth(.15,.78,d)),rim=38*Math.exp(-Math.pow((d-.78)/.10,2)),w=1-smooth(.82,1,d);return lerp(h,f.h+bowl+rim+irregular,w);}let dome=f.peak*(1-smooth(.15,.72,d))-Math.max(12,Math.min(100,-f.h*.14))*smooth(.55,.85,d);return lerp(h,dome+irregular,1-smooth(.72,1,d));}
function naturalHeight(x,z,mix=biomeMix(x,z)){if(lumenRange(x,z)<4000)return lumenBed(x,z);return extremeHeight(x,z,baseNaturalHeight(x,z,mix));}
function micro(x,z){return (noise(x/75,z/75)-.5)*18+(noise(x/24,z/24)-.5)*4+(noise(x/310,z/310)-.5)*42+(noise(x/3.8,z/3.8)-.5)*.48+(noise(x/1.2,z/1.2)-.5)*.13;}
function riverFactor(k){return wetBiomes.has(k)||[0,1,5,8,17,24,30,33,34,42,46,48,64,65,67,70,71,79].includes(k)?1:0;}
const hydroGrid=480,hydroNodes=new Map(),hydroEdges=new Map(),hydroCells=new Map(),featureCache=new Map();
// A regional site owns one course, independent of tile boundaries and visit order.
// Ocean, reef and salt landscapes keep their existing shorelines.
const lowlandSites=new Set([5,13,24,32,46,60,63,64,68,69,75,91,97]);
const courses=new Map(),riverStep=320;
function meander(c,s){
 return 490*Math.sin(s/1340+c.phase)+185*Math.sin(s/480+c.phase*3)+45*Math.sin(s/194+c.phase*7);
}
function coursePoint(c,s){
 const d=meander(c,s);
 return [c.x+c.u*s-c.v*d,c.z+c.v*s+c.u*d];
}
function lowlandCourse(site){
 const [a,b,k]=site,key=a+','+b;
 if(courses.has(key))return courses.get(key);
 const phase=hash(Math.floor(a),Math.floor(b))*Math.PI*2;
 let best=null,length=9;
 // Search both flow directions along three bearings. Reject dry gaps, ridges,
 // mixed biome margins and protected sites before committing a whole course.
 for(let axis=0;axis<3;axis++){
  const angle=phase+axis*Math.PI/3;
  const c={x:a*104000,z:b*82000,u:Math.cos(angle),v:Math.sin(angle),phase};
  const heights=[];
  for(let i=-125;i<=125;i++){
   const [x,z]=coursePoint(c,i*riverStep),mix=biomeMix(x,z);
   const town=townCandidate(Math.floor(x/TOWN_CELL),Math.floor(z/TOWN_CELL));
   let h=0;
   if(mix[0]===k&&mix[3]?.[0]===a&&mix[3][1]===b&&mix[1].length===1&&
      (!town||Math.hypot(x-town.x,z-town.z)>720)&&lumenRange(x,z)>4800&&
      !stationList.some(p=>Math.hypot(x-p.x,z-p.z)<(p.trail?1450:1000))){
    h=naturalHeight(x,z,mix);
   }
   heights.push(h);
  }
  for(const sign of [1,-1]){
   let levels=[],start=0;
   for(let j=0;j<heights.length;j++){
    const i=sign===1?j:heights.length-1-j,h=heights[i];
    if(h<10||h>500){levels=[];continue}
    const last=levels.at(-1);
    if(last===undefined||h-last>26||last-h>12){levels=[];start=(i-125)*riverStep}
    levels.push(Math.min(h-4,(levels.at(-1)??Infinity)-.08));
    if(levels.length>length){
     length=levels.length;
     best={...c,start,sign,levels};
    }
   }
  }
 }
 return cachePut(courses,key,best,128);
}
function lowlandStream(x,z,h,site){
 if(!site||!lowlandSites.has(site[2]))return null;
 const c=lowlandCourse(site);
 if(!c)return null;
 const dx=x-c.x,dz=z-c.z,s=dx*c.u+dz*c.v;
 const last=c.levels.length-1,t=(s-c.start)*c.sign/riverStep;
 if(t< -1||t>last+1)return null;
 const q=Math.max(0,Math.min(last,t)),along=c.start+q*c.sign*riverStep;
 const lateral=dz*c.u-dx*c.v-meander(c,along);
 if(Math.abs(lateral)>320)return null;
 const i=Math.min(last-1,Math.floor(q)),level=lerp(c.levels[i],c.levels[i+1],q-i);
 const width=(76+24*noise(x/550,z/550))*(.64+.36*smooth(0,3,q)+.25*smooth(last-3,last,q));
 const r=Math.hypot(lateral,s-along)/width;
 if(r>=2.5)return null;
 const bed=level-3.6*(1-r*r),bank=level+3*(r-1);
 const floor=r<=1?bed:lerp(bank,Math.max(level,h),smooth(1,2.5,r));
 const grade=(c.levels[i]-c.levels[i+1])/riverStep;
 // Curving lowland courses carry a tangent directed down the descending
 // segment, including reversed courses. No extra height/hydrology queries.
 const slope=490/1340*Math.cos(along/1340+c.phase)+185/480*Math.cos(along/480+c.phase*3)+45/194*Math.cos(along/194+c.phase*7);
 const current=(.30+.52*smooth(0,.045,grade))*c.sign/Math.hypot(1,slope);
 return {h:floor,level,depth:level-floor,r,grade,bank:1-smooth(1,2.3,r),kind:0,
  flowX:(c.u-c.v*slope)*current,flowZ:(c.v+c.u*slope)*current};
}
function cachePut(m,k,v,limit){if(m.size>=limit)m.delete(m.keys().next().value);m.set(k,v);return v;}
function hydroNode(i,j){let key=i+','+j,n=hydroNodes.get(key);if(n)return n;let x=(i+.27+.46*hash(i+513,j-12))*hydroGrid,z=(j+.27+.46*hash(i-71,j+923))*hydroGrid,m=biomeMix(x,z),h=naturalHeight(x,z,m);return cachePut(hydroNodes,key,{i,j,x,z,h,k:m[0]},24000);}
function downstream(n){if(n.out!==undefined)return n.out;let best=null,grade=.002;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;let b=hydroNode(n.i+dx,n.j+dz),d=Math.hypot(b.x-n.x,b.z-n.z),g=(n.h-b.h)/d;if(g>grade){grade=g;best=b;}}return n.out=best?{i:best.i,j:best.j,x:best.x,z:best.z,h:best.h}:null;}
function catchment(n){if(n.acc!==undefined)return n.acc;let a=1;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;let b=hydroNode(n.i+dx,n.j+dz),o=downstream(b);if(o&&o.i===n.i&&o.j===n.j){a++;for(let zz=-1;zz<=1;zz++)for(let xx=-1;xx<=1;xx++){if(!xx&&!zz)continue;let c=hydroNode(b.i+xx,b.j+zz),p=downstream(c);if(p&&p.i===b.i&&p.j===b.j)a++;}}}return n.acc=a;}
// Both ends stay on their drainage nodes. The same lateral offset drives
// terrain, water, the bicycle and whitewater geometry.
function riverBend(e,t){
 return e.bend*Math.sin(Math.PI*t)*(.72+.48*Math.sin(2*Math.PI*t+e.phase));
}
function riverOffset(e,x,z,t){
 const d=riverBend(e,t);
 return Math.hypot(x-e.x-e.dx*t+e.dz/e.L*d,z-e.z-e.dz*t-e.dx/e.L*d);
}
function crossesOutpost(n,dx,dz,L){
 for(const {x,z,trail} of stationList){
  const radius=trail?700:225;
  if(Math.abs(x-n.x)>L+radius+200||Math.abs(z-n.z)>L+radius+200)continue;
  const t=sat(((x-n.x)*dx+(z-n.z)*dz)/(L*L));
  if(Math.hypot(x-n.x-dx*t,z-n.z-dz*t)<radius+200)return true;
 }
 return false;
}
function candidateReach(i,j){
 const key=i+','+j;
 if(hydroEdges.has(key))return hydroEdges.get(key);
 const n=hydroNode(i,j);
 let e=null;
 if(!flatBiomes.has(n.k)&&riverFactor(n.k)&&n.h>9&&n.h<3700){
  const b=downstream(n);
  if(b&&b.h>9&&riverFactor(hydroNode(b.i,b.j).k)){
   const dx=b.x-n.x,dz=b.z-n.z,L=Math.hypot(dx,dz),grade=(n.h-b.h)/L;
   if(grade<.65&&!crossesOutpost(n,dx,dz,L)){
    const a=catchment(n);
    const width=26+Math.min(10,Math.sqrt(a)*2.6);
    const bend=(hash(i+149,j)<.5?-1:1)*Math.min(64,L*.105);
    e={x:n.x,z:n.z,dx,dz,L,width,depth:1.6+Math.min(2,a*.22),
       y:n.h-6.5,end:b.h-6.5,grade,bend,phase:hash(i,j-121)*6.283,to:b};
    // Reject the entire course if it crosses a ridge or cuts a hanging channel.
    for(let k=0;k<=16;k++){
     const t=k/16,d=riverBend(e,t),x=n.x+dx*t-dz/L*d,z=n.z+dz*t+dx/L*d;
     const level=lerp(e.y,e.end,t),h=naturalHeight(x,z),biome=region(x,z);
     if(h<level-1||h>level+28||flatBiomes.has(biome)||!riverFactor(biome)||lumenRange(x,z)<4100){e=null;break;}
     if(k%4===0){
      const nx=-dz/L*width,nz=dx/L*width;
      if(Math.min(naturalHeight(x+nx,z+nz),naturalHeight(x-nx,z-nz))<level-4){e=null;break;}
     }
    }
   }
  }
 }
 return cachePut(hydroEdges,key,e,24000);
}
function hydroEdge(i,j){
 const e=candidateReach(i,j);
 if(!e)return null;
 if(e.source===undefined){
  // Check raw neighbours only, so visiting tiles in another order cannot
  // change the network or recursively chase an entire watershed.
  e.outlet=!candidateReach(e.to.i,e.to.j);
  e.source=true;
  for(let z=j-1;z<=j+1&&e.source;z++)for(let x=i-1;x<=i+1;x++){
   const b=downstream(hydroNode(x,z));
   if(b&&b.i===i&&b.j===j&&candidateReach(x,z)){e.source=false;break;}
  }
 }
 return e.source&&e.outlet?null:e;
}
function cellEdges(i,j){let key=i+','+j,es=hydroCells.get(key);if(es)return es;es=[];for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){let e=hydroEdge(i+dx,j+dz);if(e)es.push(e);}return cachePut(hydroCells,key,es,12000);}
function streamAt(x,z,h,k,site){
 if(flatBiomes.has(k))return lowlandSites.has(k)?lowlandStream(x,z,h,site||biomeMix(x,z,'site')):null;
 if(h<1||h>3800||!riverFactor(k))return null;
 const es=cellEdges(Math.floor(x/hydroGrid),Math.floor(z/hydroGrid));
 let best=null;
 for(const e of es){
  const t=sat(((x-e.x)*e.dx+(z-e.z)*e.dz)/(e.L*e.L));
  const dist=riverOffset(e,x,z,t);
  if(dist>185)continue;
  const width=e.width*(.92+.22*noise(x/95+14,z/95-22))*
    (e.source?.53+.47*smooth(0,.35,t):1);
  let r=dist/width,level=lerp(e.y,e.end,t),depth=e.depth,poolBlend=0;
  // A channel that runs into a depression spreads into a sheltered pool.
  // Limit the shoreline by local relief instead of carving a circular wall.
  if(e.outlet){
   const radius=74+39*noise(x/80,z/80)+16*noise(x/39,z/39);
   const pool=Math.hypot(x-e.to.x,z-e.to.z)/radius+
     .85*smooth(8,22,h-e.end)+smooth(0,5,e.end-h);
   if(pool<r){
    const blend=smooth(0,.65,r-pool);poolBlend=blend;
    r=pool;
    level=lerp(level,e.end,blend);
    depth+=blend*1.8;
   }
  }
  if(r>2.8||best&&r>=best.r)continue;
  if(r>1&&(h<level-5||h>level+Math.max(30,width*2.2)))continue;
  const bed=level-depth*(1-Math.min(1,r)**2);
  const bank=level+(r-1)*Math.min(3.8,depth*1.9);
  const target=r<=1?bed:lerp(bank,h,smooth(1,2.8,r));
  let H=lerp(h,Math.min(h,target),1-smooth(2.25,2.8,r));
  if(r>1)H=Math.max(level+.015,H);
  // Derivative of riverBend; the direction follows the bend instead of
  // cutting directly across it. Sheltered terminal pools slow the current.
  const wave=2*Math.PI*t+e.phase;
  const turn=e.bend*(Math.PI*Math.cos(Math.PI*t)*(.72+.48*Math.sin(wave))+.96*Math.PI*Math.sin(Math.PI*t)*Math.cos(wave))/e.L;
  const current=(.39+.61*smooth(.005,.48,e.grade))*(1-.88*poolBlend)/Math.hypot(1,turn);
  best={h:H,level,depth:level-H,r,grade:e.grade,bank:1-smooth(1,2.4,r),kind:0,
   flowX:(e.dx-e.dz*turn)/e.L*current,flowZ:(e.dz+e.dx*turn)/e.L*current};
 }
 return best;
}
// Pools form only in natural low points with an enclosing rim and a low spill elevation.
function localFeature(x,z,k,h){if(lowlandSites.has(k))return null;if(lumenRange(x,z)<4000)return null;let size=680,i=Math.floor(x/size),j=Math.floor(z/size),key=i+','+j+','+k,f=featureCache.get(key);if(f===undefined){let wet=wetBiomes.has(k)||[1,5,17,24,30,33,42,46,48,64,67,69,70,73].includes(k),dry=dryBiomes.has(k)||[6,25,26,35,61].includes(k),chance=hash(i+847,j-261);f=null;if((wet&&chance<.64)||(dry&&chance<.22)){let cx=(i+.32+.36*hash(i+82,j-71))*size,cz=(j+.32+.36*hash(i-21,j+93))*size,rad=50+hash(i+46,j+17)*83,kind=dry&&!wet?1:2;let best=naturalHeight(cx,cz),bx=cx,bz=cz;for(let a=0;a<8;a++){let ang=a*Math.PI/4,px=cx+Math.cos(ang)*rad*.5,pz=cz+Math.sin(ang)*rad*.5,y=naturalHeight(px,pz);if(y<best){best=y;bx=px;bz=pz;}}cx=bx;cz=bz;let rim=Infinity,hi=-Infinity,valid=true;for(let a=0;a<16;a++){let ang=a*Math.PI/8,px=cx+Math.cos(ang)*rad,pz=cz+Math.sin(ang)*rad,y=naturalHeight(px,pz);rim=Math.min(rim,y);hi=Math.max(hi,y);if(region(px,pz)!==k)valid=false;}let level=Math.min(rim-1.1,best+(kind===1?3.8:6.0));if(valid&&best>4&&best<1800&&level>best+.65&&hi-best<rad*.30&&cx-rad>i*size&&cx+rad<(i+1)*size&&cz-rad>j*size&&cz+rad<(j+1)*size)f={cx,cz,rad,kind,level};}cachePut(featureCache,key,f,9000);}if(!f)return null;let d=Math.hypot(x-f.cx,z-f.cz)/f.rad;if(d>=1)return null;if(h===undefined)h=naturalHeight(x,z);let H=h; // Preserve the actual basin bed and irregular shoreline.
// Keep a dry outer rim even where tiny unsampled depressions could escape the basin.
if(d>.86)H=Math.max(h,lerp(h,Math.max(h,f.level+.4),smooth(.86,1,d)));let depth=f.level-H,water=depth>0?1:0,blend=(1-smooth(.68,1,d))*(1-smooth(1,5,Math.max(0,-depth)));return {...f,d,h:H,depth,water,blend,bank:1-smooth(.2,3,Math.abs(depth)),grade:0};}
function hydrology(x,z,h,k,site){if(lumenRange(x,z)<4000)return h<171?{h,level:171,depth:171-h,grade:.015,bank:0,kind:3}:null;let r=streamAt(x,z,h,k,site),f=localFeature(x,z,k,h);if(f&&(!r||f.depth>r.depth))return f;return r;}
function height(x,z,mix=biomeMix(x,z)){let h=naturalHeight(x,z,mix),w=hydrology(x,z,h,mix[0],mix[3]);return w&&w.depth>0?w.h:terraceHeight(x,z,w?w.h:h);}
function rawHeight(x,z,mix=biomeMix(x,z)){return naturalHeight(x,z,mix);}
function waterAt(x,z,k){let mix=biomeMix(x,z);if(k===undefined)k=mix[0];let h=naturalHeight(x,z,mix);if(h<=0)return 1;let w=hydrology(x,z,h,k);return w&&w.depth>.015?1:0;}
function dryFootprint(x,z,r,k){if(waterAt(x,z,k)>.06)return false;for(let [dx,dz] of [[r,0],[-r,0],[0,r],[0,-r],[r*.707,r*.707],[-r*.707,r*.707],[r*.707,-r*.707],[-r*.707,-r*.707]])if(waterAt(x+dx,z+dz)>.06)return false;return true;}

const TOWN_CELL=16000,TOWN_RADIUS=90,TOWN_CACHE=new Map();
// World-fixed work sites shared by both mesh workers and the simulator.
// Local coordinates are east, elevation and north in metres.
const stations = {
  mesa:{name:'Sandstone Field',x:-38921,y:1127,z:21434,strip:true},
  marsh:{name:'Floodplain Ridge',x:-55660,y:773,z:-17726,rescue:true},
  aspen:{name:'Aspen Exchange',x:-180926,y:1918,z:-124604},
  delta:{name:'Cypress Airfield',x:-122060,y:9,z:-265092,strip:true},
  braid:{name:'River Post',x:28781,y:61,z:-299424}
};
Object.assign(stations,{
 pine:{name:'Juniper Station',x:110000,y:1010,z:-256000,trail:[[0,0,55],[36,2,72],[62,5,111],[99,9,136],[142,13,128],[175,16,92],[209,18,77],[252,20,95],[278,24,138]]},
 storm:{name:'Thunderhead',x:190000,y:2197,z:-234000,weather:'Thunderstorm',species:'eagle'},
 ice:{name:'Whitecap Refuge',x:170000,y:3048,z:-153000,rescue:true,weather:'Snow'},
 bluff:{name:'Red Bluff',x:150000,y:1175,z:-215000},
 meadow:{name:'Elk Meadow',x:130000,y:2517,z:-148000,species:'elk'},
 peak:{name:'High Ridge Observatory',x:90000,y:2469,z:-114000,lens:true},
 bay:{name:'Lantern Bay',x:60000,y:14,z:-276100,sea:true},
 reef:{name:'Salt House',x:60000,y:18,z:-268700,ruins:true},
 wreck:{name:'Keel Sound',x:60000,y:11,z:-254895,sea:true},
 archive:{name:'Stone Archive',x:210000,y:1102,z:-296000,ruins:true},
 pass:{name:'Survey Pass',x:180000,y:946,z:-290000,trail:[[0,0,55],[-42,-1,66],[-78,-4,88],[-98,-6,130],[-142,-9,151],[-182,-11,123],[-216,-13,90],[-261,-14,88],[-300,-16,121]]},
 cape:{name:'Starwatch Point',x:60000,y:15,z:-250705,lens:true,sea:true},
 saddle:{name:'Windgap Saddle',x:140000,y:1962,z:-279000,trail:[
  [0,0,55],[38,-4,78],[67,-10,121],[112,-15,147],[158,-15,122],[191,-11,79],
  [239,-6,69],[281,-1,99],[309,4,149],[358,10,159],[401,16,122],[451,21,105]]},
 summit:{name:'Sunrise Observatory',x:100000,y:3403,z:-135000,lens:true},
 vault:{name:'Vault of Tides',x:120000,y:864,z:-260000,ruins:true}
});
const stationList=Object.values(stations);
const diveShores=stationList.filter(s=>s.sea);
const runways=stationList.filter(s=>s.strip);
// Keep a full terrain cell of flat shoulder beyond the pavement. Otherwise
// a triangle interpolating from outside the grade can bury the threshold.
const runwayHalfLength=152,runwayCell=20,runwayGrade=runwayHalfLength+runwayCell;
function runwayTile(cx,cz,size){
 for(const s of runways){
  if(Math.abs(cx-s.x)<=size/2+runwayHalfLength&&Math.abs(cz-s.z)<=size/2+20)return true;
 }
 return false;
}
stations.aspen.trail=[[0,0,55],[-28,-3,92],[-67,-5,132],[-110,-6,138],[-147,-6,108],
 [-182,-6,73],[-222,-6,68],[-264,-4,97],[-294,-3,129],[-329,-5,130],[-362,-8,121]];
stations.braid.trail=[[0,0,55],[43,0,83],[88,0,120],[140,0,116],[191,0,75],
 [240,0,74],[291,0,109],[340,0,130],[395,0,106],[452,0,62],[498,0,68],[541,0,112],[600,0,116]];
// Terrain samples far outnumber stations. Bucket by east coordinate and
// include the entire blending margin on either side of each cell boundary.
const stationColumns=new Map();
for(const s of stationList){
 const reach=s.trail?690:280;
 for(let col=Math.floor((s.x-reach)/2048);col<=Math.floor((s.x+reach)/2048);col++){
  if(!stationColumns.has(col))stationColumns.set(col,[]);
  stationColumns.get(col).push(s);
 }
}
function outpostAt(x,z){
 const sites=stationColumns.get(Math.floor(x/2048));
 if(sites)for(const s of sites){
  if(Math.abs(s.x-x)<=(s.trail?690:280)&&Math.abs(s.z-z)<=235)return s;
 }
 return null;
}
function trailProfile(s,x,z){
 let near=1e9,y=0,leg=0;
 for(let i=1;i<s.trail.length;i++){
  const [ax,ay,az]=s.trail[i-1],[bx,by,bz]=s.trail[i];
  const u=bx-ax,v=bz-az,t=sat(((x-ax)*u+(z-az)*v)/(u*u+v*v));
  const d=(x-ax-u*t)**2+(z-az-v*t)**2;
  if(d<near){near=d;y=lerp(ay,by,t);leg=i}
 }
 return {distance:Math.sqrt(near),y:s.y+y,leg};
}
function stationGrade(s,wx,wz,h,paint){
 const x=wx-s.x,z=wz-s.z;
 const east=Math.abs(x)-(s.strip?runwayGrade:54),north=Math.abs(z)-58;
 const yard=Math.max(east,s.sea&&north>0&&z>0?north*65/40:north);
 let value=lerp(s.y,h,smooth(0,65,yard));
 if(s.trail&&z>20){
  const line=trailProfile(s,x,z),end=s.trail.at(-1);
  const d=Math.hypot(x-end[0],z-end[2]);
  value=lerp(line.y,value,smooth(6,28,line.distance));
  value=lerp(s.y+end[1],value,smooth(13,31,d));
  if(paint){
   const cover=1-smooth(2.5,4.6,line.distance);
   for(let i=0;i<3;i++)paint[i]=lerp(paint[i],[.47,.36,.23][i],cover);
  }
 }
 return value;
}
// Use the exact graded surface under structures and in the riding lane.
// Coarse terrain tiles during resume can be tens of metres off the pad.
function fieldSurface(s,x,z){
 const a=x-s.x,b=z-s.z;
 if(Math.abs(a)<=(s.strip?runwayGrade:54)&&Math.abs(b)<=58)return stationGrade(s,x,z,s.y);
 if(s.trail&&b>20){
  const end=s.trail.at(-1);
  if(Math.hypot(a-end[0],b-end[2])<=13)return s.y+end[1];
  const line=trailProfile(s,a,b);
  if(line.distance<=6)return line.y;
 }
 return null;
}
function stationClearing(x,z,pad=0){
 const s=outpostAt(x,z);
 if(!s)return false;
 const a=x-s.x,b=z-s.z;
 if(Math.abs(a)<(s.strip?172:63)+pad&&Math.abs(b)<65+pad)return true;
 if(s.sea&&Math.abs(a)<24+pad&&b>50&&b<105)return true;
 if(!s.trail||b<20)return false;
 const end=s.trail.at(-1);
 return Math.hypot(a-end[0],b-end[2])<20+pad||trailProfile(s,a,b).distance<10+pad;
}
// Put signposts outside the turn. Cutting a corner should not hit the marker.
function trailSign(trail,i){
 const [x,h,z]=trail[i],a=trail[Math.max(0,i-1)],b=trail[Math.min(trail.length-1,i+1)];
 const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);
 const side=(x-a[0])*dz-(z-a[2])*dx>=0?1:-1;
 return [x+side*6*dz/length,h,z-side*6*dx/length];
}
for(const s of stationList)if(s.trail)s.signs=s.trail.map((_,i)=>trailSign(s.trail,i));
function townCandidate(i,j){if(i===0&&j===0)return {id:'lumen',i,j,x:8000,z:8000,rare:false,kind:'engine'};if(hash(i+7139,j-2901)>.30)return null;let x=(i+.20+.60*hash(i+3347,j+8132))*TOWN_CELL,z=(j+.20+.60*hash(i-8123,j+3211))*TOWN_CELL,r=hash(i+6531,j-5483);return {id:i+','+j,i,j,x,z,rare:r<.025,kind:hash(i+1941,j-7251)<.5?'engine':'steer'};}
// All three terrain samplers use the same seed and footprints.
function townLayout(t){
 const rnd=n=>hash(t.i*151+53*n+83,t.j*113-29*n-301);
 const pattern=t.id==='lumen'?0:Math.floor(rnd(1)*5);
 const district=t.id==='lumen'?0:Math.floor(rnd(2)*5);
 const slots=[];
 if(t.id==='lumen'){
  for(const [x,z] of [[-49,-33],[-16,-39],[18,-31],[49,-39],[-52,34],[-19,36],[15,32],[46,37]])slots.push([x,z]);
 }else if(pattern===0){
  for(const d of [-1,1])for(let j=-2;j<=2;j++)slots.push([j*26,31*d]);
 }else if(pattern===1){
  const flip=rnd(3)<.5?-1:1;
  for(const [x,z] of [[-46,-31],[-15,-26],[15,-27],[46,-32],[-30,30],[3,35],[36,41]])slots.push([x*flip,z]);
 }else if(pattern===2){
  for(const d of [-1,1])for(const x of [-45,-15,15,45])slots.push([x,d*49]);
  for(const d of [-1,1])for(const z of [-20,20])slots.push([d*51,z]);
 }else if(pattern===3){
  for(const [x,z] of [[-33,-26],[0,-36],[36,26],[-23,30],[31,-34]])slots.push([x,z]);
 }else{
  for(let j=0;j<8;j++){
   let a=(j+.5)*Math.PI/4;slots.push([Math.round(Math.sin(a)*54),Math.round(Math.cos(a)*53)]);
  }
 }
 const count=t.id==='lumen'?8:slots.length-Math.floor(rnd(4)*3);
 // Remove lots in a seeded order while keeping at least one two-storey house.
 if(t.id!=='lumen')for(let i=slots.length-1;i>0;i--){const j=Math.floor(rnd(30+i)*(i+1));[slots[i],slots[j]]=[slots[j],slots[i]]}
 return slots.slice(0,count).map(([x,z],index)=>{
  const n=80+index*12,storeys=index===0||rnd(n)<.62?2:1,roofKind=rnd(n+1)<.67?district%3:Math.floor(rnd(n+2)*3);
  const jitter=t.id==='lumen'?0:1.6;
  return {x:x+(rnd(n+3)-.5)*2*jitter,z:z+(rnd(n+4)-.5)*2*jitter,sx:8.35+rnd(n+5)*1.65,sz:6.65+rnd(n+6)*1.45,
   side:Math.sign(z),index,h:(storeys===2?9.65:5.35)+1.3*rnd(n+7),district,pattern,storeys,roofKind,trimType:Math.floor(rnd(n+8)*3)};
 });
}
function townSite(t){if(!t)return null;if(TOWN_CACHE.has(t.id))return TOWN_CACHE.get(t.id);let result=null;const center=rawHeight(t.x,t.z);if(center>8&&center<12000){let lo=center,hi=center,valid=true;for(let dx of [-64,-32,0,32,64])for(let dz of [-48,0,48]){let h=rawHeight(t.x+dx,t.z+dz);lo=Math.min(lo,h);hi=Math.max(hi,h);}if(hi-lo>52)valid=false;let buildings=townLayout(t);if(valid){for(let p of [{x:0,z:0,sx:12,sz:12},...buildings]){let x=t.x+p.x,z=t.z+p.z,h=rawHeight(x,z);if(h<5||!dryFootprint(x,z,Math.max(p.sx,p.sz)+3)){valid=false;break;}for(let dx of [-p.sx,p.sx])for(let dz of [-p.sz,p.sz])if(Math.abs(rawHeight(x+dx,z+dz)-h)>11)valid=false;if(!valid)break;}}if(valid){for(let p of buildings){let x=t.x+p.x,z=t.z+p.z,hs=[];for(let dx of [-p.sx,0,p.sx])for(let dz of [-p.sz,0,p.sz])hs.push(rawHeight(x+dx,z+dz));hs.sort((a,b)=>a-b);p.floor=Math.max(5,hs[2]);}result={...t,buildings,y:center};}}TOWN_CACHE.set(t.id,result);if(TOWN_CACHE.size>768)TOWN_CACHE.delete(TOWN_CACHE.keys().next().value);return result;}
let townI=NaN,townJ=NaN,townLast=null;function townAt(x,z,pad=0){const i=Math.floor(x/TOWN_CELL),j=Math.floor(z/TOWN_CELL);if(i!==townI||j!==townJ){townI=i;townJ=j;townLast=townCandidate(i,j);}const t=townLast;if(!t||Math.abs(x-t.x)>TOWN_RADIUS+pad||Math.abs(z-t.z)>TOWN_RADIUS+pad)return null;return townSite(t);}
function townClearing(x,z,pad=0){return !!townAt(x,z,pad)||stationClearing(x,z,pad);}
// A neighbouring terrace can overlap a lot. Bound every supporting
// vertex, including those just outside the walls, by the lowest floor.
function foundationHeight(t,x,z,h,step){
 for(const p of t.buildings){
  if(Math.abs(x-t.x-p.x)<=p.sx+step&&Math.abs(z-t.z-p.z)<=p.sz+step)
   h=Math.min(h,p.floor);
 }
 return h;
}
function terraceHeight(x,z,h,paint){const site=outpostAt(x,z);if(site)return stationGrade(site,x,z,h,paint);let t=townAt(x,z);if(!t)return h;let X=x-t.x,Z=z-t.z,best=0,out=h;{let w=1-smooth(6,14,Math.hypot(X,Z));out=lerp(h,t.y,w);}for(let p of t.buildings){let dx=Math.max(0,Math.abs(X-p.x)-p.sx-3),dz=Math.max(0,Math.abs(Z-p.z)-p.sz-3),d=Math.hypot(dx,dz),w=1-smooth(0,10,d);if(w>best){best=w;out=lerp(h,p.floor,w);}}if(paint){
 // Worn earth at foundations and along the approaches to the square.
 const path=(1-smooth(1.6,4.4,Math.abs(Z)))*(1-smooth(55,76,Math.abs(X)));
 const dirt=Math.max(best*.48,path*.72);
 for(let i=0;i<3;i++)paint[i]=lerp(paint[i],[.47,.38,.27][i],dirt);
 }
 return out;}

function sample(x,z,mix=biomeMix(x,z),waterDetail=true,streams=true){if(lumenRange(x,z)<4000){
 const p=lumenSample(x,z);
 if(!p.river)p.h=terraceHeight(x,z,p.h,p.col);
 return p;
}let g=geo(x,z),base=0,amp=0,snow=0,dry=0,wet=0,ice=0,salt=0,rock=0,col=[0,0,0];for(let i=0;i<mix[1].length;i++){let k=mix[1][i],w=mix[2][i];base+=land(g,k)*w;amp+=(flatBiomes.has(k)?.08:1)*w;snow+=(snowBiomes.has(k)?1:0)*w;dry+=(dryBiomes.has(k)?1:0)*w;wet+=(wetBiomes.has(k)?1:0)*w;ice+=([16,52].includes(k)?1:0)*w;salt+=([12,62].includes(k)?1:0)*w;rock+=([2,3,8,10,14,15,19,20,27,28,29,31,36,37,38,39,40,41,42,43,44,45,49,50,53,54,55,56,58,61].includes(k)?1:0)*w;for(let c=0;c<3;c++)col[c]+=palettes[k][c]*w}let h=extremeHeight(x,z,base+amp*micro(x,z)),w=waterDetail?(streams||lowlandSites.has(mix[0])?hydrology(x,z,h,mix[0],mix[3]):localFeature(x,z,mix[0],h)):null;if(base<0&&h>0){col=[.26,.36,.22];wet=.3;rock=.55;}if(w){h=w.h;let bank=w.bank||0,sed=w.kind===1?[.58,.48,.30]:w.kind===2?[.28,.26,.18]:[.39,.35,.27];for(let c=0;c<3;c++)col[c]=lerp(col[c],sed[c],bank*.82);}if(!w||w.depth<=0)h=terraceHeight(x,z,h,col);return {h,river:w&&w.depth>0?1:0,pool:w&&w.kind?1:0,waterDepth:w?w.depth:-1,hasWater:!!w,waterLevel:w?w.level:h-1,waterGrade:w?w.grade:0,flowX:w?.flowX||0,flowZ:w?.flowZ||0,waterKind:w?w.kind:0,col,snow,dry,wet,ice,salt,rock,k:mix[0],b:g.broad};}

// Indexed terrain, local coordinates, smooth per-vertex material and slope shading.
// One scalar encoded alongside the existing RGB water color, avoiding a
// larger vertex buffer. Coarse triangles cannot produce a broad white shore.
function shoreMaterial(depth,step,green){
 const wet=1-smooth(.025,.52,Math.max(0,depth));
 const strength=wet*Math.min(1,8/Math.max(1,step));
 return 2+Math.round(strength*100)+green;
}
// Packed signed current vectors in the spare integer bits of the water's
// blue channel. Decode BEFORE interpolation; RGB and shore flags are intact.
// A zero vector leaves calm lakes, oceans and marsh pools entirely unchanged.
function flowMaterial(x,z,blue){
 const X=Math.max(-8,Math.min(8,Math.round(x*8))),Z=Math.max(-8,Math.min(8,Math.round(z*8)));
 return X||Z?2+(X+8)*17+Z+8+blue:blue;
}
// Adjacent mesh levels repeatedly sample coincident grid vertices. The
// world generator is deterministic; cache only the unmodified base sample.
// Separate detail modes preserve the existing hydrology and settlement rules.
const terrainVertexCache=new Map(),terrainEdgeCache=new Map();
function rememberTerrain(cache,key,value,limit){
 if(cache.size>=limit){let n=limit>>3;for(const k of cache.keys()){cache.delete(k);if(!--n)break}}
 cache.set(key,value);return value;
}
function terrainVertexSample(x,z,step,tile){
 const mode=step<=48?3:step<=100?2:tile<=1920?1:0;
 const key=x+","+z+","+mode;
 const cached=terrainVertexCache.get(key);if(cached!==undefined)return cached;
 const mix=biomeMix(x,z),waterDetail=mode>=2||mode===1&&lowlandSites.has(mix[0]);
 return rememberTerrain(terrainVertexCache,key,sample(x,z,mix,waterDetail,mode===3),24000);
}
function terrainEdgeHeight(x,z,waterDetail){
 const key=x+","+z+","+(waterDetail?1:0);
 if(terrainEdgeCache.has(key))return terrainEdgeCache.get(key);
 const value=Math.max(0,waterDetail?height(x,z):terraceHeight(x,z,naturalHeight(x,z)));
 return rememberTerrain(terrainEdgeCache,key,value,12000);
}
// A local sky-access approximation from the four already-sampled
// neighbours. Flat slopes and convex ridges have no occlusion.
function terrainCavity(h,l,r,b,f,step){
 const bowl=(l+r+b+f-4*h)/(4*step);
 return .19*smooth(.035,.34,bowl);
}
function buildTerrain(ix,iz,segments,tile){let S=segments,N=S+1,step=tile/S,x0=ix*tile,z0=iz*tile,samples=new Array(N*N),ys=new Float32Array(N*N),minY=1e9,maxY=-1e9;
 const village=step<=10&&townAt(x0+tile/2,z0+tile/2,tile/2);
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){let q=j*N+i,x=x0+i*step,z=z0+j*step;
 let p=terrainVertexSample(x,z,step,tile);
 // Broad lowland bends need fewer vertices across the channel than upland streams.
 if(step>20&&p.hasWater&&p.waterKind===0){
  const spacing=lowlandSites.has(p.k)?32:16;
  if(step>spacing)return buildTerrain(ix,iz,Math.ceil(tile/spacing),tile);
 }
 if(village&&!p.river)p={...p,h:foundationHeight(village,x0+i*step,z0+j*step,p.h,step)};
 samples[q]=p;ys[q]=Math.max(0,p.h);minY=Math.min(minY,ys[q]);maxY=Math.max(maxY,ys[q])}
let vertices=new Float32Array((N*N+4*N)*6),indices=new Uint16Array((S*S*2+S*8)*3),vcount=0,icount=0;function put(x,y,z,c){let a=vcount++*6;vertices[a]=x;vertices[a+1]=y;vertices[a+2]=z;vertices[a+3]=c[0];vertices[a+4]=c[1];vertices[a+5]=c[2];}function face(a,b,c){indices[icount++]=a;indices[icount++]=b;indices[icount++]=c;}
for(let j=0;j<N;j++)for(let i=0;i<N;i++){let q=j*N+i,p=samples[q],h=ys[q],x=x0+i*step,z=z0+j*step,l=(i===0||i===S)?terrainEdgeHeight(x-step,z,step<=100):ys[q-1],r=(i===0||i===S)?terrainEdgeHeight(x+step,z,step<=100):ys[q+1],b=(j===0||j===S)?terrainEdgeHeight(x,z-step,step<=100):ys[q-N],f=(j===0||j===S)?terrainEdgeHeight(x,z+step,step<=100):ys[q+N],gx=(r-l)/(2*step),gz=(f-b)/(2*step),slope=Math.hypot(gx,gz),light=.54+.46*sat((-.61*gx+.78-.23*gz)/Math.hypot(1,gx,gz)),patch=noise(x/1100+3,z/1100-7),fine=noise(x/110,z/110),c=p.col.slice();
if(p.h<=0){let shall=smooth(-180,0,p.h),deep=[.055,.20,.29],shoal=[.19,.49,.46];c=deep.map((v,k)=>lerp(v,shoal[k],shall));light=1;}else{let cliff=smooth(.32,1.35,slope)*(.75+.25*p.rock)*(1-.7*p.salt),snowline=lerp(4350,1420,p.snow)+650*(patch-.5)+550*p.dry,snow=smooth(snowline-250,snowline+500,h)*(1-.72*smooth(.60,1.9,slope));snow=Math.max(snow,p.ice*.88);let shore=(1-smooth(0,32,h))*(.35+.65*p.wet)*(1-.7*p.salt),band=.94+.11*(patch-.5)+.07*(fine-.5)+p.rock*.065*Math.sin(h*.037+patch*2);let geoStyle=p.lumen?lumenGeology:geologyStyle(p.k),stone=p.lumen?[.345,.38,.405]:geologyColor(p.k,[lerp(.416,.63,p.dry),lerp(.443,.386,p.dry),lerp(.49,.26,p.dry)],.61);
const stratum=1+cliff*geoStyle.layer*Math.sin(h*geoStyle.frequency+noise(x/60,z/60)*2.5);for(let k=0;k<3;k++){c[k]=lerp(c[k],stone[k],cliff);c[k]=lerp(c[k],(p.lumen?[.51,.485,.385]:[.71,.63,.46])[k],shore);c[k]=lerp(c[k],[.85,.89,.92][k],snow);c[k]*=band*light*stratum;}}if(p.h>0&&p.waterDepth>0){let muddy=[.23,.22,.16];for(let k=0;k<3;k++)c[k]=lerp(c[k],muddy[k],smooth(0,.7,p.waterDepth)*.82);}if(p.h>0&&light<.87){
 const shade=(.87-light)*.27;c[2]+=shade;c[1]+=shade*.39;
 }
 // Identical border samples at equal LOD, with coarse-mesh curvature
 // attenuated to keep the existing LOD blend subtle. Water is unchanged.
 if(p.h>0&&(!p.hasWater||p.lumen&&p.waterDepth<=0)){
  const ao=terrainCavity(h,l,r,b,f,step)*(.35+.65*(1-smooth(40,180,step)));
  for(let k=0;k<3;k++)c[k]*=1-ao;
 }
 // Only the sea-level terrain carries a swell tag. Retain the negative
 // water flag and fractional red tint without another vertex attribute.
 if(p.h<=0)c[0]=-(2+Math.round(100*smooth(2,32,-p.h))+c[0]);
 put(i*step,h,j*step,c);}
for(let j=0;j<S;j++)for(let i=0;i<S;i++){let a=j*N+i,b=a+1,c=a+N,d=c+1;face(a,b,c);face(b,d,c)}
// Downward skirts hide LOD cracks, and share the surface's original vertices.
for(let e=0;e<4;e++){let base=vcount,edge=[];for(let i=0;i<N;i++){let q=e===0?i:e===1?S*N+i:e===2?i*N:i*N+S,a=q*6;edge.push(q);put(vertices[a],vertices[a+1]-Math.max(tile>=960?120:2.5,step*2.5),vertices[a+2],[vertices[a+3]<-1?vertices[a+3]:vertices[a+3]*.8,vertices[a+4]*.8,vertices[a+5]*.8]);}for(let i=0;i<S;i++){face(edge[i],edge[i+1],base+i);face(edge[i+1],base+i+1,base+i)}}// Water is a second mesh over the recessed bed, clipped at the interpolated shoreline.
let water=[];function wp(q){let p=samples[q],x=(q%N)*step,z=Math.floor(q/N)*step;return {x,z,h:ys[q],d:p.h>0&&p.hasWater?p.waterDepth:-Math.max(1,step*.35),grade:p.waterGrade,flowX:p.flowX||0,flowZ:p.flowZ||0,kind:p.waterKind};}function cutWater(A,B){let t=A.d/(A.d-B.d);return {x:lerp(A.x,B.x,t),z:lerp(A.z,B.z,t),h:lerp(A.h,B.h,t),d:0,grade:lerp(A.grade,B.grade,t),flowX:lerp(A.flowX,B.flowX,t),flowZ:lerp(A.flowZ,B.flowZ,t),kind:A.d>0?A.kind:B.kind};}function emitWater(p){let deep=smooth(0,p.kind===3?14:2.2,p.d),foam=smooth(.10,.5,p.grade)*smooth(.05,.6,p.d),shallow=p.kind===3?[.22,.43,.39]:p.kind===1?[.25,.43,.33]:p.kind===2?[.25,.32,.21]:[.25,.40,.36],dark=p.kind===3?[.055,.205,.245]:p.kind===2?[.09,.17,.12]:[.055,.21,.24];let c=shallow.map((v,k)=>lerp(lerp(v,dark[k],deep),[.66,.79,.81][k],foam*.85));water.push(p.x,p.h+Math.max(0,p.d)+.025,p.z,-Math.max(.001,c[0]),shoreMaterial(p.d,step,c[1]),flowMaterial(p.flowX,p.flowZ,c[2]));}function wetTri(a,b,c){let A=wp(a),B=wp(b),C=wp(c);if(Math.max(A.d,B.d,C.d)<=.015)return;let poly=[],src=[A,B,C];for(let j=0;j<3;j++){let p=src[j],q=src[(j+1)%3];if(p.d>0)poly.push(p);if((p.d>0)!==(q.d>0))poly.push(cutWater(p,q));}for(let j=1;j+1<poly.length;j++){emitWater(poly[0]);emitWater(poly[j]);emitWater(poly[j+1]);}}for(let j=0;j<S;j++)for(let i=0;i<S;i++){let a=j*N+i,b=a+1,c=a+N,d=c+1;if(samples[a].river||samples[b].river||samples[c].river||samples[d].river){wetTri(a,b,c);wetTri(b,d,c);}}return {vertices,indices,water:new Float32Array(water),x0,z0,minY,maxY};}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((x,i)=>x-b[i]),norm=a=>{let l=Math.hypot(...a)||1;return a.map(x=>x/l)},dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);function tri(arr,a,b,d,col){for(let p of [a,b,d])arr.push(...p,...col)}function mesh(arr){let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,arr instanceof Float32Array?arr:new Float32Array(arr),gl.STATIC_DRAW);return {b,n:arr.length/6}}let currentCamera=[0,0,0];function draw(m,first=0,count=m.n){if(!count)return;gl.uniform3f(u.tileOrigin,m.x0||0,0,m.z0||0);gl.uniform3f(u.tileOffset,(m.x0||0)-currentCamera[0],-currentCamera[1],(m.z0||0)-currentCamera[2]);gl.uniform1f(u.tileMode,m.local||m.ib?1:0);gl.bindBuffer(gl.ARRAY_BUFFER,m.b);gl.vertexAttribPointer(pa,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(ca,3,gl.FLOAT,false,24,12);if(m.ib){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,first*2)}else gl.drawArrays(gl.TRIANGLES,first,count)}

// Settlement surface materials: 14 plaster, 16 roofing, 18 boards,
 // 20 packed gravel, 22 asphalt, 24 glazing, 26 carved landmark stone.
function artMaterial(kind,color){return [kind+Math.max(0,Math.min(.999,color[0])),color[1],color[2]];}
function artShade(color,f){
 const tag=color[0]>=14&&color[0]<28?2*Math.floor(color[0]/2):0;
 if(!tag)return color.map(v=>v*f);
 return artMaterial(tag,[(color[0]-tag)*f,color[1]*f,color[2]*f]);
}
const WORKER_CODE="let seed=83;function hash(x,z){let n=Math.imul(x|0,374761393)+Math.imul(z|0,668265263)+seed|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296}function noise(x,z){let i=Math.floor(x),j=Math.floor(z),a=x-i,b=z-j;a=a*a*(3-2*a);b=b*b*(3-2*b);return (hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b}const names=['ALPINE GIANTS','TEMPERATE FOREST','SANDSTONE CANYONS','VOLCANIC BADLANDS','TROPICAL ARCHIPELAGO','GREAT PLAINS','DUNE SEA','FROZEN TUNDRA','KARST TOWERS','OCEAN ABYSS','RED MESAS','COASTAL FJORDS','SALT FLATS','EMERALD WETLANDS','BASALT PLATEAU','CRIMSON CRATERS','GLACIAL ICE SHEET','ROLLING SAVANNA','LAVENDER HIGHLANDS','CRYSTAL BARRENS','LAVA RIFTS','MUSHROOM BASIN','GOLDEN STEPPE','BLACK SAND COAST','MISTY MOORLANDS','OASIS BASIN','THORN SCRUB','MARBLE UPLANDS','CANYON LABYRINTH','STORM PEAKS','BOREAL TAIGA','BADLANDS','RIVER DELTA','TROPICAL RAINFOREST','LOESS HILLS','COASTAL DUNES','GLACIAL MORAINE','LIMESTONE PAVEMENT','HIGH DESERT','RIFT VALLEY','COASTAL CHALK CLIFFS','TABLE MOUNTAINS','LIMESTONE SINKHOLES','FLOODED KARST','FROST SHATTERED RIDGES','SANDSTONE DOMES','BRAIDED RIVER PLAINS','PAMPAS','CLOUD FOREST','BOULDER FIELDS','CALDERA LAKES','COASTAL LAGOONS','POLAR DESERT','RAIN SHADOW BASIN','SCORIA FIELDS','CUESTA RIDGES','SERRATED ALPINE RANGE','CORAL ATOLLS','LATERITE PLATEAU','HEATHER UPLANDS','MANGROVE COAST','WIND CARVED DESERT','GYPSUM DUNES','GLACIAL OUTWASH','MEANDERING FLOODPLAINS','RIVER GORGES','TEMPERATE RAINFOREST','ASPEN HIGHLANDS','COASTAL PRAIRIE','CYPRESS SWAMPS','GLACIAL LAKE DISTRICT','PINE BARRENS','KOPJE SAVANNA','BAMBOO HILLS','SANDSTONE ESCARPMENTS','ROCKY TIDAL FLATS','PERIGLACIAL STEPPE','VOLCANIC ISLANDS','DUNED GRASSLAND','LIMESTONE VALLEYS','HIMALAYAN MASSIFS','COASTAL SEA STACKS','REDWOOD VALLEYS','SALT CANYONS','ALPINE LAKE BASINS','BLACK BASALT COLUMNS','CLOUD-SWEPT TEPUI','MOSSY LAVA FIELDS','SANDSTONE SLOT CANYONS','SNOWY VOLCANIC RANGE','SILVER BIRCH HILLS','COASTAL MANGROVE ISLANDS','HIGH ANDES STEPPE','TROPICAL LIMESTONE RIDGES','PAINTED BADLANDS','INLAND SALT BASINS','WIND-SCULPTED GRANITE','FLOODED CYPRESS FOREST','GLACIAL CIRQUES','GOLDEN ASPEN CANYONS','CORAL SHELF','DESERT INSELBERGS','EMERALD ESCARPMENTS','ARCTIC FJORD WALLS'];\nconst palettes=[[.40,.43,.46],[.19,.34,.17],[.70,.36,.20],[.23,.21,.20],[.21,.48,.25],[.46,.58,.27],[.78,.57,.30],[.46,.48,.43],[.43,.48,.32],[.07,.23,.32],[.60,.29,.18],[.27,.38,.29],[.84,.82,.72],[.26,.43,.25],[.29,.30,.31],[.51,.26,.21],[.70,.82,.88],[.55,.51,.25],[.45,.40,.49],[.43,.57,.58],[.28,.20,.18],[.40,.34,.27],[.63,.53,.28],[.17,.18,.19],[.32,.39,.27],[.60,.48,.25],[.42,.45,.25],[.68,.68,.62],[.65,.30,.17],[.40,.44,.48],[.20,.32,.24],[.57,.40,.29],[.36,.48,.29],[.15,.35,.20],[.56,.52,.32],[.73,.66,.46],[.45,.48,.47],[.56,.59,.51],[.53,.43,.32],[.48,.43,.30],[0.72, 0.75, 0.68],[0.47, 0.37, 0.26],[0.43, 0.49, 0.34],[0.27, 0.47, 0.38],[0.48, 0.52, 0.55],[0.68, 0.37, 0.22],[0.48, 0.56, 0.4],[0.52, 0.59, 0.34],[0.18, 0.37, 0.24],[0.48, 0.46, 0.4],[0.32, 0.39, 0.32],[0.47, 0.6, 0.43],[0.66, 0.7, 0.7],[0.65, 0.49, 0.3],[0.29, 0.24, 0.21],[0.58, 0.43, 0.29],[0.48, 0.51, 0.54],[0.72, 0.72, 0.5],[0.58, 0.28, 0.17],[0.43, 0.38, 0.42],[0.22, 0.39, 0.24],[0.74, 0.56, 0.35],[0.85, 0.82, 0.72],[0.55, 0.58, 0.55],[0.32, 0.48, 0.27],[0.47, 0.39, 0.29],[0.15, 0.31, 0.2],[0.4, 0.49, 0.24],[0.46, 0.55, 0.3],[0.21, 0.35, 0.24],[0.35, 0.44, 0.4],[0.37, 0.43, 0.26],[0.55, 0.48, 0.28],[0.22, 0.43, 0.23],[0.65, 0.4, 0.26],[0.48, 0.49, 0.43],[0.51, 0.52, 0.43],[0.28, 0.34, 0.27],[0.59, 0.56, 0.34],[0.4, 0.48, 0.31],[0.43,0.47,0.5],[0.48,0.47,0.41],[0.22,0.32,0.19],[0.72,0.63,0.48],[0.36,0.47,0.44],[0.23,0.25,0.28],[0.32,0.39,0.27],[0.27,0.33,0.25],[0.76,0.39,0.25],[0.53,0.56,0.6],[0.43,0.52,0.34],[0.27,0.42,0.29],[0.52,0.48,0.34],[0.34,0.48,0.27],[0.68,0.41,0.35],[0.8,0.78,0.65],[0.53,0.53,0.5],[0.24,0.36,0.24],[0.54,0.62,0.68],[0.57,0.51,0.29],[0.46,0.65,0.55],[0.62,0.47,0.31],[0.29,0.43,0.24],[0.49,0.57,0.62]];\nconst flatBiomes=new Set([5,9,12,13,22,24,32,35,46,47,51,52,57,60,62,63,64,68,69,75,91,95,97,100]),wetBiomes=new Set([4,9,11,13,23,32,35,40,43,46,50,51,57,60,63,64,66,68,69,70,73,75,77,79,81,82,84,86,91,93,97,98,100,102,103]),snowBiomes=new Set([0,7,11,16,29,30,36,44,52,56,63,70,76,80,89,92,98,103]),dryBiomes=new Set([2,3,6,10,12,14,15,20,22,25,26,28,31,35,38,39,41,45,49,53,54,55,58,61,62,72,74,78,83,85,88,92,94,95,96,101]);\n// Visual-only geology families. The indices refer to the fixed biome table.\n// Shapes use the current terrain/scenery meshes and collision footprints.\nconst geologyStyles=[\n {stone:[.47,.48,.47],form:0,layer:.075,frequency:.21},\n {stone:[.65,.36,.20],form:1,layer:.18,frequency:.115}, // layered sandstone\n {stone:[.205,.225,.24],form:2,layer:.085,frequency:.29}, // fractured volcanic rock\n {stone:[.69,.69,.61],form:3,layer:.075,frequency:.18}, // pale limestone\n {stone:[.43,.49,.55],form:4,layer:.10,frequency:.28}, // granite and alpine scree\n {stone:[.82,.78,.67],form:1,layer:.085,frequency:.14}, // salt / gypsum\n {stone:[.57,.275,.205],form:1,layer:.15,frequency:.15} // iron-rich clay\n];\nconst geologyByBiome=new Uint8Array(104);\nfor(const [family,biomes] of [\n [1,[2,10,28,31,41,45,55,74,88,94]],\n [2,[3,14,20,23,54,77,85,87,89]],\n [3,[8,27,37,40,42,43,57,79,93,100]],\n [4,[0,7,11,29,36,44,49,52,56,63,70,76,80,81,84,92,96,98,103]],\n [5,[12,62,83,95]],\n [6,[15,58,53,61,101]]\n])for(const k of biomes)geologyByBiome[k]=family;\nfunction geologyStyle(k){return geologyStyles[geologyByBiome[k]||0]}\nfunction geologyColor(k,base,amount=.60){\n const stone=geologyStyle(k).stone;\n return base.map((v,i)=>v+(stone[i]-v)*amount);\n}\nfunction sat(v){return Math.max(0,Math.min(1,v))}function smooth(a,b,v){let t=sat((v-a)/(b-a));return t*t*(3-2*t)}function lerp(a,b,t){return a+(b-a)*t}function ridge(v){return 1-Math.abs(2*v-1)}\n// Domain-warped regions. Narrow transitions keep large regional interiors intact.\n// Cache the deterministic regional sites; only distances vary per sample.\nconst regionSites=new Map();\nfunction regionalSites(i,j){let key=i+','+j,site=regionSites.get(key);if(site)return site;site=[];for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++){let u=i+a,v=j+b,k=hash(u+5021,v-9173)<.24?80+Math.floor(hash(u+7191,v+4327)*24):Math.floor(hash(u+319,v-227)*80);site.push([u+.16+.68*hash(u+71,v-18),v+.16+.68*hash(u-22,v+91),k]);}if(regionSites.size>=192)regionSites.delete(regionSites.keys().next().value);regionSites.set(key,site);return site;}\nfunction biomeMix(x,z,onlyRegion=false){if(lumenRange(x,z)<4000)return onlyRegion?1:[1,[1],[1]];let X=x/104000+.8*(noise(x/125000+8,z/125000-19)-.5)+.48*(noise(x/34000,z/34000)-.5),Z=z/82000+.8*(noise(x/125000-41,z/125000+37)-.5)+.48*(noise(x/34000+37,z/34000-21)-.5),sites=regionalSites(Math.floor(X),Math.floor(Z)),best=Infinity,main=0,site;for(let s of sites){let dx=X-s[0],dz=Z-s[1],d=dx*dx+dz*dz;if(d<best){best=d;main=s[2];site=s;}}if(onlyRegion==='site')return site;if(onlyRegion)return main;let nd=Math.sqrt(best),cut=(nd+.16)**2,ids=[],ws=[],sum=0;for(let s of sites){let dx=X-s[0],dz=Z-s[1],d=dx*dx+dz*dz;if(d>cut)continue;let w=1-smooth(0,.16,Math.sqrt(d)-nd);if(w<=0)continue;let idx=ids.indexOf(s[2]);if(idx<0){ids.push(s[2]);ws.push(w)}else ws[idx]+=w;sum+=w;}for(let q=0;q<ws.length;q++)ws[q]/=sum;return [main,ids,ws,site];}\nfunction region(x,z){return biomeMix(x,z,true);}\n// Shared geological coordinates computed once even at biome boundaries.\nfunction geo(x,z){let X=x+18000*(noise(x/44000+13,z/44000-7)-.5)+2900*(noise(x/9700-8,z/9700+21)-.5),Z=z+18000*(noise(x/44000-37,z/44000+19)-.5)+2900*(noise(x/9700+41,z/9700-14)-.5);let broad=noise(x/38000+71,z/38000-11),n=noise(X/12600,Z/12600),m=noise(X/2200+9,Z/2200-5),d=noise(X/360,Z/360);return {x,z,X,Z,broad,n,m,d}}\n// Irregular, independently sized and offset circular geological features, without repeating sine grids.\nfunction radial(X,Z,scale,tag){let i=Math.floor(X/scale),j=Math.floor(Z/scale),best=10,variant=.5;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){let a=i+dx,b=j+dz,px=(a+.13+.74*hash(a+tag,b-71))*scale,pz=(b+.13+.74*hash(a-34,b+tag))*scale,rad=scale*(.25+.29*hash(a+tag+12,b+94)),r=Math.hypot(X-px,Z-pz)/rad;if(r<best){best=r;variant=hash(a+92,b-tag)}}return [best,variant]}\nfunction channel(X,Z,scale,tag){return Math.abs(noise(X/scale+tag,Z/scale-tag)-.5)*2}\nconst highRelief=new Set([0,2,3,8,10,11,14,20,27,28,29,36,38,39,41,44,45,50,53,55,56,65,74,79,80,83,85,86,88,89,92,93,96,98,99,101,102,103]);\nconst coastalRelief=new Set([4,11,23,40,43,51,57,75,77,81,91,100,103]);\nfunction land(g,k){let h=landBase(g,k);if(h>0&&!flatBiomes.has(k)){let r=highRelief.has(k)?1.52:1.24;if(coastalRelief.has(k))r=1.14;let envelope=.82+.37*g.broad+.24*noise(g.x/62000+131,g.z/62000-191);h*=lerp(1,r*envelope,smooth(30,350,h));}h=Math.min(15000,h);if(h<30||![0,1,2,8,10,11,14,18,20,27,28,29,30,31,33,36,38,39,40,41,44,45,48,50,53,55,56,58,61,65,66,67,73,74,79].includes(k))return h;let {x,z,X,Z,broad:B}=g;let gate=smooth(.52,.72,noise(X/7200+103,Z/7200-31)),v=noise(X/1900+51,Z/1900-82)+.075*(noise(x/180,z/180)-.5),edge=smooth(.475,.505,v),relief=(55+240*B)*gate*smooth(30,160,h);return h+relief*edge;}\nfunction landBase(g,k){let {x,z,X,Z,broad:B,n,m,d}=g;switch(k){\ncase 0:case 29:{let valley=channel(X,Z,10500,31),range=smooth(.045,.50,valley),r=ridge(noise(X/5100,Z/5100)),rr=ridge(noise(X/1400+19,Z/1400-13)),mass=1700+5400*B;return 110+range*(mass*(.36+.64*r**2)*(.74+.26*rr)+m*1050)+d*100+(k===29?450:0)}\ncase 1:return 55+300*n+230*m**1.4+45*d;\ncase 2:case 28:{let v=channel(X,Z,k===2?6800:3600,14),side=channel(X,Z,1750,82),wall=smooth(.018,.22,v)*(.72+.28*smooth(.03,.26,side)),h=wall*(900+3300*B);return 18+h*(.92+.08*noise(X/600,Z/600))+m*90;}\ncase 3:{let [r,v]=radial(X,Z,22000,77),cone=Math.max(0,1-r),crater=1-smooth(.10,.24,r),flanks=ridge(noise(X/2500,Z/2500));return 65+cone**1.4*(1800+4300*v)*(1-.55*crater)+flanks*160*cone+180*n+70*d;}\ncase 4:{let atoll=noise(X/7700,Z/7700),r=ridge(noise(X/2300,Z/2300));return (atoll-.57)*(650+2700*B)+Math.max(0,atoll-.6)*r*1300-28;}\ncase 5:return 18+65*n+35*m+3*d;\ncase 6:case 35:{let theta=6.28*noise(x/48000+25,z/48000),along=Math.cos(theta)*X+Math.sin(theta)*Z,phase=along/(k===6?410:280)+3*noise(X/5000,Z/5000),h=(.5+.5*Math.sin(phase))**2;return (k===6?60:2)+h*(k===6?35+340*B:18+80*B)+55*n;}\ncase 7:return 35+210*n+85*m+28*d-32*(1-smooth(.03,.19,channel(X,Z,2400,9)));\ncase 8:{let [r,v]=radial(X,Z,3200,52),tower=(1-smooth(.10,.65,r));return 22+tower**1.35*(450+2450*v)+95*m+40*d;}\ncase 9:return -1000-2700*B+900*n;\ncase 10:{let mesa=smooth(.39,.49,noise(X/6300,Z/6300)),edge=smooth(.1,.6,mesa);return 65+edge*(650+2200*B)+80*m+45*d;}\ncase 11:{let fjord=channel(X,Z,9300,45),wall=smooth(.075,.36,fjord),r=ridge(noise(X/4200,Z/4200));return -160+wall*(1100+4400*B)*(.45+.55*r)+70*d;}\ncase 12:return 7+3*n+1.3*m+.6*d;\ncase 13:return -15+32*n+21*m+4*d;\ncase 14:{let h=300+1800*n+550*m,step=160+180*B,a=h/step;return 70+step*(Math.floor(a)+smooth(.67,1,a%1))+55*d;}\ncase 15:{let [r,v]=radial(X,Z,15500,164),rim=Math.exp(-(((r-.67)/.16)**2));return 35+rim*(250+2300*v)+170*n-60*(1-smooth(.35,.6,r));}\ncase 16:return 250+1750*B+900*n+450*ridge(noise(X/3700,Z/3700));\ncase 17:return 55+240*n+155*m+25*d;\ncase 18:return 95+600*n+300*m**2+38*d;\ncase 19:{let [r,v]=radial(X,Z,2800,192);return 120+800*n+140*m+(1-smooth(.06,.65,r))**2*(350+1700*v);}\ncase 20:{let v=channel(X,Z,5200,92);return 55+smooth(.025,.34,v)*(800+3300*B)+180*m+70*d;}\ncase 21:return 70+420*n+230*m**2+25*d;\ncase 22:return 30+100*n+35*m+5*d;\ncase 23:{let shore=noise(X/11000,Z/11000);return (shore-.5)*850+80*m+35*d;}\ncase 24:return 35+200*n+100*m+16*d;\ncase 25:{let [r,v]=radial(X,Z,18000,229);return -20+smooth(.13,.8,r)*(280+650*v)+45*m;}\ncase 26:return 35+290*n+140*m+20*d;\ncase 27:return 140+700*n+400*m+900*smooth(.64,.83,noise(X/5500,Z/5500))+50*d;\ncase 30:return 80+450*n+260*m+35*d;\ncase 31:{let gully=channel(X,Z,1100,87),larger=channel(X,Z,6400,11);return 45+smooth(.015,.36,gully)*smooth(.04,.43,larger)*(450+1100*B)+55*d;}\ncase 32:return -9+25*n+18*m;\ncase 33:return 40+650*n+420*m**1.4+45*d;\ncase 34:return 45+580*n+240*m+22*d;\ncase 36:{let v=channel(X,Z,5800,15);return 40+smooth(.06,.55,v)*(450+1800*B)+220*m+55*d;}\ncase 37:return 80+450*n+150*m+35*d-30*(1-smooth(.01,.12,channel(X,Z,470,9)));\ncase 38:return 150+650*n+1000*smooth(.55,.85,noise(X/8300,Z/8300))+100*m+40*d;\ncase 39:{let rift=channel(X,Z,15000,95);return 50+smooth(.10,.28,rift)*(1200+2400*B)+120*m;}\ncase 40:{let coast=noise(X/17000,Z/17000);return -65+smooth(.43,.49,coast)*(130+420*B)+m*50;}\ncase 41:{let [r,v]=radial(X,Z,11500,340);return 80+(1-smooth(.42,.62,r))*(900+2900*v)+70*m;}\ncase 42:{let [r,v]=radial(X,Z,2400,341);return 350+700*n+170*m-(1-smooth(.12,.60,r))*(170+500*v);}\ncase 43:{let [r,v]=radial(X,Z,5100,342);return -85+(1-smooth(.10,.70,r))*(400+1800*v)+40*m;}\ncase 44:{let a=ridge(noise(X/4100,Z/4100)),b=ridge(noise(X/850,Z/850));return 240+a**2*(1300+2900*B)*(.55+.45*b)+120*m;}\ncase 45:{let [r,v]=radial(X,Z,6200,344);return 75+Math.max(0,1-r*r)**1.7*(450+2200*v)+65*m;}\ncase 46:{\n // Preserve the original submerged mission sites and their approach beaches.\n const plain=15+45*n+28*m;\n for(const s of diveShores){\n  const r=Math.hypot(x-s.x,z-s.z-140);\n  if(r>=660)continue;\n  const a=channel(X,Z,6300,345),b=channel(X+900,Z,2700,37);\n  return plain-(75*(1-smooth(.025,.17,a))+28*(1-smooth(.012,.09,b)))*(1-smooth(240,660,r));\n }\n return plain;\n}\ncase 47:return 22+38*n+18*m+3*d;\ncase 48:{let r=ridge(noise(X/3900,Z/3900));return 300+1300*B+950*r*r+280*m;}\ncase 49:return 95+520*n+160*m+100*ridge(noise(X/650,Z/650))**3;\ncase 50:{let [r,v]=radial(X,Z,23000,350);return -140+smooth(.31,.62,r)*(600+1800*v)+Math.exp(-(((r-.70)/.14)**2))*1100*v+100*m;}\ncase 51:{let [r,v]=radial(X,Z,13000,351);return -45+smooth(.42,.53,r)*(100+250*v)+30*m;}\ncase 52:return 55+140*n+70*m+18*d;\ncase 53:{let [r,v]=radial(X,Z,33000,353);return 90+smooth(.25,.86,r)*(850+2400*v)+80*m;}\ncase 54:{let [r,v]=radial(X,Z,5500,354);return 100+Math.max(0,1-r)**1.55*(450+1200*v)-160*(1-smooth(.08,.23,r))+100*m;}\ncase 55:{let a=noise(X/6800,Z/6800)*5,frac=a%1;return 150+Math.floor(a)*220+smooth(.0,.85,frac)*210+80*m;}\ncase 56:{let a=ridge(noise(X/5400,Z/5400)),b=ridge(noise(X/1300,Z/1300)),v=channel(X,Z,12500,356);return 180+smooth(.03,.40,v)*a**2*(2500+4900*B)*(.5+.5*b)+120*m;}\ncase 57:{let [r,v]=radial(X,Z,11000,357);return -80+Math.exp(-(((r-.63)/.115)**2))*(105+85*v)+25*m;}\ncase 58:{let a=smooth(.40,.55,noise(X/9800,Z/9800));return 60+a*(600+1100*B)+100*m;}\ncase 59:return 130+650*n+220*m+35*d;\ncase 60:return -18+55*n+12*m;\ncase 61:{let a=channel(X,Z,2700,361),b=ridge(noise(X/730,Z/730));return 80+smooth(.04,.44,a)*(300+1700*B)*(.60+.4*b)+60*m;}\ncase 62:{let t=6.28*noise(x/41000+12,z/41000),a=(X*Math.cos(t)+Z*Math.sin(t))/260+4*noise(X/3000,Z/3000);return 25+(.5+.5*Math.sin(a))**2*(35+110*B)+15*n;}\ncase 63:return 40+190*n+75*m;\ncase 64:return 35+95*n+35*m;\ncase 65:return 180+smooth(.02,.40,channel(X,Z,4600,412))*(700+1800*B)+90*m;\ncase 66:return 180+1900*n*n+260*m;\ncase 67:return 350+1400*n+220*m;\ncase 68:return 24+95*n+35*m;\ncase 69:return 12+32*n+13*m;\ncase 70:return 65+380*n+110*m-220*(1-smooth(.35,1.1,radial(X,Z,6200,415)[0]));\ncase 71:return 60+220*n+70*m;\ncase 72:return 85+180*n+620*(1-smooth(.15,.85,radial(X,Z,3100,417)[0]));\ncase 73:return 160+1150*n*n+150*m;\ncase 74:return 150+(Math.floor((n+.13*m)*7)+smooth(.85,1,((n+.13*m)*7)%1))*180+80*m;\ncase 75:return -16+95*n+28*m;\ncase 76:return 80+350*n+90*m;\ncase 77:return -250+2300*(1-smooth(.15,1.2,radial(X,Z,14500,419)[0]))+90*m;\ncase 78:return 50+150*n+55*ridge(noise(X/490,Z/490));\ncase 79:return 130+smooth(.02,.65,channel(X,Z,3800,421))*(500+1000*n)+100*m;\ncase 80:{let r=ridge(noise(X/6700,Z/6700)),v=channel(X,Z,13500,480);return 550+smooth(.02,.48,v)*(3100+6500*B)*(.30+.70*r**2)+m*240;}\ncase 81:{let [r,v]=radial(X,Z,3600,481);return -120+(1-smooth(.25,.63,r))*(260+1300*v)+75*n;}\ncase 82:{let v=channel(X,Z,7500,482);return 75+smooth(.04,.42,v)*(400+1700*B)+300*m;}\ncase 83:{let v=channel(X,Z,4600,483);return 45+smooth(.01,.24,v)*(550+1800*B)+80*m;}\ncase 84:{let [r,v]=radial(X,Z,12500,484);return 120+smooth(.23,.86,r)*(850+3000*v)+240*m;}\ncase 85:{let a=noise(X/4600,Z/4600)*7;return 100+(Math.floor(a)+smooth(.77,1,a%1))*(140+120*B)+m*45;}\ncase 86:{let [r,v]=radial(X,Z,15500,486);return 90+(1-smooth(.47,.61,r))*(1300+3500*v)+120*m;}\ncase 87:{return 130+520*n+220*ridge(noise(X/750,Z/750))**3+65*d;}\ncase 88:{let v=channel(X,Z,3200,488),q=channel(X,Z,900,489);return 30+smooth(.012,.13,v)*smooth(.025,.23,q)*(900+2400*B)+70*m;}\ncase 89:{let [r,v]=radial(X,Z,17500,490);return 350+Math.max(0,1-r)**1.1*(2500+5200*v)*(1-.43*(1-smooth(.11,.24,r)))+180*m;}\ncase 90:{return 220+1050*n*n+440*m+45*d;}\ncase 91:return -19+58*smooth(.42,.67,n)+14*m;\ncase 92:{return 1100+2400*B+smooth(.04,.4,channel(X,Z,9000,492))*ridge(noise(X/3900,Z/3900))*(900+2100*n)+180*m;}\ncase 93:{let v=channel(X,Z,4200,493);return 70+smooth(.04,.38,v)*(450+2000*B)*(.45+.55*ridge(noise(X/1600,Z/1600)))+140*m;}\ncase 94:{return 100+smooth(.02,.37,channel(X,Z,1450,494))*(350+1250*B)+190*n+40*d;}\ncase 95:{let [r,v]=radial(X,Z,25000,495);return 12+smooth(.35,.9,r)*(220+800*v)+12*m;}\ncase 96:{let [r,v]=radial(X,Z,4500,496);return 180+500*n+Math.max(0,1-r*r)**2*(550+2200*v)+90*m;}\ncase 97:return -8+33*n+17*m;\ncase 98:{let [r,v]=radial(X,Z,7600,498);return 260+smooth(.24,.65,r)*(1300+3300*v)+250*ridge(noise(X/1300,Z/1300));}\ncase 99:{return 200+smooth(.03,.32,channel(X,Z,6100,499))*(500+2000*B)+130*m;}\ncase 100:{let [r,v]=radial(X,Z,14500,500);return -55+Math.exp(-(((r-.62)/.18)**2))*(65+45*v)+9*m;}\ncase 101:{let [r,v]=radial(X,Z,6400,501);return 50+Math.max(0,1-r)**1.35*(450+2500*v)+80*n;}\ncase 102:{let v=smooth(.44,.49,noise(X/8100,Z/8100));return 100+v*(700+2900*B)+220*m;}\ncase 103:{let v=channel(X,Z,11500,502),r=ridge(noise(X/4200,Z/4200));return -190+smooth(.045,.34,v)*(1800+5000*B)*(.40+.60*r)+95*m;}\ndefault:return 0;\n}}\n// Deterministic, cached drainage graph. Each edge must descend and fit the natural landform.\nfunction baseNaturalHeight(x,z,mix=biomeMix(x,z)){let g=geo(x,z),base=0,amp=0;for(let i=0;i<mix[1].length;i++){let k=mix[1][i],w=mix[2][i];base+=land(g,k)*w;amp+=(flatBiomes.has(k)?.08:1)*w}return base+micro(x,z)*amp;}\nconst extremeCache=new Map();\nfunction extremeSite(i,j){let key=i+','+j;if(extremeCache.has(key))return extremeCache.get(key);let r=hash(i+27111,j-9287),choice=hash(i+192,j-36),f=null;if(r<=.29&&(choice>.82||choice<.12)){let x=(i+.22+.56*hash(i+1917,j+857))*24000,z=(j+.22+.56*hash(i-1239,j+738))*24000,h=baseNaturalHeight(x,z),rad=choice>.82?500+hash(i+42,j)*350:680+hash(i,j+71)*420;let rim=[];for(let q=0;q<8;q++){let a=q*Math.PI/4;rim.push(baseNaturalHeight(x+Math.cos(a)*rad,z+Math.sin(a)*rad));}if(choice>.82&&h>220&&h<6500&&Math.max(h,...rim)-Math.min(h,...rim)<180){f={x,z,rad,h,kind:'crater',depth:90+hash(i+88,j)*70};}else if(choice<.12&&h< -8&&h> -1600&&rim.every(v=>v< -4)){f={x,z,rad,h,kind:'island',peak:65+hash(i+18,j-12)*100};}}if(extremeCache.size>=512)extremeCache.delete(extremeCache.keys().next().value);extremeCache.set(key,f);return f;}\n// East-facing valley. The plateau, cirque, lake bed and spillway share this\n// elevation function in the terrain worker, scenery worker and game simulation.\nfunction lumenRange(x,z){return Math.max(Math.abs(x-8000),Math.abs(z-8000))}\nfunction lumenBed(x,z){\n const X=x-8000,Z=z-8000;\n if(X*X+Z*Z<=12544)return 202;\n const bend=Z-110*Math.sin(X*.0021);\n const ridge=noise(x/630,z/630),folds=noise(x/162,z/162);\n const shelf=1-smooth(460,1080,Math.abs(X+700));\n const arm=Math.abs(bend);\n const skirt=smooth(390,2120,arm+450*(ridge-.5));\n const crest=skirt*(540+720*ridge+185*folds+97*noise(x/64,z/64));\n const far=smooth(900,3950,X)*(155+490*ridge+230*folds);\n // Preserve the low valley and all landing grades. On the enclosing\n // mountains, replace circular cone summits with connected oblique ridges,\n // broad shoulders and alternating rock faces. Reuse existing noise.\n const oldPeak=(a,b,w,h)=>Math.max(0,1-Math.hypot(X-a,(Z-b)*.93)/w)*h;\n const oldSummits=oldPeak(2090,1740,1140,1320)+oldPeak(3100,-1590,1450,1350)+oldPeak(980,-1390,970,680)+oldPeak(-700,1450,1150,650);\n function ridgePeak(a,b,w,h,cos,sin){\n  const dx=X-a,dz=Z-b,u=(dx*cos+dz*sin)/w,v=(-dx*sin+dz*cos)/(w*.69);\n  const crooked=v+(ridge-.5)*.23+(folds-.5)*.10;\n  const r=Math.hypot(u,crooked);if(r>=1)return 0;\n  const shoulder=1-smooth(.12,1,r);\n  const face=1-smooth(.025,.92,Math.abs(crooked));\n  const taper=(.72+.28*face)*(.90+.17*folds);\n  return h*shoulder*taper;\n }\n const ridges=ridgePeak(2090,1740,1230,1320,.83,.56)+ridgePeak(3100,-1590,1510,1350,.80,-.60)+ridgePeak(980,-1390,1000,680,.91,-.41)+ridgePeak(-700,1450,1180,650,.70,.714);\n const high=smooth(440,890,202+crest+oldSummits+far);\n let bed=202+crest+oldSummits+Math.max(-340,Math.min(170,ridges-oldSummits))*high*.88+far+21*folds+32*ridge+5*noise(x/34,z/34);\n const waterZ=-259+92*Math.sin(X/382);\n const lake=Math.hypot((X+970)/1020,(Z+242)/308);\n const river=Math.abs(Z-waterZ)/(84+60*ridge);\n const dist=Math.min(lake,river+.0009*Math.max(0,Math.abs(X+800)-1290));\n bed=lerp(138+25*dist,bed,smooth(.79,1.43,dist));\n const lip=smooth(514,563,-Z);\n const ledge=166+lip*(355+39*folds)+Math.max(0,-Z-610)*.28;\n bed=lerp(bed,ledge,shelf*smooth(425,493,-Z)*(1-smooth(720,1130,-Z)));\n bed=lerp(bed,140,shelf*(1-smooth(440,518,-Z))*smooth(305,400,-Z));\n return lerp(202,bed,smooth(112,243,Math.hypot(X,Z)));\n}\n// One visual language for the opening valley: deep evergreen stands,\n// warm meadow clearings, cool granite and a muted alpine treeline. The\n// forest signal matches the ground-scene scatter pattern.\nfunction lumenForestCover(x,z){return smooth(.32,.68,noise(x/310+71,z/310-19)*.72+noise(x/85,z/85)*.28);}\nfunction lumenTreeSpecies(x,z,h){\n const grove=noise(x/270+16,z/270-37);\n return h<680&&grove>.71?67:11;\n}\nconst lumenGeology={layer:.055,frequency:.072};\nfunction lumenSample(x,z){\n const h=lumenBed(x,z),d=171-h;\n const detail=noise(x/220,z/220),forest=lumenForestCover(x,z);\n const treeline=1-smooth(1200,1690,h),woodland=forest*treeline;\n const meadow=[.315+.040*detail,.425+.045*detail,.205+.035*detail];\n const pine=[.105+.033*detail,.235+.040*detail,.128+.033*detail];\n const scree=[.348,.369,.371],shore=[.49,.47,.365];\n const col=meadow.map((v,i)=>lerp(lerp(v,pine[i],woodland*.83),scree[i],smooth(1050,1730,h)*.82));\n // Exposed wet granite around the spillway reads as a rock face even\n // before fine terrain tiles arrive, rather than grass beneath the water.\n const spill=(1-smooth(240,420,Math.abs(x-7260)))*smooth(7340,7400,z)*(1-smooth(7545,7655,z))*smooth(175,245,h);\n const granite=[.255+.06*detail,.292+.05*detail,.31+.05*detail];\n for(let j=0;j<3;j++)col[j]=lerp(col[j],granite[j],spill*.95);\n if(h<190){const t=smooth(171,190,h);for(let j=0;j<3;j++)col[j]=lerp(shore[j],col[j],t)}\n return {h,river:d>0?1:0,pool:0,waterDepth:d,hasWater:true,waterLevel:171,waterGrade:.015,waterKind:3,col,snow:.94,dry:0,wet:.18+spill*.55,ice:0,salt:0,rock:.58+spill*.36,k:1,b:detail,lumen:true};\n}\nfunction extremeHeight(x,z,h){\n const reach=lumenRange(x,z);\n if(reach<5600)return lerp(lumenBed(x,z),h,smooth(4000,5600,reach));\n let i=Math.floor(x/24000),j=Math.floor(z/24000);let r=hash(i+27111,j-9287),choice=hash(i+192,j-36);if(r>.29||choice<=.82&&choice>=.12)return h;let cx=(i+.22+.56*hash(i+1917,j+857))*24000,cz=(j+.22+.56*hash(i-1239,j+738))*24000;if(Math.abs(x-cx)>1200||Math.abs(z-cz)>1200)return h;let f=extremeSite(i,j);if(!f)return h;let d=Math.hypot(x-f.x,z-f.z)/f.rad;if(d>=1)return h;let irregular=(noise(x/70,z/70)-.5)*5;if(f.kind==='crater'){let bowl=-f.depth*(1-smooth(.15,.78,d)),rim=38*Math.exp(-Math.pow((d-.78)/.10,2)),w=1-smooth(.82,1,d);return lerp(h,f.h+bowl+rim+irregular,w);}let dome=f.peak*(1-smooth(.15,.72,d))-Math.max(12,Math.min(100,-f.h*.14))*smooth(.55,.85,d);return lerp(h,dome+irregular,1-smooth(.72,1,d));}\nfunction naturalHeight(x,z,mix=biomeMix(x,z)){if(lumenRange(x,z)<4000)return lumenBed(x,z);return extremeHeight(x,z,baseNaturalHeight(x,z,mix));}\nfunction micro(x,z){return (noise(x/75,z/75)-.5)*18+(noise(x/24,z/24)-.5)*4+(noise(x/310,z/310)-.5)*42+(noise(x/3.8,z/3.8)-.5)*.48+(noise(x/1.2,z/1.2)-.5)*.13;}\nfunction riverFactor(k){return wetBiomes.has(k)||[0,1,5,8,17,24,30,33,34,42,46,48,64,65,67,70,71,79].includes(k)?1:0;}\nconst hydroGrid=480,hydroNodes=new Map(),hydroEdges=new Map(),hydroCells=new Map(),featureCache=new Map();\n// A regional site owns one course, independent of tile boundaries and visit order.\n// Ocean, reef and salt landscapes keep their existing shorelines.\nconst lowlandSites=new Set([5,13,24,32,46,60,63,64,68,69,75,91,97]);\nconst courses=new Map(),riverStep=320;\nfunction meander(c,s){\n return 490*Math.sin(s/1340+c.phase)+185*Math.sin(s/480+c.phase*3)+45*Math.sin(s/194+c.phase*7);\n}\nfunction coursePoint(c,s){\n const d=meander(c,s);\n return [c.x+c.u*s-c.v*d,c.z+c.v*s+c.u*d];\n}\nfunction lowlandCourse(site){\n const [a,b,k]=site,key=a+','+b;\n if(courses.has(key))return courses.get(key);\n const phase=hash(Math.floor(a),Math.floor(b))*Math.PI*2;\n let best=null,length=9;\n // Search both flow directions along three bearings. Reject dry gaps, ridges,\n // mixed biome margins and protected sites before committing a whole course.\n for(let axis=0;axis<3;axis++){\n  const angle=phase+axis*Math.PI/3;\n  const c={x:a*104000,z:b*82000,u:Math.cos(angle),v:Math.sin(angle),phase};\n  const heights=[];\n  for(let i=-125;i<=125;i++){\n   const [x,z]=coursePoint(c,i*riverStep),mix=biomeMix(x,z);\n   const town=townCandidate(Math.floor(x/TOWN_CELL),Math.floor(z/TOWN_CELL));\n   let h=0;\n   if(mix[0]===k&&mix[3]?.[0]===a&&mix[3][1]===b&&mix[1].length===1&&\n      (!town||Math.hypot(x-town.x,z-town.z)>720)&&lumenRange(x,z)>4800&&\n      !stationList.some(p=>Math.hypot(x-p.x,z-p.z)<(p.trail?1450:1000))){\n    h=naturalHeight(x,z,mix);\n   }\n   heights.push(h);\n  }\n  for(const sign of [1,-1]){\n   let levels=[],start=0;\n   for(let j=0;j<heights.length;j++){\n    const i=sign===1?j:heights.length-1-j,h=heights[i];\n    if(h<10||h>500){levels=[];continue}\n    const last=levels.at(-1);\n    if(last===undefined||h-last>26||last-h>12){levels=[];start=(i-125)*riverStep}\n    levels.push(Math.min(h-4,(levels.at(-1)??Infinity)-.08));\n    if(levels.length>length){\n     length=levels.length;\n     best={...c,start,sign,levels};\n    }\n   }\n  }\n }\n return cachePut(courses,key,best,128);\n}\nfunction lowlandStream(x,z,h,site){\n if(!site||!lowlandSites.has(site[2]))return null;\n const c=lowlandCourse(site);\n if(!c)return null;\n const dx=x-c.x,dz=z-c.z,s=dx*c.u+dz*c.v;\n const last=c.levels.length-1,t=(s-c.start)*c.sign/riverStep;\n if(t< -1||t>last+1)return null;\n const q=Math.max(0,Math.min(last,t)),along=c.start+q*c.sign*riverStep;\n const lateral=dz*c.u-dx*c.v-meander(c,along);\n if(Math.abs(lateral)>320)return null;\n const i=Math.min(last-1,Math.floor(q)),level=lerp(c.levels[i],c.levels[i+1],q-i);\n const width=(76+24*noise(x/550,z/550))*(.64+.36*smooth(0,3,q)+.25*smooth(last-3,last,q));\n const r=Math.hypot(lateral,s-along)/width;\n if(r>=2.5)return null;\n const bed=level-3.6*(1-r*r),bank=level+3*(r-1);\n const floor=r<=1?bed:lerp(bank,Math.max(level,h),smooth(1,2.5,r));\n const grade=(c.levels[i]-c.levels[i+1])/riverStep;\n // Curving lowland courses carry a tangent directed down the descending\n // segment, including reversed courses. No extra height/hydrology queries.\n const slope=490/1340*Math.cos(along/1340+c.phase)+185/480*Math.cos(along/480+c.phase*3)+45/194*Math.cos(along/194+c.phase*7);\n const current=(.30+.52*smooth(0,.045,grade))*c.sign/Math.hypot(1,slope);\n return {h:floor,level,depth:level-floor,r,grade,bank:1-smooth(1,2.3,r),kind:0,\n  flowX:(c.u-c.v*slope)*current,flowZ:(c.v+c.u*slope)*current};\n}\nfunction cachePut(m,k,v,limit){if(m.size>=limit)m.delete(m.keys().next().value);m.set(k,v);return v;}\nfunction hydroNode(i,j){let key=i+','+j,n=hydroNodes.get(key);if(n)return n;let x=(i+.27+.46*hash(i+513,j-12))*hydroGrid,z=(j+.27+.46*hash(i-71,j+923))*hydroGrid,m=biomeMix(x,z),h=naturalHeight(x,z,m);return cachePut(hydroNodes,key,{i,j,x,z,h,k:m[0]},24000);}\nfunction downstream(n){if(n.out!==undefined)return n.out;let best=null,grade=.002;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;let b=hydroNode(n.i+dx,n.j+dz),d=Math.hypot(b.x-n.x,b.z-n.z),g=(n.h-b.h)/d;if(g>grade){grade=g;best=b;}}return n.out=best?{i:best.i,j:best.j,x:best.x,z:best.z,h:best.h}:null;}\nfunction catchment(n){if(n.acc!==undefined)return n.acc;let a=1;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;let b=hydroNode(n.i+dx,n.j+dz),o=downstream(b);if(o&&o.i===n.i&&o.j===n.j){a++;for(let zz=-1;zz<=1;zz++)for(let xx=-1;xx<=1;xx++){if(!xx&&!zz)continue;let c=hydroNode(b.i+xx,b.j+zz),p=downstream(c);if(p&&p.i===b.i&&p.j===b.j)a++;}}}return n.acc=a;}\n// Both ends stay on their drainage nodes. The same lateral offset drives\n// terrain, water, the bicycle and whitewater geometry.\nfunction riverBend(e,t){\n return e.bend*Math.sin(Math.PI*t)*(.72+.48*Math.sin(2*Math.PI*t+e.phase));\n}\nfunction riverOffset(e,x,z,t){\n const d=riverBend(e,t);\n return Math.hypot(x-e.x-e.dx*t+e.dz/e.L*d,z-e.z-e.dz*t-e.dx/e.L*d);\n}\nfunction crossesOutpost(n,dx,dz,L){\n for(const {x,z,trail} of stationList){\n  const radius=trail?700:225;\n  if(Math.abs(x-n.x)>L+radius+200||Math.abs(z-n.z)>L+radius+200)continue;\n  const t=sat(((x-n.x)*dx+(z-n.z)*dz)/(L*L));\n  if(Math.hypot(x-n.x-dx*t,z-n.z-dz*t)<radius+200)return true;\n }\n return false;\n}\nfunction candidateReach(i,j){\n const key=i+','+j;\n if(hydroEdges.has(key))return hydroEdges.get(key);\n const n=hydroNode(i,j);\n let e=null;\n if(!flatBiomes.has(n.k)&&riverFactor(n.k)&&n.h>9&&n.h<3700){\n  const b=downstream(n);\n  if(b&&b.h>9&&riverFactor(hydroNode(b.i,b.j).k)){\n   const dx=b.x-n.x,dz=b.z-n.z,L=Math.hypot(dx,dz),grade=(n.h-b.h)/L;\n   if(grade<.65&&!crossesOutpost(n,dx,dz,L)){\n    const a=catchment(n);\n    const width=26+Math.min(10,Math.sqrt(a)*2.6);\n    const bend=(hash(i+149,j)<.5?-1:1)*Math.min(64,L*.105);\n    e={x:n.x,z:n.z,dx,dz,L,width,depth:1.6+Math.min(2,a*.22),\n       y:n.h-6.5,end:b.h-6.5,grade,bend,phase:hash(i,j-121)*6.283,to:b};\n    // Reject the entire course if it crosses a ridge or cuts a hanging channel.\n    for(let k=0;k<=16;k++){\n     const t=k/16,d=riverBend(e,t),x=n.x+dx*t-dz/L*d,z=n.z+dz*t+dx/L*d;\n     const level=lerp(e.y,e.end,t),h=naturalHeight(x,z),biome=region(x,z);\n     if(h<level-1||h>level+28||flatBiomes.has(biome)||!riverFactor(biome)||lumenRange(x,z)<4100){e=null;break;}\n     if(k%4===0){\n      const nx=-dz/L*width,nz=dx/L*width;\n      if(Math.min(naturalHeight(x+nx,z+nz),naturalHeight(x-nx,z-nz))<level-4){e=null;break;}\n     }\n    }\n   }\n  }\n }\n return cachePut(hydroEdges,key,e,24000);\n}\nfunction hydroEdge(i,j){\n const e=candidateReach(i,j);\n if(!e)return null;\n if(e.source===undefined){\n  // Check raw neighbours only, so visiting tiles in another order cannot\n  // change the network or recursively chase an entire watershed.\n  e.outlet=!candidateReach(e.to.i,e.to.j);\n  e.source=true;\n  for(let z=j-1;z<=j+1&&e.source;z++)for(let x=i-1;x<=i+1;x++){\n   const b=downstream(hydroNode(x,z));\n   if(b&&b.i===i&&b.j===j&&candidateReach(x,z)){e.source=false;break;}\n  }\n }\n return e.source&&e.outlet?null:e;\n}\nfunction cellEdges(i,j){let key=i+','+j,es=hydroCells.get(key);if(es)return es;es=[];for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){let e=hydroEdge(i+dx,j+dz);if(e)es.push(e);}return cachePut(hydroCells,key,es,12000);}\nfunction streamAt(x,z,h,k,site){\n if(flatBiomes.has(k))return lowlandSites.has(k)?lowlandStream(x,z,h,site||biomeMix(x,z,'site')):null;\n if(h<1||h>3800||!riverFactor(k))return null;\n const es=cellEdges(Math.floor(x/hydroGrid),Math.floor(z/hydroGrid));\n let best=null;\n for(const e of es){\n  const t=sat(((x-e.x)*e.dx+(z-e.z)*e.dz)/(e.L*e.L));\n  const dist=riverOffset(e,x,z,t);\n  if(dist>185)continue;\n  const width=e.width*(.92+.22*noise(x/95+14,z/95-22))*\n    (e.source?.53+.47*smooth(0,.35,t):1);\n  let r=dist/width,level=lerp(e.y,e.end,t),depth=e.depth,poolBlend=0;\n  // A channel that runs into a depression spreads into a sheltered pool.\n  // Limit the shoreline by local relief instead of carving a circular wall.\n  if(e.outlet){\n   const radius=74+39*noise(x/80,z/80)+16*noise(x/39,z/39);\n   const pool=Math.hypot(x-e.to.x,z-e.to.z)/radius+\n     .85*smooth(8,22,h-e.end)+smooth(0,5,e.end-h);\n   if(pool<r){\n    const blend=smooth(0,.65,r-pool);poolBlend=blend;\n    r=pool;\n    level=lerp(level,e.end,blend);\n    depth+=blend*1.8;\n   }\n  }\n  if(r>2.8||best&&r>=best.r)continue;\n  if(r>1&&(h<level-5||h>level+Math.max(30,width*2.2)))continue;\n  const bed=level-depth*(1-Math.min(1,r)**2);\n  const bank=level+(r-1)*Math.min(3.8,depth*1.9);\n  const target=r<=1?bed:lerp(bank,h,smooth(1,2.8,r));\n  let H=lerp(h,Math.min(h,target),1-smooth(2.25,2.8,r));\n  if(r>1)H=Math.max(level+.015,H);\n  // Derivative of riverBend; the direction follows the bend instead of\n  // cutting directly across it. Sheltered terminal pools slow the current.\n  const wave=2*Math.PI*t+e.phase;\n  const turn=e.bend*(Math.PI*Math.cos(Math.PI*t)*(.72+.48*Math.sin(wave))+.96*Math.PI*Math.sin(Math.PI*t)*Math.cos(wave))/e.L;\n  const current=(.39+.61*smooth(.005,.48,e.grade))*(1-.88*poolBlend)/Math.hypot(1,turn);\n  best={h:H,level,depth:level-H,r,grade:e.grade,bank:1-smooth(1,2.4,r),kind:0,\n   flowX:(e.dx-e.dz*turn)/e.L*current,flowZ:(e.dz+e.dx*turn)/e.L*current};\n }\n return best;\n}\n// Pools form only in natural low points with an enclosing rim and a low spill elevation.\nfunction localFeature(x,z,k,h){if(lowlandSites.has(k))return null;if(lumenRange(x,z)<4000)return null;let size=680,i=Math.floor(x/size),j=Math.floor(z/size),key=i+','+j+','+k,f=featureCache.get(key);if(f===undefined){let wet=wetBiomes.has(k)||[1,5,17,24,30,33,42,46,48,64,67,69,70,73].includes(k),dry=dryBiomes.has(k)||[6,25,26,35,61].includes(k),chance=hash(i+847,j-261);f=null;if((wet&&chance<.64)||(dry&&chance<.22)){let cx=(i+.32+.36*hash(i+82,j-71))*size,cz=(j+.32+.36*hash(i-21,j+93))*size,rad=50+hash(i+46,j+17)*83,kind=dry&&!wet?1:2;let best=naturalHeight(cx,cz),bx=cx,bz=cz;for(let a=0;a<8;a++){let ang=a*Math.PI/4,px=cx+Math.cos(ang)*rad*.5,pz=cz+Math.sin(ang)*rad*.5,y=naturalHeight(px,pz);if(y<best){best=y;bx=px;bz=pz;}}cx=bx;cz=bz;let rim=Infinity,hi=-Infinity,valid=true;for(let a=0;a<16;a++){let ang=a*Math.PI/8,px=cx+Math.cos(ang)*rad,pz=cz+Math.sin(ang)*rad,y=naturalHeight(px,pz);rim=Math.min(rim,y);hi=Math.max(hi,y);if(region(px,pz)!==k)valid=false;}let level=Math.min(rim-1.1,best+(kind===1?3.8:6.0));if(valid&&best>4&&best<1800&&level>best+.65&&hi-best<rad*.30&&cx-rad>i*size&&cx+rad<(i+1)*size&&cz-rad>j*size&&cz+rad<(j+1)*size)f={cx,cz,rad,kind,level};}cachePut(featureCache,key,f,9000);}if(!f)return null;let d=Math.hypot(x-f.cx,z-f.cz)/f.rad;if(d>=1)return null;if(h===undefined)h=naturalHeight(x,z);let H=h; // Preserve the actual basin bed and irregular shoreline.\n// Keep a dry outer rim even where tiny unsampled depressions could escape the basin.\nif(d>.86)H=Math.max(h,lerp(h,Math.max(h,f.level+.4),smooth(.86,1,d)));let depth=f.level-H,water=depth>0?1:0,blend=(1-smooth(.68,1,d))*(1-smooth(1,5,Math.max(0,-depth)));return {...f,d,h:H,depth,water,blend,bank:1-smooth(.2,3,Math.abs(depth)),grade:0};}\nfunction hydrology(x,z,h,k,site){if(lumenRange(x,z)<4000)return h<171?{h,level:171,depth:171-h,grade:.015,bank:0,kind:3}:null;let r=streamAt(x,z,h,k,site),f=localFeature(x,z,k,h);if(f&&(!r||f.depth>r.depth))return f;return r;}\nfunction height(x,z,mix=biomeMix(x,z)){let h=naturalHeight(x,z,mix),w=hydrology(x,z,h,mix[0],mix[3]);return w&&w.depth>0?w.h:terraceHeight(x,z,w?w.h:h);}\nfunction rawHeight(x,z,mix=biomeMix(x,z)){return naturalHeight(x,z,mix);}\nfunction waterAt(x,z,k){let mix=biomeMix(x,z);if(k===undefined)k=mix[0];let h=naturalHeight(x,z,mix);if(h<=0)return 1;let w=hydrology(x,z,h,k);return w&&w.depth>.015?1:0;}\nfunction dryFootprint(x,z,r,k){if(waterAt(x,z,k)>.06)return false;for(let [dx,dz] of [[r,0],[-r,0],[0,r],[0,-r],[r*.707,r*.707],[-r*.707,r*.707],[r*.707,-r*.707],[-r*.707,-r*.707]])if(waterAt(x+dx,z+dz)>.06)return false;return true;}\n\nconst TOWN_CELL=16000,TOWN_RADIUS=90,TOWN_CACHE=new Map();\n// World-fixed work sites shared by both mesh workers and the simulator.\n// Local coordinates are east, elevation and north in metres.\nconst stations = {\n  mesa:{name:'Sandstone Field',x:-38921,y:1127,z:21434,strip:true},\n  marsh:{name:'Floodplain Ridge',x:-55660,y:773,z:-17726,rescue:true},\n  aspen:{name:'Aspen Exchange',x:-180926,y:1918,z:-124604},\n  delta:{name:'Cypress Airfield',x:-122060,y:9,z:-265092,strip:true},\n  braid:{name:'River Post',x:28781,y:61,z:-299424}\n};\nObject.assign(stations,{\n pine:{name:'Juniper Station',x:110000,y:1010,z:-256000,trail:[[0,0,55],[36,2,72],[62,5,111],[99,9,136],[142,13,128],[175,16,92],[209,18,77],[252,20,95],[278,24,138]]},\n storm:{name:'Thunderhead',x:190000,y:2197,z:-234000,weather:'Thunderstorm',species:'eagle'},\n ice:{name:'Whitecap Refuge',x:170000,y:3048,z:-153000,rescue:true,weather:'Snow'},\n bluff:{name:'Red Bluff',x:150000,y:1175,z:-215000},\n meadow:{name:'Elk Meadow',x:130000,y:2517,z:-148000,species:'elk'},\n peak:{name:'High Ridge Observatory',x:90000,y:2469,z:-114000,lens:true},\n bay:{name:'Lantern Bay',x:60000,y:14,z:-276100,sea:true},\n reef:{name:'Salt House',x:60000,y:18,z:-268700,ruins:true},\n wreck:{name:'Keel Sound',x:60000,y:11,z:-254895,sea:true},\n archive:{name:'Stone Archive',x:210000,y:1102,z:-296000,ruins:true},\n pass:{name:'Survey Pass',x:180000,y:946,z:-290000,trail:[[0,0,55],[-42,-1,66],[-78,-4,88],[-98,-6,130],[-142,-9,151],[-182,-11,123],[-216,-13,90],[-261,-14,88],[-300,-16,121]]},\n cape:{name:'Starwatch Point',x:60000,y:15,z:-250705,lens:true,sea:true},\n saddle:{name:'Windgap Saddle',x:140000,y:1962,z:-279000,trail:[\n  [0,0,55],[38,-4,78],[67,-10,121],[112,-15,147],[158,-15,122],[191,-11,79],\n  [239,-6,69],[281,-1,99],[309,4,149],[358,10,159],[401,16,122],[451,21,105]]},\n summit:{name:'Sunrise Observatory',x:100000,y:3403,z:-135000,lens:true},\n vault:{name:'Vault of Tides',x:120000,y:864,z:-260000,ruins:true}\n});\nconst stationList=Object.values(stations);\nconst diveShores=stationList.filter(s=>s.sea);\nconst runways=stationList.filter(s=>s.strip);\n// Keep a full terrain cell of flat shoulder beyond the pavement. Otherwise\n// a triangle interpolating from outside the grade can bury the threshold.\nconst runwayHalfLength=152,runwayCell=20,runwayGrade=runwayHalfLength+runwayCell;\nfunction runwayTile(cx,cz,size){\n for(const s of runways){\n  if(Math.abs(cx-s.x)<=size/2+runwayHalfLength&&Math.abs(cz-s.z)<=size/2+20)return true;\n }\n return false;\n}\nstations.aspen.trail=[[0,0,55],[-28,-3,92],[-67,-5,132],[-110,-6,138],[-147,-6,108],\n [-182,-6,73],[-222,-6,68],[-264,-4,97],[-294,-3,129],[-329,-5,130],[-362,-8,121]];\nstations.braid.trail=[[0,0,55],[43,0,83],[88,0,120],[140,0,116],[191,0,75],\n [240,0,74],[291,0,109],[340,0,130],[395,0,106],[452,0,62],[498,0,68],[541,0,112],[600,0,116]];\n// Terrain samples far outnumber stations. Bucket by east coordinate and\n// include the entire blending margin on either side of each cell boundary.\nconst stationColumns=new Map();\nfor(const s of stationList){\n const reach=s.trail?690:280;\n for(let col=Math.floor((s.x-reach)/2048);col<=Math.floor((s.x+reach)/2048);col++){\n  if(!stationColumns.has(col))stationColumns.set(col,[]);\n  stationColumns.get(col).push(s);\n }\n}\nfunction outpostAt(x,z){\n const sites=stationColumns.get(Math.floor(x/2048));\n if(sites)for(const s of sites){\n  if(Math.abs(s.x-x)<=(s.trail?690:280)&&Math.abs(s.z-z)<=235)return s;\n }\n return null;\n}\nfunction trailProfile(s,x,z){\n let near=1e9,y=0,leg=0;\n for(let i=1;i<s.trail.length;i++){\n  const [ax,ay,az]=s.trail[i-1],[bx,by,bz]=s.trail[i];\n  const u=bx-ax,v=bz-az,t=sat(((x-ax)*u+(z-az)*v)/(u*u+v*v));\n  const d=(x-ax-u*t)**2+(z-az-v*t)**2;\n  if(d<near){near=d;y=lerp(ay,by,t);leg=i}\n }\n return {distance:Math.sqrt(near),y:s.y+y,leg};\n}\nfunction stationGrade(s,wx,wz,h,paint){\n const x=wx-s.x,z=wz-s.z;\n const east=Math.abs(x)-(s.strip?runwayGrade:54),north=Math.abs(z)-58;\n const yard=Math.max(east,s.sea&&north>0&&z>0?north*65/40:north);\n let value=lerp(s.y,h,smooth(0,65,yard));\n if(s.trail&&z>20){\n  const line=trailProfile(s,x,z),end=s.trail.at(-1);\n  const d=Math.hypot(x-end[0],z-end[2]);\n  value=lerp(line.y,value,smooth(6,28,line.distance));\n  value=lerp(s.y+end[1],value,smooth(13,31,d));\n  if(paint){\n   const cover=1-smooth(2.5,4.6,line.distance);\n   for(let i=0;i<3;i++)paint[i]=lerp(paint[i],[.47,.36,.23][i],cover);\n  }\n }\n return value;\n}\n// Use the exact graded surface under structures and in the riding lane.\n// Coarse terrain tiles during resume can be tens of metres off the pad.\nfunction fieldSurface(s,x,z){\n const a=x-s.x,b=z-s.z;\n if(Math.abs(a)<=(s.strip?runwayGrade:54)&&Math.abs(b)<=58)return stationGrade(s,x,z,s.y);\n if(s.trail&&b>20){\n  const end=s.trail.at(-1);\n  if(Math.hypot(a-end[0],b-end[2])<=13)return s.y+end[1];\n  const line=trailProfile(s,a,b);\n  if(line.distance<=6)return line.y;\n }\n return null;\n}\nfunction stationClearing(x,z,pad=0){\n const s=outpostAt(x,z);\n if(!s)return false;\n const a=x-s.x,b=z-s.z;\n if(Math.abs(a)<(s.strip?172:63)+pad&&Math.abs(b)<65+pad)return true;\n if(s.sea&&Math.abs(a)<24+pad&&b>50&&b<105)return true;\n if(!s.trail||b<20)return false;\n const end=s.trail.at(-1);\n return Math.hypot(a-end[0],b-end[2])<20+pad||trailProfile(s,a,b).distance<10+pad;\n}\n// Put signposts outside the turn. Cutting a corner should not hit the marker.\nfunction trailSign(trail,i){\n const [x,h,z]=trail[i],a=trail[Math.max(0,i-1)],b=trail[Math.min(trail.length-1,i+1)];\n const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);\n const side=(x-a[0])*dz-(z-a[2])*dx>=0?1:-1;\n return [x+side*6*dz/length,h,z-side*6*dx/length];\n}\nfor(const s of stationList)if(s.trail)s.signs=s.trail.map((_,i)=>trailSign(s.trail,i));\nfunction townCandidate(i,j){if(i===0&&j===0)return {id:'lumen',i,j,x:8000,z:8000,rare:false,kind:'engine'};if(hash(i+7139,j-2901)>.30)return null;let x=(i+.20+.60*hash(i+3347,j+8132))*TOWN_CELL,z=(j+.20+.60*hash(i-8123,j+3211))*TOWN_CELL,r=hash(i+6531,j-5483);return {id:i+','+j,i,j,x,z,rare:r<.025,kind:hash(i+1941,j-7251)<.5?'engine':'steer'};}\n// All three terrain samplers use the same seed and footprints.\nfunction townLayout(t){\n const rnd=n=>hash(t.i*151+53*n+83,t.j*113-29*n-301);\n const pattern=t.id==='lumen'?0:Math.floor(rnd(1)*5);\n const district=t.id==='lumen'?0:Math.floor(rnd(2)*5);\n const slots=[];\n if(t.id==='lumen'){\n  for(const [x,z] of [[-49,-33],[-16,-39],[18,-31],[49,-39],[-52,34],[-19,36],[15,32],[46,37]])slots.push([x,z]);\n }else if(pattern===0){\n  for(const d of [-1,1])for(let j=-2;j<=2;j++)slots.push([j*26,31*d]);\n }else if(pattern===1){\n  const flip=rnd(3)<.5?-1:1;\n  for(const [x,z] of [[-46,-31],[-15,-26],[15,-27],[46,-32],[-30,30],[3,35],[36,41]])slots.push([x*flip,z]);\n }else if(pattern===2){\n  for(const d of [-1,1])for(const x of [-45,-15,15,45])slots.push([x,d*49]);\n  for(const d of [-1,1])for(const z of [-20,20])slots.push([d*51,z]);\n }else if(pattern===3){\n  for(const [x,z] of [[-33,-26],[0,-36],[36,26],[-23,30],[31,-34]])slots.push([x,z]);\n }else{\n  for(let j=0;j<8;j++){\n   let a=(j+.5)*Math.PI/4;slots.push([Math.round(Math.sin(a)*54),Math.round(Math.cos(a)*53)]);\n  }\n }\n const count=t.id==='lumen'?8:slots.length-Math.floor(rnd(4)*3);\n // Remove lots in a seeded order while keeping at least one two-storey house.\n if(t.id!=='lumen')for(let i=slots.length-1;i>0;i--){const j=Math.floor(rnd(30+i)*(i+1));[slots[i],slots[j]]=[slots[j],slots[i]]}\n return slots.slice(0,count).map(([x,z],index)=>{\n  const n=80+index*12,storeys=index===0||rnd(n)<.62?2:1,roofKind=rnd(n+1)<.67?district%3:Math.floor(rnd(n+2)*3);\n  const jitter=t.id==='lumen'?0:1.6;\n  return {x:x+(rnd(n+3)-.5)*2*jitter,z:z+(rnd(n+4)-.5)*2*jitter,sx:8.35+rnd(n+5)*1.65,sz:6.65+rnd(n+6)*1.45,\n   side:Math.sign(z),index,h:(storeys===2?9.65:5.35)+1.3*rnd(n+7),district,pattern,storeys,roofKind,trimType:Math.floor(rnd(n+8)*3)};\n });\n}\nfunction townSite(t){if(!t)return null;if(TOWN_CACHE.has(t.id))return TOWN_CACHE.get(t.id);let result=null;const center=rawHeight(t.x,t.z);if(center>8&&center<12000){let lo=center,hi=center,valid=true;for(let dx of [-64,-32,0,32,64])for(let dz of [-48,0,48]){let h=rawHeight(t.x+dx,t.z+dz);lo=Math.min(lo,h);hi=Math.max(hi,h);}if(hi-lo>52)valid=false;let buildings=townLayout(t);if(valid){for(let p of [{x:0,z:0,sx:12,sz:12},...buildings]){let x=t.x+p.x,z=t.z+p.z,h=rawHeight(x,z);if(h<5||!dryFootprint(x,z,Math.max(p.sx,p.sz)+3)){valid=false;break;}for(let dx of [-p.sx,p.sx])for(let dz of [-p.sz,p.sz])if(Math.abs(rawHeight(x+dx,z+dz)-h)>11)valid=false;if(!valid)break;}}if(valid){for(let p of buildings){let x=t.x+p.x,z=t.z+p.z,hs=[];for(let dx of [-p.sx,0,p.sx])for(let dz of [-p.sz,0,p.sz])hs.push(rawHeight(x+dx,z+dz));hs.sort((a,b)=>a-b);p.floor=Math.max(5,hs[2]);}result={...t,buildings,y:center};}}TOWN_CACHE.set(t.id,result);if(TOWN_CACHE.size>768)TOWN_CACHE.delete(TOWN_CACHE.keys().next().value);return result;}\nlet townI=NaN,townJ=NaN,townLast=null;function townAt(x,z,pad=0){const i=Math.floor(x/TOWN_CELL),j=Math.floor(z/TOWN_CELL);if(i!==townI||j!==townJ){townI=i;townJ=j;townLast=townCandidate(i,j);}const t=townLast;if(!t||Math.abs(x-t.x)>TOWN_RADIUS+pad||Math.abs(z-t.z)>TOWN_RADIUS+pad)return null;return townSite(t);}\nfunction townClearing(x,z,pad=0){return !!townAt(x,z,pad)||stationClearing(x,z,pad);}\n// A neighbouring terrace can overlap a lot. Bound every supporting\n// vertex, including those just outside the walls, by the lowest floor.\nfunction foundationHeight(t,x,z,h,step){\n for(const p of t.buildings){\n  if(Math.abs(x-t.x-p.x)<=p.sx+step&&Math.abs(z-t.z-p.z)<=p.sz+step)\n   h=Math.min(h,p.floor);\n }\n return h;\n}\nfunction terraceHeight(x,z,h,paint){const site=outpostAt(x,z);if(site)return stationGrade(site,x,z,h,paint);let t=townAt(x,z);if(!t)return h;let X=x-t.x,Z=z-t.z,best=0,out=h;{let w=1-smooth(6,14,Math.hypot(X,Z));out=lerp(h,t.y,w);}for(let p of t.buildings){let dx=Math.max(0,Math.abs(X-p.x)-p.sx-3),dz=Math.max(0,Math.abs(Z-p.z)-p.sz-3),d=Math.hypot(dx,dz),w=1-smooth(0,10,d);if(w>best){best=w;out=lerp(h,p.floor,w);}}if(paint){\n // Worn earth at foundations and along the approaches to the square.\n const path=(1-smooth(1.6,4.4,Math.abs(Z)))*(1-smooth(55,76,Math.abs(X)));\n const dirt=Math.max(best*.48,path*.72);\n for(let i=0;i<3;i++)paint[i]=lerp(paint[i],[.47,.38,.27][i],dirt);\n }\n return out;}\n\nfunction sample(x,z,mix=biomeMix(x,z),waterDetail=true,streams=true){if(lumenRange(x,z)<4000){\n const p=lumenSample(x,z);\n if(!p.river)p.h=terraceHeight(x,z,p.h,p.col);\n return p;\n}let g=geo(x,z),base=0,amp=0,snow=0,dry=0,wet=0,ice=0,salt=0,rock=0,col=[0,0,0];for(let i=0;i<mix[1].length;i++){let k=mix[1][i],w=mix[2][i];base+=land(g,k)*w;amp+=(flatBiomes.has(k)?.08:1)*w;snow+=(snowBiomes.has(k)?1:0)*w;dry+=(dryBiomes.has(k)?1:0)*w;wet+=(wetBiomes.has(k)?1:0)*w;ice+=([16,52].includes(k)?1:0)*w;salt+=([12,62].includes(k)?1:0)*w;rock+=([2,3,8,10,14,15,19,20,27,28,29,31,36,37,38,39,40,41,42,43,44,45,49,50,53,54,55,56,58,61].includes(k)?1:0)*w;for(let c=0;c<3;c++)col[c]+=palettes[k][c]*w}let h=extremeHeight(x,z,base+amp*micro(x,z)),w=waterDetail?(streams||lowlandSites.has(mix[0])?hydrology(x,z,h,mix[0],mix[3]):localFeature(x,z,mix[0],h)):null;if(base<0&&h>0){col=[.26,.36,.22];wet=.3;rock=.55;}if(w){h=w.h;let bank=w.bank||0,sed=w.kind===1?[.58,.48,.30]:w.kind===2?[.28,.26,.18]:[.39,.35,.27];for(let c=0;c<3;c++)col[c]=lerp(col[c],sed[c],bank*.82);}if(!w||w.depth<=0)h=terraceHeight(x,z,h,col);return {h,river:w&&w.depth>0?1:0,pool:w&&w.kind?1:0,waterDepth:w?w.depth:-1,hasWater:!!w,waterLevel:w?w.level:h-1,waterGrade:w?w.grade:0,flowX:w?.flowX||0,flowZ:w?.flowZ||0,waterKind:w?w.kind:0,col,snow,dry,wet,ice,salt,rock,k:mix[0],b:g.broad};}\n\n// Indexed terrain, local coordinates, smooth per-vertex material and slope shading.\n// One scalar encoded alongside the existing RGB water color, avoiding a\n// larger vertex buffer. Coarse triangles cannot produce a broad white shore.\nfunction shoreMaterial(depth,step,green){\n const wet=1-smooth(.025,.52,Math.max(0,depth));\n const strength=wet*Math.min(1,8/Math.max(1,step));\n return 2+Math.round(strength*100)+green;\n}\n// Packed signed current vectors in the spare integer bits of the water's\n// blue channel. Decode BEFORE interpolation; RGB and shore flags are intact.\n// A zero vector leaves calm lakes, oceans and marsh pools entirely unchanged.\nfunction flowMaterial(x,z,blue){\n const X=Math.max(-8,Math.min(8,Math.round(x*8))),Z=Math.max(-8,Math.min(8,Math.round(z*8)));\n return X||Z?2+(X+8)*17+Z+8+blue:blue;\n}\n// Adjacent mesh levels repeatedly sample coincident grid vertices. The\n// world generator is deterministic; cache only the unmodified base sample.\n// Separate detail modes preserve the existing hydrology and settlement rules.\nconst terrainVertexCache=new Map(),terrainEdgeCache=new Map();\nfunction rememberTerrain(cache,key,value,limit){\n if(cache.size>=limit){let n=limit>>3;for(const k of cache.keys()){cache.delete(k);if(!--n)break}}\n cache.set(key,value);return value;\n}\nfunction terrainVertexSample(x,z,step,tile){\n const mode=step<=48?3:step<=100?2:tile<=1920?1:0;\n const key=x+\",\"+z+\",\"+mode;\n const cached=terrainVertexCache.get(key);if(cached!==undefined)return cached;\n const mix=biomeMix(x,z),waterDetail=mode>=2||mode===1&&lowlandSites.has(mix[0]);\n return rememberTerrain(terrainVertexCache,key,sample(x,z,mix,waterDetail,mode===3),24000);\n}\nfunction terrainEdgeHeight(x,z,waterDetail){\n const key=x+\",\"+z+\",\"+(waterDetail?1:0);\n if(terrainEdgeCache.has(key))return terrainEdgeCache.get(key);\n const value=Math.max(0,waterDetail?height(x,z):terraceHeight(x,z,naturalHeight(x,z)));\n return rememberTerrain(terrainEdgeCache,key,value,12000);\n}\n// A local sky-access approximation from the four already-sampled\n// neighbours. Flat slopes and convex ridges have no occlusion.\nfunction terrainCavity(h,l,r,b,f,step){\n const bowl=(l+r+b+f-4*h)/(4*step);\n return .19*smooth(.035,.34,bowl);\n}\nfunction buildTerrain(ix,iz,segments,tile){let S=segments,N=S+1,step=tile/S,x0=ix*tile,z0=iz*tile,samples=new Array(N*N),ys=new Float32Array(N*N),minY=1e9,maxY=-1e9;\n const village=step<=10&&townAt(x0+tile/2,z0+tile/2,tile/2);\n for(let j=0;j<N;j++)for(let i=0;i<N;i++){let q=j*N+i,x=x0+i*step,z=z0+j*step;\n let p=terrainVertexSample(x,z,step,tile);\n // Broad lowland bends need fewer vertices across the channel than upland streams.\n if(step>20&&p.hasWater&&p.waterKind===0){\n  const spacing=lowlandSites.has(p.k)?32:16;\n  if(step>spacing)return buildTerrain(ix,iz,Math.ceil(tile/spacing),tile);\n }\n if(village&&!p.river)p={...p,h:foundationHeight(village,x0+i*step,z0+j*step,p.h,step)};\n samples[q]=p;ys[q]=Math.max(0,p.h);minY=Math.min(minY,ys[q]);maxY=Math.max(maxY,ys[q])}\nlet vertices=new Float32Array((N*N+4*N)*6),indices=new Uint16Array((S*S*2+S*8)*3),vcount=0,icount=0;function put(x,y,z,c){let a=vcount++*6;vertices[a]=x;vertices[a+1]=y;vertices[a+2]=z;vertices[a+3]=c[0];vertices[a+4]=c[1];vertices[a+5]=c[2];}function face(a,b,c){indices[icount++]=a;indices[icount++]=b;indices[icount++]=c;}\nfor(let j=0;j<N;j++)for(let i=0;i<N;i++){let q=j*N+i,p=samples[q],h=ys[q],x=x0+i*step,z=z0+j*step,l=(i===0||i===S)?terrainEdgeHeight(x-step,z,step<=100):ys[q-1],r=(i===0||i===S)?terrainEdgeHeight(x+step,z,step<=100):ys[q+1],b=(j===0||j===S)?terrainEdgeHeight(x,z-step,step<=100):ys[q-N],f=(j===0||j===S)?terrainEdgeHeight(x,z+step,step<=100):ys[q+N],gx=(r-l)/(2*step),gz=(f-b)/(2*step),slope=Math.hypot(gx,gz),light=.54+.46*sat((-.61*gx+.78-.23*gz)/Math.hypot(1,gx,gz)),patch=noise(x/1100+3,z/1100-7),fine=noise(x/110,z/110),c=p.col.slice();\nif(p.h<=0){let shall=smooth(-180,0,p.h),deep=[.055,.20,.29],shoal=[.19,.49,.46];c=deep.map((v,k)=>lerp(v,shoal[k],shall));light=1;}else{let cliff=smooth(.32,1.35,slope)*(.75+.25*p.rock)*(1-.7*p.salt),snowline=lerp(4350,1420,p.snow)+650*(patch-.5)+550*p.dry,snow=smooth(snowline-250,snowline+500,h)*(1-.72*smooth(.60,1.9,slope));snow=Math.max(snow,p.ice*.88);let shore=(1-smooth(0,32,h))*(.35+.65*p.wet)*(1-.7*p.salt),band=.94+.11*(patch-.5)+.07*(fine-.5)+p.rock*.065*Math.sin(h*.037+patch*2);let geoStyle=p.lumen?lumenGeology:geologyStyle(p.k),stone=p.lumen?[.345,.38,.405]:geologyColor(p.k,[lerp(.416,.63,p.dry),lerp(.443,.386,p.dry),lerp(.49,.26,p.dry)],.61);\nconst stratum=1+cliff*geoStyle.layer*Math.sin(h*geoStyle.frequency+noise(x/60,z/60)*2.5);for(let k=0;k<3;k++){c[k]=lerp(c[k],stone[k],cliff);c[k]=lerp(c[k],(p.lumen?[.51,.485,.385]:[.71,.63,.46])[k],shore);c[k]=lerp(c[k],[.85,.89,.92][k],snow);c[k]*=band*light*stratum;}}if(p.h>0&&p.waterDepth>0){let muddy=[.23,.22,.16];for(let k=0;k<3;k++)c[k]=lerp(c[k],muddy[k],smooth(0,.7,p.waterDepth)*.82);}if(p.h>0&&light<.87){\n const shade=(.87-light)*.27;c[2]+=shade;c[1]+=shade*.39;\n }\n // Identical border samples at equal LOD, with coarse-mesh curvature\n // attenuated to keep the existing LOD blend subtle. Water is unchanged.\n if(p.h>0&&(!p.hasWater||p.lumen&&p.waterDepth<=0)){\n  const ao=terrainCavity(h,l,r,b,f,step)*(.35+.65*(1-smooth(40,180,step)));\n  for(let k=0;k<3;k++)c[k]*=1-ao;\n }\n // Only the sea-level terrain carries a swell tag. Retain the negative\n // water flag and fractional red tint without another vertex attribute.\n if(p.h<=0)c[0]=-(2+Math.round(100*smooth(2,32,-p.h))+c[0]);\n put(i*step,h,j*step,c);}\nfor(let j=0;j<S;j++)for(let i=0;i<S;i++){let a=j*N+i,b=a+1,c=a+N,d=c+1;face(a,b,c);face(b,d,c)}\n// Downward skirts hide LOD cracks, and share the surface's original vertices.\nfor(let e=0;e<4;e++){let base=vcount,edge=[];for(let i=0;i<N;i++){let q=e===0?i:e===1?S*N+i:e===2?i*N:i*N+S,a=q*6;edge.push(q);put(vertices[a],vertices[a+1]-Math.max(tile>=960?120:2.5,step*2.5),vertices[a+2],[vertices[a+3]<-1?vertices[a+3]:vertices[a+3]*.8,vertices[a+4]*.8,vertices[a+5]*.8]);}for(let i=0;i<S;i++){face(edge[i],edge[i+1],base+i);face(edge[i+1],base+i+1,base+i)}}// Water is a second mesh over the recessed bed, clipped at the interpolated shoreline.\nlet water=[];function wp(q){let p=samples[q],x=(q%N)*step,z=Math.floor(q/N)*step;return {x,z,h:ys[q],d:p.h>0&&p.hasWater?p.waterDepth:-Math.max(1,step*.35),grade:p.waterGrade,flowX:p.flowX||0,flowZ:p.flowZ||0,kind:p.waterKind};}function cutWater(A,B){let t=A.d/(A.d-B.d);return {x:lerp(A.x,B.x,t),z:lerp(A.z,B.z,t),h:lerp(A.h,B.h,t),d:0,grade:lerp(A.grade,B.grade,t),flowX:lerp(A.flowX,B.flowX,t),flowZ:lerp(A.flowZ,B.flowZ,t),kind:A.d>0?A.kind:B.kind};}function emitWater(p){let deep=smooth(0,p.kind===3?14:2.2,p.d),foam=smooth(.10,.5,p.grade)*smooth(.05,.6,p.d),shallow=p.kind===3?[.22,.43,.39]:p.kind===1?[.25,.43,.33]:p.kind===2?[.25,.32,.21]:[.25,.40,.36],dark=p.kind===3?[.055,.205,.245]:p.kind===2?[.09,.17,.12]:[.055,.21,.24];let c=shallow.map((v,k)=>lerp(lerp(v,dark[k],deep),[.66,.79,.81][k],foam*.85));water.push(p.x,p.h+Math.max(0,p.d)+.025,p.z,-Math.max(.001,c[0]),shoreMaterial(p.d,step,c[1]),flowMaterial(p.flowX,p.flowZ,c[2]));}function wetTri(a,b,c){let A=wp(a),B=wp(b),C=wp(c);if(Math.max(A.d,B.d,C.d)<=.015)return;let poly=[],src=[A,B,C];for(let j=0;j<3;j++){let p=src[j],q=src[(j+1)%3];if(p.d>0)poly.push(p);if((p.d>0)!==(q.d>0))poly.push(cutWater(p,q));}for(let j=1;j+1<poly.length;j++){emitWater(poly[0]);emitWater(poly[j]);emitWater(poly[j+1]);}}for(let j=0;j<S;j++)for(let i=0;i<S;i++){let a=j*N+i,b=a+1,c=a+N,d=c+1;if(samples[a].river||samples[b].river||samples[c].river||samples[d].river){wetTri(a,b,c);wetTri(b,d,c);}}return {vertices,indices,water:new Float32Array(water),x0,z0,minY,maxY};}\nonmessage=e=>{let t=e.data;try{let m=buildTerrain(t.x,t.z,t.segments,t.size);postMessage({key:t.k,epoch:t.epoch,...m},[m.vertices.buffer,m.indices.buffer,m.water.buffer])}catch(err){postMessage({key:t.k,epoch:t.epoch,error:String(err)})}};";

const chunks=new Map(),SIZE=960,pending=new Map(),finished=[];let tick=0,renderScale=1,fps=60,epoch=0,worker=null,workerURL=null,meshBytes=0;
const terrainIndices=new Map();
function gridBuffer(data,segments){
 let shared=terrainIndices.get(segments);
 if(!shared){
  const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.indices,gl.STATIC_DRAW);
  shared={ib,refs:0,bytes:data.indices.byteLength};
  terrainIndices.set(segments,shared);meshBytes+=shared.bytes;
 }
 shared.refs++;return shared.ib;
}
function freeMesh(m){gl.deleteBuffer(m.b);if(m.water)gl.deleteBuffer(m.water.b);if(m.ib){const shared=terrainIndices.get(m.segments);
 if(shared&&!--shared.refs){gl.deleteBuffer(shared.ib);terrainIndices.delete(m.segments);meshBytes-=shared.bytes}
 meshBytes-=m.bytes||0;}}
function clearTerrain(){if(!begun)prepareValley();epoch++;pending.clear();finished.length=0;for(let m of chunks.values())freeMesh(m);chunks.clear();}
function uploadTerrain(data){let segments=Math.round((Math.sqrt(data.indices.length/6+4)-2));let N=segments+1,heights=new Float32Array(N*N);for(let i=0;i<heights.length;i++)heights[i]=data.vertices[i*6+1];let b=gl.createBuffer(),ib=gridBuffer(data,segments);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data.vertices,gl.STATIC_DRAW);let water=null;if(data.water&&data.water.length){water=mesh(data.water);Object.assign(water,{x0:data.x0,z0:data.z0,local:true});}let bytes=data.vertices.byteLength+heights.byteLength+(data.water?data.water.byteLength:0);meshBytes+=bytes;return {b,ib,water,n:data.indices.length,x0:data.x0,z0:data.z0,minY:data.minY,maxY:data.maxY,bytes,used:tick,segments,heights,size:data.vertices[segments*6],reflectionSamples:waterPlaneSamples(data,segments)};}
function makeWorker(){try{workerURL=URL.createObjectURL(new Blob([WORKER_CODE],{type:'text/javascript'}));worker=new Worker(workerURL);worker.onmessage=e=>{let d=e.data;if(d.epoch!==epoch)return;if(d.error){worker.terminate();worker=null;pending.clear();return}finished.push(d)};worker.onerror=()=>{worker.terminate();worker=null;pending.clear()};}catch(e){worker=null;}}
makeWorker();
function terrainUploadBudget(ms){
 return ms>45?{count:1,time:1}:ms>24?{count:2,time:1.5}:{count:4,time:2.5};
}
function flushTerrain(ms=16){const budget=terrainUploadBudget(ms);let start=performance.now(),n=0;while(finished.length&&n<budget.count&&(n===0||performance.now()-start<budget.time)){let d=finished.shift();if(d.epoch!==epoch)continue;pending.delete(d.key);if(chunks.has(d.key))continue;chunks.set(d.key,uploadTerrain(d));n++;}}
// Sparse deterministic settlement sites. Shared by main renderer and scenery worker.


// Persistent progression. No purchases or network connection required.
const SHIP_LEVEL_MAX=5,PROGRESS_KEY='flight.expedition.progress.v1';
let progress={engine:0,steer:0,unlimited:false,claimed:{},legendary:{},cosmetics:{},skin:"stock",badges:{},announced:{},trailMetres:0},saveAvailable=true;
try{let p=JSON.parse(localStorage.getItem(PROGRESS_KEY)||'null');if(p&&typeof p==='object'){progress.trailMetres=Number.isFinite(p.trailMetres)?Math.max(0,p.trailMetres):0;
 for(const id of ['survey','recovery','nightRide']){
  if(typeof p.badges?.[id]==='string')progress.badges[id]=p.badges[id];
  if(p.announced?.[id])progress.announced[id]=1;
 }progress.bicycle=p.bicycle===true;progress.floodlights=p.floodlights===true;progress.shipDark=p.shipDark===true;progress.bikeDark=p.bikeDark===true;progress.engine=clamp(Math.floor(Number(p.engine)||0),0,SHIP_LEVEL_MAX);progress.steer=clamp(Math.floor(Number(p.steer)||0),0,SHIP_LEVEL_MAX);progress.unlimited=p.unlimited===true&&progress.engine===SHIP_LEVEL_MAX&&progress.steer===SHIP_LEVEL_MAX;if(p.claimed&&typeof p.claimed==='object'&&!Array.isArray(p.claimed))progress.claimed=p.claimed;if(p.legendary&&typeof p.legendary==='object'&&!Array.isArray(p.legendary))progress.legendary=p.legendary;if(p.cosmetics&&typeof p.cosmetics==='object'&&!Array.isArray(p.cosmetics))progress.cosmetics=p.cosmetics;if(typeof p.skin==='string')progress.skin=p.skin;}}catch(e){saveAvailable=false;}

// Extend refinement on capable systems, including accounts with older
// saved quality presets. Adaptive resolution scales the *extra* reach down
// smoothly as performance falls; the original LOD thresholds remain the floor.
function terrainDetailReach(quality,grounded,scale=1){
 const base=grounded?1:([1,1.10,1.20][quality]??1);
 return base*lodAreaMultiplier(quality,scale);
}
function lodAreaMultiplier(quality,scale=1){
 const bonus=[0,.12,.20][quality]??0;
 const headroom=Math.max(0,Math.min(1,(scale-.8)/.2));
 return 1+bonus*headroom;
}
function currentLodScale(){
 return cfg.adaptive?(onGround()?groundRenderScale:renderScale):1;
}
function groundSceneryReach(){
 return cfg.groundRange*lodAreaMultiplier(cfg.quality,currentLodScale());
}
function terrainLodMix(previous,split,seconds){
 const target=split?1:0;
 const step=Math.max(0,Math.min(.075,seconds))/.45;
 if(Math.abs(target-previous)<=step+1e-9)return target;
 return target>previous?previous+step:previous-step;
}

// Visual transitions are opportunistic. During frame stalls, render the
// ready leaf directly rather than multiplying geometry and fragment work.
function lodTransitionBudget(quality,seconds){
 if(quality===0||seconds>.075)return 0;
 if(seconds>.033)return quality===2?2:1;
 return quality===2?5:3;
}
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
  const d=p.map((v,i)=>v-camera[i]),height=-d[1];
  if(height<.25||height>420)continue;
  const range=Math.hypot(...d);if(range>1800)continue;
  const depth=dot(d,forward);
  if(depth<.7||Math.abs(dot(d,right))*focal>depth*aspect*1.6||Math.abs(dot(d,up))*focal>depth*1.6)continue;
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
const reflectionVS=`attribute vec3 p,color;uniform vec3 viewEye,viewForward,viewRight,viewUp,origin;
uniform float aspect,focal;varying vec3 tint;varying float altitude,depth,water,fir;varying vec2 firUV;
void main(){
 vec3 d=p+origin-viewEye;altitude=p.y;depth=dot(d,viewForward);water=color.r<0.||color.b<0.?1.:0.;
 tint=abs(color);fir=2.*step(28.,color.r)*step(color.r,28.999);firUV=floor(color.gb-2.)*.0009765625;
 if(tint.r>=8.&&tint.r<28.)tint.r=mod(tint.r,2.);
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
function ensurePlanarTarget(w,h){
 const width=Math.min(256,Math.max(96,Math.round(w*.28))),height=Math.min(256,Math.max(48,Math.round(width*h/w)));
 if(planarTarget&&planarTarget.width===width&&planarTarget.height===height)return true;
 if(!planarProgram){
  planarProgram=gl.createProgram();gl.attachShader(planarProgram,shader(gl.VERTEX_SHADER,reflectionVS));gl.attachShader(planarProgram,shader(gl.FRAGMENT_SHADER,reflectionFS));gl.linkProgram(planarProgram);
  if(!gl.getProgramParameter(planarProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(planarProgram));
  planarP=gl.getAttribLocation(planarProgram,'p');planarC=gl.getAttribLocation(planarProgram,'color');
  for(const key of ['viewEye','viewForward','viewRight','viewUp','origin','aspect','focal','fog','plane','dayLight','importedModelAtlas'])planarU[key]=gl.getUniformLocation(planarProgram,key);
 }
 if(planarTarget){gl.deleteTexture(planarTarget.texture);gl.deleteRenderbuffer(planarTarget.depth);gl.deleteFramebuffer(planarTarget.frame);}
 const texture=gl.createTexture(),frame=gl.createFramebuffer(),depth=gl.createRenderbuffer();
 gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);
 for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
 gl.bindFramebuffer(gl.FRAMEBUFFER,frame);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
 gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,width,height);
 gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
 const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindRenderbuffer(gl.RENDERBUFFER,null);
 if(!ok){gl.deleteTexture(texture);gl.deleteRenderbuffer(depth);gl.deleteFramebuffer(frame);planarTarget=null;return false;}
 planarTarget={texture,frame,depth,width,height};planarView=null;return true;
}
function recordReflectionTerrain(m,camera){
 if(cfg.effects<2||cfg.quality<2||swim||planarError||reflectionTerrain.length>=160)return;
 if(reflectionMeshDistance(m,camera)<4500)reflectionTerrain.push(m);
}
function staticReflectionMeshes(camera){
 const list=[];
 const add=(m,size)=>{if(m&&m.n&&reflectionMeshDistance(m,camera,size)<1700)list.push(m);};
 for(const m of groundScenery.values())if(m.used>=tick-1)add(m,120);
 for(const m of detailCache.values())if(m.used>=tick-1)add(m,DETAIL);
 for(const e of townMeshes.values())add(e.mesh,120);
 for(const e of stationMeshes.values())add(e.base,120);
 for(const e of landmarkMeshes.values())add(e.mesh,80);
 return list.sort((a,b)=>reflectionMeshDistance(a,camera)-reflectionMeshDistance(b,camera));
}
function renderPlanarScene(camera,forward,right,up,fog,w,h,time,plane,terrain){
 const view=mirroredWaterView(camera,forward,right,up,plane),aspect=w/h,focal=viewFocal;
 const target=planarTarget;
 gl.bindFramebuffer(gl.FRAMEBUFFER,target.frame);gl.viewport(0,0,target.width,target.height);
 gl.clearColor(...fog,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 drawSky(view.eye,view.forward,view.right,view.up,fog,aspect,time);
 gl.useProgram(planarProgram);gl.uniform1i(planarU.importedModelAtlas,2);gl.disableVertexAttribArray(pa);gl.disableVertexAttribArray(ca);gl.enableVertexAttribArray(planarP);gl.enableVertexAttribArray(planarC);
 for(const [key,value] of [['viewEye',view.eye],['viewForward',view.forward],['viewRight',view.right],['viewUp',view.up],['fog',fog]])gl.uniform3fv(planarU[key],value);
 gl.uniform1f(planarU.aspect,aspect);gl.uniform1f(planarU.focal,focal);gl.uniform1f(planarU.plane,plane);gl.uniform1f(planarU.dayLight,worldLight);
 let tris=0,draws=0;
 const render=m=>{
  if(!m.n||!gl.isBuffer(m.b)||draws>=44||tris+m.n/3>100000)return;
  gl.uniform3f(planarU.origin,m.x0||0,0,m.z0||0);
  gl.bindBuffer(gl.ARRAY_BUFFER,m.b);gl.vertexAttribPointer(planarP,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(planarC,3,gl.FLOAT,false,24,12);
  if(m.ib){if(!gl.isBuffer(m.ib))return;gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_SHORT,0);}
  else gl.drawArrays(gl.TRIANGLES,0,m.n);
  tris+=m.n/3;draws++;
 };
 for(const m of terrain.filter(m=>m.maxY>plane+.04).sort((a,b)=>reflectionMeshDistance(a,camera)-reflectionMeshDistance(b,camera)).slice(0,30))render(m);
 for(const m of staticReflectionMeshes(camera).slice(0,14))render(m);
 gl.disableVertexAttribArray(planarP);gl.disableVertexAttribArray(planarC);gl.useProgram(program);gl.enableVertexAttribArray(pa);gl.enableVertexAttribArray(ca);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
 planarView={...view,plane,aspect,focal,camera:camera.slice(),time,draws};
}
function updatePlanarReflection(camera,forward,right,up,fog,w,h,time,seconds){
 const terrain=reflectionTerrain;reflectionTerrain=[];
 gl.useProgram(program);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,planarFallback);
 gl.uniform4f(u.planarInfo,0,0,1,1);
 if(planarError||swim||cfg.effects<2||cfg.quality<2||!terrain.length||(!photo&&(seconds>(cfg.adaptive?.055:.090)||fps<(cfg.adaptive?24:14)))){planarView=null;return;}
 const target=choosePlanarWater(terrain,camera,forward,right,up,w/h,viewFocal,planarView?.plane);
 if(!target){planarView=null;return;}
 try{
  if(!ensurePlanarTarget(w,h)){planarError=true;return;}
  const changed=!planarView||Math.abs(target[1]-planarView.plane)>.35;
  const moved=planarView?Math.hypot(...camera.map((v,i)=>v-planarView.camera[i])):Infinity;
  const age=planarView?time-planarView.time:Infinity;
  if(changed||age>.18||age>.075&&(moved>2.5||dot(forward,planarView.forward.map((v,i)=>i===1?-v:v))<.996))
   renderPlanarScene(camera,forward,right,up,fog,w,h,time,target[1],terrain);
  const v=planarView;if(!v)return;
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,planarTarget.texture);
  gl.uniform4f(u.planarInfo,v.plane,.86,v.aspect,v.focal);
  gl.uniform3fv(u.planarOffset,camera.map((x,i)=>x-v.eye[i]));
  gl.uniform3fv(u.planarForward,v.forward);gl.uniform3fv(u.planarRight,v.right);gl.uniform3fv(u.planarUp,v.up);
 }catch(e){
  // A driver/FBO failure must never leave the main framebuffer or shader bound.
  planarError=true;planarView=null;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
  gl.useProgram(program);if(planarP>=0)gl.disableVertexAttribArray(planarP);if(planarC>=0)gl.disableVertexAttribArray(planarC);
  gl.enableVertexAttribArray(pa);gl.enableVertexAttribArray(ca);gl.bindTexture(gl.TEXTURE_2D,planarFallback);gl.uniform4f(u.planarInfo,0,0,1,1);
 }
}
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
let bloomPasses=null,bloomTargets=null,bloomFailed=false,bloomWarm=0;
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
function prepareBloom(w,h){
 if(!bloomPasses){
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  bloomPasses={buffer,bright:createBloomProgram(bloomBrightFS,['pixel']),blur:createBloomProgram(bloomBlurFS,['axis']),composite:createBloomProgram(bloomCompositeFS,['strength'])};
 }
 if(bloomTargets&&bloomTargets.w===w&&bloomTargets.h===h)return;
 if(bloomTargets){gl.deleteTexture(bloomTargets.scene);for(const m of [bloomTargets.a,bloomTargets.b]){gl.deleteTexture(m.texture);gl.deleteFramebuffer(m.frame);}}
 const [bw,bh]=bloomDimensions(w,h),scene=bloomTexture(w,h);
 const a=bloomLevel(bw,bh),b=bloomLevel(bw,bh);
 bloomTargets={w,h,bw,bh,scene,a,b};gl.bindFramebuffer(gl.FRAMEBUFFER,null);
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
 if(goal<=0||bloomFailed){bloomWarm=0;return;}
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
 }catch(e){bloomFailed=true;}
 finally{
  // The world renderer must be usable next frame even after an FBO failure.
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
  gl.colorMask(true,true,true,true);gl.disable(gl.BLEND);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);
  gl.useProgram(program);gl.enableVertexAttribArray(pa);gl.enableVertexAttribArray(ca);
  gl.bindTexture(gl.TEXTURE_2D,planarView&&planarTarget?planarTarget.texture:planarFallback);
 }
}
function shipMaxed(){return progress.engine===SHIP_LEVEL_MAX&&progress.steer===SHIP_LEVEL_MAX;}
function speedCap(){return progress.unlimited?Infinity:(5000+1800*progress.engine+800*progress.steer)/3.6;}
function refreshResetPanel(){refreshSkins();$('resetSummary').textContent='Acceleration '+progress.engine+'/5 · Turning '+progress.steer+'/5 · Legendary drive '+(progress.unlimited?'unlocked':'locked');} $('playerReset').onclick=()=>{$('resetConfirm').hidden=false;};$('cancelReset').onclick=()=>{$('resetConfirm').hidden=true;};$('confirmReset').onclick=()=>{resetPlayerProgress();refreshResetPanel();$('resetConfirm').hidden=true;$('resetResult').textContent=saveAvailable?'Progress reset and saved.':'Progress reset for this session; browser storage unavailable.';};function resetPlayerProgress(){if(tumble||riding){
 const shore=tumble?.shore||(riding&&ride.air?[ride.shoreX,ride.shoreZ]:null);
 if(shore&&waterAt(pos[0],pos[2])){pos[0]=shore[0];pos[2]=shore[1];}
 pos[1]=footGround(pos[0],pos[2])+1.72;tumble=null;jumpQueued=false;
}riding=false;bikeSpeed=0;resetExp();progress={engine:0,steer:0,unlimited:false,claimed:{},legendary:{},cosmetics:{},skin:"stock",badges:{},announced:{},trailMetres:0};speed=Math.min(speed,speedCap());target=Math.min(target,speedCap());yawRate=0;pitchRate=0;nearTown=null;townSearchKey='';saveProgress();updateTownHUD();savedSkin='stock';reset(true);changeGuide(true);updateQuickGuide();msg('ALL UPGRADES AND SALVAGE RESET');}
function saveProgress(){try{localStorage.setItem(PROGRESS_KEY,JSON.stringify(progress));saveAvailable=true;}catch(e){saveAvailable=false;}}
const townMeshes=new Map();let townList=[],townQueue=[],townSearchKey='',lastTownScan=-Infinity,lastTownBuild=-Infinity,nearTown=null;

const SKINS={stock:{name:'Apex alloy',color:null},summit:{name:'Aurora prism',color:[.70,.86,.98]},oasis:{name:'Solar flare',color:[.97,.78,.36]},cliff:{name:'Void carbon',color:[.17,.18,.22]},water:{name:'Verdant pulse',color:[.18,.78,.54]},mesa:{name:'Royal iridium',color:[.68,.55,.94]}};
function refreshSkins(){let sel=$('skinSelect');sel.replaceChildren();for(let [k,v] of Object.entries(SKINS)){if(k!=='stock'&&(!progress.unlimited||!progress.cosmetics[k]))continue;let o=document.createElement('option');o.value=k;o.textContent=v.name;sel.appendChild(o);}if(!Object.prototype.hasOwnProperty.call(SKINS,progress.skin)||progress.skin!=='stock'&&(!progress.unlimited||!progress.cosmetics[progress.skin]))progress.skin='stock';sel.value=progress.skin;$('relicSummary').textContent=!progress.unlimited?'Unlock Unlimited Drive to discover rare finishes':Object.keys(SKINS).filter(k=>k!=='stock'&&progress.cosmetics[k]).length+'/5 rare finishes discovered';}
$('skinSelect').onchange=()=>{let k=$('skinSelect').value;if(k==='stock'||(progress.unlimited&&progress.cosmetics[k])){progress.skin=k;saveProgress();}};
const RELIC_CELL=12000,relicSites=new Map();let relicKey='',relicList=[],relicQueue=[],relicMesh=null,relicMeshKey='',relicLast=0;
function relicSite(i,j){let id=i+','+j;if(relicSites.has(id))return relicSites.get(id);let result=null;if(hash(i+94271,j-83714)<.24){let x=(i+.25+.5*hash(i+8272,j+723))*RELIC_CELL,z=(j+.25+.5*hash(i-293,j+779))*RELIC_CELL,k=region(x,z),best=null;
function consider(px,pz,type,score){if(best&&score<=best.score||townAt(px,pz,12))return;let h=height(px,pz);if(h<5||!dryFootprint(px,pz,3))return;let spread=0;for(let [dx,dz] of [[3,0],[-3,0],[0,3],[0,-3]])spread=Math.max(spread,Math.abs(height(px+dx,pz+dz)-h));if(spread>3.5)return;best={id,x:px,z:pz,type,score};}
// Seek actual local maxima and scenic relief; shore finds require real water nearby.
for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){let px=x+a*680,pz=z+b*680,h=rawHeight(px,pz),high=-Infinity,low=Infinity;for(let [dx,dz] of [[240,0],[-240,0],[0,240],[0,-240]]){let v=rawHeight(px+dx,pz+dz);high=Math.max(high,v);low=Math.min(low,v);}if(h>900&&h>high+5)consider(px,pz,'summit',4+(h-high)/150);if(h>60&&h-low>45&&Math.abs(h-high)<150)consider(px,pz,[10,14,41,58,74].includes(region(px,pz))?'mesa':'cliff',2+(h-low)/200);let f=localFeature(px,pz,region(px,pz));if(f){if(waterAt(f.cx,f.cz))for(let n=0;n<8;n++){let ang=n*Math.PI/4;for(let r of [1.02,1.15,1.35]){let xx=f.cx+Math.cos(ang)*f.rad*r,zz=f.cz+Math.sin(ang)*f.rad*r;consider(xx,zz,f.kind===1?'oasis':'water',8);}}}}
result=best;}relicSites.set(id,result);if(relicSites.size>512)relicSites.delete(relicSites.keys().next().value);return result;}
function scanRelics(t){if(!progress.unlimited){relicKey="";relicList=[];relicQueue=[];return;}let i=Math.floor(pos[0]/RELIC_CELL),j=Math.floor(pos[2]/RELIC_CELL),key=i+','+j+','+0;if(key!==relicKey){relicKey=key;relicQueue=[];relicList=relicList.filter(r=>Math.abs(Math.floor(r.x/RELIC_CELL)-i)<=2+0&&Math.abs(Math.floor(r.z/RELIC_CELL)-j)<=2+0);let n=2+0;for(let a=-n;a<=n;a++)for(let b=-n;b<=n;b++){if(hash(i+a+94271,j+b-83714)<.24)relicQueue.push([i+a,j+b]);}relicQueue.sort((a,b)=>Math.hypot(a[0]-i,a[1]-j)-Math.hypot(b[0]-i,b[1]-j));}if(relicQueue.length&&t-relicLast>350){relicLast=t;let r=relicSite(...relicQueue.shift());if(r&&!relicList.some(v=>v.id===r.id))relicList.push(r);}}
function nearestRelic(){if(!progress.unlimited)return null;let best=null,d=Infinity;for(let r of relicList){if(progress.cosmetics[r.type])continue;let n=Math.hypot(pos[0]-r.x,pos[2]-r.z);if(n<d){d=n;best=r;}}return best?{r:best,d}:null;}
function lootRelic(completed=false){let n=nearestRelic();if(!n||n.d>3.5)return false;
 if(!completed)return beginCacheMotion([n.r.x,walkGround(n.r.x,n.r.z)+1.3,n.r.z],'glass');
 progress.cosmetics[n.r.type]=true;progress.skin=n.r.type;expedition.sites['relic:'+n.r.id]={name:SKINS[n.r.type].name,kind:'relic',x:n.r.x,z:n.r.z,looted:true};saveExp();saveProgress();msg('RARE FINISH FOUND · '+SKINS[n.r.type].name.toUpperCase());return true;}
function drawRelics(grounded){let n=nearestRelic();if(!grounded||!n||n.d>450)return;let r=n.r,y=walkGround(r.x,r.z),key=r.id+':'+y.toFixed(2);if(key!==relicMeshKey){if(relicMesh)gl.deleteBuffer(relicMesh.b);let a=[],c=SKINS[r.type].color;for(let j=0;j<8;j++){let t=j*Math.PI/4,u=(j+1)*Math.PI/4,p=[.65*Math.cos(t),y+.6,.65*Math.sin(t)],q=[.65*Math.cos(u),y+.6,.65*Math.sin(u)];tri(a,p,q,[0,y+1.6,0],c);tri(a,q,p,[0,y+.08,0],c.map(v=>v*.65));}relicMesh=mesh(a);relicMesh.x0=r.x;relicMesh.z0=r.z;relicMesh.local=true;relicMeshKey=key;}draw(relicMesh);}

function townDist(t){return Math.hypot(t.x-pos[0],t.z-pos[2]);}
function scanTowns(t){let i=Math.floor(pos[0]/TOWN_CELL),j=Math.floor(pos[2]/TOWN_CELL),maxed=shipMaxed()&&!progress.unlimited,key=i+','+j+','+maxed+','+0;if(key!==townSearchKey){townSearchKey=key;townQueue=[];townList=[];let range=maxed?14:5+0;for(let a=-range;a<=range;a++)for(let b=-range;b<=range;b++){let c=townCandidate(i+a,j+b);if(!c||Math.max(Math.abs(a),Math.abs(b))>5+0&&!c.rare)continue;townQueue.push(c);}townQueue.sort((a,b)=>townDist(a)-townDist(b));for(let c of townQueue){if(TOWN_CACHE.has(c.id)){let site=TOWN_CACHE.get(c.id);if(site)townList.push(site);}}townQueue=townQueue.filter(c=>!TOWN_CACHE.has(c.id));}
if(t-lastTownScan>120&&townQueue.length){lastTownScan=t;let site=townSite(townQueue.shift());if(site)townList.push(site);}
// Track a rare cache discovered earlier, even if it is outside the current search region.
if(maxed)for(let id of Object.keys(progress.legendary)){if(progress.claimed[id]||townList.some(s=>s.id===id))continue;let [a,b]=id.split(',').map(Number);if(!Number.isInteger(a)||!Number.isInteger(b))continue;let c=townCandidate(a,b);if(c&&c.rare){let site=townSite(c);if(site)townList.push(site);}}
nearTown=null;let nearest=Infinity, fallback=null,fallbackDist=Infinity;for(let s of townList){let fd=townDist(s);if(fd<fallbackDist){fallbackDist=fd;fallback=s;}if(progress.claimed[s.id]||maxed&&!s.rare||!maxed&&s.rare&&progress.legendary[s.id]||progress.unlimited)continue;let d=townDist(s);if(d<nearest){nearest=d;nearTown=s;}}if(!nearTown)nearTown=fallback;}
const deckRise=4.85, stairEnd=3.32, stairHalf=1.27;
const townStyles=['Pine','Terracotta','Limestone','Slate','Copper'];
function stairX(p){return p.sx-3.55}
function deckHeight(t,p,dx,dz,feet){
 const floor=houseFloor(t,p);
 if(p.storeys!==2)return floor;
 if(Math.abs(dx-stairX(p))<=stairHalf&&Math.abs(dz)<=stairEnd)return floor+deckRise*clamp(.5+.5*dz/stairEnd,0,1);
 return floor+(feet>floor+deckRise*.5?deckRise:0);
}
function cacheSpot(t){if(t.id==='lumen')return {x:-12,z:0,lift:0,inside:false};
 if(t.cache)return t.cache;
 let p=t.buildings[Math.floor(hash(t.i-7123,t.j+3019)*t.buildings.length)],
 d=hash(t.i+819,t.j+29)<.5?-1:1,r=hash(t.i+90731,t.j-4421);
 if(p.storeys===2&&r<.29)return t.cache={x:p.x-1.9,z:p.z+p.side*(p.sz-2.1),lift:deckRise,upper:true,inside:true};
 // Furniture tops, rear corners, the inside of the front wall, and exterior terraces.
 let [dx,dz,lift]=r<.28?[d<0?-p.sx+1.1:p.sx-1.2,0,d<0?1.15:.72]:
 r<.53?[d*2.65,p.sz-1.88,0]:r<.73?[-p.sx+2,2-p.sz,0]:
 r<.88?[d*(p.sx+1.8),p.sz-1,0]:[d*(p.sx-2),p.sz+1.8,0];
 return t.cache={x:p.x+dx,z:p.z+p.side*dz,inside:r<.73,lift};
}
function cacheBase(t,c){
 const h=houseAt(t.x+c.x,t.z+c.z);
 return (h?houseFloor(t,h.p):walkGround(t.x+c.x,t.z+c.z))+c.lift;
}
function cacheDistance(t){
 const p=cacheSpot(t),d=Math.hypot(pos[0]-t.x-p.x,pos[2]-t.z-p.z);
 if(d>3)return d;
 return Math.abs(pos[1]-1.72-jumpHeight-cacheBase(t,p))>1.85?Infinity:d;
}
const doorHalf=2.55,rampLength=2;
function houseFloor(t,p){return p.floor+.24;}
function houseAt(x,z){let t=townAt(x,z);if(!t)return null;for(let p of t.buildings)if(Math.abs(x-t.x-p.x)<p.sx-.28&&Math.abs(z-t.z-p.z)<p.sz-.28)return {t,p};return null;}
function footGround(x,z){let t=townAt(x,z);
 if(t)for(let p of t.buildings){
  let dx=Math.abs(x-t.x-p.x),dz=(z-t.z-p.z)*p.side;
  if(dx>p.sx||dz>p.sz)continue;
  if(dz>=-p.sz)return deckHeight(t,p,x-t.x-p.x,dz,mode==="walk"&&Math.abs(pos[0]-t.x-p.x)<p.sx&&Math.abs(pos[2]-t.z-p.z)<p.sz?pos[1]-1.72-jumpHeight:-Infinity);
  let out=-dz-p.sz;
  if(out<=rampLength&&dx<=doorHalf)return lerp(houseFloor(t,p),p.floor,out/rampLength);
 }
 return walkGround(x,z);}
// Small, deterministic street furniture on the existing level house terraces.
const townPropsCache=new WeakMap();
function townOutdoorProps(t){
 let props=townPropsCache.get(t);if(props)return props;
 props=[];const cache=cacheSpot(t),overlap=(a,b,pad=0)=>Math.abs(a.x-b.x)<a.sx+b.sx+pad&&Math.abs(a.z-b.z)<a.sz+b.sz+pad;
 const specs=[
  {kind:'bench',sx:1.38,sz:.45,h:1.05},
  {kind:'fence',sx:1.92,sz:.13,h:1.12},
  {kind:'lamp',sx:.28,sz:.28,h:3.45},
  {kind:'planter',sx:.92,sz:.44,h:.68}
 ];
 for(const p of t.buildings){
  const seed=hash(t.i*177+p.index*19+51,t.j*83-p.index*71);
  const sign=seed<.5?-1:1;
  const add=(type,k)=>{
   const spec=specs[type],q={...spec,x:p.x+k*p.sx*.68,z:p.z-p.side*(p.sz+1.95),side:p.side,lot:p.index};
   // Keep the public road, ramps, caches, mast and workshop approaches clear.
   if(Math.abs(q.z)<7+q.sz||Math.abs(q.x-p.x)<doorHalf+q.sx+.7||
      overlap(q,{x:21,z:0,sx:3,sz:3},1)||overlap(q,{x:0,z:0,sx:12,sz:8},1)||
      overlap(q,{x:cache.x,z:cache.z,sx:.65,sz:.48},2.4)||
      props.some(a=>overlap(q,a,.6)))return;
   for(const other of t.buildings)if(other!==p){
    if(overlap(q,other,.8)||overlap(q,{x:other.x,z:other.z-other.side*(other.sz+3),sx:doorHalf,sz:4},.7))return;
   }
   props.push(q);
  };
  add((p.index+Math.floor(hash(t.i+7,t.j-13)*4))%4,sign);
  if(p.index%3===0)add(2,-sign);
 }
 townPropsCache.set(t,props);return props;
}
function townPropObstacle(t,X,Z,y,pad,bottom){
 for(const q of townOutdoorProps(t)){
  if(Math.abs(X-q.x)>q.sx+pad||Math.abs(Z-q.z)>q.sz+pad)continue;
  const base=y===null?walkGround(t.x+q.x,t.z+q.z):ground(t.x+q.x,t.z+q.z);
  if(bottom<base+q.h&&(y===null||y<base+q.h+pad))return true;
 }return false;
}
function townObstacle(x,z,y=null,pad=.45,bottom=-Infinity){let t=townAt(x,z);if(!t)return false;let X=x-t.x,Z=z-t.z;for(let p of t.buildings){if(Math.abs(X-p.x)<=p.sx+pad&&Math.abs(Z-p.z)<=p.sz+pad+.15){if(bottom>p.floor+p.h+4.6)continue;if(y!==null){if(y<p.floor+p.h+6+pad)return true;}else{let dx=X-p.x,dz=Z-p.z,front=-dz*p.side-p.sz;
 if(p.storeys===2){
   const u=Math.abs(dx-stairX(p)),v=dz*p.side;
   // The stair has closed sides, a solid back below the landing, and
   // an upstairs guard at its low end. Each entrance stays open.
   if(Math.abs(v)<stairEnd+.05&&Math.abs(u-stairHalf)<pad+.055)return true;
   if(u<stairHalf+pad){
    if(riding&&Math.abs(v)<stairEnd+pad)return true;
    if(bottom<p.floor+2.7&&Math.abs(v-stairEnd)<pad+.04)return true;
    if(bottom>p.floor+2.7&&Math.abs(v+stairEnd)<pad+.04)return true;
   }
   if(bottom>=p.floor+4&&Math.abs(dx+p.sx-1.22)<.74+pad&&Math.abs(dz)<1.9+pad)return true;
  }
 // Distance from the circular player footprint to the nearest jamb or wall.
 if(Math.abs(dx)>=p.sx-.38-pad||dz*p.side>=p.sz-.38-pad)return true;
 let gap=Math.max(0,doorHalf-Math.abs(dx)),depth=Math.max(0,front-.15,-front-.53);
 if(gap*gap+depth*depth<=pad*pad||(depth<pad&&bottom+1.72>=p.floor+3.7))return true;if(bottom<p.floor+3.85&&Math.abs(dx+p.sx-1.1)<.55+pad&&Math.abs(dz)<1.8+pad)return true;if(bottom<p.floor+1.2&&Math.abs(dx-p.sx+1.2)<.65+pad&&Math.abs(dz)<1.25+pad)return true;}}}// mast and depot crate
if(townPropObstacle(t,X,Z,y,pad,bottom))return true;
if(workshop(t)&&Math.abs(X)<5+pad&&Math.abs(Z)<4+pad){
 let hit=false;
 shedParts((x,b,z,w,h,d)=>{if(Math.abs(X-x)<w+pad&&Math.abs(Z-z)<d+pad&&(y===null?b<2&&bottom<t.y+b+h:y<t.y+b+h+pad))hit=true;});
 if(hit)return true;
}
if(bottom<t.y+25&&Math.abs(X-21)<2+pad&&Math.abs(Z)<2+pad&&(y===null||y<t.y+29+pad))return true;if(y===null&&!progress.claimed[t.id]){let c=cacheSpot(t);if(Math.abs(X-c.x)<.65+pad&&Math.abs(Z-c.z)<.48+pad&&(bottom===-Infinity||bottom<cacheBase(t,c)+.9&&bottom>cacheBase(t,c)-2))return true;}return false;}
function lightKey(){return keyLabel(bindings.lights.find(Boolean))}
function toggleLights(){
 if(swim||tumble)return;
 if(!riding&&!progress.floodlights){msg('SALVAGE FLOODLIGHTS AT A SHIPWRECK OR BIKE SHED');return;}
 let k=riding?'bikeDark':'shipDark';
 progress[k]=!progress[k];saveProgress();
 msg((riding?'HEADLIGHT':'SHIP FLOODLIGHTS')+(progress[k]?' OFF':' ON'));
}
function shedLampDistance(t){
 return t&&!progress.floodlights&&workshop(t)?Math.hypot(pos[0]-t.x+2.8,pos[2]-t.z-2):Infinity;
}
function installLights(){
 progress.floodlights=true;progress.shipDark=false;saveProgress();
 return 'SHIP FLOODLIGHTS FITTED · '+lightKey()+' TO SWITCH';
}
function lootTown(completed=false){
 if(tumble||cacheMotion)return;
 if(!completed&&campaignAction())return;
 if(riding)return;if(mode!=='walk'||swim)return;const town=townAt(pos[0],pos[2]);
 if(shedLampDistance(town)<=2.7){
  if(!completed)return beginCacheMotion([town.x-2.8,town.y+1,town.z+2],'glass');
  msg(installLights());return;
 }
 if(landmarkLoot(completed)||lootRelic(completed))return;
 let s=townAt(pos[0],pos[2]);if(!s||cacheDistance(s)>2.6){msg('SEARCH BUILDINGS AND THEIR SURROUNDINGS FOR A CACHE');return;}let spot=cacheSpot(s),inside=houseAt(pos[0],pos[2]),targetHouse=houseAt(s.x+spot.x,s.z+spot.z);if(!spot.inside&&inside){msg("SEARCH OUTSIDE");return;}if(spot.inside&&(!inside||!targetHouse||inside.p.index!==targetHouse.p.index)){msg('CACHE IS INSIDE · FIND THE DOORWAY');return;}if(progress.claimed[s.id]){msg('CACHE ALREADY SALVAGED');return;}if(s.rare&&!shipMaxed()){progress.legendary[s.id]=true;saveProgress();msg('LEGENDARY DRIVE · REQUIRES BOTH SYSTEMS AT LEVEL 5');return;}if(!completed)return beginCacheMotion([s.x+spot.x,cacheBase(s,spot)+.76,s.z+spot.z],s.kind==='engine'?'motor':'dial');
 if(s.rare){if(progress.unlimited){msg('UNLIMITED DRIVE ALREADY INSTALLED');return;}progress.unlimited=true;msg('LEGENDARY DRIVE INSTALLED · NO SPEED LIMIT');}else{let k=s.kind,other=k==='engine'?'steer':'engine';if(progress[k]>=SHIP_LEVEL_MAX)k=other;if(progress[k]>=SHIP_LEVEL_MAX){msg('SHIP MAXED · FIND A LEGENDARY DRIVE');return;}progress[k]++;msg((k==='engine'?'ACCELERATION':'TURNING')+' UPGRADE INSTALLED · LEVEL '+progress[k]+'/'+SHIP_LEVEL_MAX);}progress.claimed[s.id]=true;
 if(s.id==='lumen'){
  guideDepart=guideOn;toast('Lumen Valley   ·   '+groundMessage.toLowerCase());messageUntil=0;
 }
 expedition.sites['town:'+s.id]={x:s.x,z:s.z,name:s.id==='lumen'?'Lumen Outpost':'Settlement',kind:'town',looted:true};
 saveExp();saveProgress();townSearchKey='';
}
// Visual-only architectural profiles. Identity is seeded by town and lot, so
// roof outline, paint and window rhythm agree between flight and walking.
function townArchitecture(s,p){
 const seed=n=>hash(s.i*173+p.index*97+n*17+11,s.j*137+p.index*53-n*29);
 const type=(p.index+p.district*2+Math.floor(seed(1)*3))%5;
 const colors=[
  {wall:[.67,.60,.45],roof:[.26,.18,.11],trim:[.74,.62,.41],timber:[.26,.17,.10]},
  {wall:[.69,.73,.68],roof:[.21,.37,.39],trim:[.84,.82,.70],timber:[.32,.39,.36]},
  {wall:[.70,.47,.35],roof:[.44,.19,.12],trim:[.83,.67,.44],timber:[.31,.18,.12]},
  {wall:[.51,.55,.58],roof:[.20,.25,.31],trim:[.68,.71,.72],timber:[.27,.30,.32]},
  {wall:[.76,.72,.57],roof:[.33,.39,.25],trim:[.80,.74,.58],timber:[.35,.25,.15]}
 ][type];
 return {...colors,type,rise:2.75+seed(2)*1.04,skew:(seed(3)-.5)*.60,transverse:type===1||type===3,hip:.28+seed(4)*.39,wide:type===1||type===4};
}
function townGeometry(s,grounded){let arr=[],X=s.x,Z=s.z,at=(x,z)=>grounded?walkGround(X+x,Z+z):ground(X+x,Z+z),shade=artShade;function quad(a,b,c,d,col){tri(arr,a,b,c,col);tri(arr,a,c,d,col)}function block(x,y,z,sx,h,sz,col){let a=[x-sx,y,z-sz],b=[x+sx,y,z-sz],c=[x+sx,y,z+sz],d=[x-sx,y,z+sz],e=[x-sx,y+h,z-sz],f=[x+sx,y+h,z-sz],g=[x+sx,y+h,z+sz],j=[x-sx,y+h,z+sz];quad(a,b,f,e,shade(col,.82));quad(b,c,g,f,shade(col,.68));quad(c,d,j,g,shade(col,.90));quad(d,a,e,j,shade(col,.76));quad(e,f,g,j,col);}
let biome=region(X,Z),palette=palettes[biome],walls=[[.58,.55,.49],[.68,.65,.58],[.46,.47,.44],[.64,.51,.40]],roof=[.20,.25,.27];for(let p of s.buildings){let {x,z,sx,sz,h,side}=p,y=grounded?p.floor:at(x,z),base=y;for(let dx of [-sx,sx])for(let dz of [-sz,sz])base=Math.min(base,at(x+dx,z+dz));let style=p.trimType;const architecture=townArchitecture(s,p);
 if(grounded){
  // Timber sill, copper drip cap and paired supports at each open doorway.
  const face=z-side*(sz+.15),beam=[.29,.195,.13];
  for(const k of [-1,1]){
   block(x+k*2.88,y,face,.15,4.25,.22,beam);
   block(x+k*2.88,y+3.8,face-side*.32,.19,.22,.57,beam);
  }
  block(x,y+4.12,face-side*.37,3.28,.16,.76,artMaterial(16,architecture.roof));
  if(architecture.type===0||architecture.type===2){
    const a=[x-3.28,y+4.28,face-side*1.08],b=[x+3.28,y+4.28,face-side*1.08],c=[x,y+4.78,face-side*1.08];
    const r=[x,y+4.78,face];
    tri(arr,a,b,c,architecture.trim);
    quad([x-3.28,y+4.28,face],a,c,r,artMaterial(16,architecture.roof));
    quad(r,c,b,[x+3.28,y+4.28,face],artMaterial(16,architecture.roof));
  }
  block(x,y+4.05,face-side*1.1,3.31,.13,.055,[.56,.35,.17]);
 }
roof=[[.13,.245,.293],[.64,.228,.13],[.15,.345,.325]][style];
 const accent=[[.146,.29,.239],[.63,.255,.143],[.68,.55,.39],[.18,.24,.31],[.33,.48,.44]][p.district];
 roof=roof.map((a,i)=>a*.28+accent[i]*.72);
 if(s.id==='lumen')roof=p.index===0||p.index===4?[.31,.175,.105]:[.165,.213,.218];
 roof=artMaterial(16,roof.map((v,i)=>v*.57+architecture.roof[i]*.43));
let color=walls[Math.floor(hash(s.i+p.index*113,s.j+97)*walls.length)];const plaster=[[.46,.335,.235],[.85,.687,.51],[.82,.78,.67],[.51,.56,.59],[.56,.36,.235]][p.district];
 const localPlaster=geologyColor(biome,plaster,.23);
 const localWall=s.id==='lumen'?(p.index%3===0?[.62,.56,.45]:[.55,.49,.39]):color.map((v,i)=>v*.20+localPlaster[i]*.64+palette[i]*.16);color=artMaterial(14,localWall.map((v,i)=>v*.68+architecture.wall[i]*.32));if(!grounded){block(x,base-3,z,sx,h+y-base+3,sz,color);}else{let floor=houseFloor(s,p),bottom=Math.min(base,p.floor)-3,top=y+h,wh=top-bottom,front=z-side*(sz-.19),back=z+side*(sz-.19);block(x-sx+.19,bottom,z,.19,wh,sz,color);block(x+sx-.19,bottom,z,.19,wh,sz,color);block(x,bottom,back,sx-.38,wh,.19,color);let opening=doorHalf+.31,half=(sx-.38-opening)/2;
 for(let d of [-1,1])block(x+d*(opening+half),bottom,front,half,wh,.19,color);
 block(x,y+4.1,front,opening,top-y-4.1,.19,color);block(x,floor-.40,z,sx-.19,.40,sz-.19,[.32,.29,.25]);block(x-sx+1.1,floor,z,.55,1.15,1.8,[.33,.25,.17]);block(x+sx-1.2,floor,z,.65,.72,1.25,[.38,.31,.23]);}let top=y+h,A=[x-sx-.6,top,z-sz-.6],B=[x+sx+.6,top,z-sz-.6],C=[x+sx+.6,top,z+sz+.6],D=[x-sx-.6,top,z+sz+.6];const timber=artMaterial(18,architecture.timber),trim=architecture.trim,windowColor=artMaterial(24,p.index%2?[.91,4.,.36]:[.27,.44,.5]);
if(p.roofKind===0){
 // A mix of broad side gables, cross-facing gables and asymmetric
 // saltbox rooflines. Every apex remains under the original roof envelope.
 if(architecture.transverse){
  const xx=x+architecture.skew*sx,E=[xx,top+architecture.rise,z-sz-.6],F=[xx,top+architecture.rise,z+sz+.6];
  quad(A,E,F,D,roof);quad(E,B,C,F,shade(roof,.8));tri(arr,A,B,E,color);tri(arr,D,F,C,shade(color,.84));
  block(xx,top+architecture.rise-.07,z,.24,.20,sz+.66,timber);
 }else{
  const zz=z+architecture.skew*sz,E=[x-sx-.6,top+architecture.rise,zz],F=[x+sx+.6,top+architecture.rise,zz];
  quad(A,B,F,E,roof);quad(E,F,C,D,shade(roof,.8));tri(arr,A,E,D,shade(color,.76));tri(arr,B,C,F,shade(color,.84));
  block(x,top+architecture.rise-.07,zz,sx+.66,.20,.24,timber);
 }
}else if(p.roofKind===1){
 const rise=architecture.rise*.88;
 if(architecture.transverse){
  const i=[x,top+rise,z-sz*architecture.hip],j=[x,top+rise,z+sz*architecture.hip];
  quad(A,i,j,D,roof);quad(B,C,j,i,shade(roof,.75));tri(arr,A,B,i,shade(roof,.82));tri(arr,D,j,C,shade(roof,.93));
  block(x,top+rise-.06,z,.17,.17,sz*architecture.hip,trim);
 }else{
  const i=[x-sx*architecture.hip,top+rise,z],j=[x+sx*architecture.hip,top+rise,z];
  quad(A,B,j,i,roof);quad(i,j,C,D,shade(roof,.75));tri(arr,A,i,D,shade(roof,.68));tri(arr,B,C,j,shade(roof,.93));
  block(x,top+rise-.06,z,sx*architecture.hip,.17,.17,trim);
 }
}else if(architecture.type===1||architecture.type===3){
 // Low shed-roof variants make the flat-roof districts less repetitive.
 const slope=architecture.type===1?1.60:2.08;
 const P=[A[0],top+slope,A[2]],Q=[B[0],top+slope,B[2]];
 quad(P,Q,C,D,roof);quad(A,B,Q,P,shade(color,.87));tri(arr,A,P,D,color);tri(arr,B,C,Q,shade(color,.84));
 block(x,top+slope-.1,z-sz-.6,sx+.64,.14,.15,trim);
}else{
 block(x,top,z,sx+.4,.29,sz+.4,roof);
 for(let d of [-1,1]){
  block(x,top+.29,z+d*sz,sx+.17,.72,.17,color);
  block(x+d*sx,top+.29,z,.17,.72,sz,color);
  block(x+d*sx,top+.98,z,.24,.12,sz+.24,trim);
 }
}
// Painted bands and shallow panel reveals read well from above and on foot.
// They are attached to walls, not freestanding collision-free obstacles.
const facade= z-side*(sz+.028),panel=artMaterial(18,architecture.timber),facing=side;
function frontPanel(cx,cy,w,h,col,off=0){
 const q=facade-facing*off;quad([cx-w,cy,q],[cx+w,cy,q],[cx+w,cy+h,q],[cx-w,cy+h,q],col);
}
if(architecture.type===0||architecture.type===2){
 for(const d of [-1,1])frontPanel(x+d*(sx-.36),y+.5,.11,h-.75,panel);
 frontPanel(x,y+h-.65,sx-.2,.17,trim);
}else{
 frontPanel(x,y+h-.46,sx-.12,.19,trim);
 if(p.storeys===2)frontPanel(x,y+deckRise-.23,sx-.18,.16,panel);
}
if(!grounded){
 // A few broad glazing panels preserve a recognizable facade even for
 // cheap flight meshes; no individual interior furniture is built.
 for(let level=0;level<p.storeys;level++)for(const d of [-1,1]){
  const cx=x+d*(sx+doorHalf)*.5,cy=y+1.8+level*deckRise,w=architecture.wide?1.7:1.12;
  frontPanel(cx,cy,w+.14,2.03,panel,.028);
  frontPanel(cx,cy+.13,w,1.77,windowColor,.043);
  if(architecture.type!==3)frontPanel(cx,cy+.13,.045,1.77,trim,.055);
  const back=z+side*(sz+.035),bx=x+d*sx*.56;
  quad([bx-w,y+2+level*deckRise,back],[bx+w,y+2+level*deckRise,back],[bx+w,y+3.65+level*deckRise,back],[bx-w,y+3.65+level*deckRise,back],windowColor);
  const xx=x+d*(sx+.032),h=y+level*deckRise;
  quad([xx,h+2,z-w],[xx,h+2,z+w],[xx,h+3.65,z+w],[xx,h+3.65,z-w],windowColor);
 }
}else if(architecture.type===4||architecture.type===1){
 // Varied horizontal boards in the solid wall spans, well clear of doorway.
 for(const d of [-1,1])for(let j=0;j<3;j++){
  const cx=x+d*(sx+doorHalf+.45)*.5,w=(sx-doorHalf-.66)*.5;
  frontPanel(cx,y+.55+j*.34,w,.07,shade(trim,.83),.02);
 }
}
block(x,top-.12,z,sx+.62,.12,sz+.62,shade(roof,.74));
if(p.trimType!==2){
 const cap=p.roofKind===2?(architecture.type===1||architecture.type===3?2.6:1.68):4.12;
 block(x+sx*.65,top+.01,z+side*1.6,.59,cap,.54,[.38,.32,.28]);
 block(x+sx*.65,top+cap,z+side*1.6,.76,.3,.68,timber);
}
if(grounded&&p.storeys===2){
 const f=houseFloor(s,p),deck=f+deckRise,ax=x+stairX(p),lo=ax-stairHalf,hi=ax+stairHalf;
 const wood=shade(timber,1.6);
 // Closed slab sections leave a rectangular opening above the steps.
 function slab(a,b,c,d){
  block((a+b)/2,deck-.22,(c+d)/2,(b-a)/2,.22,(d-c)/2,wood);
  quad([a,deck-.22,c],[a,deck-.22,d],[b,deck-.22,d],[b,deck-.22,c],shade(wood,.63));
 }
 slab(x-sx+.21,lo,z-sz+.2,z+sz-.2);slab(hi,x+sx-.21,z-sz+.2,z+sz-.2);
 for(let d of [-1,1]){
  slab(lo,hi,Math.min(z+d*stairEnd,z+d*(sz-.2)),Math.max(z+d*stairEnd,z+d*(sz-.2)));
  const xx=ax+d*stairHalf;
  for(let j=0;j<=5;j++)block(xx,deck,z-stairEnd+2*stairEnd*j/5,.066,.97,.066,timber);
  block(xx,deck+.96,z,.094,.1,stairEnd+.08,trim);
  for(let k of [-1,1]){
   const tx=x+d*(sx+.033),tz=z+k*sz*.43;
   block(tx,deck+1.26,tz,.1,1.97,1.2,timber);
   block(tx+d*.115,deck+1.43,tz,.047,1.6,1,windowColor);
   block(tx+d*.18,deck+1.43,tz,.045,1.6,.061,trim);
   block(tx,deck+1.2,tz,.3,.14,1.28,timber);
  }
  block(x,deck-.16,z+d*sz,sx+.31,.23,.19,timber);
 }
 block(ax,deck+.94,z-side*stairEnd,stairHalf,.1,.08,trim);
 for(let j=0;j<22;j++){
  const v=-stairEnd+(j+.5)*2*stairEnd/22,rise=(j+1)*deckRise/22;
  block(ax,f,z+side*v,stairHalf,rise,stairEnd/22,shade(wood,j%2?.94:1));
  block(ax,f+rise-.05,z+side*(v-stairEnd/22),stairHalf,.06,.035,trim);
  if(j%3===0)block(ax-stairHalf,f+rise,z+side*v,.063,.86,.065,timber);
 }
 const rail=(v,dy)=>[lo,f+.91+deckRise*(.5+v/(2*stairEnd))+dy,z+v*side];
 quad(rail(-stairEnd,0),rail(stairEnd,0),rail(stairEnd,.1),rail(-stairEnd,.1),trim);
 // Upstairs writing desk, folded charts, reading lamp and wall tapestries.
 const desk=x-sx+1.22;
 block(desk,deck,z,.62,.86,1.81,timber);
 block(desk,deck+.86,z,.74,.12,1.9,wood);
 block(desk,deck+.99,z,.46,.018,.68,[.84,.763,.53]);
 for(let k=-3;k<=3;k++)block(desk,deck+1.011,z+k*.15,.3,.01,.013,accent);
 block(desk,deck+.98,z+1.36,.046,.6,.046,timber);
 block(desk,deck+1.56,z+1.36,.25,.33,.25,[1,.74,.39]);
 block(x-1,deck+.007,z,2.49,.014,2.08,shade(roof,.8));
 for(let d of [-1,1]){
  block(x-1,deck+.022,z+d*1.87,2.42,.008,.052,trim);
  const back=z+side*(sz-.405);
  block(x+3*d,deck+1.24,back,1.47,2.24,.028,accent);
  block(x+3*d,deck+1.39,back-side*.04,1.23,1.94,.024,windowColor);
  block(x+3*d,deck+1.32,back-side*.082,.055,2.08,.025,timber);
 }
}
if(grounded&&p.trimType!==0){
 for(let d of [-1,1]){
  const zz=z-side*(sz+.03);
  block(x+d*sx*.68,y+4.61,zz,2.19,.16,p.trimType===1?.68:1.02,accent);
  if(p.trimType===2)for(let u=-2;u<=2;u++)block(x+d*sx*.68+u*.81,y+4.47,zz-side*.96,.4,.14,.049,u%2===0?trim:timber);
 }
}
// Local joinery, window recesses and wall furnishings stay inside the
// existing collision envelope. Long walls are divided into framed bays.
if(grounded){
 const glow=p.trimType===1?[.98,.705,.373]:[.45,.614,.66],edge=[.385,.28,.192];
 const back=z+side*(sz+.049),inner=z+side*(sz-.414),frontIn=z-side*(sz-.418);
 const floor=houseFloor(s,p);
 for(let d of [-1,1]){
  block(x+d*(sx-.22),y,back,.23,h,.12,timber);
  block(x+d*(sx-.42),floor,z,.062,.28,sz-.35,timber);
 }
 for(let j=0;j<p.storeys;j++){
  const base=floor+j*deckRise;
  const ceil=j===0&&p.storeys===2?floor+deckRise-.22:top;
  const center=base+2.18;
  for(let d of [-1,1]){
   const xx=x+d*sx*.57;
   block(xx,center-1,back,1.46,2.19,.072,timber);
   block(xx,center-.85,back+side*.08,1.3,1.87,.044,windowColor);
   block(xx,center-1.09,back,1.65,.16,.38,trim);
   block(xx,center-1,back+side*.13,.055,2.1,.038,timber);
   block(xx,center+.1,back+side*.13,1.34,.088,.038,timber);
   if(p.trimType===2)for(let a of [-1,1])block(xx+a*1.81,center-.96,back,.34,2.11,.12,accent);
   const xx2=x+d*(sx+doorHalf)*.51;
   block(xx2,center-1,frontIn,1.23,2.2,.047,edge);
   block(xx2,center-.86,frontIn+side*.055,1.09,1.94,.046,glow);
   block(xx2,center-.86,frontIn+side*.115,.06,1.94,.04,timber);
   block(xx2,center+.27,frontIn+side*.115,1.09,.07,.04,timber);
   block(xx2,center-1,frontIn,1.4,.13,.27,trim);
   const end=x+d*(sx-.409);
   for(let r of [-1,1]){
    const zz=z+r*sz*.58;
    block(end,base+.25,zz,.084,ceil-base-.25,.087,edge);
    block(end,ceil-.28,zz,.34,.22,.21,timber);
   }
   block(end,ceil-.23,z,.16,.19,sz-.36,timber);
   block(x,ceil-.23,z+d*(sz-.41),sx-.39,.19,.15,timber);
   if(!j){
    block(xx,base+1.17,inner,1.32,1.93,.04,edge);
    block(xx,base+1.34,inner-side*.066,1.14,1.59,.05,glow);
    block(xx,base+1.25,inner-side*.13,.05,1.76,.03,trim);
   }
  }
  if(j===1){
   for(let m=1;m<2*sz-.7;m++)block(x+(stairX(p)-stairHalf-sx)/2,base+.002,z-sz+m,(sx+stairX(p)-stairHalf)/2-.02,.003,.017,edge);
   // A framed local relief map above the upstairs archive.
   const bx=x-sx+.43;
   block(bx,base+1.32,z,.058,1.94,1.78,edge);
   block(bx+.07,base+1.44,z,.044,1.68,1.65,[.72,.68,.51]);
   for(let j=0;j<13;j++){
    const a=z-1.52+j*.25;
    block(bx+.123,base+1.54,a,.013,.26+hash(s.i+j,s.j+p.index)*1.13,.126,accent);
   }
   for(let a of [-1,1])block(x,ceil-.3,z+a*sz*.5,sx-.25,.26,.12,timber);
   for(let a=0;a<4;a++)block(x-sx+1.06,base+.992+a*.074,z-1.22,.28,.072,.34,a%2?trim:roof);
  }
 }
 if(p.trimType===0){
  for(let j=0;j<3;j++)block(x,top-.8-j*.37,back,sx-.44,.085,.072,shade(color,.66));
 }
}
if(grounded){
 // Clad the gables and frame two side windows on each elevation.
 for(const d of [-1,1]){
  const wallX=x+d*(sx+.045);
  if(p.roofKind===0&&!architecture.transverse)for(let j=0;j<4;j++){
    const t=(j+.25)/4;
    block(wallX,top+t*architecture.rise,z+t*architecture.skew*sz,.056,.11,(sz+.35)*(1-t),timber);
  }
  for(const sign of [-1,1]){
    let wz=z+sign*sz*.43,ww=architecture.wide?1.57:architecture.type===3?1.12:1.37;
    block(wallX,y+2.15,wz,.13,2.64,ww+.17,timber);
    block(wallX+d*.14,y+2.31,wz,.04,2.29,ww,artMaterial(24,style===1?[.88,.575,.285]:[.29,.42,.475]));
    block(wallX+d*.19,y+2.2,wz,.038,2.49,.07,timber);
    if(architecture.type!==3)block(wallX+d*.19,y+3.5,wz,.038,.13,ww+.10,timber);
    block(wallX,y+2.11,wz,.32,.15,ww+.31,trim);
    block(wallX,y,z+sign*(sz-.19),.14,h,.24,timber);
  }
  block(wallX,y+.15,z,.19,.43,sz,timber);
 }
 const f=houseFloor(s,p),fz=z-side*sz,l=x-sx+1.1,r=x+sx-1.2;
 for(let d of [-1,1]){
  block(x+d*(sx-.21),y,z,.23,h,sz+.03,timber);
  block(x+d*(doorHalf+.16),y,fz+side*.19,.16,3.7,.34,timber);
  block(x,y+h-.42,z+d*sz,sx+.25,.42,.23,timber);
  block(x,f+.01,z+d*1.94,2.35,.014,.085,trim);
  block(l,f+1.17,z+d*1.63,.53,1.65,.08,timber);
 }
 // Full-depth lintel with a closed underside, inset into the wall.
 const beamZ=fz+side*.19,beamY=y+3.7,bw=doorHalf+.34;
 block(x,beamY,beamZ,bw,.42,.36,timber);
 quad([x-bw,beamY,beamZ-.36],[x+bw,beamY,beamZ-.36],
      [x+bw,beamY,beamZ+.36],[x-bw,beamY,beamZ+.36],shade(timber,.68));
 const lip=fz-side*rampLength;
 quad([x-doorHalf,f,fz+side*.19],[x+doorHalf,f,fz+side*.19],
      [x+doorHalf,f,fz],[x-doorHalf,f,fz],trim);
 quad([x-doorHalf,f,fz],[x+doorHalf,f,fz],[x+doorHalf,y,lip],[x-doorHalf,y,lip],timber);
 for(let d of [-1,1]){
  let edge=x+d*doorHalf;
  tri(arr,[edge,f,fz],[edge,y,lip],[edge,y,fz],timber);
 }
 block(x,f+.002,z,2.35,.012,2.12,shade(roof,.78));
 block(l,f+2.82,z,.55,.1,1.79,timber);
 for(let i=-3;i<=3;i++)block(l,f+2.92,z+i*.39,.32,.38+.12*(i&1),.145,i%2?trim:roof);
 block(r,f+.72,z+1,.5,.18,.19,trim);
 for(let i=-2;i<=2;i++)block(x+i*.6,f+2.1,z+side*(sz-.42),.28,.8+.32*(i===0),.05,i%2?trim:roof);
 for(let j=1;j<sz*2-1;j++)block(x,f+.001,z-sz+j,sx-.4,.002,.014,timber);
 // Recessed upper storey, shutters, copper eaves, lintel light.
 const depth=fz-side*.04,copper=[.79,.45,.215],pane=[.97,.727,.385];
 block(x,y+4.45,depth,sx+.15,.24,.18,timber);
 block(x,y+4.26,depth,doorHalf+.79,.18,1.02,roof);
 block(x,y+3.92,depth-side*.4,.53,.21,.07,pane);
 for(let sign of [-1,1]){
  block(x+sign*(sx-.24),y,depth,.245,h,.17,timber);
  block(x+sign*(sx-.24),y+h-1.1,depth,.32,.13,.2,copper);
  block(x+sign*(doorHalf+.2),y+.18,fz,.23,.43,.42,shade(timber,1.14));
  for(let j=1;j<5;j++)block(x+sign*(sx+.015),y+j*.43,z,.069,.095,sz,[.41,.34,.28]);
 }
 if(p.storeys===2)for(let n=-1;n<=1;n++){
  const xx=x+n*sx*.55,yy=y+4.79+(h-5)*.23;
  block(xx,yy,depth,1.05,1.36,.08,roof);
  block(xx,yy+.12,depth-side*.08,.90,1.1,.03,p.index%2?pane:[.26,.47,.53]);
  block(xx,yy,depth-side*.108,.06,1.36,.027,timber);
  block(xx,yy-.05,depth,1.26,.12,.26,timber);
 }
 for(let n=0;n<(p.storeys===2?3:1);n++)block(x,y+h-.8-n*.53,depth,sx-.5,.042,.046,shade(color,.77));
 let face=z-side*(sz+.025),door=[.17,.20,.20],glass=[.20,.34,.39];for(let a of [-1,1]){let wx=x+a*(sx+doorHalf)*.5;
 for(let d of [-1,1]){
 block(wx+d*1.31,y+2.4,face,.075,2.04,.1,timber);
 block(wx,y+3.4+d*.98,face,1.47,.14,.18,trim);
 if(style===1)block(wx+d*1.74,y+2.5,face,.31,1.8,.07,roof);
 }
 block(wx,y+2.5,face, .055,1.8,.07,timber);
 block(wx,y+3.35,face,1.25,.085,.07,timber);
 if(style===2)glass=[.76,.56,.31];quad([wx-1.25,y+2.5,face],[wx+1.25,y+2.5,face],[wx+1.25,y+4.3,face],[wx-1.25,y+4.3,face],artMaterial(24,glass));}}}
// Furniture shares the same placement and solid envelope as walking/bike
// collision. Far meshes preserve silhouettes with a bounded number of faces.
for(const q of townOutdoorProps(s)){
 const {x,z,side,sx,sz}=q,y=at(x,z),a=townArchitecture(s,s.buildings[q.lot]);
 const wood=artMaterial(18,a.timber),cap=a.trim,metal=[.22,.27,.27],stone=artMaterial(20,geologyColor(biome,[.45,.43,.37],.45));
 const put=(dx,b,dz,w,h,d,col)=>block(x+dx,y+b,z+dz,w,h,d,col);
 if(q.kind==='bench'){
  put(0,.46,0,sx,.13,sz,wood);
  put(0,.61,side*.36,sx,.38,.09,wood);
  for(let k of [-1,1])put(k*1.02,-.15,0,.13,.61,.32,metal);
  if(grounded){
   for(let k of [-1,1]){put(k*1.02,.57,side*.34,.07,.48,.07,metal);put(k*1.02,.80,0,.07,.09,.37,cap);}
   for(let k of [-1,0,1])put(0,.592,k*.24,sx-.035,.012,.018,cap);
  }
 }else if(q.kind==='fence'){
  for(const k of [-1,1])put(k*1.77,-.17,0,.14,1.29,.13,stone);
  put(0,.41,0,sx-.13,.16,.085,wood);put(0,.88,0,sx-.13,.17,.085,wood);
  if(grounded){put(0,-.13,0,.095,1.23,.095,wood);for(const k of [-1,1])put(k*1.77,1.04,0,.15,.08,.14,cap);}
 }else if(q.kind==='lamp'){
  put(0,-.16,0,.22,.43,.22,stone);put(0,.25,0,.092,2.65,.092,metal);
  put(0,2.9,0,.26,.12,.26,metal);put(0,3.02,0,.23,.31,.23,artMaterial(24,[.95,.77,.45]));
  put(0,3.33,0,.28,.12,.28,metal);
  if(grounded)for(const k of [-1,1])for(const j of [-1,1])put(k*.213,3.02,j*.213,.026,.31,.026,metal);
 }else{
  put(0,-.13,0,sx-.06,.63,sz-.05,stone);put(0,.49,0,sx,.11,sz,cap);
  // Compact foliage tufts at the rim, with the solid planter underneath.
  const leaf=geologyColor(biome,[.25,.43,.19],.28);
  for(let k of [-1,0,1]){
   const cx=x+k*.51;
   tri(arr,[cx-.25,y+.595,z],[cx+.25,y+.595,z],[cx,y+.95,z+.03],leaf);
   tri(arr,[cx,y+.595,z-.25],[cx,y+.595,z+.25],[cx+.02,y+.93,z],shade(leaf,.82));
  }
 }
}
// Landmark mast and sealed salvage cache in an open central square.
if(workshop(s)){
 if(!progress.floodlights)lampKit(block,-2.8,s.y+1.17,2);
 shedParts((x,b,z,w,h,d,c)=>block(x,s.y+b,z,w,h,d,c));
 for(let i=0;i<6;i++)block(0,s.y+.5+i*.42,2.82,3.45,.055,.06,[.27,.19,.15]);
}
if(s.id==='lumen'){
 // Radial apron and stone footpath on the level part of the shelf.
 const slate=artMaterial(20,[.22,.30,.31]),rim=[.54,.60,.54],paint=[.97,.68,.29];
 const pt=(r,a)=>[-50+r*Math.cos(a),202.058,r*Math.sin(a)];
 for(let n=0;n<40;n++){
  const a=n*Math.PI/20,b=(n+1)*Math.PI/20;
  tri(arr,[-50,202.058,0],pt(9.6,b),pt(9.6,a),shade(slate,.98+.036*(n%2)));
  for(const [r,R,col] of [[9.6,10.08,n%5===0?slate:rim],[10.08,11.85,shade(slate,.74)],[11.85,12.15,n%2?slate:paint],[12.15,13.88,slate]]){
   quad(pt(r,a),pt(r,b),pt(R,b),pt(R,a),col);
  }
 }
 if(grounded){
  for(let j=0;j<13;j++){
   const x=-35.05+j*2;
   block(x,201.89,0,.962,.17,2.08,artMaterial(20,j%2?[.46,.461,.392]:[.443,.452,.38]));
   for(let d of [-1,1]){
    block(x,201.92,2.28*d,.96,.17,.153,j%4===0?paint:slate);
    if(j===2||j===6||j===9){
     quad([x+.18,202.083,0],[x-.44,202.083,d*.96],[x-.08,202.083,d*.96],[x+.54,202.083,0],[1,.735,.368]);
    }
   }
  }
 }
}
let my=at(21,0);
 const ink=[.11,.21,.235],sun=[1.,.51,.145],milk=[.91,.87,.76];
 block(21,my-2,0,1.85,5,1.85,ink);
 block(21,my+3,0,1.22,16,1.22,milk);
 for(let i=0;i<4;i++)block(21,my+5+i*3.7,0,1.27,.53,1.27,ink);
 block(21,my+18,0,2.2,.65,2.2,ink);
 block(21,my+18.65,0,1.62,2.5,1.62,[1.32,.76,.25]);
 block(21,my+21.15,0,1.94,.56,1.94,ink);
 block(21,my+21.71,0,.14,3.16,.14,ink);
 for(let d of [-1,1])for(let j of [-1,1])block(21+d*1.52,my+18.62,j*1.52,.15,2.63,.15,ink);
 if(grounded){
  for(let i=0;i<5;i++)block(21,my+24.5-i*.33,1.9-i*.27,.11,.34,1.85-i*.27,sun);
  for(let p of s.buildings){
   const edge=p.z-p.side*(p.sz+2);
   for(let i=1;i<6;i++){
    const z=edge-p.side*(i*.995),y=at(p.x,z);
    block(p.x,y-.16,z,1.82,.192,.45,artMaterial(20,i%2?[.47,.403,.304]:[.53,.46,.353]));
   }
  }
 }
 let spot=cacheSpot(s),cx=spot.x,cz=spot.z,y=grounded?cacheBase(s,spot):at(cx,cz),claimed=!!progress.claimed[s.id],color=claimed?[.27,.29,.29]:s.rare?[.88,.68,.23]:s.kind==='engine'?[.38,.70,.74]:[.44,.68,.40];if(grounded&&!claimed){
 if(s.id==='lumen'){
  color=[1.21,.57,.137];
  for(let d of [-1,1]){
   block(cx,y+.12,cz+d*.442,.32,.07,.018,color);
   block(cx+d*.598,y+.18,cz,.016,.29,.31,color);
   block(cx+d*.39,y+.76,cz,.06,.04,.46,color);
  }
 }
 
for(let d of [-1,1]){
 block(cx+d*.41,y+.02,cz,.045,.75,.49,[.47,.48,.44]);
 block(cx,y+.29,cz+d*.45,.19,.16,.025,color);
 block(cx+d*.24,y+.755,cz,.07,.105,.045,[.12,.15,.16]);
}
block(cx,y+.83,cz,.3,.055,.045,[.25,.27,.26]);
block(cx,y,cz,.60,.62,.43,[.19,.23,.24]);block(cx,y+.62,cz,.65,.13,.48,color);block(cx,y+.27,cz+.44,.13,.12,.025,color);}
let m=mesh(arr);m.x0=X;m.z0=Z;m.local=true;return m;}
function townGroundKey(s){let m=groundLeaves.get(Math.floor(s.x/60)+','+Math.floor(s.z/60)+',60');return m?'fine'+m.segments:'coarse';}
// Broad continuous ribbons over the spillway, with shared vertices and a
// softly blended foam apron instead of gaps and repeated white stripes.
let cascadeMesh=null,cascadeFoamMesh=null;
function cascadeGeometry(){
 const verts=[],foam=[],{quad}=geometryBuilder(verts);
 const strips=[[-192,74],[-99,177],[94,31],[158,56]];
 for(const [start,width] of strips){
  const parts=Math.ceil(width/6),steps=14;
  // Precompute each common border once for seamless ribbons and a much
  // cheaper first appearance; neighbouring columns reuse exact coordinates.
  const columns=Array.from({length:parts+1},(_,i)=>{
   const d=start+i*width/parts,h=lumenBed(7260+d,7412),curl=noise((7260+d)/38,7412/38);
   return Array.from({length:steps+1},(_,j)=>{
    const t=j/steps,x=d*(1+.115*t*t),z=-58+137*smooth(0,.62,t)+6*t+3*(curl-.5)*t;
    const floor=lumenBed(7260+x,7470+z);
    return [x,Math.max(lerp(h+4,171.1,t*t),floor+lerp(8,.2,t)),z];
   });
  });
  const tint=d=>{const k=.88+.12*noise(d/30+30,15);return [.49*k,.68*k,-.70*k];};
  for(let i=0;i<parts;i++){
   const a=start+i*width/parts,b=start+(i+1)*width/parts,L=columns[i],R=columns[i+1],col=tint((a+b)*.5);
   for(let j=0;j<steps;j++)quad(L[j],R[j],R[j+1],L[j+1],col);
   const baseA=L[steps],baseB=R[steps];
   function apron(p,d,row){
    const plume=18+15*noise(d/52+18,25);
    return [p[0],171.095,p[2]-1+plume*row];
   }
   const color=(d,row)=>{
    const edge=1-smooth(.64,1,row);
    const strength=(.72+.24*noise(d/18+11,31))*edge;
    return [.61,2+Math.round(strength*8)+.77,-.79];
   };
   function ftri(A,B,C,ca,cb,cc){foam.push(...A,...ca,...B,...cb,...C,...cc);}
   for(let j=0;j<3;j++){
    const t=j/3,u=(j+1)/3,A=apron(baseA,a,t),B=apron(baseB,b,t),C=apron(baseB,b,u),D=apron(baseA,a,u);
    const ca=color(a,t),cb=color(b,t),cc=color(b,u),cd=color(a,u);
    ftri(A,B,C,ca,cb,cc);ftri(A,C,D,ca,cc,cd);
   }
  }
 }
 return {verts,foam};
}
function drawCascade(){
 if(swim||Math.abs(pos[0]-7260)>6100||Math.abs(pos[2]-7470)>6100)return;
 if(!cascadeMesh){
  const {verts,foam}=cascadeGeometry();
  cascadeMesh=mesh(verts);cascadeFoamMesh=mesh(foam);
  for(const m of [cascadeMesh,cascadeFoamMesh]){m.x0=7260;m.z0=7470;m.local=true;}
 }
 draw(cascadeMesh);
 // The shallow foam is the only translucent piece of the cascade.
 gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 draw(cascadeFoamMesh);gl.disable(gl.BLEND);gl.depthMask(true);
}

function drawTowns(t,grounded){drawCascade();let range=grounded?Math.min(cfg.groundView*1000,Math.max(1800,cfg.groundRange*sceneryZoom*2)):8000;let visible=townList.filter(s=>townDist(s)<range);let here=lumenRange(pos[0],pos[2])<3000?townSite(townCandidate(0,0)):townAt(pos[0],pos[2]);if(here&&!visible.some(s=>s.id===here.id))visible.push(here);visible.sort((a,b)=>townDist(a)-townDist(b));let keep=new Set();for(let s of visible.slice(0,8)){keep.add(s.id);let detail=(grounded||s.id==="lumen")&&townDist(s)<550,tag=(detail?townGroundKey(s):'flight')+':'+!!progress.claimed[s.id]+':'+!!progress.floodlights,entry=townMeshes.get(s.id);if((!entry||entry.tag!==tag)&&t-lastTownBuild>100){lastTownBuild=t;let m=townGeometry(s,detail);if(entry)gl.deleteBuffer(entry.mesh.b);entry={mesh:m,tag};townMeshes.set(s.id,entry);}if(entry)draw(entry.mesh);}for(let [id,entry] of townMeshes)if(!keep.has(id)){gl.deleteBuffer(entry.mesh.b);townMeshes.delete(id);}}
function headingText(s){let a=Math.atan2(s.x-pos[0],s.z-pos[2])-yaw;a=Math.atan2(Math.sin(a),Math.cos(a));let n=Math.round(a*180/Math.PI);return Math.abs(n)<6?'STRAIGHT AHEAD':Math.abs(n)>160?'BEHIND':(n>0?'RIGHT ':'LEFT ')+Math.abs(n)+'°';}
function updateTownHUD(){let cap=progress.unlimited?'UNLIMITED':Math.round(speedCap()*3.6).toLocaleString()+' KM/H',lines=[];if(mode==='flight'&&!cockpit){lines.push('Engine '+progress.engine+'/5   ·   Turn '+progress.steer+'/5');if(campaignOn()||guideOn&&!progress.claimed.lumen&&townDist(LUMEN)<3600){if(!saveAvailable||locationFailed||atlasFailed)lines.push('Save unavailable · Session only');setReadout('shipProgress',lines.join('\n'));return;}};let here=mode==='walk'?townAt(pos[0],pos[2]):null;if(here){let d=cacheDistance(here);lines.push((here.id==='lumen'?'Lumen':townStyles[here.buildings[0].district])+' · '+(progress.claimed[here.id]?'Cache salvaged':cacheSpot(here).upper?'Search upstairs':'Search for salvage'));let inside=houseAt(pos[0],pos[2]),spot=cacheSpot(here),target=houseAt(here.x+spot.x,here.z+spot.z);if(!riding&&!progress.claimed[here.id]&&d<=2.6&&((!spot.inside&&!inside)||(inside&&target&&inside.p.index===target.p.index)))lines.push(keyLabel(bindings.loot.find(Boolean))+' · SALVAGE CACHE');}else if(settlementTracking&&nearTown&&!campaignOn()){let d=townDist(nearTown);lines.push((nearTown.rare&&shipMaxed()&&!progress.unlimited&&!progress.claimed[nearTown.id]?'LEGENDARY SIGNAL':'SETTLEMENT SIGNAL')+' · '+(d/1000).toFixed(1)+' KM',headingText(nearTown));}let bike=bicycleSite(here);
if(bike&&!swim){let d=townDist(bike);lines.push(d<=3?keyLabel(bindings.bike.find(Boolean))+' · UNLOCK BICYCLE':(workshop(here)?'BIKE SHED':'VILLAGE BICYCLE')+' · '+Math.round(d)+' M · '+headingText(bike));}
if(!swim&&!tumble){
 const ld=shedLampDistance(here);
 if(ld<=12&&!riding)lines.push(ld<=2.7?keyLabel(bindings.loot.find(Boolean))+' · SALVAGE SHIP FLOODLIGHTS':'FLOODLIGHTS · SHED WORKBENCH');
 if(riding||progress.floodlights)lines.push(lightKey()+' · '+(riding?'HEADLIGHT':'FLOODLIGHTS')+(progress[riding?'bikeDark':'shipDark']?' OFF':' ON'));
}if(mode==='flight'&&!cockpit&&lines.length===1)lines.push('Max  '+cap.toLowerCase());
 if(!saveAvailable||locationFailed||atlasFailed)lines.push('Save unavailable · Session only');setReadout('shipProgress',lines.join('\n'));}

function randomSpawn(){let x=(Math.random()-.5)*2400000,z=(Math.random()-.5)*2400000,heading=Math.random()*Math.PI*2,top=Math.max(0,height(x,z));for(let i=1;i<=8;i++){let t=i*70;top=Math.max(top,height(x+Math.sin(heading)*t,z+Math.cos(heading)*t))}return {p:[x,top+260+Math.random()*220,z],heading};}
function valleySpawn(){return {p:[6080,519,8000],heading:Math.PI/2};}
let initialSpawn=valleySpawn();let pos=initialSpawn.p,yaw=initialSpawn.heading,pitch=0,roll=0,speed=85,target=85,distance=0,active=false,keys={},mouse=[0,0],ac,gain,last=0,flash=0,crashed=false,yawRate=0,pitchRate=0;let walkVX=0,walkVZ=0,walkPhase=0,walkBob=0,walkSway=0,jumpHeight=0,jumpVelocity=0,jumpQueued=false,landingBob=0;let launch=null,mode="flight",park=null,landing=null,groundMessage="",messageUntil=0;function msg(t){groundMessage=t;messageUntil=performance.now()+4000}function ground(x,z){return Math.max(0,height(x,z))}function meshHeight(m,x,z){let n=m.segments+1,step=m.size/m.segments,fx=clamp((x-m.x0)/step,0,m.segments),fz=clamp((z-m.z0)/step,0,m.segments),i=Math.min(m.segments-1,Math.floor(fx)),j=Math.min(m.segments-1,Math.floor(fz));fx-=i;fz-=j;let a=m.heights[j*n+i],b=m.heights[j*n+i+1],c=m.heights[(j+1)*n+i],d=m.heights[(j+1)*n+i+1];return fx+fz<=1?a+(b-a)*fx+(c-a)*fz:d+(c-d)*(1-fx)+(b-d)*(1-fz)}let footTile=null,footMap=null;
const walkingSizes=[60,120,240,480,960,1920,3840,7680,15360];
function walkGround(x,z){
 const site=outpostAt(x,z);
 if(site){
  const graded=fieldSurface(site,x,z);
  if(graded!==null)return graded;
  if(site.sea&&Math.abs(x-site.x)<24&&z-site.z>=58&&z-site.z<105)return ground(x,z);
 }
 if(footMap===groundLeaves&&footTile&&x>=footTile.x0&&x<footTile.x0+60&&z>=footTile.z0&&z<footTile.z0+60)return meshHeight(footTile,x,z);
 for(let size of walkingSizes){let m=groundLeaves.get(Math.floor(x/size)+','+Math.floor(z/size)+','+size);if(m){if(size===60){footMap=groundLeaves;footTile=m;}return meshHeight(m,x,z)}}return ground(x,z)}
// The HUD and landing controller use the same wind-aware stopping point.
function brakingPath(){
 const [vx,vy,vz]=airVelocity(),profile=landingProfile(vx,vy,vz);
 const travel=profile.time*brakeIntegral(1);
 return {vx,vy,vz,profile,stopX:pos[0]+vx*travel,stopZ:pos[2]+vz*travel,stopY:pos[1]+vy*travel};
}
function touchdownDistance(site){
 const {stopX,stopZ}=brakingPath();
 return Math.hypot(stopX-site.x,stopZ-site.z);
}
function landRequest(){if(mode==="landed"){let lift=95;for(let j=0;j<=22;j++){let d=j*5;lift=Math.max(lift,ground(pos[0]+Math.sin(yaw)*d,pos[2]+Math.cos(yaw)*d)-pos[1]+45)}launch={t:0,p:pos.slice(),lift};mode="takeoff";park=null;msg("TAKEOFF · LIFTING OFF");return}if(mode!=="flight")return;const reason=approachIssue();if(reason){msg(reason);messageUntil=performance.now()+1500;return;}messageUntil=0;let x=pos[0],z=pos[2],y=ground(x,z);if(pos[1]-y>2500){msg("DESCEND BELOW 2500 M ABOVE GROUND TO LAND");return}let {vx,vy,vz,profile,stopX,stopZ,stopY}=brakingPath();
const brakeTime=profile.time;
let best=null;
// Prefer the exact stop. Only search within one ship length if unsafe.
for(const radius of [0,4,8,12]){
 if(best)break;
 for(let i=0;i<(radius?12:1);i++){let a=i*Math.PI/6,px=stopX+radius*Math.cos(a),pz=stopZ+radius*Math.sin(a),h=ground(px,pz);if(h<5||stationBlocked(px,pz,h,12)||townObstacle(px,pz,h,12)||lmList.some(s=>Math.hypot(px-s.x,pz-s.z)<48)||!dryFootprint(px,pz,9))continue;let lo=h,hi=h;for(let dx of [-7,0,7])for(let dz of [-7,0,7]){let q=ground(px+dx,pz+dz);lo=Math.min(lo,q);hi=Math.max(hi,q)}if(hi-lo>25)continue;let exit=null;for(let j=0;j<12;j++){let angle=j*Math.PI/6,ex=px+Math.cos(angle)*12,ez=pz+Math.sin(angle)*12,eh=ground(ex,ez);if(eh<3||stationBlocked(ex,ez,eh)||townObstacle(ex,ez,eh)||landmarkBlocked(ex,ez)||waterAt(ex,ez)>.35)continue;let slope=Math.max(Math.abs(ground(ex+1,ez)-eh),Math.abs(ground(ex,ez+1)-eh));if(slope>1.5)continue;let rank=slope+Math.abs(eh-h)*.025;if(!exit||rank<exit.rank)exit={x:ex,z:ez,rank};}if(!exit)continue;let score=radius*2+(hi-lo)*2+Math.max(0,pos[1]-h-2500)*.6;if(!best||score<best.score)best={x:px,z:pz,y:hi+3,score,exit};}}if(!best){msg("NO CLEAR TOUCHDOWN · TRY FLAT, OPEN GROUND");return}if(pos[1]-best.y>2800){msg("LOWER YOUR ALTITUDE OR SPEED BEFORE LANDING");return;}
let clearance=Math.max(stopY,best.y+35),brakeLift=0;
// Check the complete stopping and return corridor at a bounded spatial interval.
let samples=Math.min(240,Math.max(16,Math.ceil(Math.hypot(stopX-x,stopZ-z)/8)));
for(let j=1;j<=samples;j++){let u=j/samples,travel=brakeTime*brakeIntegral(u),px=x+vx*travel,pz=z+vz*travel,base=pos[1]+vy*travel,required=flightSurface(px,pz)+lerp(7,35,easeLanding(0,1,u));brakeLift=Math.max(brakeLift,(required-base)/Math.max(.001,easeLanding(0,1,u)));}
// If the initial dive cannot be safely arrested, ask the player to pull up rather than teleport.
if(brakeLift>Math.max(450,Math.min(900,speed*.35))){msg("PULL UP OR SLOW DOWN BEFORE LANDING");return}
stopY+=Math.max(0,brakeLift);clearance=Math.max(clearance,stopY);
let returnDistance=Math.hypot(stopX-best.x,stopZ-best.z);samples=Math.min(180,Math.max(12,Math.ceil(returnDistance/9)));
for(let j=0;j<=samples;j++){let u=j/samples;clearance=Math.max(clearance,flightSurface(lerp(stopX,best.x,u),lerp(stopZ,best.z,u))+35);}
// Raise at the end of braking if needed, then translate at a safe hover altitude.
let liftTime=clamp(Math.sqrt(Math.max(0,clearance-stopY))*.16,.12,5),alignTime=.12+returnDistance/10,alignEnd=brakeTime+liftTime+alignTime;
landing={...best,t:0,start:pos.slice(),initialSpeed:speed,clearance,heading:yaw,initialPitch:pitch,initialRoll:roll,brakeTime,profile,vx,vy,vz,brakeLift:Math.max(0,brakeLift),stopX,stopY,stopZ,liftTime,alignTime,alignEnd,descent:0,finalY:null};groundReveal=0;mode="landing";yawRate=pitchRate=0;msg(profile.energy<.35?"LANDING · GENTLE APPROACH":profile.energy<.70?"LANDING · CONTROLLED BRAKING":"LANDING · HIGH SPEED BRAKING");}function tryPointerLock(){try{const r=c.requestPointerLock?.();if(r&&typeof r.catch==='function')r.catch(()=>{msg('MOUSE LOCK UNAVAILABLE · USE LOOK KEYS');});}catch(_){msg('MOUSE LOCK UNAVAILABLE · USE LOOK KEYS');}}
function board(){if(tumble)return;if(riding){msg("DISMOUNT THE BICYCLE FIRST");return;}if(swim){msg("RETURN TO SHORE BEFORE BOARDING");return;}if(mode==="landed"){if(!groundReady()){msg("PREPARING HIGH DETAIL TERRAIN · E to exit when ready");return;}park={p:pos.slice(),yaw};mode="walk";groundZoom=0;walkVX=walkVZ=walkPhase=walkBob=walkSway=jumpHeight=jumpVelocity=landingBob=0;jumpQueued=false;// The tree and rock tiles may have arrived since the landing was planned.
 let exit=null;
 for(const radius of [12,15,19,23]) {
  for(let j=-1;j<16;j++){
   const a=yaw+j*Math.PI/8,planned=j===-1&&radius===12&&landing?.exit;
   if(j<0&&!planned)continue;
   const x=planned?planned.x:park.p[0]+Math.cos(a)*radius,z=planned?planned.z:park.p[2]-Math.sin(a)*radius;
   const h=footGround(x,z);
   if(h<=2||groundBlocked(x,z,false,-Infinity,false)||waterAt(x,z))continue;
   if(Math.max(Math.abs(footGround(x+1,z)-h),Math.abs(footGround(x,z+1)-h))>1.5)continue;
   exit=[x,h+1.72,z];break;
  }
  if(exit)break;
 }
 if(!exit){mode='landed';park=null;msg('EXIT BLOCKED · TRY ANOTHER LANDING SITE');return;}
 pos=exit;expDistancePos=null;pitch=0;if(guideOn&&lumenRange(pos[0],pos[2])<220&&!progress.claimed.lumen)yaw=Math.atan2(7988-pos[0],8000-pos[2]);speed=0;tryPointerLock();}else if(mode==="walk"){if(Math.hypot(pos[0]-park.p[0],pos[2]-park.p[2])>30){msg("RETURN TO SHIP TO BOARD");return}pos=park.p.slice();expDistancePos=null;yaw=park.yaw;pitch=roll=0;mode="landed";document.exitPointerLock?.();}}document.addEventListener("mousemove",e=>{if(mode==="walk"&&active&&!photo&&document.pointerLockElement===c){if(riding){
 bikeMouseSteer(e.movementX);
 if(ride.air||ride.pop){bikeMousePitch(e.movementY);return;}
}else yaw+=e.movementX*.0025*Math.min(1,.90/viewFocal);pitch=clamp(pitch-e.movementY*.0025*Math.min(1,.90/viewFocal),-1.35,1.35)}});c.addEventListener("click",()=>{if(mode==="walk"&&active&&!photo&&document.pointerLockElement!==c)tryPointerLock()});c.addEventListener("wheel",e=>{if(mode!=="walk"||!active||photo)return;e.preventDefault();groundZoom=clamp(groundZoom-e.deltaY*(e.deltaMode===1?.045:e.deltaMode===2?.3:.0015),0,1)},{passive:false});// Original, offline ambient score: slowly voiced chords and sparse soft mallet notes.
let windX=0,windZ=0,windY=0,windClock=0;
function updateWind(dt){windClock+=dt;let x=pos[0],z=pos[2],h=pos[1],a=1.8*Math.sin(x/65000)+1.4*Math.cos(z/87000)+.35*Math.sin(windClock/75),v=8+12*(.5+.5*Math.sin(x/31000+z/47000+windClock/38))+Math.min(18,Math.max(0,h)*.0015),gust=1+.22*Math.sin(windClock*.31+x/1800)+.12*Math.sin(windClock*.91+z/2300),k=1-Math.exp(-dt*.9);windX+=(Math.sin(a)*v*gust+worldWeather.strength*3*Math.sin(windClock*.72+x/1400)-windX)*k;windZ+=(Math.cos(a)*v*gust-windZ)*k;windY+=((2.3+worldWeather.strength*4+cloudEntry*2)*Math.sin(windClock*.44+x/4200+z/5100)-windY)*k;}
let musicNext=0,musicBar=0,musicTimer=null,musicPan=[],musicVoice=0,recordingMode=false,gameplayLevel=70,musicSources=0,musicLevel=85,ambienceLevel=30,audioMaster=null,musicFilter=null;
try{let mix=JSON.parse(localStorage.getItem('flight.audio.mix'));if(mix){recordingMode=mix.recording===true;gameplayLevel=Number.isFinite(mix.gameplay)?Math.max(0,Math.min(100,mix.gameplay)):70;musicLevel=Number.isFinite(mix.music)?Math.max(0,Math.min(100,mix.music)):85;ambienceLevel=Number.isFinite(mix.ambience)?Math.max(0,Math.min(100,mix.ambience)):30;}}catch(e){}
const fieldScores=[
 {name:'Juniper in Rain',pace:8.6,chords:[[38,45,53,60],[41,48,57,64],[43,50,55,62],[45,52,60,64],[46,53,57,62],[43,50,58,65],[41,48,57,60],[38,45,52,57]]},
 {name:'Tide Tables',pace:9.7,chords:[[40,47,54,59],[43,50,57,62],[38,45,54,57],[45,52,59,64],[40,47,55,62],[36,43,52,59],[43,50,57,62],[38,45,52,57]]},
 {name:'Homeward Light',pace:9.2,chords:[[38,45,52,57],[42,49,57,62],[43,50,57,59],[45,52,59,64],[47,54,57,62],[43,50,59,64],[45,52,57,61],[38,45,54,62]]}
];
function scoreForBar(bar){
 // Alternate the chapter theme with the regular score every eight bars.
 if(campaignOn()&&routeState.index>=14&&Math.floor(bar/8)%2===0)
  return fieldScores[chapterOf(routeState.index)-2];
 return soundtracks[Math.floor(bar/16)%soundtracks.length];
}
const soundtracks=[
{name:'Still Horizon',pace:8.4,chords:[[48,55,59,64],[45,52,55,60],[41,48,52,57],[43,50,55,62],[48,55,62,64],[40,47,55,59],[41,48,55,60],[43,50,57,62]]},
{name:'Alpine Light',pace:7.6,chords:[[43,50,57,59],[45,52,55,60],[40,47,54,59],[48,55,59,64],[43,50,55,62],[47,54,57,62],[45,52,57,60],[43,50,57,59]]},
{name:'Quiet Water',pace:9.2,chords:[[41,48,55,57],[43,50,57,60],[45,52,55,60],[48,55,60,64],[41,48,52,57],[38,45,53,57],[43,50,55,59],[41,48,55,60]]},
{name:'Distant Stars',pace:10,chords:[[45,52,59,60],[41,48,55,60],[48,55,59,62],[43,50,57,62],[40,47,55,59],[41,48,55,57],[43,50,57,60],[45,52,55,60]]}];
function musicNote(midi,t,d,vol,pad){if(musicSources>=20)return;musicSources++;let o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=440*Math.pow(2,(midi-69)/12);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+(pad?3.2:2.4));g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);let dest=spatialAudio&&musicPan.length?musicPan[musicVoice++%musicPan.length]:gain;g.connect(dest);let overtone=null,harm=null;if(pad&&midi<=55&&musicSources<20){musicSources++;overtone=ac.createOscillator();harm=ac.createGain();overtone.type='sine';overtone.frequency.value=o.frequency.value*2.002;harm.gain.value=.17;overtone.connect(harm);harm.connect(g);overtone.start(t);overtone.stop(t+d+.03);}o.start(t);o.stop(t+d+.03);o.onended=()=>{musicSources-=overtone?2:1;o.disconnect();g.disconnect();if(overtone){overtone.disconnect();harm.disconnect();}};}
function musicSchedule(){if(!ac||ac.state!=='running'||!musicEnabled||!musicLevel||recordingMode||!active)return;let now=ac.currentTime;if(musicNext<now-.2)musicNext=now+.08;while(musicNext<now+.35){let track=scoreForBar(musicBar),chord=track.chords[musicBar%8],t=musicNext;for(let j=0;j<4;j++)musicNote(chord[j],t+j*.25,track.pace+3.5,.025,true);musicNote(chord[0]-12,t,track.pace+2,.014,true);if(musicBar%2===0)musicNote(chord[2],t+2,track.pace-1,.008,false);musicBar++;musicNext+=track.pace;}}
function createAudioGraph(){
 audioMaster=ac.createDynamicsCompressor();
 audioMaster.threshold.value=-10;
 audioMaster.knee.value=16;
 audioMaster.ratio.value=10;
 audioMaster.attack.value=.004;
 audioMaster.release.value=.3;
 const trim=ac.createGain();
 trim.gain.value=.8;
 audioMaster.connect(trim);
 trim.connect(ac.destination);
 gain=ac.createGain();
 gain.gain.value=0;
 musicFilter=ac.createBiquadFilter();
 musicFilter.type='lowpass';
 musicFilter.frequency.value=460;
 musicFilter.Q.value=.35;
 gain.connect(musicFilter);
 musicFilter.connect(audioMaster);
 if(ac.createPanner){for(let j=0;j<6;j++){let a=j*Math.PI/3+.35,p=ac.createPanner();
 p.panningModel='HRTF';
 p.distanceModel='inverse';
 p.rolloffFactor=0;
 p.setPosition(Math.sin(a)*3,j%2?.65:0,-Math.cos(a)*3);
 p.connect(gain);
 musicPan.push(p);
 }}
}
function audio(){if(!ac){try{ac=new(window.AudioContext||window.webkitAudioContext)();createAudioGraph();musicNext=ac.currentTime+.1;musicTimer=setInterval(musicSchedule,150);}catch(e){ac=null;gain=null;musicPan.length=0;return;}}if(ac)ac.resume().then(()=>{updateEnvAudio();musicSchedule()}).catch(()=>{});}
function updateQuickGuide(){
 if(menu.style.display==='none'||!begun)return;
 $('eyebrow').textContent='Paused   /   '+Math.round(fps)+' fps   /   '+(distance/1000).toFixed(1)+' km';
 const el=$('quickGuide');el.replaceChildren();
 const row=(ids,action)=>{
  const b=document.createElement('b'),s=document.createElement('span');
  b.textContent=ids.split(' ').map(id=>id==='mouse'?'Mouse':bindText(id)).join('  /  ');
  s.textContent=action;el.append(b,s);
 };
 if(riding){
  row('forward back','Pedal / brake');row('left right','Steer');row('jump','Jump');row('mouse','Pitch and steer in the air');row('bike','Dismount or bail out');row('lights','Headlight');
 }else if(mode==='walk'){
  row('forward left back right','Move');row('sprint jump','Sprint / jump');row('loot board','Salvage / board');row('bike dive','Bicycle / dive');
 }else if(mode==='landed'){
  row('board land','Step outside / take off');
 }else{
  row(invertPitch?'pitchDown pitchUp':'pitchUp pitchDown','Pitch up / down');row('turnLeft turnRight','Bank left / right');
  row('boost brake','Thrust / airbrake');row('land cockpit','Land / cockpit');
 }
 row('map journal','Map / journal');row('photo','Photo mode');
 if(mode==='flight'){
  const hint=document.createElement('em');hint.textContent='Stalling? Ease off pitch, level the wings and add thrust. Pull up gently as speed returns.';el.append(hint);
 }
}
function start(){
 if(crashed)reset(guideOn&&!progress.claimed.lumen);
 keys={};last=0;lastPanel=-Infinity;active=true;begun=true;menu.style.display='none';
 syncSession();cgPlay(true);audio();
 if(mode==='walk'&&document.pointerLockElement!==c)tryPointerLock();
}document.querySelector('#start').onclick=start;document.querySelector('#retry').onclick=start;
function reset(atValley=false){forgetLocation();airReset();elapsedTour=0;guideDepart=false;guidePanel('','',null);$('routeToast').style.opacity='0';ride.impact=0;messageUntil=0;tumble=null;riding=false;bikeSpeed=0;wildlifeKey="";wildlifeGroups=[];wildlifeQueue=[];wildlifePos.clear();wildlifeSeen.clear();birdFlocks.clear();fishGround.clear();wildlifeAltitude={x:Infinity,z:Infinity,t:-Infinity,y:0};wildlifeLast=0;if(photo)exitPhoto();swim=null;if(swimMesh){gl.deleteBuffer(swimMesh.b);swimMesh=null;swimMeshKey="";}expDistancePos=null;wasMach=false;keys={};walkVX=walkVZ=walkBob=walkSway=jumpHeight=jumpVelocity=landingBob=0;jumpQueued=false;if(document.pointerLockElement===c)document.exitPointerLock?.();mode="flight";windX=windY=windZ=0;park=null;landing=null;launch=null;clearGroundScenery();cameraLift=0;boostFX=0;speedFX=0;viewFocal=1.25;groundZoom=0;crashed=false;yawRate=pitchRate=0;document.querySelector('#crash').style.display='none';let spawn=atValley?valleySpawn():randomSpawn();pos=spawn.p;yaw=spawn.heading;pitch=roll=0;clearTerrain();for(let m of detailCache.values())gl.deleteBuffer(m.b);detailCache.clear();speed=target=85;distance=0}window.onkeydown=e=>{if(expUI){
  if(e.code==='Escape'){e.preventDefault();closeExp()}
  else if(e.target?.tagName!=='INPUT'&&!e.repeat&&(matches('journal',e.code)||matches('map',e.code))){
   e.preventDefault();const page=matches('map',e.code)?'map':'journal';
   if(page===expPage)closeExp();else{expPage=page;renderExp()}
  }
  return;
 }if($('settings').style.display==='grid'){keys={};if(!editing&&e.code==='Escape')cancelSettings();else captureBinding(e);return}keys[e.code]=true;if(active&&Object.values(bindings).some(a=>a.includes(e.code)))e.preventDefault();if(e.repeat)return;if(active&&!photo&&matches('dismiss',e.code)&&guideOn){changeGuide(false);return;}
 if(active&&matches('photo',e.code)){enterPhoto();return;}if(photo){if(e.code==='Escape')exitPhoto();else if(matches('capture',e.code))shot=true;return;}if(active&&matches('map',e.code)){openExp('map');return;}if(active&&matches('journal',e.code)){openExp('journal');return;}if(active&&matches('capture',e.code)){shot=true;return;}if(active&&matches('cockpit',e.code)){cockpit=!cockpit;return;}if(active&&matches('dive',e.code)){toggleSwim();return;}if(active&&mode==="walk"&&matches("zoomReset",e.code))groundZoom=0;if(e.code==='Escape'&&!crashed&&begun){if(document.pointerLockElement===c)document.exitPointerLock?.();active=!active;keys={};last=0;menu.style.display=active?'none':'grid';mouse=[0,0];syncSession();cgPlay(active);if(active)audio();else{updateQuickGuide();updateEnvAudio();}}if((active||crashed)&&matches("respawn",e.code)){reset();start();}if(active&&matches("land",e.code))landRequest();if(active&&matches("board",e.code)){board();return;}if(active&&riding&&matches('jump',e.code)){queueBikeJump();return;}if(active&&matches('lights',e.code)){toggleLights();return;}if(active&&matches("bike",e.code)){toggleBike();return;}if(active&&matches("loot",e.code))lootTown();if(active&&!tumble&&!swim&&mode==='walk'&&matches("jump",e.code))jumpQueued=true};window.onkeyup=e=>keys[e.code]=false;window.onblur=()=>{if(photo)exitPhoto();keys={};mouse=[0,0];active=false;syncSession();if(gain&&ac)targetAudio(gain.gain,0,.12);cgPlay(false);updateEnvAudio();if(!crashed&&!expUI&&$('settings').style.display!=='grid'){menu.style.display='grid';updateQuickGuide();}};c.onmousemove=e=>{mouse=[(e.clientX/innerWidth-.5)*2,(e.clientY/innerHeight-.5)*2]};c.onmouseleave=()=>mouse=[0,0];const ship=[];
const detailCache=new Map(),DETAIL=480;
// The same botanical profile is used for airborne and walking meshes.
// Tiers add secondary limbs and sprays without changing the main trunk.
// Generated by tools/art/import-models.py; five integers: xyz / 10000, atlas UV pixels.
const importedModelMeshes={};
const importedHeroCounts={};
// Main renderer only. Packed little-endian signed 16-bit hero scenery coordinates.
const heroModelData={};
const heroModelMeshes=Object.fromEntries(Object.entries(heroModelData).map(([id,s])=>{const a=atob(s),out=new Int16Array(a.length/2);for(let i=0;i<out.length;i++)out[i]=a.charCodeAt(i*2)|(a.charCodeAt(i*2+1)<<8);return [id,out];}));
// Static imported meshes share the existing six-float scenery vertex stream.
// Generated coordinates have unit height, centred X/Z, and ground-level Y.
function emitImportedModel(arr,id,x,y,z,height,phase,shade=.5,groundOffset=0,widthFactor=1){
 const a=Object.prototype.hasOwnProperty.call(importedModelMeshes,id)?importedModelMeshes[id]:null;
 return emitPackedTree(arr,a,x,y,z,height,phase,shade,groundOffset,widthFactor);
}
function emitPackedTree(arr,a,x,y,z,height,phase,shade=.5,groundOffset=0,widthFactor=1){
 if(!a||!Number.isFinite(height)||height<=0)return false;
 const cs=Math.cos(phase),sn=Math.sin(phase),color=28+Math.max(.02,Math.min(.98,shade));
 for(let i=0;i<a.length;i+=5){
  const X=a[i]*.0001*height*widthFactor,Y=(a[i+1]*.0001-groundOffset)*height,Z=a[i+2]*.0001*height*widthFactor;
  arr.push(x+X*cs-Z*sn,y+Y,z+X*sn+Z*cs,color,2+a[i+3]+.125,2+a[i+4]+.125);
 }
 return true;
}
const woodlandStyles=[
 {width:1,stretch:1,lean:1,foliage:null,bark:null},
 {width:.82,stretch:1.13,lean:.50,foliage:[.125,.30,.20],bark:[.37,.22,.14]}, // tall conifers
 {width:1.15,stretch:1.07,lean:1.15,foliage:[.155,.43,.20],bark:[.32,.25,.16]}, // rainforest
 {width:.79,stretch:1.11,lean:.66,foliage:[.42,.55,.22],bark:[.69,.64,.51]}, // aspen/birch
 {width:1.16,stretch:.87,lean:1.48,foliage:[.42,.44,.19],bark:[.42,.30,.18]}, // savanna scrub
 {width:.93,stretch:1.08,lean:1.10,foliage:[.23,.38,.205],bark:[.32,.25,.17]}, // floodplain canopy
 {width:.77,stretch:1.14,lean:.60,foliage:[.33,.53,.18],bark:[.43,.41,.21]}, // bamboo
 {width:.87,stretch:.91,lean:1.67,foliage:[.20,.38,.24],bark:[.39,.29,.22]}, // windswept coast
 {width:.87,stretch:1.16,lean:.58,foliage:[.81,.52,.13],bark:[.68,.62,.49]}, // golden aspen
 {width:.79,stretch:1.17,lean:.42,foliage:[.12,.31,.18],bark:[.40,.205,.132]}, // redwoods
 {width:1.03,stretch:1.05,lean:1.10,foliage:[.21,.47,.22],bark:[.44,.335,.235]} // palms
];
const woodlandStyleByBiome=new Uint8Array(104);
for(const [style,ids] of [
 [1,[11,30,71,84,98]],[2,[33,48,66,86,93,102]],[3,[67,90]],
 [4,[17,72]],[5,[13,32,60,64,69,91,97]],[6,[73]],
 [7,[24,59,81]],[8,[99]],[9,[82]],[10,[4,25,51,57]]
])for(const k of ids)woodlandStyleByBiome[k]=style;
function woodlandStyle(k){return woodlandStyles[woodlandStyleByBiome[k]||0]}
// One replacement slot per distinct procedural tree shape/material family.
 // Biome palette/shape variants which produce identical tree families share
 // a slot; mixed forest retains separate conifer and broadleaf choices.
const treeAssetSlots=[
 {id:'tree-fir',title:'Alpine fir',biome:11},
 {id:'tree-broadleaf',title:'Broadleaf',biome:18},
 {id:'tree-aspen',title:'Aspen / birch',biome:67},
 {id:'tree-golden-aspen',title:'Golden aspen',biome:99},
 {id:'tree-redwood',title:'Redwood',biome:82},
 {id:'tree-rainforest',title:'Rainforest canopy',biome:33},
 {id:'tree-rainforest-conifer',title:'Rainforest conifer',biome:48},
 {id:'tree-mixed-conifer',title:'Mixed-forest conifer',biome:1},
 {id:'tree-savanna',title:'Savanna scrub tree',biome:17},
 {id:'tree-floodplain',title:'Floodplain tree',biome:13},
 {id:'tree-swamp',title:'Swamp tree',biome:69},
 {id:'tree-bamboo',title:'Bamboo grove tree',biome:73},
 {id:'tree-coastal',title:'Windswept coastal tree',biome:24},
 {id:'tree-palm',title:'Palm',biome:25}
];
function woodlandIsFir(k,choice){return [11,30,71,82,84,98].includes(k)||([1,48,66,86,102].includes(k)&&choice<.61)}
function treeAssetSlot(k,fir){
 const style=woodlandStyleByBiome[k]||0;
 switch(style){
  case 1:return 'tree-fir';
  case 2:return fir?'tree-rainforest-conifer':'tree-rainforest';
  case 3:return 'tree-aspen';
  case 4:return 'tree-savanna';
  case 5:return k===69||k===97?'tree-swamp':'tree-floodplain';
  case 6:return 'tree-bamboo';
  case 7:return 'tree-coastal';
  case 8:return 'tree-golden-aspen';
  case 9:return 'tree-redwood';
  case 10:return 'tree-palm';
  default:return fir?'tree-mixed-conifer':'tree-broadleaf';
 }
}
// A bare slot name is a near model and can also be used for flight if it
// stays within the flight budget. Optional -near and -flight files allow
// distinct geometry. Distant silhouettes and Low remain procedural.
function treeAssetCandidates(slot,tier){
 return tier>=2?[slot+'-near',slot]:tier>=0?[slot+'-flight',slot]:[];
}
function treeReplacementModel(slot,tier,models=importedModelMeshes){
 const max=tier>=2?512:48;
 for(const id of treeAssetCandidates(slot,tier))if(Object.prototype.hasOwnProperty.call(models,id)&&models[id].length>0&&models[id].length/15<=max)return id;
 return null;
}
// A tree's age/exposure creates four recognizable growth forms within each
// family, not four unrelated procedural species. The same seed determines
// its dimensions, crown spacing and tint at every LOD; only tessellation changes.
// [width, height, lean, crown lift, crown depth, spread, fir taper, asymmetry,
//  foliage light, foliage warmth, bark light]
const woodlandGrowthForms=[
 {name:'slender',width:.84,height:1.06,lean:.68,lift:.035,depth:.91,spread:.91,taper:.74,asym:.065,light:.96,warm:-.07,bark:1.05},
 {name:'spreading',width:1.15,height:.95,lean:.93,lift:-.032,depth:1.04,spread:1.08,taper:.49,asym:.085,light:1.06,warm:.035,bark:.98},
 {name:'weathered',width:1.02,height:.98,lean:1.68,lift:.005,depth:.96,spread:1.01,taper:.61,asym:.20,light:.90,warm:.075,bark:.88},
 {name:'full-crowned',width:1.03,height:1.02,lean:1.12,lift:-.013,depth:1.15,spread:.97,taper:.59,asym:.13,light:1.02,warm:-.025,bark:1.04}
];
// Family-specific canopy character: distinct profiles remain recognizable
// even when the individual seed picks the same growth form.
const woodlandCrownFamilies={
 'tree-fir':{lift:0,depth:1,spread:1,taper:.05,bend:.81},
 'tree-broadleaf':{lift:0,depth:1,spread:1,taper:0,bend:1},
 'tree-aspen':{lift:.03,depth:1.12,spread:.86,taper:0,bend:.8},
 'tree-golden-aspen':{lift:.017,depth:1.03,spread:.98,taper:0,bend:.8},
 'tree-redwood':{lift:.027,depth:1.02,spread:.83,taper:.06,bend:.62},
 'tree-rainforest':{lift:.045,depth:.85,spread:1.04,taper:0,bend:.87},
 'tree-rainforest-conifer':{lift:.026,depth:1,spread:1.08,taper:-.10,bend:.96},
 'tree-mixed-conifer':{lift:.012,depth:1,spread:1,taper:-.035,bend:1},
 'tree-savanna':{lift:.005,depth:.80,spread:1.02,taper:0,bend:1.26},
 'tree-floodplain':{lift:-.025,depth:.95,spread:1.06,taper:0,bend:1.12},
 'tree-swamp':{lift:-.018,depth:1.03,spread:.94,taper:0,bend:1.32},
 'tree-bamboo':{lift:.035,depth:1.06,spread:.76,taper:0,bend:1.14},
 'tree-coastal':{lift:-.025,depth:.86,spread:1.04,taper:0,bend:1.50},
 'tree-palm':{lift:0,depth:1,spread:1,taper:0,bend:1.04}
};
const woodlandGrowthByFamily=Object.fromEntries(Object.entries(woodlandCrownFamilies).map(([id,family])=>[id,
 woodlandGrowthForms.map(form=>({...form,lift:form.lift+family.lift,depth:form.depth*family.depth,
  spread:form.spread*family.spread,taper:Math.min(.82,Math.max(.40,form.taper+family.taper)),
  lean:form.lean*family.bend}))]));
function woodlandGrowth(k,seed,fir){
 return woodlandGrowthByFamily[treeAssetSlot(k,fir)][Math.min(3,Math.floor(hash(seed,651)*4))];
}
function woodlandDimensions(style,rand,growth){
 return {width:style.width*(.88+.24*rand(310))*growth.width,
         height:style.stretch*(.92+.16*rand(311))*growth.height};
}
// High-detail meshes are never embedded in the scenery worker. Workers
// get only the small count map and retain the ordinary mesh as fallback.
function treeHeroModel(slot,counts=typeof importedHeroCounts==='undefined'?{}:importedHeroCounts){
 const id=slot+'-hero',n=counts[id];
 return Number.isInteger(n)&&n>0&&n<=20000?id:null;
}
function treeHeroDescriptor(x,y,z,h,k,seed,tier){
 if(tier<2)return null;
 const rand=i=>hash(seed,i+271),style=woodlandStyle(k),fir=woodlandIsFir(k,rand(2));
 const id=treeHeroModel(treeAssetSlot(k,fir));
 if(!id)return null;
 const growth=woodlandGrowth(k,seed,fir),{width,height}=woodlandDimensions(style,rand,growth);
 const sun=(.86+.23*rand(3))*(.5+.5*growth.light);
 return {id,x,y,z,height:h*height,phase:6.2831853*rand(1),shade:.5+(sun-1)*.65,width:width/height,triangles:importedHeroCounts[id]};
}
function woodlandTree(arr,x,y,z,h,k,seed,tier,imported=false){
 const rand=i=>hash(seed,i+271),pi2=6.2831853,phase=pi2*rand(1),style=woodlandStyle(k);
 const palm=[4,25,51,57].includes(k),pale=[67,90,99].includes(k);
 const fir=woodlandIsFir(k,rand(2));
 const flat=k===17||k===72,swamp=k===69||k===97;
 // Use the same growth variation for authored assets and their procedural
 // fallback; retain the root anchor, trunk thickness and material IDs.
 const growth=woodlandGrowth(k,seed,fir),dims=woodlandDimensions(style,rand,growth);
 const widthScale=dims.width,heightScale=dims.height;
 const rawBark=style.bark||(pale?[.69,.64,.51]:k===82?[.40,.205,.132]:palm?[.44,.335,.235]:[.325,.234,.169]);
 const bark=rawBark.map(v=>Math.min(.98,v*growth.bark));
 const foliage=style.foliage||(k===99?[.82,.53,.103]:pale?[.36,.54,.175]:palm?[.19,.48,.228]:
  fir?[.106,.302,.222]:flat?[.40,.46,.163]:swamp?[.21,.37,.205]:[.212,.427,.166]);
 const sun=.86+.23*rand(3),assetSun=sun*(.5+.5*growth.light),warm=rand(4)-.5+growth.warm;
 const leaf=[foliage[0]*(1+warm*.39)*growth.light,foliage[1]*(.88+.22*rand(319))*growth.light,foliage[2]*(1-warm*.31)*growth.light];
 // Atlas readiness is forwarded by the streaming worker. Replacing a
 // species changes only its visual mesh; deterministic positions, height
 // variation, ground support and the underlying colliders stay unchanged.
 if(imported&&tier>=0){
  const replacement=treeReplacementModel(treeAssetSlot(k,fir),tier);
  if(replacement&&emitImportedModel(arr,replacement,x,y,z,h*heightScale,phase,.5+(assetSun-1)*.65,.045,widthScale/heightScale))return;
 }
 // Red offsets are material IDs for bark, foliage and perforated leaf sprays.
 const paint=(c,f,tag)=>[tag+Math.min(.99,c[0]*f),Math.min(.99,c[1]*f),Math.min(.99,c[2]*f)];
 const green=(f,spray=false)=>paint(leaf,f*sun,spray?12:10);
 const pt=(a,r,t)=>[x+h*r*Math.cos(a),y+h*t*heightScale,z+h*r*Math.sin(a)];
 const ringPoint=(p,a,r,dy)=>[p[0]+h*r*Math.cos(a),p[1]+h*dy*heightScale,p[2]+h*r*Math.sin(a)];
 const emit=(a,b,c,col)=>tri(arr,a,b,c,col);
 function wood(a,b,r,R,n,gain=1){
  let v=ringPoint(a,phase,r,0),w=ringPoint(b,phase,R,0);
  for(let i=1;i<=n;i++){
   const u=phase+i*pi2/n,A=ringPoint(a,u,r,0),B=ringPoint(b,u,R,0);
   const c=paint(bark,gain*(.79+.22*Math.cos(u-.74)+.12*rand(31+i)),8);
   emit(v,A,w,c);if(R)emit(w,A,B,c);v=A;w=B;
  }
 }
 // Leaves remain opaque depth-tested cutouts. Pack corner UVs into the
 // otherwise unused integer part of G/B for tag 12, so vertex stride and
 // worker mesh formats stay identical.
 function leafTri(a,b,c,gain,uvA,uvB,uvC){
  const col=green(gain,true);
  const tag=(uv)=>[col[0],col[1]+2+uv[0]*8,col[2]+2+uv[1]*8];
  arr.push(...a,...tag(uvA),...b,...tag(uvB),...c,...tag(uvC));
 }
 function spray(base,a,len,w,rise,gain){
  const tip=ringPoint(base,a,len,rise),mid=ringPoint(base,a,len*.5,rise*.55);
  const L=ringPoint(mid,a-1.570796,w,0),R=ringPoint(mid,a+1.570796,w,0);
  leafTri(base,L,tip,gain,[.5,0],[0,.5],[.5,1]);
  leafTri(base,tip,R,gain*.91,[.5,0],[.5,1],[1,.5]);
 }
 // Orient tapered limb rings perpendicular to the branch axis rather than
 // using horizontal trunk rings. Terminating limbs need only three faces.
 function limb(a,b,r,R,gain){
  const d=b.map((v,i)=>v-a[i]),n=Math.hypot(...d)||1,D=d.map(v=>v/n);
  const horiz=Math.hypot(D[0],D[2]);
  const U=horiz>.001?[-D[2]/horiz,0,D[0]/horiz]:[1,0,0];
  const V=[D[1]*U[2]-D[2]*U[1],D[2]*U[0]-D[0]*U[2],D[0]*U[1]-D[1]*U[0]];
  const point=(p,q,r)=>p.map((v,i)=>v+h*r*(U[i]*Math.cos(q)+V[i]*Math.sin(q)));
  for(let i=0;i<3;i++){
   const q=i*pi2/3,Q=(i+1)*pi2/3,A=point(a,q,r),B=point(a,Q,r);
   const C=R?point(b,q,R):b,E=R?point(b,Q,R):b;
   const col=paint(bark,gain*(.77+.12*i),8);
   emit(A,B,C,col);if(R)emit(B,E,C,col);
  }
 }
 // Deterministic binary branching, depth one on Balanced and a second
 // fork on some Ultra broadleaf limbs. Bounded by the nearby mesh tier.
 function growBranch(a,b,r,angle,len,depth,key,gain){
  limb(a,b,r,depth?r*.46:0,.88);
  if(!depth){
   const reach=len*(.90+.30*rand(key+1800));
   spray(b,angle,reach,reach*.36,.04+reach*.16,gain);
   return;
  }
  for(const side of [-1,1]){
   const q=angle+side*(.53+.34*rand(key+1900+side));
   const tip=ringPoint(b,q,len*(.78+.22*rand(key+2001+side)),.025+.045*rand(key+2010+side));
   growBranch(b,tip,r*.49,q,len*.61,depth-1,key*2+(side+1)/2+3,gain*(.90+.13*rand(key+2100+side)));
  }
 }
 const thickness=palm?.023:pale?.027:k===82?.046:.035;
 const lean=(palm?.116:.028*rand(8))*style.lean*growth.lean,top=(palm?.78:fir?.94:.68)+growth.lift*.45;
 // The canopy leans toward a deterministic wind-facing sector. This is
 // applied only to the outer foliage and branches, never the rooted stem.
 const wind=phase+pi2*rand(620);
 const crownRadius=(angle,r)=>r*(1+growth.asym*(.74*Math.cos(angle-wind)+.26*Math.cos(2*(angle-wind))));
 const coniferHeight=u=>.225+.57*u+growth.lift*(1-u);
 const coniferWidth=u=>1-growth.taper*u;
 const crownLevel=(flat?.695:swamp?.60:.605)+growth.lift;
 const stem=t=>pt(phase,lean*(t/top)**2,t);
 // Three crossed, opaque silhouette cards for far-away trees. No texture
 // lookups, alpha sorting or camera-dependent orientation. Use the same seed,
 // crown palette and dimensions as the nearby mesh.
 if(tier===-1){
  const crown=(palm?.37:fir?.24:flat?.45:swamp?.22:pale?.24:.32)*widthScale*growth.spread;
  for(let i=0;i<3;i++){
   const a=phase+i*pi2/6,at=(r,t)=>pt(a,r,t),cross=(r,t)=>pt(a+Math.PI,r,t);
   const base=at(.027,-.34),other=cross(.027,-.34),L=at(.019,top),R=cross(.019,top);
   emit(base,other,L,paint(bark,.79,8));emit(other,R,L,paint(bark,.79,8));
   if(fir){
    for(let j=0;j<3;j++){
     const u=j/2,b=coniferHeight(u),w=crown*coniferWidth(u),tip=stem(Math.min(1.045,b+(.43-.12*u)*growth.depth));
     emit(at(crownRadius(a,w),b),cross(crownRadius(a+Math.PI,w),b),tip,green(.84+.16*u));
    }
   }else if(palm){
    const mid=stem(top);
    emit(at(crownRadius(a,crown),top-.13*growth.depth),cross(crownRadius(a+Math.PI,crown),top-.13*growth.depth),mid,green(.87));
    emit(at(crown*.67,top+.065*growth.depth),cross(crown*.67,top+.065*growth.depth),stem(top+.13*growth.depth),green(1.08));
   }else{
    const t=crownLevel+.035,bottom=stem(t-(flat?.12:.25)*growth.depth),peak=stem(t+(flat?.14:.30)*growth.depth),l=at(crownRadius(a,crown),t),r=cross(crownRadius(a+Math.PI,crown),t);
    emit(bottom,l,r,green(.73));emit(l,peak,r,green(1.05));
   }
  }
  return;
 }
 const sides=[3,4,6,9][tier];
 if(tier>=2){
  wood(stem(-.055),stem(.09),thickness*1.65,thickness,sides,.80);
  wood(stem(.09),stem(.43),thickness,thickness*.78,sides);
  wood(stem(.43),stem(top),thickness*.78,thickness*(palm?.63:.25),sides,.88);
  if(tier===3)for(let i=0;i<5;i++){
   const a=phase+i*1.257,tip=pt(a,.085+.034*rand(14+i),-.027);
   const root=stem(.076+.051*rand(i+20)),l=pt(a-.64,.046,-.015),r=pt(a+.64,.046,-.015);
   emit(root,l,tip,paint(bark,.79,8));emit(root,tip,r,paint(bark,.58,8));
  }
 }else wood(stem(-.065),stem(top),thickness*1.25,thickness*.45,sides);
 if(palm){
  const base=stem(top),count=[6,8,10,13][tier];
  for(let i=0;i<count;i++){
   const a=phase+i*2.39996,len=crownRadius(a,(.29+.17*rand(50+i))*widthScale*growth.spread),up=(.075+.12*rand(67+i))*growth.depth;
   const ridge=ringPoint(base,a,len*.48,up),end=ringPoint(base,a,len,up-(.29*rand(81+i)+.046)*growth.depth);
   for(let side of [-1,1]){
    const edge=ringPoint(ridge,a+side*1.571,.048*growth.depth,-.034);
    emit(base,ridge,edge,green(.93+.15*side));
    if(tier>=2)leafTri(edge,ridge,end,.93+.15*side,[0,.5],[.5,0],[.5,1]);
    else emit(edge,ridge,end,green(.81+.15*side));
    if(tier===3)for(let j=1;j<=4;j++){
     const mid=ridge.map((v,d)=>v+(end[d]-v)*j*.18);
     leafTri(mid,ringPoint(mid,a+side*.99,.093-j*.008,-.067),ringPoint(mid,a,.037,-.009),.95+.24*rand(i*6+j),[.5,0],[0,.5],[.5,1]);
    }
   }
  }
 }else if(fir){
  const bands=[3,3,5,6][tier],N=[5,7,9,12][tier],wide=(.208+.062*rand(53))*widthScale*growth.spread;
  for(let j=0;j<bands;j++){
   const u=j/(bands-1),t=coniferHeight(u),r=wide*coniferWidth(u);
   const tip=stem(Math.min(1.045,t+(.21+.22*(1-u))*growth.depth)),base=stem(t),core=stem(t+.039);
   let last;
   for(let i=0;i<=N;i++){
    const a=phase+j*.86+i*pi2/N,id=100+j*41+i%N;
    const b=ringPoint(base,a,crownRadius(a,r*(.78+.31*rand(id))),(.085*rand(id+19)-.039)*growth.depth);
    if(last){
     const gain=.78+.29*u+.15*Math.cos(a)+.092*rand(id);
     emit(tip,last,b,green(gain));
     if(tier>=1)emit(core,b,last,green(gain*.65));
     if(tier>=2&&((i===Math.floor(N*.4))||(tier===3&&i===Math.floor(N*.85)))){
      const dir=a-.31*pi2/N,tip=ringPoint(base,dir,crownRadius(dir,r*.73),-.055*growth.depth);
      growBranch(stem(t+.075),tip,.010*(1-.45*u),dir,r*.34*growth.spread,1,300+j*41+i,gain*1.02);
     }
    }
    last=b;
   }
  }
 }else{
  const count=[1,3,5,7][tier],N=[6,5,6,7][tier],width=(flat?.46:swamp?.20:pale?.235:.32)*widthScale*growth.spread;
  for(let j=0;j<count;j++){
   const a=phase+j*2.39996,t=crownLevel;
   const d=j?crownRadius(a,width*(.49+.18*rand(54+j))):0;
   const base=pt(a,d,t+(j?.12*rand(90+j):.128)*growth.depth);
   const r=width*(count===1?1:j?.53+.149*rand(63+j):.76);
   const tall=(flat?.126:swamp?.315:.234)*(j?.74+.34*rand(70+j):1.12)*growth.depth;
   if(tier>=2&&j){
    // The lower branch forks outward just beneath its crown. The second
    // recursive level is confined to alternating Ultra boughs.
    const fork=ringPoint(base,a,r*.14,-tall*.51);
    growBranch(stem(.288+.15*rand(j+81)),fork,.017,a,r*.55,tier===3&&j%2===1?2:1,500+j*17,1.04);
   }
   const hull=tier>=2?r*.85:r;
   const peak=ringPoint(base,a,hull*.16,tall),bottom=ringPoint(base,a,0,-tall*.61);
   let prev,upper;
   for(let i=0;i<=N;i++){
    const angle=a+pi2*i/N,id=120+j*31+i%N;
    const b=ringPoint(base,angle,crownRadius(angle,hull*(.82+.32*rand(id))),(.21*rand(id+9)-.14)*tall);
    const c=ringPoint(base,angle+.24,crownRadius(angle+.24,hull*.77),tall*(.45+.27*rand(id+17)));
    if(prev){
     const gain=.83+.18*Math.cos(angle-.47)+.19*rand(id)+(j===0?.13:0);
     emit(prev,b,bottom,green(gain*.62));
     if(tier>=2){
      if(tier===3){
       emit(prev,b,upper,green(gain));emit(upper,b,c,green(gain*1.09));emit(upper,c,peak,green(gain*1.24));
      }else emit(prev,b,peak,green(gain*1.07));
      if(tier===3||tier===2){
       const edge=ringPoint(base,angle-.37,crownRadius(angle-.37,r*(1+.20*rand(id))),tall*(rand(id+11)-.36));
       // Cutout outer foliage, with an opaque inner crown for distant fullness.
       leafTri(prev,b,edge,gain*.94,[0,.5],[.5,0],[.5,1]);

      }
     }else emit(prev,b,peak,green(gain*1.07));
    }
    prev=b;upper=c;
   }
  }
 }
}
// Decide whether this deterministic cell can contain a tree before doing
// expensive height, bank and water checks for a distant-only tile.
const detailTreeBiomes=new Set([1,4,8,11,13,17,18,24,25,30,32,33,43,48,51,59,60,66,67,69,71,73,82,84,86,90,91,93,97,99,102]);
const detailDenseTrees=new Set([1,30,33,48,66,67,69,71,73,82,84,86,90,91,93,97,99,102]);
function detailTreeCandidate(k,chance){
 return detailTreeBiomes.has(k)&&chance<(detailDenseTrees.has(k)?.94:k===17?.18:k===25?.14:.36);
}
function detailTile(ix,iz,distant=false){let arr=[];const x0=ix*DETAIL,z0=iz*DETAIL,groundCache=new Map(),wetCache=new Map();function wetVertex(x,z){let key=x+","+z;if(!wetCache.has(key))wetCache.set(key,waterAt(x,z)>.5||ground(x,z)<=0?1:0);return wetCache.get(key)}function ground(x,z){let k=x+","+z;if(groundCache.has(k))return groundCache.get(k);let h=Math.max(0,height(x,z));groundCache.set(k,h);return h;}
function cone(x,y,z,r,h,col,n=6){let top=[x,y+h,z];for(let i=0;i<n;i++){let a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;tri(arr,[x+r*Math.cos(a),y,z+r*Math.sin(a)],[x+r*Math.cos(b),y,z+r*Math.sin(b)],top,col.map(v=>v*(.78+.22*(i%3)/2)))}}
function rock(x,y,z,r,h,col,k=0){
 const shape=geologyStyle(k).form,seed=Math.floor(hash(Math.floor(x),Math.floor(z))*1e6),q=sceneryRockProfile(seed,shape);
 if(cfg.quality===0||q.variant===0){
  // Keep the cheapest six-triangle proxy on Low and some rounder rocks.
  const pts=Array.from({length:6},(_,i)=>{
   const a=q.phase+i*Math.PI/3,rr=.83+.17*hash(seed+i,856);
   return [x+r*rr*Math.cos(a),y,z+r*rr*Math.sin(a)];
  });
  const peak=[x+r*q.dx,y+h,z+r*q.dz];
  for(let i=0;i<6;i++)tri(arr,pts[i],pts[(i+1)%6],peak,col.map(v=>v*(.73+.27*hash(seed+i,857))));
  return;
 }
 // Two offset ridge points split the old cone silhouette into a broad
 // broken slab / crag, with the same six triangles and no footprint growth.
 const pts=Array.from({length:4},(_,i)=>{
  const a=q.phase+i*Math.PI/2+.29,rr=.90+.10*hash(seed+i,858);
  return [x+r*rr*Math.cos(a),y,z+r*rr*Math.sin(a)];
 });
 const rx=Math.cos(q.phase)*r*q.cap*.66,rz=Math.sin(q.phase)*r*q.cap*.66;
 const A=[x-rx+r*q.dx*.3,y+h*q.ledge,z-rz+r*q.dz*.3],B=[x+rx+r*q.dx*.4,y+h,z+rz+r*q.dz*.4];
 const c=i=>col.map(v=>v*(.72+.26*hash(seed+i,859)));
 tri(arr,pts[0],pts[1],B,c(0));tri(arr,pts[1],pts[2],A,c(1));tri(arr,pts[1],A,B,c(2));
 tri(arr,pts[2],pts[3],A,c(3));tri(arr,pts[3],pts[0],B,c(4));tri(arr,pts[3],B,A,c(5));
}
function scrub(x,y,z,r,h,k){
 const col=groundCoverStyle(k).shrub,seed=Math.floor(hash(Math.floor(x),Math.floor(z))*1e6),phase=hash(seed,871)*6.2831853;
 const shape=Math.floor(hash(seed,872)*3),top=[x+r*.14*Math.cos(phase),y+h*[.72,.93,1][shape],z+r*.14*Math.sin(phase)];
 const pts=Array.from({length:5},(_,i)=>{const a=phase+i*2*Math.PI/5,rr=r*(.70+.30*hash(seed+i,873));return [x+rr*Math.cos(a),y+h*.16*hash(seed+i,874),z+rr*Math.sin(a)]});
 for(let i=0;i<5;i++)tri(arr,pts[i],pts[(i+1)%5],top,col.map(v=>v*(.73+.34*hash(seed+i,875))));
}
function box(x,y,z,sx,sy,sz,col){let p=[[x-sx,y,z-sz],[x+sx,y,z-sz],[x+sx,y,z+sz],[x-sx,y,z+sz],[x-sx,y+sy,z-sz],[x+sx,y+sy,z-sz],[x+sx,y+sy,z+sz],[x-sx,y+sy,z+sz]],faces=[[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]];for(let f of faces){tri(arr,p[f[0]],p[f[1]],p[f[2]],col);tri(arr,p[f[0]],p[f[2]],p[f[3]],col)}}
function hoodoo(x,y,z,r,h,col,k){for(let n=0;n<3;n++)rock(x,y+h*n*.22,z,r*(1-.18*n),h*.28,col.map(v=>v*(1+.05*n)),k);rock(x,y+h*.72,z,r*.85,h*.18,col.map(v=>v*1.08),k);}
function mushroom(x,y,z,r,h){cone(x,y,z,r*.16,h*.72,[.76,.68,.57],6);for(let i=0;i<8;i++){let a=i*Math.PI/4,b=(i+1)*Math.PI/4;tri(arr,[x,y+h,z],[x+Math.cos(a)*r,y+h*.84,z+Math.sin(a)*r],[x+Math.cos(b)*r,y+h*.84,z+Math.sin(b)*r],[.67,.24,.58])}}
const grove=lumenRange(x0+240,z0+240)<2850;let grid=(grove?[0,8,18,22]:[0,4,7,11])[cfg.density]||4;for(let j=0;j<grid;j++)for(let i=0;i<grid;i++){
let gx=ix*grid+i,gz=iz*grid+j,x=x0+(i+.12+.76*hash(gx+98,gz))*DETAIL/grid,z=z0+(j+.12+.76*hash(gx,gz+81))*DETAIL/grid;if(hash(gx+913,gz-721) > (grove?.075+(cfg.quality>0?.78:.68)*lumenForestCover(x,z):.28+.65*noise(x/850,z/850)**2))continue;let mx=biomeMix(x,z),pick=hash(gx+100,gz-25),k=mx[0];for(let q=0;q<mx[1].length;q++){pick-=mx[2][q];if(pick<=0){k=mx[1][q];break}}let chance=hash(gx+11,gz-43),treeCandidate=detailTreeCandidate(k,chance);if(distant&&!treeCandidate)continue;let y=height(x,z,mx),h=(7+hash(gx-21,gz+31)*17)*(grove?1.42:1);if(y<4||townClearing(x,z,Math.max(4,h*.34))||!dryFootprint(x,z,Math.max(4,h*.34),mx[0]))continue;let slope=Math.max(Math.abs(height(x+8,z)-y),Math.abs(height(x,z+8)-y));if(slope>(grove?6:13)&&![2,8,20,28,29].includes(k))continue;
let st=SIZE/[20,40,60][cfg.quality],ax=Math.floor(x/st)*st,az=Math.floor(z/st)*st,fx=(x-ax)/st,fz=(z-az)/st;let wa=wetVertex(ax,az),wb=wetVertex(ax+st,az),wc=wetVertex(ax,az+st),wd=wetVertex(ax+st,az+st),wet=fx+fz<=1?wa*(1-fx-fz)+wb*fx+wc*fz:wd*(fx+fz-1)+wc*(1-fx)+wb*(1-fz);if(wet>.08)continue;let A=ground(ax,az),B=ground(ax+st,az),C=ground(ax,az+st),D=ground(ax+st,az+st);y=fx+fz<=1?A+(B-A)*fx+(C-A)*fz:D+(C-D)*(1-fx)+(B-D)*(1-fz);y-=1;
if(treeCandidate&&y<2200){
  woodlandTree(arr,x,y,z,h,grove?lumenTreeSpecies(x,z,y):k,Math.floor(hash(gx-44,gz+31)*1000000),distant?-1:cfg.groundTextures===3&&cfg.density===3?1:0,cfg.quality>0&&cfg.importedAsset===true);
}
else if(distant)continue;
else if(k===19&&chance<.45){for(let q=0;q<3;q++)cone(x+q*2,y,z-q*2,1.2+q*.6,h*(.9+q*.25),[.48,.73,.78],5)}
else if([7,16,29,36,44,52,56].includes(k)&&chance<.22){cone(x,y,z,2+h*.2,h*.9,[.72,.82,.85],5)}
else if([6,26,38,53,61].includes(k)&&chance<.22){box(x,y,z,.7,h*.55,.7,[.24,.39,.19]);box(x+1.7,y+h*.25,z,1.6,.7,.65,[.24,.39,.19]);box(x+3,y+h*.25,z,.65,h*.25,.65,[.24,.39,.19])}
else if(k===21&&chance<.22){mushroom(x,y,z,4+h*.24,4+h*.35)}
else if([2,10,15,28,31,41,45,54,55,61].includes(k)&&chance<.42){hoodoo(x,y,z,1.2+h*.14,5+h*.44,geologyColor(k,palettes[k],.55).map(v=>v*.86),k);}
else if([23,4,11].includes(k)&&chance<.20){rock(x,y,z,2.5+h*.20,h*.35,geologyColor(k,[.20,.22,.24],.55),k);}
else if([6,22,26].includes(k)&&chance<.28){cone(x,y,z,1.4+h*.05,2.8+h*.10,[.38,.48,.18],5)}
else if(chance<.22){let col=geologyColor(k,palettes[k],.52).map(v=>v*.78);rock(x,y,z,2+h*.22,h*.35,col,k)}
else if([5,13,17,1,22,24,32,34,46,47,59,63].includes(k)&&chance<.55){scrub(x,y,z,2.1,3.8,k)}
}
for(let i=0;i<arr.length;i+=6){arr[i]-=x0;arr[i+2]-=z0}return {vertices:new Float32Array(arr),x0,z0,colliders:[]}}
// Maintain a bounded outer ring of cheap tree silhouettes. Extra full
// detail range follows the adaptive LOD headroom; collider reach is separate.
function forestDetailRadius(radius,quality,density,tail){
 return density<2||quality===0?radius:radius+Math.min(radius*.75,quality===2?3000:1800)*(1-tail);
}
function drawDetails(camera,cf,cr,cu,aspect,frameSeconds=.016){
 let kmh=onGround()?0:speed*3.6;
 if(!cfg.density||kmh>=cfg.off||pos[1]>18000+cfg.alt||pos[1]-ground(pos[0],pos[2])>cfg.alt)return;
 let fade=Math.max(0,Math.min(1,(kmh-cfg.cutoff*.8)/(cfg.cutoff*.2))),tail=Math.max(0,Math.min(1,(kmh-cfg.cutoff)/(cfg.off-cfg.cutoff))),radius=(cfg.near*(1-fade)+cfg.far*fade)*1000*(1-tail)*lodAreaMultiplier(cfg.quality,currentLodScale());
 let outer=forestDetailRadius(radius,cfg.quality,cfg.density,tail),ix=Math.floor(pos[0]/DETAIL),iz=Math.floor(pos[2]/DETAIL),range=Math.ceil(outer/DETAIL)+1,near=[],far=[];
 const grounded=groundApproach(),sceneClock=performance.now();
 for(let z=iz-range;z<=iz+range;z++)for(let x=ix-range;x<=ix+range;x++){
  let dx=(x+.5)*DETAIL-pos[0],dz=(z+.5)*DETAIL-pos[2],d=Math.hypot(dx,dz);
  if(d>outer+DETAIL*.71)continue;
  if(grounded&&d<Math.max(DETAIL,groundSceneryReach()+DETAIL*.37))continue;
  let forward=dx*cf[0]+dz*cf[2],side=dx*cr[0]+dz*cr[2];
  if(d>DETAIL*2&&(forward<-DETAIL*2||Math.abs(side)>Math.max(0,forward)*aspect*.85+DETAIL*2))continue;
  (d<=radius+DETAIL*.71?near:far).push({x,z,d});
 }
 near.sort((a,b)=>a.d-b.d);far.sort((a,b)=>a.d-b.d);
 let made=0;
 function render(t,m,bound,mask=0,paired=false){
  m.used=tick;
  if(m.visibleAt===undefined)m.visibleAt=sceneClock;
  const reveal=(paired?1:Math.min(1,(sceneClock-m.visibleAt)/720))*smooth(0,DETAIL*.82,bound+DETAIL*.71-t.d);
  if(reveal<1)gl.uniform1f(u.sceneryReveal,reveal);
  if(mask!==0)gl.uniform1f(u.lodFade,mask);
  draw(m);
  if(mask!==0)gl.uniform1f(u.lodFade,0);
  if(reveal<1)gl.uniform1f(u.sceneryReveal,1);
 }
 for(let t of near){
  let key=t.x+','+t.z,m=detailCache.get(key);
  if(!m&&made<2){requestScene("flight",key,t,null);made++}
  // Keep the proxy while the full detail mesh streams, then crossfade
  // between the two silhouettes with complementary pixel coverage.
  let proxy=detailCache.get('far:'+key);
  if(proxy&&m&&fps>=20&&frameSeconds<=.075){
   if(m.proxyBlendAt===undefined)m.proxyBlendAt=sceneClock;
   let mix=smooth(0,450,sceneClock-m.proxyBlendAt);
   if(mix<1){if(mix>0)render(t,m,outer,mix,true);else m.used=tick;render(t,proxy,outer,mix>0?-mix:0,true);}
   else {m.visibleAt=Math.min(m.visibleAt??sceneClock,sceneClock-720);render(t,m,outer);}
  }else if(m)render(t,m,outer);
  else if(proxy)render(t,proxy,outer);
 }
 // Limit extra tiles and give near/ground work priority. Keep the far ring
 // subordinate to the existing quality settings, including adaptive low mode.
 if(outer>radius){
  const cap=cfg.quality===2?92:56;
  for(let t of far.slice(0,cap)){
   let base=t.x+','+t.z,key='far:'+base,proxy=detailCache.get(key),m=proxy||detailCache.get(base);
   if(!proxy&&made<2){requestScene("distant",key,t,null);made++}
   if(m)render(t,m,outer);
  }
 }
}
// Ground-only scenery is generated per rendered terrain leaf, so bases and collisions
// use precisely the same triangles as the visible ground.
let groundLeaves=new Map(),groundScenery=new Map(),groundColliders=[],gearMesh=null,gearKey="";
const SCENERY_CODE="let seed=83;function hash(x,z){let n=Math.imul(x|0,374761393)+Math.imul(z|0,668265263)+seed|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296}function noise(x,z){let i=Math.floor(x),j=Math.floor(z),a=x-i,b=z-j;a=a*a*(3-2*a);b=b*b*(3-2*b);return (hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b}const names=['ALPINE GIANTS','TEMPERATE FOREST','SANDSTONE CANYONS','VOLCANIC BADLANDS','TROPICAL ARCHIPELAGO','GREAT PLAINS','DUNE SEA','FROZEN TUNDRA','KARST TOWERS','OCEAN ABYSS','RED MESAS','COASTAL FJORDS','SALT FLATS','EMERALD WETLANDS','BASALT PLATEAU','CRIMSON CRATERS','GLACIAL ICE SHEET','ROLLING SAVANNA','LAVENDER HIGHLANDS','CRYSTAL BARRENS','LAVA RIFTS','MUSHROOM BASIN','GOLDEN STEPPE','BLACK SAND COAST','MISTY MOORLANDS','OASIS BASIN','THORN SCRUB','MARBLE UPLANDS','CANYON LABYRINTH','STORM PEAKS','BOREAL TAIGA','BADLANDS','RIVER DELTA','TROPICAL RAINFOREST','LOESS HILLS','COASTAL DUNES','GLACIAL MORAINE','LIMESTONE PAVEMENT','HIGH DESERT','RIFT VALLEY','COASTAL CHALK CLIFFS','TABLE MOUNTAINS','LIMESTONE SINKHOLES','FLOODED KARST','FROST SHATTERED RIDGES','SANDSTONE DOMES','BRAIDED RIVER PLAINS','PAMPAS','CLOUD FOREST','BOULDER FIELDS','CALDERA LAKES','COASTAL LAGOONS','POLAR DESERT','RAIN SHADOW BASIN','SCORIA FIELDS','CUESTA RIDGES','SERRATED ALPINE RANGE','CORAL ATOLLS','LATERITE PLATEAU','HEATHER UPLANDS','MANGROVE COAST','WIND CARVED DESERT','GYPSUM DUNES','GLACIAL OUTWASH','MEANDERING FLOODPLAINS','RIVER GORGES','TEMPERATE RAINFOREST','ASPEN HIGHLANDS','COASTAL PRAIRIE','CYPRESS SWAMPS','GLACIAL LAKE DISTRICT','PINE BARRENS','KOPJE SAVANNA','BAMBOO HILLS','SANDSTONE ESCARPMENTS','ROCKY TIDAL FLATS','PERIGLACIAL STEPPE','VOLCANIC ISLANDS','DUNED GRASSLAND','LIMESTONE VALLEYS','HIMALAYAN MASSIFS','COASTAL SEA STACKS','REDWOOD VALLEYS','SALT CANYONS','ALPINE LAKE BASINS','BLACK BASALT COLUMNS','CLOUD-SWEPT TEPUI','MOSSY LAVA FIELDS','SANDSTONE SLOT CANYONS','SNOWY VOLCANIC RANGE','SILVER BIRCH HILLS','COASTAL MANGROVE ISLANDS','HIGH ANDES STEPPE','TROPICAL LIMESTONE RIDGES','PAINTED BADLANDS','INLAND SALT BASINS','WIND-SCULPTED GRANITE','FLOODED CYPRESS FOREST','GLACIAL CIRQUES','GOLDEN ASPEN CANYONS','CORAL SHELF','DESERT INSELBERGS','EMERALD ESCARPMENTS','ARCTIC FJORD WALLS'];\nconst palettes=[[.40,.43,.46],[.19,.34,.17],[.70,.36,.20],[.23,.21,.20],[.21,.48,.25],[.46,.58,.27],[.78,.57,.30],[.46,.48,.43],[.43,.48,.32],[.07,.23,.32],[.60,.29,.18],[.27,.38,.29],[.84,.82,.72],[.26,.43,.25],[.29,.30,.31],[.51,.26,.21],[.70,.82,.88],[.55,.51,.25],[.45,.40,.49],[.43,.57,.58],[.28,.20,.18],[.40,.34,.27],[.63,.53,.28],[.17,.18,.19],[.32,.39,.27],[.60,.48,.25],[.42,.45,.25],[.68,.68,.62],[.65,.30,.17],[.40,.44,.48],[.20,.32,.24],[.57,.40,.29],[.36,.48,.29],[.15,.35,.20],[.56,.52,.32],[.73,.66,.46],[.45,.48,.47],[.56,.59,.51],[.53,.43,.32],[.48,.43,.30],[0.72, 0.75, 0.68],[0.47, 0.37, 0.26],[0.43, 0.49, 0.34],[0.27, 0.47, 0.38],[0.48, 0.52, 0.55],[0.68, 0.37, 0.22],[0.48, 0.56, 0.4],[0.52, 0.59, 0.34],[0.18, 0.37, 0.24],[0.48, 0.46, 0.4],[0.32, 0.39, 0.32],[0.47, 0.6, 0.43],[0.66, 0.7, 0.7],[0.65, 0.49, 0.3],[0.29, 0.24, 0.21],[0.58, 0.43, 0.29],[0.48, 0.51, 0.54],[0.72, 0.72, 0.5],[0.58, 0.28, 0.17],[0.43, 0.38, 0.42],[0.22, 0.39, 0.24],[0.74, 0.56, 0.35],[0.85, 0.82, 0.72],[0.55, 0.58, 0.55],[0.32, 0.48, 0.27],[0.47, 0.39, 0.29],[0.15, 0.31, 0.2],[0.4, 0.49, 0.24],[0.46, 0.55, 0.3],[0.21, 0.35, 0.24],[0.35, 0.44, 0.4],[0.37, 0.43, 0.26],[0.55, 0.48, 0.28],[0.22, 0.43, 0.23],[0.65, 0.4, 0.26],[0.48, 0.49, 0.43],[0.51, 0.52, 0.43],[0.28, 0.34, 0.27],[0.59, 0.56, 0.34],[0.4, 0.48, 0.31],[0.43,0.47,0.5],[0.48,0.47,0.41],[0.22,0.32,0.19],[0.72,0.63,0.48],[0.36,0.47,0.44],[0.23,0.25,0.28],[0.32,0.39,0.27],[0.27,0.33,0.25],[0.76,0.39,0.25],[0.53,0.56,0.6],[0.43,0.52,0.34],[0.27,0.42,0.29],[0.52,0.48,0.34],[0.34,0.48,0.27],[0.68,0.41,0.35],[0.8,0.78,0.65],[0.53,0.53,0.5],[0.24,0.36,0.24],[0.54,0.62,0.68],[0.57,0.51,0.29],[0.46,0.65,0.55],[0.62,0.47,0.31],[0.29,0.43,0.24],[0.49,0.57,0.62]];\nconst flatBiomes=new Set([5,9,12,13,22,24,32,35,46,47,51,52,57,60,62,63,64,68,69,75,91,95,97,100]),wetBiomes=new Set([4,9,11,13,23,32,35,40,43,46,50,51,57,60,63,64,66,68,69,70,73,75,77,79,81,82,84,86,91,93,97,98,100,102,103]),snowBiomes=new Set([0,7,11,16,29,30,36,44,52,56,63,70,76,80,89,92,98,103]),dryBiomes=new Set([2,3,6,10,12,14,15,20,22,25,26,28,31,35,38,39,41,45,49,53,54,55,58,61,62,72,74,78,83,85,88,92,94,95,96,101]);\n// Visual-only geology families. The indices refer to the fixed biome table.\n// Shapes use the current terrain/scenery meshes and collision footprints.\nconst geologyStyles=[\n {stone:[.47,.48,.47],form:0,layer:.075,frequency:.21},\n {stone:[.65,.36,.20],form:1,layer:.18,frequency:.115}, // layered sandstone\n {stone:[.205,.225,.24],form:2,layer:.085,frequency:.29}, // fractured volcanic rock\n {stone:[.69,.69,.61],form:3,layer:.075,frequency:.18}, // pale limestone\n {stone:[.43,.49,.55],form:4,layer:.10,frequency:.28}, // granite and alpine scree\n {stone:[.82,.78,.67],form:1,layer:.085,frequency:.14}, // salt / gypsum\n {stone:[.57,.275,.205],form:1,layer:.15,frequency:.15} // iron-rich clay\n];\nconst geologyByBiome=new Uint8Array(104);\nfor(const [family,biomes] of [\n [1,[2,10,28,31,41,45,55,74,88,94]],\n [2,[3,14,20,23,54,77,85,87,89]],\n [3,[8,27,37,40,42,43,57,79,93,100]],\n [4,[0,7,11,29,36,44,49,52,56,63,70,76,80,81,84,92,96,98,103]],\n [5,[12,62,83,95]],\n [6,[15,58,53,61,101]]\n])for(const k of biomes)geologyByBiome[k]=family;\nfunction geologyStyle(k){return geologyStyles[geologyByBiome[k]||0]}\nfunction geologyColor(k,base,amount=.60){\n const stone=geologyStyle(k).stone;\n return base.map((v,i)=>v+(stone[i]-v)*amount);\n}\nfunction sat(v){return Math.max(0,Math.min(1,v))}function smooth(a,b,v){let t=sat((v-a)/(b-a));return t*t*(3-2*t)}function lerp(a,b,t){return a+(b-a)*t}function ridge(v){return 1-Math.abs(2*v-1)}\n// Domain-warped regions. Narrow transitions keep large regional interiors intact.\n// Cache the deterministic regional sites; only distances vary per sample.\nconst regionSites=new Map();\nfunction regionalSites(i,j){let key=i+','+j,site=regionSites.get(key);if(site)return site;site=[];for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++){let u=i+a,v=j+b,k=hash(u+5021,v-9173)<.24?80+Math.floor(hash(u+7191,v+4327)*24):Math.floor(hash(u+319,v-227)*80);site.push([u+.16+.68*hash(u+71,v-18),v+.16+.68*hash(u-22,v+91),k]);}if(regionSites.size>=192)regionSites.delete(regionSites.keys().next().value);regionSites.set(key,site);return site;}\nfunction biomeMix(x,z,onlyRegion=false){if(lumenRange(x,z)<4000)return onlyRegion?1:[1,[1],[1]];let X=x/104000+.8*(noise(x/125000+8,z/125000-19)-.5)+.48*(noise(x/34000,z/34000)-.5),Z=z/82000+.8*(noise(x/125000-41,z/125000+37)-.5)+.48*(noise(x/34000+37,z/34000-21)-.5),sites=regionalSites(Math.floor(X),Math.floor(Z)),best=Infinity,main=0,site;for(let s of sites){let dx=X-s[0],dz=Z-s[1],d=dx*dx+dz*dz;if(d<best){best=d;main=s[2];site=s;}}if(onlyRegion==='site')return site;if(onlyRegion)return main;let nd=Math.sqrt(best),cut=(nd+.16)**2,ids=[],ws=[],sum=0;for(let s of sites){let dx=X-s[0],dz=Z-s[1],d=dx*dx+dz*dz;if(d>cut)continue;let w=1-smooth(0,.16,Math.sqrt(d)-nd);if(w<=0)continue;let idx=ids.indexOf(s[2]);if(idx<0){ids.push(s[2]);ws.push(w)}else ws[idx]+=w;sum+=w;}for(let q=0;q<ws.length;q++)ws[q]/=sum;return [main,ids,ws,site];}\nfunction region(x,z){return biomeMix(x,z,true);}\n// Shared geological coordinates computed once even at biome boundaries.\nfunction geo(x,z){let X=x+18000*(noise(x/44000+13,z/44000-7)-.5)+2900*(noise(x/9700-8,z/9700+21)-.5),Z=z+18000*(noise(x/44000-37,z/44000+19)-.5)+2900*(noise(x/9700+41,z/9700-14)-.5);let broad=noise(x/38000+71,z/38000-11),n=noise(X/12600,Z/12600),m=noise(X/2200+9,Z/2200-5),d=noise(X/360,Z/360);return {x,z,X,Z,broad,n,m,d}}\n// Irregular, independently sized and offset circular geological features, without repeating sine grids.\nfunction radial(X,Z,scale,tag){let i=Math.floor(X/scale),j=Math.floor(Z/scale),best=10,variant=.5;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){let a=i+dx,b=j+dz,px=(a+.13+.74*hash(a+tag,b-71))*scale,pz=(b+.13+.74*hash(a-34,b+tag))*scale,rad=scale*(.25+.29*hash(a+tag+12,b+94)),r=Math.hypot(X-px,Z-pz)/rad;if(r<best){best=r;variant=hash(a+92,b-tag)}}return [best,variant]}\nfunction channel(X,Z,scale,tag){return Math.abs(noise(X/scale+tag,Z/scale-tag)-.5)*2}\nconst highRelief=new Set([0,2,3,8,10,11,14,20,27,28,29,36,38,39,41,44,45,50,53,55,56,65,74,79,80,83,85,86,88,89,92,93,96,98,99,101,102,103]);\nconst coastalRelief=new Set([4,11,23,40,43,51,57,75,77,81,91,100,103]);\nfunction land(g,k){let h=landBase(g,k);if(h>0&&!flatBiomes.has(k)){let r=highRelief.has(k)?1.52:1.24;if(coastalRelief.has(k))r=1.14;let envelope=.82+.37*g.broad+.24*noise(g.x/62000+131,g.z/62000-191);h*=lerp(1,r*envelope,smooth(30,350,h));}h=Math.min(15000,h);if(h<30||![0,1,2,8,10,11,14,18,20,27,28,29,30,31,33,36,38,39,40,41,44,45,48,50,53,55,56,58,61,65,66,67,73,74,79].includes(k))return h;let {x,z,X,Z,broad:B}=g;let gate=smooth(.52,.72,noise(X/7200+103,Z/7200-31)),v=noise(X/1900+51,Z/1900-82)+.075*(noise(x/180,z/180)-.5),edge=smooth(.475,.505,v),relief=(55+240*B)*gate*smooth(30,160,h);return h+relief*edge;}\nfunction landBase(g,k){let {x,z,X,Z,broad:B,n,m,d}=g;switch(k){\ncase 0:case 29:{let valley=channel(X,Z,10500,31),range=smooth(.045,.50,valley),r=ridge(noise(X/5100,Z/5100)),rr=ridge(noise(X/1400+19,Z/1400-13)),mass=1700+5400*B;return 110+range*(mass*(.36+.64*r**2)*(.74+.26*rr)+m*1050)+d*100+(k===29?450:0)}\ncase 1:return 55+300*n+230*m**1.4+45*d;\ncase 2:case 28:{let v=channel(X,Z,k===2?6800:3600,14),side=channel(X,Z,1750,82),wall=smooth(.018,.22,v)*(.72+.28*smooth(.03,.26,side)),h=wall*(900+3300*B);return 18+h*(.92+.08*noise(X/600,Z/600))+m*90;}\ncase 3:{let [r,v]=radial(X,Z,22000,77),cone=Math.max(0,1-r),crater=1-smooth(.10,.24,r),flanks=ridge(noise(X/2500,Z/2500));return 65+cone**1.4*(1800+4300*v)*(1-.55*crater)+flanks*160*cone+180*n+70*d;}\ncase 4:{let atoll=noise(X/7700,Z/7700),r=ridge(noise(X/2300,Z/2300));return (atoll-.57)*(650+2700*B)+Math.max(0,atoll-.6)*r*1300-28;}\ncase 5:return 18+65*n+35*m+3*d;\ncase 6:case 35:{let theta=6.28*noise(x/48000+25,z/48000),along=Math.cos(theta)*X+Math.sin(theta)*Z,phase=along/(k===6?410:280)+3*noise(X/5000,Z/5000),h=(.5+.5*Math.sin(phase))**2;return (k===6?60:2)+h*(k===6?35+340*B:18+80*B)+55*n;}\ncase 7:return 35+210*n+85*m+28*d-32*(1-smooth(.03,.19,channel(X,Z,2400,9)));\ncase 8:{let [r,v]=radial(X,Z,3200,52),tower=(1-smooth(.10,.65,r));return 22+tower**1.35*(450+2450*v)+95*m+40*d;}\ncase 9:return -1000-2700*B+900*n;\ncase 10:{let mesa=smooth(.39,.49,noise(X/6300,Z/6300)),edge=smooth(.1,.6,mesa);return 65+edge*(650+2200*B)+80*m+45*d;}\ncase 11:{let fjord=channel(X,Z,9300,45),wall=smooth(.075,.36,fjord),r=ridge(noise(X/4200,Z/4200));return -160+wall*(1100+4400*B)*(.45+.55*r)+70*d;}\ncase 12:return 7+3*n+1.3*m+.6*d;\ncase 13:return -15+32*n+21*m+4*d;\ncase 14:{let h=300+1800*n+550*m,step=160+180*B,a=h/step;return 70+step*(Math.floor(a)+smooth(.67,1,a%1))+55*d;}\ncase 15:{let [r,v]=radial(X,Z,15500,164),rim=Math.exp(-(((r-.67)/.16)**2));return 35+rim*(250+2300*v)+170*n-60*(1-smooth(.35,.6,r));}\ncase 16:return 250+1750*B+900*n+450*ridge(noise(X/3700,Z/3700));\ncase 17:return 55+240*n+155*m+25*d;\ncase 18:return 95+600*n+300*m**2+38*d;\ncase 19:{let [r,v]=radial(X,Z,2800,192);return 120+800*n+140*m+(1-smooth(.06,.65,r))**2*(350+1700*v);}\ncase 20:{let v=channel(X,Z,5200,92);return 55+smooth(.025,.34,v)*(800+3300*B)+180*m+70*d;}\ncase 21:return 70+420*n+230*m**2+25*d;\ncase 22:return 30+100*n+35*m+5*d;\ncase 23:{let shore=noise(X/11000,Z/11000);return (shore-.5)*850+80*m+35*d;}\ncase 24:return 35+200*n+100*m+16*d;\ncase 25:{let [r,v]=radial(X,Z,18000,229);return -20+smooth(.13,.8,r)*(280+650*v)+45*m;}\ncase 26:return 35+290*n+140*m+20*d;\ncase 27:return 140+700*n+400*m+900*smooth(.64,.83,noise(X/5500,Z/5500))+50*d;\ncase 30:return 80+450*n+260*m+35*d;\ncase 31:{let gully=channel(X,Z,1100,87),larger=channel(X,Z,6400,11);return 45+smooth(.015,.36,gully)*smooth(.04,.43,larger)*(450+1100*B)+55*d;}\ncase 32:return -9+25*n+18*m;\ncase 33:return 40+650*n+420*m**1.4+45*d;\ncase 34:return 45+580*n+240*m+22*d;\ncase 36:{let v=channel(X,Z,5800,15);return 40+smooth(.06,.55,v)*(450+1800*B)+220*m+55*d;}\ncase 37:return 80+450*n+150*m+35*d-30*(1-smooth(.01,.12,channel(X,Z,470,9)));\ncase 38:return 150+650*n+1000*smooth(.55,.85,noise(X/8300,Z/8300))+100*m+40*d;\ncase 39:{let rift=channel(X,Z,15000,95);return 50+smooth(.10,.28,rift)*(1200+2400*B)+120*m;}\ncase 40:{let coast=noise(X/17000,Z/17000);return -65+smooth(.43,.49,coast)*(130+420*B)+m*50;}\ncase 41:{let [r,v]=radial(X,Z,11500,340);return 80+(1-smooth(.42,.62,r))*(900+2900*v)+70*m;}\ncase 42:{let [r,v]=radial(X,Z,2400,341);return 350+700*n+170*m-(1-smooth(.12,.60,r))*(170+500*v);}\ncase 43:{let [r,v]=radial(X,Z,5100,342);return -85+(1-smooth(.10,.70,r))*(400+1800*v)+40*m;}\ncase 44:{let a=ridge(noise(X/4100,Z/4100)),b=ridge(noise(X/850,Z/850));return 240+a**2*(1300+2900*B)*(.55+.45*b)+120*m;}\ncase 45:{let [r,v]=radial(X,Z,6200,344);return 75+Math.max(0,1-r*r)**1.7*(450+2200*v)+65*m;}\ncase 46:{\n // Preserve the original submerged mission sites and their approach beaches.\n const plain=15+45*n+28*m;\n for(const s of diveShores){\n  const r=Math.hypot(x-s.x,z-s.z-140);\n  if(r>=660)continue;\n  const a=channel(X,Z,6300,345),b=channel(X+900,Z,2700,37);\n  return plain-(75*(1-smooth(.025,.17,a))+28*(1-smooth(.012,.09,b)))*(1-smooth(240,660,r));\n }\n return plain;\n}\ncase 47:return 22+38*n+18*m+3*d;\ncase 48:{let r=ridge(noise(X/3900,Z/3900));return 300+1300*B+950*r*r+280*m;}\ncase 49:return 95+520*n+160*m+100*ridge(noise(X/650,Z/650))**3;\ncase 50:{let [r,v]=radial(X,Z,23000,350);return -140+smooth(.31,.62,r)*(600+1800*v)+Math.exp(-(((r-.70)/.14)**2))*1100*v+100*m;}\ncase 51:{let [r,v]=radial(X,Z,13000,351);return -45+smooth(.42,.53,r)*(100+250*v)+30*m;}\ncase 52:return 55+140*n+70*m+18*d;\ncase 53:{let [r,v]=radial(X,Z,33000,353);return 90+smooth(.25,.86,r)*(850+2400*v)+80*m;}\ncase 54:{let [r,v]=radial(X,Z,5500,354);return 100+Math.max(0,1-r)**1.55*(450+1200*v)-160*(1-smooth(.08,.23,r))+100*m;}\ncase 55:{let a=noise(X/6800,Z/6800)*5,frac=a%1;return 150+Math.floor(a)*220+smooth(.0,.85,frac)*210+80*m;}\ncase 56:{let a=ridge(noise(X/5400,Z/5400)),b=ridge(noise(X/1300,Z/1300)),v=channel(X,Z,12500,356);return 180+smooth(.03,.40,v)*a**2*(2500+4900*B)*(.5+.5*b)+120*m;}\ncase 57:{let [r,v]=radial(X,Z,11000,357);return -80+Math.exp(-(((r-.63)/.115)**2))*(105+85*v)+25*m;}\ncase 58:{let a=smooth(.40,.55,noise(X/9800,Z/9800));return 60+a*(600+1100*B)+100*m;}\ncase 59:return 130+650*n+220*m+35*d;\ncase 60:return -18+55*n+12*m;\ncase 61:{let a=channel(X,Z,2700,361),b=ridge(noise(X/730,Z/730));return 80+smooth(.04,.44,a)*(300+1700*B)*(.60+.4*b)+60*m;}\ncase 62:{let t=6.28*noise(x/41000+12,z/41000),a=(X*Math.cos(t)+Z*Math.sin(t))/260+4*noise(X/3000,Z/3000);return 25+(.5+.5*Math.sin(a))**2*(35+110*B)+15*n;}\ncase 63:return 40+190*n+75*m;\ncase 64:return 35+95*n+35*m;\ncase 65:return 180+smooth(.02,.40,channel(X,Z,4600,412))*(700+1800*B)+90*m;\ncase 66:return 180+1900*n*n+260*m;\ncase 67:return 350+1400*n+220*m;\ncase 68:return 24+95*n+35*m;\ncase 69:return 12+32*n+13*m;\ncase 70:return 65+380*n+110*m-220*(1-smooth(.35,1.1,radial(X,Z,6200,415)[0]));\ncase 71:return 60+220*n+70*m;\ncase 72:return 85+180*n+620*(1-smooth(.15,.85,radial(X,Z,3100,417)[0]));\ncase 73:return 160+1150*n*n+150*m;\ncase 74:return 150+(Math.floor((n+.13*m)*7)+smooth(.85,1,((n+.13*m)*7)%1))*180+80*m;\ncase 75:return -16+95*n+28*m;\ncase 76:return 80+350*n+90*m;\ncase 77:return -250+2300*(1-smooth(.15,1.2,radial(X,Z,14500,419)[0]))+90*m;\ncase 78:return 50+150*n+55*ridge(noise(X/490,Z/490));\ncase 79:return 130+smooth(.02,.65,channel(X,Z,3800,421))*(500+1000*n)+100*m;\ncase 80:{let r=ridge(noise(X/6700,Z/6700)),v=channel(X,Z,13500,480);return 550+smooth(.02,.48,v)*(3100+6500*B)*(.30+.70*r**2)+m*240;}\ncase 81:{let [r,v]=radial(X,Z,3600,481);return -120+(1-smooth(.25,.63,r))*(260+1300*v)+75*n;}\ncase 82:{let v=channel(X,Z,7500,482);return 75+smooth(.04,.42,v)*(400+1700*B)+300*m;}\ncase 83:{let v=channel(X,Z,4600,483);return 45+smooth(.01,.24,v)*(550+1800*B)+80*m;}\ncase 84:{let [r,v]=radial(X,Z,12500,484);return 120+smooth(.23,.86,r)*(850+3000*v)+240*m;}\ncase 85:{let a=noise(X/4600,Z/4600)*7;return 100+(Math.floor(a)+smooth(.77,1,a%1))*(140+120*B)+m*45;}\ncase 86:{let [r,v]=radial(X,Z,15500,486);return 90+(1-smooth(.47,.61,r))*(1300+3500*v)+120*m;}\ncase 87:{return 130+520*n+220*ridge(noise(X/750,Z/750))**3+65*d;}\ncase 88:{let v=channel(X,Z,3200,488),q=channel(X,Z,900,489);return 30+smooth(.012,.13,v)*smooth(.025,.23,q)*(900+2400*B)+70*m;}\ncase 89:{let [r,v]=radial(X,Z,17500,490);return 350+Math.max(0,1-r)**1.1*(2500+5200*v)*(1-.43*(1-smooth(.11,.24,r)))+180*m;}\ncase 90:{return 220+1050*n*n+440*m+45*d;}\ncase 91:return -19+58*smooth(.42,.67,n)+14*m;\ncase 92:{return 1100+2400*B+smooth(.04,.4,channel(X,Z,9000,492))*ridge(noise(X/3900,Z/3900))*(900+2100*n)+180*m;}\ncase 93:{let v=channel(X,Z,4200,493);return 70+smooth(.04,.38,v)*(450+2000*B)*(.45+.55*ridge(noise(X/1600,Z/1600)))+140*m;}\ncase 94:{return 100+smooth(.02,.37,channel(X,Z,1450,494))*(350+1250*B)+190*n+40*d;}\ncase 95:{let [r,v]=radial(X,Z,25000,495);return 12+smooth(.35,.9,r)*(220+800*v)+12*m;}\ncase 96:{let [r,v]=radial(X,Z,4500,496);return 180+500*n+Math.max(0,1-r*r)**2*(550+2200*v)+90*m;}\ncase 97:return -8+33*n+17*m;\ncase 98:{let [r,v]=radial(X,Z,7600,498);return 260+smooth(.24,.65,r)*(1300+3300*v)+250*ridge(noise(X/1300,Z/1300));}\ncase 99:{return 200+smooth(.03,.32,channel(X,Z,6100,499))*(500+2000*B)+130*m;}\ncase 100:{let [r,v]=radial(X,Z,14500,500);return -55+Math.exp(-(((r-.62)/.18)**2))*(65+45*v)+9*m;}\ncase 101:{let [r,v]=radial(X,Z,6400,501);return 50+Math.max(0,1-r)**1.35*(450+2500*v)+80*n;}\ncase 102:{let v=smooth(.44,.49,noise(X/8100,Z/8100));return 100+v*(700+2900*B)+220*m;}\ncase 103:{let v=channel(X,Z,11500,502),r=ridge(noise(X/4200,Z/4200));return -190+smooth(.045,.34,v)*(1800+5000*B)*(.40+.60*r)+95*m;}\ndefault:return 0;\n}}\n// Deterministic, cached drainage graph. Each edge must descend and fit the natural landform.\nfunction baseNaturalHeight(x,z,mix=biomeMix(x,z)){let g=geo(x,z),base=0,amp=0;for(let i=0;i<mix[1].length;i++){let k=mix[1][i],w=mix[2][i];base+=land(g,k)*w;amp+=(flatBiomes.has(k)?.08:1)*w}return base+micro(x,z)*amp;}\nconst extremeCache=new Map();\nfunction extremeSite(i,j){let key=i+','+j;if(extremeCache.has(key))return extremeCache.get(key);let r=hash(i+27111,j-9287),choice=hash(i+192,j-36),f=null;if(r<=.29&&(choice>.82||choice<.12)){let x=(i+.22+.56*hash(i+1917,j+857))*24000,z=(j+.22+.56*hash(i-1239,j+738))*24000,h=baseNaturalHeight(x,z),rad=choice>.82?500+hash(i+42,j)*350:680+hash(i,j+71)*420;let rim=[];for(let q=0;q<8;q++){let a=q*Math.PI/4;rim.push(baseNaturalHeight(x+Math.cos(a)*rad,z+Math.sin(a)*rad));}if(choice>.82&&h>220&&h<6500&&Math.max(h,...rim)-Math.min(h,...rim)<180){f={x,z,rad,h,kind:'crater',depth:90+hash(i+88,j)*70};}else if(choice<.12&&h< -8&&h> -1600&&rim.every(v=>v< -4)){f={x,z,rad,h,kind:'island',peak:65+hash(i+18,j-12)*100};}}if(extremeCache.size>=512)extremeCache.delete(extremeCache.keys().next().value);extremeCache.set(key,f);return f;}\n// East-facing valley. The plateau, cirque, lake bed and spillway share this\n// elevation function in the terrain worker, scenery worker and game simulation.\nfunction lumenRange(x,z){return Math.max(Math.abs(x-8000),Math.abs(z-8000))}\nfunction lumenBed(x,z){\n const X=x-8000,Z=z-8000;\n if(X*X+Z*Z<=12544)return 202;\n const bend=Z-110*Math.sin(X*.0021);\n const ridge=noise(x/630,z/630),folds=noise(x/162,z/162);\n const shelf=1-smooth(460,1080,Math.abs(X+700));\n const arm=Math.abs(bend);\n const skirt=smooth(390,2120,arm+450*(ridge-.5));\n const crest=skirt*(540+720*ridge+185*folds+97*noise(x/64,z/64));\n const far=smooth(900,3950,X)*(155+490*ridge+230*folds);\n // Preserve the low valley and all landing grades. On the enclosing\n // mountains, replace circular cone summits with connected oblique ridges,\n // broad shoulders and alternating rock faces. Reuse existing noise.\n const oldPeak=(a,b,w,h)=>Math.max(0,1-Math.hypot(X-a,(Z-b)*.93)/w)*h;\n const oldSummits=oldPeak(2090,1740,1140,1320)+oldPeak(3100,-1590,1450,1350)+oldPeak(980,-1390,970,680)+oldPeak(-700,1450,1150,650);\n function ridgePeak(a,b,w,h,cos,sin){\n  const dx=X-a,dz=Z-b,u=(dx*cos+dz*sin)/w,v=(-dx*sin+dz*cos)/(w*.69);\n  const crooked=v+(ridge-.5)*.23+(folds-.5)*.10;\n  const r=Math.hypot(u,crooked);if(r>=1)return 0;\n  const shoulder=1-smooth(.12,1,r);\n  const face=1-smooth(.025,.92,Math.abs(crooked));\n  const taper=(.72+.28*face)*(.90+.17*folds);\n  return h*shoulder*taper;\n }\n const ridges=ridgePeak(2090,1740,1230,1320,.83,.56)+ridgePeak(3100,-1590,1510,1350,.80,-.60)+ridgePeak(980,-1390,1000,680,.91,-.41)+ridgePeak(-700,1450,1180,650,.70,.714);\n const high=smooth(440,890,202+crest+oldSummits+far);\n let bed=202+crest+oldSummits+Math.max(-340,Math.min(170,ridges-oldSummits))*high*.88+far+21*folds+32*ridge+5*noise(x/34,z/34);\n const waterZ=-259+92*Math.sin(X/382);\n const lake=Math.hypot((X+970)/1020,(Z+242)/308);\n const river=Math.abs(Z-waterZ)/(84+60*ridge);\n const dist=Math.min(lake,river+.0009*Math.max(0,Math.abs(X+800)-1290));\n bed=lerp(138+25*dist,bed,smooth(.79,1.43,dist));\n const lip=smooth(514,563,-Z);\n const ledge=166+lip*(355+39*folds)+Math.max(0,-Z-610)*.28;\n bed=lerp(bed,ledge,shelf*smooth(425,493,-Z)*(1-smooth(720,1130,-Z)));\n bed=lerp(bed,140,shelf*(1-smooth(440,518,-Z))*smooth(305,400,-Z));\n return lerp(202,bed,smooth(112,243,Math.hypot(X,Z)));\n}\n// One visual language for the opening valley: deep evergreen stands,\n// warm meadow clearings, cool granite and a muted alpine treeline. The\n// forest signal matches the ground-scene scatter pattern.\nfunction lumenForestCover(x,z){return smooth(.32,.68,noise(x/310+71,z/310-19)*.72+noise(x/85,z/85)*.28);}\nfunction lumenTreeSpecies(x,z,h){\n const grove=noise(x/270+16,z/270-37);\n return h<680&&grove>.71?67:11;\n}\nconst lumenGeology={layer:.055,frequency:.072};\nfunction lumenSample(x,z){\n const h=lumenBed(x,z),d=171-h;\n const detail=noise(x/220,z/220),forest=lumenForestCover(x,z);\n const treeline=1-smooth(1200,1690,h),woodland=forest*treeline;\n const meadow=[.315+.040*detail,.425+.045*detail,.205+.035*detail];\n const pine=[.105+.033*detail,.235+.040*detail,.128+.033*detail];\n const scree=[.348,.369,.371],shore=[.49,.47,.365];\n const col=meadow.map((v,i)=>lerp(lerp(v,pine[i],woodland*.83),scree[i],smooth(1050,1730,h)*.82));\n // Exposed wet granite around the spillway reads as a rock face even\n // before fine terrain tiles arrive, rather than grass beneath the water.\n const spill=(1-smooth(240,420,Math.abs(x-7260)))*smooth(7340,7400,z)*(1-smooth(7545,7655,z))*smooth(175,245,h);\n const granite=[.255+.06*detail,.292+.05*detail,.31+.05*detail];\n for(let j=0;j<3;j++)col[j]=lerp(col[j],granite[j],spill*.95);\n if(h<190){const t=smooth(171,190,h);for(let j=0;j<3;j++)col[j]=lerp(shore[j],col[j],t)}\n return {h,river:d>0?1:0,pool:0,waterDepth:d,hasWater:true,waterLevel:171,waterGrade:.015,waterKind:3,col,snow:.94,dry:0,wet:.18+spill*.55,ice:0,salt:0,rock:.58+spill*.36,k:1,b:detail,lumen:true};\n}\nfunction extremeHeight(x,z,h){\n const reach=lumenRange(x,z);\n if(reach<5600)return lerp(lumenBed(x,z),h,smooth(4000,5600,reach));\n let i=Math.floor(x/24000),j=Math.floor(z/24000);let r=hash(i+27111,j-9287),choice=hash(i+192,j-36);if(r>.29||choice<=.82&&choice>=.12)return h;let cx=(i+.22+.56*hash(i+1917,j+857))*24000,cz=(j+.22+.56*hash(i-1239,j+738))*24000;if(Math.abs(x-cx)>1200||Math.abs(z-cz)>1200)return h;let f=extremeSite(i,j);if(!f)return h;let d=Math.hypot(x-f.x,z-f.z)/f.rad;if(d>=1)return h;let irregular=(noise(x/70,z/70)-.5)*5;if(f.kind==='crater'){let bowl=-f.depth*(1-smooth(.15,.78,d)),rim=38*Math.exp(-Math.pow((d-.78)/.10,2)),w=1-smooth(.82,1,d);return lerp(h,f.h+bowl+rim+irregular,w);}let dome=f.peak*(1-smooth(.15,.72,d))-Math.max(12,Math.min(100,-f.h*.14))*smooth(.55,.85,d);return lerp(h,dome+irregular,1-smooth(.72,1,d));}\nfunction naturalHeight(x,z,mix=biomeMix(x,z)){if(lumenRange(x,z)<4000)return lumenBed(x,z);return extremeHeight(x,z,baseNaturalHeight(x,z,mix));}\nfunction micro(x,z){return (noise(x/75,z/75)-.5)*18+(noise(x/24,z/24)-.5)*4+(noise(x/310,z/310)-.5)*42+(noise(x/3.8,z/3.8)-.5)*.48+(noise(x/1.2,z/1.2)-.5)*.13;}\nfunction riverFactor(k){return wetBiomes.has(k)||[0,1,5,8,17,24,30,33,34,42,46,48,64,65,67,70,71,79].includes(k)?1:0;}\nconst hydroGrid=480,hydroNodes=new Map(),hydroEdges=new Map(),hydroCells=new Map(),featureCache=new Map();\n// A regional site owns one course, independent of tile boundaries and visit order.\n// Ocean, reef and salt landscapes keep their existing shorelines.\nconst lowlandSites=new Set([5,13,24,32,46,60,63,64,68,69,75,91,97]);\nconst courses=new Map(),riverStep=320;\nfunction meander(c,s){\n return 490*Math.sin(s/1340+c.phase)+185*Math.sin(s/480+c.phase*3)+45*Math.sin(s/194+c.phase*7);\n}\nfunction coursePoint(c,s){\n const d=meander(c,s);\n return [c.x+c.u*s-c.v*d,c.z+c.v*s+c.u*d];\n}\nfunction lowlandCourse(site){\n const [a,b,k]=site,key=a+','+b;\n if(courses.has(key))return courses.get(key);\n const phase=hash(Math.floor(a),Math.floor(b))*Math.PI*2;\n let best=null,length=9;\n // Search both flow directions along three bearings. Reject dry gaps, ridges,\n // mixed biome margins and protected sites before committing a whole course.\n for(let axis=0;axis<3;axis++){\n  const angle=phase+axis*Math.PI/3;\n  const c={x:a*104000,z:b*82000,u:Math.cos(angle),v:Math.sin(angle),phase};\n  const heights=[];\n  for(let i=-125;i<=125;i++){\n   const [x,z]=coursePoint(c,i*riverStep),mix=biomeMix(x,z);\n   const town=townCandidate(Math.floor(x/TOWN_CELL),Math.floor(z/TOWN_CELL));\n   let h=0;\n   if(mix[0]===k&&mix[3]?.[0]===a&&mix[3][1]===b&&mix[1].length===1&&\n      (!town||Math.hypot(x-town.x,z-town.z)>720)&&lumenRange(x,z)>4800&&\n      !stationList.some(p=>Math.hypot(x-p.x,z-p.z)<(p.trail?1450:1000))){\n    h=naturalHeight(x,z,mix);\n   }\n   heights.push(h);\n  }\n  for(const sign of [1,-1]){\n   let levels=[],start=0;\n   for(let j=0;j<heights.length;j++){\n    const i=sign===1?j:heights.length-1-j,h=heights[i];\n    if(h<10||h>500){levels=[];continue}\n    const last=levels.at(-1);\n    if(last===undefined||h-last>26||last-h>12){levels=[];start=(i-125)*riverStep}\n    levels.push(Math.min(h-4,(levels.at(-1)??Infinity)-.08));\n    if(levels.length>length){\n     length=levels.length;\n     best={...c,start,sign,levels};\n    }\n   }\n  }\n }\n return cachePut(courses,key,best,128);\n}\nfunction lowlandStream(x,z,h,site){\n if(!site||!lowlandSites.has(site[2]))return null;\n const c=lowlandCourse(site);\n if(!c)return null;\n const dx=x-c.x,dz=z-c.z,s=dx*c.u+dz*c.v;\n const last=c.levels.length-1,t=(s-c.start)*c.sign/riverStep;\n if(t< -1||t>last+1)return null;\n const q=Math.max(0,Math.min(last,t)),along=c.start+q*c.sign*riverStep;\n const lateral=dz*c.u-dx*c.v-meander(c,along);\n if(Math.abs(lateral)>320)return null;\n const i=Math.min(last-1,Math.floor(q)),level=lerp(c.levels[i],c.levels[i+1],q-i);\n const width=(76+24*noise(x/550,z/550))*(.64+.36*smooth(0,3,q)+.25*smooth(last-3,last,q));\n const r=Math.hypot(lateral,s-along)/width;\n if(r>=2.5)return null;\n const bed=level-3.6*(1-r*r),bank=level+3*(r-1);\n const floor=r<=1?bed:lerp(bank,Math.max(level,h),smooth(1,2.5,r));\n const grade=(c.levels[i]-c.levels[i+1])/riverStep;\n // Curving lowland courses carry a tangent directed down the descending\n // segment, including reversed courses. No extra height/hydrology queries.\n const slope=490/1340*Math.cos(along/1340+c.phase)+185/480*Math.cos(along/480+c.phase*3)+45/194*Math.cos(along/194+c.phase*7);\n const current=(.30+.52*smooth(0,.045,grade))*c.sign/Math.hypot(1,slope);\n return {h:floor,level,depth:level-floor,r,grade,bank:1-smooth(1,2.3,r),kind:0,\n  flowX:(c.u-c.v*slope)*current,flowZ:(c.v+c.u*slope)*current};\n}\nfunction cachePut(m,k,v,limit){if(m.size>=limit)m.delete(m.keys().next().value);m.set(k,v);return v;}\nfunction hydroNode(i,j){let key=i+','+j,n=hydroNodes.get(key);if(n)return n;let x=(i+.27+.46*hash(i+513,j-12))*hydroGrid,z=(j+.27+.46*hash(i-71,j+923))*hydroGrid,m=biomeMix(x,z),h=naturalHeight(x,z,m);return cachePut(hydroNodes,key,{i,j,x,z,h,k:m[0]},24000);}\nfunction downstream(n){if(n.out!==undefined)return n.out;let best=null,grade=.002;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;let b=hydroNode(n.i+dx,n.j+dz),d=Math.hypot(b.x-n.x,b.z-n.z),g=(n.h-b.h)/d;if(g>grade){grade=g;best=b;}}return n.out=best?{i:best.i,j:best.j,x:best.x,z:best.z,h:best.h}:null;}\nfunction catchment(n){if(n.acc!==undefined)return n.acc;let a=1;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;let b=hydroNode(n.i+dx,n.j+dz),o=downstream(b);if(o&&o.i===n.i&&o.j===n.j){a++;for(let zz=-1;zz<=1;zz++)for(let xx=-1;xx<=1;xx++){if(!xx&&!zz)continue;let c=hydroNode(b.i+xx,b.j+zz),p=downstream(c);if(p&&p.i===b.i&&p.j===b.j)a++;}}}return n.acc=a;}\n// Both ends stay on their drainage nodes. The same lateral offset drives\n// terrain, water, the bicycle and whitewater geometry.\nfunction riverBend(e,t){\n return e.bend*Math.sin(Math.PI*t)*(.72+.48*Math.sin(2*Math.PI*t+e.phase));\n}\nfunction riverOffset(e,x,z,t){\n const d=riverBend(e,t);\n return Math.hypot(x-e.x-e.dx*t+e.dz/e.L*d,z-e.z-e.dz*t-e.dx/e.L*d);\n}\nfunction crossesOutpost(n,dx,dz,L){\n for(const {x,z,trail} of stationList){\n  const radius=trail?700:225;\n  if(Math.abs(x-n.x)>L+radius+200||Math.abs(z-n.z)>L+radius+200)continue;\n  const t=sat(((x-n.x)*dx+(z-n.z)*dz)/(L*L));\n  if(Math.hypot(x-n.x-dx*t,z-n.z-dz*t)<radius+200)return true;\n }\n return false;\n}\nfunction candidateReach(i,j){\n const key=i+','+j;\n if(hydroEdges.has(key))return hydroEdges.get(key);\n const n=hydroNode(i,j);\n let e=null;\n if(!flatBiomes.has(n.k)&&riverFactor(n.k)&&n.h>9&&n.h<3700){\n  const b=downstream(n);\n  if(b&&b.h>9&&riverFactor(hydroNode(b.i,b.j).k)){\n   const dx=b.x-n.x,dz=b.z-n.z,L=Math.hypot(dx,dz),grade=(n.h-b.h)/L;\n   if(grade<.65&&!crossesOutpost(n,dx,dz,L)){\n    const a=catchment(n);\n    const width=26+Math.min(10,Math.sqrt(a)*2.6);\n    const bend=(hash(i+149,j)<.5?-1:1)*Math.min(64,L*.105);\n    e={x:n.x,z:n.z,dx,dz,L,width,depth:1.6+Math.min(2,a*.22),\n       y:n.h-6.5,end:b.h-6.5,grade,bend,phase:hash(i,j-121)*6.283,to:b};\n    // Reject the entire course if it crosses a ridge or cuts a hanging channel.\n    for(let k=0;k<=16;k++){\n     const t=k/16,d=riverBend(e,t),x=n.x+dx*t-dz/L*d,z=n.z+dz*t+dx/L*d;\n     const level=lerp(e.y,e.end,t),h=naturalHeight(x,z),biome=region(x,z);\n     if(h<level-1||h>level+28||flatBiomes.has(biome)||!riverFactor(biome)||lumenRange(x,z)<4100){e=null;break;}\n     if(k%4===0){\n      const nx=-dz/L*width,nz=dx/L*width;\n      if(Math.min(naturalHeight(x+nx,z+nz),naturalHeight(x-nx,z-nz))<level-4){e=null;break;}\n     }\n    }\n   }\n  }\n }\n return cachePut(hydroEdges,key,e,24000);\n}\nfunction hydroEdge(i,j){\n const e=candidateReach(i,j);\n if(!e)return null;\n if(e.source===undefined){\n  // Check raw neighbours only, so visiting tiles in another order cannot\n  // change the network or recursively chase an entire watershed.\n  e.outlet=!candidateReach(e.to.i,e.to.j);\n  e.source=true;\n  for(let z=j-1;z<=j+1&&e.source;z++)for(let x=i-1;x<=i+1;x++){\n   const b=downstream(hydroNode(x,z));\n   if(b&&b.i===i&&b.j===j&&candidateReach(x,z)){e.source=false;break;}\n  }\n }\n return e.source&&e.outlet?null:e;\n}\nfunction cellEdges(i,j){let key=i+','+j,es=hydroCells.get(key);if(es)return es;es=[];for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){let e=hydroEdge(i+dx,j+dz);if(e)es.push(e);}return cachePut(hydroCells,key,es,12000);}\nfunction streamAt(x,z,h,k,site){\n if(flatBiomes.has(k))return lowlandSites.has(k)?lowlandStream(x,z,h,site||biomeMix(x,z,'site')):null;\n if(h<1||h>3800||!riverFactor(k))return null;\n const es=cellEdges(Math.floor(x/hydroGrid),Math.floor(z/hydroGrid));\n let best=null;\n for(const e of es){\n  const t=sat(((x-e.x)*e.dx+(z-e.z)*e.dz)/(e.L*e.L));\n  const dist=riverOffset(e,x,z,t);\n  if(dist>185)continue;\n  const width=e.width*(.92+.22*noise(x/95+14,z/95-22))*\n    (e.source?.53+.47*smooth(0,.35,t):1);\n  let r=dist/width,level=lerp(e.y,e.end,t),depth=e.depth,poolBlend=0;\n  // A channel that runs into a depression spreads into a sheltered pool.\n  // Limit the shoreline by local relief instead of carving a circular wall.\n  if(e.outlet){\n   const radius=74+39*noise(x/80,z/80)+16*noise(x/39,z/39);\n   const pool=Math.hypot(x-e.to.x,z-e.to.z)/radius+\n     .85*smooth(8,22,h-e.end)+smooth(0,5,e.end-h);\n   if(pool<r){\n    const blend=smooth(0,.65,r-pool);poolBlend=blend;\n    r=pool;\n    level=lerp(level,e.end,blend);\n    depth+=blend*1.8;\n   }\n  }\n  if(r>2.8||best&&r>=best.r)continue;\n  if(r>1&&(h<level-5||h>level+Math.max(30,width*2.2)))continue;\n  const bed=level-depth*(1-Math.min(1,r)**2);\n  const bank=level+(r-1)*Math.min(3.8,depth*1.9);\n  const target=r<=1?bed:lerp(bank,h,smooth(1,2.8,r));\n  let H=lerp(h,Math.min(h,target),1-smooth(2.25,2.8,r));\n  if(r>1)H=Math.max(level+.015,H);\n  // Derivative of riverBend; the direction follows the bend instead of\n  // cutting directly across it. Sheltered terminal pools slow the current.\n  const wave=2*Math.PI*t+e.phase;\n  const turn=e.bend*(Math.PI*Math.cos(Math.PI*t)*(.72+.48*Math.sin(wave))+.96*Math.PI*Math.sin(Math.PI*t)*Math.cos(wave))/e.L;\n  const current=(.39+.61*smooth(.005,.48,e.grade))*(1-.88*poolBlend)/Math.hypot(1,turn);\n  best={h:H,level,depth:level-H,r,grade:e.grade,bank:1-smooth(1,2.4,r),kind:0,\n   flowX:(e.dx-e.dz*turn)/e.L*current,flowZ:(e.dz+e.dx*turn)/e.L*current};\n }\n return best;\n}\n// Pools form only in natural low points with an enclosing rim and a low spill elevation.\nfunction localFeature(x,z,k,h){if(lowlandSites.has(k))return null;if(lumenRange(x,z)<4000)return null;let size=680,i=Math.floor(x/size),j=Math.floor(z/size),key=i+','+j+','+k,f=featureCache.get(key);if(f===undefined){let wet=wetBiomes.has(k)||[1,5,17,24,30,33,42,46,48,64,67,69,70,73].includes(k),dry=dryBiomes.has(k)||[6,25,26,35,61].includes(k),chance=hash(i+847,j-261);f=null;if((wet&&chance<.64)||(dry&&chance<.22)){let cx=(i+.32+.36*hash(i+82,j-71))*size,cz=(j+.32+.36*hash(i-21,j+93))*size,rad=50+hash(i+46,j+17)*83,kind=dry&&!wet?1:2;let best=naturalHeight(cx,cz),bx=cx,bz=cz;for(let a=0;a<8;a++){let ang=a*Math.PI/4,px=cx+Math.cos(ang)*rad*.5,pz=cz+Math.sin(ang)*rad*.5,y=naturalHeight(px,pz);if(y<best){best=y;bx=px;bz=pz;}}cx=bx;cz=bz;let rim=Infinity,hi=-Infinity,valid=true;for(let a=0;a<16;a++){let ang=a*Math.PI/8,px=cx+Math.cos(ang)*rad,pz=cz+Math.sin(ang)*rad,y=naturalHeight(px,pz);rim=Math.min(rim,y);hi=Math.max(hi,y);if(region(px,pz)!==k)valid=false;}let level=Math.min(rim-1.1,best+(kind===1?3.8:6.0));if(valid&&best>4&&best<1800&&level>best+.65&&hi-best<rad*.30&&cx-rad>i*size&&cx+rad<(i+1)*size&&cz-rad>j*size&&cz+rad<(j+1)*size)f={cx,cz,rad,kind,level};}cachePut(featureCache,key,f,9000);}if(!f)return null;let d=Math.hypot(x-f.cx,z-f.cz)/f.rad;if(d>=1)return null;if(h===undefined)h=naturalHeight(x,z);let H=h; // Preserve the actual basin bed and irregular shoreline.\n// Keep a dry outer rim even where tiny unsampled depressions could escape the basin.\nif(d>.86)H=Math.max(h,lerp(h,Math.max(h,f.level+.4),smooth(.86,1,d)));let depth=f.level-H,water=depth>0?1:0,blend=(1-smooth(.68,1,d))*(1-smooth(1,5,Math.max(0,-depth)));return {...f,d,h:H,depth,water,blend,bank:1-smooth(.2,3,Math.abs(depth)),grade:0};}\nfunction hydrology(x,z,h,k,site){if(lumenRange(x,z)<4000)return h<171?{h,level:171,depth:171-h,grade:.015,bank:0,kind:3}:null;let r=streamAt(x,z,h,k,site),f=localFeature(x,z,k,h);if(f&&(!r||f.depth>r.depth))return f;return r;}\nfunction height(x,z,mix=biomeMix(x,z)){let h=naturalHeight(x,z,mix),w=hydrology(x,z,h,mix[0],mix[3]);return w&&w.depth>0?w.h:terraceHeight(x,z,w?w.h:h);}\nfunction rawHeight(x,z,mix=biomeMix(x,z)){return naturalHeight(x,z,mix);}\nfunction waterAt(x,z,k){let mix=biomeMix(x,z);if(k===undefined)k=mix[0];let h=naturalHeight(x,z,mix);if(h<=0)return 1;let w=hydrology(x,z,h,k);return w&&w.depth>.015?1:0;}\nfunction dryFootprint(x,z,r,k){if(waterAt(x,z,k)>.06)return false;for(let [dx,dz] of [[r,0],[-r,0],[0,r],[0,-r],[r*.707,r*.707],[-r*.707,r*.707],[r*.707,-r*.707],[-r*.707,-r*.707]])if(waterAt(x+dx,z+dz)>.06)return false;return true;}\n\nconst TOWN_CELL=16000,TOWN_RADIUS=90,TOWN_CACHE=new Map();\n// World-fixed work sites shared by both mesh workers and the simulator.\n// Local coordinates are east, elevation and north in metres.\nconst stations = {\n  mesa:{name:'Sandstone Field',x:-38921,y:1127,z:21434,strip:true},\n  marsh:{name:'Floodplain Ridge',x:-55660,y:773,z:-17726,rescue:true},\n  aspen:{name:'Aspen Exchange',x:-180926,y:1918,z:-124604},\n  delta:{name:'Cypress Airfield',x:-122060,y:9,z:-265092,strip:true},\n  braid:{name:'River Post',x:28781,y:61,z:-299424}\n};\nObject.assign(stations,{\n pine:{name:'Juniper Station',x:110000,y:1010,z:-256000,trail:[[0,0,55],[36,2,72],[62,5,111],[99,9,136],[142,13,128],[175,16,92],[209,18,77],[252,20,95],[278,24,138]]},\n storm:{name:'Thunderhead',x:190000,y:2197,z:-234000,weather:'Thunderstorm',species:'eagle'},\n ice:{name:'Whitecap Refuge',x:170000,y:3048,z:-153000,rescue:true,weather:'Snow'},\n bluff:{name:'Red Bluff',x:150000,y:1175,z:-215000},\n meadow:{name:'Elk Meadow',x:130000,y:2517,z:-148000,species:'elk'},\n peak:{name:'High Ridge Observatory',x:90000,y:2469,z:-114000,lens:true},\n bay:{name:'Lantern Bay',x:60000,y:14,z:-276100,sea:true},\n reef:{name:'Salt House',x:60000,y:18,z:-268700,ruins:true},\n wreck:{name:'Keel Sound',x:60000,y:11,z:-254895,sea:true},\n archive:{name:'Stone Archive',x:210000,y:1102,z:-296000,ruins:true},\n pass:{name:'Survey Pass',x:180000,y:946,z:-290000,trail:[[0,0,55],[-42,-1,66],[-78,-4,88],[-98,-6,130],[-142,-9,151],[-182,-11,123],[-216,-13,90],[-261,-14,88],[-300,-16,121]]},\n cape:{name:'Starwatch Point',x:60000,y:15,z:-250705,lens:true,sea:true},\n saddle:{name:'Windgap Saddle',x:140000,y:1962,z:-279000,trail:[\n  [0,0,55],[38,-4,78],[67,-10,121],[112,-15,147],[158,-15,122],[191,-11,79],\n  [239,-6,69],[281,-1,99],[309,4,149],[358,10,159],[401,16,122],[451,21,105]]},\n summit:{name:'Sunrise Observatory',x:100000,y:3403,z:-135000,lens:true},\n vault:{name:'Vault of Tides',x:120000,y:864,z:-260000,ruins:true}\n});\nconst stationList=Object.values(stations);\nconst diveShores=stationList.filter(s=>s.sea);\nconst runways=stationList.filter(s=>s.strip);\n// Keep a full terrain cell of flat shoulder beyond the pavement. Otherwise\n// a triangle interpolating from outside the grade can bury the threshold.\nconst runwayHalfLength=152,runwayCell=20,runwayGrade=runwayHalfLength+runwayCell;\nfunction runwayTile(cx,cz,size){\n for(const s of runways){\n  if(Math.abs(cx-s.x)<=size/2+runwayHalfLength&&Math.abs(cz-s.z)<=size/2+20)return true;\n }\n return false;\n}\nstations.aspen.trail=[[0,0,55],[-28,-3,92],[-67,-5,132],[-110,-6,138],[-147,-6,108],\n [-182,-6,73],[-222,-6,68],[-264,-4,97],[-294,-3,129],[-329,-5,130],[-362,-8,121]];\nstations.braid.trail=[[0,0,55],[43,0,83],[88,0,120],[140,0,116],[191,0,75],\n [240,0,74],[291,0,109],[340,0,130],[395,0,106],[452,0,62],[498,0,68],[541,0,112],[600,0,116]];\n// Terrain samples far outnumber stations. Bucket by east coordinate and\n// include the entire blending margin on either side of each cell boundary.\nconst stationColumns=new Map();\nfor(const s of stationList){\n const reach=s.trail?690:280;\n for(let col=Math.floor((s.x-reach)/2048);col<=Math.floor((s.x+reach)/2048);col++){\n  if(!stationColumns.has(col))stationColumns.set(col,[]);\n  stationColumns.get(col).push(s);\n }\n}\nfunction outpostAt(x,z){\n const sites=stationColumns.get(Math.floor(x/2048));\n if(sites)for(const s of sites){\n  if(Math.abs(s.x-x)<=(s.trail?690:280)&&Math.abs(s.z-z)<=235)return s;\n }\n return null;\n}\nfunction trailProfile(s,x,z){\n let near=1e9,y=0,leg=0;\n for(let i=1;i<s.trail.length;i++){\n  const [ax,ay,az]=s.trail[i-1],[bx,by,bz]=s.trail[i];\n  const u=bx-ax,v=bz-az,t=sat(((x-ax)*u+(z-az)*v)/(u*u+v*v));\n  const d=(x-ax-u*t)**2+(z-az-v*t)**2;\n  if(d<near){near=d;y=lerp(ay,by,t);leg=i}\n }\n return {distance:Math.sqrt(near),y:s.y+y,leg};\n}\nfunction stationGrade(s,wx,wz,h,paint){\n const x=wx-s.x,z=wz-s.z;\n const east=Math.abs(x)-(s.strip?runwayGrade:54),north=Math.abs(z)-58;\n const yard=Math.max(east,s.sea&&north>0&&z>0?north*65/40:north);\n let value=lerp(s.y,h,smooth(0,65,yard));\n if(s.trail&&z>20){\n  const line=trailProfile(s,x,z),end=s.trail.at(-1);\n  const d=Math.hypot(x-end[0],z-end[2]);\n  value=lerp(line.y,value,smooth(6,28,line.distance));\n  value=lerp(s.y+end[1],value,smooth(13,31,d));\n  if(paint){\n   const cover=1-smooth(2.5,4.6,line.distance);\n   for(let i=0;i<3;i++)paint[i]=lerp(paint[i],[.47,.36,.23][i],cover);\n  }\n }\n return value;\n}\n// Use the exact graded surface under structures and in the riding lane.\n// Coarse terrain tiles during resume can be tens of metres off the pad.\nfunction fieldSurface(s,x,z){\n const a=x-s.x,b=z-s.z;\n if(Math.abs(a)<=(s.strip?runwayGrade:54)&&Math.abs(b)<=58)return stationGrade(s,x,z,s.y);\n if(s.trail&&b>20){\n  const end=s.trail.at(-1);\n  if(Math.hypot(a-end[0],b-end[2])<=13)return s.y+end[1];\n  const line=trailProfile(s,a,b);\n  if(line.distance<=6)return line.y;\n }\n return null;\n}\nfunction stationClearing(x,z,pad=0){\n const s=outpostAt(x,z);\n if(!s)return false;\n const a=x-s.x,b=z-s.z;\n if(Math.abs(a)<(s.strip?172:63)+pad&&Math.abs(b)<65+pad)return true;\n if(s.sea&&Math.abs(a)<24+pad&&b>50&&b<105)return true;\n if(!s.trail||b<20)return false;\n const end=s.trail.at(-1);\n return Math.hypot(a-end[0],b-end[2])<20+pad||trailProfile(s,a,b).distance<10+pad;\n}\n// Put signposts outside the turn. Cutting a corner should not hit the marker.\nfunction trailSign(trail,i){\n const [x,h,z]=trail[i],a=trail[Math.max(0,i-1)],b=trail[Math.min(trail.length-1,i+1)];\n const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);\n const side=(x-a[0])*dz-(z-a[2])*dx>=0?1:-1;\n return [x+side*6*dz/length,h,z-side*6*dx/length];\n}\nfor(const s of stationList)if(s.trail)s.signs=s.trail.map((_,i)=>trailSign(s.trail,i));\nfunction townCandidate(i,j){if(i===0&&j===0)return {id:'lumen',i,j,x:8000,z:8000,rare:false,kind:'engine'};if(hash(i+7139,j-2901)>.30)return null;let x=(i+.20+.60*hash(i+3347,j+8132))*TOWN_CELL,z=(j+.20+.60*hash(i-8123,j+3211))*TOWN_CELL,r=hash(i+6531,j-5483);return {id:i+','+j,i,j,x,z,rare:r<.025,kind:hash(i+1941,j-7251)<.5?'engine':'steer'};}\n// All three terrain samplers use the same seed and footprints.\nfunction townLayout(t){\n const rnd=n=>hash(t.i*151+53*n+83,t.j*113-29*n-301);\n const pattern=t.id==='lumen'?0:Math.floor(rnd(1)*5);\n const district=t.id==='lumen'?0:Math.floor(rnd(2)*5);\n const slots=[];\n if(t.id==='lumen'){\n  for(const [x,z] of [[-49,-33],[-16,-39],[18,-31],[49,-39],[-52,34],[-19,36],[15,32],[46,37]])slots.push([x,z]);\n }else if(pattern===0){\n  for(const d of [-1,1])for(let j=-2;j<=2;j++)slots.push([j*26,31*d]);\n }else if(pattern===1){\n  const flip=rnd(3)<.5?-1:1;\n  for(const [x,z] of [[-46,-31],[-15,-26],[15,-27],[46,-32],[-30,30],[3,35],[36,41]])slots.push([x*flip,z]);\n }else if(pattern===2){\n  for(const d of [-1,1])for(const x of [-45,-15,15,45])slots.push([x,d*49]);\n  for(const d of [-1,1])for(const z of [-20,20])slots.push([d*51,z]);\n }else if(pattern===3){\n  for(const [x,z] of [[-33,-26],[0,-36],[36,26],[-23,30],[31,-34]])slots.push([x,z]);\n }else{\n  for(let j=0;j<8;j++){\n   let a=(j+.5)*Math.PI/4;slots.push([Math.round(Math.sin(a)*54),Math.round(Math.cos(a)*53)]);\n  }\n }\n const count=t.id==='lumen'?8:slots.length-Math.floor(rnd(4)*3);\n // Remove lots in a seeded order while keeping at least one two-storey house.\n if(t.id!=='lumen')for(let i=slots.length-1;i>0;i--){const j=Math.floor(rnd(30+i)*(i+1));[slots[i],slots[j]]=[slots[j],slots[i]]}\n return slots.slice(0,count).map(([x,z],index)=>{\n  const n=80+index*12,storeys=index===0||rnd(n)<.62?2:1,roofKind=rnd(n+1)<.67?district%3:Math.floor(rnd(n+2)*3);\n  const jitter=t.id==='lumen'?0:1.6;\n  return {x:x+(rnd(n+3)-.5)*2*jitter,z:z+(rnd(n+4)-.5)*2*jitter,sx:8.35+rnd(n+5)*1.65,sz:6.65+rnd(n+6)*1.45,\n   side:Math.sign(z),index,h:(storeys===2?9.65:5.35)+1.3*rnd(n+7),district,pattern,storeys,roofKind,trimType:Math.floor(rnd(n+8)*3)};\n });\n}\nfunction townSite(t){if(!t)return null;if(TOWN_CACHE.has(t.id))return TOWN_CACHE.get(t.id);let result=null;const center=rawHeight(t.x,t.z);if(center>8&&center<12000){let lo=center,hi=center,valid=true;for(let dx of [-64,-32,0,32,64])for(let dz of [-48,0,48]){let h=rawHeight(t.x+dx,t.z+dz);lo=Math.min(lo,h);hi=Math.max(hi,h);}if(hi-lo>52)valid=false;let buildings=townLayout(t);if(valid){for(let p of [{x:0,z:0,sx:12,sz:12},...buildings]){let x=t.x+p.x,z=t.z+p.z,h=rawHeight(x,z);if(h<5||!dryFootprint(x,z,Math.max(p.sx,p.sz)+3)){valid=false;break;}for(let dx of [-p.sx,p.sx])for(let dz of [-p.sz,p.sz])if(Math.abs(rawHeight(x+dx,z+dz)-h)>11)valid=false;if(!valid)break;}}if(valid){for(let p of buildings){let x=t.x+p.x,z=t.z+p.z,hs=[];for(let dx of [-p.sx,0,p.sx])for(let dz of [-p.sz,0,p.sz])hs.push(rawHeight(x+dx,z+dz));hs.sort((a,b)=>a-b);p.floor=Math.max(5,hs[2]);}result={...t,buildings,y:center};}}TOWN_CACHE.set(t.id,result);if(TOWN_CACHE.size>768)TOWN_CACHE.delete(TOWN_CACHE.keys().next().value);return result;}\nlet townI=NaN,townJ=NaN,townLast=null;function townAt(x,z,pad=0){const i=Math.floor(x/TOWN_CELL),j=Math.floor(z/TOWN_CELL);if(i!==townI||j!==townJ){townI=i;townJ=j;townLast=townCandidate(i,j);}const t=townLast;if(!t||Math.abs(x-t.x)>TOWN_RADIUS+pad||Math.abs(z-t.z)>TOWN_RADIUS+pad)return null;return townSite(t);}\nfunction townClearing(x,z,pad=0){return !!townAt(x,z,pad)||stationClearing(x,z,pad);}\n// A neighbouring terrace can overlap a lot. Bound every supporting\n// vertex, including those just outside the walls, by the lowest floor.\nfunction foundationHeight(t,x,z,h,step){\n for(const p of t.buildings){\n  if(Math.abs(x-t.x-p.x)<=p.sx+step&&Math.abs(z-t.z-p.z)<=p.sz+step)\n   h=Math.min(h,p.floor);\n }\n return h;\n}\nfunction terraceHeight(x,z,h,paint){const site=outpostAt(x,z);if(site)return stationGrade(site,x,z,h,paint);let t=townAt(x,z);if(!t)return h;let X=x-t.x,Z=z-t.z,best=0,out=h;{let w=1-smooth(6,14,Math.hypot(X,Z));out=lerp(h,t.y,w);}for(let p of t.buildings){let dx=Math.max(0,Math.abs(X-p.x)-p.sx-3),dz=Math.max(0,Math.abs(Z-p.z)-p.sz-3),d=Math.hypot(dx,dz),w=1-smooth(0,10,d);if(w>best){best=w;out=lerp(h,p.floor,w);}}if(paint){\n // Worn earth at foundations and along the approaches to the square.\n const path=(1-smooth(1.6,4.4,Math.abs(Z)))*(1-smooth(55,76,Math.abs(X)));\n const dirt=Math.max(best*.48,path*.72);\n for(let i=0;i<3;i++)paint[i]=lerp(paint[i],[.47,.38,.27][i],dirt);\n }\n return out;}\n\nfunction sample(x,z,mix=biomeMix(x,z),waterDetail=true,streams=true){if(lumenRange(x,z)<4000){\n const p=lumenSample(x,z);\n if(!p.river)p.h=terraceHeight(x,z,p.h,p.col);\n return p;\n}let g=geo(x,z),base=0,amp=0,snow=0,dry=0,wet=0,ice=0,salt=0,rock=0,col=[0,0,0];for(let i=0;i<mix[1].length;i++){let k=mix[1][i],w=mix[2][i];base+=land(g,k)*w;amp+=(flatBiomes.has(k)?.08:1)*w;snow+=(snowBiomes.has(k)?1:0)*w;dry+=(dryBiomes.has(k)?1:0)*w;wet+=(wetBiomes.has(k)?1:0)*w;ice+=([16,52].includes(k)?1:0)*w;salt+=([12,62].includes(k)?1:0)*w;rock+=([2,3,8,10,14,15,19,20,27,28,29,31,36,37,38,39,40,41,42,43,44,45,49,50,53,54,55,56,58,61].includes(k)?1:0)*w;for(let c=0;c<3;c++)col[c]+=palettes[k][c]*w}let h=extremeHeight(x,z,base+amp*micro(x,z)),w=waterDetail?(streams||lowlandSites.has(mix[0])?hydrology(x,z,h,mix[0],mix[3]):localFeature(x,z,mix[0],h)):null;if(base<0&&h>0){col=[.26,.36,.22];wet=.3;rock=.55;}if(w){h=w.h;let bank=w.bank||0,sed=w.kind===1?[.58,.48,.30]:w.kind===2?[.28,.26,.18]:[.39,.35,.27];for(let c=0;c<3;c++)col[c]=lerp(col[c],sed[c],bank*.82);}if(!w||w.depth<=0)h=terraceHeight(x,z,h,col);return {h,river:w&&w.depth>0?1:0,pool:w&&w.kind?1:0,waterDepth:w?w.depth:-1,hasWater:!!w,waterLevel:w?w.level:h-1,waterGrade:w?w.grade:0,flowX:w?.flowX||0,flowZ:w?.flowZ||0,waterKind:w?w.kind:0,col,snow,dry,wet,ice,salt,rock,k:mix[0],b:g.broad};}\n\n// Indexed terrain, local coordinates, smooth per-vertex material and slope shading.\n// One scalar encoded alongside the existing RGB water color, avoiding a\n// larger vertex buffer. Coarse triangles cannot produce a broad white shore.\nfunction shoreMaterial(depth,step,green){\n const wet=1-smooth(.025,.52,Math.max(0,depth));\n const strength=wet*Math.min(1,8/Math.max(1,step));\n return 2+Math.round(strength*100)+green;\n}\n// Packed signed current vectors in the spare integer bits of the water's\n// blue channel. Decode BEFORE interpolation; RGB and shore flags are intact.\n// A zero vector leaves calm lakes, oceans and marsh pools entirely unchanged.\nfunction flowMaterial(x,z,blue){\n const X=Math.max(-8,Math.min(8,Math.round(x*8))),Z=Math.max(-8,Math.min(8,Math.round(z*8)));\n return X||Z?2+(X+8)*17+Z+8+blue:blue;\n}\n// Adjacent mesh levels repeatedly sample coincident grid vertices. The\n// world generator is deterministic; cache only the unmodified base sample.\n// Separate detail modes preserve the existing hydrology and settlement rules.\nconst terrainVertexCache=new Map(),terrainEdgeCache=new Map();\nfunction rememberTerrain(cache,key,value,limit){\n if(cache.size>=limit){let n=limit>>3;for(const k of cache.keys()){cache.delete(k);if(!--n)break}}\n cache.set(key,value);return value;\n}\nfunction terrainVertexSample(x,z,step,tile){\n const mode=step<=48?3:step<=100?2:tile<=1920?1:0;\n const key=x+\",\"+z+\",\"+mode;\n const cached=terrainVertexCache.get(key);if(cached!==undefined)return cached;\n const mix=biomeMix(x,z),waterDetail=mode>=2||mode===1&&lowlandSites.has(mix[0]);\n return rememberTerrain(terrainVertexCache,key,sample(x,z,mix,waterDetail,mode===3),24000);\n}\nfunction terrainEdgeHeight(x,z,waterDetail){\n const key=x+\",\"+z+\",\"+(waterDetail?1:0);\n if(terrainEdgeCache.has(key))return terrainEdgeCache.get(key);\n const value=Math.max(0,waterDetail?height(x,z):terraceHeight(x,z,naturalHeight(x,z)));\n return rememberTerrain(terrainEdgeCache,key,value,12000);\n}\n// A local sky-access approximation from the four already-sampled\n// neighbours. Flat slopes and convex ridges have no occlusion.\nfunction terrainCavity(h,l,r,b,f,step){\n const bowl=(l+r+b+f-4*h)/(4*step);\n return .19*smooth(.035,.34,bowl);\n}\nfunction buildTerrain(ix,iz,segments,tile){let S=segments,N=S+1,step=tile/S,x0=ix*tile,z0=iz*tile,samples=new Array(N*N),ys=new Float32Array(N*N),minY=1e9,maxY=-1e9;\n const village=step<=10&&townAt(x0+tile/2,z0+tile/2,tile/2);\n for(let j=0;j<N;j++)for(let i=0;i<N;i++){let q=j*N+i,x=x0+i*step,z=z0+j*step;\n let p=terrainVertexSample(x,z,step,tile);\n // Broad lowland bends need fewer vertices across the channel than upland streams.\n if(step>20&&p.hasWater&&p.waterKind===0){\n  const spacing=lowlandSites.has(p.k)?32:16;\n  if(step>spacing)return buildTerrain(ix,iz,Math.ceil(tile/spacing),tile);\n }\n if(village&&!p.river)p={...p,h:foundationHeight(village,x0+i*step,z0+j*step,p.h,step)};\n samples[q]=p;ys[q]=Math.max(0,p.h);minY=Math.min(minY,ys[q]);maxY=Math.max(maxY,ys[q])}\nlet vertices=new Float32Array((N*N+4*N)*6),indices=new Uint16Array((S*S*2+S*8)*3),vcount=0,icount=0;function put(x,y,z,c){let a=vcount++*6;vertices[a]=x;vertices[a+1]=y;vertices[a+2]=z;vertices[a+3]=c[0];vertices[a+4]=c[1];vertices[a+5]=c[2];}function face(a,b,c){indices[icount++]=a;indices[icount++]=b;indices[icount++]=c;}\nfor(let j=0;j<N;j++)for(let i=0;i<N;i++){let q=j*N+i,p=samples[q],h=ys[q],x=x0+i*step,z=z0+j*step,l=(i===0||i===S)?terrainEdgeHeight(x-step,z,step<=100):ys[q-1],r=(i===0||i===S)?terrainEdgeHeight(x+step,z,step<=100):ys[q+1],b=(j===0||j===S)?terrainEdgeHeight(x,z-step,step<=100):ys[q-N],f=(j===0||j===S)?terrainEdgeHeight(x,z+step,step<=100):ys[q+N],gx=(r-l)/(2*step),gz=(f-b)/(2*step),slope=Math.hypot(gx,gz),light=.54+.46*sat((-.61*gx+.78-.23*gz)/Math.hypot(1,gx,gz)),patch=noise(x/1100+3,z/1100-7),fine=noise(x/110,z/110),c=p.col.slice();\nif(p.h<=0){let shall=smooth(-180,0,p.h),deep=[.055,.20,.29],shoal=[.19,.49,.46];c=deep.map((v,k)=>lerp(v,shoal[k],shall));light=1;}else{let cliff=smooth(.32,1.35,slope)*(.75+.25*p.rock)*(1-.7*p.salt),snowline=lerp(4350,1420,p.snow)+650*(patch-.5)+550*p.dry,snow=smooth(snowline-250,snowline+500,h)*(1-.72*smooth(.60,1.9,slope));snow=Math.max(snow,p.ice*.88);let shore=(1-smooth(0,32,h))*(.35+.65*p.wet)*(1-.7*p.salt),band=.94+.11*(patch-.5)+.07*(fine-.5)+p.rock*.065*Math.sin(h*.037+patch*2);let geoStyle=p.lumen?lumenGeology:geologyStyle(p.k),stone=p.lumen?[.345,.38,.405]:geologyColor(p.k,[lerp(.416,.63,p.dry),lerp(.443,.386,p.dry),lerp(.49,.26,p.dry)],.61);\nconst stratum=1+cliff*geoStyle.layer*Math.sin(h*geoStyle.frequency+noise(x/60,z/60)*2.5);for(let k=0;k<3;k++){c[k]=lerp(c[k],stone[k],cliff);c[k]=lerp(c[k],(p.lumen?[.51,.485,.385]:[.71,.63,.46])[k],shore);c[k]=lerp(c[k],[.85,.89,.92][k],snow);c[k]*=band*light*stratum;}}if(p.h>0&&p.waterDepth>0){let muddy=[.23,.22,.16];for(let k=0;k<3;k++)c[k]=lerp(c[k],muddy[k],smooth(0,.7,p.waterDepth)*.82);}if(p.h>0&&light<.87){\n const shade=(.87-light)*.27;c[2]+=shade;c[1]+=shade*.39;\n }\n // Identical border samples at equal LOD, with coarse-mesh curvature\n // attenuated to keep the existing LOD blend subtle. Water is unchanged.\n if(p.h>0&&(!p.hasWater||p.lumen&&p.waterDepth<=0)){\n  const ao=terrainCavity(h,l,r,b,f,step)*(.35+.65*(1-smooth(40,180,step)));\n  for(let k=0;k<3;k++)c[k]*=1-ao;\n }\n // Only the sea-level terrain carries a swell tag. Retain the negative\n // water flag and fractional red tint without another vertex attribute.\n if(p.h<=0)c[0]=-(2+Math.round(100*smooth(2,32,-p.h))+c[0]);\n put(i*step,h,j*step,c);}\nfor(let j=0;j<S;j++)for(let i=0;i<S;i++){let a=j*N+i,b=a+1,c=a+N,d=c+1;face(a,b,c);face(b,d,c)}\n// Downward skirts hide LOD cracks, and share the surface's original vertices.\nfor(let e=0;e<4;e++){let base=vcount,edge=[];for(let i=0;i<N;i++){let q=e===0?i:e===1?S*N+i:e===2?i*N:i*N+S,a=q*6;edge.push(q);put(vertices[a],vertices[a+1]-Math.max(tile>=960?120:2.5,step*2.5),vertices[a+2],[vertices[a+3]<-1?vertices[a+3]:vertices[a+3]*.8,vertices[a+4]*.8,vertices[a+5]*.8]);}for(let i=0;i<S;i++){face(edge[i],edge[i+1],base+i);face(edge[i+1],base+i+1,base+i)}}// Water is a second mesh over the recessed bed, clipped at the interpolated shoreline.\nlet water=[];function wp(q){let p=samples[q],x=(q%N)*step,z=Math.floor(q/N)*step;return {x,z,h:ys[q],d:p.h>0&&p.hasWater?p.waterDepth:-Math.max(1,step*.35),grade:p.waterGrade,flowX:p.flowX||0,flowZ:p.flowZ||0,kind:p.waterKind};}function cutWater(A,B){let t=A.d/(A.d-B.d);return {x:lerp(A.x,B.x,t),z:lerp(A.z,B.z,t),h:lerp(A.h,B.h,t),d:0,grade:lerp(A.grade,B.grade,t),flowX:lerp(A.flowX,B.flowX,t),flowZ:lerp(A.flowZ,B.flowZ,t),kind:A.d>0?A.kind:B.kind};}function emitWater(p){let deep=smooth(0,p.kind===3?14:2.2,p.d),foam=smooth(.10,.5,p.grade)*smooth(.05,.6,p.d),shallow=p.kind===3?[.22,.43,.39]:p.kind===1?[.25,.43,.33]:p.kind===2?[.25,.32,.21]:[.25,.40,.36],dark=p.kind===3?[.055,.205,.245]:p.kind===2?[.09,.17,.12]:[.055,.21,.24];let c=shallow.map((v,k)=>lerp(lerp(v,dark[k],deep),[.66,.79,.81][k],foam*.85));water.push(p.x,p.h+Math.max(0,p.d)+.025,p.z,-Math.max(.001,c[0]),shoreMaterial(p.d,step,c[1]),flowMaterial(p.flowX,p.flowZ,c[2]));}function wetTri(a,b,c){let A=wp(a),B=wp(b),C=wp(c);if(Math.max(A.d,B.d,C.d)<=.015)return;let poly=[],src=[A,B,C];for(let j=0;j<3;j++){let p=src[j],q=src[(j+1)%3];if(p.d>0)poly.push(p);if((p.d>0)!==(q.d>0))poly.push(cutWater(p,q));}for(let j=1;j+1<poly.length;j++){emitWater(poly[0]);emitWater(poly[j]);emitWater(poly[j+1]);}}for(let j=0;j<S;j++)for(let i=0;i<S;i++){let a=j*N+i,b=a+1,c=a+N,d=c+1;if(samples[a].river||samples[b].river||samples[c].river||samples[d].river){wetTri(a,b,c);wetTri(b,d,c);}}return {vertices,indices,water:new Float32Array(water),x0,z0,minY,maxY};}\n\nconst SIZE=960,DETAIL=480;let cfg={},landing=null;function clamp(x,a,b){return Math.max(a,Math.min(b,x))}function tri(arr,a,b,d,col){for(let p of [a,b,d])arr.push(...p,...col)}\nfunction meshHeight(m,x,z){let n=m.segments+1,step=m.size/m.segments,fx=clamp((x-m.x0)/step,0,m.segments),fz=clamp((z-m.z0)/step,0,m.segments),i=Math.min(m.segments-1,Math.floor(fx)),j=Math.min(m.segments-1,Math.floor(fz));fx-=i;fz-=j;let a=m.heights[j*n+i],b=m.heights[j*n+i+1],c=m.heights[(j+1)*n+i],d=m.heights[(j+1)*n+i+1];return fx+fz<=1?a+(b-a)*fx+(c-a)*fz:d+(c-d)*(1-fx)+(b-d)*(1-fz)}const evergreen=new Set([1,11,30,48,66,71,82,84,86,98,102]),broadleaf=new Set([1,4,8,13,17,25,32,33,42,43,48,50,51,60,64,66,67,68,69,72,73,79,82,86,87,90,91,93,97,99,102]),lush=new Set([1,4,5,8,11,13,17,18,21,22,24,25,26,30,32,33,34,42,43,46,47,48,50,51,59,60,63,64,66,67,68,69,70,71,72,73,77,78,79,82,84,86,87,90,91,93,97,99,102]),sand=new Set([6,12,23,35,53,57,61,62,83,95,100,101]),arid=new Set([2,3,6,10,12,14,15,20,22,23,26,28,31,35,38,39,41,45,49,53,54,55,58,61,62,74,78,83,85,88,92,94,95,96,101]);\nconst coverStyles=[\n {grass:[.24,.42,.16],width:1,height:1,bend:1,flowers:[[.83,.68,.30],[.63,.40,.72]],shrub:[.22,.36,.16]}, // default\n {grass:[.16,.35,.18],width:1.30,height:.86,bend:1.18,flowers:[[.78,.80,.69],[.57,.64,.32]],shrub:[.16,.33,.17]}, // forest fern/moss\n {grass:[.50,.42,.23],width:.78,height:.64,bend:1.18,flowers:[[.84,.66,.29],[.67,.40,.21]],shrub:[.37,.39,.22]}, // dry scrub\n {grass:[.27,.40,.24],width:.83,height:.85,bend:.75,flowers:[[.82,.79,.61],[.47,.52,.68]],shrub:[.25,.37,.25]}, // alpine tundra\n {grass:[.24,.48,.26],width:.78,height:1.16,bend:.60,flowers:[[.79,.71,.44],[.69,.74,.65]],shrub:[.19,.43,.23]}, // wetland reeds\n {grass:[.48,.48,.23],width:1.03,height:1.09,bend:1.14,flowers:[[.88,.70,.31],[.76,.62,.42]],shrub:[.32,.42,.20]}, // steppe/plains\n {grass:[.32,.38,.25],width:1.17,height:.73,bend:.90,flowers:[[.66,.38,.68],[.81,.55,.77]],shrub:[.37,.30,.37]}, // moor/heather\n {grass:[.29,.47,.20],width:1.38,height:1.06,bend:1.12,flowers:[[.82,.55,.30],[.72,.79,.48]],shrub:[.20,.43,.17]} // tropical ground\n];\nconst coverByBiome=new Uint8Array(104);\nfor(const [style,ids] of [\n [1,[1,11,30,66,67,71,82,86,90,99,102]],\n [2,[2,3,6,10,12,14,15,20,25,26,28,31,35,38,39,41,45,49,53,54,55,58,61,62,72,74,78,83,85,88,92,94,95,96,101]],\n [3,[0,7,16,29,36,44,52,56,70,76,80,84,89,98,103]],\n [4,[13,32,43,46,50,51,60,63,64,69,91,97]],\n [5,[5,17,22,34,47,68,79]],\n [6,[18,24,59,75,87]],\n [7,[4,8,33,48,57,73,81,93,100]]\n])for(const k of ids)coverByBiome[k]=style;\nfunction groundCoverStyle(k){return coverStyles[coverByBiome[k]||0]}\n// Keep the base footprint stable while varying the fractures and upper\n// silhouette. One seed chooses a shape independently of the geology family.\nfunction sceneryRockProfile(seed,form){\n const variants=[\n  {cap:1.04,ledge:1.08,tilt:.05,rough:.08}, // rounded glacial erratic\n  {cap:.80,ledge:.82,tilt:.26,rough:.14}, // fractured leaning boulder\n  {cap:1.20,ledge:.66,tilt:.12,rough:.10}, // flat, layered slab\n  {cap:.74,ledge:1.09,tilt:.30,rough:.18}  // angular ridge\n ];\n const v=variants[Math.floor(hash(seed,841)*4)],phase=hash(seed,842)*Math.PI*2;\n return {variant:Math.floor(hash(seed,841)*4),phase,cap:Math.min(.98,([.72,.92,.57,.81,.65][form]||.72)*v.cap),\n  ledge:Math.min(.90,([.64,.79,.48,.70,.62][form]||.64)*v.ledge),\n  dx:Math.cos(phase)*v.tilt,dz:Math.sin(phase)*v.tilt,rough:v.rough};\n}\nfunction groundTile(t,m){let arr=[],colliders=[],heroTrees=[],x0=m.x0,z0=m.z0,S=t.size;const rnd=(a,b,c)=>hash(a+Math.imul(c,137),b-Math.imul(c,193)),shade=(c,f)=>c.map(v=>clamp(v*f,0,1));function localBiome(x,z){return region(x,z)}\nfunction emit(a,b,c,col){tri(arr,a,b,c,col)}\nfunction ring(x,y,z,r,h,r2,col,n=7,lean=0){for(let i=0;i<n;i++){let a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n,A=[x+Math.cos(a)*r,y,z+Math.sin(a)*r],B=[x+Math.cos(b)*r,y,z+Math.sin(b)*r],C=[x+lean+Math.cos(b)*r2,y+h,z+Math.sin(b)*r2],D=[x+lean+Math.cos(a)*r2,y+h,z+Math.sin(a)*r2],c=shade(col,.76+.24*(.5+.5*Math.cos(a+.7)));emit(A,B,C,c);emit(A,C,D,c)}}\nfunction lump(x,y,z,rx,ry,rz,col,seed,n=8,form=0){\n const q=sceneryRockProfile(seed,form),mid=[],upper=[];\n const top=[x+rx*q.dx*.8,y+ry,z+rz*q.dz*.8],bottom=[x,y-ry*.33,z];\n for(let i=0;i<n;i++){\n  const a=q.phase+i*2*Math.PI/n+(hash(seed+i,535)-.5)*.15;\n  const r=.87+.23*hash(seed+i,531),v=.82+.18*hash(seed+i,539);\n  const ux=Math.cos(a)*q.cap*r+q.dx*.22,uz=Math.sin(a)*q.cap*r+q.dz*.22;\n  mid.push([x+Math.cos(a)*rx*r,y+ry*q.rough*hash(seed+i,22),z+Math.sin(a)*rz*r]);\n  upper.push([x+rx*Math.max(-1.08,Math.min(1.08,ux)),y+ry*q.ledge*v,z+rz*Math.max(-1.08,Math.min(1.08,uz))]);\n }\n for(let i=0;i<n;i++){\n  const j=(i+1)%n,facet=.72+.24*(.5+.5*Math.cos(i*2*Math.PI/n+q.phase+.8))+.08*hash(seed,i+540),c=shade(col,facet);\n  const band=form===1?.87+.08*hash(seed,812):.96;\n  emit(mid[i],mid[j],upper[i],shade(c,band));emit(mid[j],upper[j],upper[i],c);\n  emit(upper[i],upper[j],top,shade(c,form===1?1.19:1.10));emit(mid[j],mid[i],bottom,shade(c,.78));\n }\n}\n// 72 triangles maximum, the same as the previous three six-sided lumps.\nfunction shrub(x,y,z,R,col,seed,k){\n const style=coverByBiome[k]||0,variant=Math.floor(hash(seed,601)*4),phase=hash(seed,602)*6.2831853;\n if(style===1&&variant<2||style===7&&variant===0){\n  // Six arched fern fronds, each with three pairs of tapered leaflets.\n  for(let i=0;i<6;i++){\n   const a=phase+i*Math.PI/3,dx=Math.cos(a),dz=Math.sin(a),length=R*(.78+.30*hash(seed+i,605)),height=R*(.45+.20*hash(seed+i,606));\n   const point=t=>[x+dx*length*t,y+height*(Math.sin(t*Math.PI*.74)+.10*t),z+dz*length*t];\n   for(let j=0;j<3;j++){\n    const t=.16+j*.23,base=point(t),tip=point(t+.23),w=R*(.27-.05*j);\n    for(let side of [-1,1]){\n     const edge=[base[0]-dz*w*side+dx*length*.14,base[1]+R*.025,base[2]+dx*w*side+dz*length*.14];\n     const stem=point(t+.11),c=shade(col,.96+.15*hash(seed+i*7+j,609));\n     emit(base,edge,stem,c);emit(stem,edge,tip,shade(c,side===1?1.09:.89));\n    }\n   }\n  }\n  return;\n }\n const profile=variant===0?[.83,.46]:variant===1?[.60,.92]:variant===2?[.76,.69]:[.53,1.02];\n for(let q=0;q<3;q++){\n  const a=phase+q*2.094,b=R*(.24+.16*hash(seed+q,610)),cx=x+Math.cos(a)*b,cz=z+Math.sin(a)*b;\n  const rx=R*profile[0]*(.83+.2*hash(seed+q,611)),ry=R*profile[1]*(.76+.28*hash(seed+q,612));\n  const base=[cx,y-R*.05,cz],tip=[cx+Math.cos(a)*R*.11,y+ry,cz+Math.sin(a)*R*.11];\n  for(let i=0;i<6;i++){\n   const v=phase+i*Math.PI/3,b=v+Math.PI/3;\n   const p=[cx+Math.cos(v)*rx,y+ry*.41,cz+Math.sin(v)*rx*.84],r=[cx+Math.cos(b)*rx,y+ry*.41,cz+Math.sin(b)*rx*.84];\n   const mid=[(p[0]+r[0]+tip[0])/3,y+ry*.70,(p[2]+r[2]+tip[2])/3],c=shade(col,.74+.32*hash(seed+q*6+i,615));\n   emit(base,r,p,shade(c,.83));emit(p,r,mid,c);emit(p,mid,tip,shade(c,1.12));emit(mid,r,tip,shade(c,.97));\n  }\n }\n}\nfunction grass(x,y,z,h,col,seed,reed=false,flower=false,style=coverStyles[0]){\n const shape=Math.floor(hash(seed,713)*4),cluster=hash(seed,714)*6.2831853;\n for(let i=0;i<(cfg.groundDetail===2?3:1);i++){\n  const a=cluster+i*2.399963+(hash(seed+i,32)-.5)*.90,r=.04+hash(seed+i,45)*.14,dx=Math.cos(a),dz=Math.sin(a);\n  const w=(reed?.025:.045)*(.55+.70*hash(seed+i,89))*style.width*[1,.6,1.42,.85][shape],H=h*(.58+.61*hash(seed+i,201))*style.height*[1,1.15,.76,.90][shape];\n  const bend=style.bend*[.72,.35,1.18,1.50][shape]*(reed?.49:1),X=x+dx*r,Z=z+dz*r,Y=meshHeight(m,X,Z);\n  const base=[X,Y-.09,Z],mid=[X+dx*H*.22*bend,Y+H*.58,Z+dz*H*.22*bend],tip=[X+dx*H*.62*bend,Y+H,Z+dz*H*.62*bend];\n  const L=[base[0]-dz*w,base[1],base[2]+dx*w],R=[base[0]+dz*w,base[1],base[2]-dx*w],M=[mid[0]-dz*w*.7,mid[1],mid[2]+dx*w*.7],N=[mid[0]+dz*w*.7,mid[1],mid[2]-dx*w*.7];\n  const tint=shade(col,.88+.22*hash(seed+i,715));\n  emit(L,R,M,shade(tint,.72));emit(R,N,M,tint);\n  emit(M,N,tip,reed&&shape===1?[.43,.34,.19]:shade(tint,1.16));\n  if(flower&&i===0){const fc=style.flowers[hash(seed,45)>.5?1:0],rad=.075+.035*hash(seed,716);for(let j=0;j<5;j++){const a=j*1.257+cluster;emit(tip,[tip[0]+Math.cos(a)*rad,tip[1]+.030,tip[2]+Math.sin(a)*rad], [tip[0]+Math.cos(a+1.1)*rad,tip[1]+.030,tip[2]+Math.sin(a+1.1)*rad],shade(fc,j%2?1.06:.92));}}\n }\n}\nfunction tree(x,y,z,h,k,seed){\n const tier=!cfg.groundDetail||S>=480?0:S>=240?1:S===60&&cfg.groundTextures===3&&cfg.groundDetail===2?3:2;\n const species=lumenRange(x,z)<2850?lumenTreeSpecies(x,z,y):k,imported=cfg.quality>0&&cfg.importedAsset===true;\n const first=arr.length/6;\n woodlandTree(arr,x,y,z,h,species,seed,tier,imported);\n if(imported&&S<=120&&cfg.groundDetail>0){\n  const hero=treeHeroDescriptor(x,y,z,h,species,seed,tier);\n  if(hero)heroTrees.push({...hero,first,count:arr.length/6-first});\n }\n const trunk=h*([4,25,51,57].includes(k)?.023:[67,90,99].includes(k)?.027:k===82?.046:.035);\n colliders.push({x,z,r:Math.max(.18,trunk*1.29),trunk,treeHeight:h});\n}\n// Large plants and boulders use stable world-space positions. Coarse tiles retain only larger objects.\nlet stride=Math.max(cfg.groundPlants===1?2:1,S<=120?1:S<=240?2:S<=480?4:8),nx=S/6;if(cfg.groundPlants)for(let j=0;j<nx;j+=stride)for(let i=0;i<nx;i+=stride){let gx=x0/6+i,gz=z0/6+j,x=(gx+.14+.72*rnd(gx,gz,1))*6,z=(gz+.14+.72*rnd(gx,gz,2))*6;let y=meshHeight(m,x,z),k=localBiome(x,z),r=rnd(gx,gz,3),seed=Math.floor(rnd(gx,gz,7)*1000000);if(y<2||townClearing(x,z)||waterAt(x,z,k)>.10||landing&&Math.hypot(x-landing.x,z-landing.z)<22)continue;let f=localFeature(x,z,k);let slope=Math.max(Math.abs(meshHeight(m,x+1,z)-y),Math.abs(meshHeight(m,x,z+1)-y)),patch=noise(x/45,z/45),forest=smooth(.32,.68,noise(x/310+71,z/310-19)*.72+noise(x/85,z/85)*.28),dense=evergreen.has(k)||[1,33,48,66,67,69,73,82,86,90,93,97,99,102].includes(k);let canTree=(evergreen.has(k)||broadleaf.has(k)||f&&f.kind===1)&&y<2600&&slope<.9;\nif(canTree&&dryFootprint(x,z,2.5,k)&&r<(f&&f.kind===1?.60:dense?(.12+.70*forest):(.035+.25*forest))*(.70+.40*patch)*[0,.55,.8,1][cfg.groundPlants]){tree(x,y,z,5+(dense?22:15)*rnd(gx,gz,8),f&&f.kind===1?25:k,seed)}else if(slope<1.7&&r<.11+(arid.has(k)||snowBiomes.has(k)?.14:0)){let R=.35+Math.pow(rnd(gx,gz,9),2)*2.5;let c=k===19?[.43,.72,.76]:shade(geologyColor(k,palettes[k]),.65+.45*rnd(gx,gz,10));lump(x,y-R*.08,z,R,R*(.55+rnd(gx,gz,11)*.7),R*.83,c,seed,8,geologyStyle(k).form);colliders.push({x,z,r:R*1.05,rock:R,rz:R*.83,rise:R*(.47+rnd(gx,gz,11)*.7),bikeOnly:R<=.45})}else if(slope<.8&&arid.has(k)&&![12,23,35,62].includes(k)&&r<.24){let H=.5+rnd(gx,gz,11)*2.8;ring(x,y-.1,z,H*.09,H,H*.06,[.25,.40,.21],7);for(let a of [-1,1])ring(x+a*H*.20,y+H*.40,z,H*.065,H*.35,H*.035,[.30,.43,.22],6,a*H*.08);colliders.push({x,z,r:H*.29,trunk:H*.105,rise:H-.1})}else if(lush.has(k)&&slope<1&&r<.36){let R=.3+rnd(gx,gz,10)*.9;shrub(x,y-.08,z,R,shade(groundCoverStyle(k).shrub,.88+.24*rnd(gx,gz,12)),seed,k)}}\n// Close carpet: hundreds to thousands of separate three-dimensional blades, flowers, and stones per tile.\nif(cfg.groundPlants>=2&&S<=120){let spacing=[5,3.4,2.0][cfg.groundDetail]*(cfg.groundPlants===3?1:1.35),stride=S===60?1:3,N=Math.round(S/spacing);for(let j=0;j<N;j+=stride)for(let i=0;i<N;i+=stride){let gx=Math.round(x0/spacing)+i,gz=Math.round(z0/spacing)+j,x=x0+(i+.05+.9*rnd(gx,gz,21))*spacing,z=z0+(j+.05+.9*rnd(gx,gz,22))*spacing,y=meshHeight(m,x,z),k=localBiome(x,z),r=rnd(gx,gz,23),seed=Math.floor(rnd(gx,gz,24)*1e6);if(y<2||townClearing(x,z)||waterAt(x,z,k)>.10||landing&&Math.hypot(x-landing.x,z-landing.z)<10)continue;let f=localFeature(x,z,k);let slope=Math.max(Math.abs(meshHeight(m,x+.6,z)-y),Math.abs(meshHeight(m,x,z+.6)-y))/.6,patch=noise(x/12,z/12),snow=[16,52].includes(k)||snowBiomes.has(k)&&y>1200||y>3800;\nif((lush.has(k)||f)&&!snow&&slope<1.2&&r<.55+patch*.40){let reed=!!f||[13,32,43,46,51,60,63,69].includes(k),style=groundCoverStyle(k),col=style.grass;grass(x,y,z,(reed?.48:.18)+rnd(gx,gz,25)*(reed?.65:.42),shade(col,.74+.43*rnd(gx,gz,26)),seed,reed,r<.09&&S===60,style)}else if(r<(snow||sand.has(k)?.10:.22)){let R=.07+rnd(gx,gz,25)*.22;lump(x,y-.02,z,R,R*.6,R*.8,shade(geologyColor(k,palettes[k],.5),.7+.5*rnd(gx,gz,26)),seed,5,geologyStyle(k).form)}else if(arid.has(k)&&!snow&&r<.18&&slope<.7){grass(x,y,z,.15+rnd(gx,gz,25)*.3,groundCoverStyle(k).grass,seed,false,false,groundCoverStyle(k))}}}\n// Ground-only small features, separate from the ordinary plant density setting.\nif(S<=240){let step=S<=120?12:24;for(let zz=step*.5;zz<S;zz+=step)for(let xx=step*.5;xx<S;xx+=step){let x=x0+xx,z=z0+zz,y=meshHeight(m,x,z),k=localBiome(x,z),f=localFeature(x,z,k),r=hash(Math.floor(x/step)+397,Math.floor(z/step)-133);if(y<3||townClearing(x,z))continue;\nif(f&&f.water<.30&&f.d<.96&&r<.7&&dryFootprint(x,z,2,k)){if(f.kind===2){if(r<.24){ring(x,y-.12,z,.25,1.1,.08,[.27,.21,.13],5);ring(x+.6,y-.1,z,.17,.6,.03,[.30,.24,.15],4);colliders.push({x,z,r:.30,rise:.98},{x:x+.6,z,r:.20,rise:.5});}grass(x,y,z,1.1,groundCoverStyle(k).grass,Math.floor(r*1e6),true,false,groundCoverStyle(k));}else if(r<.15&&cfg.groundPlants<2&&dryFootprint(x,z,3,k))tree(x,y,z,7+r*35,25,Math.floor(r*1e6));}\nlet a=meshHeight(m,x+2,z)-meshHeight(m,x-2,z),b=meshHeight(m,x,z+2)-meshHeight(m,x,z-2),slope=Math.hypot(a,b)/4;\nif(slope>.65&&slope<2.0&&r<.13&&cfg.groundPlants&&waterAt(x,z,k)<.06){let R=.5+r*7;lump(x,y-.10,z,R,R*.7,R*.65,[.43,.40,.35],Math.floor(r*1e6),5);colliders.push({x,z,r:R*1.05,rock:R,rz:R*.65,rise:R*.7-.10});}\n}}\nfor(let i=0;i<arr.length;i+=6){arr[i]-=x0;arr[i+2]-=z0}return {vertices:new Float32Array(arr),x0,z0,colliders,heroTrees};}\n// The same botanical profile is used for airborne and walking meshes.\n// Tiers add secondary limbs and sprays without changing the main trunk.\n// Generated by tools/art/import-models.py; five integers: xyz / 10000, atlas UV pixels.\nconst importedModelMeshes={};\nconst importedHeroCounts={};\n// Static imported meshes share the existing six-float scenery vertex stream.\n// Generated coordinates have unit height, centred X/Z, and ground-level Y.\nfunction emitImportedModel(arr,id,x,y,z,height,phase,shade=.5,groundOffset=0,widthFactor=1){\n const a=Object.prototype.hasOwnProperty.call(importedModelMeshes,id)?importedModelMeshes[id]:null;\n return emitPackedTree(arr,a,x,y,z,height,phase,shade,groundOffset,widthFactor);\n}\nfunction emitPackedTree(arr,a,x,y,z,height,phase,shade=.5,groundOffset=0,widthFactor=1){\n if(!a||!Number.isFinite(height)||height<=0)return false;\n const cs=Math.cos(phase),sn=Math.sin(phase),color=28+Math.max(.02,Math.min(.98,shade));\n for(let i=0;i<a.length;i+=5){\n  const X=a[i]*.0001*height*widthFactor,Y=(a[i+1]*.0001-groundOffset)*height,Z=a[i+2]*.0001*height*widthFactor;\n  arr.push(x+X*cs-Z*sn,y+Y,z+X*sn+Z*cs,color,2+a[i+3]+.125,2+a[i+4]+.125);\n }\n return true;\n}\nconst woodlandStyles=[\n {width:1,stretch:1,lean:1,foliage:null,bark:null},\n {width:.82,stretch:1.13,lean:.50,foliage:[.125,.30,.20],bark:[.37,.22,.14]}, // tall conifers\n {width:1.15,stretch:1.07,lean:1.15,foliage:[.155,.43,.20],bark:[.32,.25,.16]}, // rainforest\n {width:.79,stretch:1.11,lean:.66,foliage:[.42,.55,.22],bark:[.69,.64,.51]}, // aspen/birch\n {width:1.16,stretch:.87,lean:1.48,foliage:[.42,.44,.19],bark:[.42,.30,.18]}, // savanna scrub\n {width:.93,stretch:1.08,lean:1.10,foliage:[.23,.38,.205],bark:[.32,.25,.17]}, // floodplain canopy\n {width:.77,stretch:1.14,lean:.60,foliage:[.33,.53,.18],bark:[.43,.41,.21]}, // bamboo\n {width:.87,stretch:.91,lean:1.67,foliage:[.20,.38,.24],bark:[.39,.29,.22]}, // windswept coast\n {width:.87,stretch:1.16,lean:.58,foliage:[.81,.52,.13],bark:[.68,.62,.49]}, // golden aspen\n {width:.79,stretch:1.17,lean:.42,foliage:[.12,.31,.18],bark:[.40,.205,.132]}, // redwoods\n {width:1.03,stretch:1.05,lean:1.10,foliage:[.21,.47,.22],bark:[.44,.335,.235]} // palms\n];\nconst woodlandStyleByBiome=new Uint8Array(104);\nfor(const [style,ids] of [\n [1,[11,30,71,84,98]],[2,[33,48,66,86,93,102]],[3,[67,90]],\n [4,[17,72]],[5,[13,32,60,64,69,91,97]],[6,[73]],\n [7,[24,59,81]],[8,[99]],[9,[82]],[10,[4,25,51,57]]\n])for(const k of ids)woodlandStyleByBiome[k]=style;\nfunction woodlandStyle(k){return woodlandStyles[woodlandStyleByBiome[k]||0]}\n// One replacement slot per distinct procedural tree shape/material family.\n // Biome palette/shape variants which produce identical tree families share\n // a slot; mixed forest retains separate conifer and broadleaf choices.\nconst treeAssetSlots=[\n {id:'tree-fir',title:'Alpine fir',biome:11},\n {id:'tree-broadleaf',title:'Broadleaf',biome:18},\n {id:'tree-aspen',title:'Aspen / birch',biome:67},\n {id:'tree-golden-aspen',title:'Golden aspen',biome:99},\n {id:'tree-redwood',title:'Redwood',biome:82},\n {id:'tree-rainforest',title:'Rainforest canopy',biome:33},\n {id:'tree-rainforest-conifer',title:'Rainforest conifer',biome:48},\n {id:'tree-mixed-conifer',title:'Mixed-forest conifer',biome:1},\n {id:'tree-savanna',title:'Savanna scrub tree',biome:17},\n {id:'tree-floodplain',title:'Floodplain tree',biome:13},\n {id:'tree-swamp',title:'Swamp tree',biome:69},\n {id:'tree-bamboo',title:'Bamboo grove tree',biome:73},\n {id:'tree-coastal',title:'Windswept coastal tree',biome:24},\n {id:'tree-palm',title:'Palm',biome:25}\n];\nfunction woodlandIsFir(k,choice){return [11,30,71,82,84,98].includes(k)||([1,48,66,86,102].includes(k)&&choice<.61)}\nfunction treeAssetSlot(k,fir){\n const style=woodlandStyleByBiome[k]||0;\n switch(style){\n  case 1:return 'tree-fir';\n  case 2:return fir?'tree-rainforest-conifer':'tree-rainforest';\n  case 3:return 'tree-aspen';\n  case 4:return 'tree-savanna';\n  case 5:return k===69||k===97?'tree-swamp':'tree-floodplain';\n  case 6:return 'tree-bamboo';\n  case 7:return 'tree-coastal';\n  case 8:return 'tree-golden-aspen';\n  case 9:return 'tree-redwood';\n  case 10:return 'tree-palm';\n  default:return fir?'tree-mixed-conifer':'tree-broadleaf';\n }\n}\n// A bare slot name is a near model and can also be used for flight if it\n// stays within the flight budget. Optional -near and -flight files allow\n// distinct geometry. Distant silhouettes and Low remain procedural.\nfunction treeAssetCandidates(slot,tier){\n return tier>=2?[slot+'-near',slot]:tier>=0?[slot+'-flight',slot]:[];\n}\nfunction treeReplacementModel(slot,tier,models=importedModelMeshes){\n const max=tier>=2?512:48;\n for(const id of treeAssetCandidates(slot,tier))if(Object.prototype.hasOwnProperty.call(models,id)&&models[id].length>0&&models[id].length/15<=max)return id;\n return null;\n}\n// A tree's age/exposure creates four recognizable growth forms within each\n// family, not four unrelated procedural species. The same seed determines\n// its dimensions, crown spacing and tint at every LOD; only tessellation changes.\n// [width, height, lean, crown lift, crown depth, spread, fir taper, asymmetry,\n//  foliage light, foliage warmth, bark light]\nconst woodlandGrowthForms=[\n {name:'slender',width:.84,height:1.06,lean:.68,lift:.035,depth:.91,spread:.91,taper:.74,asym:.065,light:.96,warm:-.07,bark:1.05},\n {name:'spreading',width:1.15,height:.95,lean:.93,lift:-.032,depth:1.04,spread:1.08,taper:.49,asym:.085,light:1.06,warm:.035,bark:.98},\n {name:'weathered',width:1.02,height:.98,lean:1.68,lift:.005,depth:.96,spread:1.01,taper:.61,asym:.20,light:.90,warm:.075,bark:.88},\n {name:'full-crowned',width:1.03,height:1.02,lean:1.12,lift:-.013,depth:1.15,spread:.97,taper:.59,asym:.13,light:1.02,warm:-.025,bark:1.04}\n];\n// Family-specific canopy character: distinct profiles remain recognizable\n// even when the individual seed picks the same growth form.\nconst woodlandCrownFamilies={\n 'tree-fir':{lift:0,depth:1,spread:1,taper:.05,bend:.81},\n 'tree-broadleaf':{lift:0,depth:1,spread:1,taper:0,bend:1},\n 'tree-aspen':{lift:.03,depth:1.12,spread:.86,taper:0,bend:.8},\n 'tree-golden-aspen':{lift:.017,depth:1.03,spread:.98,taper:0,bend:.8},\n 'tree-redwood':{lift:.027,depth:1.02,spread:.83,taper:.06,bend:.62},\n 'tree-rainforest':{lift:.045,depth:.85,spread:1.04,taper:0,bend:.87},\n 'tree-rainforest-conifer':{lift:.026,depth:1,spread:1.08,taper:-.10,bend:.96},\n 'tree-mixed-conifer':{lift:.012,depth:1,spread:1,taper:-.035,bend:1},\n 'tree-savanna':{lift:.005,depth:.80,spread:1.02,taper:0,bend:1.26},\n 'tree-floodplain':{lift:-.025,depth:.95,spread:1.06,taper:0,bend:1.12},\n 'tree-swamp':{lift:-.018,depth:1.03,spread:.94,taper:0,bend:1.32},\n 'tree-bamboo':{lift:.035,depth:1.06,spread:.76,taper:0,bend:1.14},\n 'tree-coastal':{lift:-.025,depth:.86,spread:1.04,taper:0,bend:1.50},\n 'tree-palm':{lift:0,depth:1,spread:1,taper:0,bend:1.04}\n};\nconst woodlandGrowthByFamily=Object.fromEntries(Object.entries(woodlandCrownFamilies).map(([id,family])=>[id,\n woodlandGrowthForms.map(form=>({...form,lift:form.lift+family.lift,depth:form.depth*family.depth,\n  spread:form.spread*family.spread,taper:Math.min(.82,Math.max(.40,form.taper+family.taper)),\n  lean:form.lean*family.bend}))]));\nfunction woodlandGrowth(k,seed,fir){\n return woodlandGrowthByFamily[treeAssetSlot(k,fir)][Math.min(3,Math.floor(hash(seed,651)*4))];\n}\nfunction woodlandDimensions(style,rand,growth){\n return {width:style.width*(.88+.24*rand(310))*growth.width,\n         height:style.stretch*(.92+.16*rand(311))*growth.height};\n}\n// High-detail meshes are never embedded in the scenery worker. Workers\n// get only the small count map and retain the ordinary mesh as fallback.\nfunction treeHeroModel(slot,counts=typeof importedHeroCounts==='undefined'?{}:importedHeroCounts){\n const id=slot+'-hero',n=counts[id];\n return Number.isInteger(n)&&n>0&&n<=20000?id:null;\n}\nfunction treeHeroDescriptor(x,y,z,h,k,seed,tier){\n if(tier<2)return null;\n const rand=i=>hash(seed,i+271),style=woodlandStyle(k),fir=woodlandIsFir(k,rand(2));\n const id=treeHeroModel(treeAssetSlot(k,fir));\n if(!id)return null;\n const growth=woodlandGrowth(k,seed,fir),{width,height}=woodlandDimensions(style,rand,growth);\n const sun=(.86+.23*rand(3))*(.5+.5*growth.light);\n return {id,x,y,z,height:h*height,phase:6.2831853*rand(1),shade:.5+(sun-1)*.65,width:width/height,triangles:importedHeroCounts[id]};\n}\nfunction woodlandTree(arr,x,y,z,h,k,seed,tier,imported=false){\n const rand=i=>hash(seed,i+271),pi2=6.2831853,phase=pi2*rand(1),style=woodlandStyle(k);\n const palm=[4,25,51,57].includes(k),pale=[67,90,99].includes(k);\n const fir=woodlandIsFir(k,rand(2));\n const flat=k===17||k===72,swamp=k===69||k===97;\n // Use the same growth variation for authored assets and their procedural\n // fallback; retain the root anchor, trunk thickness and material IDs.\n const growth=woodlandGrowth(k,seed,fir),dims=woodlandDimensions(style,rand,growth);\n const widthScale=dims.width,heightScale=dims.height;\n const rawBark=style.bark||(pale?[.69,.64,.51]:k===82?[.40,.205,.132]:palm?[.44,.335,.235]:[.325,.234,.169]);\n const bark=rawBark.map(v=>Math.min(.98,v*growth.bark));\n const foliage=style.foliage||(k===99?[.82,.53,.103]:pale?[.36,.54,.175]:palm?[.19,.48,.228]:\n  fir?[.106,.302,.222]:flat?[.40,.46,.163]:swamp?[.21,.37,.205]:[.212,.427,.166]);\n const sun=.86+.23*rand(3),assetSun=sun*(.5+.5*growth.light),warm=rand(4)-.5+growth.warm;\n const leaf=[foliage[0]*(1+warm*.39)*growth.light,foliage[1]*(.88+.22*rand(319))*growth.light,foliage[2]*(1-warm*.31)*growth.light];\n // Atlas readiness is forwarded by the streaming worker. Replacing a\n // species changes only its visual mesh; deterministic positions, height\n // variation, ground support and the underlying colliders stay unchanged.\n if(imported&&tier>=0){\n  const replacement=treeReplacementModel(treeAssetSlot(k,fir),tier);\n  if(replacement&&emitImportedModel(arr,replacement,x,y,z,h*heightScale,phase,.5+(assetSun-1)*.65,.045,widthScale/heightScale))return;\n }\n // Red offsets are material IDs for bark, foliage and perforated leaf sprays.\n const paint=(c,f,tag)=>[tag+Math.min(.99,c[0]*f),Math.min(.99,c[1]*f),Math.min(.99,c[2]*f)];\n const green=(f,spray=false)=>paint(leaf,f*sun,spray?12:10);\n const pt=(a,r,t)=>[x+h*r*Math.cos(a),y+h*t*heightScale,z+h*r*Math.sin(a)];\n const ringPoint=(p,a,r,dy)=>[p[0]+h*r*Math.cos(a),p[1]+h*dy*heightScale,p[2]+h*r*Math.sin(a)];\n const emit=(a,b,c,col)=>tri(arr,a,b,c,col);\n function wood(a,b,r,R,n,gain=1){\n  let v=ringPoint(a,phase,r,0),w=ringPoint(b,phase,R,0);\n  for(let i=1;i<=n;i++){\n   const u=phase+i*pi2/n,A=ringPoint(a,u,r,0),B=ringPoint(b,u,R,0);\n   const c=paint(bark,gain*(.79+.22*Math.cos(u-.74)+.12*rand(31+i)),8);\n   emit(v,A,w,c);if(R)emit(w,A,B,c);v=A;w=B;\n  }\n }\n // Leaves remain opaque depth-tested cutouts. Pack corner UVs into the\n // otherwise unused integer part of G/B for tag 12, so vertex stride and\n // worker mesh formats stay identical.\n function leafTri(a,b,c,gain,uvA,uvB,uvC){\n  const col=green(gain,true);\n  const tag=(uv)=>[col[0],col[1]+2+uv[0]*8,col[2]+2+uv[1]*8];\n  arr.push(...a,...tag(uvA),...b,...tag(uvB),...c,...tag(uvC));\n }\n function spray(base,a,len,w,rise,gain){\n  const tip=ringPoint(base,a,len,rise),mid=ringPoint(base,a,len*.5,rise*.55);\n  const L=ringPoint(mid,a-1.570796,w,0),R=ringPoint(mid,a+1.570796,w,0);\n  leafTri(base,L,tip,gain,[.5,0],[0,.5],[.5,1]);\n  leafTri(base,tip,R,gain*.91,[.5,0],[.5,1],[1,.5]);\n }\n // Orient tapered limb rings perpendicular to the branch axis rather than\n // using horizontal trunk rings. Terminating limbs need only three faces.\n function limb(a,b,r,R,gain){\n  const d=b.map((v,i)=>v-a[i]),n=Math.hypot(...d)||1,D=d.map(v=>v/n);\n  const horiz=Math.hypot(D[0],D[2]);\n  const U=horiz>.001?[-D[2]/horiz,0,D[0]/horiz]:[1,0,0];\n  const V=[D[1]*U[2]-D[2]*U[1],D[2]*U[0]-D[0]*U[2],D[0]*U[1]-D[1]*U[0]];\n  const point=(p,q,r)=>p.map((v,i)=>v+h*r*(U[i]*Math.cos(q)+V[i]*Math.sin(q)));\n  for(let i=0;i<3;i++){\n   const q=i*pi2/3,Q=(i+1)*pi2/3,A=point(a,q,r),B=point(a,Q,r);\n   const C=R?point(b,q,R):b,E=R?point(b,Q,R):b;\n   const col=paint(bark,gain*(.77+.12*i),8);\n   emit(A,B,C,col);if(R)emit(B,E,C,col);\n  }\n }\n // Deterministic binary branching, depth one on Balanced and a second\n // fork on some Ultra broadleaf limbs. Bounded by the nearby mesh tier.\n function growBranch(a,b,r,angle,len,depth,key,gain){\n  limb(a,b,r,depth?r*.46:0,.88);\n  if(!depth){\n   const reach=len*(.90+.30*rand(key+1800));\n   spray(b,angle,reach,reach*.36,.04+reach*.16,gain);\n   return;\n  }\n  for(const side of [-1,1]){\n   const q=angle+side*(.53+.34*rand(key+1900+side));\n   const tip=ringPoint(b,q,len*(.78+.22*rand(key+2001+side)),.025+.045*rand(key+2010+side));\n   growBranch(b,tip,r*.49,q,len*.61,depth-1,key*2+(side+1)/2+3,gain*(.90+.13*rand(key+2100+side)));\n  }\n }\n const thickness=palm?.023:pale?.027:k===82?.046:.035;\n const lean=(palm?.116:.028*rand(8))*style.lean*growth.lean,top=(palm?.78:fir?.94:.68)+growth.lift*.45;\n // The canopy leans toward a deterministic wind-facing sector. This is\n // applied only to the outer foliage and branches, never the rooted stem.\n const wind=phase+pi2*rand(620);\n const crownRadius=(angle,r)=>r*(1+growth.asym*(.74*Math.cos(angle-wind)+.26*Math.cos(2*(angle-wind))));\n const coniferHeight=u=>.225+.57*u+growth.lift*(1-u);\n const coniferWidth=u=>1-growth.taper*u;\n const crownLevel=(flat?.695:swamp?.60:.605)+growth.lift;\n const stem=t=>pt(phase,lean*(t/top)**2,t);\n // Three crossed, opaque silhouette cards for far-away trees. No texture\n // lookups, alpha sorting or camera-dependent orientation. Use the same seed,\n // crown palette and dimensions as the nearby mesh.\n if(tier===-1){\n  const crown=(palm?.37:fir?.24:flat?.45:swamp?.22:pale?.24:.32)*widthScale*growth.spread;\n  for(let i=0;i<3;i++){\n   const a=phase+i*pi2/6,at=(r,t)=>pt(a,r,t),cross=(r,t)=>pt(a+Math.PI,r,t);\n   const base=at(.027,-.34),other=cross(.027,-.34),L=at(.019,top),R=cross(.019,top);\n   emit(base,other,L,paint(bark,.79,8));emit(other,R,L,paint(bark,.79,8));\n   if(fir){\n    for(let j=0;j<3;j++){\n     const u=j/2,b=coniferHeight(u),w=crown*coniferWidth(u),tip=stem(Math.min(1.045,b+(.43-.12*u)*growth.depth));\n     emit(at(crownRadius(a,w),b),cross(crownRadius(a+Math.PI,w),b),tip,green(.84+.16*u));\n    }\n   }else if(palm){\n    const mid=stem(top);\n    emit(at(crownRadius(a,crown),top-.13*growth.depth),cross(crownRadius(a+Math.PI,crown),top-.13*growth.depth),mid,green(.87));\n    emit(at(crown*.67,top+.065*growth.depth),cross(crown*.67,top+.065*growth.depth),stem(top+.13*growth.depth),green(1.08));\n   }else{\n    const t=crownLevel+.035,bottom=stem(t-(flat?.12:.25)*growth.depth),peak=stem(t+(flat?.14:.30)*growth.depth),l=at(crownRadius(a,crown),t),r=cross(crownRadius(a+Math.PI,crown),t);\n    emit(bottom,l,r,green(.73));emit(l,peak,r,green(1.05));\n   }\n  }\n  return;\n }\n const sides=[3,4,6,9][tier];\n if(tier>=2){\n  wood(stem(-.055),stem(.09),thickness*1.65,thickness,sides,.80);\n  wood(stem(.09),stem(.43),thickness,thickness*.78,sides);\n  wood(stem(.43),stem(top),thickness*.78,thickness*(palm?.63:.25),sides,.88);\n  if(tier===3)for(let i=0;i<5;i++){\n   const a=phase+i*1.257,tip=pt(a,.085+.034*rand(14+i),-.027);\n   const root=stem(.076+.051*rand(i+20)),l=pt(a-.64,.046,-.015),r=pt(a+.64,.046,-.015);\n   emit(root,l,tip,paint(bark,.79,8));emit(root,tip,r,paint(bark,.58,8));\n  }\n }else wood(stem(-.065),stem(top),thickness*1.25,thickness*.45,sides);\n if(palm){\n  const base=stem(top),count=[6,8,10,13][tier];\n  for(let i=0;i<count;i++){\n   const a=phase+i*2.39996,len=crownRadius(a,(.29+.17*rand(50+i))*widthScale*growth.spread),up=(.075+.12*rand(67+i))*growth.depth;\n   const ridge=ringPoint(base,a,len*.48,up),end=ringPoint(base,a,len,up-(.29*rand(81+i)+.046)*growth.depth);\n   for(let side of [-1,1]){\n    const edge=ringPoint(ridge,a+side*1.571,.048*growth.depth,-.034);\n    emit(base,ridge,edge,green(.93+.15*side));\n    if(tier>=2)leafTri(edge,ridge,end,.93+.15*side,[0,.5],[.5,0],[.5,1]);\n    else emit(edge,ridge,end,green(.81+.15*side));\n    if(tier===3)for(let j=1;j<=4;j++){\n     const mid=ridge.map((v,d)=>v+(end[d]-v)*j*.18);\n     leafTri(mid,ringPoint(mid,a+side*.99,.093-j*.008,-.067),ringPoint(mid,a,.037,-.009),.95+.24*rand(i*6+j),[.5,0],[0,.5],[.5,1]);\n    }\n   }\n  }\n }else if(fir){\n  const bands=[3,3,5,6][tier],N=[5,7,9,12][tier],wide=(.208+.062*rand(53))*widthScale*growth.spread;\n  for(let j=0;j<bands;j++){\n   const u=j/(bands-1),t=coniferHeight(u),r=wide*coniferWidth(u);\n   const tip=stem(Math.min(1.045,t+(.21+.22*(1-u))*growth.depth)),base=stem(t),core=stem(t+.039);\n   let last;\n   for(let i=0;i<=N;i++){\n    const a=phase+j*.86+i*pi2/N,id=100+j*41+i%N;\n    const b=ringPoint(base,a,crownRadius(a,r*(.78+.31*rand(id))),(.085*rand(id+19)-.039)*growth.depth);\n    if(last){\n     const gain=.78+.29*u+.15*Math.cos(a)+.092*rand(id);\n     emit(tip,last,b,green(gain));\n     if(tier>=1)emit(core,b,last,green(gain*.65));\n     if(tier>=2&&((i===Math.floor(N*.4))||(tier===3&&i===Math.floor(N*.85)))){\n      const dir=a-.31*pi2/N,tip=ringPoint(base,dir,crownRadius(dir,r*.73),-.055*growth.depth);\n      growBranch(stem(t+.075),tip,.010*(1-.45*u),dir,r*.34*growth.spread,1,300+j*41+i,gain*1.02);\n     }\n    }\n    last=b;\n   }\n  }\n }else{\n  const count=[1,3,5,7][tier],N=[6,5,6,7][tier],width=(flat?.46:swamp?.20:pale?.235:.32)*widthScale*growth.spread;\n  for(let j=0;j<count;j++){\n   const a=phase+j*2.39996,t=crownLevel;\n   const d=j?crownRadius(a,width*(.49+.18*rand(54+j))):0;\n   const base=pt(a,d,t+(j?.12*rand(90+j):.128)*growth.depth);\n   const r=width*(count===1?1:j?.53+.149*rand(63+j):.76);\n   const tall=(flat?.126:swamp?.315:.234)*(j?.74+.34*rand(70+j):1.12)*growth.depth;\n   if(tier>=2&&j){\n    // The lower branch forks outward just beneath its crown. The second\n    // recursive level is confined to alternating Ultra boughs.\n    const fork=ringPoint(base,a,r*.14,-tall*.51);\n    growBranch(stem(.288+.15*rand(j+81)),fork,.017,a,r*.55,tier===3&&j%2===1?2:1,500+j*17,1.04);\n   }\n   const hull=tier>=2?r*.85:r;\n   const peak=ringPoint(base,a,hull*.16,tall),bottom=ringPoint(base,a,0,-tall*.61);\n   let prev,upper;\n   for(let i=0;i<=N;i++){\n    const angle=a+pi2*i/N,id=120+j*31+i%N;\n    const b=ringPoint(base,angle,crownRadius(angle,hull*(.82+.32*rand(id))),(.21*rand(id+9)-.14)*tall);\n    const c=ringPoint(base,angle+.24,crownRadius(angle+.24,hull*.77),tall*(.45+.27*rand(id+17)));\n    if(prev){\n     const gain=.83+.18*Math.cos(angle-.47)+.19*rand(id)+(j===0?.13:0);\n     emit(prev,b,bottom,green(gain*.62));\n     if(tier>=2){\n      if(tier===3){\n       emit(prev,b,upper,green(gain));emit(upper,b,c,green(gain*1.09));emit(upper,c,peak,green(gain*1.24));\n      }else emit(prev,b,peak,green(gain*1.07));\n      if(tier===3||tier===2){\n       const edge=ringPoint(base,angle-.37,crownRadius(angle-.37,r*(1+.20*rand(id))),tall*(rand(id+11)-.36));\n       // Cutout outer foliage, with an opaque inner crown for distant fullness.\n       leafTri(prev,b,edge,gain*.94,[0,.5],[.5,0],[.5,1]);\n\n      }\n     }else emit(prev,b,peak,green(gain*1.07));\n    }\n    prev=b;upper=c;\n   }\n  }\n }\n}\n// Decide whether this deterministic cell can contain a tree before doing\n// expensive height, bank and water checks for a distant-only tile.\nconst detailTreeBiomes=new Set([1,4,8,11,13,17,18,24,25,30,32,33,43,48,51,59,60,66,67,69,71,73,82,84,86,90,91,93,97,99,102]);\nconst detailDenseTrees=new Set([1,30,33,48,66,67,69,71,73,82,84,86,90,91,93,97,99,102]);\nfunction detailTreeCandidate(k,chance){\n return detailTreeBiomes.has(k)&&chance<(detailDenseTrees.has(k)?.94:k===17?.18:k===25?.14:.36);\n}\nfunction detailTile(ix,iz,distant=false){let arr=[];const x0=ix*DETAIL,z0=iz*DETAIL,groundCache=new Map(),wetCache=new Map();function wetVertex(x,z){let key=x+\",\"+z;if(!wetCache.has(key))wetCache.set(key,waterAt(x,z)>.5||ground(x,z)<=0?1:0);return wetCache.get(key)}function ground(x,z){let k=x+\",\"+z;if(groundCache.has(k))return groundCache.get(k);let h=Math.max(0,height(x,z));groundCache.set(k,h);return h;}\nfunction cone(x,y,z,r,h,col,n=6){let top=[x,y+h,z];for(let i=0;i<n;i++){let a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;tri(arr,[x+r*Math.cos(a),y,z+r*Math.sin(a)],[x+r*Math.cos(b),y,z+r*Math.sin(b)],top,col.map(v=>v*(.78+.22*(i%3)/2)))}}\nfunction rock(x,y,z,r,h,col,k=0){\n const shape=geologyStyle(k).form,seed=Math.floor(hash(Math.floor(x),Math.floor(z))*1e6),q=sceneryRockProfile(seed,shape);\n if(cfg.quality===0||q.variant===0){\n  // Keep the cheapest six-triangle proxy on Low and some rounder rocks.\n  const pts=Array.from({length:6},(_,i)=>{\n   const a=q.phase+i*Math.PI/3,rr=.83+.17*hash(seed+i,856);\n   return [x+r*rr*Math.cos(a),y,z+r*rr*Math.sin(a)];\n  });\n  const peak=[x+r*q.dx,y+h,z+r*q.dz];\n  for(let i=0;i<6;i++)tri(arr,pts[i],pts[(i+1)%6],peak,col.map(v=>v*(.73+.27*hash(seed+i,857))));\n  return;\n }\n // Two offset ridge points split the old cone silhouette into a broad\n // broken slab / crag, with the same six triangles and no footprint growth.\n const pts=Array.from({length:4},(_,i)=>{\n  const a=q.phase+i*Math.PI/2+.29,rr=.90+.10*hash(seed+i,858);\n  return [x+r*rr*Math.cos(a),y,z+r*rr*Math.sin(a)];\n });\n const rx=Math.cos(q.phase)*r*q.cap*.66,rz=Math.sin(q.phase)*r*q.cap*.66;\n const A=[x-rx+r*q.dx*.3,y+h*q.ledge,z-rz+r*q.dz*.3],B=[x+rx+r*q.dx*.4,y+h,z+rz+r*q.dz*.4];\n const c=i=>col.map(v=>v*(.72+.26*hash(seed+i,859)));\n tri(arr,pts[0],pts[1],B,c(0));tri(arr,pts[1],pts[2],A,c(1));tri(arr,pts[1],A,B,c(2));\n tri(arr,pts[2],pts[3],A,c(3));tri(arr,pts[3],pts[0],B,c(4));tri(arr,pts[3],B,A,c(5));\n}\nfunction scrub(x,y,z,r,h,k){\n const col=groundCoverStyle(k).shrub,seed=Math.floor(hash(Math.floor(x),Math.floor(z))*1e6),phase=hash(seed,871)*6.2831853;\n const shape=Math.floor(hash(seed,872)*3),top=[x+r*.14*Math.cos(phase),y+h*[.72,.93,1][shape],z+r*.14*Math.sin(phase)];\n const pts=Array.from({length:5},(_,i)=>{const a=phase+i*2*Math.PI/5,rr=r*(.70+.30*hash(seed+i,873));return [x+rr*Math.cos(a),y+h*.16*hash(seed+i,874),z+rr*Math.sin(a)]});\n for(let i=0;i<5;i++)tri(arr,pts[i],pts[(i+1)%5],top,col.map(v=>v*(.73+.34*hash(seed+i,875))));\n}\nfunction box(x,y,z,sx,sy,sz,col){let p=[[x-sx,y,z-sz],[x+sx,y,z-sz],[x+sx,y,z+sz],[x-sx,y,z+sz],[x-sx,y+sy,z-sz],[x+sx,y+sy,z-sz],[x+sx,y+sy,z+sz],[x-sx,y+sy,z+sz]],faces=[[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]];for(let f of faces){tri(arr,p[f[0]],p[f[1]],p[f[2]],col);tri(arr,p[f[0]],p[f[2]],p[f[3]],col)}}\nfunction hoodoo(x,y,z,r,h,col,k){for(let n=0;n<3;n++)rock(x,y+h*n*.22,z,r*(1-.18*n),h*.28,col.map(v=>v*(1+.05*n)),k);rock(x,y+h*.72,z,r*.85,h*.18,col.map(v=>v*1.08),k);}\nfunction mushroom(x,y,z,r,h){cone(x,y,z,r*.16,h*.72,[.76,.68,.57],6);for(let i=0;i<8;i++){let a=i*Math.PI/4,b=(i+1)*Math.PI/4;tri(arr,[x,y+h,z],[x+Math.cos(a)*r,y+h*.84,z+Math.sin(a)*r],[x+Math.cos(b)*r,y+h*.84,z+Math.sin(b)*r],[.67,.24,.58])}}\nconst grove=lumenRange(x0+240,z0+240)<2850;let grid=(grove?[0,8,18,22]:[0,4,7,11])[cfg.density]||4;for(let j=0;j<grid;j++)for(let i=0;i<grid;i++){\nlet gx=ix*grid+i,gz=iz*grid+j,x=x0+(i+.12+.76*hash(gx+98,gz))*DETAIL/grid,z=z0+(j+.12+.76*hash(gx,gz+81))*DETAIL/grid;if(hash(gx+913,gz-721) > (grove?.075+(cfg.quality>0?.78:.68)*lumenForestCover(x,z):.28+.65*noise(x/850,z/850)**2))continue;let mx=biomeMix(x,z),pick=hash(gx+100,gz-25),k=mx[0];for(let q=0;q<mx[1].length;q++){pick-=mx[2][q];if(pick<=0){k=mx[1][q];break}}let chance=hash(gx+11,gz-43),treeCandidate=detailTreeCandidate(k,chance);if(distant&&!treeCandidate)continue;let y=height(x,z,mx),h=(7+hash(gx-21,gz+31)*17)*(grove?1.42:1);if(y<4||townClearing(x,z,Math.max(4,h*.34))||!dryFootprint(x,z,Math.max(4,h*.34),mx[0]))continue;let slope=Math.max(Math.abs(height(x+8,z)-y),Math.abs(height(x,z+8)-y));if(slope>(grove?6:13)&&![2,8,20,28,29].includes(k))continue;\nlet st=SIZE/[20,40,60][cfg.quality],ax=Math.floor(x/st)*st,az=Math.floor(z/st)*st,fx=(x-ax)/st,fz=(z-az)/st;let wa=wetVertex(ax,az),wb=wetVertex(ax+st,az),wc=wetVertex(ax,az+st),wd=wetVertex(ax+st,az+st),wet=fx+fz<=1?wa*(1-fx-fz)+wb*fx+wc*fz:wd*(fx+fz-1)+wc*(1-fx)+wb*(1-fz);if(wet>.08)continue;let A=ground(ax,az),B=ground(ax+st,az),C=ground(ax,az+st),D=ground(ax+st,az+st);y=fx+fz<=1?A+(B-A)*fx+(C-A)*fz:D+(C-D)*(1-fx)+(B-D)*(1-fz);y-=1;\nif(treeCandidate&&y<2200){\n  woodlandTree(arr,x,y,z,h,grove?lumenTreeSpecies(x,z,y):k,Math.floor(hash(gx-44,gz+31)*1000000),distant?-1:cfg.groundTextures===3&&cfg.density===3?1:0,cfg.quality>0&&cfg.importedAsset===true);\n}\nelse if(distant)continue;\nelse if(k===19&&chance<.45){for(let q=0;q<3;q++)cone(x+q*2,y,z-q*2,1.2+q*.6,h*(.9+q*.25),[.48,.73,.78],5)}\nelse if([7,16,29,36,44,52,56].includes(k)&&chance<.22){cone(x,y,z,2+h*.2,h*.9,[.72,.82,.85],5)}\nelse if([6,26,38,53,61].includes(k)&&chance<.22){box(x,y,z,.7,h*.55,.7,[.24,.39,.19]);box(x+1.7,y+h*.25,z,1.6,.7,.65,[.24,.39,.19]);box(x+3,y+h*.25,z,.65,h*.25,.65,[.24,.39,.19])}\nelse if(k===21&&chance<.22){mushroom(x,y,z,4+h*.24,4+h*.35)}\nelse if([2,10,15,28,31,41,45,54,55,61].includes(k)&&chance<.42){hoodoo(x,y,z,1.2+h*.14,5+h*.44,geologyColor(k,palettes[k],.55).map(v=>v*.86),k);}\nelse if([23,4,11].includes(k)&&chance<.20){rock(x,y,z,2.5+h*.20,h*.35,geologyColor(k,[.20,.22,.24],.55),k);}\nelse if([6,22,26].includes(k)&&chance<.28){cone(x,y,z,1.4+h*.05,2.8+h*.10,[.38,.48,.18],5)}\nelse if(chance<.22){let col=geologyColor(k,palettes[k],.52).map(v=>v*.78);rock(x,y,z,2+h*.22,h*.35,col,k)}\nelse if([5,13,17,1,22,24,32,34,46,47,59,63].includes(k)&&chance<.55){scrub(x,y,z,2.1,3.8,k)}\n}\nfor(let i=0;i<arr.length;i+=6){arr[i]-=x0;arr[i+2]-=z0}return {vertices:new Float32Array(arr),x0,z0,colliders:[]}}\n\nonmessage=e=>{let t=e.data;try{cfg=t.cfg;landing=t.landing;let g=t.kind==='ground'?groundTile(t.tile,t.m):detailTile(t.tile.x,t.tile.z,t.kind==='distant');postMessage({key:t.key,kind:t.kind,epoch:t.epoch,...g},[g.vertices.buffer])}catch(err){postMessage({key:t.key,kind:t.kind,epoch:t.epoch,error:String(err)})}};\n// Sparse deterministic settlement sites. Shared by main renderer and scenery worker.\n\n";
let sceneWorker=null,sceneEpoch=0,scenePending=new Map(),sceneDone=[],groundRenderScale=1,sceneError=false;
try{sceneWorker=new Worker(URL.createObjectURL(new Blob([SCENERY_CODE],{type:'text/javascript'})));sceneWorker.onmessage=e=>{let d=e.data;if(d.epoch!==sceneEpoch)return;scenePending.delete(d.kind+':'+d.key);if(d.error){sceneError=true;sceneWorker.terminate();sceneWorker=null;scenePending.clear();return}sceneDone.push(d)};sceneWorker.onerror=()=>{sceneError=true;sceneWorker.terminate();sceneWorker=null;scenePending.clear()};}catch(e){sceneError=true;}
function invalidateScenery(){sceneEpoch++;scenePending.clear();sceneDone.length=0;}
function uploadScene(d){let g=mesh(d.vertices);g.x0=d.x0;g.z0=d.z0;g.local=true;g.colliders=d.colliders;g.heroTrees=d.heroTrees||[];g.used=tick;return g;}
function requestScene(kind,key,tile,m){let id=kind+':'+key;if(scenePending.has(id)||sceneDone.some(d=>d.kind===kind&&d.key===key)||scenePending.size+sceneDone.length>=3)return;if(sceneWorker){scenePending.set(id,tick);sceneWorker.postMessage({kind,key,tile,m:m?{x0:m.x0,z0:m.z0,size:m.size,segments:m.segments,heights:m.heights}:null,cfg:{...cfg,importedAsset:importedModelAtlasReady},landing,epoch:sceneEpoch});return;} // fallback generates only one cheap tile every few frames
if(tick%8!==0||fallbackTick===tick)return;fallbackTick=tick;let old=cfg;try{cfg={...cfg,importedAsset:false,groundDetail:0,groundPlants:Math.min(1,cfg.groundPlants),density:Math.min(1,cfg.density)};let d=kind==='ground'?groundTile(tile,m):detailTile(tile.x,tile.z,kind==='distant');(kind==='ground'?groundScenery:detailCache).set(key,uploadScene(d));}finally{cfg=old;}}
let fallbackTick=-1;function flushScenery(){let d=sceneDone.shift();if(!d||d.epoch!==sceneEpoch)return;let cache=d.kind==='ground'?groundScenery:detailCache;if(!cache.has(d.key))cache.set(d.key,uploadScene(d));}
const groundHeroMeshes=new Map();
function clearHeroTrees(){for(const m of groundHeroMeshes.values())gl.deleteBuffer(m.b);groundHeroMeshes.clear();}
function clearGroundScenery(){invalidateScenery();clearHeroTrees();if(gearMesh)gl.deleteBuffer(gearMesh.b);gearMesh=null;gearKey="";for(let m of groundScenery.values())gl.deleteBuffer(m.b);groundScenery.clear();groundLeaves.clear();footMap=footTile=null;groundColliders=[];}
function groundReady(){for(let dx of [-18,0,18])for(let dz of [-18,0,18])if(!groundLeaves.has(Math.floor((pos[0]+dx)/60)+','+Math.floor((pos[2]+dz)/60)+',60'))return false;return true}
function groundBlocked(x,z,solidOnly=false,bottom=-Infinity,allowExit=true){if(stationBlocked(x,z,bottom)||landmarkBlocked(x,z,bottom)||townObstacle(x,z,null,.45,bottom))return true;if(progress.unlimited)for(let r of relicList)if(!progress.cosmetics[r.type]&&(x-r.x)**2+(z-r.z)**2<.95**2&&(bottom===-Infinity||bottom<walkGround(r.x,r.z)+1.6))return true;if(park&&bottom<park.p[1]+4&&(x-park.p[0])**2+(z-park.p[2])**2<81)return true;if(solidOnly)return false;for(let p of groundColliders){if(p.bikeOnly)continue;if((x-p.x)**2+(z-p.z)**2<(p.r+.30)**2){if(bottom!==-Infinity&&p.rise&&bottom>footGround(p.x,p.z)+p.rise)continue;if(allowExit&&mode==='walk'&&(pos[0]-p.x)**2+(pos[2]-p.z)**2<(p.r+.30)**2&&(x-p.x)**2+(z-p.z)**2>(pos[0]-p.x)**2+(pos[2]-p.z)**2)continue;return true;}}return false}
const evergreen=new Set([1,11,30,48,66,71,82,84,86,98,102]),broadleaf=new Set([1,4,8,13,17,25,32,33,42,43,48,50,51,60,64,66,67,68,69,72,73,79,82,86,87,90,91,93,97,99,102]),lush=new Set([1,4,5,8,11,13,17,18,21,22,24,25,26,30,32,33,34,42,43,46,47,48,50,51,59,60,63,64,66,67,68,69,70,71,72,73,77,78,79,82,84,86,87,90,91,93,97,99,102]),sand=new Set([6,12,23,35,53,57,61,62,83,95,100,101]),arid=new Set([2,3,6,10,12,14,15,20,22,23,26,28,31,35,38,39,41,45,49,53,54,55,58,61,62,74,78,83,85,88,92,94,95,96,101]);
const coverStyles=[
 {grass:[.24,.42,.16],width:1,height:1,bend:1,flowers:[[.83,.68,.30],[.63,.40,.72]],shrub:[.22,.36,.16]}, // default
 {grass:[.16,.35,.18],width:1.30,height:.86,bend:1.18,flowers:[[.78,.80,.69],[.57,.64,.32]],shrub:[.16,.33,.17]}, // forest fern/moss
 {grass:[.50,.42,.23],width:.78,height:.64,bend:1.18,flowers:[[.84,.66,.29],[.67,.40,.21]],shrub:[.37,.39,.22]}, // dry scrub
 {grass:[.27,.40,.24],width:.83,height:.85,bend:.75,flowers:[[.82,.79,.61],[.47,.52,.68]],shrub:[.25,.37,.25]}, // alpine tundra
 {grass:[.24,.48,.26],width:.78,height:1.16,bend:.60,flowers:[[.79,.71,.44],[.69,.74,.65]],shrub:[.19,.43,.23]}, // wetland reeds
 {grass:[.48,.48,.23],width:1.03,height:1.09,bend:1.14,flowers:[[.88,.70,.31],[.76,.62,.42]],shrub:[.32,.42,.20]}, // steppe/plains
 {grass:[.32,.38,.25],width:1.17,height:.73,bend:.90,flowers:[[.66,.38,.68],[.81,.55,.77]],shrub:[.37,.30,.37]}, // moor/heather
 {grass:[.29,.47,.20],width:1.38,height:1.06,bend:1.12,flowers:[[.82,.55,.30],[.72,.79,.48]],shrub:[.20,.43,.17]} // tropical ground
];
const coverByBiome=new Uint8Array(104);
for(const [style,ids] of [
 [1,[1,11,30,66,67,71,82,86,90,99,102]],
 [2,[2,3,6,10,12,14,15,20,25,26,28,31,35,38,39,41,45,49,53,54,55,58,61,62,72,74,78,83,85,88,92,94,95,96,101]],
 [3,[0,7,16,29,36,44,52,56,70,76,80,84,89,98,103]],
 [4,[13,32,43,46,50,51,60,63,64,69,91,97]],
 [5,[5,17,22,34,47,68,79]],
 [6,[18,24,59,75,87]],
 [7,[4,8,33,48,57,73,81,93,100]]
])for(const k of ids)coverByBiome[k]=style;
function groundCoverStyle(k){return coverStyles[coverByBiome[k]||0]}
// Keep the base footprint stable while varying the fractures and upper
// silhouette. One seed chooses a shape independently of the geology family.
function sceneryRockProfile(seed,form){
 const variants=[
  {cap:1.04,ledge:1.08,tilt:.05,rough:.08}, // rounded glacial erratic
  {cap:.80,ledge:.82,tilt:.26,rough:.14}, // fractured leaning boulder
  {cap:1.20,ledge:.66,tilt:.12,rough:.10}, // flat, layered slab
  {cap:.74,ledge:1.09,tilt:.30,rough:.18}  // angular ridge
 ];
 const v=variants[Math.floor(hash(seed,841)*4)],phase=hash(seed,842)*Math.PI*2;
 return {variant:Math.floor(hash(seed,841)*4),phase,cap:Math.min(.98,([.72,.92,.57,.81,.65][form]||.72)*v.cap),
  ledge:Math.min(.90,([.64,.79,.48,.70,.62][form]||.64)*v.ledge),
  dx:Math.cos(phase)*v.tilt,dz:Math.sin(phase)*v.tilt,rough:v.rough};
}
function groundTile(t,m){let arr=[],colliders=[],heroTrees=[],x0=m.x0,z0=m.z0,S=t.size;const rnd=(a,b,c)=>hash(a+Math.imul(c,137),b-Math.imul(c,193)),shade=(c,f)=>c.map(v=>clamp(v*f,0,1));function localBiome(x,z){return region(x,z)}
function emit(a,b,c,col){tri(arr,a,b,c,col)}
function ring(x,y,z,r,h,r2,col,n=7,lean=0){for(let i=0;i<n;i++){let a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n,A=[x+Math.cos(a)*r,y,z+Math.sin(a)*r],B=[x+Math.cos(b)*r,y,z+Math.sin(b)*r],C=[x+lean+Math.cos(b)*r2,y+h,z+Math.sin(b)*r2],D=[x+lean+Math.cos(a)*r2,y+h,z+Math.sin(a)*r2],c=shade(col,.76+.24*(.5+.5*Math.cos(a+.7)));emit(A,B,C,c);emit(A,C,D,c)}}
function lump(x,y,z,rx,ry,rz,col,seed,n=8,form=0){
 const q=sceneryRockProfile(seed,form),mid=[],upper=[];
 const top=[x+rx*q.dx*.8,y+ry,z+rz*q.dz*.8],bottom=[x,y-ry*.33,z];
 for(let i=0;i<n;i++){
  const a=q.phase+i*2*Math.PI/n+(hash(seed+i,535)-.5)*.15;
  const r=.87+.23*hash(seed+i,531),v=.82+.18*hash(seed+i,539);
  const ux=Math.cos(a)*q.cap*r+q.dx*.22,uz=Math.sin(a)*q.cap*r+q.dz*.22;
  mid.push([x+Math.cos(a)*rx*r,y+ry*q.rough*hash(seed+i,22),z+Math.sin(a)*rz*r]);
  upper.push([x+rx*Math.max(-1.08,Math.min(1.08,ux)),y+ry*q.ledge*v,z+rz*Math.max(-1.08,Math.min(1.08,uz))]);
 }
 for(let i=0;i<n;i++){
  const j=(i+1)%n,facet=.72+.24*(.5+.5*Math.cos(i*2*Math.PI/n+q.phase+.8))+.08*hash(seed,i+540),c=shade(col,facet);
  const band=form===1?.87+.08*hash(seed,812):.96;
  emit(mid[i],mid[j],upper[i],shade(c,band));emit(mid[j],upper[j],upper[i],c);
  emit(upper[i],upper[j],top,shade(c,form===1?1.19:1.10));emit(mid[j],mid[i],bottom,shade(c,.78));
 }
}
// 72 triangles maximum, the same as the previous three six-sided lumps.
function shrub(x,y,z,R,col,seed,k){
 const style=coverByBiome[k]||0,variant=Math.floor(hash(seed,601)*4),phase=hash(seed,602)*6.2831853;
 if(style===1&&variant<2||style===7&&variant===0){
  // Six arched fern fronds, each with three pairs of tapered leaflets.
  for(let i=0;i<6;i++){
   const a=phase+i*Math.PI/3,dx=Math.cos(a),dz=Math.sin(a),length=R*(.78+.30*hash(seed+i,605)),height=R*(.45+.20*hash(seed+i,606));
   const point=t=>[x+dx*length*t,y+height*(Math.sin(t*Math.PI*.74)+.10*t),z+dz*length*t];
   for(let j=0;j<3;j++){
    const t=.16+j*.23,base=point(t),tip=point(t+.23),w=R*(.27-.05*j);
    for(let side of [-1,1]){
     const edge=[base[0]-dz*w*side+dx*length*.14,base[1]+R*.025,base[2]+dx*w*side+dz*length*.14];
     const stem=point(t+.11),c=shade(col,.96+.15*hash(seed+i*7+j,609));
     emit(base,edge,stem,c);emit(stem,edge,tip,shade(c,side===1?1.09:.89));
    }
   }
  }
  return;
 }
 const profile=variant===0?[.83,.46]:variant===1?[.60,.92]:variant===2?[.76,.69]:[.53,1.02];
 for(let q=0;q<3;q++){
  const a=phase+q*2.094,b=R*(.24+.16*hash(seed+q,610)),cx=x+Math.cos(a)*b,cz=z+Math.sin(a)*b;
  const rx=R*profile[0]*(.83+.2*hash(seed+q,611)),ry=R*profile[1]*(.76+.28*hash(seed+q,612));
  const base=[cx,y-R*.05,cz],tip=[cx+Math.cos(a)*R*.11,y+ry,cz+Math.sin(a)*R*.11];
  for(let i=0;i<6;i++){
   const v=phase+i*Math.PI/3,b=v+Math.PI/3;
   const p=[cx+Math.cos(v)*rx,y+ry*.41,cz+Math.sin(v)*rx*.84],r=[cx+Math.cos(b)*rx,y+ry*.41,cz+Math.sin(b)*rx*.84];
   const mid=[(p[0]+r[0]+tip[0])/3,y+ry*.70,(p[2]+r[2]+tip[2])/3],c=shade(col,.74+.32*hash(seed+q*6+i,615));
   emit(base,r,p,shade(c,.83));emit(p,r,mid,c);emit(p,mid,tip,shade(c,1.12));emit(mid,r,tip,shade(c,.97));
  }
 }
}
function grass(x,y,z,h,col,seed,reed=false,flower=false,style=coverStyles[0]){
 const shape=Math.floor(hash(seed,713)*4),cluster=hash(seed,714)*6.2831853;
 for(let i=0;i<(cfg.groundDetail===2?3:1);i++){
  const a=cluster+i*2.399963+(hash(seed+i,32)-.5)*.90,r=.04+hash(seed+i,45)*.14,dx=Math.cos(a),dz=Math.sin(a);
  const w=(reed?.025:.045)*(.55+.70*hash(seed+i,89))*style.width*[1,.6,1.42,.85][shape],H=h*(.58+.61*hash(seed+i,201))*style.height*[1,1.15,.76,.90][shape];
  const bend=style.bend*[.72,.35,1.18,1.50][shape]*(reed?.49:1),X=x+dx*r,Z=z+dz*r,Y=meshHeight(m,X,Z);
  const base=[X,Y-.09,Z],mid=[X+dx*H*.22*bend,Y+H*.58,Z+dz*H*.22*bend],tip=[X+dx*H*.62*bend,Y+H,Z+dz*H*.62*bend];
  const L=[base[0]-dz*w,base[1],base[2]+dx*w],R=[base[0]+dz*w,base[1],base[2]-dx*w],M=[mid[0]-dz*w*.7,mid[1],mid[2]+dx*w*.7],N=[mid[0]+dz*w*.7,mid[1],mid[2]-dx*w*.7];
  const tint=shade(col,.88+.22*hash(seed+i,715));
  emit(L,R,M,shade(tint,.72));emit(R,N,M,tint);
  emit(M,N,tip,reed&&shape===1?[.43,.34,.19]:shade(tint,1.16));
  if(flower&&i===0){const fc=style.flowers[hash(seed,45)>.5?1:0],rad=.075+.035*hash(seed,716);for(let j=0;j<5;j++){const a=j*1.257+cluster;emit(tip,[tip[0]+Math.cos(a)*rad,tip[1]+.030,tip[2]+Math.sin(a)*rad], [tip[0]+Math.cos(a+1.1)*rad,tip[1]+.030,tip[2]+Math.sin(a+1.1)*rad],shade(fc,j%2?1.06:.92));}}
 }
}
function tree(x,y,z,h,k,seed){
 const tier=!cfg.groundDetail||S>=480?0:S>=240?1:S===60&&cfg.groundTextures===3&&cfg.groundDetail===2?3:2;
 const species=lumenRange(x,z)<2850?lumenTreeSpecies(x,z,y):k,imported=cfg.quality>0&&cfg.importedAsset===true;
 const first=arr.length/6;
 woodlandTree(arr,x,y,z,h,species,seed,tier,imported);
 if(imported&&S<=120&&cfg.groundDetail>0){
  const hero=treeHeroDescriptor(x,y,z,h,species,seed,tier);
  if(hero)heroTrees.push({...hero,first,count:arr.length/6-first});
 }
 const trunk=h*([4,25,51,57].includes(k)?.023:[67,90,99].includes(k)?.027:k===82?.046:.035);
 colliders.push({x,z,r:Math.max(.18,trunk*1.29),trunk,treeHeight:h});
}
// Large plants and boulders use stable world-space positions. Coarse tiles retain only larger objects.
let stride=Math.max(cfg.groundPlants===1?2:1,S<=120?1:S<=240?2:S<=480?4:8),nx=S/6;if(cfg.groundPlants)for(let j=0;j<nx;j+=stride)for(let i=0;i<nx;i+=stride){let gx=x0/6+i,gz=z0/6+j,x=(gx+.14+.72*rnd(gx,gz,1))*6,z=(gz+.14+.72*rnd(gx,gz,2))*6;let y=meshHeight(m,x,z),k=localBiome(x,z),r=rnd(gx,gz,3),seed=Math.floor(rnd(gx,gz,7)*1000000);if(y<2||townClearing(x,z)||waterAt(x,z,k)>.10||landing&&Math.hypot(x-landing.x,z-landing.z)<22)continue;let f=localFeature(x,z,k);let slope=Math.max(Math.abs(meshHeight(m,x+1,z)-y),Math.abs(meshHeight(m,x,z+1)-y)),patch=noise(x/45,z/45),forest=smooth(.32,.68,noise(x/310+71,z/310-19)*.72+noise(x/85,z/85)*.28),dense=evergreen.has(k)||[1,33,48,66,67,69,73,82,86,90,93,97,99,102].includes(k);let canTree=(evergreen.has(k)||broadleaf.has(k)||f&&f.kind===1)&&y<2600&&slope<.9;
if(canTree&&dryFootprint(x,z,2.5,k)&&r<(f&&f.kind===1?.60:dense?(.12+.70*forest):(.035+.25*forest))*(.70+.40*patch)*[0,.55,.8,1][cfg.groundPlants]){tree(x,y,z,5+(dense?22:15)*rnd(gx,gz,8),f&&f.kind===1?25:k,seed)}else if(slope<1.7&&r<.11+(arid.has(k)||snowBiomes.has(k)?.14:0)){let R=.35+Math.pow(rnd(gx,gz,9),2)*2.5;let c=k===19?[.43,.72,.76]:shade(geologyColor(k,palettes[k]),.65+.45*rnd(gx,gz,10));lump(x,y-R*.08,z,R,R*(.55+rnd(gx,gz,11)*.7),R*.83,c,seed,8,geologyStyle(k).form);colliders.push({x,z,r:R*1.05,rock:R,rz:R*.83,rise:R*(.47+rnd(gx,gz,11)*.7),bikeOnly:R<=.45})}else if(slope<.8&&arid.has(k)&&![12,23,35,62].includes(k)&&r<.24){let H=.5+rnd(gx,gz,11)*2.8;ring(x,y-.1,z,H*.09,H,H*.06,[.25,.40,.21],7);for(let a of [-1,1])ring(x+a*H*.20,y+H*.40,z,H*.065,H*.35,H*.035,[.30,.43,.22],6,a*H*.08);colliders.push({x,z,r:H*.29,trunk:H*.105,rise:H-.1})}else if(lush.has(k)&&slope<1&&r<.36){let R=.3+rnd(gx,gz,10)*.9;shrub(x,y-.08,z,R,shade(groundCoverStyle(k).shrub,.88+.24*rnd(gx,gz,12)),seed,k)}}
// Close carpet: hundreds to thousands of separate three-dimensional blades, flowers, and stones per tile.
if(cfg.groundPlants>=2&&S<=120){let spacing=[5,3.4,2.0][cfg.groundDetail]*(cfg.groundPlants===3?1:1.35),stride=S===60?1:3,N=Math.round(S/spacing);for(let j=0;j<N;j+=stride)for(let i=0;i<N;i+=stride){let gx=Math.round(x0/spacing)+i,gz=Math.round(z0/spacing)+j,x=x0+(i+.05+.9*rnd(gx,gz,21))*spacing,z=z0+(j+.05+.9*rnd(gx,gz,22))*spacing,y=meshHeight(m,x,z),k=localBiome(x,z),r=rnd(gx,gz,23),seed=Math.floor(rnd(gx,gz,24)*1e6);if(y<2||townClearing(x,z)||waterAt(x,z,k)>.10||landing&&Math.hypot(x-landing.x,z-landing.z)<10)continue;let f=localFeature(x,z,k);let slope=Math.max(Math.abs(meshHeight(m,x+.6,z)-y),Math.abs(meshHeight(m,x,z+.6)-y))/.6,patch=noise(x/12,z/12),snow=[16,52].includes(k)||snowBiomes.has(k)&&y>1200||y>3800;
if((lush.has(k)||f)&&!snow&&slope<1.2&&r<.55+patch*.40){let reed=!!f||[13,32,43,46,51,60,63,69].includes(k),style=groundCoverStyle(k),col=style.grass;grass(x,y,z,(reed?.48:.18)+rnd(gx,gz,25)*(reed?.65:.42),shade(col,.74+.43*rnd(gx,gz,26)),seed,reed,r<.09&&S===60,style)}else if(r<(snow||sand.has(k)?.10:.22)){let R=.07+rnd(gx,gz,25)*.22;lump(x,y-.02,z,R,R*.6,R*.8,shade(geologyColor(k,palettes[k],.5),.7+.5*rnd(gx,gz,26)),seed,5,geologyStyle(k).form)}else if(arid.has(k)&&!snow&&r<.18&&slope<.7){grass(x,y,z,.15+rnd(gx,gz,25)*.3,groundCoverStyle(k).grass,seed,false,false,groundCoverStyle(k))}}}
// Ground-only small features, separate from the ordinary plant density setting.
if(S<=240){let step=S<=120?12:24;for(let zz=step*.5;zz<S;zz+=step)for(let xx=step*.5;xx<S;xx+=step){let x=x0+xx,z=z0+zz,y=meshHeight(m,x,z),k=localBiome(x,z),f=localFeature(x,z,k),r=hash(Math.floor(x/step)+397,Math.floor(z/step)-133);if(y<3||townClearing(x,z))continue;
if(f&&f.water<.30&&f.d<.96&&r<.7&&dryFootprint(x,z,2,k)){if(f.kind===2){if(r<.24){ring(x,y-.12,z,.25,1.1,.08,[.27,.21,.13],5);ring(x+.6,y-.1,z,.17,.6,.03,[.30,.24,.15],4);colliders.push({x,z,r:.30,rise:.98},{x:x+.6,z,r:.20,rise:.5});}grass(x,y,z,1.1,groundCoverStyle(k).grass,Math.floor(r*1e6),true,false,groundCoverStyle(k));}else if(r<.15&&cfg.groundPlants<2&&dryFootprint(x,z,3,k))tree(x,y,z,7+r*35,25,Math.floor(r*1e6));}
let a=meshHeight(m,x+2,z)-meshHeight(m,x-2,z),b=meshHeight(m,x,z+2)-meshHeight(m,x,z-2),slope=Math.hypot(a,b)/4;
if(slope>.65&&slope<2.0&&r<.13&&cfg.groundPlants&&waterAt(x,z,k)<.06){let R=.5+r*7;lump(x,y-.10,z,R,R*.7,R*.65,[.43,.40,.35],Math.floor(r*1e6),5);colliders.push({x,z,r:R*1.05,rock:R,rz:R*.65,rise:R*.7-.10});}
}}
for(let i=0;i<arr.length;i+=6){arr[i]-=x0;arr[i+2]-=z0}return {vertices:new Float32Array(arr),x0,z0,colliders,heroTrees};}
function drawLandingGear(camera){if(mode!=="landed"&&mode!=="walk"&&!(mode==="landing"&&landing.t>landing.alignEnd&&pos[1]-landing.y<18))return;let p=mode==="walk"&&park?park.p:pos,heading=mode==="walk"&&park?park.yaw:yaw,cs=Math.cos(heading),sn=Math.sin(heading),key=(mode==="landing"?p.map(v=>Math.round(v*4)/4).join(","):p.join(","))+":"+heading+":"+(groundLeaves.get(Math.floor(p[0]/60)+","+Math.floor(p[2]/60)+",60")?.segments||0);if(key!==gearKey){if(gearMesh)gl.deleteBuffer(gearMesh.b);let a=[],col=[.30,.34,.36];function post(x,z,top,bottom,r){for(let i=0;i<8;i++){let t=i*Math.PI/4,u=(i+1)*Math.PI/4,A=[x+Math.cos(t)*r,top,z+Math.sin(t)*r],B=[x+Math.cos(u)*r,top,z+Math.sin(u)*r],C=[x+Math.cos(u)*r,bottom,z+Math.sin(u)*r],D=[x+Math.cos(t)*r,bottom,z+Math.sin(t)*r];tri(a,A,B,C,col);tri(a,A,C,D,col)}}for(let [lx,lz] of [[0,3],[-2.3,-4],[2.3,-4]]){let x=lx*cs+lz*sn,z=-lx*sn+lz*cs,y=mode==="landing"?Math.min(p[1]-1.2,Math.max(p[1]-3.8,walkGround(p[0]+x,p[2]+z))):walkGround(p[0]+x,p[2]+z);post(x,z,p[1]-.32,y+.14,.15);post(x,z,y+.18,y-.12,.64);for(let i=0;i<8;i++){let t=i*Math.PI/4,u=(i+1)*Math.PI/4;tri(a,[x,y+.18,z],[x+Math.cos(t)*.64,y+.18,z+Math.sin(t)*.64],[x+Math.cos(u)*.64,y+.18,z+Math.sin(u)*.64],col)}}gearMesh=mesh(a);gearMesh.local=true;gearMesh.x0=p[0];gearMesh.z0=p[2];gearKey=key;}draw(gearMesh)}
// Eight shared contact slots for trees, rocks and structure footprints.
// Size >=1024 packs structure height and half-width; no new uniforms.
const canopySlots=Array.from({length:8},(_,i)=>gl.getUniformLocation(program,'treeShade['+i+']'));
function groundShadowSources(colliders,camera,solids=[]){
 const near=[];
 for(const list of [colliders,solids])for(const p of list){
  if(!p.treeHeight&&!p.rock&&!p.sx)continue;
  const x=p.x-camera[0],z=p.z-camera[2];
  const dx=p.sx?Math.max(0,Math.abs(x)-p.sx):x,dz=p.sx?Math.max(0,Math.abs(z)-(p.sz||p.sx)):z;
  const d=p.sx&&!p.sz?Math.max(0,Math.hypot(x,z)-p.sx)**2:dx*dx+dz*dz;
  if(d>1936)continue;
  let i=near.length;
  while(i>0&&near[i-1].d>d)i--;
  if(i>=8)continue;
  const size=p.sx?1024+32*Math.round(2*Math.max(.5,Math.min(48,p.height||6)))+p.sx:p.treeHeight||-p.rock;
  near.splice(i,0,{x,z,d,size,depth:p.sx?p.sz||0:0});
  if(near.length>8)near.pop();
 }
 return near;
}
function foundationSources(camera){
 const solids=[],x=camera[0],z=camera[2];
 const box=(s,a,b,sx,sz,height=6)=>solids.push({x:s.x+a,z:s.z+b,sx,sz,height});
 const round=(s,a,b,r,height)=>solids.push({x:s.x+a,z:s.z+b,sx:r,sz:0,height});
 const town=townAt(x,z,52);
 if(town)for(const p of town.buildings)box(town,p.x,p.z,p.sx,p.sz,(p.h||6)+1.5);
 if(town&&workshop(town))box(town,0,0,5,4,4);
 const site=outpostAt(x,z);
 if(site){
  if(site.rescue){box(site,-34,32,5,2.8,2.4);box(site,41,40,3,3,3);}
  else{
   box(site,-12,44,7,5);box(site,28,41,7,4);box(site,-54,34,2,1.5,3);box(site,-30,36,1.4,1.3,15);
   if(site.ruins){round(site,-20,-32,1.75,7.5);round(site,20,-32,1.75,7.5);if(site!==stations.vault)box(site,0,-33,4.2,1.65);}
   if(site.lens)box(site,0,-33,3,3.6,7);
   if(site.trail){const [a,,b]=site.trail.at(-1);box(site,a,b+10,5,4);}
  }
 }
 for(const s of lmList){
  if(Math.abs(s.x-x)>100||Math.abs(s.z-z)>100)continue;
  if(s.kind==='observatory'){round(s,0,-17,11,19);round(s,-13,13,1.4,8);round(s,13,13,1.4,8);}
  if(s.kind==='temple'){for(const a of [-22,-11,11,22])for(const b of [-17,17])round(s,a,b,2.9,17);for(const a of [-22,22])for(const b of [-10,0,10])box(s,a,b,2.5,4,7);}
  if(s.kind==='arch')for(const a of [-19,19])round(s,a,-17,5,19);
  if(s.kind==='monolith')for(let j=0;j<5;j++)round(s,17*Math.sin(j*Math.PI*2/5),17*Math.cos(j*Math.PI*2/5),2.8,13+j*3);
 }
 return solids;
}
function updateCanopy(camera,grounded){
 if(!grounded||cfg.groundTextures<2)return;
 const near=groundShadowSources(groundColliders,camera,foundationSources(camera));
 for(let i=0;i<8;i++){
  const t=near[i];
  if(t){
   const weight=(1-smooth(26,44,Math.sqrt(t.d)))*(1-smooth(5,9,i));
   // Quarter-metre half-depth for boxes, zero for cylinders; fraction is fade.
   gl.uniform4f(canopySlots[i],t.x,t.z,t.size,t.size>=1024?Math.round(t.depth*4)+weight*.99:weight);
  }else gl.uniform4f(canopySlots[i],0,0,1,0);
 }
}
// Ground-only hero LOD. Pick actual nearby trees, not every tree in a tile.
function selectHeroTrees(pool,x,z,settings,previous=new Set()){
 if(settings.quality===0||settings.groundDetail<1||settings.groundTextures<2)return [];
 const level=settings.quality===1?0:settings.groundTextures===3?2:1;
 const radius=[32,48,62][level],limit=[2,3,4][level],budget=[40000,60000,80000][level];
 const choices=[];
 for(const t of pool){
  if(!Number.isInteger(t.triangles)||t.triangles<1||t.triangles>20000)continue;
  const d=Math.hypot(t.x-x,t.z-z),retained=previous.has(t.key);
  if(d<=radius+(retained?4:0))choices.push({...t,d,rank:d-(retained?4:0)});
 }
 choices.sort((a,b)=>a.rank-b.rank||a.d-b.d||a.key.localeCompare(b.key));
 const selected=[],used=new Set();let tris=0;
 for(const t of choices){
  if(selected.length>=limit)break;
  if(used.has(t.key)||tris+t.triangles>budget)continue;
  used.add(t.key);selected.push(t);tris+=t.triangles;
 }
 return selected;
}
function groundHeroPlan(leaves,nearRange,sceneTime){
 const byTile=new Map(),keep=new Set();
 const pool=[];
 if(mode==='walk'&&!swim&&importedModelAtlasReady&&cfg.groundDetail>0&&cfg.quality>0&&cfg.groundTextures>=2){
  for(const {tile} of leaves){
   if(tile.size>120||tile.dist>=tile.size*.5+nearRange+5)continue;
   const g=groundScenery.get(tile.k);
   if(!g||g.revealStart===undefined||sceneTime-g.revealStart<240)continue;
   for(const t of g.heroTrees){
    if(t.count<=0||t.first<0||t.first+t.count>g.n||!heroModelMeshes[t.id])continue;
    pool.push({...t,tileKey:tile.k,key:t.id+':'+t.x+':'+t.y+':'+t.z});
   }
  }
 }
 for(const t of selectHeroTrees(pool,pos[0],pos[2],cfg,new Set(groundHeroMeshes.keys()))){
  let m=groundHeroMeshes.get(t.key);
  if(!m){
   const a=[];
   if(!emitPackedTree(a,heroModelMeshes[t.id],0,t.y,0,t.height,t.phase,t.shade,.005,t.width))continue;
   m=mesh(new Float32Array(a));m.x0=t.x;m.z0=t.z;m.local=true;
   groundHeroMeshes.set(t.key,m);
  }
  keep.add(t.key);
  if(!byTile.has(t.tileKey))byTile.set(t.tileKey,[]);
  byTile.get(t.tileKey).push({...t,mesh:m});
 }
 for(const [key,m] of groundHeroMeshes)if(!keep.has(key)){gl.deleteBuffer(m.b);groundHeroMeshes.delete(key);}
 for(const list of byTile.values())list.sort((a,b)=>a.first-b.first);
 return byTile;
}
function drawHeroTile(g,heroes){
 if(!heroes||!heroes.length){draw(g);return {triangles:g.n/3,draws:1};}
 let first=0,triangles=0,draws=0;
 for(const t of heroes){
  if(t.first<first)continue;
  if(t.first>first){draw(g,first,t.first-first);triangles+=(t.first-first)/3;draws++;}
  draw(t.mesh);triangles+=t.mesh.n/3;draws++;
  first=t.first+t.count;
 }
 if(first<g.n){draw(g,first,g.n-first);triangles+=(g.n-first)/3;draws++;}
 return {triangles,draws};
}
function drawGroundScenery(leaves){const sceneTime=performance.now(),nearRange=Math.max(35,(riding?bikeSpeed:0)*.075+4),fade=easeLanding(0,1,groundReveal);let made=0,triangles=0,draws=0,cap=cfg.groundTextures===3&&cfg.groundDetail===2?390000:[32000,100000,270000][cfg.groundDetail],drawCap=[25,52,95][cfg.groundDetail],radius=groundSceneryReach()*sceneryZoom;groundColliders=[];leaves.sort((a,b)=>a.tile.dist-b.tile.dist);const heroPlan=groundHeroPlan(leaves,nearRange,sceneTime);for(let {tile,m} of leaves){if(tile.dist>radius||tile.size>480)continue;let key=tile.k,g=groundScenery.get(key);if(!g&&made<(cfg.groundDetail===0?1:2)&&draws<drawCap&&triangles<cap){requestScene("ground",key,tile,m);made++}if(g){g.used=tick;if(tile.dist<tile.size*.5+nearRange+5){if(g.revealStart!==undefined&&sceneTime-g.revealStart>240)for(let p of g.colliders)if(Math.abs(p.x-pos[0])<nearRange&&Math.abs(p.z-pos[2])<nearRange)groundColliders.push(p);}if((tile.dist<tile.size*.5+nearRange+5)||(draws<drawCap&&(triangles+g.n/3<cap||draws===0))){if(g.revealStart===undefined)g.revealStart=sceneTime;
 const fraction=fade*Math.min(1,(sceneTime-g.revealStart)/650);
 if(fraction<1)gl.uniform1f(u.sceneryReveal,fraction);
 const usage=drawHeroTile(g,heroPlan.get(key));
 if(fraction<1)gl.uniform1f(u.sceneryReveal,1);triangles+=usage.triangles;draws+=usage.draws;}}}if(tick%45===0){let bytes=0;for(let [k,g] of groundScenery){if(tick-g.used>100){gl.deleteBuffer(g.b);groundScenery.delete(k)}else bytes+=g.n*24;}let limit=[12,32,80][cfg.groundDetail]*1048576;if(bytes>limit)for(let [k,g] of [...groundScenery].sort((a,b)=>a[1].used-b[1].used)){if(g.used===tick)continue;gl.deleteBuffer(g.b);groundScenery.delete(k);bytes-=g.n*24;if(bytes<=limit)break}}}

function nearbyFeatureText(){let k=region(pos[0],pos[2]),f=localFeature(pos[0],pos[2],k);if(f)return f.kind===1?" · OASIS":" · WETLAND POOL";if(waterAt(pos[0],pos[2],k)>.1)return " · RIVERBANK";return "";}
// Flight motion cues.
const motion=document.querySelector("#motion"),mc=motion.getContext("2d");let flowTime=0,motionHidden=false,motionPainted=false;function drawMotion(dt){if(mode==="walk"){if(!motionHidden){motion.style.display="none";motionHidden=true;}let z=clamp(Math.log(Math.max(1,viewFocal/.90))/Math.log(6),0,1);$("opticsShade").style.opacity=z.toFixed(3);return;}if(motionHidden){motion.style.display="block";motionHidden=false;$("opticsShade").style.opacity=0;}const power=active&&!photo?clamp(speedFX*.45+boostFX*.25-.22,0,1):0;
 if(power<.02){if(motionPainted)mc.clearRect(0,0,motion.width,motion.height);motionPainted=false;return}
 const W=Math.max(1,Math.round(innerWidth*.75)),H=Math.max(1,Math.round(innerHeight*.75));
 if(motion.width!==W||motion.height!==H){motion.width=W;motion.height=H}
 else if(motionPainted)mc.clearRect(0,0,W,H);
 motionPainted=true;flowTime+=dt*(.22+speedFX*.9+boostFX*.55);let cx=W*.5,cy=H*.43;mc.lineWidth=1;for(let i=0;i<18;i++){let angle=hash(i,881)*Math.PI*2,phase=(hash(i,937)+flowTime*(.65+hash(i,991)*.6))%1,rad=.55+phase*.63,dx=Math.cos(angle)*W*.65,dy=Math.sin(angle)*H*.75,len=.012+power*.035;let alpha=Math.sin(phase*Math.PI)*power*.075;mc.strokeStyle="rgba(235,244,249,"+alpha+")";mc.beginPath();mc.moveTo(cx+dx*rad,cy+dy*rad);mc.lineTo(cx+dx*(rad+len),cy+dy*(rad+len));mc.stroke()}}let cameraLift=0,boostFX=0,speedFX=0,viewFocal=1.25,groundZoom=0;let zoomLOD=1,sceneryZoom=1;const skinMeshes=new Map();
// Each collectible has an independent airframe and material palette.
// The six relic airframes share an attachment envelope (gear, cargo and
// survey hardware), but are individually designed, not just recoloured.
// All geometry uses the existing position/colour format and one cached draw.
const relicAirframes={
 stock:{
  paint:[.82,.83,.78],trim:[.11,.15,.19],stripe:[.84,.29,.11],glass:[.09,.26,.34],
  body:[[12,0,.035,.035],[10.4,0,.50,.29],[7.4,0,1.13,.69],[4.2,-.02,1.88,.94],[.8,-.06,2.24,1.02],[-3.6,-.04,2.16,.96],[-6.3,.02,1.65,.80],[-8.8,.04,.65,.40]],
  canopy:[[6.3,.64,.06,.06],[4.9,.83,.63,.38],[2.2,1.02,1.00,.66],[-.5,1.02,1.04,.64],[-2.5,.82,.66,.38],[-3.9,.53,.08,.07]],
  wing:[[1.25,5.2,-7.9,.03,.75],[3.1,3.9,-8.3,.08,.64],[5.5,.4,-7.9,.20,.35],[7.7,-2.6,-7.3,.34,.18],[8.6,-4,-6.9,.48,.10],[9.0,-4.7,-6.25,.84,.065]],
  fins:[[2.8,-4.2,-8.9,.25],[3.32,-6.15,-8.7,1.45],[3.65,-6.9,-8.5,2.40]],eng:3.0,engineR:1.02,engineFront:-1.3
 },
 summit:{
  paint:[.72,.83,.88],trim:[.14,.25,.33],stripe:[.27,.65,.79],glass:[.07,.23,.37],
  body:[[14,0,.04,.04],[11.1,0,.49,.27],[7.4,0,.95,.55],[3.9,0,1.37,.84],[0,0,1.54,.98],[-3.5,0,1.42,.87],[-6.1,.08,1.18,.65],[-9,.1,.48,.28]],
  canopy:[[7,.47,.05,.05],[5.4,.67,.47,.36],[2.2,.94,.75,.60],[-.5,1,.81,.60],[-3.2,.70,.40,.25],[-4.2,.55,.05,.05]],
  wing:[[.95,4.5,-7.7,-.01,.69],[2.8,3.7,-8.25,.02,.54],[4.7,.6,-7.9,.62,.33],[7.4,-2.4,-8.3,1.28,.22],[9.8,-5.1,-8.4,1.65,.12],[11,-6.45,-7.8,1.92,.06]],
  fins:[[3.1,-4.8,-8.7,.42],[3.6,-6.5,-8.5,1.85],[4.0,-7.0,-8.25,2.78]],eng:3.1,engineR:.91,engineFront:-1.6
 },
 oasis:{
  paint:[.80,.64,.36],trim:[.23,.19,.15],stripe:[.95,.83,.50],glass:[.14,.27,.29],
  body:[[11.2,0,.08,.07],[9.6,0,.85,.48],[6.3,0,1.59,.78],[2.7,0,2.12,1.07],[-1.5,-.05,2.28,1.10],[-4.9,0,2.00,.88],[-7,.05,1.42,.68],[-9,.08,.65,.39]],
  canopy:[[6.8,.6,.12,.08],[5.35,.84,.91,.48],[2.9,1.13,1.23,.58],[-.3,1.12,1.18,.57],[-2.5,.9,.70,.32],[-3.4,.67,.11,.08]],
  wing:[[1.35,6.9,-8.1,-.05,.83],[3.5,5.8,-8.4,0,.69],[5.7,3.3,-8.5,.03,.45],[8.4,.6,-7.0,.11,.25],[10.5,-1.3,-4.8,.30,.13],[11,-2.35,-3.7,.5,.07]],
  fins:[[2.9,-3.9,-8.8,.28],[3.25,-5.1,-8.6,1.18],[3.4,-6.5,-8.25,1.75]],eng:3.5,engineR:1.14,engineFront:1.0,secondary:{span:6.1,y:.16,r:.72,front:2.15,back:-7.15}
 },
 cliff:{
  paint:[.24,.28,.32],trim:[.09,.12,.14],stripe:[.73,.31,.26],glass:[.10,.23,.30],
  body:[[10.5,0,.13,.12],[9.1,0,1.03,.63],[6.2,0,1.82,.84],[3.1,-.02,2.46,1.05],[-1.8,-.06,2.48,1.11],[-5.5,0,2.19,.91],[-7.3,.02,1.6,.66],[-9,.05,.71,.39]],
  canopy:[[6.1,.55,.09,.07],[4.65,.82,.80,.41],[2.6,1.08,1.09,.55],[-.8,1.08,1.08,.54],[-2.3,.82,.68,.35],[-3.3,.62,.09,.07]],
  wing:[[1.4,6.3,-7.9,-.04,.86],[3.2,4.6,-8.9,.02,.70],[5.0,2.7,-8.5,.1,.46],[7.3,-.1,-7.2,.12,.27],[9.1,-3.9,-6.6,.17,.16],[9.3,-4.5,-6.1,.22,.09]],
  fins:[[3.0,-4.0,-8.8,.35],[3.3,-5.3,-8.5,1.55],[3.35,-6.05,-8.1,2.65]],eng:3.1,engineR:1.13,engineFront:-.4
 },
 water:{
  paint:[.25,.52,.47],trim:[.09,.23,.24],stripe:[.63,.88,.74],glass:[.07,.25,.29],
  body:[[12.1,0,.04,.04],[10.5,0,.62,.30],[7.1,0,1.30,.61],[3.6,0,1.83,.86],[0,0,1.98,1.02],[-4.2,0,1.78,.89],[-6.6,0,1.35,.66],[-9,.05,.58,.36]],
  canopy:[[6.65,.56,.05,.05],[5.3,.8,.63,.42],[2.5,1.04,.96,.65],[-.3,1.05,.99,.65],[-2.4,.80,.64,.31],[-3.7,.54,.06,.05]],
  wing:[[1.2,3.9,-7.5,0,.69],[3.2,6.0,-7.9,.03,.53],[5.2,6.9,-5.8,.27,.38],[7.5,5.5,-4.8,.52,.24],[9.5,1.3,-4.9,.62,.13],[11,-3.9,-5.9,.75,.07]],
  fins:[[3.1,-4.9,-8.8,.29],[3.9,-6.5,-8.6,1.20],[4.45,-7.4,-8.35,1.85]],eng:3.2,engineR:.97,engineFront:-.5
 },
 mesa:{
  paint:[.49,.42,.64],trim:[.18,.16,.26],stripe:[.85,.72,.44],glass:[.12,.23,.36],
  body:[[13.2,0,.04,.04],[11.1,0,.50,.32],[7.6,0,1.07,.58],[3.8,0,1.57,.81],[0,0,1.77,.99],[-4.1,0,1.66,.83],[-6.7,.07,1.29,.67],[-9,.08,.58,.32]],
  canopy:[[6.7,.53,.05,.05],[5.25,.75,.57,.43],[2.7,1.02,.83,.66],[-.2,.98,.88,.61],[-2.8,.72,.46,.29],[-3.9,.53,.06,.05]],
  wing:[[1.0,4.1,-7.9,0,.65],[3.0,2.1,-8.9,.04,.54],[5.9,-.4,-9.0,.25,.35],[8.4,-1.2,-8.85,.48,.24],[10.6,-2.5,-8.1,.82,.13],[11,-3.3,-7.4,1.12,.07]],
  fins:[[3.2,-4.0,-8.7,.42],[4.25,-5.7,-8.75,1.72],[4.9,-7.1,-8.35,2.5]],eng:3.0,engineR:1.0,engineFront:-1.0,secondary:{span:7.35,y:.44,r:.66,front:-1.75,back:-8.10},
  canards:[[.9,8.7,4.5,.06,.27],[2.15,7.7,4.9,.14,.18],[3.65,6.05,5.1,.32,.07]]
 }
};

const relicExhaustLayout=Object.fromEntries(Object.entries(relicAirframes).map(([k,s])=>[k,
 [-1,1].flatMap(side=>[{x:side*s.eng,y:.05,r:s.engineR,front:s.engineFront,back:-9.48},
 ...(s.secondary?[{...s.secondary,x:side*s.secondary.span}]:[])])
]));
function relicShipExhausts(k){return Object.prototype.hasOwnProperty.call(relicExhaustLayout,k)?relicExhaustLayout[k]:relicExhaustLayout.stock;}
function selectedRelicAirframe(){
 let k=progress.skin;
 return Object.prototype.hasOwnProperty.call(SKINS,k)&&(k==='stock'||progress.unlimited&&progress.cosmetics[k])?k:'stock';
}

function buildRelicShip(k){
 const a=[],s=Object.prototype.hasOwnProperty.call(relicAirframes,k)?relicAirframes[k]:relicAirframes.stock;
 const {paint,trim,stripe,glass}=s;
 const titanium=[.40,.44,.47],cavity=[.038,.055,.065],light=norm([-.43,1,.32]),cool=[.13,.61,.81];
 const scale=(c,v)=>c.map(x=>x*v);
 const blend=(c,d,t)=>c.map((x,i)=>x+(d[i]-x)*t);
 const shade=(c,n)=>scale(c,.57+.43*Math.max(0,dot(n,light))+.085*Math.max(0,-n[1]));
 function face(p,q,r,c,normal){
  const raw=cross(sub(q,p),sub(r,p));if(Math.hypot(...raw)<1e-7)return;
  const n=normal||norm(raw);
  tri(a,p,q,r,shade(c,n));
 }
 function quad(p,q,r,t,c,normal){face(p,q,r,c,normal);face(p,r,t,c,normal);}
 function smoothQuad(p,q,r,t,colors){
  for(const i of [0,1,2,0,2,3])a.push(...[p,q,r,t][i],...colors[i]);
 }
 // Elliptical longitudinal lofts. Smooth colour gradients follow the radial
 // surface rather than diagonally shading each triangle as a separate panel.
 function loft(x,rings,n,material,cap=true){
  const points=rings.map(([z,y,rx,ry])=>Array.from({length:n},(_,i)=>[x+rx*Math.cos(i*2*Math.PI/n),y+ry*Math.sin(i*2*Math.PI/n),z]));
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){
   const l=(i+1)%n,t=(i+.5)*2*Math.PI/n,c=material(j,t);
   const sw=(rings[j+1][0]-rings[j][0]),rx=(rings[j][2]+rings[j+1][2])*.5,ry=(rings[j][3]+rings[j+1][3])*.5;
   const nrm=i=>{const w=i*2*Math.PI/n;return norm([Math.cos(w)*ry,Math.sin(w)*rx,((rings[j][2]-rings[j+1][2])*ry*Math.cos(w)**2+(rings[j][3]-rings[j+1][3])*rx*Math.sin(w)**2)/sw]);};
   const emissive=c[1]>1&&c[2]>1.35;
   const c0=emissive?c:shade(c,nrm(i)),c1=emissive?c:shade(c,nrm(l));
   smoothQuad(points[j][i],points[j][l],points[j+1][l],points[j+1][i],[c0,c1,c1,c0]);
  }
  if(cap)for(const j of [0,rings.length-1])for(let i=0;i<n;i++){
   const c=material(j===0?0:j-1,(i+.5)*2*Math.PI/n);
   face(points[j][i],points[j][(i+1)%n],[x,rings[j][1],rings[j][0]],c,[0,0,j===0?1:-1]);
  }
 }
 // Body: belly protection, a nose stripe and a dark rear service collar.
 loft(0,s.body,k==='cliff'?12:18,(j,t)=>{
  if(Math.sin(t)<-.42)return blend(trim,paint,.2);
  if(j===s.body.length-2)return blend(paint,trim,.55);
  if(j===1&&Math.sin(t)>.63)return blend(paint,stripe,.64);
  return paint;
 });
 // The canopy sits into the fuselage; separate dark seals and a narrow
 // framed divide create a recognisable cockpit, not an unrelated glass blob.
 const canopy=s.canopy.slice();const mid=canopy[2],aft=canopy[3];
 const at=t=>mid.map((v,i)=>v+(aft[i]-v)*t);
 canopy.splice(3,0,at(.45),at(.49));
 loft(0,canopy,18,(j,t)=>{
  if(j===0||j===3||j===canopy.length-2||Math.sin(t)<.10)return trim;
  const h=Math.max(0,Math.sin(t));
  return blend(glass,[.42,.58,.63],h*h*.57);
 });
 // Sculpted wing sections with a curved leading edge and a tapered
 // trailing edge. Section colour breaks also define the control surfaces.
 const chord=[0,.065,.20,.48,.73,.76,.93,1];
 const foil=[0,.45,.86,1,.56,.50,.15,0];
 function wing(sections,side,canard=false){
  const p=(row,i,top)=>{const [x,lead,trail,y,thick]=row;return [side*x,y+foil[i]*thick*(top?.55:-.45),lead+(trail-lead)*chord[i]];};
  const panel=(j,i,top)=>{
   if(!top)return blend(trim,paint,.40);
   if(i===4)return blend(trim,paint,.17); // control surface hinge
   if(i>=5)return j===0?blend(paint,trim,.37):blend(paint,trim,.20);
   if(j===sections.length-2)return i<2?stripe:trim;
   if(j===sections.length-3&&i<3&&!canard)return blend(paint,stripe,.72);
   if(i===0)return blend(paint,titanium,.38);
   return paint;
  };
  for(let j=0;j<sections.length-1;j++)for(let i=0;i<chord.length-1;i++)for(const top of [true,false]){
   const A=p(sections[j],i,top),B=p(sections[j+1],i,top),C=p(sections[j+1],i+1,top),D=p(sections[j],i+1,top);
   let n=norm(cross(sub(B,A),sub(D,A)));if(n[1]*(top?1:-1)<0)n=n.map(v=>-v);
   quad(A,B,C,D,panel(j,i,top),n);
  }
  for(const row of [sections[0],sections.at(-1)])for(let i=0;i<chord.length-1;i++)quad(p(row,i,true),p(row,i+1,true),p(row,i+1,false),p(row,i,false),row===sections[0]?trim:stripe,[side*(row===sections[0]?-1:1),0,0]);
 }
 // Airfoil-section stabilizers; each variant has its own rake and height.
 function fin(side){
  const p=(row,i,face)=>{const [x,lead,trail,y]=row;return [side*(x+face*foil[i]*.20*(row===s.fins.at(-1)?.36:1)),y,lead+(trail-lead)*chord[i]];};
  for(let j=0;j<s.fins.length-1;j++)for(let i=0;i<chord.length-1;i++)for(const sideFace of [-1,1]){
   const A=p(s.fins[j],i,sideFace),B=p(s.fins[j+1],i,sideFace),C=p(s.fins[j+1],i+1,sideFace),D=p(s.fins[j],i+1,sideFace);
   const n=norm(cross(sub(B,A),sub(D,A))),out=n[0]*side*sideFace<0?n.map(v=>-v):n;
   quad(A,B,C,D,i>=4?trim:j===1?stripe:paint,out);
  }
  const top=s.fins.at(-1);
  for(let i=0;i<chord.length-1;i++)quad(p(top,i,-1),p(top,i,1),p(top,i+1,1),p(top,i+1,-1),stripe,[0,1,0]);
 }
 // Engine throats remain at the established halo coordinates. The external
 // shrouds have metallic lips, recessed intake/exit cavities, and hot cores.
 function engine({x,y,r:R,front,back}){
  const n=R<.8?12:18,ring=(z,rx,ry)=>[z,y,rx*R,ry*R],z=t=>front+(back-front)*t;
  const rings=[ring(front,.70,.58),ring(z(.025),.80,.69),ring(z(.14),.97,.82),ring(z(.43),1,.85),ring(z(.77),1.02,.86),ring(z(.88),.98,.82),ring(z(.96),.88,.7),ring(back,.80,.63)];
  loft(x,rings,n,(j,t)=>j===0||j===6?titanium:j>=4?trim:Math.sin(t)>.45?blend(paint,trim,.23):trim,false);
  // Front inset, dark center and bevel. No capped glowing front disks.
  loft(x,[ring(front,.70,.58),ring(z(.025),.54,.44),ring(z(.075),.42,.33)],n,j=>j===0?titanium:cavity,false);
  loft(x,[ring(z(.075),.42,.33),ring(z(.077),.02,.02)],n,()=>cavity,false);
  // A short stepped metallic exhaust rather than a solid cyan tube.
  loft(x,[ring(back,.80,.63),ring(back-.012,.64,.48),ring(z(.955),.51,.37),ring(z(.94),.38,.27)],n,j=>j===0?titanium:j===1?cavity:cool,false);
  loft(x,[ring(z(.94),.38,.27),ring(z(.938),.035,.035)],n,()=>[.68,1.28,1.60],false);
 }
 // Keep the shared landing struts connected under the sculpted wing roots,
 // and put small coloured navigation lamps on the actual wing tips.
 for(const side of [-1,1]){
  wing(s.wing,side);
  if(s.canards)wing(s.canards,side,true);
  fin(side);
  loft(side*2.3,[[-2.05,-.035,.10,.08],[-3.2,-.11,.45,.29],[-4.6,-.16,.46,.30],[-5.55,-.03,.15,.15]],10,j=>j===1?trim:blend(paint,trim,.4));
  const [x,lead,trail,y]=s.wing.at(-1),center=(lead+trail)*.5,lamp=side<0?[.86,.13,.085]:[.10,.78,.36];
  loft(side*(x-.09),[[center+.30,y,.025,.025],[center+.18,y,.135,.095],[center-.14,y,.135,.095],[center-.30,y,.02,.02]],8,j=>j===1?lamp:trim);
 }
 // Downward hover emitters match the landing plume origins on every skin.
 for(const x of [-.82,.82])for(const z of [-2.5,-5.1]){
  const ring=(radius,y,i)=>[x+radius*Math.cos(i*Math.PI/6),y,z+radius*Math.sin(i*Math.PI/6)];
  for(let i=0;i<12;i++){
   quad(ring(.38,-.76,i),ring(.38,-.76,i+1),ring(.34,-1.01,i+1),ring(.34,-1.01,i),trim);
   quad(ring(.34,-1.01,i),ring(.34,-1.01,i+1),ring(.25,-1.01,i+1),ring(.25,-1.01,i),titanium,[0,-1,0]);
   face(ring(.25,-1.01,i),ring(.25,-1.01,i+1),[x,-.96,z],cavity,[0,-1,0]);
  }
 }
 for(const outlet of relicShipExhausts(k))engine(outlet);
 return a;
}
function activeShipMesh(){let k=selectedRelicAirframe(),key=k;if(!skinMeshes.has(key)){if(skinMeshes.size>=12){let [id,m]=skinMeshes.entries().next().value;gl.deleteBuffer(m.b);skinMeshes.delete(id);}skinMeshes.set(key,mesh(buildRelicShip(k)));}return skinMeshes.get(key);}
const landingPlumes=new Map();function landingPlume(stage){let key=stage;if(landingPlumes.has(key))return landingPlumes.get(key);let a=[],L=1.3+stage*1.85;for(let x of [-.82,.82])for(let z of [-2.5,-5.1]){let rings=[[0,.34],[-L*.20,.48],[-L*.58,.31],[-L,.025]];for(let j=0;j<rings.length-1;j++){let [y,r]=rings[j],[y2,r2]=rings[j+1],col=j===0?[.90,.96,1]:j===1?[.60,.78,.95]:[.32,.55,.78];for(let k=0;k<8;k++){let A=k*Math.PI/4,B=(k+1)*Math.PI/4,p=[x+Math.cos(A)*r,-.92+y,z+Math.sin(A)*r],q=[x+Math.cos(B)*r,-.92+y,z+Math.sin(B)*r],v=[x+Math.cos(B)*r2,-.92+y2,z+Math.sin(B)*r2],w=[x+Math.cos(A)*r2,-.92+y2,z+Math.sin(A)*r2];tri(a,p,q,v,col);tri(a,p,v,w,col);}}}let m=mesh(a);landingPlumes.set(key,m);return m;}
function drawLandingThrusters(){if(mode!=="landing"||!landing)return;let l=landing,t=l.t,q=clamp(t/l.brakeTime,0,1),brake=t<l.brakeTime?l.profile.power*easeLanding(0,.23,q)*(1-easeLanding(.55,1,q)):0,hover=.24*easeLanding(.42,.95,q)*(1-easeLanding(l.alignEnd+(l.descent||5)*.70,l.alignEnd+(l.descent||5),t)),level=Math.max(brake,hover);if(level<.02)return;gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.depthMask(false);gl.uniform1f(u.effectAlpha,.07+.30*level);draw(landingPlume(Math.max(0,Math.min(5,Math.round(level*5)))));gl.uniform1f(u.effectAlpha,1);gl.depthMask(true);gl.disable(gl.BLEND);}
let shockMesh=null;
const condensationMeshes=new Map();
function drawWingCondensation(){
 if(mode!=='flight'||photo||cockpit)return;
 const moisture=Math.max(cloudEntry,worldWeather.strength);
 const vapor=moisture*(.09*smooth(215,300,speed)+.084*smooth(1.6,3.5,air.load));
 if(vapor<.015)return;
 const key=selectedRelicAirframe();
 if(!condensationMeshes.has(key)){
  const a=[],rows=relicAirframes[key].wing;
  const point=(side,row,t)=>[side*row[0],row[3]+row[4]*.55+.10,row[1]+(row[2]-row[1])*t];
  for(const side of [-1,1])for(let i=1;i<rows.length-2;i++){
   const A=point(side,rows[i],.28),B=point(side,rows[i+1],.28),C=point(side,rows[i+1],.72),D=point(side,rows[i],.72),co=[.74,.83,.89];
   tri(a,A,B,C,co);tri(a,A,C,D,co);
  }
  condensationMeshes.set(key,mesh(a));
 }
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
 gl.uniform1f(u.effectAlpha,vapor);draw(condensationMeshes.get(key));gl.uniform1f(u.effectAlpha,1);gl.depthMask(true);gl.disable(gl.BLEND);
}
function drawShockCone(){if(mode!=='flight'||shock<=0||photo||cockpit)return;if(!shockMesh){let a=[],n=28;for(let i=0;i<n;i++){let t=i*Math.PI*2/n,q=(i+1)*Math.PI*2/n,A=[Math.cos(t)*1.6,Math.sin(t)*1.6,6],B=[Math.cos(q)*1.6,Math.sin(q)*1.6,6],C=[Math.cos(q)*13,Math.sin(q)*7,-6],D=[Math.cos(t)*13,Math.sin(t)*7,-6],col=[.78,.88,.95];tri(a,A,B,C,col);tri(a,A,C,D,col);}shockMesh=mesh(a);}gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.uniform1f(u.effectAlpha,.085*Math.sin(Math.PI*shock/1.25));draw(shockMesh);gl.uniform1f(u.effectAlpha,1);gl.depthMask(true);gl.disable(gl.BLEND);}
function drawShip(r,vertical,f,camera){gl.uniform3fv(u.shipR,r);gl.uniform3fv(u.shipU,vertical);gl.uniform3fv(u.shipF,f);gl.uniform3fv(u.shipOffset,pos.map((v,i)=>v-camera[i]));gl.uniform1f(u.shipMode,1);draw(activeShipMesh());queueExhaust(r,vertical,f,camera);drawFreight();drawLandingThrusters();drawWingCondensation();drawShockCone();drawSurveyVanes(r,vertical,f);gl.uniform1f(u.shipMode,0)}function clamp(x,a,b){return Math.max(a,Math.min(b,x))}let groundReveal=0;function easeLanding(a,b,t){let q=clamp((t-a)/(b-a),0,1);return q*q*q*(10+q*(-15+6*q));}function brakeIntegral(u){return u-u*u*u+.5*u*u*u*u;}
// The full world-relative approach velocity includes wind. Keep a gentle low-speed
// approach and ramp up the maneuver smoothly rather than switching animations.
function landingProfile(vx,vy,vz){let v=Math.hypot(vx,vy,vz),down=Math.max(0,-vy),energy=clamp(Math.log1p(v/85)/Math.log1p(420/85),0,1),dive=clamp(down/100,0,1);return {time:clamp(.95+3.35*energy+.45*dive,1,4.75),tilt:.045+.39*energy+.06*dive,power:clamp(.16+.75*energy+.09*dive,.16,1),pull:1+4*energy,energy};}function onGround(){return mode==="landed"||mode==="walk";}function groundApproach(){return onGround()||mode==="landing";}// Expedition expansion. All generated content is deterministic; no external assets.
const EXP_KEY='flight.discovery.v2',EXP_CELL=16000;
function emptyExp(){return {album:{},biomes:{},sites:{},cells:{},waypoints:[],stats:{distance:0,altitude:0,speed:0,gorgeBest:0},clock:.272};}
let expedition=emptyExp();try{let e=JSON.parse(localStorage.getItem(EXP_KEY));if(e&&typeof e==='object'){let d=emptyExp();for(let k of ['biomes','sites','cells'])if(e[k]&&typeof e[k]==='object'&&!Array.isArray(e[k]))d[k]=e[k];const validPoint=p=>p&&typeof p.name==='string'&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<1e16&&Math.abs(p.z)<1e16;
 if(e.album&&typeof e.album==='object'){
  for(const [name,entry] of Object.entries(e.album)){
   if(/^[a-z]{2,16}$/.test(name)&&Number.isFinite(entry?.range)&&entry.range>=8&&entry.range<=45&&
      Number.isInteger(entry.biome)&&names[entry.biome])d.album[name]=entry;
  }
 }
 d.campaign=e.campaign;for(let id in d.sites)if(!validPoint(d.sites[id]))delete d.sites[id];
 for(let id in d.cells){let b=d.cells[id];if(!Number.isInteger(b)||b<0||b>=names.length)delete d.cells[id];}
 for(let id in d.biomes)if(!Number.isInteger(+id)||+id<0||+id>=names.length)delete d.biomes[id];
 if(Array.isArray(e.waypoints))d.waypoints=e.waypoints.filter(w=>validPoint(w)&&typeof w.id==='string').slice(0,80);for(let k in d.stats)d.stats[k]=Number.isFinite(e.stats?.[k])?Math.max(0,e.stats[k]):0;if(Number.isFinite(e.clock))d.clock=((e.clock%1)+1)%1;expedition=d;}}catch(e){}
let expResume=true,expDirty=false,expSaveTime=0,expDistancePos=null,expCell='',expBiome=-1,expUI=false,expPage='map',mapScale=1,mapCenter=null,waypointID=null,cockpit=false,photo=null,shot=false,swim=null,swimMesh=null,swimMeshKey='',worldWeather={kind:'Clear',strength:0,storm:0},weatherScan=0,weatherClock=0,worldLight=1,worldTwilight=0,worldAurora=0,shock=0,wasMach=false,cloudEntry=0,expAudio=null,expSound=true,expWeather=true,expDay=true,settlementTracking=true;
try{let e=JSON.parse(localStorage.getItem('flight.exp.preferences'));if(e){expSound=e.sound!==false;expWeather=e.weather!==false;expDay=e.day!==false;settlementTracking=e.settlementTracking!==false;}}catch(e){}
function saveExp(){try{localStorage.setItem(EXP_KEY,JSON.stringify(expedition));expDirty=atlasFailed=false;}catch(e){expDirty=atlasFailed=true;}}
function dirtyExp(){expDirty=true;}window.addEventListener("pagehide",()=>{if(expDirty||active)saveExp();});
function resetExp(){expedition=emptyExp();resetCampaign();campaignMark=null;$('missionText').textContent='';expDistancePos=null;expCell='';expBiome=-1;waypointID=null;saveExp();}
function expReward(s){if(expedition.sites[s.id]?.looted)return false;let text='SITE SURVEYED';if(!shipMaxed()){let k=hash(s.i+998,s.j+57)<.5?'engine':'steer';if(progress[k]>=SHIP_LEVEL_MAX)k=k==='engine'?'steer':'engine';progress[k]++;text=(k==='engine'?'ACCELERATION':'TURNING')+' UPGRADE · '+progress[k]+'/5';saveProgress();townSearchKey='';}else if(!progress.unlimited&&s.kind==='wreck'&&hash(s.i+287,s.j+672)<.12){progress.unlimited=true;saveProgress();townSearchKey='';text='UNLIMITED DRIVE RECOVERED';}else if(!progress.unlimited){text='SITE SURVEYED · SEARCH FOR THE LEGENDARY DRIVE';}else if(s.kind==='wreck'||s.kind==='monolith'){let locked=Object.keys(SKINS).filter(k=>k!=='stock'&&!progress.cosmetics[k]);if(locked.length&&hash(s.i+87,s.j+59)<.35){let k=locked[Math.floor(hash(s.i+43,s.j+93)*locked.length)];progress.cosmetics[k]=true;progress.skin=k;saveProgress();text=SKINS[k].name.toUpperCase()+' RECOVERED';}}expedition.sites[s.id]={name:s.name,x:s.x,z:s.z,kind:s.kind,looted:true};saveExp();if(s.kind==='wreck'&&!progress.floodlights)text+=' · '+installLights();msg(text);return true;}
const warpRun=10000;
function warpApproach(){
 const w=campaignWarp();
 if(!w||w.close||crashed||photo||tumble||mode==='landing'||mode==='takeoff')return;
 const {p,heading,run}=w;
 let best=null;
 // Prefer a clear, straight glide. If a ridge blocks it, look for a
 // nearby bearing with more room under the projected descent.
 for(const offset of [0,.32,-.32,.63,-.63,1,-1,1.42,-1.42,Math.PI]){
  const bearing=heading+offset,dx=Math.sin(bearing),dz=Math.cos(bearing);
  const glideHeight=p[1]+run*.05;
  let y=glideHeight;
  for(let j=0;j<=125;j++){
   const along=run*j/125,back=run-along;
   y=Math.max(y,flightSurface(p[0]-dx*back,p[2]-dz*back)+165+along*.06);
  }
  const score=y+Math.abs(offset)*40;
  if(!best||score<best.score)best={score,bearing,start:[p[0]-dx*run,y,p[2]-dz*run]};
  if(y<=glideHeight+12)break;
 }
 const flown=distance;
 reset(true);
 distance=flown;pos=best.start;yaw=best.bearing;
 speed=target=160;
 worldWeather={kind:'Clear',strength:0,storm:0};cloudEntry=shock=0;weatherScan=-Infinity;
 townSearchKey=lmKey='';nearTown=nearLM=null;campaignMark=null;
 expUI=false;$('expPanel').style.display='none';
 start();
 saveRoute('Approach · '+(operation().type==='race'?'South Gorge':stations[operation().site].name));
}

function refreshExpSettings(){
 $('recordingMode').checked=recordingMode;
 $('gameplayLevel').value=gameplayLevel;
 $('settlementTracking').checked=settlementTracking;$('envSound').checked=expSound;$('envWeather').checked=expWeather;$('envDay').checked=expDay;$('musicLevel').value=musicLevel;$('ambienceLevel').value=ambienceLevel;}
function applyExpSettings(){
 recordingMode=$('recordingMode').checked;
 gameplayLevel=Number($('gameplayLevel').value);
 syncRecording();
 settlementTracking=$('settlementTracking').checked;musicLevel=Number($('musicLevel').value);ambienceLevel=Number($('ambienceLevel').value);try{localStorage.setItem('flight.audio.mix',JSON.stringify({music:musicLevel,ambience:ambienceLevel,gameplay:gameplayLevel,recording:recordingMode}));}catch(e){}expSound=$('envSound').checked;expWeather=$('envWeather').checked;expDay=$('envDay').checked;try{localStorage.setItem('flight.exp.preferences',JSON.stringify({sound:expSound,weather:expWeather,day:expDay,settlementTracking}));}catch(e){}saveExp();}
// A separate, bounded landmark cache; only one candidate is evaluated per scan interval.
const landmarkCache=new Map(),landmarkMeshes=new Map(),LM_CELL=24000;let lmKey='',lmQueue=[],lmList=[],lmScan=0,nearLM=null;
const LM_NAMES={temple:'Ancient Sanctuary',observatory:'Abandoned Observatory',wreck:'Lost Expedition',arch:'Stone Arch',crater:'Impact Basin',falls:'Great Cascades',island:'Lost Island',monolith:'Legendary Monolith'};
function lmCandidate(i,j){let r=hash(i+27111,j-9287);if(r>.29)return null;return {id:'lm:'+i+','+j,i,j,x:(i+.22+.56*hash(i+1917,j+857))*LM_CELL,z:(j+.22+.56*hash(i-1239,j+738))*LM_CELL};}
function lmSite(c){if(lumenRange(c.x,c.z)<4000)return null;if(landmarkCache.has(c.id))return landmarkCache.get(c.id);let special=extremeSite(c.i,c.j);if(special){let x=special.x,z=special.z,y=ground(x,z);if(y>5&&dryFootprint(x,z,5)&&!townClearing(x,z,110))return cachePut(landmarkCache,c.id,{...c,x,z,y,kind:special.kind,name:LM_NAMES[special.kind],score:0,rare:true},512);}
let choice=hash(c.i+192,c.j-36);if(choice>.54&&choice<.71){let i=Math.floor(c.x/hydroGrid),j=Math.floor(c.z/hydroGrid);for(let q=0;q<25;q++){let dx=(q%5)-2,dz=Math.floor(q/5)-2,e=hydroEdge(i+dx,j+dz);if(!e||e.grade<.12||e.y-e.end<45)continue;for(let sign of [-1,1]){let x=e.x+e.dx*.45-e.dz/e.L*(riverBend(e,.45)+sign*(e.width*3+6)),z=e.z+e.dz*.45+e.dx/e.L*(riverBend(e,.45)+sign*(e.width*3+6)),h=ground(x,z);if(h>5&&dryFootprint(x,z,5)&&!townClearing(x,z,110)&&Math.abs(ground(x+4,z)-h)<3&&Math.abs(ground(x,z+4)-h)<3)return cachePut(landmarkCache,c.id,{...c,x,z,y:h,kind:'falls',name:LM_NAMES.falls,score:0,rare:true,edge:e},512);}}}
let best=null;for(let a=0;a<12;a++){let ang=a*2.39996,d=a===0?0:150+Math.sqrt(a)*240,x=c.x+Math.sin(ang)*d,z=c.z+Math.cos(ang)*d,h=naturalHeight(x,z);if(h<8||h>13000||townClearing(x,z,150)||!dryFootprint(x,z,9))continue;let H=[naturalHeight(x+35,z),naturalHeight(x-35,z),naturalHeight(x,z+35),naturalHeight(x,z-35)],range=Math.max(h,...H)-Math.min(h,...H);if(range>34)continue;let far=[naturalHeight(x+220,z),naturalHeight(x-220,z),naturalHeight(x,z+220),naturalHeight(x,z-220)],relief=Math.max(...far,h)-Math.min(...far,h),k=region(x,z),r=hash(c.i+192,c.j-36);let kind=r<.19?'wreck':r<.38?'temple':r<.54?'observatory':r<.69?'arch':'monolith';if(far.filter(v=>v<0).length>=3&&h<180)kind='island';else if(far.every(v=>v>h+45)&&r>.35)kind='crater';if((kind==='temple'||kind==='observatory'||kind==='wreck')&&range>13)continue;let score=range*.6+(a===0?0:a*2)-Math.min(250,relief)*.025;if(!best||score<best.score)best={...c,x,z,y:ground(x,z),kind,name:LM_NAMES[kind],score,rare:kind==='monolith'||kind==='island'||kind==='crater'};if(best&&score<6)break;}return cachePut(landmarkCache,c.id,best,512);}
function lmDist(s){return Math.hypot(pos[0]-s.x,pos[2]-s.z);}
function scanLandmarks(t){let i=Math.floor(pos[0]/LM_CELL),j=Math.floor(pos[2]/LM_CELL),key=i+','+j+','+0;if(key!==lmKey){lmKey=key;lmQueue=[];lmList=[];let r=2+Math.floor(0/2);for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++){let c=lmCandidate(i+a,j+b);if(!c)continue;if(landmarkCache.has(c.id)){let s=landmarkCache.get(c.id);if(s)lmList.push(s);}else lmQueue.push(c);}lmQueue.sort((a,b)=>lmDist(a)-lmDist(b));}if(lmQueue.length&&t-lmScan>(cfg.quality===0?650:cfg.quality===1?400:260)){lmScan=t;let s=lmSite(lmQueue.shift());if(s)lmList.push(s);}nearLM=null;let range=18000;for(let s of lmList){let d=lmDist(s);if(d<450&&Math.abs(pos[1]-s.y)<1000&&!expedition.sites[s.id]){expedition.sites[s.id]={name:s.name,x:s.x,z:s.z,kind:s.kind,looted:false};dirtyExp();msg('DISCOVERED · '+s.name.toUpperCase());}if(!expedition.sites[s.id]?.looted&&d<range&&(!nearLM||d<lmDist(nearLM)))nearLM=s;}}
function landmarkLoot(completed=false){if(mode!=='walk'||swim)return false;let s=lmList.find(s=>lmDist(s)<4);if(!s)return false;if(expedition.sites[s.id]?.looted)return false;
 if(!completed)return beginCacheMotion([s.x,s.y+.96,s.z],'battery');
 expReward(s);return true;}
function geometryBuilder(arr){const quad=(a,b,c,d,col)=>{tri(arr,a,b,c,col);tri(arr,a,c,d,col);};function block(x,y,z,sx,h,sz,col){let A=[x-sx,y,z-sz],B=[x+sx,y,z-sz],C=[x+sx,y,z+sz],D=[x-sx,y,z+sz],E=[x-sx,y+h,z-sz],F=[x+sx,y+h,z-sz],G=[x+sx,y+h,z+sz],H=[x-sx,y+h,z+sz];quad(A,B,F,E,artShade(col,.8));quad(B,C,G,F,artShade(col,.65));quad(C,D,H,G,artShade(col,.9));quad(D,A,E,H,artShade(col,.76));quad(E,F,G,H,col);}
function column(x,y,z,r,h,r2,col,n=8){for(let i=0;i<n;i++){let a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n,A=[x+r*Math.cos(a),y,z+r*Math.sin(a)],B=[x+r*Math.cos(b),y,z+r*Math.sin(b)],C=[x+r2*Math.cos(b),y+h,z+r2*Math.sin(b)],D=[x+r2*Math.cos(a),y+h,z+r2*Math.sin(a)],cc=artShade(col,.72+.28*(.5+.5*Math.sin(a+1)));quad(A,B,C,D,cc);tri(arr,D,C,[x,y+h,z],col);}}
return {quad,block,column};}
// Individual sites use regional stone plus a restrained deterministic
// weathering palette. Variations leave the landmark collision envelopes intact.
function landmarkArtStyle(s){
 const variant=Math.floor(hash(s.i+194,s.j-182)*4);
 return {variant,stoneTone:[.88,1,1.12,.96][variant],facets:[6,8,7,5][variant],
   metal:[[.44,.54,.54],[.58,.50,.36],[.46,.48,.59],[.58,.62,.54]][variant],
   patina:[[.31,.53,.47],[.68,.45,.24],[.43,.59,.66],[.57,.63,.48]][variant]};
}
function lmGeometry(s){let a=[],{quad,block,column}=geometryBuilder(a),biome=region(s.x,s.z),style=landmarkArtStyle(s),stone=artShade(artMaterial(26,geologyColor(biome,palettes[biome].map(v=>Math.max(.22,v*.55+.20)),.52)),style.stoneTone),dark=[.15,.19,.21],base=(x,z)=>ground(s.x+x,s.z+z);if(s.kind==='temple'){for(let z of [-17,17])for(let x of [-22,-11,11,22]){let y=base(x,z);column(x,y-.7,z,2.1,17,1.65,stone,style.facets);block(x,y+16,z,2.7,1.4,2.7,stone);}for(let x of [-22,22]){let y=base(x,0);for(let k=-1;k<=1;k++)block(x,y-2,k*10,2.5,4+hash(s.i+k,s.j)*7,4,stone);}for(let j=0;j<4;j++){let y=base(0,29);block(0,y-1+j*.5,29+j*2,9-j,1,2,stone);}}
else if(s.kind==='observatory'){let y=base(0,-17);column(0,y-2,-17,11,12,11,stone,16);for(let j=0;j<5;j++){let t=j*Math.PI/10,u=(j+1)*Math.PI/10;for(let i=0;i<16;i++){let a0=i*Math.PI/8,a1=(i+1)*Math.PI/8,P=(t,a)=>[11*Math.cos(t)*Math.cos(a),y+10+11*Math.sin(t),-17+11*Math.cos(t)*Math.sin(a)];quad(P(t,a0),P(t,a1),P(u,a1),P(u,a0),(i+style.variant*3)%16>=3&&(i+style.variant*3)%16<=5?artMaterial(24,dark):artMaterial(16,artShade(style.metal,i%2?1.10:.92)));}}for(let x of [-13,13])column(x,base(x,13),13,1,8,1.4,stone);}
else if(s.kind==='wreck'){let wreck=buildRelicShip(['stock','summit','cliff','water'][Math.floor(hash(s.i,s.j)*4)]),angle=hash(s.i+99,s.j)*6.28,cs=Math.cos(angle),sn=Math.sin(angle);let y=base(0,-14)+1;for(let i=0;i<wreck.length;i+=6){let x=wreck[i],z=wreck[i+2];a.push(x*cs+z*sn,y+wreck[i+1]+x*.15,-14+z*cs-x*sn,wreck[i+3]*.58,wreck[i+4]*.56,wreck[i+5]*.50);}for(let j=0;j<8;j++){let x=12*Math.sin(j*2.4),z=12*Math.cos(j*2.4)-14;block(x,base(x,z)-.3,z,1+hash(j,s.i),.5,.7,dark);}}
else if(s.kind==='arch'){let y=Math.max(base(-19,-17),base(19,-17));let rings=[];for(let i=0;i<=12;i++){let t=i*Math.PI/12,x=-19*Math.cos(t),h=y+27*Math.sin(t),r=3.5+hash(i+s.i,s.j)*1.7;let pts=[];for(let j=0;j<8;j++){let q=j*Math.PI/4;pts.push([x+Math.cos(t)*Math.cos(q)*r,h-Math.sin(t)*Math.cos(q)*r,-17+Math.sin(q)*r*(.80+.08*style.variant)]);}rings.push(pts);}for(let i=0;i<12;i++)for(let j=0;j<8;j++)quad(rings[i][j],rings[i][(j+1)%8],rings[i+1][(j+1)%8],rings[i+1][j],artShade(stone,.78+.22*hash(i,j)));for(let x of [-19,19])column(x,base(x,-17)-1,-17,5,Math.max(2,y-base(x,-17)+2),4,stone);}
else if(s.kind==='monolith'){for(let j=0;j<5;j++){let q=j*Math.PI*2/5,x=17*Math.sin(q),z=17*Math.cos(q),y=base(x,z);column(x,y-1,z,2.8,13+j*3,.66,stone,style.facets);column(x,y+12+j*3,z,.66,3,0,style.patina,style.facets);}}
else if(s.kind==='crater'||s.kind==='island'||s.kind==='falls'){for(let j=0;j<3;j++){let x=8*Math.sin(j*2.1),z=8*Math.cos(j*2.1),y=base(x,z);column(x,y-.4,z,1.3,3,.6,stone,style.facets);column(x,y+1.85,z,.86,.18,.82,style.patina,style.facets);}}
if(s.kind==='falls'&&s.edge){let e=s.edge;for(let j=0;j<36;j++){let u=.12+j*.021,v=u+.017,nx=-e.dz/e.L,nz=e.dx/e.L,du=riverBend(e,u),dv=riverBend(e,v),px=e.x+e.dx*u+nx*du,pz=e.z+e.dz*u+nz*du,qx=e.x+e.dx*v+nx*dv,qz=e.z+e.dz*v+nz*dv;for(let l=-1;l<=1;l++){let off=l*e.width*.24,ww=e.width*.08,x=px+nx*off,z=pz+nz*off,X=qx+nx*off,Z=qz+nz*off;let a0=hydrology(x,z,naturalHeight(x,z),region(x,z)),b0=hydrology(X,Z,naturalHeight(X,Z),region(X,Z));if(!a0||!b0||a0.depth<.08||b0.depth<.08)continue;let p=[x-s.x+nx*ww,a0.level+.045,z-s.z+nz*ww],q=[x-s.x-nx*ww,a0.level+.045,z-s.z-nz*ww],r=[X-s.x-nx*ww,b0.level+.045,Z-s.z-nz*ww],t=[X-s.x+nx*ww,b0.level+.045,Z-s.z+nz*ww];quad(p,q,r,t,[.77,.87,.88]);}}}
// The survey terminal is accessible outside every structure, including the wreck.
const trim=style.patina,light=[.43,.82,.865];
 if(s.kind==='temple'){
  for(let x of [-22,-11,11,22])for(let z of [-17,17]){
   let y=base(x,z);
   column(x,y-.32,z,2.92,1.45,2.65,dark);
   for(let j=0;j<3;j++)column(x,y+13.1+j*.93,z,1.88,.29,1.84,trim);
   block(x,y+17.4,z,2.34,.49,2.31,dark);
  }
 }
 if(s.kind==='observatory'){
  const y=base(0,-17);
  column(0,y+9,-17,11.51,1.2,11.51,dark,24);
  column(0,y+8.47,-17,11.13,.48,11.13,trim,24);
  for(let i=0;i<20;i++){
   const a=i*Math.PI*.1;
   column(10.94*Math.cos(a),y,-17+10.94*Math.sin(a),.34,8.4,.23,style.metal,5);
  }
 }
 if(s.kind==='monolith'){
  for(let j=0;j<5;j++){
   let q=j*Math.PI*.4,x=17*Math.sin(q),z=17*Math.cos(q);
   for(let n=0;n<3;n++)column(x,base(x,z)+10+3*j+n*.69,z,1.26,.23,1.23,n%2?light:trim,5);
  }
 }
 let y=base(0,0);if(!expedition.sites[s.id]?.looted){for(let d of [-1,1])block(.71*d,y,0,.085,1.17,.64,trim);
 block(0,y+.275,0,.86,.084,.67,light);
 if(s.kind==='wreck'&&!progress.floodlights)lampKit(block,0,y+.94,0);block(0,y-.1,0,.85,.9,.65,dark);block(0,y+.8,0,.89,.14,.69,s.rare?[.78,.56,.94]:[.38,.82,.86]);}let m=mesh(a);m.x0=s.x;m.z0=s.z;m.local=true;return m;}
function drawLandmarks(t,grounded){let visible=lmList.filter(s=>lmDist(s)<(grounded?2400:10000)).sort((a,b)=>lmDist(a)-lmDist(b)).slice(0,4),keep=new Set();for(let s of visible){keep.add(s.id);let tag=!!expedition.sites[s.id]?.looted+':'+!!progress.floodlights,m=landmarkMeshes.get(s.id);if(!m||m.tag!==tag){if(m)gl.deleteBuffer(m.mesh.b);m={tag,mesh:lmGeometry(s)};landmarkMeshes.set(s.id,m);}draw(m.mesh);}for(let [id,m] of landmarkMeshes)if(!keep.has(id)){gl.deleteBuffer(m.mesh.b);landmarkMeshes.delete(id);}}
function landmarkFlightObstacle(x,y,z){for(let s of lmList){let X=x-s.x,Z=z-s.z;if(Math.abs(X)>45||Math.abs(Z)>45||y>s.y+60)continue;if(s.kind==='observatory'&&Math.hypot(X,Z+17)<15&&y<ground(x,z)+27)return true;if(s.kind==='temple'&&y<ground(x,z)+22){for(let a of [-22,-11,11,22])for(let b of [-17,17])if(Math.hypot(X-a,Z-b)<6)return true;}if(s.kind==='wreck'&&Math.hypot(X,Z+14)<16&&y<ground(x,z)+7)return true;if(s.kind==='monolith')for(let j=0;j<5;j++){let q=j*Math.PI*2/5,xx=17*Math.sin(q),zz=17*Math.cos(q);if(Math.hypot(X-xx,Z-zz)<7&&y<ground(s.x+xx,s.z+zz)+18+j*3)return true;}if(s.kind==='arch'&&Math.abs(Z+17)<8&&Math.abs(X)<24){let archY=Math.max(ground(s.x-19,s.z-17),ground(s.x+19,s.z-17))+27*Math.sqrt(Math.max(0,1-(X/19)**2));if(Math.abs(y-archY)<8)return true;}}return false;}
function landmarkBlocked(x,z,bottom=-Infinity){for(let s of lmList){if(bottom>s.y+60)continue;let X=x-s.x,Z=z-s.z;if(Math.abs(X)>40||Math.abs(Z)>40)continue;const circle=(a,b,r)=>Math.hypot(X-a,Z-b)<r+.32,box=(a,b,rx,rz)=>Math.abs(X-a)<rx+.32&&Math.abs(Z-b)<rz+.32;if(s.kind==='observatory'&&(circle(0,-17,11)||circle(-13,13,1.4)||circle(13,13,1.4)))return true;if(s.kind==='temple'){for(let a of [-22,-11,11,22])for(let b of [-17,17])if(circle(a,b,2.1))return true;for(let a of [-22,22])for(let b of [-10,0,10])if(box(a,b,2.5,4))return true;}if(s.kind==='arch'&&(circle(-19,-17,5)||circle(19,-17,5)))return true;if(s.kind==='wreck'){let angle=hash(s.i+99,s.j)*6.28,cs=Math.cos(angle),sn=Math.sin(angle),u=X*cs-(Z+14)*sn,v=X*sn+(Z+14)*cs;if(Math.abs(u)<3.2&&Math.abs(v)<13||Math.abs(u)<10&&v<-1&&v>-8)return true;for(let j=0;j<8;j++)if(box(12*Math.sin(j*2.4),12*Math.cos(j*2.4)-14,1+hash(j,s.i),.7))return true;}if(s.kind==='monolith')for(let j=0;j<5;j++){let q=j*Math.PI*2/5;if(circle(17*Math.sin(q),17*Math.cos(q),2.8))return true;}if(['crater','island','falls'].includes(s.kind))for(let j=0;j<3;j++)if(circle(8*Math.sin(j*2.1),8*Math.cos(j*2.1),1.3))return true;if(bottom<s.y+1.5&&!expedition.sites[s.id]?.looted&&box(0,0,.89,.69))return true;}return false;}
// Dynamic celestial light and regional weather. World clock advances only while exploring.
let lastAtlasTrim=-Infinity;
function updateExp(t,dt){if(active&&!photo){
 if((positionTimer+=dt)>=4+saveBackoff){positionTimer=saveBackoff=0;saveLocation()}expedition.clock=(expedition.clock+dt/1500)%1;let p=pos.slice();if(expDistancePos){let d=Math.hypot(p[0]-expDistancePos[0],p[1]-expDistancePos[1],p[2]-expDistancePos[2]);if(d<Math.max(1000,speed*dt*2+150)){expedition.stats.distance+=d;if(riding)progress.trailMetres+=Math.hypot(p[0]-expDistancePos[0],p[2]-expDistancePos[2]);let steps=Math.min(24,Math.floor(d/EXP_CELL));for(let i=1;i<=steps;i++){let x=lerp(expDistancePos[0],p[0],i/(steps+1)),z=lerp(expDistancePos[2],p[2],i/(steps+1)),key=Math.floor(x/EXP_CELL)+','+Math.floor(z/EXP_CELL);if(expedition.cells[key]===undefined){let b=region(x,z);expedition.cells[key]=b;expedition.biomes[b]=1;}}}}expDistancePos=p;expedition.stats.speed=Math.max(expedition.stats.speed,(riding?bikeSpeed:mode==="flight"?speed:0)*3.6);expedition.stats.altitude=Math.max(expedition.stats.altitude,p[1]);let k=Math.floor(p[0]/EXP_CELL)+','+Math.floor(p[2]/EXP_CELL);if(k!==expCell||tick%120===0){expCell=k;let b=region(p[0],p[2]);if(!expedition.biomes[b]){expedition.biomes[b]=1;dirtyExp();}expedition.cells[k]=b;if(tick%120===0&&t-lastAtlasTrim>12000){lastAtlasTrim=t;let cells=Object.keys(expedition.cells);for(let i=0;i<cells.length-24000;i++)delete expedition.cells[cells[i]];}dirtyExp();}if(t-expSaveTime>15000){expSaveTime=t;if(riding)saveProgress();if(expDirty||active)saveExp();}if(t-weatherScan>550){weatherScan=t;let k=region(p[0],p[2]),q=noise(p[0]/28000+expedition.clock*2,p[2]/28000-expedition.clock*1.5);let strength=expWeather?smooth(.56,.84,q)*smooth(2500,4400,lumenRange(p[0],p[2])):0,kind=strength<.05?'Clear':snowBiomes.has(k)||p[1]>5000?'Snow':dryBiomes.has(k)?'Sandstorm':q>.78?'Thunderstorm':q>.66?'Rain':'Mist';if(expWeather){
 for(const site of [stations.storm,stations.ice]){
  const center=site===stations.storm?balloonPosition():[site.x+550*Math.sin(weatherClock*.05),0,site.z];
  const band=1-smooth(900,5200,Math.hypot(p[0]-center[0],p[2]-center[2]));
  if(band>strength){strength=band;kind=site.weather}
 }
}
worldWeather={kind,strength,storm:kind==='Thunderstorm'?strength:0};}if(tick%8===1){scanLandmarks(t);let visited=townList.find(v=>townDist(v)<350);if(visited&&!expedition.sites['town:'+visited.id]){expedition.sites['town:'+visited.id]={name:visited.id==='lumen'?'Lumen Outpost':'Settlement',kind:'town',x:visited.x,z:visited.z,looted:!!progress.claimed[visited.id]};dirtyExp();}}}
let clock=expDay?expedition.clock:.5,sun=Math.sin((clock-.25)*Math.PI*2);worldLight=.20+.80*smooth(-.14,.22,sun);worldTwilight=(1-smooth(.04,.32,Math.abs(sun)))*smooth(-.27,.02,sun);worldAurora=(1-smooth(-.35,-.04,sun))*((snowBiomes.has(expedition.cells[expCell])||Math.abs(pos[2])>900000)&&noise(pos[0]/55000,Math.floor(clock*4))>.48?1:0);if(!expWeather)worldWeather={kind:'Clear',strength:0,storm:0};weatherClock+=active?dt:0;shock=Math.max(0,shock-dt);const sonic=soundSpeed();let mach=speed>sonic*(wasMach?.978:1);if(active&&mode==='flight'&&!photo&&mach&&!wasMach){shock=1.25;}wasMach=mach;}
function worldFog(){let n=worldLight,w=worldWeather.strength,tw=worldTwilight;return [(.62*n+.035*(1-n))*(1-w*.24)+tw*.285,(.74*n+.055*(1-n))*(1-w*.22)+tw*.093,Math.max(.025,(.85*n+.105*(1-n))*(1-w*.18)-tw*.044)];}
// Wildlife: deterministic habitat groups; geometry cached once per species/pose.
const animalSpecs={
 deer:[.36,.53,.90,1.02,.24,[.43,.28,.17]],elk:[.43,.72,1.14,1.30,.30,[.45,.32,.21]],goat:[.35,.44,.73,.72,.23,[.67,.66,.59]],fox:[.19,.25,.55,.32,.17,[.76,.36,.14]],rabbit:[.14,.19,.29,.15,.13,[.49,.44,.38]],bison:[.59,.87,1.34,.74,.40,[.30,.22,.17]],boar:[.38,.43,.83,.36,.29,[.36,.31,.25]],camel:[.42,.69,1.15,1.40,.29,[.67,.47,.28]],zebra:[.40,.56,.92,1.02,.26,[.77,.75,.69]],elephant:[.89,1.15,1.65,1.10,.65,[.48,.49,.47]],wolf:[.27,.35,.68,.49,.20,[.45,.46,.44]],bear:[.52,.65,.94,.53,.36,[.33,.27,.20]],yak:[.49,.66,.98,.85,.31,[.29,.24,.19]],ibex:[.30,.42,.72,.83,.20,[.53,.43,.29]],penguin:[.22,.36,.22,.10,.15,[.19,.22,.26]],turtle:[.35,.19,.49,.08,.14,[.32,.42,.22]],seal:[.34,.25,.80,.03,.22,[.47,.49,.51]]};
const habitatGroups={cold:['yak','ibex','goat','wolf','penguin','seal'],mountain:['goat','ibex','elk','yak','bear'],desert:['camel','fox','ibex','rabbit'],forest:['deer','elk','fox','rabbit','boar','bear','wolf'],tropical:['boar','elephant','deer','turtle'],plains:['bison','zebra','deer','rabbit','fox'],wetland:['deer','boar','turtle','fox'],coast:['seal','turtle','rabbit','deer']};
const animalHabitat=k=>snowBiomes.has(k)?'cold':[0,29,44,56,80,89,92,98,103,41,74,102].includes(k)?'mountain':dryBiomes.has(k)?'desert':[4,33,48,58,60,73,87,91,93,99].includes(k)?'tropical':[13,32,43,46,64,69,70,84,97].includes(k)?'wetland':[11,23,35,40,51,57,68,75,81,100].includes(k)?'coast':evergreen.has(k)||broadleaf.has(k)?'forest':'plains';
let wildlifeKey='',wildlifeGroups=[],wildlifeQueue=[],wildlifePos=new Map(),creatureMeshes=new Map(),wildlifeScan=0,birdFlocks=new Map(),wildlifeLast=0,wildlifeSeen=new Set(),fishGround=new Map(),wildlifeAltitude={x:Infinity,z:Infinity,t:-Infinity,y:0};
function creatureMesh(kind,step){let key=kind+':'+step;if(creatureMeshes.has(key))return creatureMeshes.get(key);let a=[],{quad,block,column}=geometryBuilder(a),phase=step*Math.PI/2;
function ell(x,y,z,rx,ry,rz,col,n=8,m=4,stripe=false){let rings=[];for(let j=1;j<m;j++){let t=-Math.PI/2+Math.PI*j/m;rings.push(Array.from({length:n},(_,i)=>{let q=i*2*Math.PI/n;return [x+Math.cos(q)*Math.cos(t)*rx,y+Math.sin(t)*ry,z+Math.sin(q)*Math.cos(t)*rz]}));}let C=(i,j)=>{let f=.78+.22*(.5+.5*Math.cos(i*2*Math.PI/n-.8))+.06*j/m;return col.map(v=>v*f*(stripe&&(i+j)%3===0?.32:1));};for(let i=0;i<n;i++){let k=(i+1)%n;tri(a,[x,y-ry,z],rings[0][i],rings[0][k],C(i,0));for(let j=0;j<rings.length-1;j++)quad(rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i],C(i,j+1));tri(a,rings[rings.length-1][k],rings[rings.length-1][i],[x,y+ry,z],C(i,m));}}
function limb(x,y,z,X,Y,Z,r,col){let dx=X-x,dy=Y-y,dz=Z-z,L=Math.hypot(dx,dy,dz);if(L<.001)return;let d=[dx/L,dy/L,dz/L],u=norm(cross(d,Math.abs(d[1])>.95?[1,0,0]:[0,1,0])),v=cross(d,u),pt=(j,end)=>{let t=j*Math.PI/3,k=end?.65:1;return [(end?X:x)+r*k*(u[0]*Math.cos(t)+v[0]*Math.sin(t)),(end?Y:y)+r*k*(u[1]*Math.cos(t)+v[1]*Math.sin(t)),(end?Z:z)+r*k*(u[2]*Math.cos(t)+v[2]*Math.sin(t))]};for(let i=0;i<6;i++)quad(pt(i,0),pt(i+1,0),pt(i+1,1),pt(i,1),col.map(c=>c*(.78+.20*i/6)));}
if(['bird','eagle','gull'].includes(kind)){let span=kind==='eagle'?1.5:kind==='gull'?1.1:.65,co=kind==='gull'?[.82,.84,.82]:kind==='eagle'?[.29,.21,.15]:[.32,.38,.40],tip=co.map(x=>x*.57),h=Math.sin(phase)*span*.45;ell(0,0,0,.13,.12,.40,co,6,3);ell(0,.035,.36,.095,.08,.13,co,6,3);for(let d of [-1,1]){tri(a,[0,.03,.15],[d*span*.54,h,.02],[d*.18,0,-.30],co);quad([d*span*.54,h,.02],[d*span,h*.62,-.30],[d*span*.65,h*.50,-.40],[d*.18,0,-.30],tip);}tri(a,[-.10,0,-.23],[.10,0,-.23],[0,0,-.65],tip);}
else if(kind==='fish'||kind==='ray'){let co=kind==='ray'?[.36,.43,.41]:[.29,.57,.58];ell(0,0,0,kind==='ray'?.48:.14,.16,.48,co,8,4);tri(a,[0,0,-.35],[Math.sin(phase)*.12,.20,-.78],[Math.sin(phase)*.12,-.20,-.78],co);for(let d of [-1,1])tri(a,[d*.10,0,.12],[d*(kind==='ray'?.9:.28),Math.sin(phase)*.05,-.06],[d*.12,0,-.25],co);}
else{let spec=animalSpecs[kind]||animalSpecs.deer,[rx,ry,rz,leg,head,co]=spec,bodyY=leg+ry*.70,headY=bodyY+ry*.55,front=rz*.83,hoof=co.map(v=>v*.49),stripe=kind==='zebra',short=kind==='seal'||kind==='turtle';if(kind==='penguin'){ell(0,.40,0,.23,.39,.22,co);ell(0,.38,.12,.16,.27,.13,[.85,.85,.79]);ell(0,.75,.03,.14,.14,.15,co);tri(a,[-.07,.73,.13],[.07,.73,.13],[0,.70,.28],[.75,.48,.13]);for(let d of [-1,1]){limb(d*.18,.55,0,d*.30,.19,-.08,.065,co);ell(d*.12,.07,.13,.10,.06,.17,[.42,.28,.16],6,3);}}
else{ell(0,bodyY,0,rx,ry,rz,co,8,4,stripe);if(kind==='bison'||kind==='camel')ell(0,bodyY+ry*.64,kind==='bison'?rz*.35:0,rx*.82,ry*.62,rz*.50,co.map(v=>v*.88));if(kind==='turtle')ell(0,bodyY+.13,0,rx*1.03,ry*1.1,rz,[.26,.36,.18]);if(kind==='camel'||kind==='zebra'||kind==='elk'||kind==='deer')limb(0,bodyY,rz*.53,0,headY+ry*.34,front+head*.48,head*.62,co);headY+=kind==='camel'?.47:0;ell(0,headY,front+head*.45,head,head*.84,head*1.2,co,8,4);ell(0,headY-head*.25,front+head*1.28,head*.69,head*.47,head*.72,co.map(v=>v*.85),6,3);for(let d of [-1,1]){ell(d*head*.74,headY+head*.7,front+head*.24,head*.26,head*(kind==='rabbit'?1.65:.48),head*.24,co,6,3);ell(d*head*.88,headY+head*.13,front+head*.7,head*.09,head*.09,head*.09,[.045,.04,.035],6,3);}
if(!short)for(let d of [-1,1])for(let frontLeg of [-1,1]){let x=d*rx*.65,z=frontLeg*rz*.66,shift=Math.sin(phase+(d*frontLeg>0?0:Math.PI))*Math.min(.22,leg*.23),r=kind==='elephant'?.20:Math.max(.035,rx*.17);limb(x,leg+ry*.35,z,x,leg*.50,z+shift*.5,r,co);limb(x,leg*.50,z+shift*.5,x,0,z+shift,r*.82,hoof);ell(x,.045,z+shift,r*.85,.06,r*1.15,hoof,6,3);}
else for(let d of [-1,1])for(let sign of [-1,1])ell(d*rx,bodyY*.6,sign*rz*.55,rx*.48,.07,rz*.26,co,6,3);
if(['deer','elk','goat','ibex','yak','bison'].includes(kind)){for(let d of [-1,1]){let h=kind==='elk'?.65:kind==='ibex'?.56:.30;limb(d*head*.56,headY+head*.58,front,d*(head*.95),headY+h,front-head*.22,head*.19,[.65,.60,.46]);if(kind==='elk'||kind==='deer')limb(d*head*.8,headY+h*.65,front,d*head*1.7,headY+h*.87,front+head*.4,head*.10,[.65,.60,.46]);}}
if(kind==='elephant'){limb(0,headY-head*.26,front+head,0,bodyY-.40,front+head*1.42,.24,co);for(let d of [-1,1]){ell(d*head*.84,headY,front,.20,.60,.52,co.map(v=>v*.90));limb(d*.36,headY-.31,front+.36,d*.42,headY-.53,front+1.15,.08,[.83,.81,.69]);}}if(kind==='fox'||kind==='wolf')ell(0,bodyY-.1,-rz-.24,rx*.62,ry*.55,rz*.62,co);else if(!short)limb(0,bodyY,-rz*.84,0,bodyY-ry*.5,-rz*1.22,Math.max(.025,rx*.08),hoof);}}
let meshObj=mesh(a);creatureMeshes.set(key,meshObj);return meshObj;}
function drawCreature(kind,step,x,y,z,angle){
 if(photo&&shot)frameAnimal(kind,x,y,z);
 noteAudioAnimal(kind,x,y,z);let co=Math.cos(angle),sn=Math.sin(angle);gl.uniform3fv(u.shipR,[co,0,-sn]);gl.uniform3fv(u.shipU,[0,1,0]);gl.uniform3fv(u.shipF,[sn,0,co]);gl.uniform3fv(u.shipOffset,[x-currentCamera[0],y-currentCamera[1],z-currentCamera[2]]);gl.uniform1f(u.shipMode,1);draw(creatureMesh(kind,step));gl.uniform1f(u.shipMode,0);}
function wildlifeGroup(i,j,q,cell){let x=(i+.12+.76*hash(i+q*91,j+3))*cell,z=(j+.12+.76*hash(i+8,j+q*83))*cell,k=region(x,z),y=ground(x,z);if(y<2||waterAt(x,z)>.1||townClearing(x,z,18)||Math.abs(ground(x+5,z)-y)>3||Math.abs(ground(x,z+5)-y)>3)return null;let habitat=animalHabitat(k),list=habitatGroups[habitat],kind=list[Math.floor(hash(i+q*83+71,j-20)*list.length)];if((kind==='seal'||kind==='penguin')&&y>80)kind=habitat==='cold'?'yak':'deer';let n=kind==='elephant'||kind==='bear'||kind==='fox'||kind==='wolf'?2:3+Math.floor(hash(i+q,j)*5);return {id:i+','+j+','+q,x,z,kind,n,phase:hash(i+q,j+q)*6.28};}
function wildlifeAngle(a,b,f){return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*f;}
function wildlifeValid(x,z,y){return y>1&&waterAt(x,z)<.12&&!townClearing(x,z,3)&&!landmarkBlocked(x,z);}
function updateLandAnimal(g,q,t,dt,allowSample){let id=g.id+':'+q,a=wildlifePos.get(id),phase=g.phase+q*2.39996;
if(!a){if(!allowSample)return null;let x=g.x+Math.sin(phase)*9+Math.sin(q*2.7)*3,z=g.z+Math.cos(phase)*9+Math.cos(q*2.7)*3,y=walkGround(x,z);if(!wildlifeValid(x,z,y)){x=g.x;z=g.z;y=walkGround(x,z);}if(!wildlifeValid(x,z,y))return null;a={x,z,y,heading:phase,t:-Infinity,vx:0,vz:0,tx:x,tz:z,ty:y,step:phase,valid:true};wildlifePos.set(id,a);}
let dx=a.x-pos[0],dz=a.z-pos[2],d=Math.hypot(dx,dz),flee=mode==='walk'&&d<9,angle=flee?(d>.001?Math.atan2(dx,dz):a.heading+Math.PI):Math.atan2(g.x+Math.sin(phase+t*.00009)*9-a.x,g.z+Math.cos(phase+t*.00009)*9-a.z),v=flee?Math.min(6,1.5+(9-d)*.55):.9;
if(!flee&&Math.hypot(a.x-g.x,a.z-g.z)>30)angle=Math.atan2(g.x-a.x,g.z-a.z);
if(allowSample&&t-a.t>240){a.t=t;let accepted=false;for(let offset of [0,Math.PI/3,-Math.PI/3,Math.PI*.65,-Math.PI*.65]){let h=angle+offset,x=a.x+Math.sin(h)*v*.55,z=a.z+Math.cos(h)*v*.55,y=walkGround(x,z);if(Math.abs(y-a.y)<2.1&&wildlifeValid(x,z,y)){a.tx=x;a.tz=z;a.ty=y;accepted=true;break;}}if(!accepted){a.tx=a.x;a.tz=a.z;a.ty=a.y;}}
let ux=a.tx-a.x,uz=a.tz-a.z,len=Math.hypot(ux,uz),move=Math.min(len,v*dt);if(len>.001){a.x+=ux/len*move;a.z+=uz/len*move;a.y+=(a.ty-a.y)*Math.min(1,move/len);a.heading=wildlifeAngle(a.heading,Math.atan2(ux,uz),1-Math.exp(-dt*7));}a.step+=move*(flee?3.2:2.4);return a;}
function drawWildlife(t){audioAnimal=null;let dt=Math.min(.075,Math.max(0,(t-(wildlifeLast||t))/1000));wildlifeLast=t;if(cfg.density===0||(!active&&!photo))return;let cell=140,ix=Math.floor(pos[0]/cell),iz=Math.floor(pos[2]/cell),key=ix+','+iz;if(swim){if(cfg.groundPlants===0)return;let cell=25,i=Math.floor(pos[0]/cell),j=Math.floor(pos[2]/cell),school=[];for(let a=i-2;a<=i+2;a++)for(let b=j-2;b<=j+2;b++){let cx=(a+.5)*cell,cz=(b+.5)*cell,d=Math.hypot(cx-pos[0],cz-pos[2]);if(d<47&&hash(a+622,b-31)<.75)school.push({a,b,cx,cz,d});}school.sort((a,b)=>a.d-b.d);let cap=cfg.groundDetail===2?15:8,drawn=0,sampled=0;for(let g of school){for(let q=0;q<5&&drawn<cap;q++){let a=t*.00022+q*.73+hash(g.a,g.b)*6.28,x=g.cx+Math.cos(a)*7,z=g.cz+Math.sin(a)*7,id=g.a+','+g.b+':'+q,cache=fishGround.get(id);if((!cache||t-cache.t>650)&&sampled<4){sampled++;let dep=seaDepth(x,z);cache={t,dep};fishGround.set(id,cache);if(fishGround.size>160)fishGround.delete(fishGround.keys().next().value);}if(cache&&cache.dep>3&&cache.dep<50){drawCreature(q===0&&hash(g.a+90,g.b)<.15?'ray':'fish',Math.floor(t/170+q)%4,x,-Math.min(cache.dep-1,2+q*.35),z,-a);drawn++;}}if(drawn>=cap)break;}return;}

if(speed>230&&!onGround())return;if(t-wildlifeAltitude.t>500||Math.hypot(pos[0]-wildlifeAltitude.x,pos[2]-wildlifeAltitude.z)>35)wildlifeAltitude={x:pos[0],z:pos[2],t,y:ground(pos[0],pos[2])};let alt=pos[1]-wildlifeAltitude.y;if(alt>850)return;
if(onGround()||mode==='landing'){if(key!==wildlifeKey){wildlifeKey=key;wildlifeQueue=[];wildlifeGroups=wildlifeGroups.filter(g=>{let keep=Math.hypot(g.x-pos[0],g.z-pos[2])<cell*3.5;if(!keep)for(let q=0;q<g.n;q++){wildlifePos.delete(g.id+':'+q);wildlifeSeen.delete(g.id+':'+q);}return keep;});let existing=new Set(wildlifeGroups.map(g=>g.id));for(let j=iz-2;j<=iz+2;j++)for(let i=ix-2;i<=ix+2;i++)for(let q=0;q<2;q++)if(!existing.has(i+','+j+','+q))wildlifeQueue.push({i,j,q,d:Math.hypot((i+.5)*cell-pos[0],(j+.5)*cell-pos[2])});wildlifeQueue.sort((a,b)=>a.d-b.d);}if(wildlifeQueue.length&&t-wildlifeScan>100){wildlifeScan=t;let q=wildlifeQueue.shift(),g=wildlifeGroup(q.i,q.j,q.q,cell);if(g)wildlifeGroups.push(g);}
let cap=[6,13,25][cfg.groundDetail],candidates=[];for(let g of wildlifeGroups){let d=Math.hypot(g.x-pos[0],g.z-pos[2]);if(d>340)continue;for(let q=0;q<g.n;q++){let id=g.id+':'+q,a=wildlifePos.get(id),dist=a?Math.hypot(a.x-pos[0],a.z-pos[2]):d;candidates.push({g,q,id,dist,score:dist-(wildlifeSeen.has(id)?100:0)});}}candidates.sort((a,b)=>a.score-b.score);let next=new Set(),samples=0;for(let v of candidates){if(next.size>=cap)break;if(v.dist>(wildlifeSeen.has(v.id)?300:235))continue;let state=wildlifePos.get(v.id),allow=samples<3&&(!state||t-state.t>240);if(allow)samples++;let a=updateLandAnimal(v.g,v.q,t,dt,allow);if(!a)continue;next.add(v.id);drawCreature(v.g.kind,Math.floor(a.step)%4,a.x,a.y,a.z,a.heading);}wildlifeSeen=next;}
// Fixed world-space flock paths; keep visible flocks until they are well outside the view radius.
if(cfg.quality>0&&alt<550){let i=Math.floor(pos[0]/500),j=Math.floor(pos[2]/500),limit=cfg.quality===1?1:2;for(let [id,b] of birdFlocks)if(Math.hypot(b.cx-pos[0],b.cz-pos[2])>850)birdFlocks.delete(id);if(birdFlocks.size<limit){let candidates=[];for(let z=j-1;z<=j+1;z++)for(let x=i-1;x<=i+1;x++){let id=x+','+z,cx=(x+.5)*500,cz=(z+.5)*500;if(!birdFlocks.has(id))candidates.push({id,cx,cz,d:Math.hypot(cx-pos[0],cz-pos[2]),phase:hash(x+183,z-72)*Math.PI*2});}candidates.sort((a,b)=>a.d-b.d);for(let b of candidates){if(birdFlocks.size>=limit||b.d>680)break;let h=animalHabitat(region(b.cx,b.cz));b.kind=h==='coast'?'gull':h==='mountain'?'eagle':'bird';b.y=null;b.targetY=null;b.sample=-Infinity;birdFlocks.set(b.id,b);}}
for(let b of birdFlocks.values()){let a=t*.00012+b.phase,x=b.cx+Math.sin(a)*130,z=b.cz+Math.cos(a)*130,ang=Math.atan2(Math.cos(a),-Math.sin(a));if(t-b.sample>350){b.sample=t;let ahead=a+.12,gy=ground(x,z),future=ground(b.cx+Math.sin(ahead)*130,b.cz+Math.cos(ahead)*130);b.targetY=Math.max(gy,future)+(b.kind==='eagle'?62:35);if(b.y===null)b.y=b.targetY;}b.y+=(b.targetY-b.y)*(1-Math.exp(-dt*1.4));for(let q=0;q<(cfg.quality===1?4:7);q++){let side=(q%3-1)*4,back=Math.floor(q/3)*6;drawCreature(b.kind,Math.floor(t/180+q)%4,x+Math.cos(ang)*side-Math.sin(ang)*back,b.y+Math.sin(t*.001+q)*.8,z-Math.sin(ang)*side-Math.cos(ang)*back,ang);}}}}
// Shallow coastal swimming: separate true seabed mesh, collision and depth limits.
function seaDepth(x,z){return Math.max(0,-naturalHeight(x,z));}
function toggleSwim(){if(tumble)return;if(riding){msg('DISMOUNT THE BICYCLE FIRST');return;}if(mode!=='walk'){msg('EXIT THE SHIP BEFORE DIVING');return;}if(swim){expDistancePos=null;pos=[swim.shore[0],footGround(...swim.shore)+1.72,swim.shore[1]];swim=null;walkVX=walkVZ=jumpHeight=jumpVelocity=0;groundZoom=0;msg('BACK ON SHORE');return;}let chosen=null;for(let d of [3,6,10,15,20,28]){for(let j=0;j<12;j++){let a=j*Math.PI/6,x=pos[0]+Math.sin(a)*d,z=pos[2]+Math.cos(a)*d,depth=seaDepth(x,z);if(depth>=2.5&&depth<=45){chosen=[x,z];break;}}if(chosen)break;}if(!chosen){msg('APPROACH A SHALLOW OCEAN SHORE TO DIVE');return;}expDistancePos=null;swim={shore:[pos[0],pos[2]]};pos=[chosen[0],-1.15,chosen[1]];walkVX=walkVZ=jumpHeight=jumpVelocity=0;msg('SWIM IN THE DIRECTION YOU LOOK · '+keyLabel(bindings.dive.find(Boolean))+' RETURN TO SHORE');}
function swimStep(dt){
 const a=Number(!!held('forward'))-Number(!!held('back'));
 const b=Number(!!held('right'))-Number(!!held('left'));
 const n=Math.max(1,Math.hypot(a,b));
 yaw+=(Number(!!held('lookRight'))-Number(!!held('lookLeft')))*dt*1.5;
 pitch=clamp(pitch+(Number(!!held('lookUp'))-Number(!!held('lookDown')))*dt,-1.35,1.35);
 const drive=3.8*dt/n;
 const dx=(Math.sin(yaw)*a+Math.cos(yaw)*b)*drive;
 const dz=(Math.cos(yaw)*a-Math.sin(yaw)*b)*drive;
 const dy=(a*Math.sin(pitch)*2.6/n+(Number(!!held('jump'))-Number(!!held('sprint')))*2.5)*dt;
 // Slide along the sides of the hull. Check the roof independently so a
 // diver touching a beam can still back out or descend.
 function move(x,z){
  const depth=seaDepth(x,z);
  if(depth<=2||depth>=55||Math.hypot(x-swim.shore[0],z-swim.shore[1])>=450)return false;
  const y=Math.max(pos[1],.65-depth);
  if(wreckBlocked(x,y,z))return false;
  pos[0]=x;pos[1]=y;pos[2]=z;return true;
 }
 if((dx||dz)&&!move(pos[0]+dx,pos[2]+dz)&&dx&&dz){
  move(pos[0]+dx,pos[2]);move(pos[0],pos[2]+dz);
 }
 const y=clamp(pos[1]+dy,Math.max(-45,.65-seaDepth(pos[0],pos[2])),-.55);
 if(!wreckBlocked(pos[0],y,pos[2]))pos[1]=y;
 jumpQueued=false;walkBob=walkSway=0;
}
function drawSeaFloor(){if(!swim)return;let x0=Math.floor(pos[0]/64)*64,z0=Math.floor(pos[2]/64)*64,k=x0+','+z0;if(k!==swimMeshKey){swimMeshKey=k;if(swimMesh)gl.deleteBuffer(swimMesh.b);let a=[],S=36,step=8,xs=x0-112,zs=z0-112,pts=[];for(let j=0;j<=S;j++)for(let i=0;i<=S;i++){let x=xs+i*step,z=zs+j*step,y=naturalHeight(x,z);pts.push([x-x0,Math.min(.02,y),z-z0]);}for(let j=0;j<S;j++)for(let i=0;i<S;i++){let q=j*(S+1)+i,p=pts[q],r=pts[q+1],s=pts[q+S+1],v=pts[q+S+2];if(Math.min(p[1],r[1],s[1],v[1])>=0)continue;let f=.76+.24*hash(i+xs/step,j+zs/step),c=[.39*f,.47*f,.38*f];tri(a,p,r,s,c);tri(a,r,v,s,c);}swimMesh=mesh(a);swimMesh.local=true;swimMesh.x0=x0;swimMesh.z0=z0;}if(swimMesh){gl.uniform1f(u.groundMaterial,1);draw(swimMesh);gl.uniform1f(u.groundMaterial,0);}}
// Journal and chart share the same persisted discovery records.
function addWaypoint(){let id=Date.now().toString(36)+'-'+expedition.waypoints.length;let name=$('waypointName').value.trim().slice(0,42)||'Waypoint '+(expedition.waypoints.length+1);if(expedition.waypoints.length>=80){$('expStatus').textContent='Waypoint limit reached (80).';return;}expedition.waypoints.push({id,name,x:pos[0],z:pos[2]});waypointID=id;$('waypointName').value='';saveExp();renderExp();}
function openExp(page){if(photo)exitPhoto();if(crashed)return;expResume=active;expUI=true;expPage=page;active=false;syncSession();cgPlay(false);keys={};updateEnvAudio();if(document.pointerLockElement===c)document.exitPointerLock?.();menu.style.display='none';$('expPanel').style.display='grid';mapCenter=null;renderExp();}
function closeExp(){expUI=false;$('expPanel').style.display='none';keys={};active=expResume;syncSession();last=0;menu.style.display=active?'none':'grid';cgPlay(active);if(active){audio();if(mode==='walk'&&document.pointerLockElement!==c)tryPointerLock()}}
function renderExp(){if(!expUI)return;fieldJournal();$('expMapTab').classList.toggle('selected',expPage==='map');$('expJournalTab').classList.toggle('selected',expPage==='journal');$('mapPane').hidden=expPage!=='map';$('journalPane').hidden=expPage!=='journal';let list=$('waypointList');list.replaceChildren();for(let w of expedition.waypoints){let row=document.createElement('div');row.className='wayRow';let b=document.createElement('button');b.textContent=(waypointID===w.id?'TRACKING · ':'')+w.name;b.onclick=()=>{waypointID=waypointID===w.id?null:w.id;renderExp();};let del=document.createElement('button');del.textContent='Remove';del.onclick=()=>{expedition.waypoints=expedition.waypoints.filter(v=>v.id!==w.id);if(waypointID===w.id)waypointID=null;saveExp();renderExp();};row.append(b,del);list.append(row);}let s=expedition.stats,known=Object.keys(expedition.biomes);$('journalStats').textContent=`${known.length}/${names.length} biomes · ${(s.distance/1000).toLocaleString(undefined,{maximumFractionDigits:1})} km traveled · ${Math.round(s.altitude).toLocaleString()} m highest altitude · ${Math.round(s.speed).toLocaleString()} km/h top speed · ${Object.keys(expedition.sites).length} sites · ${Object.keys(progress.cosmetics).length}/5 relic airframes`;let b=$('journalBiomes');b.replaceChildren();for(let k of known.sort((a,b)=>a-b)){let p=document.createElement('span');p.textContent=names[k]||'Unknown';b.append(p);}$('journalShips').textContent=Object.keys(SKINS).filter(k=>k==='stock'||progress.cosmetics[k]).map(k=>SKINS[k].name).join(' · ');let d=$('journalSites');d.replaceChildren();for(let [id,v] of Object.entries(expedition.sites).slice(-300).reverse()){let row=document.createElement('button');row.textContent=v.name+' · '+(v.looted||id.startsWith('town:')&&progress.claimed[id.slice(5)]?'salvaged':'discovered');row.onclick=()=>{let w=expedition.waypoints.find(w=>Math.hypot(w.x-v.x,w.z-v.z)<2);if(!w&&expedition.waypoints.length<80){w={id:'site:'+id,name:v.name,x:v.x,z:v.z};expedition.waypoints.push(w);}if(w){waypointID=w.id;saveExp();expPage='map';mapCenter=[v.x,v.z];renderExp();}};d.append(row);}drawMap();}
function drawMap(){if(!expUI||expPage!=='map')return;let cv=$('chartMap'),g=cv.getContext('2d'),W=760,H=450,scale=mapScale*EXP_CELL/22,center=mapCenter||[pos[0],pos[2]],X=x=>W/2+(x-center[0])/scale,Y=z=>H/2-(z-center[1])/scale;g.fillStyle='#1c2022';g.fillRect(0,0,W,H);let x0=Math.floor((center[0]-W*.5*scale)/EXP_CELL),x1=Math.ceil((center[0]+W*.5*scale)/EXP_CELL),z0=Math.floor((center[1]-H*.5*scale)/EXP_CELL),z1=Math.ceil((center[1]+H*.5*scale)/EXP_CELL);for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){let k=expedition.cells[i+','+j];if(k===undefined)continue;let p=palettes[k]||[.3,.3,.3];g.fillStyle=`rgb(${p.map(v=>Math.round(v*210)).join(',')})`;g.fillRect(X(i*EXP_CELL),Y((j+1)*EXP_CELL),EXP_CELL/scale+.3,EXP_CELL/scale+.3);}g.strokeStyle='#ffffff12';for(let i=x0;i<=x1;i++){g.beginPath();g.moveTo(X(i*EXP_CELL),0);g.lineTo(X(i*EXP_CELL),H);g.stroke();}for(let j=z0;j<=z1;j++){g.beginPath();g.moveTo(0,Y(j*EXP_CELL));g.lineTo(W,Y(j*EXP_CELL));g.stroke();}function dot(x,z,label,color,r=3){let xx=X(x),yy=Y(z);if(xx<0||yy<0||xx>W||yy>H)return;g.fillStyle=color;g.beginPath();g.arc(xx,yy,r,0,Math.PI*2);g.fill();if(label){g.font='12px system-ui';
 const width=g.measureText(label).width||60;
 const tx=Math.max(4,xx+width+10>W?xx-8-width:xx+8),ty=yy<19?yy+16:yy-6;
 g.lineWidth=3;g.strokeStyle='#14181ce6';g.strokeText(label,tx,ty);g.lineWidth=1;g.fillText(label,tx,ty);}}
for(const site of chartedStations()){
 if(campaignOn()&&stations[operation().site]===site&&operation().type!=='race')continue;
 dot(site.x,site.z,mapScale<.3?site.name:'','#9adbcf',4);
}
if(campaignOn()){
 const p=campaignTarget(),s=stations[operation().site];
 if(operation().type==='race'){
  g.beginPath();
  gorgeLine.forEach(([x,z],i)=>i?g.lineTo(X(x),Y(z)):g.moveTo(X(x),Y(z)));
  g.strokeStyle='#ecc88d';g.lineWidth=2;g.stroke();
 }
 if(s?.trail&&operation().type==='ride'){
  g.beginPath();s.trail.forEach(([x,,z],i)=>i?g.lineTo(X(s.x+x),Y(s.z+z)):g.moveTo(X(s.x+x),Y(s.z+z)));
  g.strokeStyle='#ecc88d';g.lineWidth=2;g.stroke();
  if(mapScale<.01){
   const end=s.trail.at(-1);
   dot(s.x,s.z,'POST','#d4e7e6',4);
   dot(s.x+end[0],s.z+end[2],'CABIN','#d4e7e6',4);
   for(const [x,,z] of s.trail)dot(s.x+x,s.z+z,'','#f3eece',2);
  }
 }
 dot(p[0],p[2],mission().name,'#ffe5a5',6);
}if(settlementTracking)for(let v of townList)if(!expedition.sites['town:'+v.id])dot(v.x,v.z,v===nearTown?'SETTLEMENT':'','#91d9bc',v===nearTown?5:3);for(let v of Object.values(expedition.sites))dot(v.x,v.z,'','#c9af76');for(let w of expedition.waypoints)dot(w.x,w.z,w.name,w.id===waypointID?'#ffde87':'#bde4f3');dot(pos[0],pos[2],'YOU','#fff',5);g.fillStyle='#a8beca';g.font='12px system-ui';g.fillText('N ↑  ·  '+(scale<10?Math.round(scale*100)+' m':(scale*.1).toFixed(scale<100?1:0)+' km')+' / 100 px',12,20);}
$('expMapTab').onclick=()=>{expPage='map';renderExp();};$('expJournalTab').onclick=()=>{expPage='journal';renderExp();};$('expClose').onclick=closeExp;$('addWaypoint').onclick=addWaypoint;$('mapIn').onclick=()=>{mapScale=Math.max(.001,mapScale/1.5);drawMap();};$('mapOut').onclick=()=>{mapScale=Math.min(8,mapScale*1.5);drawMap();};$('mapRecenter').onclick=()=>{mapCenter=null;drawMap();};$('chartMap').onclick=e=>{let cv=$('chartMap'),r=cv.getBoundingClientRect(),s=mapScale*EXP_CELL/22,ctr=mapCenter||[pos[0],pos[2]];mapCenter=[ctr[0]+((e.clientX-r.left)/r.width*760-380)*s,ctr[1]-((e.clientY-r.top)/r.height*450-225)*s];drawMap();};$('menuJournal').onclick=()=>openExp('journal');
function expHUD(){let a=[];let time=expDay?expedition.clock:.5,h=Math.floor(time*24),m=Math.floor((time*24-h)*60);if(worldWeather.kind!=='Clear')a.push(worldWeather.kind.toUpperCase());let closestRelic=progress.unlimited?nearestRelic():null;if(nearLM&&(!closestRelic||closestRelic.d>lmDist(nearLM))){let d=lmDist(nearLM);a.push('LANDMARK · '+nearLM.name.toUpperCase(),' '+headingText(nearLM)+' · '+(d>=1000?(d/1000).toFixed(1)+' KM':Math.round(d)+' M'));if(d<4&&mode==='walk'&&!swim)a.push(keyLabel(bindings.loot.find(Boolean))+(nearLM.kind==='wreck'&&!progress.floodlights?' · SALVAGE FLOODLIGHTS':' · RECOVER SALVAGE'));}let w=expedition.waypoints.find(w=>w.id===waypointID);if(w)a.push('WAYPOINT · '+w.name.toUpperCase(),headingText(w)+' · '+(Math.hypot(pos[0]-w.x,pos[2]-w.z)/1000).toFixed(2)+' KM');if(swim)a.push('DEPTH '+(-pos[1]).toFixed(1)+' M · SHORE '+Math.round(Math.hypot(pos[0]-swim.shore[0],pos[2]-swim.shore[1]))+' M');setReadout('expReadout',a.join('\n'));}
function enterPhoto(){if(photo){exitPhoto();return;}if(!active||swim||tumble||mode==='landing'||mode==='takeoff')return;photo={p:riding?bikeViewOrigin():mode==='walk'?pos.slice():[pos[0]-Math.sin(yaw)*35,pos[1]+14,pos[2]-Math.cos(yaw)*35],yaw,pitch:tumble?riderPitch():riding?bikeViewPitch():pitch,view:mode==='walk'?0.9:1.25};photo.p[1]=Math.max(photo.p[1],ground(photo.p[0],photo.p[2])+2);keys={};document.body.classList.add('photoMode');if(document.pointerLockElement===c)document.exitPointerLock?.();$('photoHelp').textContent='PHOTO MODE · movement / look keys · '+keyLabel(bindings.jump.find(Boolean))+' rise · '+keyLabel(bindings.capture.find(Boolean))+' capture · '+keyLabel(bindings.photo.find(Boolean))+' exit';$('photoHelp').style.display='block';}
function exitPhoto(){photo=null;keys={};document.body.classList.remove('photoMode');$('photoHelp').style.display='none';}
function photoStep(dt){let p=photo;if(!p)return;let f=[Math.sin(p.yaw)*Math.cos(p.pitch),Math.sin(p.pitch),Math.cos(p.yaw)*Math.cos(p.pitch)],r=[Math.cos(p.yaw),0,-Math.sin(p.yaw)],a=(held('forward')?1:0)-(held('back')?1:0),b=(held('right')?1:0)-(held('left')?1:0),v=held('sprint')?95:22;p.yaw+=((held('lookRight')?1:0)-(held('lookLeft')?1:0))*dt*1.4;p.pitch=clamp(p.pitch+((held('lookUp')?1:0)-(held('lookDown')?1:0))*dt*1.2,-1.4,1.4);let q=p.p.map((x,i)=>x+(f[i]*a+r[i]*b)*v*dt);if(held('jump'))q[1]+=v*dt;if(Math.hypot(q[0]-pos[0],q[1]-pos[1],q[2]-pos[2])<700){q[1]=Math.max(swim?-40:ground(q[0],q[2])+1.2,q[1]);p.p=q;}}
function saveScreenshot(){recordSpecimen();try{let out=document.createElement('canvas');out.width=c.width;out.height=c.height;let ctx=out.getContext('2d');ctx.drawImage(c,0,0);ctx.drawImage($('worldFX'),0,0,out.width,out.height);out.toBlob(blob=>{if(!blob)return;let a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download='flight-'+Date.now()+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);},'image/png');}catch(e){msg('SCREENSHOT UNAVAILABLE');}}
const fxCanvas=$('worldFX'),fx=fxCanvas.getContext('2d');let fxW=0,fxH=0,fxWasDrawn=false;
// A bounded world-space weather volume, independent of the camera heading.
// Positions stay in double precision; only the GPU upload is camera-relative.
const weatherParticleLimit=512,weatherParticleStride=8;
const weatherParticles=new Float64Array(weatherParticleLimit*weatherParticleStride);
const weatherVertices=new Float32Array((weatherParticleLimit*2+32)*8);
let weatherParticleKind='',weatherParticleSeed=28719,weatherBolt=null,weatherBoltKey=-1;
function weatherParticleBudget(quality,strength,scale){
 const base=[144,304,512][Math.max(0,Math.min(2,quality|0))];
 return Math.round(base*Math.pow(Math.max(0,Math.min(1,strength)),.72)*(.6+.4*Math.max(0,Math.min(1,scale))));
}
function weatherRandom(){
 weatherParticleSeed=(Math.imul(weatherParticleSeed,1664525)+1013904223)>>>0;
 return weatherParticleSeed/4294967296;
}
function clearWeatherParticles(){
 weatherParticles.fill(0);weatherParticleKind='';weatherBolt=null;weatherBoltKey=-1;
}
// Roof footprints come from the same lots, station houses and feature
// volumes as the rendered structures. A roof removes precipitation below it,
// not the weather outside the room, so open doors retain their exterior view.
function weatherShelters(camera,radius){
 const roofs=[],add=(x,z,w,d,top,bottom=-Infinity)=>{
  if(Math.abs(x-camera[0])<=w+radius&&Math.abs(z-camera[2])<=d+radius&&camera[1]-radius<=top)
   roofs.push({x,z,w,d,top,bottom});
 };
 const t=townAt(camera[0],camera[2],radius+20);
 if(t)for(const p of t.buildings){
  const rise=townArchitecture(t,p).rise,roof=p.floor+p.h+(p.roofKind===2?2.1:rise);
  add(t.x+p.x,t.z+p.z,p.sx+.6,p.sz+.6,roof,p.floor-1);
  // Doorway awning, clear of the walk-in opening itself.
  add(t.x+p.x,t.z+p.z-p.side*(p.sz+.85),3.31,1.02,p.floor+4.78,p.floor-1);
 }
 const s=outpostAt(camera[0],camera[2]);
 if(s){
  const rise=stationArtStyle(s).rise;
  if(s.rescue)add(s.x+41,s.z+40,3,3,s.y+3,s.y-1);
  else{
   add(s.x-12,s.z+44,7.6,5.6,s.y+4+rise,s.y-1);
   add(s.x+28,s.z+41,7.6,4.6,s.y+5.28,s.y-1);
   if(s.trail){const [x,y,z]=s.trail.at(-1);add(s.x+x,s.z+z+10,5.6,4.6,s.y+y+4+rise,s.y+y-1);}
  }
  if(s.features)for(const b of s.features)
   if(b.overhead&&!b.wet&&!b.trim)add(s.x+b.x,s.z+b.z,b.w,b.d,s.y+b.y+b.h,s.y+b.y-15);
 }
 return roofs;
}
function weatherSheltered(roofs,x,y,z){
 for(const r of roofs)if(Math.abs(x-r.x)<=r.w&&Math.abs(z-r.z)<=r.d&&y<=r.top&&y>=r.bottom)return true;
 return false;
}
function spawnWeatherParticle(i,camera,radius,kind,wind,roofs){
 const p=weatherParticles,R=weatherRandom,snow=kind==='Snow',sand=kind==='Sandstorm';
 for(let attempt=0;attempt<4;attempt++){
  const x=camera[0]+(R()*2-1)*radius,z=camera[2]+(R()*2-1)*radius;
  const y=camera[1]+(R()*1.35-.5)*radius;
  if(weatherSheltered(roofs,x,y,z))continue;
  p[i]=x;p[i+1]=y;p[i+2]=z;
  p[i+3]=wind[0]*.25+(R()-.5)*(snow?1.6:.65)+(sand?3:0);
  p[i+4]=sand?.15+(R()-.5)*.7:snow?-1.1-R()*.8:-11-R()*4;
  p[i+5]=wind[1]*.25+(R()-.5)*(snow?1.6:.65);
  p[i+6]=sand?.14+R()*.16:snow?.12+R()*.16:.07;
  p[i+7]=4+R()*7;return true;
 }
 p[i+7]=0;return false;
}
function packWeatherVertex(index,camera,x,y,z,size,r,g,b,alpha){
 const a=index*8,v=weatherVertices;
 v[a]=x-camera[0];v[a+1]=y-camera[1];v[a+2]=z-camera[2];v[a+3]=size;
 v[a+4]=r;v[a+5]=g;v[a+6]=b;v[a+7]=alpha;
}
// For rain, a line in the true velocity direction creates a projected streak.
// Snow and sand are depth-tested particles whose size changes with distance.
function advanceWeatherParticles(camera,forward,dt,budget,radius,kind,wind,roofs,light){
 if(kind!==weatherParticleKind){clearWeatherParticles();weatherParticleKind=kind;}
 const rain=kind==='Rain'||kind==='Thunderstorm',sand=kind==='Sandstorm',p=weatherParticles;
 const r=(sand?.78:.86)*light,g=(sand?.61:.92)*light,b=(sand?.39:1)*light,alpha=sand?.28:rain?.68:.78;
 let n=0;
 for(let i=0;i<weatherParticleLimit*weatherParticleStride;i+=weatherParticleStride){
  if(i/weatherParticleStride>=budget){p[i+7]=0;continue;}
  if(p[i+7]>0&&dt>0){
   p[i]+=p[i+3]*dt;p[i+1]+=p[i+4]*dt;p[i+2]+=p[i+5]*dt;p[i+7]-=dt;
  }
  if(p[i+7]<=0||Math.abs(p[i]-camera[0])>radius||Math.abs(p[i+2]-camera[2])>radius||
    Math.abs(p[i+1]-camera[1])>radius||weatherSheltered(roofs,p[i],p[i+1],p[i+2])){
   if(!spawnWeatherParticle(i,camera,radius,kind,wind,roofs))continue;
  }
  const x=p[i],y=p[i+1],z=p[i+2],dx=x-camera[0],dy=y-camera[1],dz=z-camera[2];
  const depth=dx*forward[0]+dy*forward[1]+dz*forward[2];
  if(depth<1.1)continue;
  const d=Math.hypot(dx,dy,dz),fade=Math.min(1,(depth-1.1)/2,Math.max(0,(radius*1.35-d)/Math.max(1,radius*.25)));
  if(fade<=0)continue;
  if(rain){
   const trail=radius>40?.13:.095,tx=x-p[i+3]*trail,ty=y-p[i+4]*trail,tz=z-p[i+5]*trail;
   if(weatherSheltered(roofs,tx,ty,tz)||weatherSheltered(roofs,(x+tx)*.5,(y+ty)*.5,(z+tz)*.5))continue;
   packWeatherVertex(n++,camera,tx,ty,tz,1,r,g,b,alpha*fade*.26);
   packWeatherVertex(n++,camera,x,y,z,1,r,g,b,alpha*fade);
  }else packWeatherVertex(n++,camera,x,y,z,p[i+6],r,g,b,alpha*fade);
 }
 return n;
}
// One brief, world-anchored bolt rather than a screen flash or painted line.
function drawWeatherBolt(camera,forward,right,up){
 if(worldWeather.storm<=.5||!expWeather||swim)return;
 const phase=weatherClock%19;if(phase<18.80)return;
 const key=Math.floor(weatherClock/19);
 if(key!==weatherBoltKey||!weatherBolt){
  const angle=hash(key,737)*Math.PI*2,range=260+hash(key,818)*420;
  const x=camera[0]+Math.sin(angle)*range,z=camera[2]+Math.cos(angle)*range,h=ground(x,z);
  weatherBolt=Array.from({length:9},(_,j)=>[x+(j===8?0:(hash(j,key)-.5)*85),h+(8-j)*48,z+(j===8?0:(hash(key,j)-.5)*63)]);
  weatherBoltKey=key;
 }
 const fade=1-(phase-18.8)/.2;let n=0;
 for(let j=1;j<weatherBolt.length;j++)for(const p of [weatherBolt[j-1],weatherBolt[j]])
  packWeatherVertex(n++,camera,...p,1,.82,.91,1,fade*.9);
 drawParticleBatch(weatherVertices,n,forward,right,up,gl.LINES,true);
}
function drawWorldWeather(dt,forward,right,up){
 const kind=worldWeather.kind,strength=worldWeather.strength;
 if(!expWeather||swim||particleFailed||strength<=.03||!['Rain','Thunderstorm','Snow','Sandstorm'].includes(kind)){
  if(weatherParticleKind)clearWeatherParticles();return;
 }
 const camera=currentCamera,range=onGround()?24:Math.min(90,38+Math.max(0,speed)*.045);
 const scale=cfg.adaptive?currentLodScale():1,budget=weatherParticleBudget(cfg.quality,strength,scale);
 const roofs=weatherShelters(camera,range+6),step=active?Math.max(0,Math.min(.075,dt)):0;
 const count=advanceWeatherParticles(camera,forward,step,budget,range,kind,[windX,windZ],roofs,.45+.55*worldLight);
 const rain=kind==='Rain'||kind==='Thunderstorm';
 drawParticleBatch(weatherVertices,count,forward,right,up,rain?gl.LINES:gl.POINTS,rain);
 drawWeatherBolt(camera,forward,right,up);
}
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
 varying vec4 tint;varying float depth;uniform float streaks;
 void main(){if(depth<.4)discard;if(streaks>.5){${depthWrite}gl_FragColor=vec4(tint.rgb,abs(tint.a));return;}vec2 q=gl_PointCoord*2.-1.;
 float rain=step(0.,-tint.a);q.x*=mix(1.,4.2,rain);
 float edge=max(0.,1.-dot(q,q));float a=abs(tint.a)*edge*edge;
 if(a<.006)discard;${depthWrite}gl_FragColor=vec4(tint.rgb,a);}`));
 gl.bindAttribLocation(p,pa,'source');gl.bindAttribLocation(p,ca,'particleTint');
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 const uniforms={};for(const n of ['right','up','forward','lens','viewportHeight','pointLimit','streaks'])uniforms[n]=gl.getUniformLocation(p,n);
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
  const weather=worldWeather;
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

 }
 const count=advanceLocalParticles(camera,forward,dt,budget,.45+.55*worldLight);
 drawParticleBatch(particleVertices,count,forward,right,up,gl.POINTS,false);
}
function drawParticleBatch(vertices,count,forward,right,up,primitive,streaks){
 if(!count||particleFailed)return;
 try{
  const {p,uniforms:u,buffer,pointLimit}=particlePass??=makeLocalParticlePass();
  gl.useProgram(p);gl.uniform3fv(u.right,right);gl.uniform3fv(u.up,up);gl.uniform3fv(u.forward,forward);
  gl.uniform2f(u.lens,viewFocal*c.height/c.width,viewFocal);gl.uniform1f(u.viewportHeight,c.height);gl.uniform1f(u.pointLimit,pointLimit);
  gl.uniform1f(u.streaks,streaks?1:0);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices.subarray(0,count*8),gl.STREAM_DRAW);
  gl.vertexAttribPointer(pa,4,gl.FLOAT,false,32,0);gl.vertexAttribPointer(ca,4,gl.FLOAT,false,32,16);
  gl.enable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  gl.drawArrays(primitive,0,count);
 }catch(e){particleFailed=true;clearLocalParticles();clearWeatherParticles();}
 finally{gl.disable(gl.BLEND);gl.depthMask(true);gl.useProgram(program);}
}
function drawExpFX(t,dt,cf,cr,cu){drawLocalParticles(dt,cf,cr,cu);drawWorldWeather(dt,cf,cr,cu);ride.impact=Math.max(0,ride.impact-dt);const fxScale=cockpit&&mode==="flight"&&!photo?1:.65;let w=Math.round(innerWidth*fxScale),h=Math.round(innerHeight*fxScale);if(w!==fxW||h!==fxH){fxW=fxCanvas.width=w;fxH=fxCanvas.height=h;fxW=w;fxH=h;}let cloud=mode==='flight'&&!photo?cloudEntry:0,need=(ride.impact>0&&!photo&&mode==="walk")||!!swim||cloud>.005||(cockpit&&mode==='flight'&&!photo);if(!need&&!fxWasDrawn)return;fx.clearRect(0,0,w,h);fxWasDrawn=need;if(ride.impact>0&&!photo&&mode==="walk"){
 let edge=fx.createRadialGradient(w*.5,h*.5,h*.14,w*.5,h*.5,w*.58);
 edge.addColorStop(0,"transparent");edge.addColorStop(1,"rgba(98,30,20,"+ride.impact+")");
 fx.fillStyle=edge;fx.fillRect(0,0,w,h);
}if(swim){fx.fillStyle='rgba(13,92,111,.15)';fx.fillRect(0,0,w,h);for(let i=0;i<22;i++){let x=hash(i,18)*w,y=((hash(i,26)+t*.00006)%1)*h;fx.strokeStyle='#b6dce329';fx.beginPath();fx.arc(x,h-y,1+hash(i,3)*3,0,Math.PI*2);fx.stroke();}}if(cloud>.005){fx.fillStyle='rgba(220,230,237,'+Math.min(.17,cloud*.19)+')';fx.fillRect(0,0,w,h);}if(cockpit&&mode==='flight'&&!photo){let gradient=fx.createLinearGradient(0,h*.72,0,h);gradient.addColorStop(0,'#26343de8');gradient.addColorStop(1,'#090f16');fx.fillStyle=gradient;fx.beginPath();fx.moveTo(0,h);fx.lineTo(0,h*.88);fx.lineTo(w*.24,h*.78);fx.lineTo(w*.40,h*.73);fx.lineTo(w*.60,h*.73);fx.lineTo(w*.76,h*.78);fx.lineTo(w,h*.88);fx.lineTo(w,h);fx.fill();fx.strokeStyle='#1b2834';fx.lineWidth=9;fx.beginPath();fx.moveTo(0,h*.1);fx.lineTo(w*.18,h*.74);fx.moveTo(w,h*.1);fx.lineTo(w*.82,h*.74);fx.stroke();if(recordingMode)return;fx.fillStyle='#e0e3e4';fx.font=Math.max(11,w*.019)+'px monospace';fx.textAlign='center';fx.fillText(Math.round(speed*3.6)+' KM/H',w*.39,h*.88);fx.fillText(Math.round(pos[1])+' M',w*.61,h*.88);fx.font=Math.max(10,w*.012)+'px monospace';fx.fillText('HDG '+(Math.round(((yaw*180/Math.PI)%360+360)%360)%360).toString().padStart(3,'0')+'   |   MACH '+(speed/soundSpeed()).toFixed(2),w*.5,h*.94);const vel=airVelocity(),vs=Math.round(vel[1]);
fx.fillStyle='#d7dddb';fx.fillText(air.load.toFixed(1)+' G     '+(vs>0?'+':'')+vs+' M/S',w*.5,h*.805);
fx.strokeStyle='#d4d7d8';fx.lineWidth=1;
fx.beginPath();fx.moveTo(w*.47,h*.48);fx.lineTo(w*.49,h*.48);fx.lineTo(w*.5,h*.49);fx.lineTo(w*.51,h*.48);fx.lineTo(w*.53,h*.48);fx.stroke();fx.textAlign='left';}}
const fieldBank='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VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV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LeXLDj0vY5T+zWeNLSxVAK+tqUb/84TEHSsL8iBS0kycOERL8lKW4iz1ZLn6yscIiZNlbVRSzZCwiVFLxCZWFQcA4CpGgEJFHhJQUclv+V+1U6JQUaE15nHImEm01Gvnc1HeWj/LwSOSlqpqp82cc5I0jn/x800wBJGz5zf+1f9qdHu+HU/qjsqZxiVOcDLVT4aRsFVXOWbBs/mwSJb62e/8+q7V/LzMzMmo1nZ6JREqIBByvsavFhpAayOGMB6pmop9Ltj75QM7rpQ3Ia1NEpXRUzz/84TEIy1L4axI2ZLdwka8bJVqo0uNmnjZNa83NmirUSNa1JHWiSLyppi4WROPUSK2e1okhJ6knjclc41sa2NY0qlsYIiEqgbyV4iITrDUfX9+Mp5sZKpwajU8lG4yvJfK/q8krDa1lEnCdXdX/9jJYqUNmUSqypUojc0rAmCoygPsy8rrPsa3/5V5uSVWSnC6urSWTg9mUlvRWmhYJp7VTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TEIAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf+Dn/MgcBODE3waX/ypDEsA4w0kwi6/7s+Yp2L5mBrBLXLpWIIBsWHqBq7BgBtER95cMSfNwOQDMgMWCBwNQZTwNnKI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qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqgwgwCBAGBAIBAgwMghZA5gFwA1MqnyfJMDEWEgDM+LXNEwMSxCgMaATO6CABynAxMGgHgHzR2YDYDaA2YRgMqkUDgRy+/gYhKIGOwT/84TETAAAA0gBQAAAgZcOQBy1AyuMf/UwGFBiBpllgavIoHVWGBihhAbEKX9vwNdIQDLhgAy0IAM1GwDPB+AzQJAMzFb/2bfgYgDYGURWBko9AZsCoGhyaBzNGgYmIAN0QMzhP///8LYgYZBIGDAIFih0DFoNAwEKAMVAgDKgeDcAYWAgGSAx/////gYPHYGMwSASVwNDmkHDIDJINAxUWgMpBoDGQSETFvAx+MwMGggDEwKAwgGAMRCj////////84TE/0rEOjG9lqgAwscAYAhQE6BngDAMD5wLBgUYG8ADA8AwKAxzgxqFmgBggCgIC4MhgavG0N7ocjg9Lo8rlcjgcDgcA0aAQDE6FwYfLtxIwOgPDBOD+nIvlGzCICQMFgBan+xwDjzdw0A8UllaW3bJlFCgh9IQUZyuv3HLLvgwsZgMaxYZRGY49ruv/P+5ZEx44jAcSDLYqJjOF8P3znNc3csezAyBwCBzHEAEIAgMyxrP/3+sf///XmwNGwL/84TEh0gjjuZfntECB+TIVRhZoe1EDmIkXASL//v/r//9fr+d8GqSYma4QpUZocSjjCHAEZMK1DDZjzZgUf/v+f/////f//////FQBliRqA5UIBycxgos0EISUKY0aJG0VzAkh4SCmCDWuf//////////r////////wxgGHE6EFzKhDRDjVBhCXSbMeTNgBEYE1I9EEGEDHnQ4q9JlwYYPWAXP//+mhCGMiEoxBWk40dg29jBEXl9NXmZ3O/dryD/84TEGShsBrjB2DAAjLrUl//BQ6jhJkMuNWRIEjksjS7aajIJQsvlYdJZdIJO7bFWf4ve+8vt2ov2Y+M55VqtGYsKvEpplmqt6w9uhF9NnVvb7fWkVX5cYWlhaJf/by6DJ0XSLZhSt/eG28q/3M9ei5a1aVqHXj08ydZH9Xz+n/eZlcYzkoXKq1Eq7uXpv/Wd0osAcK0hkyOmAgUAQEnugrE1ix2ndqVQh6o5H0KINIhSMmiHDaO5tTLSoY0nRPL/84TEKi4kMqAg4kyRsSs5LdUaGyrQidY46MU1LWNPLVoY0jjIkVCqaQWSoaO/dyK2MIlFviNWRWPKxQGpHa5jSkwmAZApwUFN+84kudbIjfeQibidV37GEEjgoktAaxOsgUvT1Qemi2eUDzgmUJ6nMI/1RJVvO8pLNbkfbHpFJZK95r5yqcuXLLtWJUkaAVSzPn1zz55E7bY5ILWZ69EZuFA4Jb1IR7glHCF4+WLy0VGQ5OHW4nzmqyyirw/bAuL/84TEJCt8Npgg2ww4BKgJsSxEvGNIEh8QfqsMchuI6nK27EWtBMsbiRImqiN92lH7zQWey2kl6+uw8JJAI/xTSjKSVa85s8wltbmsdRVu1Eoks6gocy+XaUoYxUpCnNsurtDJU0WhgSRxqWyaFxlRRbosbMYxePpH8q/zubiH/5i3jfspRcmJs9l9nz/v/zXmJbw8a1l4ocwXZhgPqCvCluzQlh8Gp2Eyg3MiuuUgbEM8BoXkND4dLnibbg2iaYb/84TEKS58Oowg4ww8OqvLyGApD6CpEjtg7YTFjcYeBkaK9H0jgDb0JWclUnx4HHEpSX0EviibIoi+PBUYCEOFr3kUFF254IJz8o4nS+5ulEzT4Hd/Wh1Jo63boTiylnHjg/UMJZppLLGdyKDqK3+Nki4b0hEIvBX2KiOtO6he8uDux++k2QQZy2rlLZumtAxCZ77/03ylxrsxq+PhVSQscEcifEyIJL4lFpySLsaC3Va8XRnxjAYCYapVLJxl20j/84TEIi0UDogA0wydWT1czakSJut4FK20w648Vcy3a4tnFxZL13YEOxFOwzErMgU0oa+paeiHecSs7NOA0reGP0iRnLVBRJrtF4WYeYv7RSOxBhqLJffOlLOXn+4laKK7q6o/kktI6aFhKnQKTmNn57SDw+2ZJTupii0N7HZzScF+F+nORc450GbaZl4rVWVaFfNa9sqabXeUV1ibZNFVIwevMgskMyp9LE1GHyd9BljaHXOMhiYmqIUHZ4XXh/P/84TEICoryojA0wyJHpJjEqNDJDD4JNCCUCR4EkWI34w6YaTiZSOsHep4t16zWaTLAiEsHwSX/5pOLGnf6XCXpEptCIn9Xrt+RIE1EW0osz4de55KxiUa2lsf3ImnopxSVmE43qvE+/9V3xBPf0pQLqt2Lz5zseOzXu73LjtE3DY8GWXHb85p8Fb9LQdEPI35sbzXPJIQZ3Yv7WdhQWlD9AFZwdIhSRCzQvEcmR0JPQlSwnZ86MSRJkSKJYs5OuX/84TEKicLoojAywwtpLt4C9YoklvLofsQVyrl2JGtlXOQ2XPr/8zYw2FfEFzpKsKulQtpXvqfeXtXdxy5Qmc+zSVK9Ik4e4yNdAC/WWj/rTrUdPflHdt1o6XuNl9afes792zx4X2+3Ptjydvj79hjzldB7aY6HX5rRVsCgIt01TDImpL1jVDSxl2ZrshjK4EhkyNGw0CR0Mui8UmU4N6mZuU08cnjSJquw3mkLrgzLKutWhSpaampNFpB2h9izTD/84TEQCPcJoAgwkZ8oDQoXQB4KYCNydiCp68yKPAxuTZCtYVKidmY+odUjXPImAjbLaOUI/qpTYLqZMf/SVtT9vrZbM/8JBWwpvpGWRrw1PZlLUb1qyH6csI8VcoRLYAQpUm8JscWYENQysu1K6ujJtomkZkiRInEjiyMBRaGGwSqnY7Ko3COVZK8/Y/Ciav0gomhSDMGbbOqW2fDhlFVdSagIMBI6vQrMxw1Kn/0sqqlD+1V+qqsBN7cb42zGyr/84TEYyGqumDweYaZicgro018t/xFedj+oP8+aK7/CQU3/hFXW83/BWwWEUTBTxUtAkRprjObPAGNaAw8QkqS5kLLpnG2eLNBUJBOOtSrVovhprZpi1aa/5hv2JS1i1Kq5hzSrWVYab7eqHSq00Nas6wLDDu1i1rJpuPJmm2mv5X/aeLWHNaZplg61VnFUOWHFXFSDqaa/VVi6KRpNKHrsvlHOsTa0U3KxEoyodKtMTX8/Iql0wcuKrDNDTa037H/84TEjyUMMggAwlAVL10U5oWqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqi2y22yP9+4geYlBnAOf7qQ4PBwyUMv+9bBwdRr8zTC9oAIQ7fn2TNwWMAAwDsQBq/1MgtybEFwMJwM4xM/3+BvODYsrAb0hpYfJ/TX/84TETAAAA0gBQAAAM2wCABewUGFnwBQgMHD1/+6CHu4CBBsAG/IHlobGQAghBBHn/9+6maggGEw482HIE6Bc2ILiCYDAByQubDgf////8G5YYLHaGXxplgkBzxDBZZPgBDBvGLGILhkf///////GTEoEVGbEoCgBcA40iCDJjlidxHhBCcEA0JmT6FUDhoh5dX11u2vQlrVZQWkAoIceNoHSmc3A8MarI4QfDZtqMtVMbhAJPVXkRCiPJOOYZa3/84TE/zLMOmzLnJgAwumBGhgB/h/D0nmOFvTMjx+S83SdF/aU2iD+LeeRpnokxuRB8FvSCKO1tVRsq8/H8CFBwjXJoQxe3K7RsFTRWmyypzqhppkbTqWFWiF0yIlDkPfH4Xk2V6KfhB3aXMuIWw6bZzAMlcqk4XxYzUsSwv2ZV2JIYKkMd8TNOnQkbJ85y5yn5IfBush6JMmhL5jcbTnKZDz/Vk8JcFvYo/XL5gq8bDpdxGpJwIJ0JxwHw0OSLR7/84TE5k5kNr8f2XgAa79cK9lV57GSnoS4doZSAhjVVkq831FFeLtHr6snfQXrKvofFRbO2Wb1GaaKeF/gvSpV0RYIIoE2ql47EBhdLCElOXRofxicH0nz1V79tSCvJ4lVBAsALNjGoSZYrZAohhPRwiWRpNT2TxxKAyEEUaMEJFKBk1qoQHTRGLCMZcYeKXAkLjQigiZFZoycYLkRsQIThAK1jYrLliIBSFMswjewGkBU/lBtOIpTWKniZxAXyzz/84TEXzlMMqSg09IzcQkQSYJlKBYNEYpFUWVChKTJsQLEMBSadYrbEyH+BsqhNFlSu8gRvJDaQaLN5ItAyNuIx46kGZ9E2Pi27EmpleUh53OJqmCx+xKQCqTCpxAftdmKYWIRS6lWP8TydoZWRIs+Bo2QoUnGBo05M4jIl99MftM1ayrzPwatpZCZLSFOUq/841WqMtU8w8CASAlL06Y2BEnnyIkFUYD48Ri2aGI+nzKgejbRZukQjmgRUWpDjCH/84TELDC8OpwA4xIwppSdxSS3ULKrJxFuUetc0su5ItiRg8vNB/Ulzt+3IYa5NHiSJpaZFIQUWigKuaWWmhgymksiPy7WOh6e87FmthCKmY202qxUd6iCYqE23BhonyZCh2LWkMHo/1YYk9f6rSOXolZZNZHOui8/U8Z1dysJLS9JuoildTWjrXRImlQq1LdhvTXYZis3U/DsxkuiZkz7r9ST4RH6yA9LAoRWm06G4Oc6cRhUHRkKQQA1BQNciDz/84TEHCpsCpgg2kxd0cmkMwol2KEt0MFvOUK402do50k0IJeCUPOGS5vwrdaUdrMnqrH8mhPIuyXKbvJBIBExvSUm6J5s+ku9aWRtFI5pd6qtfJEsSClxjQV0YYlh1EVI1pSpk7u6WXvk33ba07znRWnQFrW9qz4vOW50x+zKY9fdBy+WiVdzn+f//PLotfy4WyOT0mLcEXyx2jpBvMFAFDRlJbx93HjDjvC92ExDfHgbu/ZOF2TbY+QKFWpGxxD/84TEJS5cNowA4ky4pppubKMoTO9phliBcw0mwHvy6hZoovkhQrIbRccioFIp2ljIHGkCK3FK9ggyCiATQKsydYgqRFfCCB4EhtmkWDutnPKmOmj+9HJwgl8+A/045aYFSnKLGToQtxiBtbbKz+LK1WSmn3yUmvd2fTZq75yMO4flnsdnNNSStl7DO9mdvn/6KRI3rhmP3E59P//JrsjOWlUjEDY0Nc5ElI5otPSfE2uO5Jx0LB5Yy8tig2KrpZP/84TEHiv0HozIywx91havJZjaJnWVzK2J15fsEdEM4h7J8wewuuMD7z0edJyyRY5Q7xf7M6F1/lIYxBZGTzXkKCzCchONtS8l22Nv8Jkv3TNgl/y8OFHqbtp2c7M9FrZ1Ej5Y4GuMOPii17jQJfG2CJeHO/I69dLYR0piO9tXr15L9F615rmc0jTFOjjZsT+dpym74z/6dy0P//p/eF0nBAnJigsApEsAZNPWHQfd7kkbxMD331EEcGaAyjKhdHr/84TEIS00OojK2wyMVLHU3e2TG0yJ4fSjlnmMTWQ37Q09rdJCDsCbTRRAzUiSaIKWcTBgAEpYJhfc6T8pEdynpRcLQPKDG555zN+RpcE25G0Hlb/yvubGfumZWGlkLPasPhD+6Q+/0lEa245eSW6TNzdKhyor90dp+zI9syd/Xu0XD3p+TDkFS6L/1Z8JrpmLczUY3/bYifjflIIKZf1zoTrC0VXanyYBD8NQ8ul205WWs+f5+n2gONwqJ3pqMy3/84TEHyzEEoAA0kz9tVYkrCUGEa3RfTSjc6LJMy8yDOo2ibxMagnTenaimojlUyGKyuRPOuH8YMr6uQJOtNcpM7nQtDeRfDu+u9oP6zCWGlIG4vvhagmHYYYymVzcKsezFCcuurIOLxoh3BUszKnzjf0di/uqLSbvRIOzwuM9G0fOddMm1nvndmbdvP1PrOTiyObk6U2IJMmo7ougngpbCwglVIB8CeYy6oxfNHoaxuEM/Vh22M75qYX1ZHjO4vb/84TEHydcDoBSeYc9avnZo0CFbeZLobzrOkSQBVByX4MvDkhQcve+Yti7aKKyp9YXX9Fsc0+4lBgdzNOWxI5/Ve0b9Nr+TX/3Wyi2uM/em1n1X5FCgb5vfS390vtcuJNajX2UrVPh1SJOF/nAYlQgr8qucFd9TC1OPcEBGCb/jihQLBl5Ix4oN40/igVIDNLYJsb6NswltOlPKI5lFGwSvOcmicSLhJnmUcejpx87UDALCVgKeAl9X9gp+usFGon/84TENCHTvmDgeYaVgr2PY1UvCkoY6AgJMbSgIkqJVqTWKq/V9VU+Gx/xm1KHFhxvWf9VQFWHJpdmLkMmP42zOXDqqWXw+qTF9/b+/9VT15V9jUTCpuWiTYMl/orIKOxqBGpvuqTACDgdFKQqszkawzVYfSNYjalGUimuxr+u1VrS+k15ekBUtQRgMPWeaxyamRhUFVSChBQVBwFBTGsNZtG6u1WqGdW5ajL/yf50m2syNZLKjUmhrD1h5rKhrM7/84TEXx8rOiD0SkYB7UvsyNQwNxJKKC3/l9yXH9SopgniVFjl/fxtUt9NTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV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GX//3MmtJqT/84TEUyBz6exMwwYd1JofnSamoJyqMFBo1IUFBA6hrP//yNWjl+atKhl6xDWGrBQUcjKWeyxxmJCdFZVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVpBCatokQjnBAxGekAbJ0hQKEEV28tdG2oQEjjFHk9MIEMMQx7Jp2xNNjEIe7j3d+Ichh5NMoAABRiGe7////iMv/84TETAAAA0gAAAAAIYeTTowIyIj+7tiewQhz06B02IEI92Qj2TTvfd+P/7jLJ2xhBC2MIQ5MmxNMwgQkmTTe7vWiHIYeTTYgQyI/734JpsQIQ97/EZZNPT78RH9oYeTTMBCDkEHJp7ERbGEEHJk9PvARtZTsLhcNhsNhsNhsLhMP0zsYCPoJY0MyQCPRq4ItRjh4+ic+fyKg3lYP8zDpJ43wmq2OT0tft5zRkYzJANiPDqTnDtzO9L4vU4ZAtG3/84TE9Cnj+cWXSTABBkZiQmXnZmYfreOGFjP+ZWAQGGSEQsIGPi4qIA4oqZ6z/msbcXqWJwyYuM0PDPhoSKhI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qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqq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MTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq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VVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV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VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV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IwENsCa0FLYyuzVr2ff27/rX08UAa0hU3locWQ5JFK4rIqRE0yEU5QWJVWYocRPIZoSI+yiamQrhk4KkSIiBJ5C7c+eWrExUSrLsEyc0NbK8lHUqaleoCQCOwEGFUMpa0fLUu9HvW+/8xsxd+hpjOVugEBPVWCoBARhSbVmcBEqFLh+pYUBNSNVXU1X/84TEeCQb5kVASIetKrG1QCNVUvCgICJVVARR0KAr/6gICrugqgAhEKjbnstKrJThubGt2MrrfEiERdAbZaZRFU1JwMuWyo5MoKOR+TBQoQWMysslT+WSof/I5GJAgEiGTpA2xubGVTzYyuruD2WkKIhGg8RoG3bGV3Xq6uk04Tzc26r////3XzY1P/NjJUsVKlEbDbmlUq2rrc2//V5saq6v7//Gr/qKyS8HuaQrKpqThOF0mmIzOLahdlVMQU3/84TEmiWL0bFCSNMwRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVSAAACBPAx8hMAwzFz8DTqXkDT2EHwM2BFgMX4u/wMVgoDCxDA0eT/8DYYfBZOAZzJYGlRv/4GGhMGWSAALhEDDYD//ACSYCgoAwuCz/84TETAAAA0gBQAAACxjAwMBwMchv//AUNYKBUDDoLAOJYaSAEFwGhX//+HgBsbAKC4jAT4IMFnkmMP///8ioj8SchBO4nMmDzGZuV/////8oGiBHjjImQwiAwCsMwMgQ8rk+Yf//////47CIkGEeB0hfLlM3NSOFwClCHlckidFxi3lUZtX8fj8fj8fj8fj8fjYWgxGxXzGdF5MkASwxmx+k4i9BhygZmU6NuaL52RiCl0JNwGYXYHJgPgDmAaD/84TE/zFUOegPlqgAymDaEY7lgwh420A3RQywk6Jo2AqM002ROzHIjTCjNjTtSA5SZ1Wa27XlMopgEPZuWYLIIDDHLiKwYgABQxaLKd7Y0k0YAMHBG5FsEcDajTQigFwOcoM6dEn1LHpmzZtNtAmTQ5RDkBG1HmqEGGOA5SYM2UFgMDo8rt2xlgiYrA5bD3XZY7kUn2fESkiKIYpnr0gxvAUAy3Z1/4b3UsWoxLJfWljiWPlDwPEBgbj7iKwS5Vf/84TE7E5D4tJfntACLdVdl0/7//r/3/9scsb7nT29552Of/1ZmNx2FabyGIm7cLu38pTh////3////////8P/99//5/9///43lOU+Nft/G1a5K869rXMsbdsLAZLuCRVbawmi9bZTlWmWqde+D2wviHpRCj9TDkS0kSQZ4Md2wopVn0iVedT1SIU/amkSYp0NfKo+WU4zfw4MbC7jwbXrEXEBKLpffbaVzAnXEkBkcW5UG4sIxgaoNWzD1ipM4wv/84TEZkFcMsjPz3gAcCBFYXznDmiP4LEyybmhNdWpkQxFIxoVbenUEqz9bGRCkTtyPU9oDZzlOxzfoi6UZv4jQiV0h7pLwVcyxJV+RiV6JhHMu3OdUqZSph+nVpYVEadXqVaf0hqpfZUU9OxOow8Z31nrpEIYhDdCL4rToXT1EMOmR4WyRQqOV9p3Faprc56vctrm+VCcT+VapnaVZH3dXrJnNJ7a+5oUzzUBCn7BAEKz4Z3rFpxbXyuZlduLBez/84TEEyizur1keMXNkkaEzPo0J8+r8vVarWVWxYydVvhM26+j5RMUeCwnKQUgwmwmw4k2wq1DUNTyHT2fF+J0dTusF69ipU0TpVqeQ5DjSNI0jqfPqK6PBrWQUzH8YdYJCgICqepNn7M7GWbGTBQsY9eKcOr8jBjJm1/L1W/qqqnqgF/GLwzMx/wRjFKX1blK1/8wosBEol/EwguaQLMTFQwj4MFWTwUxtmfUjP2WSS1s6paeB1jptMqXITLR8jP/84TEIyzjuoQhT2ABJ7K9DaS6cE5eaR4SU8CFCkEqP6FYnJiSCIcEYLjSEfVwESkFROM0F1Zaz4gk1KTj46jWS7b2zkxUnSqFnJtP7P3y14rSy7a9p57XZyaay0fWPnvsuXLrWjnKy0fNeytY5tbPZO/W+PZMLtN7qzP5aDKs1xpp+ZyZmbWnJmZ2tZmf7a17c6s2atmss9ZD4V41Sttt/7/IxWpFIozGo1ZCdzAhs7KRkDKlBqVj0iWEcV3oPnL/84TEIjDD8tJfmFgCEQ/ePHATQ4CUWkUnjsqiWnCpgQxzsmDYUonUEVyQOig/jXYiCAVYxVFo4I7S9U4Sw8DoI5PYi+G0u8hTh8nDtM1H3Vsk6ed5ptZObk9Qym2IQyV/fZ/WRQejTuPncjBuw3lxoan7OpsafP88ztpm7Wuurui5aZcbHDd8TWcY9v9s9tsq2bj5+nf8X18/PxniUam6MS0+zfF93/6yy8n0gGnbbbLSpAjFigoAIwRHQ9OEty//84TEEifr+s43jIAAp9/y4kH/tJhgXw9AipoRw0z5SWQ0qEPFImhxRdOD5JM6OAcR0pEWYxXQN3N02RR0D2pZk5cLhommmlTMDM3PslU5d000UrJIJKWyrtpfWmaIVNoO13bZ39bL1fqTTXW9qR43di+XzAzMTiy6bd+v/3006DUEEE541NjQ0N0GTQSXf/6v//6kEEi4Ccc7TYmKhSRVc3DGnUm5AWC0ohpYW2SRkNIyxzJ5uxgwupvQoIc6sbL/84TEJSdzTsb/j1gApPHMWTRtTJ5w6bAsSmmlmDCc9M2YbGbKTXUHamsqiU2w7aJ0vs2WXSHdo0elKDZ265b/F9qXpN6hJF1MOnHRXFN+bh3Dm1+7/+Pv+nx/MMtvF88XLrdsmW/P3/Mc/FOvmeG7OJrVhRz0XGBjnv1WqErS1ydLmiyloYsYOwtVS0x9E+TRcjuYmN8+fWVrDHZICvgvXgrcZQag5waqF+VESZK4BoAbwCYg3JCyE0Kp5hqhhcX/84TEOi/zZnihz5AAqC4QcQrYcgmSCEMSJcsETJ9BGiXTUmSZPlQulg3Njy3daCBTPkOQL5xUwNkjh5RxjM0OmZxBNI1LqTpdBBJkTp5F6K0klOrrQVRRpHDZnVUtkJqiit1TE1epTpJXRRLpdRmJqeOPSPoKmJkky9ReNmXNTE8joI0K2my3G8GiVjlkjt6Yvm0LpguFHOyMZUcyn6oWJ9LET0aSzuO3RWxuXbOXFofISlXUXcaCmBMh12NoTQH/84TELS2DomSgek1roCZiBiniGsR2jlREc0VYkgKQSQgyKIIZlTNESoaFCOMBWjmKCiBASh8++aacJUwaeRBQ4oGTEt0aQTILxDolU0GKIdTE5xn+onIIkT1XcaDdy6z8p7eK/3v/kevkGfGquW3abdNIxL3GkynhCHKx2GTCbH1zcIF5NT71ojPvYsc2eLIp6PjKT/pNyJEjUDMGy8waOm0p1aqx3dZszFL11taTC29h44ht9e9yABICQ/WLwjD/84TEKiLDcnYAYEXJlKlSa1jrsmzLtfy02lmzjLU1P0xEO3ioU3DtacoT3oVXKzlJhGAtCMMnAgpjbbUCPsjHxnJFmyLcmMa4AjWOtGWVu8pqm/1YUowCg4CMGdUKnhnAVEhjkn/jLFC0v5THFSgYB4oBWRiZb0S01EiiURIz/2OJPWV4ToTY/xCVlwiqVZzHyImusinV0nHbSm5OMenGPqMNVkWVDKROAphFJ7vBq6RFibVULNXBDCWxlKUyImn/84TEUiQagl1iM9LlaQkqFQEmVmlt9oWbZ/m6SJrZbLfnj4xjlLSuTUtiqyd0UmOtkcK/pJryVsRsupjum/fEKBTbv67L/0r/z9JKB1Ehj2PVS79LUo2W3JicXR1KxmB0HjUuoj7ZrS3S19a9K369WA+nSTGtORJJsR0IQJA1NRyAGAMO0JiYwiCWaLntxrHrWutwMBKGAjCgJM2fGNaAgxKox/Fh0BJhVubOAkf/NVhw9Yzf6w/Uozf0mL2yjBj/84TEdCRb7iCgGwb5mY8vmx9L/2NSbU//v/0o38Aj/n+qwMKaO+WK2KhVYW0nxdTCNkwDfNA4ziNEvx2mce52HeZhhGCXYwTYO83DLK0TEQoR0RYU0TgT8WwOsdQuI+h2kaIGTAfZbEMZ6VtBhMJzEqHySJQ1VJVNShOMOicGmvBi6FfEHxTwF2aoHUYeo2HArBE8quGWhZQNSDCCeEzM4wTOMMuhfzISqiUq6XbY3rx+kpH0SEoizKAn5bCxnkf/84TElSZJxJgIfh9kSfyJTCpMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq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VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVSB4hCBjTvgBMwNuL8DADgRAPwGgABAAAFBT/AwAFgFh+BmsZgZ7Ff/gEkcDPpDA2KVwMQEIEQw//AsRAEEoDOg6A3kGAM/hMDQRa///84TETAAAA0gBQAAA8BQggPJQGhCIBqwmAYZHIFhWBk0L///gmGQMehsDM4lDIoGHwaBk8WgYEKwGahYBpQdf///gYNB4GAAECwYCxoDDAEAx0DBRgBggAcXAMIgsbgWN/////4WJABCAAImAYBA4mYWPh6A0BRQvAAYMABDQiYaoAYAgZD///////wxmAwDwHAALHAGBAKOFzA6Q3QBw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qqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84TETAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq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lcYLayzSxI23sXcF45Ygst07G6JVi1SE5MKRLDRTIdObpqgwhSRbjtD+DmUQcRrMBoqHCU9XEk4LWeEpYJz4kojo5Jv/84TExR4qSkGWKkbw1g5BiZWMmAFAGLRkOQHnnrezS6YSl5iuZlbAlWnLp0ZEonPalPYKxkVci1ZpNnUOdYmIiXoTgJCp9Iq2SeSVZxVmNbFDis4Tcs+qu1Z0SgoEqzsJuRwqEiyj3BUiIgZW6JQa5MSrdJaqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqACQm5gEQ8CIOSDzWlzSnplh2WLNaajESqjbK02VYPVg+MlU2BMFRpGe2q2M/4TD/84TE/y0infwAexNsVBwGDgIVD+WW/kwCGBg0dDVlDAnJllz//WOak1KMFBoZf/381JgzjAQVDViZUMtlChg4gdWWSkZHZndqTUlhrHJlsqGs81hrDEhkFUmpbBgaGvsFBkZGoYKCBOTL7KDQ/l/yaoKJVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TE4iVMMb1mQkbtVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84TETAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf9tHDMCzVNTWD/37oDTEgzxc/f9hjaG4EYGrgrf/0tHLDtQhDhWRzU0U///dfOnnzjcujfIQzoFsTt9j///+GJY/dBOGIRqExaGawz/84TETAAAA0gBQAAAABBwxsDj///+xhzWGBrcFxmiIJl4RhlsSRi8GgOCz////7tPqvb7fMggHMbw1MIAgMNBcMUADMYw3MjQd//////5nLN9jFj+AYSDCUGTKcTzAwIlSmIYXigZGJAOGOAGf///////5/GL3afPtJz/MKwhTQIQUMGAVMQQdMVwbMAgMZyNAmYHBMYRAIYoAF//////////+eeGGHf//+np895mEYVlYBjQbGCwDISxYADAEGz/84TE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';
function audioNoiseBuffer(seconds,seed,decay){let n=Math.floor(ac.sampleRate*seconds),b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0),v=0,r=seed|0;for(let i=0;i<n;i++){r=(Math.imul(r,1664525)+1013904223)|0;let w=(r>>>0)/2147483648-1;v=decay*v+(1-decay)*w;d[i]=Math.max(-1,Math.min(1,v*2.1+w*.10));}let fade=Math.min(Math.floor(ac.sampleRate*.025),Math.floor(n/2));for(let i=0;i<fade;i++){let k=i/fade;d[i]*=k;d[n-1-i]*=k;}return b;}
function audioPanner(dest){if(!ac.createPanner)return null;let p=ac.createPanner();p.panningModel=spatialAudio?'HRTF':'equalpower';p.distanceModel='inverse';p.rolloffFactor=0;p.setPosition(0,0,-2);p.connect(dest);return p;}
function audioDirection(p,x,y,z){if(!p)return;let len=Math.max(1,Math.hypot(x,y,z)),now=ac.currentTime,px=x/len*3,py=y/len*3,pz=-z/len*3;if(p.positionX){p.positionX.setTargetAtTime(px,now,.20);p.positionY.setTargetAtTime(py,now,.20);p.positionZ.setTargetAtTime(pz,now,.20);}else p.setPosition(px,py,pz);}

// One decoded bank, 27 half-second slots followed by a 12-second forest loop.
// One voice per continuous layer, six short events, at most 20 music sources.
const sampleRows=['boots','grass','gravel','wood','water','hit','metal','spring','slam'];
const lastVariant=new Map();
let audioEventCount=0,fieldSamples=null,bankPending=true;
function audioBus(){
 const gain=ac.createGain(),filter=ac.createBiquadFilter();
 gain.gain.value=0;filter.frequency.value=11000;filter.Q.value=.4;
 gain.connect(filter);filter.connect(audioMaster);
 return {gain,filter};
}
function initEnvAudio(){
 if(!ac||expAudio)return;
 const env=audioBus(),game=audioBus();
 expAudio={env,game,loops:new Map(),noise:audioNoiseBuffer(2.6,251,.72)};
 // Decoding is optional. A blocked decoder leaves all synthesized layers usable.
 try{
  const bytes=Uint8Array.from(atob(fieldBank),c=>c.charCodeAt(0));
  ac.decodeAudioData(bytes.buffer,buffer=>{
   bankPending=false;
   if(buffer.duration>=25.49)fieldSamples=buffer;
  },()=>{bankPending=false});
 }catch{bankPending=false}
}
function targetAudio(param,value,time=.18){
 if(param._sunwardTarget===value)return;
 param._sunwardTarget=value;
 param.setTargetAtTime(value,ac.currentTime,time);
}
function loopVoice(id,bus,level,hz,rate,dir=null){
 if(id==="forest"&&bankPending)return;
 const loops=expAudio.loops;
 let voice=loops.get(id);
 if(!voice&&level<.0001)return;
 if(!voice){
  const src=ac.createBufferSource();
  const filter=ac.createBiquadFilter(),gain=ac.createGain(),p=dir?audioPanner(bus.gain):null;
  const forest=id==='forest'&&fieldSamples;
  src.buffer=forest||expAudio.noise;src.loop=true;
  if(forest){src.loopStart=13.5;src.loopEnd=25.5}
  gain.gain.value=0;filter.type=forest?'lowpass':'bandpass';
  filter.Q.value=forest?.45:.66;filter.frequency.value=hz;
  const pitch=src.playbackRate;
  pitch.value=rate;
  src.connect(filter);filter.connect(gain);gain.connect(p||bus.gain);
  src.start(0,forest?13.5:Math.random()*2);
  voice={src,filter,gain,p,pitch,quiet:null};
  loops.set(id,voice);
 }
 if(level<.0001){
  voice.quiet??=ac.currentTime;
  if(ac.currentTime-voice.quiet>1.8){
   voice.src.stop();voice.src.disconnect();voice.filter.disconnect();
   voice.gain.disconnect();voice.p?.disconnect();loops.delete(id);return;
  }
 }else voice.quiet=null;
 targetAudio(voice.gain.gain,level,bus===expAudio.game?.095:.26);
 targetAudio(voice.filter.frequency,hz);
 targetAudio(voice.pitch,rate,.12);
 if(voice.p){
  const model=spatialAudio?'HRTF':'equalpower';
  if(voice.p.panningModel!==model)voice.p.panningModel=model;
  audioDirection(voice.p,...dir);
 }
}
function cue(row,volume,duration,hz,rate=1,dir=null,tone=0){
 if(!ac||!active||expUI||ac.state!=='running'||!expAudio||audioEventCount>=6)return;
 if(dir?!expSound||!ambienceLevel:!gameplayLevel)return;
 const bus=dir?expAudio.env:expAudio.game;
 const t=ac.currentTime,g=ac.createGain(),filter=ac.createBiquadFilter();
 const src=tone?ac.createOscillator():ac.createBufferSource();
 const pan=dir?audioPanner(bus.gain):null;
 const pitch=rate*(.94+Math.random()*.12);
 let offset=0;
 if(tone){
  src.frequency.value=tone*pitch;
  src.frequency.exponentialRampToValueAtTime(tone*1.32,t+duration*.32);
  src.frequency.exponentialRampToValueAtTime(tone*.68,t+duration);
 }else{
  const index=sampleRows.indexOf(row);
  if(index>=0&&fieldSamples){
   const variant=((lastVariant.get(row)??Math.floor(Math.random()*3))+1+Math.floor(Math.random()*2))%3;
   lastVariant.set(row,variant);
   src.buffer=fieldSamples;offset=(index*3+variant)*.5;
   duration=Math.min(duration,.475/pitch);
  }else{src.buffer=expAudio.noise;offset=Math.random()*.32}
  src.playbackRate.value=pitch;
 }
 filter.frequency.value=hz;filter.Q.value=.45;
 g.gain.setValueAtTime(0,t);
 g.gain.linearRampToValueAtTime(volume*(.84+.16*Math.random()),t+Math.min(.008,duration*.15));
 g.gain.exponentialRampToValueAtTime(.00001,t+duration);
 src.connect(filter);filter.connect(g);g.connect(pan||bus.gain);
 if(pan)audioDirection(pan,...dir);
 src.onended=()=>{
  audioEventCount--;src.disconnect();filter.disconnect();g.disconnect();pan?.disconnect();
 };
 audioEventCount++;
 if(tone)src.start(t);else src.start(t,offset);
 src.stop(t+duration);
}
let lastAudioStep=-Infinity,lastImpact=-Infinity,nextClick=0,lastCrank=0;
const surfaces={
 road:['boots',3600,1,.042],wood:['wood',2900,.96,.066],
 gravel:['gravel',5100,1,.14],snow:['gravel',1350,.74,.081],
 sand:['grass',950,.83,.096],grass:['grass',2800,1,.078],
 mud:['water',1770,.84,.095],dirt:['gravel',2450,.93,.094]
};
function audioSurface(x,z,habitat){
 const s=outpostAt(x,z);
 if(s){
  const dx=x-s.x,dz=z-s.z;
  if(s.trail&&dz>20){
   const lane=trailProfile(s,dx,dz);
   if(lane.distance<2.7)return [5,6].includes(lane.leg)||s===stations.braid&&lane.leg===9?'wood':'dirt';
  }
  if(Math.abs(dx)<(s.strip?152:23)&&Math.abs(dz)<(s.strip?18:21))return s.strip?'road':'gravel';
 }
 if(houseAt(x,z))return 'wood';
 if(townAt(x,z))return 'dirt';
 return ({cold:'snow',mountain:'gravel',desert:'sand',coast:'sand',wetland:'mud'})[habitat]||'grass';
}
function audioFootstep(impact,force=0){
 if(!ac||swim||mode!=='walk'||ac.currentTime-lastAudioStep<.105)return;
 lastAudioStep=ac.currentTime;
 const [row,hz,pitch]=surfaces[audioSurface(pos[0],pos[2],stationHabitat(pos[0],pos[2])||audioHabitat)];
 cue(row,impact?.21:.145,.36,hz,pitch);
 if(impact)audioImpact('foot',force);
}
function audioImpact(kind,force){
 if(!ac||!active||!expAudio)return;
 const crash=kind==='crash'||kind==='bikeCrash';
 if(!crash&&ac.currentTime-lastImpact<.1)return;
 lastImpact=ac.currentTime;
 const strength=clamp(force/(kind==='crash'?175:kind==='ship'?24:12),0,1);
 const gain=.07+.24*strength;
 cue(crash?'slam':kind==='spring'?'spring':'hit',gain,.32+.26*strength,880+2300*strength,1.06-.43*strength);
 if(crash||kind==='ship'){
  cue('rumble',gain*.9,.45+.7*strength,170+130*strength,.63);
  if(crash)cue('metal',gain*.6,.48,2500,.7);
 }
}
function movementAudio(enabled,now,habitat){
 const bus=expAudio.game;
 const bike=enabled&&riding&&!swim&&!ride.air&&bikeSpeed>.25;
 const v=bike?clamp(bikeSpeed/15,0,1):0;
 const [,hz,pitch,rough]=surfaces[bike?audioSurface(pos[0],pos[2],habitat):'road'];
 const braking=bike&&held('back');
 loopVoice('tyre',bus,rough*Math.sqrt(v),hz*(.2+.49*v),pitch*(.55+v));
 loopVoice('brake',bus,braking?.06+.1*v:0,2400+v*1100,.8+v);
 const stroke=Math.floor(ride.crank/Math.PI);
 if(bike&&braking&&now>=nextClick){
  cue('brake',.016*v,.17,1500,1,null,395+v*220);nextClick=now+.24;
 }else if(bike&&!braking&&held('forward')&&bikeSpeed<16){
  if(stroke!==lastCrank)cue('metal',.085,.16,1650,.69);
 }else if(bike&&!braking&&now>=nextClick){
  cue('metal',.047,.064,4300,1.8);nextClick=now+.21-.143*v;
 }
 lastCrank=stroke;
}
let audioLastUpdate=-Infinity,audioAnimal=null,nextAnimal=0,nextThunder=0,nextBubble=0;
let audioHabitat='plains',audioHabitatKey='',audioMode='';
function noteAudioAnimal(kind,x,y,z){if(!active||!expSound||swim||!onGround()||kind==='fish'||kind==='ray')return;let d=Math.hypot(x-pos[0],y-pos[1],z-pos[2]);if(d>100||audioAnimal&&audioAnimal.d<=d)return;audioAnimal={kind,x,y,z,d};}
function stationHabitat(x,z){
 const s=outpostAt(x,z);
 if(!s)return '';
 if(s.sea||s===stations.cape||s===stations.reef)return 'coast';
 if(s===stations.pine||s===stations.meadow)return 'forest';
 if(s===stations.ice||s===stations.peak)return 'cold';
 return '';
}

// Stagger terrain probes. Keep a world position so direction follows the listener.
const waterProbes=[[0,0],[10,0],[-10,0],[0,10],[0,-10],[29,0],[-29,0],[0,29],[0,-29],[45,45],[-45,45],[45,-45],[-45,-45]];
let waterIndex=0,shore=null,probeX=Infinity,probeZ=Infinity,probesLeft=0;
function nearbyWater(x,z){
 if(shore&&Math.hypot(x-shore.x,z-shore.z)>82)shore=null;
 if(Math.hypot(x-probeX,z-probeZ)>3){
  probeX=x;probeZ=z;probesLeft=waterProbes.length;
 }
 for(let i=0;i<2&&probesLeft>0;i++){
  probesLeft--;
  const [dx,dz]=waterProbes[waterIndex++%waterProbes.length];
  const a=x+dx,b=z+dz;
  if(shore&&Math.hypot(dx,dz)>=Math.hypot(shore.x-x,shore.z-z))continue;
  const k=region(a,b),h=naturalHeight(a,b);
  const pool=h>0?hydrology(a,b,h,k):null;
  if(h<=0||pool?.depth>.03)shore={x:a,z:b,river:pool?.kind===0};
 }
 return shore;
}
function fallsVector(x,z){
 let dx=7260-x,dz=7470-z;
 for(const s of lmList){
  if(s.kind!=='falls'||!s.edge)continue;
  const e=s.edge;
  const t=clamp(((x-e.x)*e.dx+(z-e.z)*e.dz)/(e.L*e.L),.12,.87);
  const bend=riverBend(e,t)/e.L;
  const a=e.x+e.dx*t-e.dz*bend-x,b=e.z+e.dz*t+e.dx*bend-z;
  if(a*a+b*b<dx*dx+dz*dz){dx=a;dz=b}
 }
 return [dx,2,dz];
}
function forestVector(x,z){
 let nearest=6400,dir=[-12,5,8];
 for(const tree of groundColliders){
  if(!tree.treeHeight)continue;
  const dx=tree.x-x,dz=tree.z-z,d=dx*dx+dz*dz;
  if(d<nearest){nearest=d;dir=[dx,tree.treeHeight*.6,dz]}
 }
 return dir;
}
const climates={
 forest:[.056,1150],tropical:[.082,2600],wetland:[.068,1850],cold:[.054,410],
 mountain:[.042,710],desert:[.064,1420],coast:[.094,370],plains:[.035,850]
};
function updateEnvAudio(){
 if(!ac||ac.state!=='running')return;
 audioLastUpdate=performance.now();
 initEnvAudio();
 const {env,game}=expAudio,now=ac.currentTime;
 const playing=active&&!expUI,enabled=playing&&expSound&&ambienceLevel>0;
 const ground=onGround(),outdoors=enabled&&ground&&!swim,cock=cockpit&&mode==='flight';
 const [x,y,z]=pos,key=Math.floor(x/96)+','+Math.floor(z/96);
 if(playing&&key!==audioHabitatKey){audioHabitatKey=key;audioHabitat=animalHabitat(region(x,z))}
 const habitat=stationHabitat(x,z)||audioHabitat;
 targetAudio(env.gain.gain,enabled?ambienceLevel/100:0,.15);
 targetAudio(game.gain.gain,playing?gameplayLevel/100:0,crashed?.48:.12);
 for(const bus of [env,game])targetAudio(bus.filter.frequency,swim?440:cock?2200:11000,.3);
 movementAudio(playing&&gameplayLevel>0,now,habitat);
 const velocity=riding?bikeSpeed:ground?Math.hypot(walkVX,walkVZ):speed;
 const wx=windX-velocity*Math.sin(yaw),wz=windZ-velocity*Math.cos(yaw);
 const heightFactor=clamp(y/8500,0,1);
 // Flight speed is already air-relative. Keep the wind soft even at Mach speeds.
 const wind=ground?clamp(Math.log1p(Math.hypot(wx,wz)/24)/3.6,0,1)
                  :clamp(Math.log1p(Math.max(0,speed)/65)/3.6,0,1);
 const gust=.89+.08*Math.sin(now*.69)+.03*Math.sin(now*1.87);
 const airGain=(ground?.035+wind*.25:.018+wind*.085)*gust*(1-.42*heightFactor)*(cock?.38:1);
 loopVoice('wind',env,enabled&&!swim?airGain:0,ground?240+950*wind+350*heightFactor:220+520*wind+120*heightFactor,.7+wind,[wx,.4,wz]);
 const [level,freq]=climates[habitat]||climates.plains;
 const storm=worldWeather.strength;
 const wet=['Rain','Thunderstorm'].includes(worldWeather.kind);
 loopVoice('weather',env,enabled&&!swim?(outdoors?level:0)+storm*(wet?.12:.046):0,
  wet&&storm>.2?3200:freq,1+.04*Math.sin(now*.5));
 const wooded=['forest','wetland','tropical'].includes(habitat);
 loopVoice('forest',env,outdoors&&wooded?.23:0,habitat==='tropical'?8800:5700,.97,outdoors&&wooded?forestVector(x,z):[0,1,1]);
 const water=outdoors?nearbyWater(x,z):null;
 const bank=water?[water.x-x,-1,water.z-z]:[0,-1,0];
 const strength=water?1-smooth(2,82,Math.hypot(...bank)):0;
 loopVoice('river',env,strength*(water?.river?.17:.10)*(.86+.14*Math.sin(now*1.7)),water?.river?1820:650,1.32,bank);
 const falls=outdoors?fallsVector(x,z):[500,0,0];
 loopVoice('falls',env,.24*(1-smooth(12,280,Math.hypot(...falls))),620,.84,falls);
 loopVoice('depth',env,enabled&&swim?.21:0,165,.61);
 if(!playing)return;
 const state=swim?'swim':mode;
 if(audioMode!==state){
  if(swim||audioMode==='swim')cue('water',.21,.48,2900,.78);
  audioMode=state;
 }
 if(!enabled)return;
 if(swim&&now>=nextBubble){nextBubble=now+2+Math.random()*3;cue('water',.13,.38,950,.66,[0,1,1])}
 if(outdoors&&audioAnimal&&now>=nextAnimal){
  const a=audioAnimal;
  if(!['rabbit','turtle'].includes(a.kind)){
   const bird=['bird','eagle','gull'].includes(a.kind);
   const pitch=bird?900:({elephant:72,wolf:170,bear:95,seal:160})[a.kind]||230;
   cue('',.095*(1-a.d/110),bird?.46:1.05,2100,1,[a.x-x,a.y-y,a.z-z],pitch);
   nextAnimal=now+5+Math.random()*9;
  }
 }
 if(worldWeather.storm>.5&&now>=nextThunder){
  nextThunder=now+14+Math.random()*18;
  cue('rumble',.23,1.9,155,.48,[windX,2,windZ]);
 }
}
window.addEventListener('pagehide',saveExp);
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(active)window.onblur();saveProgress();saveExp();}});
let riding=false,bikeSpeed=0,bikeModel=null,bikeWheel=null,bikeSpin=0;
function workshop(t){return t&&t.id!=="lumen"&&(t.rare||hash(t.i+7183,t.j-1937)<.035);}
function bicycleSite(t){return t&&!progress.bicycle&&(progress.unlimited||workshop(t)||Object.keys(progress.legendary).length>0)?{x:t.x,z:t.z}:null;}
function lampKit(block,x,y,z){
 block(x,y,z,.57,.12,.28,[.82,.43,.12]);
 for(let d of [-1,1]){
  block(x+d*.28,y+.12,z,.26,.42,.22,[.16,.20,.24]);
  for(let side of [-1,1])block(x+d*.28,y+.18,z+side*.224,.20,.30,.012,[2.4,3.,3.3]);
 }
}
function shedParts(put){
 const iron=[.18,.22,.23],rust=[.62,.26,.12],wood=[.40,.29,.20];
 for(let d of [-1,1]){
  for(let z of [-3,3])put(d*3.6,-2,z,.19,6.6,.19,iron);
  put(d*3.6,3.95,0,.21,.32,3.7,rust);
 }
 put(0,-1,3,3.5,3.9,.14,wood);
 put(-2.8,-1,2,.65,2.05,.65,iron);
 put(-2.8,1.05,2,.7,.12,.7,rust);
 for(let i=-4;i<=4;i++)if(i!==2)put(i*.89,4.3,0,.43,.12,i===1?2.2:3.6,i%2?rust:[.36,.23,.17]);
 put(0,3.8,-3,3.6,.5,.2,iron);
 for(let i=-2;i<=2;i++)put(i*.57,3.92,-3.22,.16,.23,.03,[.98,.71,.28]);
}
function toggleBike(){
 if(tumble)return;
 if(mode!=='walk'||swim){msg('BICYCLE AVAILABLE ON DRY LAND ONLY');return;}
 if(riding){
  if(ride.air){bailBike();return;}
  // Find a place for both feet, including when stopped on a small rock.
  let spot=clearDismount(pos[0],pos[2]);
  if(!spot){msg('MOVE TO CLEAR GROUND TO DISMOUNT');return;}
  riding=false;bikeSpeed=walkVX=walkVZ=walkBob=walkSway=landingBob=jumpHeight=jumpVelocity=0;
  jumpQueued=false;pos=spot;
  msg('BICYCLE STOWED');return;
 }
 if(!progress.bicycle&&!trailLoan()){
  const b=bicycleSite(townAt(pos[0],pos[2]));
  if(!b||Math.hypot(pos[0]-b.x,pos[2]-b.z)>3){
   msg(progress.unlimited||Object.keys(progress.legendary).length?'LOOK IN THE CENTER OF ANY VILLAGE':'CHECK THE REPAIR SHED AT A LEGENDARY DRIVE SITE');return;
  }
  progress.bicycle=true;saveProgress();
  msg('BICYCLE UNLOCKED · '+keyLabel(bindings.bike.find(Boolean))+' TO RIDE');return;
 }
 const x=pos[0],z=pos[2],dx=Math.sin(yaw),dz=Math.cos(yaw);
 if(jumpHeight>.01||jumpVelocity>0||houseAt(x,z)||waterAt(x,z)>.35||groundBlocked(x,z)){
  msg('FIND CLEAR, DRY GROUND TO SUMMON');return;
 }
 // Check the space occupied by both wheels before the first physics step.
 for(const d of [-.65,.65]){
  const a=x+d*dx,b=z+d*dz;
  if(groundBlocked(a,b,false,-Infinity,false)||bikeDeepWater(a,b)){msg('TURN TO FACE CLEAR GROUND');return;}
 }
 for(const k in ride)ride[k]=0;
 riding=true;bikeSpeed=bikeSpin=walkVX=walkVZ=walkBob=walkSway=landingBob=jumpHeight=jumpVelocity=0;
 jumpQueued=false;pitch=0;ride.grade=Math.atan2(footGround(x+dx*.65,z+dz*.65)-footGround(x-dx*.65,z-dz*.65),1.3);
 ride.base=footGround(x,z);pos[1]=ride.base+1.86;
 messageUntil=0;notice.textContent='';notice.style.opacity='0';noticeKey='';
}
function clearDismount(x,z){
 const base=footGround(x,z);
 if(!groundBlocked(x,z)&&!waterAt(x,z))return [x,base+1.72,z];
 for(const r of [.55,1.1,1.8,2.5])for(let i=0;i<12;i++){
  const a=yaw+i*Math.PI/6,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;
  if(groundBlocked(px,pz,false,-Infinity,false)||waterAt(px,pz))continue;
  const y=footGround(px,pz);
  if(Math.abs(y-base)>1.75)continue;
  let clear=true;
  for(let d=.16;d<r;d+=.16)if(groundBlocked(x+Math.cos(a)*d,z+Math.sin(a)*d,true)){clear=false;break;}
  if(clear)return [px,y+1.72,pz];
 }
 return null;
}
// Use the loaded ground height where no pool or river can reach the sample.
// The exact procedural calculation still runs at shorelines and stream beds.
function bikeDeepWater(x,z,y){
 if(lumenRange(x,z)<4000)return (y!==undefined&&y>175)?false:lumenBed(x,z)<170.76;
 if(y>3){
  const k=region(x,z);
  let possible=lowlandSites.has(k)||!!localFeature(x,z,k,0);
  if(!possible&&riverFactor(k)){
   for(const e of cellEdges(Math.floor(x/hydroGrid),Math.floor(z/hydroGrid))){
    const a=x-e.x,b=z-e.z,t=sat((a*e.dx+b*e.dz)/(e.L*e.L));
    if((e.outlet&&Math.hypot(x-e.to.x,z-e.to.z)<130)||riverOffset(e,x,z,t)<=1.16*e.width){possible=true;break;}
   }
  }
  if(!possible)return false;
 }
 const mix=biomeMix(x,z),h=naturalHeight(x,z,mix);
 if(h<=0)return true;
 const w=hydrology(x,z,h,mix[0]);
 return !!w&&w.depth>.24;
}
// Build a conservative list for this frame, then test the individual wheel paths.
const bikeNearby=[];
function bikeCandidates(dt){
 const speed=ride.air?ride.horizontal:bikeSpeed;
 const radius=2.5+(speed+7)*(dt+.085);
 bikeNearby.length=0;
 for(const p of groundColliders){
  if(Math.abs(p.x-pos[0])<=radius+p.r&&Math.abs(p.z-pos[2])<=radius+p.r)bikeNearby.push(p);
 }
}
function bailBike(){
 const direction=yaw-ride.slip,carry=Math.min(22,ride.horizontal*.48);
 const feet=ride.alt;
 tumble={bail:true,shore:[ride.shoreX,ride.shoreZ],x:pos[0],z:pos[2],yaw,grade:ride.grade,bank:ride.bank,
  vx:Math.sin(direction)*carry,vz:Math.cos(direction)*carry,
  vy:clamp(ride.vertical*.56,-8,3)+.8,feet,time:0,landed:0,
  eye:clamp(pos[1]-feet,1.45,3.8),view:ride.look};
 ride.air=ride.pop=ride.lift=ride.eye=0;
 riding=false;bikeSpeed=walkVX=walkVZ=jumpHeight=jumpVelocity=landingBob=0;jumpQueued=false;
 msg('BAILED OUT');
}
function wallNormal(x,z,bottom=-Infinity){
 const hit=(a,b)=>Number(groundBlocked(a,b,true,bottom));
 ride.nx=hit(x-.22,z)-hit(x+.22,z);
 ride.nz=hit(x,z-.22)-hit(x,z+.22);
}
function graze(dx,dz){
 const len=Math.hypot(ride.nx,ride.nz);
 if(len<1e-6){ride.hitFace=1;return false;}
 const nx=ride.nx/len,nz=ride.nz/len;
 const closing=-(dx*nx+dz*nz);
 ride.hitFace=clamp(closing,0,1);
 if(closing>.46||closing<-.01)return false;
 // Keep the tangential velocity and give the tyre a small outward kick.
 const kick=closing*1.15+.065;
 yaw=Math.atan2(dx+kick*nx,dz+kick*nz);
 ride.slip=ride.turn=0;
 if(ride.scrape<=0){
  const keep=.97*Math.sqrt(1-closing*closing);
  bikeSpeed*=keep;
  if(ride.air)ride.horizontal*=keep;
  audioImpact('hit',bikeSpeed*Math.abs(closing));
 }
 ride.scrape=.18;
 return true;
}
function airborneHit(x,z,dx,dz,alt){
 const pitch=ride.grade+ride.tilt,span=.65*Math.cos(pitch),height=.65*Math.sin(pitch);
 for(let side=-1;side<=1;side++){
  const reach=side*span;
  const wx=x+dx*reach,wz=z+dz*reach;
  const bottom=alt+side*height+(side===0?.22:0);
  if(groundBlocked(wx,wz,true,bottom)){wallNormal(wx,wz,bottom);return true;}
  for(const p of bikeNearby){
   if(p.rise<=.62)continue;
   const X=wx-p.x,Z=wz-p.z;
   if(Math.abs(X)>p.r+.2||Math.abs(Z)>p.r+.2)continue;
   const q=(X/((p.rock||p.trunk||p.r)+.14))**2+(Z/((p.rz||p.trunk||p.r)+.14))**2;
   if(q>=1)continue;
   const top=p.rise||p.treeHeight;
   if(top&&bottom>footGround(p.x,p.z)+top*(p.rock?Math.sqrt(1-q):1))continue;
   ride.nx=X/((p.rock||p.trunk||p.r)+.14)**2;
   ride.nz=Z/((p.rz||p.trunk||p.r)+.14)**2;
   if(dx*ride.nx+dz*ride.nz>=0&&ride.scrape>0)continue;
   return true;
  }
 }
 return false;
}
function bikeContact(x,z,dx,dz,speed,reach){
 let front=0,rear=0;
 const anticipation=.085*speed;
 for(const p of bikeNearby){
  const X=x-p.x,Z=z-p.z;
  const small=p.rise>0&&p.rise<=.62;
  const bound=p.r+1.2+(small?anticipation:0);
  if(Math.abs(X)>bound||Math.abs(Z)>bound)continue;
  const rx=(p.rock||p.trunk||p.r)+.14,rz=(p.rz||p.trunk||p.r)+.14;
  if(!small){
   
   const fx=X+dx*reach,fz=Z+dz*reach;
   const nx=fx/(rx*rx),nz=fz/(rz*rz);
   if(fx*nx+fz*nz<1&&dx*nx+dz*nz<0){
    ride.nx=nx;ride.nz=nz;ride.hitFace=clamp(-(dx*nx+dz*nz)/Math.max(1e-6,Math.hypot(nx,nz)),0,1);
    return false;
   }
   continue;
  }
  const along=X*dx+Z*dz,side=X*dz-Z*dx;
  const width=Math.hypot(rx*dz,rz*dx);
  if(Math.abs(side)>=width)continue;
  const amount=1-(side/width)**2;
  const rise=(p.rise+.025)*amount;
  const span=Math.hypot(rx*dx,rz*dz)*Math.sqrt(amount)+.35+anticipation;
  front=Math.max(front,rise*(1-smooth(0,span,Math.abs(along+reach))));
  rear=Math.max(rear,rise*(1-smooth(0,span,Math.abs(along-reach))));
 }
 ride.front=front;ride.rear=rear;
 return true;
}
// Estimate the energy needed to rotate the rider's centre of mass past the
// front axle. A sideways scrape transfers little forward angular momentum.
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
function queueBikeJump(){ride.pop=.19;}
function bikeKick(grade){
 // Tilt the impulse away from steep terrain while preserving forward travel.
 const down=clamp(-grade,0,1.5);
 // Separate from the trail without adding a forward boost on each jump.
 const impulse=5.65;
 ride.horizontal+=impulse*Math.sin(down);
 ride.vertical+=impulse*Math.cos(down);
 ride.tilt=Math.max(ride.tilt,.28);
 ride.pop=0;ride.manual=1;ride.lock=0;
}
function landBike(h,slope){
 const normal=1/Math.hypot(1,slope);
 const impact=Math.max(0,(ride.horizontal*slope-ride.vertical)*normal);
 const along=(ride.horizontal+ride.vertical*slope)*normal;
 bikeSpeed=Math.max(0,along);
 ride.air=ride.lift=ride.eye=ride.eyeV=ride.tracked=ride.contact=ride.vY=ride.manual=0;
 ride.alt=h;ride.lock=.09;ride.grade=Math.atan(slope);
 ride.compression=Math.min(.14,impact*.014);
 landingBob=Math.min(.14,impact*.014);
 if(impact>1.4)audioImpact('spring',impact);
}
function bikeJumpStep(step,dx,dz,h,brake){
 const n=Math.max(1,Math.ceil(step*ride.horizontal/.15)),dtAir=step/n;
 for(let i=0;i<n;i++){
  const ds=ride.horizontal*dtAir,x=pos[0]+dx*ds,z=pos[2]+dz*ds,y=ds?footGround(x,z):h;
  const alt=ride.alt+ride.vertical*dtAir-4.905*dtAir*dtAir;
  ride.vertical-=9.81*dtAir;
  if(airborneHit(x,z,dx,dz,alt)){
   if(graze(dx,dz)){
    ride.alt=Math.max(h,alt);ride.lift=ride.alt-h;
    if(alt<=h)landBike(h,(h-footGround(pos[0]-dx*.45,pos[2]-dz*.45))/.45);
    break;
   }
   ride.lift=Math.max(0,ride.alt-h);
   bikeImpact(dx,dz,ride.hitFace,ride.grade,brake);
   ride.air=0;return h;
  }
  // Crossing a stream in midair is allowed. Only stop if we touch water.
  if(y<=0||bikeDeepWater(x,z,y)){
   let surface=0;
   if(y>0){
    const mix=biomeMix(x,z),bed=naturalHeight(x,z,mix);
    surface=hydrology(x,z,bed,mix[0])?.level??y;
   }
   if(alt<=surface+.05){
    pos[0]=ride.shoreX;pos[2]=ride.shoreZ;
    h=footGround(pos[0],pos[2]);ride.horizontal=0;
    landBike(h,0);msg('WATER LANDING · BACK ON SHORE');break;
   }
  }else if(!groundBlocked(x,z,true)){
   ride.shoreX=x;ride.shoreZ=z;
  }
  pos[0]=x;pos[2]=z;h=y;ride.alt=alt;
  ride.lift=Math.max(0,alt-h);
  bikeSpin=(bikeSpin+ride.spinSpeed*dtAir/.34)%(2*Math.PI);
  bikeSpeed=Math.hypot(ride.horizontal,ride.vertical);
  if(alt<=h+1e-6){
   landBike(h,(h-footGround(x-dx*.45,z-dz*.45))/.45);
   break;
  }
 }
 ride.eye=ride.lift;
 return h;
}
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
  const slope=ride.air&&!ride.pop?0:(sample(span)-sample(-span))/(2*span);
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
     h+launchSlope*span-sample(span)>.12+.5*9.81*(span/Math.max(1,run))**2;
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
   if(wheelHit||(ds>0&&(groundBlocked(fx,fz,true)||groundBlocked(x,z,true)))){
    if(bikeSpeed>=2.2){
     if(!wheelHit){
      if(groundBlocked(fx,fz,true))wallNormal(fx,fz);else wallNormal(x,z);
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
const rimUnit=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)]);
function bikeTube(a,p,q,r,c){
 const v=norm(sub(q,p)),u=norm(cross(v,Math.abs(v[1])>.9?[1,0,0]:[0,1,0])),w=cross(v,u);
 let A,D,start,end;
 for(let i=0;i<=8;i+=r<=.007?2:1){
  let B=start,C=end;
  if(i<8){
   const [co,si]=rimUnit[i],x=r*(u[0]*co+w[0]*si),y=r*(u[1]*co+w[1]*si),z=r*(u[2]*co+w[2]*si);
   B=[p[0]+x,p[1]+y,p[2]+z];C=[q[0]+x,q[1]+y,q[2]+z];
  }
  if(i){tri(a,A,B,C,c);tri(a,A,C,D,c);}else{start=B;end=C;}
  A=B;D=C;
 }
}
let bikeFork,bikeCrank;
function buildBike(){
 let a=[];
 const paint=[.21,.235,.245],bronze=[.49,.395,.295],ink=[.065,.085,.105],rubber=[.034,.041,.052],alloy=[.64,.71,.75],ivory=[.49,.52,.51];
 const tube=(p,q,r,c)=>bikeTube(a,p,q,r,c);
 const box=(x,y,z,w,h,d,c)=>geometryBuilder(a).block(x,y-h,z,w,h*2,d,c);
 function ring(x,r,width,col,n=40){
  const stride=width<.01?2:1, sides=8/stride;
  const band=Array.from({length:sides},(_,j)=>col.map(v=>v*(.88+.12*rimUnit[j*stride][0])));
  let first,prev;
  for(let i=0;i<=n;i++){
   let next=first;
   if(i<n){
    const t=i*2*Math.PI/n,cy=Math.cos(t),sz=Math.sin(t);
    next=Array.from({length:sides},(_,j)=>{
     const [radial,side]=rimUnit[j*stride],R=r+radial*width;
     return [x+side*width,R*cy,R*sz];
    });
   }
   if(i===0)first=next;
   else for(let j=0;j<sides;j++){
    const k=(j+1)%sides;
    tri(a,prev[j],prev[k],next[k],band[j]);
    tri(a,prev[j],next[k],next[j],band[j]);
   }
   prev=next;
  }
 }
 const crank=[0,.36,-.12],seat=[0,.84,-.24],head=[0,.87,.45],low=[0,.735,.48];
 tube(crank,seat,.029,paint);tube(seat,head,.032,paint);tube(crank,low,.048,paint);
 tube(low,head,.049,ink);tube([0,.769,.472],[0,.82,.461],.051,bronze);
 tube([0,.585,.24],[0,.65,.344],.049,ivory);
 tube(seat,[0,1.02,-.285],.019,alloy);tube([0,.84,-.24],[0,.875,-.249],.033,ink);
 for(let d of [-1,1]){
  let hub=[d*.065,.34,-.65];
  tube(hub,[d*.045,.36,-.12],.017,ink);
  tube(hub,[d*.047,.69,-.325],.016,paint);
  tube([d*.047,.69,-.325],seat,.017,paint);
  tube([d*.054,1.02,-.385],[d*.009,1.015,-.14],.039,ink);
  tube([d*.056,1,-.37],[d*.016,.987,-.22],.009,bronze);
  tube([.089,.36+d*.086,-.12],[.089,.34+d*.047,-.65],.006,alloy);
 }
 box(0,.966,-.369,.042,.018,.014,[.94,.09,.035]);
 tube([0,.472,-.085],[0,.635,-.128],.041,ivory);
 tube([0,.635,-.128],[0,.674,-.139],.024,bronze);
 tube([0,.54,-.103],[0,.578,-.113],.043,ink);
 bikeModel=mesh(a);a=[];
 // Fork and controls rotate about the steering axis at the head tube.
 for(let d of [-1,1]){
  const leg=y=>[d*.066,y,.17-y*.4];
  tube(leg(0),leg(.236),.032,ink);tube(leg(.23),leg(.39),.023,bronze);
  tube(leg(.07),leg(.128),.033,paint);
  tube(leg(.39),[0,.39,.014],.031,ink);
  tube([0,.726,.052],[d*.25,.76,.002],.014,alloy);
  tube([d*.23,.758,.006],[d*.367,.766,-.018],.022,rubber);
  tube([d*.342,.765,-.014],[d*.354,.766,-.016],.023,bronze);
  tube([d*.219,.757,.008],[d*.234,.758,.005],.019,ink);
  tube([d*.224,.751,.01],[d*.25,.728,.064],.009,ink);
  tube([d*.25,.728,.064],[d*.327,.735,.05],.007,alloy);
  const cable=[[d*.237,.736,.055],[d*.176,.667,.17],[d*.06,.56,.185],[0,.465,.044]];
  for(let i=1;i<cable.length;i++)tube(cable[i-1],cable[i],.004,rubber);
 }
 tube([0,.39,.014],[0,.697,-.089],.023,ink);
 tube([0,.697,-.089],[0,.726,.052],.027,ink);
 box(0,.73,.05,.041,.031,.024,paint);box(0,.734,.077,.029,.018,.005,ivory);
 bikeFork=mesh(a);a=[];
 ring(.089,.086,.009,alloy,24);
 for(let d of [-1,1]){
  tube([d*.11,0,0],[d*.11,.17*d,0],.014,ink);
  tube([d*.11,.17*d,0],[d*.182,.17*d,0],.011,alloy);
  box(.17*d,.17*d,0,.05,.014,.046,bronze);
  for(let i=-1;i<=1;i++)tube([.089,0,0],[.089,.08*d*Math.cos(i),.08*d*Math.sin(i)],.009,ink);
 }
 tube([-.11,0,0],[.11,0,0],.022,ink);
 bikeCrank=mesh(a);a=[];
 ring(0,.304,.036,rubber,56);ring(0,.273,.018,ink,48);
 for(let d of [-1,1]){
  ring(.028*d,.289,.005,[.15,.155,.16],48);
  ring(.016*d,.267,.003,alloy);
  for(let i=0;i<14;i++){
   let t=(i*2+(d>0?1:0))*Math.PI/14;
   tube([d*.047,.025*Math.cos(t+.55),.025*Math.sin(t+.55)],[0,.264*Math.cos(t),.264*Math.sin(t)],.0022,alloy);
  }
 }
 tube([-.079,0,0],[.079,0,0],.027,bronze);
 ring(-.052,.08,.007,alloy,24);
 for(let i=0;i<6;i++){
  let t=i*Math.PI/3;
  tube([-.052,0,0],[-.052,.08*Math.cos(t),.08*Math.sin(t)],.005,alloy);
 }
 for(let i=0;i<48;i++){
  let t=i*Math.PI/24,y=.338*Math.cos(t),z=.338*Math.sin(t);
  tube([-.014,y,z],[.014,y,z],.004,[.08,.09,.10]);
 }
 box(0,.236,0,.009,.013,.038,bronze);
 bikeWheel=mesh(a);
}
function stationBicycle(){
 const s=outpostAt(pos[0],pos[2]);
 if(!s?.trail)return null;
 const released=campaignOn()&&stations[operation().site]===s&&operation().type==='ride';
 const release=released?1:fieldAction?.kind==='rack'?smooth(.25,1,fieldAction.t):0;
 return {x:s.x+10,z:s.z+39.25-release*.54,rack:true,release};
}
function drawBicycle(){
 if(!onGround()||swim)return;
 if(tumble?.bail)return;
 const b=tumble||(riding?{x:pos[0],z:pos[2]}:stationBicycle()||bicycleSite(townAt(pos[0],pos[2],100)));
 if(!b||Math.hypot(b.x-pos[0],b.z-pos[2])>160)return;
 if(!bikeModel)buildBike();
 const angle=tumble?tumble.yaw:riding?yaw:b.rack?Math.PI/2:.7,grade=tumble?tumble.grade:riding?ride.grade+ride.bobAngle+ride.tilt:0;
 const bank=tumble?lerp(tumble.bank,tumble.bank<0?-1.48:1.48,smooth(0,.43,tumble.time)):riding?ride.bank:0;
 const mix=(a,b,t)=>{if(!t)return a;const c=Math.cos(t),s=Math.sin(t);return [a[0]*c+b[0]*s,a[1]*c+b[1]*s,a[2]*c+b[2]*s];};
 const move=(p,d,k)=>p.map((v,i)=>v+d[i]*k);
 const right=[Math.cos(angle),0,-Math.sin(angle)],flat=[Math.sin(angle),0,Math.cos(angle)];
 const F=mix(flat,[0,1,0],grade),up=cross(F,right),U=mix(up,right,bank),R=cross(U,F);
 const origin=[b.x-currentCamera[0],(riding?ride.base:footGround(b.x,b.z))+(tumble?.27*Math.abs(Math.sin(bank)):riding?ride.lift+(ride.air?0:.65*Math.abs(Math.sin(ride.tilt))):0)-currentCamera[1],b.z-currentCamera[2]];
 const place=(m,p,r,u0,f,t=0)=>{
  gl.uniform3fv(u.shipR,r);gl.uniform3fv(u.shipU,mix(u0,f,t));gl.uniform3fv(u.shipF,mix(f,u0,-t));
  gl.uniform3fv(u.shipOffset,p);draw(m);
 };
 gl.uniform1f(u.shipMode,1);
 place(bikeModel,origin,R,U,F);
 const axle=move(origin,U,.34),spin=riding?bikeSpin:(b.release||0)*1.6;
 place(bikeWheel,move(axle,F,-.65),R,U,F,spin);
 place(bikeCrank,move(move(origin,U,.36),F,-.12),R,U,F,riding?ride.crank:.63);
 const steer=riding?ride.steer:0,fr=mix(R,F,-steer),ff=mix(F,R,steer);
 const pivot=move(axle,F,.48);
 place(bikeFork,pivot,fr,U,ff);
 place(bikeWheel,move(pivot,ff,.17),fr,U,ff,spin);
 gl.uniform1f(u.shipMode,0);
}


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
function updateNotice(label,now){
 notice.classList.toggle('bikeAlert',riding);
 if(!riding&&noticeWasBike){notice.textContent='';noticeKey='';}
 noticeWasBike=riding;
 // Movement changes the range every frame. Only a different prompt restarts the timer.
 const key=label.replace(/SHIP [0-9]+ M/,'SHIP');
 const pinned=!!flightError||!!flightWarning();
 if(key!==noticeKey){
  noticeKey=key;
  noticeExpires=now+3000;
  if(label){
   notice.style.transitionDuration='.14s';
   notice.style.opacity='1';
  }
 }
 if(!pinned&&(!label||now>=noticeExpires)&&notice.style.opacity==='1'){
  notice.style.transitionDuration='.85s';
  notice.style.opacity='0';
 }
 if(label&&notice.textContent!==label)notice.textContent=label;
}
// The first flight is optional. Follow-up expeditions use the existing journal
// and save with the same progression record as the upgrade they award.
// Location is a small independent record so continuous flight never rewrites the atlas.
const LOCATION_KEY='sunward.location.v1';
let continued=false,positionTimer=0,saveBackoff=0,locationFailed=false,atlasFailed=false;
const finitePoint=(v,n=3)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<1e12);
function saveLocation(){
 if(!begun||crashed||tumble||!finitePoint(pos))return;
 if(riding&&ride.air&&waterAt(pos[0],pos[2]))return;
 const berth=mode==='walk'?park:null;
 const record={p:pos,yaw,pitch,roll,mode,speed,cockpit,distance,berth,riding,shore:swim?.shore,
  wing:mode==='flight'?[air.alpha,air.separation,air.incidence,Number(air.stalled),air.spool,air.brake]:null,
  depart:guideDepart,land:mode==='landing'?landing:null,
  takeoff:mode==='takeoff'?launch:null,exit:landing?.exit,wind:[windX,windY,windZ,windClock]};
 try{localStorage.setItem(LOCATION_KEY,JSON.stringify(record));locationFailed=false;}
 catch(_){saveBackoff=30;locationFailed=true}
}
function forgetLocation(){
 continued=false;positionTimer=0;
 try{localStorage.removeItem(LOCATION_KEY)}catch(_){}
}
function loadLocation(){
 let s;
 try{s=JSON.parse(localStorage.getItem(LOCATION_KEY))}catch(_){return false}
 if(!s||!finitePoint(s.p)||!finitePoint([s.yaw,s.pitch,s.roll])||Math.abs(s.pitch)>Math.PI/2||Math.abs(s.roll)>1.55||!Number.isFinite(s.speed)||s.speed<0||s.speed>1e10)return false;
 if(!['flight','landing','landed','walk','takeoff'].includes(s.mode))return false;
 const p=s.p.slice(),[x,y,z]=p,b=s.berth,l=s.land,u=s.takeoff;
 const isParked=q=>!!q&&finitePoint(q.p)&&Number.isFinite(q.yaw);
 const exitOK=e=>e&&Number.isFinite(e.x)&&Number.isFinite(e.z);
 if(s.mode==='walk'&&(!isParked(b)||(s.shore&&!finitePoint(s.shore,2))))return false;
 if(s.mode==='landing'&&(!l||!finitePoint(l.start)||!exitOK(l.exit)||!l.profile||
   !['initialSpeed','initialPitch','initialRoll','x','y','z','t','heading','brakeTime','vx','vy','vz','brakeLift','stopX','stopY','stopZ','clearance','liftTime','alignTime','alignEnd'].every(k=>Number.isFinite(l[k])&&Math.abs(l[k])<1e12)||
   !['tilt','energy','power','pull'].every(k=>Number.isFinite(l.profile[k]))||l.t<0||l.brakeTime<=0||l.alignTime<=0||l.liftTime<=0||
   (l.finalY!==null&&(!Number.isFinite(l.finalY)||!Number.isFinite(l.descent)||l.descent<=0))))return false;
 if(s.mode==='takeoff'&&(!u||!finitePoint(u.p)||!Number.isFinite(u.lift)||!Number.isFinite(u.t)||u.t<0||u.t>5))return false;
 if(s.mode==='flight'&&y<flightSurface(x,z)+3)return false;
 pos=p;mode=s.mode;yaw=s.yaw;pitch=s.pitch;roll=s.roll;distance=Number.isFinite(s.distance)?s.distance:0;cockpit=s.cockpit===true;
 speed=mode==='flight'?clamp(s.speed,0,speedCap()):s.speed;target=speed;
 if(mode==='flight'){
  airReset();
  if(finitePoint(s.wing,6)){
   const [alpha,sep,inc,stall,spool,brake]=s.wing;
   air.alpha=clamp(alpha,-.32,.35);air.separation=clamp(sep,0,1);air.incidence=clamp(inc,-.24,.28);
   air.stalled=stall===1;air.spool=clamp(spool,0,1);air.brake=clamp(brake,0,1);
  }
 }
 if(finitePoint(s.wind,4))[windX,windY,windZ,windClock]=s.wind;
 if(mode==='landing')landing=l;
 if(mode==='takeoff')launch=u;
 if(mode==='walk'||mode==='landed'){
  const ship=mode==='walk'?b.p:p;
  landing={x:ship[0],y:ship[1],z:ship[2],exit:exitOK(s.exit)?s.exit:null};
  speed=0;roll=0;
  if(mode==='walk'){
   park=b;
   if(s.shore&&seaDepth(x,z)>2){swim={shore:s.shore};}
   else{
    const f=footGround(x,z);
    if(waterAt(x,z)||groundBlocked(x,z,true,f,false)){
     pos=b.p.slice();yaw=b.yaw;pitch=0;mode='landed';park=null;
    }else{
     pos[1]=f+1.72;
     if(s.riding&&(progress.bicycle||trailLoan())&&!houseAt(x,z))toggleBike();
    }
   }
  }
 }
 if(!campaignOn()&&s.depart&&progress.claimed.lumen&&mode!=='flight'){guideDepart=guideOn=true}
 continued=true;expDistancePos=null;prepareValley();refreshRoute();return true;
}
window.addEventListener('pagehide',saveLocation);
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveLocation()});

let begun=false,guideOn=!progress.claimed.lumen&&!shipMaxed(),guideDepart=false,guideTarget=null,guideText='',elapsedTour=0,lastPanel=0;
let routeAlertEnd=0,alertTime=0,goalTick=0;
const LUMEN={x:8000,z:8000},fieldTasks=[
 {id:'survey',name:'Beyond the valley',goal:'Chart 4 biomes',max:4,count:()=>Object.keys(expedition.biomes).length,perk:'steer'},
 {id:'recovery',name:'Lost signals',goal:'Salvage a landmark',max:1,count:()=>Number(Object.values(expedition.sites).some(s=>s.looted&&s.kind!=='town'&&s.kind!=='relic')),perk:'engine'},
 {id:'nightRide',name:'Night rider',goal:'Ride 2 km by bicycle',max:2000,count:()=>Math.floor(progress.trailMetres||0),perk:'light'}
];
try{guideOn=guideOn&&localStorage.getItem('flight.sunward.guide')!=='off'}catch(_){}
const bindText=id=>keyLabel(bindings[id].find(Boolean));
function refreshRoute(){
 const available=!(progress.claimed.lumen||shipMaxed())||guideDepart;
 if(!available||campaignOn())guideOn=false;
 $('routeSwitch').hidden=!available;
 $('routeSwitch').setAttribute('aria-pressed',String(guideOn));
 $('switchText').textContent=guideOn?'On':'Off';
 $('returnRoute').hidden=!begun;
 $('eyebrow').textContent=begun?'Flight paused':'Open world flight';
 $('startLabel').textContent=begun?'Resume':'Take flight';
 if(!begun&&campaignOn())$('opening').textContent=mission().name+' · '+operation().text;
 if(!begun&&continued){
  $('startLabel').textContent='Continue';
  $('returnRoute').hidden=false;
  $('opening').textContent='Resume in '+(lumenRange(pos[0],pos[2])<4000?'Lumen Valley':names[region(pos[0],pos[2])].toLowerCase())+' · '+(riding?'Bicycle':swim?'Diving':mode==='walk'?'On foot':mode);
 }else if(!begun&&!campaignOn())$('opening').innerHTML=available?'Fly the valley. Find the outpost.<br>Go wherever the horizon takes you.':'Your ship is ready. Pick a new horizon.';
}
function changeGuide(enabled){
 if(enabled&&campaignOn())trackCampaign(false);
 guideOn=enabled;
 if(!enabled)guideDepart=false;
 try{localStorage.setItem('flight.sunward.guide',enabled?'on':'off')}catch(_){}
 refreshRoute();if(!enabled)guidePanel('', '', null);
}
$('skipIntro').onclick=()=>changeGuide(false);
$('routeSwitch').onclick=()=>changeGuide(!guideOn);
$('returnRoute').onclick=()=>{reset(true);if(!progress.claimed.lumen&&!shipMaxed())changeGuide(true);start()};
function syncRecording(){
 document.body.classList.toggle('recording',recordingMode);
 if(recordingMode&&gain&&ac)targetAudio(gain.gain,0,.055);
}
function syncSession(){syncRecording();if(!active)saveLocation();
 document.body.classList.toggle('playing',active);
 menu.classList.toggle('inSession',begun);
 refreshRoute();
}
function toast(s){
 $('routeToast').textContent=s;$('routeToast').style.opacity='1';routeAlertEnd=performance.now()+4000;
}
function guidePanel(title,hint,point){
 guideTarget=point;
 if(guideText===title+'|'+hint)return;
 guideText=title+'|'+hint;
 $('guide').hidden=!title;
 $('hud').classList.toggle('guiding',!!title);
 $('stepLabel').textContent=title;
 // Key labels are rendered as text, even if a saved binding is malformed.
 const el=$('instruction');el.replaceChildren();
 for(const part of hint.split(/(\{\w+\})/g)){
  if(!part)continue;
  if(part[0]==='{'){const key=document.createElement('kbd');key.textContent=bindText(part.slice(1,-1));el.append(key)}
  else el.append(part);
 }
 $('skipIntro').textContent='Skip · '+bindText('dismiss');
}
function routeHint(){
 if(guideOn&&!guideDepart&&shipMaxed())refreshRoute();
 const d=townDist(LUMEN),slot=(n)=>'First flight  '+n+'/5';
 if(campaignOn()||!guideOn||riding||tumble||swim||photo||d>3600||(progress.claimed.lumen&&!guideDepart))return guidePanel('','',null);
 const outpost=[7988,211,8000];
 if(guideDepart){
  if(mode==='walk'&&park){
    const near=townDist({x:park.p[0],z:park.p[2]})<=30;
    return guidePanel(slot(5),near?'{board} Board your ship':'Return to your ship · '+headingText({x:park.p[0],z:park.p[2]}),park.p);
  }
  if(mode==='landed')return guidePanel(slot(5),'{land} Take off',null);
  if(mode==='takeoff'||mode==='flight'){
   guideDepart=false;changeGuide(false);toast('First flight complete  ·  '+bindText('journal')+'  Open the campaign');return;
  }
 }
 if(mode==='flight'){
  if(flightWarning())return guidePanel('','',outpost);
  const dist=d>1000?(d/1000).toFixed(1)+' km':Math.round(d)+' m';
  if(touchdownDistance(LUMEN)<=110&&pos[1]<2300){
    return guidePanel(slot(2)+'   ·   Lumen',approachIssue()||'{land} Land near the outpost',outpost);
  }
  const bearing=headingText(LUMEN);
  let hint=elapsedTour<5&&bearing==='STRAIGHT AHEAD'?'{turnLeft} {turnRight} Bank    {pitchUp} {pitchDown} Pitch':bearing==='STRAIGHT AHEAD'?'Stay on course for Lumen':bearing==='BEHIND'?'Turn back toward Lumen':('Turn '+bearing.toLowerCase()+' toward Lumen');
  if(speed<73&&!air.warning&&!air.stalled&&bearing==='STRAIGHT AHEAD')hint='{boost} Tap for thrust · Glide toward Lumen';
  if(pos[1]>=2300)hint='Descend toward Lumen, then {land} to land';
  return guidePanel(slot(1)+'   ·   '+dist,hint,outpost);
 }
 if(mode==='landing')return guidePanel(slot(2),'Landing…',null);
 if(mode==='landed')return guidePanel(slot(3),groundReady()?'{board} Step outside':'Preparing the landing site…',null);
 if(mode==='walk'){
  const cache={x:7988,z:8000},range=townDist(cache);
  if(range>380&&park)return guidePanel(slot(3),'Return to your ship to get closer',park.p);
  const hint=range<=2.6?(progress.engine<5?'{loot} Install engine upgrade':'{loot} Install steering upgrade'):range>11?'{forward} Walk to the amber case':'Move closer to the case';
  return guidePanel(slot(4)+'   ·   '+Math.ceil(range)+' m',hint,range<=2.6?null:[7988,203.35,8000]);
 }
 guidePanel('','',null);
}
function aimAt(camera,f,r,u0,aspect){
 const aim=guideTarget||campaignMark;
 const el=$('aim');
 if(!aim||!active||photo||(riding&&!campaignOn())||tumble){el.hidden=true;return}
 const rel=sub(aim,camera),depth=dot(rel,f);
 if(depth<=0){el.hidden=true;return}
 const x=50+50*viewFocal*dot(rel,r)/(depth*aspect),y=50-50*viewFocal*dot(rel,u0)/depth;
 el.hidden=x<3||x>97||y<15||y>88;
 if(!el.hidden){el.style.left=x.toFixed(2)+'%';el.style.top=y.toFixed(2)+'%'}
}
function landingCue(){
 const el=$('landCue'),d=townDist(LUMEN);
 const guided=guideOn&&!progress.claimed.lumen&&d<=3600;
 const visible=mode==='flight'&&!campaignOn()&&(guided||d<2100||(settlementTracking&&nearTown&&townDist(nearTown)<1800));
 const approach=$('approach');
 const outside=visible&&guided&&touchdownDistance(LUMEN)>110;
 approach.hidden=!outside;
 if(!approach.hidden)approach.textContent='Approach Lumen · Allow room to brake';
 el.hidden=!visible;
 if(!visible)return;
 const key=bindText('land');
 let line=key+'  ·  Land';
 let ready=true;
 if(outside){line='Approach Lumen · Allow room to brake';ready=false}
 else if(approachIssue()){line=approachIssue();ready=false}
 else if(guided?pos[1]>=2300:pos[1]-ground(pos[0],pos[2])>2500){line='Descend, then '+key+' to land';ready=false}
 else if(guided)line=key+'  ·  Land at Lumen';
 el.classList.toggle('ready',ready);
 if(el.textContent!==line)el.textContent=line;
}
function flightDisplay(t){
 if(!active||photo)return;
 if(routeAlertEnd&&performance.now()>routeAlertEnd){$('routeToast').style.opacity='0';routeAlertEnd=0}
 if(t-lastPanel<100)return;lastPanel=t;routeHint();landingCue();
 const loc=lumenRange(pos[0],pos[2])<4000?'Lumen Valley':names[region(pos[0],pos[2])].toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
 const compass=['N','NE','E','SE','S','SW','W','NW'],bearing=(yaw*180/Math.PI%360+360)%360;
 const dir=compass[Math.round(bearing/45)%8];
 const s=mode==='walk'&&!riding?Math.hypot(walkVX,walkVZ):riding?bikeSpeed:speed;
 const status=riding?'Bike':swim?'Depth':mode==='walk'?'On foot':mode==='landed'?'Parked':mode==='takeoff'?'Takeoff':mode==='landing'?'Landing':air.stalled?'Stall':held('brake')?'Brake':held('boost')?'Thrust':pitch<-.18?'Dive':pitch>.14?'Climb':'Glide';
 const left=swim?Math.round(-pos[1])+' m':(mode==='walk'&&!riding||mode==='landed')?Math.round(bearing)%360+'°':Math.round(s*3.6).toLocaleString();
 const label=swim||mode==='walk'&&!riding||mode==='landed'?status:status+' · km/h';
 const right=mode==='walk'&&park?Math.round(Math.hypot(pos[0]-park.p[0],pos[2]-park.p[2])).toLocaleString():Math.round(pos[1]).toLocaleString();
 const heading=Math.round(bearing)%360;
 setReadout('modeLabel',label);
 setReadout('speedValue',left);
 setReadout('heightLabel',mode==='walk'?'Ship · m':'Alt · m');
 setReadout('heightValue',right);
 const vertical=mode==='flight'?speed*Math.sin(pitch)+windY:0;
 setReadout('climb',vertical>6?'↗':vertical< -6?'↘':'');
 const compassEl=$('compass');
 setReadout('headingValue',dir+'  '+String(heading).padStart(3,'0')+'°');
 setReadout('regionName',loc);
 if(lastHeading!==heading){compassEl.style.setProperty?.('--bearing',(2-heading%10)+'px');lastHeading=heading}
 $('hud').classList.toggle('cabin',cockpit&&mode==='flight');
}
let lastHeading=-1;
function setReadout(id,value){
 const el=$(id);
 if(el&&el.textContent!==value)el.textContent=value;
}
function perkFor(q){
 if(q.perk==='light')return 'Long-range bike light';
 const other=q.perk==='steer'?'engine':'steer',k=progress[q.perk]<5?q.perk:progress[other]<5?other:null;
 return k==='engine'?'+1 acceleration':k==='steer'?'+1 turning':'Advanced airbrake';
}
function claimField(q){
 if(!fieldTasks.includes(q)||progress.badges[q.id]||q.count()<q.max)return;
 const perk=perkFor(q);
 if(perk==='+1 acceleration')progress.engine++;
 if(perk==='+1 turning')progress.steer++;
 progress.badges[q.id]=perk;
 townSearchKey='';saveProgress();saveExp();renderExp();updateTownHUD();
}
function fieldJournal(){campaignJournal();
 const host=$('objectives');host.replaceChildren();
 for(const q of fieldTasks){
  const card=document.createElement('section'),name=document.createElement('h4'),desc=document.createElement('p'),stamp=document.createElement('em'),btn=document.createElement('button');
  const n=Math.min(q.max,q.count()),owned=progress.badges[q.id];
  name.textContent=q.name;desc.textContent=q.goal;
  stamp.textContent=owned||perkFor(q);
  btn.textContent=owned?'Collected':n>=q.max?'Claim reward':q.max===2000?(n/1000).toFixed(2)+' / 2 km':n+' / '+q.max;
  btn.disabled=!!owned||n<q.max;btn.onclick=()=>claimField(q);
  card.append(name,desc,stamp,btn);host.append(card);
 }
}
function watchGoals(dt){
 if(!active||photo)return;
 elapsedTour+=dt;
 goalTick+=dt;if(goalTick<3||elapsedTour<4)return;goalTick=0;
 if(guideOn&&townDist(LUMEN)<3300&&!progress.claimed.lumen||riding||tumble||performance.now()<routeAlertEnd)return;
 for(const q of fieldTasks)if(!progress.badges[q.id]&&!progress.announced[q.id]&&q.count()>=q.max){
  progress.announced[q.id]=1;saveProgress();toast(q.name+'  ·  '+bindText('journal')+'  Claim reward');break;
 }
}
// The next interaction is the checkpoint. Payloads are derived from that
// checkpoint, so a reload cannot duplicate a delivery or lose a passenger.
const fieldChapters=['First Flight','Beyond the Valley','The Wilderness','Forgotten Worlds','The Last Expedition'];
const chapterStarts=[0,6,14,24,34];
function chapterOf(i){return chapterStarts.findLastIndex(start=>i>=start)}
const operationsBook=(()=>{
 const mission=(name,brief,...steps)=>({name,brief,steps});
 const touch=(site,point,text,load='',prop=point)=>({type:'touch',site,point,text,load,prop});
 const land=(site,load='',radius=110)=>({type:'land',site,load,radius,text:'Land at '+stations[site].name});
 const survey=(site,text,ceiling,radius,seconds,limit)=>({type:'scan',site,text,ceiling,radius,seconds,limit});
 const trail=(site,back=false)=>({site,type:'ride',back,text:back?'Return along the marked trail':'Follow the striped trail posts'});
 const align=(site,point,to,text)=>{
  const a=stations[site],b=stations[to];
  return {...touch(site,point,text),bearing:Math.atan2(b.x-a.x,b.z-a.z)};
 };
 const picture=(site,species)=>({type:'picture',site,text:'Photograph the '+species});
 const dive=(site,text,offset=0)=>({type:'dive',site,text,offset});
 return [
  mission('Trim check','The old mail route has gone quiet. Test the aircraft before taking it over. You can start anywhere.',
   {type:'power',text:'Fly above 430 km/h for 3 seconds'},
   {type:'trim',text:'Hold level flight for 5 seconds'}),
  mission('The dark strip','Sandstone has lost its approach lights. Find the striped runway, inspect it from the air and set down on the strip.',
   survey('mesa','Inspect the runway',720,1300,3,850),
   {...land('mesa'),strip:true}),
  mission('Ground power','Restore the runway circuit. The striped generator feeds the control cabinet beside the windsock.',
   touch('mesa','power','Start the generator'),touch('mesa','tower','Switch on runway lights')),
  mission('Broken transmission','The tower has picked up a distress signal by the floodplain. Keep a steady bank over the ridge while the receiver locks on.',
   survey('marsh','Triangulate the signal',950,1550,6,760),
   land('marsh')),
  mission('The missing courier','Read the flight log at the wreck. Follow the debris to the orange tent to the stranded pilot and walk back to your ship.',
   touch('marsh','wreck','Open the flight log'),touch('marsh','pilot','Help the courier'),
   {type:'escort',site:'marsh',text:'Board your ship with the courier'}),
  mission('A seat home','Fly the courier back to Sandstone. Keep the wings level for the last few seconds of the approach.',
   {type:'arrival',site:'mesa',load:'Courier',text:'Stabilise on approach'},
   land('mesa','Courier'),touch('mesa','dock','Check in the courier','Courier','book')),
  mission('Glass freight','Move a replacement lens from the loading platform to Aspen Exchange. Hard banks can loosen its straps. If the indicator turns amber, secure it again by your parked ship.',
   touch('mesa','dock','Load the lens','','glass'),land('aspen','Glass lens'),touch('aspen','dock','Unload the lens','Glass lens','deliverGlass')),
  mission('The exchange','The road to the north cabin is out. Check the freight board and borrow a bicycle from the rack. Loan bikes work locally without changing your permanent unlock.',
   touch('aspen','tower','Read the trail dispatch','','book'),touch('aspen','rack','Sign out a trail bike')),
  mission('Timber run','Ride through the numbered trail sequence. Take the timber crossing and collect the cabin radio at the far end.',
   trail('aspen'),touch('aspen','cabin','Collect the radio','','radio')),
  mission('Return post','Bring the radio down the trail in reverse. Connect it at the trading post to reach Cypress.',
   trail('aspen',true),touch('aspen','tower','Connect the radio','','deliverRadio')),
  mission('Special delivery','Cypress needs a portable beacon. Load the crate, then release it above the striped drop zone at low altitude. The chute will guide it in.',
   touch('aspen','dock','Load the beacon','','beacon'),
   {type:'drop',site:'delta',load:'Beacon',text:'Release the beacon'}),
  mission('Dead stick','Simulate an engine failure. Coast without thrust near Cypress for four seconds, land on the strip, then reset the breaker.',
   {type:'glide',site:'delta',text:'Glide without thrust'},
   {...land('delta'),strip:true},touch('delta','power','Reset the breaker')),
  mission('The last manifest','Take the river charts to the trading post. Confirm the route from the cockpit before descending.',
   touch('delta','dock','Load river charts','','chart'),
   {...survey('braid','Read the river markers',1200,2000,4,920),cockpit:true,load:'River charts'},
   land('braid','River charts'),touch('braid','dock','Deliver the charts','River charts','deliverChart')),
  mission('Light the line','Borrow the river bike and ride out to the relay. Start the transmitter, return across the boardwalk and send the all-clear.',
   touch('braid','rack','Take the relay battery','','battery'),trail('braid'),touch('braid','cabin','Power the relay','','relay'),
   trail('braid',true),touch('braid','tower','Send the all-clear')),
  mission('Into the Wild','River Post picked up a weak broadcast from Juniper. Inspect the ridge and collect the ranger’s forecast.',
   survey('pine','Locate the ranger mast',1100,1600,4,900),land('pine'),touch('pine','dock','Read the storm bulletin','','book')),
  mission('Eye of the Storm','The weather balloon is drifting above Thunderhead. Sample the outer band before taking a lower cockpit reading.',
   {...survey('storm','Track the drifting balloon',1400,1050,5,1000),balloon:true},
   {...survey('storm','Record pressure at the mast',580,1250,4,720),cockpit:true},land('storm'),touch('storm','power','Isolate the lightning rod')),
  mission('Wings of the Valley','An eagle circles south of the mast. Leave space between the lens and the bird.',
   picture('storm','eagle')),
  mission('The Broken Bridge','A washed-out crossing has cut off the upper road. Ride the timber trail to the bridge crew and bring the bike back.',
   land('pine'),touch('pine','rack','Collect the repair kit','','kit'),trail('pine'),touch('pine','cabin','Hand over the repair kit','','deliverKit'),trail('pine',true)),
  mission('White Silence','A team went silent on the snow ridge. Follow the intermittent signal in the cockpit, then look for orange pennants by the wreck.',
   {...survey('ice','Trace the emergency beacon',850,1400,5,820),cockpit:true,beacon:true},land('ice'),touch('ice','wreck','Recover the flight log','','chart'),touch('ice','pilot','Check the shelter roster','','book')),
  mission('Against the Wind','Red Bluff has one dry clearing and no time for a landing. Carry medicine down from the shelter and release it above the two flags.',
   touch('ice','pilot','Pack the medical case','','kit'),{type:'drop',site:'bluff',text:'Release the medical case',load:'Medicine'}),
  mission('Canyon Run','Scout the evacuation route north through the gorge. Enter at the southern marker and follow the valley in under 65 seconds. A timeout returns guidance to the start.',
   {site:'bluff',type:'race',text:'Fly north · 35–380 m above terrain · 65 s'}),
  mission('The Herd','Look for elk south of the grass strip. The rangers need a clear photograph before opening the pass.',
   land('meadow'),picture('meadow','elk')),
  mission('Above the Treeline','The ridge observatory lost its drive. Bring back the tracking motor and calibrate the lens.',
   touch('meadow','dock','Load the tracking motor','','motor'),land('peak','Motor'),touch('peak','power','Restore the drive','','deliverMotor'),{...touch('peak','lens','Align the brass telescope'),bearing:Math.PI}),
  mission('After the Storm','The lens caught a flare on the snow ridge. Collect the last climber and take them to Juniper.',
   land('ice'),touch('ice','pilot','Meet the climber'),{site:'ice',type:'escort',text:'Board with the climber'},land('pine','Courier'),touch('pine','dock','Sign the climber in','','book')),
  mission('A Forgotten Signal','A coastal transmitter is repeating the observatory pulse. Trace it to Lantern Bay.',
   {...survey('bay','Decode the coastal pulse',680,1550,5,800),cockpit:true},land('bay'),touch('bay','power','Start the hydrophone')),
  mission('Beneath the Surface','Walk north to the shore. Dive beside the marker and follow the orange recorder down. Return to shore with the dive control.',
   dive('bay','Retrieve the submerged recorder'),touch('bay','dock','Play the recording','','recorder')),
  mission('The Stone Archive','The recording names an abandoned archive. Read the two pillars from sunset to sunrise.',
   land('archive'),touch('archive','west','Trace the setting sun'),touch('archive','east','Copy the tide marks')),
  mission('Island Hopping','Follow the tide chart along the coast. Identify the two anchorages from the air.',
   survey('reef','Locate the old anchorage',530,1250,4,760),survey('wreck','Identify the salvage pier',470,1100,4,670),land('wreck')),
  mission('The Sunken Cargo','A survey vessel broke apart north of the pier. Dive to the wreck and salvage its cargo.',
   dive('wreck','Release the orange chart case'),touch('wreck','dock','Dry the charts','','book')),
  mission('Echoes of the Past','The ship’s crew took refuge at Salt House. Match their last ration entry to the inscription on the western pillar.',
   land('reef'),touch('reef','dock','Open the ration ledger','','book'),touch('reef','west','Read the departure date')),
  mission('The Hidden Passage','The surveyors carried their instruments inland. Borrow a bike to reach the pass and collect the missing eyepiece.',
   land('pass'),touch('pass','rack','Sign out a trail bike'),trail('pass'),touch('pass','cabin','Recover the eyepiece','','glass'),trail('pass',true)),
  mission('Celestial Alignment','Bring the eyepiece to the coastal telescope. Use the engraved bearing to find the expedition.',
   land('cape','Eyepiece'),touch('cape','lens','Fit the eyepiece'),touch('cape','power','Engage the star tracker')),
  mission('The Lost Expedition','A torn sail is visible off Lantern Bay. Search underwater for the expedition seal and compare it with the archive.',
   survey('bay','Find the torn sail',520,1200,3,650),land('bay'),dive('bay','Recover the seal from the stern',16),land('archive','Seal'),touch('archive','east','Match the expedition seal')),
  mission('The Vault','The tide vault has two locks. Face sunrise at the eastern pillar and sunset at the western one. When the shutters open, walk inside.',
   land('vault'),{...touch('vault','east','Set the dawn lock'),bearing:Math.PI/2},{...touch('vault','west','Set the dusk lock'),bearing:-Math.PI/2},touch('vault','vault','Enter the vault and recover the tide atlas')),
  mission('The Final Coordinates','The atlas has a second chart sewn into its spine. Take it outside and tune the vault radio to the weather crew at Thunderhead.',
   align('vault','tower','storm','Lock onto Thunderhead'),survey('storm','Trace the weather signal',690,1600,5,720),land('storm'),touch('storm','dock','Collect the weather log','','chart')),
  mission('Beyond the Storm','A break in the cloud leads south. Read the instruments from the cockpit, then carry the forecast to Windgap Saddle.',
   {...survey('storm','Record the cloud base',780,1500,5,720),cockpit:true},land('saddle','Weather log'),touch('saddle','tower','Relay the forecast to Sandstone')),
  mission('The Lost Passage','The keeper hid a chart in the trail shelter. Ride out from the rack and bring it back before leaving the pass.',
   touch('saddle','rack','Borrow a trail bike'),trail('saddle'),touch('saddle','cabin','Read the keeper’s chart','','book'),trail('saddle',true)),
  mission('Into the Abyss','The chart marks a submerged instrument room north of Starwatch Point. Swim between the shore lights and enter from the south.',
   land('cape','Keeper’s chart'),dive('cape','Recover the solar filter'),touch('cape','lens','Read the summit bearing through the filter')),
  mission('The Summit','Follow the bearing inland. Survey the ridge before landing at Sunrise Observatory and aim its telescope at Sandstone Field.',
   survey('summit','Survey the summit shelf',850,1500,5,720),land('summit','Solar filter'),touch('summit','power','Power the observatory'),align('summit','lens','mesa','Sight Sandstone Field')),
  mission('Sunward','Bring the finished atlas home. Fly a steady survey over the runway, land on the strip and send the route back to the summit.',
   survey('mesa','Chart the home strip',520,1200,4,650),{...land('mesa','Completed atlas'),strip:true},align('mesa','tower','summit','Transmit the expedition atlas'))

 ];
})();
// Derive chart history from completed operations, including old saves.
function chartedStations(){
 const known=new Set();
 for(let i=0;i<=routeState.index&&i<operationsBook.length;i++){
  const steps=operationsBook[i].steps;
  const count=i===routeState.index?routeState.step:steps.length;
  for(let j=0;j<count;j++)if(steps[j].site)known.add(stations[steps[j].site]);
 }
 return known;
}
function fieldClue(job){
 if(job.site==='ice'&&job.point==='pilot')return 'The last name on the roster is circled. One climber stayed behind to keep the rescue lamp lit.';
 if(job.site==='bay'&&job.point==='dock')return 'The hydrophone caught a repeating sequence. Three low knocks, then five high ones. The same pattern appears on the inland pillars.';
 if(job.site==='archive'&&job.point==='east')return 'Three notches face sunset. Five face dawn. Together they mark the safe tide for a coastal crossing.';
 if(job.site==='reef'&&job.point==='west')return 'The final ledger entry is a bicycle loan. The crew took the pass with the telescope eyepiece.';
 if(job.site==='cape'&&job.point==='power')return 'The last engraved bearing points back to Lantern Bay. Search east of the listening room.';
 if(job.point==='vault')return 'Beyond the shutters, the brass table holds the crew’s tide atlas. Its shallows and anchorages are still legible.';
 return '';
}
function readCampaign(data){
 const index=Number.isInteger(data?.index)&&data.index>=0&&data.index<=operationsBook.length?data.index:0;
 const m=operationsBook[index];
 const step=Number.isInteger(data?.step)&&m?.steps[data.step]?data.step:0;
 const job=m?.steps[step],length=job?.type==='ride'?stations[job.site].trail.length:0;
 const post=Number.isInteger(data?.post)&&data.post>=0&&data.post<length?data.post:0;
 return {index,step,post,active:!!m&&data?.active===true,loose:job?.load==='Glass lens'&&!!data?.loose};
}
const courierPath=[];
let campaignMark=null;
let routeState=readCampaign(expedition.campaign);
let holdSeconds=0,routeClock=0,routeHudTime=-1,fallingCrate=null,roughTime=0;
// A replay borrows the original mission without changing the saved checkpoint.
const gorgeIndex=operationsBook.findIndex(m=>m.steps[0].type==='race');
let replayingGorge=false;
function mission(){return operationsBook[replayingGorge?gorgeIndex:routeState.index]}
function operation(){return mission()?.steps[replayingGorge?0:routeState.step]}
function campaignOn(){return replayingGorge||routeState.active&&!!operation()}
function resetCampaign(){
 fieldAction=cacheMotion=null;
 replayingGorge=false;
 resetGorge();
 $('missionText').classList.remove('loose');
 courierPath.length=0;routeState=readCampaign(null);holdSeconds=roughTime=0;fallingCrate=null;
}
function saveRoute(line){
 expedition.campaign=routeState;
 routeHudTime=-1;campaignMark=null;
 saveExp();saveLocation();
 if(line)toast(line);
}
function trackCampaign(on){
 fieldAction=null;
 replayingGorge=false;
 resetGorge();
 if(on){

  if(guideOn)changeGuide(false);
 }
 routeState.active=on&&!!operation();
 holdSeconds=roughTime=0;$('missionText').classList.remove('loose');$('missionText').textContent='';
 saveRoute('');
}
function advanceRoute(){
 const previous=mission();
 holdSeconds=roughTime=routeState.post=0;routeState.loose=false;
 if(++routeState.step<previous.steps.length){saveRoute(operation().text);return}
 routeState.index++;routeState.step=0;
 if(!mission())routeState.active=false;
 $('missionText').textContent='';
 saveRoute(routeState.index===6?'First Flight complete · Airbrakes improved':
  routeState.index===14?'Beyond the Valley complete · Landing jets improved':
  routeState.index===24?'The Wilderness complete':routeState.index===34?'Forgotten Worlds complete · The Last Expedition':
  !mission()?'The Last Expedition complete · Atlas transmitted':
  previous.name+' complete · '+mission().name);
}
function trailLoan(){
 if(!campaignOn())return false;
 const job=operation(),s=stations[job.site];
 return !!s?.trail&&(job.type==='ride'||job.point==='cabin'||job.point==='tower'&&routeState.index!==7)&&
  Math.hypot(s.x-pos[0],s.z-pos[2])<850;
}
const fieldPoints={west:[-20,-29],east:[20,-29],vault:[0,-47],lens:[0,-29],tower:[-30,34],dock:[28,36],rack:[10,39],power:[-54,32],pilot:[36,34],wreck:[-34,29]};
function fieldPoint(s,point){
 if(point==='cabin'){
  const [x,y,z]=s.trail.at(-1);
  return [s.x+x,s.y+y+1.4,s.z+z+5];
 }
 const [x,z]=fieldPoints[point];
 return [s.x+x,s.y+1.4,s.z+z];
}
function trailPoint(job){
 const s=stations[job.site],points=s.trail;
 const [x,y,z]=points[job.back?points.length-1-routeState.post:routeState.post];
 return [s.x+x,s.y+y+1.5,s.z+z];
}
function campaignTarget(job=operation()){
 if(!job)return null;
 if(job.type==='escort'&&park)return park.p.slice();
 const s=stations[job.site];if(!s)return null;
 if(job.balloon)return balloonPosition();
 if(job.type==='race')return gorgeTarget();
 if(job.type==='picture')return specimen(s);
 if(job.type==='dive')return salvagePoint(s,job.offset);
 if(job.type==='touch')return fieldPoint(s,job.point);
 if(job.type==='ride')return trailPoint(job);
 return [s.x,s.y+(job.type==='land'?4:job.type==='drop'?240:400),s.z];
}
function localDistance(p){return Math.hypot(pos[0]-p[0],pos[2]-p[2])}
function allowsFootArrival(job){
 // Passengers and runway drills require the aircraft itself.
 return job.type==='land'&&!job.strip&&job.load!=='Courier';
}
function jobPosition(job){
 const s=stations[job.site];
 if(job.type==='dive'&&mode==='walk'&&!swim&&townDist(s)<900)return [s.x,height(s.x,s.z+99)+1,s.z+99];
 if(['picture','dive'].includes(job.type)&&townDist(s)<900)return campaignTarget(job);
 if(routeState.loose&&mode==='walk'&&park)return bucklePoint();
 if(mode==='walk'&&park&&allowsFootArrival(job))return [s.x,s.y+1.4,s.z];
 if(mode==='walk'&&park&&(job.type!=='touch'&&job.type!=='ride'||s&&townDist(s)>900))return park.p.slice();
 if(mode==='flight'&&['touch','ride','escort'].includes(job.type))return [s.x,s.y+5,s.z];
 return campaignTarget(job);
}
function onStrip(s){
 return Math.abs(pos[0]-s.x)<148&&Math.abs(pos[2]-s.z)<19;
}
function mayDrop(s){
 return mode==='flight'&&townDist(s)<=580&&pos[1]-s.y>=95&&pos[1]-s.y<=450&&speed<=215&&Math.abs(roll)<.45;
}
function nearFieldPoint(job){
 const p=campaignTarget(job);
 return mode==='walk'&&!riding&&!swim&&!tumble&&localDistance(p)<=4.5&&Math.abs(pos[1]-p[1])<4;
}
function radioError(){
 const s=stations[operation().site],to=routeState.index===2?stations.marsh:routeState.index===7?s.trail.at(-1):routeState.index===9?stations.delta:stations.mesa;
 const dx=Array.isArray(to)?to[0]:to.x-s.x,dz=Array.isArray(to)?to[2]:to.z-s.z;
 const delta=(operation().bearing??Math.atan2(dx,dz))-yaw;
 return Math.round(Math.atan2(Math.sin(delta),Math.cos(delta))*180/Math.PI);
}
function readyToRecover(p){
 return localDistance(p)<2.8&&Math.abs(pos[1]-p[1])<1.7&&!wreckBlocked(...pos);
}
function campaignAction(){
 if(!campaignOn()||photo||tumble)return false;
 if(fieldAction)return true;
 const job=operation(),s=stations[job.site];
 if(routeState.loose&&mode==='walk'&&!riding&&!swim&&park&&localDistance(bucklePoint())<6){
  return startFieldAction(job,'strap');
 }
 if(job.type==='dive'&&swim){
  const p=campaignTarget(job);
  if(readyToRecover(p))startFieldAction(job,'salvage');
  else msg('Move closer to the orange case');
  return true;
 }
 if(job.type==='drop'&&mode==='flight'){
  if(!mayDrop(s)){msg('Level out · 95–450 m above the strip · Below 774 km/h');return true}
  fallingCrate={start:pos.slice(),s,t:0};advanceRoute();return true;
 }
 if(job.type!=='touch'||!nearFieldPoint(job))return false;
 if(job.bearing!==undefined&&Math.abs(radioError())>12){msg('Turn to align the instrument');return true}
 if(job.point==='tower'&&Math.abs(radioError())>12){msg('Turn toward the signal to lock the radio');return true}
 if(routeState.loose){msg('Secure the lens beside your ship first');return true}
 return startFieldAction(job,job.prop);
}
function flightCondition(job,s){
 switch(job.type){
  case 'power':return speed*3.6>=430;
  case 'trim':return Math.abs(roll)<.24&&Math.abs(pitch)<.105&&speed>65;
  case 'scan':return (job.balloon?localDistance(balloonPosition()):townDist(s))<job.radius&&pos[1]-s.y>70&&pos[1]-s.y<job.ceiling&&
   speed*3.6<=job.limit&&Math.abs(roll)<.55&&(!job.cockpit||cockpit);
  case 'arrival':return townDist(s)<4000&&Math.abs(roll)<.25&&speed<210&&pos[1]-s.y<1450;
  case 'glide':return townDist(s)<5200&&!held('boost')&&air.spool<.25;
  default:return false;
 }
}
function holdTime(job){return job.seconds||({trim:5,power:3,arrival:3,glide:4})[job.type]||0}
function campaignTick(dt){
 if(!active||photo)return;
 routeClock+=dt;
 if(cacheMotion)stepCacheMotion(dt);
 const elk=stations.meadow;
 const near=mode==='walk'&&Math.hypot(pos[0]-elk.x,pos[2]-elk.z+38)<12;
 elkRetreat+=((near?9:0)-elkRetreat)*(1-Math.exp(-dt*(near?1:.13)));
 if(fallingCrate&&(fallingCrate.t+=dt)>9)fallingCrate=null;
 if(fieldAction){stepFieldAction(dt);return}
 if(!campaignOn()||tumble)return;
 const job=operation(),s=stations[job.site];
 if(job.type==='race'){flyGorge(dt);return}
 if(job.load==='Glass lens'&&mode==='flight'&&!routeState.loose){
  roughTime=Math.abs(roll)>1.05||Math.abs(air.load)>3.8?roughTime+dt:Math.max(0,roughTime-dt);
  if(roughTime>1.2){routeState.loose=true;saveRoute('Straps loose · Secure by your ship after landing')}
 }
 if(job.type==='land'){
  const parked=mode==='landed'&&(job.strip?onStrip(s):townDist(s)<job.radius);
  const walked=mode==='walk'&&park&&allowsFootArrival(job)&&!swim&&!riding&&!routeState.loose&&
   townDist(s)<job.radius&&Math.abs(pos[1]-s.y)<12;
  if(parked||walked)advanceRoute();
  return;
 }
 if(job.type==='ride'&&mode==='walk'&&riding){
  const p=trailPoint(job);
  if(localDistance(p)<7&&Math.abs(pos[1]-p[1])<8){
   if(++routeState.post===s.trail.length)advanceRoute();
   else saveRoute('');
  }
  return;
 }
 if(job.type==='escort'){
  if(mode==='walk'&&townDist(s)<900){
   // Follow the route the player actually walked around the wreck.
   const last=courierPath.at(-1);
   if(!last||localDistance(last)>.55)courierPath.push([pos[0],pos[1]-1.72-jumpHeight,pos[2]]);
   if(courierPath.length>6)courierPath.shift();
  }
  if(mode==='landed'&&townDist(s)<900)advanceRoute();
  return;
 }
 const goal=holdTime(job);
 if(!goal)return;
 const steady=mode==='flight'&&!air.stalled&&flightCondition(job,s);
 holdSeconds=steady?holdSeconds+dt:Math.max(0,holdSeconds-dt*1.7);
 if(holdSeconds>=goal)advanceRoute();
}

// A timed run is one checkpoint. Reloading or leaving flight restarts the clock.
const gorgeLine=[[145400,-210000],[145650,-209250],[145820,-208750],
 [145810,-208250],[145990,-207500],[146140,-206750],[146250,-206000]];
let gorgeLeg=0,gorgeTime=0;
function resetGorge(){gorgeLeg=gorgeTime=0}
function gorgeTarget(){
 const [x,z]=gorgeLine[gorgeLeg];
 return [x,height(x,z)+210,z];
}
function flyGorge(dt){
 if(mode!=='flight'){resetGorge();return}
 if(gorgeLeg&&(gorgeTime+=dt)>65){resetGorge();msg('Time expired · Return to the south entrance');return}
 const [x,z]=gorgeLine[gorgeLeg];
 if(Math.abs(pos[2]+208000)>2400||Math.abs(pos[0]-145800)>1500){
  if(gorgeLeg)resetGorge();
  return;
 }
 const clearance=pos[1]-height(pos[0],pos[2]);
 // Keep the run in the valley between the turns, including the long straights.
 if(gorgeLeg){
  const [ax,az]=gorgeLine[gorgeLeg-1];
  const center=lerp(ax,x,sat((pos[2]-az)/(z-az)));
  if(Math.abs(pos[0]-center)>450||clearance>420||clearance<25||pos[2]<az-400||pos[2]>z+350){
   resetGorge();msg('Outside the course · Return to the south entrance');return;
  }
 }
 if(Math.hypot(pos[0]-x,pos[2]-z)>245||clearance<35||clearance>380||air.stalled||Math.cos(yaw)<=0)return;
 if(++gorgeLeg<gorgeLine.length)return;
 const elapsed=gorgeTime;
 const best=expedition.stats.gorgeBest;
 if(!best||elapsed<best)expedition.stats.gorgeBest=elapsed;
 resetGorge();
 if(replayingGorge)trackCampaign(false);else advanceRoute();
 msg('South Gorge · '+elapsed.toFixed(1)+' s · Best '+expedition.stats.gorgeBest.toFixed(1)+' s');
}
function balloonPosition(){
 const s=stations.storm;
 return [s.x+550*Math.sin(routeClock*.05),s.y+850+45*Math.sin(routeClock*.13),s.z+420*Math.cos(routeClock*.04)];
}
let elkRetreat=0;
function specimen(s){
 const bird=s.species==='eagle',a=routeClock*(bird?.45:.12);
 return [s.x+Math.sin(a)*(bird?12:4),s.y+(bird?12:1),s.z-38+Math.cos(a)*(bird?10:4)-(bird?0:elkRetreat)];
}
// Only animals submitted for the captured frame are eligible. Test the
// line of sight on shutter press, outside the regular simulation loop.
let framedAnimal=null;
function frameAnimal(kind,x,y,z){
 const [px,py,pz]=photo.p;
 const dx=x-px,dy=y+(kind==='elk'?1:0)-py,dz=z-pz;
 const d=Math.hypot(dx,dy,dz);
 if(d<8||d>45)return;
 const flat=Math.cos(photo.pitch);
 const alignment=(dx*Math.sin(photo.yaw)*flat+dy*Math.sin(photo.pitch)+dz*Math.cos(photo.yaw)*flat)/d;
 if(alignment<=.994||alignment<=(framedAnimal?.alignment??0))return;
 for(let j=1;j<d-.5;j+=.65){
  const u=j/d,a=px+dx*u,b=py+dy*u,c=pz+dz*u;
  if(b<=height(a,c)||stationBlocked(a,c,b,.05))return;
 }
 framedAnimal={kind,alignment,range:Math.round(d),biome:region(x,z)};
}
function recordSpecimen(){
 if(!photo)return;
 const job=campaignOn()&&operation().type==='picture'?operation():null;
 const a=framedAnimal;
 if(a){
  expedition.album[a.kind]={range:a.range,biome:a.biome};
  saveExp();
 }
 if(!job){
  if(a)$('photoHelp').textContent=a.kind.toUpperCase()+' · Journal updated · '+bindText('photo')+' to exit';
  return;
 }
 const s=stations[job.site];
 if(mode==='walk'&&townDist(s)<150&&a?.kind===s.species){
  advanceRoute();$('photoHelp').textContent='Survey recorded · '+bindText('photo')+' to exit';
 }else $('photoHelp').textContent='Stand near the field · Centre the '+s.species+' from 8–45 m · '+bindText('capture')+' to retry';
}
function salvagePoint(s,offset){
 const x=s.x+offset,z=s.z+170;
 return [x,naturalHeight(x,z)+1.3,z];
}
// One set of local boxes supplies the mesh and the solid volumes. Underwater
// structures use absolute depth, converted here to the same station frame.
const siteStone=[.64,.57,.42],siteDark=[.14,.21,.23],siteGold=[.95,.61,.19],
 siteGreen=[.08,.41,.39],siteWood=[.43,.26,.15],siteSnow=[.89,.91,.85];
// Site features are initialized in the save/geometry VM as well as the
// renderer, so keep these surface colors plain here; trim uses existing tags.
function siteTint(c,f){return c.map(v=>Math.min(.999,v*f));}
function siteSurface(tag,c){return [tag+c[0],c[1],c[2]];}
function siteState(s){
 if(s===stations.vault)return routeState.index>33||routeState.index===33&&routeState.step>=3?1:0;
 if(s===stations.bay)return Number(pastStep(25,0))+2*Number(pastStep(32,2));
 if(s===stations.cape)return Number(pastStep(37,1));
 if(s===stations.wreck)return Number(pastStep(28,0));
 return 0;
}
function pastStep(index,step){
 return routeState.index>index||routeState.index===index&&routeState.step>step;
}
function siteBox(s,x,y,z,w,h,d,color,options={}){
 (s.features??=[]).push({x,y,z,w,h,d,color,...options});
}
function drawFeatures(s,box,detail,submerged){
 const state=siteState(s);
 for(const b of s.features){
  if(b.hide&&(b.wet||s===stations.vault))continue; // Draw movable parts separately.
  if(!!b.wet!==submerged||(b.hide&state)||b.trim&&!detail)continue;
  box(b.x,b.y,b.z,b.w,b.h,b.d,b.color);
 }
}
function featureHit(s,x,z,bottom,pad,swimming=false){
 const state=siteState(s);
 for(const b of s.features){
  if(b.trim||!!b.wet!==swimming||b.hide&state)continue;
  if(Math.abs(x-b.x)>=b.w+pad||Math.abs(z-b.z)>=b.d+pad)continue;
  const base=s.y+b.y;
  if(swimming){
   if(bottom+pad>base&&bottom-pad<base+b.h)return true;
  }else if(bottom<base+b.h&&(!b.overhead||bottom+2.7>base||pad>=3))return true;
 }
 return false;
}
function wreckBlocked(x,y,z){
 const s=outpostAt(x,z);
 return !!s?.sea&&featureHit(s,x-s.x,z-s.z,y,.32,true);
}
function buildVault(s){
 const add=(...args)=>siteBox(s,...args);
 // Porch, paired shutters and a covered reading room, open after both locks.
 add(0,0,-33,2,5,.48,siteGreen,{hide:1});
 add(0,1.3,-32.44,.42,.85,.1,siteGold,{hide:1});
 for(const k of [-1,1]){
  add(k*6,0,-42,.65,6,9,siteStone);
  add(k*4,0,-33,2,5,.75,siteStone);
  for(let j=0;j<4;j++){
   add(k*4.65,0,-36-j*4,.55,5.5,.55,siteDark);
   add(k*4.65,4.65,-36-j*4,.7,.28,.7,siteGold,{overhead:true});
  }
  add(k*3.1,4.9,-42,3,1.3,9,siteStone,{overhead:true});
 }
 add(0,0,-51,6,6,.7,siteStone);
 add(0,0,-48,1.3,1.1,.75,siteDark);
 add(0,1.1,-48,1.2,.14,.7,siteGold);
 for(let j=-3;j<=3;j++)add(j*.28,1.24,-48,.08,.035,.43,siteGreen,{trim:true});
}
function buildSalvage(s,offset){
 const b=salvagePoint(s,offset)[1]-s.y-1.3;
 const add=(x,y,z,w,h,d,color,options)=>siteBox(s,offset+x,b+y,170+z,w,h,d,color,{wet:true,...options});
 // Open bow to the south. A submerged listening room and a ribbed cargo hold.
 const lab=s!==stations.wreck&&!offset;
 for(const k of [-1,1]){
  for(let j=-3;j<=3;j++){
   add(k*3,-1,j*1.6,.22,4.8,.19,lab?siteGreen:siteWood);
   if(!lab)add(k*2.55,3.45,j*1.6,.68,.22,.23,siteDark);
  }
  add(k*3,-1,0,.18,2.3,5,siteDark);
  add(k*3,3.4,0,.22,.28,5,siteGold);
  add(k*2.3,-1,-5,.65,4.6,.23,siteDark);
  for(let j=0;j<12;j++){
   const x=k*(4.5+2*Math.sin(j*7)),z=j-6;
   const floor=naturalHeight(s.x+offset+x,s.z+170+z)-s.y-b;
   add(x,floor-.28,z,.065,.7+(j%5)*.3,.09,j%2?siteGreen:[.19,.39,.22],{trim:true});
  }
 }
 if(lab){
  add(0,3.6,0,3.3,.25,5.3,siteGreen);
  add(0,-1,5,3,4.6,.3,siteDark);
  for(let j=-2;j<=2;j++)add(j,1.8,4.62,.39,.72,.12,siteGold);
 }else{
  add(0,-1,4.6,.24,10,.24,siteWood);
  add(0,5,4.6,2,.18,.16,siteWood);
  for(let i=0;i<4;i++)add(.3+i*.3,3.6+i*.3,4.6,.16,1.4-i*.3,.06,siteSnow);
 }
 const hide=offset?2:1;
 add(0,-.7,0,.95,1.15,.86,siteDark);
 add(0,.45,0,.8,1.28,.65,[.99,.33,.07],{hide});
 // Sealed instrument panel, latches, lifting handle and signal lamps.
 const hardware={hide,trim:true};
 for(const k of [-1,1]){
  add(0,1.06+k*.51,0,.84,.09,.68,siteDark,hardware);
  add(k*.52,1.38,-.72,.105,.19,.04,siteStone,hardware);
  add(k*.29,1.73,0,.05,.18,.08,siteDark,hardware);
 }
 add(0,1.88,0,.34,.08,.08,siteDark,hardware);
 add(0,.82,-.67,.37,.47,.04,siteDark,hardware);
 add(0,.88,-.72,.3,.34,.02,siteGreen,hardware);
 for(let i=-2;i<=2;i++)add(.103*i,.92,-.75,.024,.12+.12*Math.cos(i),.013,siteSnow,hardware);
 for(let j=0;j<4;j++)add(.15*j-.24,1.35,-.66,.038,.078,.025,j===3?siteGold:siteSnow,hardware);
 for(const k of [-1,1])add(k*.52,.43,0,.065,1.34,.69,siteGold,{hide});
}
function buildTrailLandmarks(s){
 const pass=s===stations.pass;
 for(const j of [2,4,6]){
  const [x,y,z]=s.trail[j];
  // A broad opening across the east-west switchbacks.
  for(const k of [-1,1]){
   siteBox(s,x,y-4,z+12*k,1.2,10,1.25,pass?siteSurface(26,siteStone):siteSurface(18,siteWood));
   for(let band=0;band<2;band++)siteBox(s,x,y-.4+band*4.25,z+12*k,1.205,.19,1.255,pass?siteDark:siteGold,{trim:true});
   siteBox(s,x,y+5,z+k*10,1.4,1.3,2.7,siteDark,{overhead:true});
  }
  siteBox(s,x,y+6,z,1.35,1.45,13.5,pass?siteSurface(26,siteStone):siteSurface(18,siteWood),{overhead:true});
 }
 if(!pass){
  for(const k of [-1,1]){
   for(let i=0;i<6;i++){
    const x=40+i*1.7;
    siteBox(s,x,-1,-33+k*3,.65,2.4,.3,siteWood);
    siteBox(s,x,1.4,-33+k*3,.66,.22,.3,siteGold);
    if(k===1)siteBox(s,x,.09,-33,.78,.27,3,siteWood);
   }
  }
 }
}
buildVault(stations.vault);
buildSalvage(stations.cape,0);
buildSalvage(stations.bay,0);
buildSalvage(stations.bay,16);
buildSalvage(stations.wreck,0);
buildTrailLandmarks(stations.pass);
buildTrailLandmarks(stations.saddle);
buildTrailLandmarks(stations.pine);

// Tether-free sonde. Its mesh and the flight instrument share the same drift.
let sondeMesh=null;
function drawBalloon(camera){
 const p=balloonPosition();
 if(Math.abs(camera[0]-p[0])>7500||Math.abs(camera[2]-p[2])>7500)return;
 if(!sondeMesh){
  const arr=[],{column,block}=geometryBuilder(arr);
  const radii=[1,5,8,9,8.5,6.5,0];
  for(let i=0;i<6;i++)column(0,-11+i*3.5,0,radii[i],3.5,radii[i+1],i%2?siteSnow:siteGold,14);
  column(0,-17,0,.15,6,.15,siteDark);
  block(0,-19,0,1.15,2,1.15,siteGreen);
  sondeMesh=mesh(arr);
 }
 gl.uniform3fv(u.shipR,[1,0,0]);gl.uniform3fv(u.shipU,[0,1,0]);gl.uniform3fv(u.shipF,[0,0,1]);
 gl.uniform3fv(u.shipOffset,sub(p,camera));
 gl.uniform1f(u.shipMode,1);draw(sondeMesh);gl.uniform1f(u.shipMode,0);
}

// Each station has a silhouette visible on a low approach.
function fieldLandmarks(){
 const pine=stations.pine;
 for(const x of [-49,-43])for(const z of [-41,-35])siteBox(pine,x,-1,z,.35,15,.35,siteWood);
 siteBox(pine,-46,13,-38,4.5,.65,4.5,siteWood,{overhead:true});
 siteBox(pine,-46,13.65,-38,3.5,3,3.5,siteGreen,{overhead:true});
 siteBox(pine,-46,15,-38,3.55,1.1,3.55,siteGold,{overhead:true});
 siteBox(pine,-46,16.6,-38,4.4,.6,4.4,siteDark,{overhead:true});
 const ice=stations.ice;
 for(let j=0;j<5;j++){
  const x=-27+j*14;
  siteBox(ice,x,-.2,44,.16,3,.16,siteDark);
  siteBox(ice,x+.8,2,44,.76,.72,.07,siteGold,{trim:true});
 }
 for(const [s,roof,wall,accent] of [
   [stations.peak,[.65,.68,.68],[.25,.34,.38],[.41,.63,.64]],
   [stations.cape,[.38,.56,.55],[.22,.41,.43],[.75,.64,.40]],
   [stations.summit,[.78,.79,.72],[.39,.39,.36],[.65,.39,.23]]
  ]){
  // Distinct painted observatory shells, built over exactly the old boxes.
  // Thin exterior trim is decorative and never participates in collisions.
  for(let j=0;j<7;j++){
   const r=Math.sqrt(49-j*j);
   siteBox(s,39,4+j,-36,r,1,r,siteSurface(16,siteTint(roof,j%2?.92:1.04)));
  }
  siteBox(s,39,-1,-36,7,5,7,siteSurface(14,wall));
  siteBox(s,39,4,-29,1.1,5,.18,accent);
  siteBox(s,39,7,-27,1,1.7,3,siteDark);
  for(const side of [-1,1]){
   siteBox(s,39,3.52,-36+side*7.01,6.97,.24,.025,accent,{trim:true});
   for(const j of [-1,1])siteBox(s,39+j*4,.7,-36+side*7.018,1.32,1.72,.026,siteDark,{trim:true});
   siteBox(s,39+side*7.012,.92,-36,.026,1.47,4.3,siteSurface(24,[.25,.39,.43]),{trim:true});
   for(let j=-2;j<=2;j++)siteBox(s,39+side*7.04,.92,-36+j*1.65,.022,1.47,.045,accent,{trim:true});
  }
 }
 for(const s of [stations.bay,stations.wreck]){
  // The torn sail breaks the surface directly above the wreck's mast.
  const mast=s===stations.bay?16:0;
  siteBox(s,mast,-s.y-1,174.6,.25,12,.25,siteWood);
  siteBox(s,mast,-s.y+9.5,174.6,4.3,.15,.15,siteDark);
  for(let j=0;j<6;j++){
   const low=2+j*.85+(j===2?1.7:0);
   siteBox(s,mast+.55+j*.62,-s.y+low,174.6,.31,9.5-low,.09,j===4?siteGold:siteSnow);
  }
 }
 for(const s of stationList.filter(s=>s.sea)){
  // Shore beacons leave an unobstructed lane north from the apron.
  for(const x of [-6,6]){
   const y=height(s.x+x,s.z+94)-s.y;
   siteBox(s,x,y-1,94,.2,4,.2,siteDark);
   siteBox(s,x,y+2.9,94,.38,.7,.38,siteGold);
  }
 }
 for(const s of [stations.bluff,stations.meadow]){
  for(const k of [-1,1]){
   siteBox(s,k*39,-.3,0,.14,5,.14,siteWood);
   siteBox(s,k*39+.87,3,0,.86,1.52,.07,s===stations.bluff?siteGold:siteGreen,{trim:true});
  }
 }
 const storm=stations.storm;
 for(let j=-2;j<=2;j++){
  siteBox(storm,-43+j*2,4,39,.98,1+Math.abs(j),2,siteSnow);
 }
 siteBox(storm,-43,-1,39,.9,6,.9,siteDark);
 siteBox(storm,-43,5,39,.17,4,.17,siteGold);
}
fieldLandmarks();

// Telescope barrel and brass fittings share a tilted axis. A wide iron
// collar supports the eyepiece, with the objective pointing uphill.
function fieldTelescope(box,pole,quad,y,detail){
 const brass=[.84,.53,.18],blue=[.07,.23,.27],rim=[.52,.33,.12];
 pole(0,-.2,-33,2.95,.6,siteDark,2.7);
 pole(0,.4,-33,1.9,.26,brass,1.65);
 pole(0,.65,-33,1.45,1.5,blue,.76);
 for(const k of [-1,1]){
  box(k*1.05,1.3,-33,.18,2.4,.52,siteDark);
  box(k*1.05,1.74,-32.46,.12,1.75,.035,brass);
 }
 pole(0,1.9,-33,1.53,.3,rim);
 pole(0,2.2,-33,.58,.9,siteDark);
 if(detail)drawScopeBase(box);
 else scopeTube(quad,y,-33,10);
}
function scopeTube(quad,y,z,n){
 const brass=[.84,.53,.18],blue=[.07,.23,.27],rim=[.52,.33,.12];
 function end(t,r,j){
  const a=2*Math.PI*j/n,u=Math.sin(a)*r;
  return [Math.cos(a)*r,y+3.55+.6*t+.8*u,z-.8*t+.6*u];
 }
 function band(t,v,r,q,color){
  for(let j=0;j<n;j++){
   const f=.73+.27*Math.sin(Math.PI*(j+.5)/n);
   quad(end(t,r,j),end(t,r,j+1),end(v,q,j+1),end(v,q,j),color.map(c=>c*f));
  }
 }
 band(-3,-2,.25,.25,siteDark);
 band(-3,-3,.25,0,brass);
 band(-3.01,-3.01,.17,0,[.06,.14,.18]);
 band(-2,-1.4,.25,.77,brass);
 band(-1.4,2.8,.77,1.06,blue);
 for(const t of [-1.4,-1.15,.28,.6,2.53]){
  const r=.81+.07*(t+1.4);
  band(t,t+.16,r,r,brass);
  band(t,t,r,r-.08,rim);
  band(t+.16,t+.16,r,r-.08,rim);
 }
 band(2.8,3.18,1.12,1.12,brass);
 band(3.18,3.18,1.12,.95,rim);
 band(3.16,3.16,.96,0,[.2,.57,.63]);
}
function drawScopeBase(box){
 for(let j=0;j<24;j++){
  const a=j*Math.PI/12;
  box(2.42*Math.sin(a),.4,-33+2.42*Math.cos(a),.06,.045,.06,j%6?siteStone:siteGold);
 }
 box(0,.56,-31.12,.64,.6,.14,siteDark);
 box(0,.66,-30.97,.5,.37,.03,siteGreen);
 for(let j=-3;j<=3;j++)box(.12*j,.77,-30.92,.024,j===0?.24:.12,.025,siteGold);
}

// The five bearings on the back wall point to the tide chart. The design
// is cut into concentric bands so the relief reads from the doorway.
function atlasRoom(box,quad,y,detail){
 const lapis=[.07,.24,.28],gold=[.98,.72,.34],bone=[.88,.79,.60];
 box(0,.22,-50.18,4,4.58,.18,siteDark);
 box(0,.41,-49.98,3.75,4.19,.04,lapis);
 for(const k of [-1,1]){
  box(k*3.7,.38,-49.91,.055,4.22,.04,gold);
  box(0,2.48+k*2.08,-49.91,3.72,.085,.04,gold);
  for(let j=0;j<3;j++)box(k*(2.4+j*.34),1.88+j*.23,-49.87,.058,1.25-j*.46,.04,bone);
 }
 function vertex(a,r,z=-49.84){return [r*Math.sin(a),y+2.55+r*Math.cos(a),z]}
 const n=detail?48:24;
 for(let i=0;i<n;i++){
  const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;
  for(const r of [1.55,1.82])quad(vertex(a,r),vertex(b,r),vertex(b,r+.045),vertex(a,r+.045),gold);
  if(detail)quad(vertex(a,1.6),vertex(a+.04,1.6),vertex(a+.04,1.74),vertex(a,1.74),i%4?siteStone:bone);
 }
 for(let j=0;j<10;j++){
  const a=j*Math.PI/5;
  quad(vertex(a-.31,.41),vertex(a,j%2?.9:1.45),vertex(a+.31,.41),vertex(a,.2),j%2?siteGreen:gold);
 }
 if(!detail)return;
 for(let i=-3;i<=3;i++)for(let j=0;j<11;j++){
  const c=(i+j)%2?[.29,.32,.30]:[.34,.36,.32];
  box(i*1.4,-.15,-34-j*1.5,.693,.22,.742,c);
 }
 for(const k of [-1,1]){
  box(0,.15+k*.09,-48,1.38,.1,.83,siteStone);
  box(k*.96,.26,-47.25,.085,.76,.025,gold);
  box(k*1.08,1.24,-48,.08,.13,.69,bone);
 }
 box(0,.46,-47.24,.61,.38,.035,lapis);
 for(let i=-2;i<=2;i++)box(i*.17,.57,-47.19,.04,i%2?.23:.15,.025,gold);
}
// Coordinates stay local to the station for precision. The solid footprints
// are shared by landing, walking and both bicycle contact solvers.
function stationBlocked(x,z,bottom=-Infinity,pad=.42){
 const s=outpostAt(x,z);if(!s)return false;
 const X=x-s.x,Z=z-s.z;
 const hit=(a,b,w,d,h,y=0)=>Math.abs(X-a)<w+pad&&Math.abs(Z-b)<d+pad&&bottom<s.y+y+h;
 if(s.features&&featureHit(s,X,Z,bottom,pad))return true;
 if(s.rescue)return hit(-34,32,5,2.8,3)||hit(-36,37,1.5,4,1)||hit(36,36,1.6,1.3,2)||hit(41,40,3,3,3);
 if(hit(-30,36,1.4,1.3,16)||hit(28,41,7,4,6)||hit(-54,34,2,1.5,3)||
    hit(-12,44,7,5,8)||hit(10,41,2,1,2))return true;
 if(s.ruins&&(hit(-20,-32,1.75,1.75,7.55)||hit(20,-32,1.75,1.75,7.55)||s!==stations.vault&&hit(0,-33,4.2,1.65,6.1)))return true;
 if(s.lens&&hit(0,-33,3,3.6,7))return true;
 if(s.strip&&hit(100,-30,.4,.4,8))return true;
 if(s.trail){
  const [a,y,b]=s.trail.at(-1);
  if(hit(a,b+10,5,4,6,y))return true;
  for(const [u,v,w] of s.signs)if(hit(u,w,.26,.26,2.3,v))return true;
 }
 return false;
}
// The same service buildings have local construction styles. Colors and
// roof profiles change, not their foundations, entrances or clearances.
function stationArtStyle(s){
 if(s===stations.mesa||s===stations.bluff)return {wall:[.63,.46,.29],roof:[.46,.25,.16],trim:[.84,.73,.55],door:[.23,.33,.29],rise:.72,canopy:[.45,.32,.18]};
 if(s.sea||s===stations.delta)return {wall:[.60,.69,.64],roof:[.15,.35,.38],trim:[.72,.82,.75],door:[.16,.35,.40],rise:1.45,canopy:[.11,.38,.40]};
 if(s.y>1900||s.weather)return {wall:[.37,.42,.44],roof:[.33,.40,.46],trim:[.79,.81,.82],door:[.53,.30,.17],rise:2,canopy:[.31,.40,.45]};
 if(s.ruins)return {wall:[.57,.51,.40],roof:[.31,.29,.23],trim:[.78,.68,.48],door:[.23,.41,.37],rise:1.05,canopy:[.28,.38,.31]};
 return {wall:[.47,.33,.22],roof:[.39,.31,.23],trim:[.72,.64,.46],door:[.15,.37,.34],rise:1.75,canopy:[.22,.35,.27]};
}
// Distinct boardwalk materials retain the exact graded riding lane.
function bridgeArt(s){
 if(s===stations.braid)return {deck:[.48,.40,.30],edge:[.28,.36,.36],joint:[.67,.59,.42],tag:18};
 if(s===stations.saddle)return {deck:[.49,.49,.43],edge:[.26,.34,.38],joint:[.68,.68,.61],tag:16};
 if(s===stations.pass)return {deck:[.55,.46,.34],edge:[.33,.29,.23],joint:[.74,.64,.48],tag:26};
 return {deck:[.51,.34,.19],edge:[.28,.23,.18],joint:[.72,.55,.31],tag:18};
}
function ruinArt(s){
 if(s===stations.reef)return {stone:[.73,.72,.58],base:[.40,.53,.48],trim:[.31,.48,.43],accent:[.70,.61,.39],courses:6};
 if(s===stations.archive)return {stone:[.69,.49,.31],base:[.41,.32,.24],trim:[.58,.36,.24],accent:[.86,.67,.38],courses:5};
 return {stone:[.49,.52,.51],base:[.27,.32,.34],trim:[.29,.47,.44],accent:[.74,.62,.35],courses:7};
}
function timberCrossing(s,leg){return leg===5||leg===6||s===stations.braid&&leg===9;}
function makeStation(s,detail,lights=false,submerged=false){
 const arr=[],{block,quad,column}=geometryBuilder(arr);
 const slate=[.12,.18,.21],iron=[.26,.34,.37],ash=[.68,.72,.70],chalk=[.9,.87,.75],
   rust=[.81,.29,.09],amber=[1,.65,.19],wood=[.44,.28,.17],sea=[.08,.41,.43],glass=[.12,.26,.32];
 const y=s.y,style=stationArtStyle(s);
 const box=(x,b,z,w,h,d,c)=>block(x,y+b,z,w,h,d,c);
 const pole=(x,b,z,r,h,c,r2=r)=>column(x,y+b,z,r,h,r2,c,8);
 function house(x,b,z,w,d,roof){
  const rise=style.rise,wall=artMaterial(18,style.wall),rim=artMaterial(16,style.trim);
  box(x,b-.9,z,w,1.35,d,iron);
  box(x,b+.45,z,w,3.7,d,wall);
  for(const side of [-1,1]){
   const a=[x-w-.6,y+b+4,z+side*(d+.6)],c=[x+w+.6,y+b+4,z+side*(d+.6)];
   quad(a,c,[c[0],y+b+4+rise,z],[a[0],y+b+4+rise,z],artMaterial(16,roof));
   const ex=x+side*w;
   tri(arr,[ex,y+b+4,z-d],[ex,y+b+4,z+d],[ex,y+b+4+rise,z],wall);
   if(detail){
    // The visible front and end elevations get trim, divided glazing,
    // and a slim fascia. All decorations hug existing wall/roof faces.
    box(x+side*w*.58,b+1.55,z-d-.09,w*.23,1.5,.09,slate);
    for(const k of [-1,1])box(x+side*w*.58+k*w*.105,b+1.68,z-d-.2,w*.092,1.22,.04,artMaterial(24,[.43,.59,.59]));
    box(x+side*(w-.18),b+.45,z-d-.05,.14,3.6,.05,style.trim);
    box(x+side*(w+.03),b+1.7,z,d*.025,1.35,d*.23,style.trim);
    box(x+side*(w+.063),b+1.81,z,.018,1.10,d*.19,artMaterial(24,glass));
    box(x+side*(w+.081),b+1.81,z,.015,1.10,.045,style.trim);
    box(x,b+3.9,z+side*(d+.58),w+.58,.13,.035,rim);
    for(let j=-2;j<=2;j++){
     const px=x+j*w*.36,rz=z+side*(d+.57);
     // Seam ribbons sit just above the sloping surface, not in the air.
     quad([px-.035,y+b+4.02,rz],[px+.035,y+b+4.02,rz],[px+.035,y+b+4+rise+.025,z],[px-.035,y+b+4+rise+.025,z],artShade(artMaterial(16,roof),.73));
    }
   }
  }
  box(x,b+.38,z-d-.1,1,2.7,.12,artMaterial(18,style.door));
  box(x,b-.24,z-d-.65,1.45,.7,.55,wood);
  box(x+w*.6,b+4,z+1,.45,2.4,.4,iron);
  if(detail){
   box(x,b+3.12,z-d-.17,1.17,.16,.11,style.trim);
   for(const k of [-1,1])box(x+k*1.10,b+.4,z-d-.18,.055,2.72,.04,style.trim);
   for(let j=1;j<8;j++)box(x,b+j*.51,z-d-.016,w,.045,.016,artShade(style.wall,.75));
  }
 }
 function crate(x,b,z,w){
  box(x,b,z,w,w*1.6,w*.8,rust);
  for(const i of [-1,1]){
   box(x+i*w*.7,b-.025,z,.07,w*1.6+.05,w*.82,slate);
   box(x,b+w*(.8+i*.65),z,w*1.02,.07,w*.84,ash);
  }
  box(x,b+w*.61,z-w*.82,.23,.32,.04,chalk);
 }
 if(lights){
  for(const side of [-1,1])for(let i=-12;i<=12;i++)
   box(i*12,.21,side*19,.31,.26,.31,Math.abs(i)>10?amber:[.55,.89,1]);
  return arr;
 }
 if(s.features)drawFeatures(s,box,detail,submerged);
 if(submerged)return arr;
 if(s.rescue){
  // Broken courier plane with a sheared wing, exposed ribs and a trail of debris.
  box(-34,.15,32,4.8,1.45,1.45,ash);box(-32,1.51,32,1.7,.88,1.25,glass);
  box(-38,1.5,32,.8,2.2,.18,rust);
  for(const i of [-1,1]){
   const tip=32+(i<0?-2.6:9);
   quad([-37,y+1,32],[-33,y+1,32],[-35,y+.24,tip],[-37,y+.24,tip],slate);
   pole(-30+i*1.4,0,34,.26,1.5,rust);
  }
  for(let k=0;k<8;k++)box(-39+k*1.25,.21,30.54,.08,1.3,.09,iron);
  for(let j=0;j<12;j++)box(-29+j*3,-.01,33+Math.sin(j*9)*2,.26,.23,.17,j%3?iron:rust);
  // A-frame bivouac beside the injured courier.
  for(const i of [-1,1])quad([41+i*3,y,37],[41+i*3,y,43],[41,y+3,43],[41,y+3,37],i<0?rust:amber);
  tri(arr,[38,y,43],[44,y,43],[41,y+3,43],wood);
  crate(36,0,36,.82);pole(38,0,36,.16,1.2,ash);
  return arr;
 }
 if(detail){
  // Radio feed, stacked supply drums and the freight scale.
  for(let i=0;i<4;i++){
   const x=32+i*1.12;
   pole(x,.8,43,.48,1.4,i%2?sea:slate);
   for(const b of [1,1.85])pole(x,b,43,.495,.09,ash);
  }
  for(let i=0;i<3;i++)box(9+i,.1,41,.16,.63,.39,slate);
  for(let i=0;i<2;i++){
   const x=-15+i*6;
   box(x,1.41,38.8,1.7,.18,.38,slate);
   box(x,3.36,38.6,1.9,.13,.56,iron);
  }
  box(28,.9,40,1.54,.22,1.2,iron);
  for(let i=0;i<4;i++)box(22.3+i*.27,1.25,37.1,.075,1.1,.04,amber);
 }
 if(s.strip){
  box(0,-.45,0,runwayHalfLength,.56,18,artMaterial(22,[.20,.23,.24]));
  // Expansion joints and rubber laid down in the touchdown zones.
  if(detail){
   for(let j=-9;j<=9;j++)box(j*16,.11,0,.036,.009,15.7,[.145,.16,.17]);
   for(const side of [-1,1])for(const wheel of [-1,1]){
    for(let j=0;j<6;j++){
     const shade=.175+.006*j;
     box(side*(126-7*j),.11,wheel*(3.1+.055*j),3.5,.013,.24-.027*j,[shade,shade+.02,shade+.03]);
    }
   }
  }
  for(const side of [-1,1]){
   box(0,.11,side*16,151,.045,.19,chalk);
   for(let i=-4;i<=4;i++)box(side*140,.11,i*3,6,.05,.72,chalk);
   for(let i=-12;i<=12;i++)box(i*12,-.25,side*19,.35,.48,.35,iron);
  }
  for(let i=-7;i<=7;i++)box(i*17,.11,0,4.4,.05,.27,chalk);
  pole(100,0,-30,.22,8,ash,.09);
 }else{
  // Landing cross on a packed gravel apron.
  box(0,-.4,0,23,.51,21,artMaterial(20,[.38,.37,.30]));
  for(const i of [-1,1])box(i*6,.11,0,.78,.05,9,chalk);
  box(0,.11,0,6,.05,.8,chalk);
  for(const i of [-1,1]){
   box(0,.11,i*18,20,.04,.25,amber);
   box(i*20,.11,0,.25,.04,18,amber);
  }
 }
 house(-12,0,44,7,5,style.roof);
 box(-54,-.2,34,2,2.7,1.5,iron);
 box(-54,.08,32.4,1.9,.58,.16,amber);
 for(let i=-3;i<=3;i++)box(-54+i*.43,.92,32.45,.09,1.2,.08,slate);
 // Segmented radio tower with signal cabinet and aerial.
 for(let i=0;i<8;i++)pole(-30,i*2,36,.5-i*.04,2,i%2?chalk:rust,.46-i*.04);
 box(-30,0,36,1.4,2.2,1.3,slate); box(-30,1,34.68,.83,.82,.06,sea);
 for(let k=0;k<3;k++)box(-30,11+k*1.7,36,2.4-k*.55,.13,.12,ash);
 box(-30,16,36,.23,.46,.23,amber);
 // Freight platform, rain canopy, pallet stacks and bicycle rack.
 box(28,-.5,41,7,1.28,4,wood);box(28,5,41,7.6,.28,4.6,artMaterial(16,style.canopy));
 for(const side of [-1,1]){
  for(const z of [37.3,44.7])box(28+side*6.55,.7,z,.16,4.4,.16,iron);
  crate(28+side*4.3,.8,40,1.31);
 }
 box(28,.7,36.98,7,.23,.09,amber);
 if(detail)for(const side of [-1,1])box(28,5.05,41+side*4.61,7.55,.16,.045,style.trim);
 for(let i=-2;i<=2;i++)box(10+i*.91,0,41,.06,1.1,.55,iron);
 box(10,1,41,2,.12,.62,sea);
 if(detail){
  for(let k=0;k<5;k++)box(24+k*2,.76,36.84,.28,.17,.05,slate);
  for(let k=0;k<6;k++)box(-31+k*.36,1.32,34.59,.10,.19,.04,k%3?amber:chalk);
 }
 if(s.trail){
  const trailDirt=artMaterial(20,geologyColor(region(s.x,s.z),[.47,.35,.22],.32));
  const [x,b,z]=s.trail.at(-1);
  house(x,b,z+10,5,4,style.roof);
  for(const [i,[a,h,c]] of s.trail.entries()){
   const [sx,sy,sz]=s.signs[i];
   box(sx,sy-.55,sz,.21,2.7,.21,wood);
   box(sx,sy+1.4,sz,.24,.49,.24,i%2?rust:sea);
   box(sx,sy+1.96,sz,.24,.22,.24,chalk);
   if(!i)continue;
   const [px,ph,pz]=s.trail[i-1],dx=a-px,dz=c-pz,len=Math.hypot(dx,dz);
   const v=(t,r,dh)=>[px+t*dx-r*dz/len,y+lerp(ph,h,t)+dh,pz+t*dz+r*dx/len];
   const planks=timberCrossing(s,i);
   if(planks){
    const style=bridgeArt(s),deck=artMaterial(style.tag,style.deck);
    // Continuous deck in both LODs, with finer plank strips only close up.
    // Never lift the riding surface or add a collision-free upright railing.
    for(const sign of [-1,1]){
     const edge=sign*2.7,inner=sign*2.42;
     quad(v(0,edge,-.78),v(1,edge,-.78),v(1,edge,.065),v(0,edge,.065),artMaterial(16,style.edge));
     quad(v(0,inner,.071),v(1,inner,.071),v(1,edge,.071),v(0,edge,.071),artMaterial(18,style.edge));
     if(detail)for(let k=0;k<7;k++){
      const t=(k+.5)/7;
      box(px+t*dx-edge*dz/len,lerp(ph,h,t)-.54,pz+t*dz+edge*dx/len,.10,.60,.10,style.joint);
     }
    }
    const n=detail?Math.ceil(len/1.35):1;
    for(let j=0;j<n;j++){
     const start=j/n,end=(j+1)/n;
     quad(v(start,-2.42,.07),v(end,-2.42,.07),v(end,2.42,.07),v(start,2.42,.07),
      artShade(deck,detail?.85+.30*hash(i*17+j,s.x):1));
     if(detail){const seam=Math.min(end,start+.035/len);
      quad(v(start,-2.42,.077),v(seam,-2.42,.077),v(seam,2.42,.077),v(start,2.42,.077),style.edge);
     }
    }
    for(const t of [.015,.975]){
     const end=Math.min(1,t+.23/len);
     quad(v(t,-2.7,.083),v(end,-2.7,.083),v(end,2.7,.083),v(t,2.7,.083),style.joint);
    }
   }else quad(v(0,-2.7,.07),v(1,-2.7,.07),v(1,2.7,.07),v(0,2.7,.07),trailDirt);

  }
 }
 if(s.ruins){
  const r=ruinArt(s),stone=artMaterial(26,r.stone),joint=artMaterial(26,r.base);
  for(const x of [-20,20]){
   box(x,0,-32,1.73,.47,1.73,joint);
   // Distinct courses, weathered masonry and capped corner pillars. The
   // overall height and footprint match the original solid columns.
   for(let j=0;j<r.courses;j++){
    const h=6.53/r.courses,b=.47+j*h,w=1.60-j/r.courses*.49;
    box(x,b,-32,w,h-.037,w,artShade(stone,.88+.22*hash(x+j,s.z)));
    box(x,b+h-.037,-32,w-.028,.037,w-.028,joint);
    if(detail){
     const side=x<0?1:-1,face=-32+w+.008;
     box(x+side*w*.28,b+.16,face,.045,h*.58,.014,r.trim);
     if(j%2===0)box(x,b+h*.60,face,w*.31,.063,.016,r.accent);
    }
   }
   box(x,7,-32,1.75,.55,1.75,joint);
   if(detail)box(x,7.28,-32,1.74,.13,1.74,r.accent);
  }
  for(const x of [-3,3]){
   for(let j=0;j<5;j++)box(x,j,-33,1,.963,1.5,artShade(stone,.87+.13*hash(x,j)));
   if(detail)for(let j=0;j<4;j++)box(x,.58+j*1.1,-31.49,.67,.11,.021,j%2?r.trim:r.accent);
  }
  box(0,5,-33,4.2,1.1,1.65,joint);
  box(0,5.68,-33,4.18,.15,1.65,stone);
  if(detail)for(let j=-4;j<=4;j++){
   box(j*.84,5.22,-31.344,.31,.31,.012,j%2?r.accent:r.trim);
   box(j*.84,5.55,-31.344,.32,.06,.012,r.stone);
  }
  if(s!==stations.vault){
   box(0,0,-33,2,5,1.15,slate);
   for(const x of [-1.35,0,1.35])box(x,.39,-31.84,.055,4.32,.018,r.trim);
   box(0,1,-31.8,.55,.9,.15,amber);
   if(detail)box(0,2.3,-31.81,1.21,.13,.026,r.accent);
  }
 }

 if(s===stations.vault)atlasRoom(box,quad,y,detail);
 if(s.lens)fieldTelescope(box,pole,quad,y,detail);
 return arr;
}
let personSite=null,stationMeshes=new Map(),freightMeshes=new Map(),signalMesh=null,personMesh=null,canopyMesh=null;
function freightGeometry(load){
 const a=[],{block:B}=geometryBuilder(a),ink=[.22,.26,.28],white=[.85,.88,.81];
 const medicine=load==='Medicine',beacon=load==='Beacon',charts=load==='River charts'||/chart/i.test(load);
 const body=medicine?[.68,.26,.20]:beacon?[.84,.57,.19]:charts?[.34,.48,.46]:[.40,.50,.47];
 B(0,-1.62,-.6,1.35,.94,1.67,artMaterial(16,body));
 for(const z of [-1.9,.72])B(0,-1.66,z,1.42,1.07,.105,ink);
 for(const side of [-1,1]){
  B(side*1.34,-1.52,-.6,.045,.14,1.55,ink);
  B(side*1.34,-.87,-.6,.045,.13,1.55,ink);
  B(side*1.39,-1.25,-.6,.018,.26,.52,white);
  if(medicine){
   B(side*1.411,-1.21,-.6,.012,.16,.38,[.74,.18,.13]);
   B(side*1.412,-1.29,-.6,.012,.32,.10,[.74,.18,.13]);
  }else for(let k=0;k<4;k++)B(side*1.411,-1.22,-.96+k*.2,.012,.11,.052,ink);
 }
 return a;
}
function drawFreight(){
 if(!campaignOn()||!operation().load||operation().load==='Courier')return;
 const load=operation().load;
 let m=freightMeshes.get(load);if(!m){m=mesh(freightGeometry(load));freightMeshes.set(load,m);}
 draw(m);
}
function drawStations(camera){
 drawFieldActions(camera);
 framedAnimal=null;
 if(!swim)drawBalloon(camera);
 for(const s of stationList){
  const d=Math.hypot(camera[0]-s.x,camera[1]-s.y,camera[2]-s.z);
  let m=stationMeshes.get(s);
  if(d>8500||swim&&(!s.sea||d>430)){
   if(m){for(const obj of [m.base,m.lights])if(obj)gl.deleteBuffer(obj.b);stationMeshes.delete(s)}
   continue;
  }
  const detail=d<(m?.detail?1550:1250);
  const local=arr=>Object.assign(mesh(arr),{local:true,x0:s.x,z0:s.z});
  const submerged=!!swim,state=siteState(s)+(submerged?4:0);
  if(!m||detail!==m.detail||state!==m.state){
   if(m)gl.deleteBuffer(m.base.b);
   m={state,base:local(makeStation(s,detail,false,submerged)),detail,lights:m?.lights||(s.strip?local(makeStation(s,false,true)):null)};
   stationMeshes.set(s,m);
  }
  draw(m.base);
  const powered=s===stations.mesa?routeState.index>=3:routeState.index>=12;
  if(m.lights&&powered){queueRunwayLights(s,camera,d);gl.uniform1f(u.runwayLight,1);draw(m.lights);gl.uniform1f(u.runwayLight,0)}
  if(!detail)continue;
  if(!swim&&d<160)drawInstalled(s,camera);
  if(!swim&&s.lens)drawOptics(s,camera);
  function place(obj,x,z){obj.x0=x;obj.z0=z;obj.local=true;draw(obj)}
  if(s.strip){
   if(!signalMesh){
    const a=[],{column}=geometryBuilder(a);
    for(let i=0;i<5;i++)column(0,i*.81,0,.66-i*.08,.81,.58-i*.08,i%2?[.99,.94,.8]:[1,.29,.06]);
    signalMesh=mesh(a);
   }
   const angle=Math.atan2(windX,windZ)+.09*Math.sin(routeClock*4),dx=Math.sin(angle),dz=Math.cos(angle);
   const down=.24+.53*(1-sat(Math.hypot(windX,windZ)/12)),flat=Math.sqrt(1-down*down);
   gl.uniform3fv(u.shipR,[dz,0,-dx]);gl.uniform3fv(u.shipU,[dx*flat,-down,dz*flat]);
   gl.uniform3fv(u.shipF,[dx*down,flat,dz*down]);gl.uniform3fv(u.shipOffset,sub([s.x+100,s.y+8,s.z-30],camera));
   gl.uniform1f(u.shipMode,1);draw(signalMesh);gl.uniform1f(u.shipMode,0);
  }
  if(s.species&&d<250){
   const [x,y,z]=specimen(s),bird=s.species==='eagle';
   drawCreature(s.species,Math.floor(routeClock*5)%4,x,bird?y:y-1,z,Math.PI/2+routeClock*(bird?.45:.12));
   if(!bird)for(const k of [-1,1])drawCreature('elk',Math.floor(routeClock*3+k+4)%4,x+6*k,y-1,z-6,Math.PI/2+routeClock*.12+k*.2);
  }
  if(s.rescue&&(s===stations.marsh?routeState.index<=4:routeState.index===23)){
   if(personMesh&&personSite!==s){gl.deleteBuffer(personMesh.b);personMesh=null}
   personSite=s;
   if(!personMesh){
    const a=[],{block,column}=geometryBuilder(a);
    for(const k of [-1,1]){
     block(34+k*.17,s.y,36,.13,.84,.15,[.16,.22,.27]);
     block(34+k*.37,s.y+.88,36,.085,.57,.15,[.88,.34,.12]);
    }
    block(34,s.y+.78,36,.27,.75,.21,[.96,.46,.14]);
    column(34,s.y+1.52,36,.21,.39,.25,[.82,.84,.83]);
    block(34,s.y+1.65,35.79,.19,.15,.06,[.08,.18,.22]);
    personMesh=mesh(a);
   }
   if(operation()?.type!=='escort')place(personMesh,s.x,s.z);
   else if(campaignOn()&&mode==='walk'&&courierPath.length&&localDistance(courierPath[0])>1.45){
    const [x,h,z]=courierPath[0];
    gl.uniform3fv(u.shipR,[1,0,0]);gl.uniform3fv(u.shipU,[0,1,0]);gl.uniform3fv(u.shipF,[0,0,1]);
    gl.uniform3fv(u.shipOffset,sub([x-34,h-s.y,z-36],camera));
    gl.uniform1f(u.shipMode,1);draw(personMesh);gl.uniform1f(u.shipMode,0);
   }
  }
 }
 if(fallingCrate){
  if(!canopyMesh){
   const a=[],{block,column,quad}=geometryBuilder(a);
   block(0,0,0,1.3,2,1.3,[.85,.31,.1]);
   column(0,7,0,6,1.8,4,[.96,.54,.14],16);column(0,8.8,0,4,.95,1,[.94,.91,.82],16);
   for(let i=0;i<8;i++){
    const x=Math.cos(i*Math.PI/4),z=Math.sin(i*Math.PI/4);
    quad([x,1,z],[6*x,7,6*z],[6*x+.06,7,6*z+.05],[x+.06,1,z+.05],[.5,.49,.42]);
   }
   canopyMesh=mesh(a);
  }
  const {start,s,t}=fallingCrate,v=sat(t/9);
  gl.uniform3fv(u.shipR,[1,0,0]);gl.uniform3fv(u.shipU,[0,1,0]);gl.uniform3fv(u.shipF,[0,0,1]);
  gl.uniform3fv(u.shipOffset,sub([lerp(start[0],s.x,v),lerp(start[1]-11,s.y+.2,v),lerp(start[2],s.z,v)],camera));
  gl.uniform1f(u.shipMode,1);draw(canopyMesh);gl.uniform1f(u.shipMode,0);
 }
}
// Keep the previous checkpoint authoritative until the mechanism finishes.
// A reload or an interrupted transfer always leaves the object available.
let fieldAction=null;
function startFieldAction(job,kind){
 fieldAction={job,kind,t:0,seconds:kind==='salvage'?1.45:kind==='lens'||job.bearing!==undefined?1.65:1.15};
 routeHudTime=-1;
 return true;
}
function stepFieldAction(dt){
 const a=fieldAction,{job,kind}=a;
 const close=kind==='salvage'?swim&&readyToRecover(campaignTarget(job)):
  kind==='strap'?park&&!swim&&localDistance(bucklePoint())<6:nearFieldPoint(job);
 if(!campaignOn()||operation()!==job||mode!=='walk'||tumble||riding||!close){
  fieldAction=null;routeHudTime=-1;return;
 }
 if(!held('loot')){
  a.t=Math.max(0,a.t-2*dt/a.seconds);
  if(!a.t){fieldAction=null;routeHudTime=-1}
  return;
 }
 a.t=Math.min(1,a.t+dt/a.seconds);
 if(a.t<1)return;
 fieldAction=null;
 if(kind==='strap'){
  routeState.loose=false;roughTime=0;saveRoute('Lens secured');return;
 }
 if(job.point==='pilot'){
  const s=stations[job.site];
  courierPath.length=0;
  courierPath.push([s.x+34,s.y,s.z+36]);
 }
 advanceRoute();
}

// Local origins are hinges, axles or the bottom of a portable item.
// Reuse the ship's rigid transform uniforms, keeping vertices on the GPU.
const fieldParts=new Map();
function fieldPart(camera,id,p,turn=0,tilt=0,size=1,spin=0){
 let m=fieldParts.get(id);
 if(!m){
  const vertices=partGeometry(id);
  m=mesh(vertices);fieldParts.set(id,m);
 }
 const c=Math.cos(turn)*size,s=Math.sin(turn)*size,a=Math.cos(tilt),b=Math.sin(tilt);
 const co=Math.cos(spin),si=Math.sin(spin);
 gl.uniform3fv(u.shipR,[c*co+s*b*si,a*size*si,-s*co+c*b*si]);
 gl.uniform3fv(u.shipU,[s*b*co-c*si,a*size*co,c*b*co+s*si]);
 gl.uniform3fv(u.shipF,[s*a,-b*size,c*a]);
 gl.uniform3fv(u.shipOffset,sub(p,camera));
 gl.uniform1f(u.shipMode,1);draw(m);gl.uniform1f(u.shipMode,0);
}
function partGeometry(id){
 const arr=[],{block:B,column:C,quad}=geometryBuilder(arr);
 const ink=siteDark,gold=siteGold,white=siteSnow,teal=siteGreen,red=[.87,.22,.07],paper=[.92,.81,.57];
 switch(id){
 case 'scope':scopeTube(quad,-3.55,0,20);break;
 case 'shutter':
  B(0,0,0,2,5,.48,teal);B(0,1.3,.56,.42,.85,.1,gold);
  for(let i=-3;i<=3;i++)B(i*.53,0,.49,.035,5,.03,ink);
  break;
 case 'salvage':{
  const s=stations.bay,base=salvagePoint(s,0)[1];
  for(const b of s.features)if(b.wet&&b.hide===1)
   B(b.x,b.y+s.y-base,b.z-170,b.w,b.h,b.d,b.color);
  break;
 }
 case 'lever':
  B(0,0,0,.055,.52,.055,ink);B(0,.41,0,.27,.15,.09,red);
  for(const k of [-1,1])B(k*.24,.42,0,.025,.13,.1,white);
  break;
 case 'needle':
  B(0,-.09,0,.032,.49,.04,white);B(0,.34,0,.063,.09,.043,red);break;
 case 'needleBase':
  B(0,-.22,0,.29,.28,.33,ink);B(0,0,0,.27,.09,.31,gold);break;
 case 'dial':
  C(0,0,0,.46,.08,.46,gold,24);C(0,.08,0,.4,.04,.4,ink,24);
  for(let j=0;j<12;j++)B(.32*Math.cos(j*Math.PI/6),.12,.32*Math.sin(j*Math.PI/6),.023,.03,.023,white);
  B(0,.15,.14,.04,.045,.21,red);B(0,.15,-.14,.04,.045,.15,white);
  break;
 case 'page':
  B(.28,0,0,.28,.035,.35,paper);
  for(let i=-3;i<=3;i++)B(.26,.036,i*.075,.19-(i%3)*.02,.009,.009,i===-3?red:teal);
  break;
 case 'tray':
  B(0,-.1,0,.65,.1,.60,ink);B(0,-.09,-.435,.52,.055,.012,gold);
  for(const k of [-1,1])B(k*.59,-.018,0,.025,.021,.52,teal);
  for(const k of [-1,1])B(k*.45,0,-.51,.075,.018,.045,white);
  break;
 case 'glass':
  C(0,0,0,.33,.11,.33,gold,20);C(0,.11,0,.29,.12,.21,[.16,.62,.72],20);
  C(.1,.23,.07,.055,.01,.045,white,10);break;
 case 'motor':
  C(0,0,0,.26,.53,.26,teal,12);
  for(let j=0;j<4;j++)C(0,j*.12,0,.31,.045,.31,ink,12);
  C(0,.53,0,.08,.2,.08,gold);break;
 case 'radio':case 'battery':case 'kit':
  const shell=id==='kit'?[.76,.21,.14]:id==='battery'?[.57,.44,.22]:[.18,.36,.38];
  B(0,0,0,.39,.51,.22,artMaterial(16,shell));
  for(const k of [-1,1]){
   B(k*.352,0,0,.036,.51,.23,ink);
   B(0,.055,k*.223,.345,.045,.012,ink);
   B(0,.457,k*.223,.345,.035,.012,id==='kit'?white:ink);
  }
  for(const k of [-1,1])B(k*.15,.51,0,.035,.11,.035,ink);
  B(0,.62,0,.19,.05,.035,ink);
  for(const k of [-1,1]){
   if(id==='kit'){
    B(0,.26,k*.23,.15,.085,.014,white);B(0,.15,k*.23,.043,.3,.014,white);
   }else{
    B(0,.23,k*.23,.29,.2,.015,ink);
    for(let j=0;j<5;j++)B(j*.09-.2,.26,k*.25,.022,.1,.014,j<3?gold:white);
   }
  }
  if(id==='radio'){
   C(.31,.5,0,.023,.52,.012,ink);
   B(-.16,.31,-.254,.12,.105,.016,[.21,.57,.58]);
   for(let j=0;j<4;j++)B(.11+j*.043,.29,-.254,.013,.126,.014,white);
   C(-.26,.52,0,.055,.045,.055,gold,10);
  }else if(id==='battery'){
   for(const k of [-1,1])C(k*.25,.51,0,.06,.035,.06,k<0?red:white,10);
   for(let j=0;j<5;j++)B(.08*j-.16,.33,-.254,.024,.035,.012,j<3?gold:ink);
  }else{
   for(const k of [-1,1])B(k*.29,.17,-.254,.037,.24,.012,white);
   B(0,.34,-.254,.16,.038,.012,gold);
  }
  break;
 case 'flag':
  B(.45,0,0,.45,.42,.028,red);B(.21,0,0,.09,.425,.032,white);
  B(.88,.1,0,.16,.23,.025,gold);break;
 case 'dish':
  for(let k=-4;k<=4;k++)B(k*1.2,.1*k*k,0,.6,.27,3-.12*k*k,k%2?white:teal);
  C(0,0,0,.15,2.6,.12,ink);C(0,2.6,0,.43,.6,.43,gold);break;
 case 'beacon':
  C(0,0,0,.34,.13,.32,ink);C(0,.13,0,.23,.38,.23,red);
  C(0,.51,0,.23,.16,.16,gold);C(0,.67,0,.18,.05,.18,ink);break;
 case 'recorder':
  B(0,0,0,.48,.44,.27,artMaterial(16,[.22,.41,.40]));B(0,.02,-.27,.44,.39,.022,ink);
  for(const k of [-1,1]){B(k*.43,.015,0,.045,.42,.28,gold);B(k*.18,.435,0,.065,.043,.11,ink);}
  B(0,.235,-.295,.37,.145,.014,[.18,.37,.35]);
  for(let i=-5;i<=5;i++)B(i*.061,.255,-.312,.012,.025+.065*Math.abs(Math.sin(i*2.1)),.011,white);
  for(let j=0;j<5;j++)B(.09*j-.18,.03,-.3,.026,.05,.02,j===4?red:white);
  break;
 case 'spool':
  C(0,0,0,.14,.04,.14,white,16);B(0,.04,0,.024,.014,.115,ink);
  C(0,.054,0,.043,.014,.043,gold);break;
 case 'vane':
  B(0,0,0,.82,.075,.62,ink);B(0,.075,-.4,.81,.03,.11,gold);
  for(const k of [-1,1])B(k*.64,.07,0,.036,.04,.56,white);
  break;
 case 'mast':
  C(0,0,0,.32,10,.18,ink);
  for(let i=0;i<5;i++)C(0,2*i,0,.34-i*.03,.9,.34-i*.03,white);
  break;
 default:throw Error('Missing field part '+id);
 }
 return arr;
}
function drawOptics(s,camera){
 const rotating=fieldAction?.kind==='lens'&&stations[fieldAction.job.site]===s;
 const t=rotating?smooth(.15,.95,fieldAction.t):0;
 const bearing=rotating?fieldAction.job.bearing:undefined;
 // The barrel points down local -Z. Keep the last calibrated bearing.
 const home=Math.atan2(stations.mesa.x-s.x,stations.mesa.z-s.z);
 const final=s===stations.summit&&pastStep(38,3)?home-Math.PI:0;
 const angle=bearing===undefined?final:Math.atan2(Math.sin(bearing-Math.PI),Math.cos(bearing-Math.PI))*t;
 fieldPart(camera,'scope',[s.x,s.y+3.55,s.z-33],angle,.24*Math.sin(t*Math.PI));
}
function drawMovingCases(camera){
 if(swim){
  const s=outpostAt(camera[0],camera[2]);
  if(!s?.sea)return;
  for(const offset of s===stations.bay?[0,16]:[0]){
   if(siteState(s)&(offset?2:1))continue;
   const p=salvagePoint(s,offset);
   if(fieldAction?.kind==='salvage'&&fieldAction.job.offset===offset){
    const t=fieldAction.t;
    p[1]+=smooth(0,.55,t)*.72;
    for(const i of [0,2])p[i]=lerp(p[i],camera[i],.44*smooth(.4,1,t));
   }
   fieldPart(camera,'salvage',p);
  }
 }else{
  const s=stations.vault;
  if(!siteState(s)&&Math.hypot(camera[0]-s.x,camera[2]-s.z)<8500){
   const lift=fieldAction?.job.site==='vault'&&fieldAction.kind==='west'?smooth(.38,1,fieldAction.t):0;
   fieldPart(camera,'shutter',[s.x,s.y+5*lift,s.z-33]);
  }
 }
}
function benchPosition(job){
 const p=campaignTarget(job);
 const offset={dock:.91,rack:1.22,tower:.39,power:.11,pilot:1.13,wreck:1.25,cabin:.45,
  west:-1.24,east:-1.24,vault:-1,lens:-1.36};
 p[2]+=offset[job.point];
 p[1]+=job.point==='rack'?.28:job.point==='pilot'?-.08:job.point==='vault'?.14:0;
 return p;
}
function drawWorkbench(camera,job,t=fieldAction?.t||0){
 const p=benchPosition(job),kind=job.prop;
 const turn=job.point==='vault'||job.point==='east'||job.point==='west'||job.point==='lens'?Math.PI:0;
 const at=(x,y,z)=>[p[0]+x,p[1]+y,p[2]+z*Math.cos(turn)];
 const part=(id,point=p,rotation=turn,tilt=0,size=1)=>fieldPart(camera,id,point,rotation,tilt,size);
 const reach=smooth(.12,.87,t),arc=Math.sin(Math.PI*reach);
 if(kind==='power'||kind==='tower'||kind==='rack'){
  part('needleBase',at(0,.08,.23));
  part('lever',at(0,0,-.12),turn,-.55-1.94*reach);
 }else if(kind==='east'||kind==='west'||kind==='lens'){
  // A bearing wheel, mounted vertically against the engraved face.
  const angle=(kind==='west'?-1:1)*reach*2.4;
  part('dial',p,turn,-Math.PI/2,.95);
  fieldPart(camera,'needle',at(0,0,-.21),turn,0,.8,angle);
  if(kind==='lens')part('glass',at(0,.38+.21*reach,-.55+.48*reach),turn,-Math.PI/2,.72);
 }else{
  part('tray',at(0,-.18,0));
  if(kind==='recorder'){
   part('recorder',at(0,-.18,0));
   for(const k of [-1,1])fieldPart(camera,'spool',at(k*.195,.09,-.3),0,-Math.PI/2,1,reach*11);
  }else if(['book','chart','deliverChart','wreck','vault'].includes(kind)){
   const transfer=kind==='deliverChart'?1-reach:kind==='chart'||kind==='vault'?reach:0;
   const hinge=at(0,-.165+.28*arc+.14*transfer,-.58*transfer);
   part('page',hinge,0);part('page',hinge,Math.PI,.03);
   fieldPart(camera,'page',at(0,hinge[1]-p[1]+.045,-.58*transfer),0,0,1,Math.PI*reach);
  }else{
   const id=({pilot:'kit',deliverKit:'kit',deliverGlass:'glass',deliverMotor:'motor',deliverRadio:'radio',relay:'battery'})[kind]||kind;
   const give=kind.startsWith('deliver')||kind==='relay'||kind==='pilot';
   const v=give?1-reach:reach;
   part(id,at(0,-.18+.38*arc+.15*v,-.86*v),turn+.45*arc,-.25*arc);
  }
 }
}
// Installed hardware is derived from the checkpoint, including after reload.
// Only visit the equipment belonging to nearby, already drawn stations.
const installations=new Map();
operationsBook.forEach((mission,index)=>mission.steps.forEach((job,step)=>{
 if(!['power','tower','deliverMotor','deliverRadio','relay','deliverGlass','deliverKit','deliverChart'].includes(job.prop))return;
 const site=stations[job.site];
 if(!installations.has(site))installations.set(site,[]);
 installations.get(site).push({job,index,step});
}));
function drawInstalled(s,camera){
 const equipment=installations.get(s);
 if(!equipment)return;
 const activeJob=campaignOn()?operation():null;
 const occupied=new Set();
 if(stations[activeJob?.site]===s)occupied.add(activeJob.point);
 for(let i=equipment.length-1;i>=0;i--){
  const {job,index,step}=equipment[i];
  if(!pastStep(index,step)||occupied.has(job.point))continue;
  drawWorkbench(camera,job,1);
  occupied.add(job.point);
 }
}
function drawFieldActions(camera){
 drawMovingCases(camera);
 if(cacheMotion)drawCacheMotion(camera);
 if(!campaignOn()||swim)return;
 const job=operation(),s=stations[job.site];
 if(routeState.loose&&park&&mode==='walk'){
  const t=fieldAction?.kind==='strap'?fieldAction.t:0;
  const p=bucklePoint();
  fieldPart(camera,'needleBase',p,park.yaw);
  fieldPart(camera,'lever',p,park.yaw,-.5-1.9*smooth(0,1,t));
  return;
 }
 if(job.type==='touch'&&townDist(s)<1000){drawWorkbench(camera,job);return}
 if(job.type==='ride'&&townDist(s)<950){
  const [x,y,z]=s.signs[job.back?s.signs.length-1-routeState.post:routeState.post];
  fieldPart(camera,'flag',[s.x+x,s.y+y+2.17,s.z+z],Math.atan2(windX,windZ)-Math.PI/2+.22*Math.sin(routeClock*6));
 }
 if(job.type==='land'&&!s.strip&&townDist(s)<2500){
  const x=s.x+47,z=s.z+22;
  fieldPart(camera,'mast',[x,s.y,z]);
  fieldPart(camera,'flag',[x,s.y+9,z],Math.atan2(windX,windZ)-Math.PI/2+.18*Math.sin(routeClock*5),0,2.6);
 }
 if(job.type==='scan'&&!job.balloon&&townDist(s)<5500){
  const p=[s.x-48,s.y,s.z-40];
  fieldPart(camera,'mast',p);p[1]+=10;
  fieldPart(camera,'dish',p,routeClock*1.25,.38+.61*holdSeconds/job.seconds);
 }
 if(job.type==='race'){
  const [x,z]=gorgeLine[gorgeLeg];
  if(Math.hypot(x-pos[0],z-pos[2])<4000)for(const side of [-1,1]){
   const a=x+side*205,h=height(a,z);
   fieldPart(camera,'mast',[a,h,z],0,0,3);
   fieldPart(camera,'flag',[a,h+29,z],.32*Math.sin(routeClock*4),0,9);
  }
 }
}

// Optional finds use the same simulation clock as campaign equipment.
// Repeat the normal proximity and ownership checks when the item is lifted.
let cacheMotion=null;
function beginCacheMotion(p,id){
 cacheMotion={p,id,t:0,origin:pos.slice()};
 return true;
}
function stepCacheMotion(dt){
 const a=cacheMotion;
 if(tumble||swim||riding||mode!=='walk'||localDistance(a.origin)>1.2){
  cacheMotion=null;return;
 }
 a.t=Math.min(1,a.t+dt);
 if(a.t===1){cacheMotion=null;lootTown(true)}
}
function drawCacheMotion(camera){
 const {p,id,t}=cacheMotion,k=smooth(0,1,t);
 const point=p.map((v,i)=>lerp(v,camera[i],.5*k));
 point[1]+=.45*Math.sin(k*Math.PI);
 fieldPart(camera,id,point,k*3,.45*k,.72);
}

// Survey vanes on the rear fuselage deploy as the pilot steadies the aircraft.
// drawShip has already supplied its body axes and offset.
function drawSurveyVanes(right,up,forward){
 if(!campaignOn()||mode!=='flight'||cockpit||photo)return;
 const goal=holdTime(operation());
 if(!goal)return;
 const angle=.12+smooth(0,1,holdSeconds/goal)*.88;
 const a=Math.cos(angle),b=Math.sin(angle);
 const axes=(v,w)=>up.map((n,i)=>n*v+forward[i]*w);
 gl.uniform3fv(u.shipU,axes(a,b));gl.uniform3fv(u.shipF,axes(-b,a));
 let m=fieldParts.get('vane');
 if(!m){m=mesh(partGeometry('vane'));fieldParts.set('vane',m)}
 for(const k of [-1,1]){
  gl.uniform3fv(u.shipOffset,pos.map((v,i)=>v-currentCamera[i]+right[i]*k*.84+up[i]*.65-forward[i]*5.4));
  draw(m);
 }
}

function bucklePoint(){
 return [park.p[0]-2.38*Math.sin(park.yaw),park.p[1]-1.23,park.p[2]-2.38*Math.cos(park.yaw)];
}
// Briefly frame the mechanism without changing the saved bearing.
function actionView(camera,forward){
 const a=fieldAction||cacheMotion;
 if(!a||photo||mode!=='walk')return forward;
 const p=a.kind==='strap'?bucklePoint():a.p||(a.kind==='salvage'?campaignTarget(a.job):benchPosition(a.job));
 const [x,y,z]=sub(p,camera),range=Math.hypot(x,z);
 if(range<.55)return forward;
 const w=smooth(0,.32,a.t)*(1-smooth(.72,1,a.t));
 const delta=Math.atan2(x,z)-yaw;
 const heading=yaw+w*Math.atan2(Math.sin(delta),Math.cos(delta));
 const elevation=lerp(Math.asin(clamp(forward[1],-1,1)),Math.atan2(y,range),w);
 return [Math.sin(heading)*Math.cos(elevation),Math.sin(elevation),Math.cos(heading)*Math.cos(elevation)];
}
function routePrompt(job){
 if(fieldAction)return 'Hold '+bindText('loot')+' · '+(fieldAction.kind==='strap'?'Tighten the straps':job.text)+' · '+Math.floor(100*fieldAction.t)+'%';
 const s=stations[job.site],key=bindText;
 if(job.type==='race'&&mode==='flight'){
  const clearance=Math.round(pos[1]-height(pos[0],pos[2]));
  return 'North · '+(gorgeLeg+1)+' / '+gorgeLine.length+' · '+Math.ceil(65-gorgeTime)+' s · '+clearance+' m AGL (35–380)';
 }
 if(mode==='walk'&&job.type==='picture'&&townDist(s)<150)return job.text+' south of camp · '+key('photo')+' then '+key('capture')+' · Centre from 8–45 m';
 if(mode==='walk'&&job.type==='dive'&&townDist(s)<900){
  const p=campaignTarget(job);
  if(!swim)return 'Walk between the shore posts · '+key('dive')+' to dive';
  const depth=p[1]-pos[1];
  if(readyToRecover(p))return 'Hold '+key('loot')+' · '+job.text;
  const hint=depth< -1?'Descend · '+key('sprint'):depth>1?'Rise · '+key('jump'):'Swim through the south opening';
  return hint+'\nDepth '+(-pos[1]).toFixed(1)+' / '+(-p[1]).toFixed(1)+' m';
 }
 if(mode==='landing')return 'Braking · '+(job.strip?'Aim for the centreline':'Approach in progress');
 if(mode==='takeoff')return 'Climbing away';
 if(mode==='landed'){
  if(!groundReady())return 'Loading local terrain';
  if(allowsFootArrival(job)&&townDist(s)<900)return key('board')+' · Walk to '+s.name+' or reposition';
  if(job.type==='land')return key('land')+' · Take off and reposition';
  return ['touch','ride','escort','picture','dive'].includes(job.type)?key('board')+' · Step outside':key('land')+' · Take off';
 }
 if(mode==='walk'){
  if((job.point==='tower'||job.bearing!==undefined)&&nearFieldPoint(job)){
   const bearing=radioError();
   return Math.abs(bearing)<=12?'Hold '+key('loot')+' · '+job.text:'Align · Turn '+(bearing>0?'right ':'left ')+Math.abs(bearing)+'°';
  }
  if(swim)return key('dive')+' · Return to shore';
  if(tumble)return 'Recover your footing';
  if(routeState.loose&&park)return localDistance(bucklePoint())<6?'Hold '+key('loot')+' · Tighten the straps':'Walk behind your ship to the cargo buckle';
  if(park&&allowsFootArrival(job))return riding?key('bike')+' · Dismount at the field':'Walk to '+s.name+' · Within '+job.radius+' m';
  if(s&&townDist(s)<900){
   if(job.type==='ride'){
    if(!riding)return key('bike')+' · Ride from open ground';
    return job.text+' · '+(routeState.post+1)+' / '+s.trail.length;
   }
   if(job.type==='touch'){
    if(riding)return key('bike')+' · Dismount';
    return (nearFieldPoint(job)?'Hold '+key('loot')+' · ':'')+job.text;
   }
  }
  if(riding)return key('bike')+' · Dismount beside your ship';
  return park&&localDistance(park.p)<=30?key('board')+' · Board your ship':'Return to your ship';
 }
 if(job.type==='drop'){
  if(mayDrop(s))return key('loot')+' · Release '+(job.load||'beacon')+' now';
  return 'Fly within 580 m · Level below 774 km/h\nAltitude '+(s.y+95)+'–'+(s.y+450)+' m';
 }
 if(['land','touch','ride','escort','picture','dive'].includes(job.type)){
  const path=brakingPath(),good=job.strip?Math.abs(path.stopX-s.x)<148&&Math.abs(path.stopZ-s.z)<19:touchdownDistance(s)<110;
  if(job.strip&&!good&&townDist(s)<1900){
   const offset=Math.round(path.stopZ-s.z);
   return (Math.abs(offset)>18?'Shift approach '+Math.abs(offset)+' m '+(offset>0?'south':'north'):'Centreline · '+Math.round(Math.abs(path.stopX-s.x))+' m to centre')+'\n'+(approachIssue()||'Fly east or west along the runway');
  }
  return (good?(approachIssue()||(pos[1]-s.y>2500?'Descend':key('land')+' · Land now')):
   job.strip?'Line up east or west · Stop on the strip':'Allow room to brake near the marker')+'\nField elevation '+s.y+' m';
 }
 let line=job.text;
 if(job.type==='scan')line+='\n'+(job.cockpit&&!cockpit?key('cockpit')+' · Cockpit required':
  'Alt '+(s.y+70)+'–'+(s.y+job.ceiling)+' m · Below '+job.limit+' km/h');
 if(job.type==='arrival')line+='\nBelow 756 km/h · Alt under '+(s.y+1450)+' m';
 if(job.type==='trim')line+=' · Above 234 km/h';
 if(job.type==='power')line+=' · '+key('boost')+' thrust';
 if(job.type==='glide')line+=' · Within 5.2 km';
 if(job.type==='scan'&&Math.abs(roll)>=.55)line+=' · Level wings';
 const progressText=holdSeconds>0?' · '+Math.floor(holdSeconds*100/holdTime(job))+'%':'';
 return line+progressText;
}
function campaignHud(t){
 if(photo||!active){campaignMark=null;return}
 if(t-routeHudTime<110&&routeHudTime>=0)return;
 routeHudTime=t;
 const job=operation(),p=jobPosition(job),d=p?localDistance(p):0;
 const betweenPulses=job.beacon&&mode==='flight'&&d<6400&&d>job.radius&&routeClock%4>1.6;
 const target=p&&d>4&&!betweenPulses,range=d>999?(d/1000).toFixed(1)+' km':Math.ceil(d)+' m';
 campaignMark=target?p:null;
 $('missionText').classList.toggle('loose',routeState.loose);
 const payload=routeState.loose?' · Straps loose':job.load?' · '+job.load:'';
 const destination=betweenPulses?' · Listening…':target?' · '+range+' · '+headingText({x:p[0],z:p[2]}):'';
 setReadout('missionText',mission().name+payload+destination+'\n'+routePrompt(job));
}
function campaignWarp(){
 if(!campaignOn())return null;
 const job=operation(),s=stations[job.site];
 if(!s)return null;
 if(job.type==='race'){
  const p=gorgeTarget(),range=localDistance(p);
  return {p,range,heading:0,run:warpRun,close:range<=warpRun+1000};
 }
 const range=townDist(s),heading=s.strip?(pos[0]<s.x?Math.PI/2:-Math.PI/2):Math.atan2(s.x-pos[0],s.z-pos[2]);
 return {p:[s.x,s.y+350,s.z],heading,range,run:warpRun,close:range<=warpRun+1000};
}
function campaignJournal(){
 const root=$('campaign');root.replaceChildren();
 const add=(tag,txt,parent=root)=>{const node=document.createElement(tag);node.textContent=txt;parent.append(node);return node};
 const {index}=routeState,step=replayingGorge?0:routeState.step,m=mission(),job=operation(),chapter=chapterOf(replayingGorge?gorgeIndex:index);

 add('small','CAMPAIGN   /   '+index+' OF '+operationsBook.length+' COMPLETE');
 if(!m){
  add('h3','The Last Expedition is complete');
  add('p','Sandstone has shared your atlas with every field station. Your improved airbrakes and landing jets stay with you in free flight.');
 }else{
  add('h3',fieldChapters[chapter]+'  /  '+m.name);
  add('p',m.brief);
  const clue=fieldClue(job);
  if(clue)add('p',clue);
  const next=add('div','');next.className='workOrder';
  add('b','Step '+(step+1)+' of '+m.steps.length+'   ·   '+job.text,next);
  if(job.site)add('span',(job.type==='race'?'South Gorge':stations[job.site].name)+'   ·   '+Math.round(localDistance(campaignTarget())/100)/10+' km',next);
  if(job.beacon)add('span','The beacon pulses every four seconds. Hold course during a gap.',next);
  if(job.type==='scan')add('span','Within '+job.radius+' m · Altitude '+(stations[job.site].y+70)+'–'+(stations[job.site].y+job.ceiling)+' m · Below '+job.limit+' km/h · Bank under 31° for '+job.seconds+' s',next);
  if(job.point==='tower'||job.bearing!==undefined)add('span','Stand beside the instrument and turn toward the indicated bearing.',next);
  if(job.type==='ride')add('span','Post '+(routeState.post+1)+' of '+stations[job.site].trail.length+' · '+bindText('bike')+' to mount or dismount',next);
  if(job.type==='dive')add('span','Between the two shore posts, dive and follow the marker north. Descend before the roof. '+bindText('sprint')+' down · '+bindText('jump')+' up · '+bindText('dive')+' return',next);
  if(job.type==='touch')add('span','On foot · Hold '+bindText('loot')+' at the marked object',next);
  const actions=add('div','');actions.className='tripActions';
  add('button',replayingGorge?'End time trial':campaignOn()?'Pause campaign':index||step?'Resume campaign':'Start campaign',actions).onclick=()=>{
   const startNow=!campaignOn();trackCampaign(startNow);
   if(startNow){closeExp();if(!active)start()}else renderExp();
  };
  if(campaignOn()){
   const w=campaignWarp();
   if(w&&!w.close){
    const button=add('button','Warp · 10 km out',actions);
    button.disabled=!!(crashed||photo||tumble||mode==='landing'||mode==='takeoff');
    button.onclick=warpApproach;
   }
   if(job.site)add('button','Show on map',actions).onclick=()=>{
    const p=campaignTarget(),s=stations[job.site],trail=job.type==='ride';
    const end=trail?s.trail.at(-1):null;
    mapCenter=job.type==='race'?[145825,-208000]:end?[s.x+end[0]*.5,s.z+90]:[p[0],p[2]];
    mapScale=job.type==='race'?.018:trail?.00165:job.type==='touch'?.001:.05;
    expPage='map';renderExp()
   };
  }
  if(chapter<2)add('p',chapter?'Chapter reward · Faster landing jets':'Chapter reward · Stronger airbrakes');
 }
 if(index>gorgeIndex){
  const best=expedition.stats.gorgeBest;
  add('p','South Gorge'+(best?' · Best '+best.toFixed(1)+' s':''));
  if(!campaignOn()){
   const row=add('div','');row.className='tripActions';
   add('button','Replay Canyon Run',row).onclick=()=>{
    if(guideOn)changeGuide(false);
    resetGorge();replayingGorge=true;routeHudTime=-1;
    renderExp();
   };
  }else if(!replayingGorge)add('small','Pause the campaign to replay the time trial.');
 }
 const known=chartedStations();
 if(known.size){
  const atlas=add('details','');
  add('summary','Field stations · '+known.size,atlas);
  const list=add('div','',atlas);list.className='tripActions';
  for(const site of known){
   add('button',site.name,list).onclick=()=>{
    mapCenter=[site.x,site.z];mapScale=.04;expPage='map';renderExp();
   };
  }
 }
 const album=add('details','');
 const entries=Object.entries(expedition.album);
 add('summary','Wildlife photographs · '+entries.length,album);
 add('p','Centre an animal from 8–45 m in photo mode. The journal keeps a field note for each species. Pictures download to your device.',album);
 for(const [species,entry] of entries){
  add('div',species.toUpperCase()+' · '+names[entry.biome]+' · '+entry.range+' m',album);
 }
 const log=add('details','');add('summary','Chapter log',log);
 operationsBook.forEach((it,i)=>{
  if(chapterStarts.includes(i))add('h4',fieldChapters[chapterOf(i)],log);
  add('div',(i<index?'✓ ':i===index?'› ':'')+(i+1)+'. '+it.name,log)
 });
}
function cancelSettings(){
 editing=null;progress.skin=savedSkin;saveProgress();$('settings').style.display='none';menu.style.display='grid';updateQuickGuide();
}
let savedSkin=progress.skin;
$('cancelSettings').onclick=cancelSettings;
syncSession();

// Begin refining before the station mesh enters its 8.5 km draw range.
function runwayApproachTile(tile){
 return tile.size>SIZE&&tile.dist<=10000+tile.size/2&&runwayTile(tile.cx,tile.cz,tile.size);
}
function resolutionFor(x,z,size){
 if(size>SIZE){
  const base=(size===1920?[13,18,24]:[10,14,20])[cfg.quality];
  // The opening lake and cliffs are the most conspicuous coarse meshes
  // during streaming. Refine only the handful covering the scenic basin.
  const touchesLake=x*size<8870&&(x+1)*size>5300&&z*size<8650&&(z+1)*size>6980;
  return cfg.quality>0&&touchesLake&&size<=3840?Math.max(base,size===1920?32:24):base;
 }
 // Keep intermediate town tiles graded while the 1 m grid streams.
 if(size>=60&&size<=480&&townAt((x+.5)*size,(z+.5)*size,size/2)){
  if(size===60)return 60;
  return Math.max(size/10,(size===120?[12,24,40]:[10,16,24])[cfg.groundDetail]);
 }
 if(size>=240){
  const base=size===SIZE?[20,40,60][cfg.quality]:[10,16,24][cfg.groundDetail];
  return runwayTile((x+.5)*size,(z+.5)*size,size)?Math.max(base,Math.ceil(size/runwayCell)):base;
 }

 return (size<=120?[12,24,40]:[10,16,24])[cfg.groundDetail];
}
// Queue the opening view in the order its quadtree branches become usable.
// Only the initial corridor is prepared while the static title is visible.
const initialTiles=[];
function prepareValley(){
 initialTiles.length=0;
 initialTiles.push([Math.floor(pos[0]/15360),Math.floor(pos[2]/15360),15360]);
 const seen=new Set();
 for(let size=7680;size>=SIZE;size/=2){
  for(const [x,z] of continued?[[pos[0],pos[2]],[pos[0]+Math.sin(yaw)*1530,pos[2]+Math.cos(yaw)*1530]]:[[6080,8000],[7760,8000],[8410,8000],[7300,7400],[7170,9010]]){
   let left=2*Math.floor(x/(2*size)),low=2*Math.floor(z/(2*size));
   for(let i=0;i<4;i++){
    const a=left+i%2,b=low+Math.floor(i/2),key=a+','+b+','+size;
    if(!seen.has(key)){seen.add(key);initialTiles.push([a,b,size])}
   }
  }
 }
}
prepareValley();
function warmup(){
 flushTerrain();flushScenery();
 if(chunks.size)cgTerrainReady();
 if(!worker)return;
 while(initialTiles.length&&pending.size<6){
  const [x,z,size]=initialTiles.shift(),segments=resolutionFor(x,z,size),k=x+','+z+','+size+','+segments;
  if(chunks.has(k)||pending.has(k))continue;
  pending.set(k,tick);worker.postMessage({x,z,size,segments,k,epoch});
 }
}
let nextGroundFrame=0;
// Point-mass flight in SI units. yaw and pitch orient the velocity relative
// to the air. The wing tilts the lift vector, and the nose can lead the path.
const G0=9.81, AIR_STEP=1/120;
function cleanAirState(){
 return {carry:0,bankRate:0,pullTime:0,stick:0,spool:0,brake:0,load:1,alpha:0,incidence:0,
  separation:0,stalled:false,recovery:0,warning:false,probe:0,terrain:0,buffet:0};
}
let air=cleanAirState();
function airReset(){
 air=cleanAirState();yawRate=pitchRate=flash=0;
}
function soundSpeed(){return Math.sqrt(401.8*Math.max(216.65,288.15-.0065*Math.max(0,pos[1])))}
function airVelocity(){
 const flat=speed*Math.cos(pitch);
 return [flat*Math.sin(yaw)+windX,speed*Math.sin(pitch)+windY,flat*Math.cos(yaw)+windZ];
}
function airForces(h,bank,elevator,power,braking,steering,engine,brakeUpgrade){
 const a=air,alt=Math.max(0,pos[1]);
 // A low-density floor represents the ship's attitude jets at altitude.
 const density=Math.exp(-alt/9300),q=(speed/85)**2*(.30+.70*density);
 const mach=speed/soundSpeed(),transonic=Math.exp(-(((mach-1.04)/.22)**2));
 const turbulence=clamp(worldWeather.strength+.53*cloudEntry,0,1);
 const gust=turbulence*(Math.sin(windClock*2.1+pos[0]/363)*.56+Math.sin(windClock*4.7+pos[2]/218)*.44);
 const k=clamp(Math.sqrt(q),.72,1),authority=(.82+.18*steering)*k/(1+.095*Math.min(mach,5));
 // A spring-damped roll servo has finite rate and inertia on reversal.
 const fast=smooth(95,355,speed),bankMax=lerp(1.085+.103*steering,1.344+.066*steering,fast);
 const bankTarget=-bank*bankMax+gust*.032;
 const rateLimit=(2.06+.79*steering)*authority;
 const omega=(5.35+1.45*steering)*Math.sqrt(authority)*(bank?1:1.15);
 a.bankRate=clamp(a.bankRate+((bankTarget-roll)*omega*omega-1.96*omega*a.bankRate)*h,-rateLimit,rateLimit);
 roll=clamp(roll+a.bankRate*h,-1.44,1.44);
 // Short taps are for lining up a gate. Reversing a dive needs quick response.
 const pitchServo=elevator<0?7.8+1.7*steering:elevator>0?
  4.75+1.85*steering+3.3*smooth(115,300,speed):12;
 const response=elevator*a.stick<0?15:pitchServo;
 a.stick+=(elevator-a.stick)*(-Math.expm1(-h*response*Math.max(.83,authority)));
 a.spool+=((power?1:0)-a.spool)*(-Math.expm1(-h*(braking?7:power?2.2+engine:3.4)));
 a.brake+=((braking?1:0)-a.brake)*(-Math.expm1(-h*(braking?5.6:7.2)));
 const cosBank=Math.cos(roll),sinBank=-Math.sin(roll),cosPath=Math.cos(pitch);
 // The wing can only produce lift with airflow. A neutral stick trims
 // toward a shallow glide while coasting, without supplying energy.
 const level=(1-smooth(.06,.135,Math.abs(pitch)))*(1-smooth(.04,.4,Math.abs(a.stick)))*(1-smooth(.1,.58,Math.abs(roll)));
 const glide=-.056*(1-smooth(.015,.18,a.spool));
 const correction=clamp((pitch-glide)*speed*.48/G0,-.32,.32)*level;
 const trim=(cosPath-correction)/Math.max(lerp(.628,.275-.068*steering,fast),cosBank);
 const capacity=3.05*q*(1-.11*transonic)*(1-.14*a.brake);
 const liftLimit=3.7+steering*1.25+Math.min(5,mach*.92);
 a.pullTime=elevator>0?Math.min(2.2,a.pullTime+h):Math.max(0,a.pullTime-h*3.2);
 const pullLimit=Math.min(liftLimit,Math.max(trim,capacity*(.795+.45*smooth(.85,2.02,a.pullTime))));
 // Limit negative wing loading near stall so lowering the nose unloads the wing.
 const pushLimit=Math.min(1.68+.4*steering,.74*capacity);
 const demand=trim+a.stick*(a.stick>=0?pullLimit-trim:trim+pushLimit);
 // 15 degree critical angle. Keep the lift response bounded at very
 // small airspeeds and let separated flow take time to reattach.
 const requested=clamp((demand+gust*.107)/Math.max(.001,capacity),-1.17,1.3);
 a.alpha+=(requested*.265-a.alpha)*(-Math.expm1(-h*12));
 const attack=a.alpha/.265,stress=attack<0?-attack/.94:attack;
 if(stress>1)a.stalled=true;
 else if(stress<.78)a.stalled=false;
 a.warning=stress>.86;
 a.recovery=a.stalled?5:Math.max(0,a.recovery-h);
 a.separation+=((a.stalled?1:0)-a.separation)*(-Math.expm1(-h*(a.stalled?4.3:3.6)));
 const cleanLift=capacity*clamp(attack,-.94,1);
 a.load=clamp(cleanLift*(1-.84*a.separation),-2.3,liftLimit);
 a.buffet=Math.min(1,a.separation+.25*smooth(.82,1,stress)+.13*transonic+.12*turbulence);
 const incidence=clamp(a.alpha-Math.min(.085,.265*cosPath/Math.max(.001,capacity)),-.24,.28);
 a.incidence+=(incidence-a.incidence)*(-Math.expm1(-h*6.8));
 const turn=G0*a.load/Math.max(.01,speed);
 const vectorAssist=smooth(180,850,speed)*(.036+.038*steering);
 yawRate=sinBank*(turn/Math.max(.24,cosPath)+vectorAssist*(1-.8*a.separation));
 yaw+=h*yawRate;
 const parasitic=1.24*density*(speed/85)**2/(1+speed/436+(speed/1190)**2);
 const wave=transonic*7.5*density;
 const induced=.695*a.load*a.load/Math.max(.001,q);
 const drag=parasitic+wave+induced+9*a.separation*Math.min(q,2);
 const thrust=(.2+.8*engine)*(100+.22*Math.min(5000,speed));
 const airbrake=a.brake*brakeUpgrade*speed*(.19+.33*speed/(speed+410));
 const drive=a.spool*thrust*(1-a.brake);
 // Rotate air velocity with lift, integrate thrust/drag along it, then
 // apply gravity in world space. A stationary aircraft falls straight down.
 const axial=Math.max(0,speed+(drive-drag-airbrake)*h);
 // Attitude jets supply only the pitch rate the wings cannot deliver.
 // Turn the velocity vector without adding speed or cancelling gravity.
 const pull=a.stick>0;
 const wingRate=G0*Math.max(0,pull?pullLimit-trim:trim+pushLimit)/Math.max(.01,speed);
 const desired=(.205+.176/(1+speed/440)+.045*steering)*(pull?1.12:1);
 const assist=smooth(35,85,speed)*(pull?smooth(105,165,speed):1)*(1-a.separation);
 const jetRate=a.stick*assist*Math.max(0,desired-wingRate);
 const angle=clamp(pitch+h*(turn+jetRate)*cosBank,-Math.PI/2,1.48);
 const horizontal=axial*Math.cos(angle),vertical=axial*Math.sin(angle)-G0*h;
 const path=Math.atan2(vertical,horizontal);
 pitchRate=(path-pitch)/h;
 pitch=path;
 speed=Math.min(speedCap(),Math.hypot(horizontal,vertical));
}
function flightSurface(x,z){
 const mix=biomeMix(x,z),raw=naturalHeight(x,z,mix),pool=hydrology(x,z,raw,mix[0]);
 return Math.max(0,pool&&pool.depth>0?pool.level:terraceHeight(x,z,pool?pool.h:raw));
}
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
  if(y<Math.max(0,floor)+radius||townObstacle(x,z,y,5)||stationBlocked(x,z,y,4)||landmarkFlightObstacle(x,y,z)){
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
function stallReference(){
 return 85/Math.sqrt(3.05*(.30+.70*Math.exp(-Math.max(0,pos[1])/9300)));
}
function approachIssue(){
 if(air.stalled||air.separation>.28)return 'Release pitch and add thrust to recover';
 if(speed<1.06*stallReference())return bindText('boost')+' · Gain airspeed to land';
 if(!Number.isFinite(speed)||speed>300)return bindText('brake')+' · Slow to 1,080 km/h, then '+bindText('land')+' to land';
 if(Math.abs(roll)>.47)return 'Level the wings to land';
 if(Math.abs(pitch)>.32||Math.abs(speed*Math.sin(pitch)+windY)>48)return 'Level your flight path to land';
 return '';
}
function flightWarning(){
 if(mode!=='flight'||photo||!active)return '';
 if(air.stalled||air.separation>.42)return 'Stall · Ease off pitch + hold '+bindText('boost')+' for thrust';
 if(air.terrain>0)return 'Terrain ahead · Pull up';
 if(air.warning)return 'Near stall · Ease off pitch + add thrust';
 if(air.recovery>0&&pitch<-.19){
  if(speed<stallReference()*1.24)return 'Recovering · Release brake and add thrust';
  return 'Lift restored · Gently pull up with '+bindText(invertPitch?'pitchDown':'pitchUp');
 }
 return '';
}



// Measure rendered frames after frame limiting. Ignore pauses and tab switches.
let qualityMs=0,qualityFrames=0,qualityGround=null,qualityFast=0;
function tuneResolution(ms,ground,target){
 if(!active||document.hidden||!cfg.adaptive||ms>5000||ground!==qualityGround){
  qualityMs=qualityFrames=qualityFast=0;qualityGround=ground;return;
 }
 // A single shader compilation should not lower quality. Repeated long
 // frames still have to engage the adaptive floor on software renderers.
 qualityMs+=Math.min(ms,250);qualityFrames++;
 if(qualityMs<1000)return;
 const rate=1000*qualityFrames/qualityMs;
 qualityFrames=qualityMs=0;
 const low=ground?Math.min(43,target*.85):38;
 const high=ground?Math.min(55,target*.96):55;
 const floor=ground?[.45,.70,.80][cfg.groundDetail]??.80:.45;
 const current=ground?groundRenderScale:renderScale;
 qualityFast=rate>high?qualityFast+1:0;
 let next=current;
 if(rate<low)next=Math.max(floor,current-(rate<low*.65?.12:.06));
 else if(qualityFast>=3){next=Math.min(1,current+.05);qualityFast=0}
 if(ground)groundRenderScale=next;else renderScale=next;
}
function frame(t){requestAnimationFrame(frame);if(document.hidden===true)return;if(gl.isContextLost&&gl.isContextLost())return;if(!begun&&!active&&worker&&!crashed){warmup();return;}
 if(chunks.size>0)cgTerrainReady();let frameGround=onGround();let targetFps=frameGround?cfg.groundFps:120;if(!active&&last&&t-last<(expUI?500:180))return;if(frameGround&&active){
 const interval=1000/targetFps;
 if(last&&t+.6<nextGroundFrame)return;
 // Preserve fractional frame time when refresh and target rates are not multiples.
 nextGroundFrame=(last&&nextGroundFrame&&t-nextGroundFrame<interval?nextGroundFrame:t)+interval;
}else nextGroundFrame=0;let realDt=last?Math.max(.001,(t-last)/1000):.016;let dt=Math.min(realDt,.075);last=t;fps=fps*.97+.03/realDt;flushTerrain(realDt*1000);flushScenery();tick++;tuneResolution(realDt*1000,frameGround,targetFps);let scale=frameGround?groundRenderScale*cfg.groundResolution/100:renderScale*cfg.resolution/100,dpr=Math.min(devicePixelRatio,frameGround&&cfg.groundDetail<2?1:1.25);let w=Math.max(1,Math.round(innerWidth*dpr*scale)),h=Math.max(1,Math.round(innerHeight*dpr*scale));if(c.width!==w||c.height!==h){c.width=w;c.height=h;gl.viewport(0,0,w,h)}if(active&&!photo&&mode==="flight"){
airAdvance(dt);}if(active&&mode==="landing"){let l=landing;l.t+=dt;let t=l.t,old=pos.slice();if(t<l.brakeTime){let q=clamp(t/l.brakeTime,0,1),travel=l.brakeTime*brakeIntegral(q);pos[0]=l.start[0]+l.vx*travel;pos[2]=l.start[2]+l.vz*travel;pos[1]=l.start[1]+l.vy*travel+l.brakeLift*easeLanding(0,1,q);pitch=lerp(l.initialPitch,l.profile.tilt,easeLanding(0,.38,q))*(1-easeLanding(.52,1,q));roll=lerp(l.initialRoll,0,easeLanding(0,.8,q));yaw=l.heading;}else if(t<l.alignEnd){let liftEnd=l.brakeTime+l.liftTime,u=easeLanding(liftEnd,l.alignEnd,t);pos[0]=lerp(l.stopX,l.x,u);pos[2]=lerp(l.stopZ,l.z,u);pos[1]=lerp(l.stopY,l.clearance,easeLanding(l.brakeTime,liftEnd,t));yaw=l.heading;pitch=0;roll=0;}else{if(l.finalY===null){let finalY=l.y;for(let dx of [-7,0,7])for(let dz of [-7,0,7])finalY=Math.max(finalY,ground(l.x+dx,l.z+dz)+3);l.finalY=finalY;l.descent=Math.max(3.8,Math.min(16,Math.sqrt(Math.max(0,l.clearance-finalY))*.28))/(1+(routeState.index>=14?.12:0));}let v=easeLanding(l.alignEnd,l.alignEnd+l.descent,t);pos[0]=l.x;pos[2]=l.z;pos[1]=lerp(l.clearance,l.finalY,v);pitch=roll=0;if(v>=1){pos[1]=l.finalY;audioImpact('ship',Math.hypot(l.vy,(l.clearance-l.finalY)/l.descent));mode="landed" ;if(!guideOn||townDist(LUMEN)>3600)msg("LANDED · READY TO EXPLORE")}}if(mode==="landing"&&t<l.alignEnd)pos[1]=Math.max(pos[1],flightSurface(pos[0],pos[2])+7);let moved=Math.hypot(pos[0]-old[0],pos[1]-old[1],pos[2]-old[2]);distance+=moved;speed=mode==="landed"?0:moved/Math.max(.001,dt);}if(active&&mode==="takeoff"){// Match the outgoing velocity at the end of the vertical launch.
 const old=pos.slice(),t=launch.t=launch.t+dt>5-1e-8?5:launch.t+dt,u=smooth(0,2.6,t),q=clamp((t-2.2)/2.8,0,1);
 const v=q*q*(3-2*q),tail=2.8*q*q*(q-1)*85;
 const horizontal=110*v+tail*Math.cos(.18);
 pos[1]=launch.p[1]+launch.lift*u+65*v+tail*Math.sin(.18);
 pitch=.18*v;pos[0]=launch.p[0]+Math.sin(yaw)*horizontal;pos[2]=launch.p[2]+Math.cos(yaw)*horizontal;
 const moved=Math.hypot(pos[0]-old[0],pos[1]-old[1],pos[2]-old[2]);
 distance+=moved;speed=t>=5?85:moved/dt;
 if(t>=5){airReset();windX=windY=windZ=0;mode="flight";launch=null;landing=null;clearGroundScenery();if(performance.now()>=routeAlertEnd)msg("FLIGHT CONTROL RESTORED")}}if(active&&mode==="walk"&&!photo&&tumble)riderStep(dt);else if(active&&mode==="walk"&&!photo&&!swim&&riding)bikeStep(dt);else if(active&&mode==="walk"&&!photo&&!swim&&!riding){let a=(held("forward")?1:0)-(held("back")?1:0),b=(held("right")?1:0)-(held("left")?1:0),sprint=held("sprint"),max=sprint?11:4.8,n=Math.max(1,Math.hypot(a,b)),alpha=1-Math.exp(-dt*(a||b?9:13));yaw+=((held("lookRight")?1:0)-(held("lookLeft")?1:0))*dt*1.5;pitch=clamp(pitch+((held("lookUp")?1:0)-(held("lookDown")?1:0))*dt,-1.35,1.35);walkVX+=((Math.sin(yaw)*a+Math.cos(yaw)*b)*max/n-walkVX)*alpha;walkVZ+=((Math.cos(yaw)*a-Math.sin(yaw)*b)*max/n-walkVZ)*alpha;if(jumpQueued&&jumpHeight<=.001){jumpVelocity=5.8;jumpHeight=.001;}jumpQueued=false;if(jumpHeight>0||jumpVelocity>0){jumpHeight+=(jumpVelocity-7.25*dt)*dt;jumpVelocity-=14.5*dt;if(jumpHeight<=0){landingBob=Math.min(.16,Math.abs(jumpVelocity)*.019);audioFootstep(true,Math.abs(jumpVelocity));jumpHeight=jumpVelocity=0;}}let ox=pos[0],oz=pos[2],steps=Math.max(1,Math.ceil(Math.hypot(walkVX,walkVZ)*dt/.18));let oldFoot=footGround(pos[0],pos[2]);function pass(x,z){if(groundBlocked(x,z,false,oldFoot+jumpHeight))return false;let h=footGround(x,z);if(h<=.1||h-oldFoot>=Math.max(.40,jumpHeight+.22)||oldFoot-h>=Math.max(.6,jumpHeight+.5)||waterAt(x,z)>=.65)return false;oldFoot=h;return true;}for(let i=0;i<steps&&(walkVX||walkVZ);i++){let x=pos[0]+walkVX*dt/steps,z=pos[2]+walkVZ*dt/steps;if(pass(x,z)){pos[0]=x;pos[2]=z;}else{if(pass(x,pos[2]))pos[0]=x;else walkVX=0;if(pass(pos[0],z))pos[2]=z;else walkVZ=0;}}let actual=Math.hypot(pos[0]-ox,pos[2]-oz)/Math.max(dt,.001),stride=sprint?2.6:1.8;let oldStep=Math.floor(walkPhase/Math.PI);walkPhase+=actual*dt*Math.PI*2/stride;if(jumpHeight<=.001&&actual>.7&&Math.floor(walkPhase/Math.PI)!==oldStep)audioFootstep(false);let amp=clamp(actual/max,0,1)*(jumpHeight>0?0:1),zoomFade=1/Math.max(1,viewFocal/.90);walkBob+=(Math.sin(walkPhase*2)*(sprint?.085:.043)*amp-walkBob)*(1-Math.exp(-dt*14));walkSway+=(Math.sin(walkPhase)*(sprint?.055:.027)*amp-walkSway)*(1-Math.exp(-dt*10));landingBob*=Math.exp(-dt*12);pos[1]=oldFoot+1.72+jumpHeight;}if(active&&swim&&!photo)swimStep(dt);if(photo)photoStep(dt);updateExp(t,dt);if(performance.now()-audioLastUpdate>(active?75:400))updateEnvAudio();watchGoals(dt);campaignTick(dt);if(campaignOn())campaignHud(t);boostFX+=((active&&mode==="flight"?air.spool*(1-air.brake):0)-boostFX)*(1-Math.exp(-dt*5));speedFX+=((active&&(mode==="flight"||mode==="landing")?clamp(Math.log1p(speed/150)/4,0,1):0)-speedFX)*(1-Math.exp(-dt*3));viewFocal+=((mode==="walk"?0.90*Math.pow(6,held("zoom")?Math.max(groundZoom,0.65):groundZoom):1.25-.065*speedFX-.045*boostFX)-viewFocal)*(1-Math.exp(-dt*8));if(gain){targetAudio(gain.gain,active&&musicEnabled&&!recordingMode?1.05*musicLevel/85:0,.35);if(musicFilter)targetAudio(musicFilter.frequency,swim?230:cockpit&&mode==='flight'?400:460,.55);if(musicPan.length&&tick%6===0){let l=ac.listener,fx=Math.sin(yaw),fz=-Math.cos(yaw);if(l.forwardX){l.forwardX.setTargetAtTime(fx,ac.currentTime,.35);l.forwardZ.setTargetAtTime(fz,ac.currentTime,.35);}else if(l.setOrientation)l.setOrientation(fx,0,fz,0,1,0);}}let f=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],r=[Math.cos(yaw),0,-Math.sin(yaw)],up=cross(f,r),rr=r.map((v,i)=>v*Math.cos(roll)+up[i]*Math.sin(roll)),uu=up.map((v,i)=>v*Math.cos(roll)-r[i]*Math.sin(roll));// Rotate visual airframe about its wing axis without rotating momentum.
if(mode==='flight'||mode==='landing'){
 const fade=mode==='flight'?1:1-smooth(0,.42,landing.t);
 const a=fade*clamp(air.incidence+air.buffet*.003*Math.sin(31*windClock),-1.505-pitch,1.505-pitch);
 const cf0=Math.cos(a),sf0=Math.sin(a),old=f;
 f=f.map((v,i)=>v*cf0+uu[i]*sf0);uu=uu.map((v,i)=>v*cf0-old[i]*sf0);
}
let fog=swim?[.045,.23,.28]:worldFog();gl.clearColor(...fog,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);let chaseF=f;
if(mode==='flight'||mode==='landing'){
 const angle=clamp(pitch,-1.235,1.365),flat=Math.cos(angle);
 const follow=.35*(1-smooth(1.05,1.29,Math.abs(pitch)));
 chaseF=norm([lerp(Math.sin(yaw)*flat,f[0],follow),lerp(Math.sin(angle),f[1],follow),lerp(Math.cos(yaw)*flat,f[2],follow)]);
}
let camera=pos.map((v,i)=>v-chaseF[i]*(34+2*boostFX+1.5*speedFX)+up[i]*12);if(mode==="landing"&&landing){let t=landing.t,end=landing.alignEnd+(landing.descent||5),blend=easeLanding(0,Math.min(1.0,landing.brakeTime*.5),t)*(1-easeLanding(landing.alignEnd,end,t)),pull=landing.profile.pull*blend;let heading=landing.heading;let steady=[pos[0]-Math.sin(heading)*(34+pull),pos[1]+12+pull*.35,pos[2]-Math.cos(heading)*(34+pull)];camera=camera.map((v,i)=>lerp(v,steady[i],blend));}let requiredLift=mode==="walk"?0:Math.max(0,Math.max(0,height(camera[0],camera[2]))+5-camera[1]);cameraLift=Math.max(requiredLift,cameraLift*Math.exp(-dt*3));camera[1]+=cameraLift;if(mode==="walk"){let fade=1/Math.max(1,viewFocal/.90);camera=[pos[0]+r[0]*walkSway*fade,pos[1]+(walkBob-landingBob)*fade,pos[2]+r[2]*walkSway*fade];}if((riding||tumble)&&!photo){if(riding)camera=bikeViewOrigin();let a=tumble?riderPitch():bikeViewPitch();f=[Math.sin(yaw)*Math.cos(a),Math.sin(a),Math.cos(yaw)*Math.cos(a)];}let cf=mode==="walk"?f:norm(pos.map((v,i)=>v+chaseF[i]*32-camera[i]));if(cockpit&&mode==='flight'&&!photo){camera=pos.map((v,i)=>v+f[i]*2.5+uu[i]*1.5);cf=f;}if(photo){camera=photo.p.slice();cf=[Math.sin(photo.yaw)*Math.cos(photo.pitch),Math.sin(photo.pitch),Math.cos(photo.yaw)*Math.cos(photo.pitch)];}cf=actionView(camera,cf);let cr=norm(cross([0,1,0],cf)),cu=cross(cf,cr);if(mode==='flight'&&!cockpit&&!photo){
 // Keep the horizon readable while giving the chase camera a fraction of bank.
 const lean=roll*.094+air.buffet*.004*Math.sin(windClock*24);
 cr=cr.map((v,i)=>v*Math.cos(lean)+cu[i]*Math.sin(lean));cu=cross(cf,cr);
}
if(tumble&&!tumble.bail&&!photo){
 let a=(tumble.bank<0?-1:1)*.19*smooth(0,.27,tumble.time)*(1-smooth(.06,.65,tumble.landed));
 cr=cr.map((v,i)=>v*Math.cos(a)+cu[i]*Math.sin(a));cu=cross(cf,cr);
}if(cockpit&&mode==='flight'&&!photo){cr=rr;cu=uu;}updatePlanarReflection(camera,cf,cr,cu,fog,w,h,t/1000,realDt);drawSky(camera,cf,cr,cu,fog,w/h,t/1000);currentCamera=camera;updateBeams(camera,f,uu);gl.uniform3fv(u.eye,camera);gl.uniform3fv(u.forward,cf);gl.uniform3fv(u.right,cr);gl.uniform3fv(u.up,cu);gl.uniform3fv(u.fog,fog);gl.uniform1f(u.aspect,w/h);gl.uniform1f(u.focal,viewFocal);gl.uniform1f(u.groundZoomFactor,mode==="walk"?Math.max(1,viewFocal/.90):1);gl.uniform1f(u.qualityFX,cfg.effects);gl.uniform1f(u.surfaceDetail,cfg.effects===2&&scale>.65?1:0);gl.uniform1f(u.worldTime,t/1000);gl.uniform1f(u.dayLight,worldLight);gl.uniform1f(u.solarPhase,expDay?expedition.clock:.5);gl.uniform1f(u.weatherHaze,swim?0:worldWeather.strength);gl.uniform1f(u.cloudVeil,!swim&&cfg.clouds&&(!onGround()||cfg.groundClouds)?cloudEntry:0);gl.uniform1f(u.underSea,swim?1:0);let ix=Math.floor(pos[0]/SIZE),iz=Math.floor(pos[2]/SIZE),origin=ix+','+iz;
const root=15360;let lodX=photo?camera[0]:pos[0],lodZ=photo?camera[2]:pos[2];zoomLOD=mode==="walk"?Math.min(2.6,Math.max(1,Math.sqrt(viewFocal/.90))):1;sceneryZoom=mode==="walk"?Math.min(3.2,Math.max(1,viewFocal/.90)):1;let grounded=groundApproach();groundReveal=grounded?Math.min(1,groundReveal+dt/2.4):0;let reveal=easeLanding(0,1,groundReveal);gl.uniform1f(u.sceneryReveal,1);let nextGroundLeaves=new Map(),groundVisible=[],localVillage=grounded?townAt(pos[0],pos[2],650):null;
function node(x,z,size){
 let cx=(x+.5)*size,cz=(z+.5)*size,dist=Math.max(Math.abs(cx-lodX),Math.abs(cz-lodZ));
 let segments=resolutionFor(x,z,size);
 return {x,z,size,segments,cx,cz,dist,k:x+','+z+','+size+','+segments};
}
let buildStart=performance.now(),made=0;
function ready(tile){let m=chunks.get(tile.k);if(m){m.used=tick;return true}if(pending.has(tile.k))return false;if(worker){if(pending.size>=6)return false;pending.set(tile.k,tick);worker.postMessage({...tile,epoch});}else{if(made>=1||(chunks.size&&performance.now()-buildStart>5))return false;chunks.set(tile.k,uploadTerrain(buildTerrain(tile.x,tile.z,tile.segments,tile.size)));made++;return true;}return false}
function visible(tile){
 // At 180 m underwater fog transmits less than one part in a thousand.
 if(swim&&tile.dist>tile.size*.5+180)return false;
 if(grounded&&tile.dist<Math.max(95,tile.size*.72))return true;let m=chunks.get(tile.k),lo=m?m.minY-200-Math.min(900,tile.size*.05):0,hi=m?m.maxY+Math.min(1400,tile.size*.08):16000,dy=(lo+hi)*.5-camera[1],dx=tile.cx-camera[0],dz=tile.cz-camera[2],rad=Math.hypot(tile.size*.71,(hi-lo)*.5),depth=dx*cf[0]+dy*cf[1]+dz*cf[2],side=dx*cr[0]+dy*cr[1]+dz*cr[2],vertical=dx*cu[0]+dy*cu[1]+dz*cu[2];return !(depth+rad<0||Math.abs(side)>Math.max(0,depth)*w/h/viewFocal+rad*(1+w/h)||Math.abs(vertical)>Math.max(0,depth)/viewFocal+rad*1.8)}
// Only a few airborne quadtree transitions may begin per frame. During
// landing and ground play the exact selected leaf remains the sole surface.
let terrainTransitions=0;const transitionBudget=lodTransitionBudget(cfg.quality,realDt);
function terrainDraw(m,mask=0){
 if(mask>=0)recordReflectionTerrain(m,camera);
 if(mask!==0)gl.uniform1f(u.lodFade,mask);
 draw(m);if(m.water)draw(m.water);
 if(mask!==0)gl.uniform1f(u.lodFade,0);
}
function visit(tile,checked=false){
 if(!checked&&!visible(tile))return;
 if(!ready(tile))return;
 const m=chunks.get(tile.k),runway=runwayApproachTile(tile);
 let split=runway||(tile.size>SIZE&&tile.dist<tile.size*(m.split?2.68:2.2)*terrainDetailReach(cfg.quality,grounded,swim?0:currentLodScale()))||(grounded&&tile.size<=SIZE&&tile.size>60&&tile.dist<({1920:900,960:550,480:320,240:150,120:125}[tile.size]||0)*[.85,1.2,1.65][cfg.groundDetail]*(tile.dist<150?1:zoomLOD)*(m.split?1.12:1)*lodAreaMultiplier(cfg.quality,swim?0:currentLodScale()));
 if(grounded&&tile.size>60&&tile.dist<650){
  let village=localVillage;if(village&&Math.abs(tile.cx-village.x)<tile.size*.5+110&&Math.abs(tile.cz-village.z)<tile.size*.5+110)split=true;
 }
 let mix=m.lodMix??(m.split?1:0),children=[],complete=false;
 if(split||mix>0){
  for(let j=0;j<2;j++)for(let i=0;i<2;i++)children.push(node(tile.x*2+i,tile.z*2+j,tile.size/2));
  children.sort((a,b)=>a.dist-b.dist);complete=true;
  for(let child of children)if(split?!ready(child):!chunks.has(child.k))complete=false;
 }
 if(!complete)split=false;
 const canBlend=complete&&!grounded&&!runway&&tile.size>SIZE&&transitionBudget>0&&active;
 if(canBlend){
  const transitioning=mix>0&&mix<1,changed=split?mix<1:mix>0;
  if(changed&&terrainTransitions<transitionBudget){
   mix=terrainLodMix(mix,split,realDt);terrainTransitions++;
  }else if(changed&&transitioning)mix=split?1:0;
 }else mix=split?1:0;
 m.lodMix=mix;m.split=split;
 if(complete&&mix>0&&mix<1){
  // Complementary pixel masks avoid double-depth surfaces and keep water
  // on the same LOD as its owning terrain throughout the transition.
  terrainDraw(m,-mix);
  for(const child of children){let c=chunks.get(child.k);c.used=tick;terrainDraw(c,mix);}
  return;
 }
 if(complete&&mix>=1){
  for(const child of children)visit(child);
  return;
 }
 terrainDraw(m);
 if(grounded){nextGroundLeaves.set(tile.x+","+tile.z+","+tile.size,m);if(tile.size<=480)groundVisible.push({tile,m})}
}

let roots=[],rx=Math.floor(lodX/root),rz=Math.floor(lodZ/root),viewDistance=(onGround()?cfg.groundView:cfg.view)*1000,rradius=Math.ceil(viewDistance/root);for(let z=rz-rradius;z<=rz+rradius;z++)for(let x=rx-rradius;x<=rx+rradius;x++){let n=node(x,z,root);if(n.dist<=viewDistance+root*.5&&visible(n))roots.push(n)}roots.sort((a,b)=>a.dist-b.dist);
// Coarse coverage first, but give near refinements a chance every few frames.
updateCanopy(camera,grounded);gl.uniform1f(u.cloudShade,grounded?cfg.groundClouds:cfg.clouds);gl.uniform1f(u.groundTextures,cfg.groundTextures);gl.uniform1f(u.groundPixels,h);gl.uniform1f(u.groundMaterial,reveal);gl.uniform1f(u.landPass,1);for(let n of roots)visit(n,true);gl.uniform1f(u.landPass,0);gl.uniform1f(u.groundMaterial,0);if(grounded){groundLeaves=nextGroundLeaves;if(!swim)drawGroundScenery(groundVisible);}
if(tick%90===0){for(let [k,m] of chunks)if(tick-m.used>480){freeMesh(m);chunks.delete(k)}let budget=[48,96,160][cfg.quality]*1024*1024;if(meshBytes>budget){let old=[...chunks].filter(([k,m])=>tick-m.used>2).sort((a,b)=>a[1].used-b[1].used);for(let [k,m] of old){freeMesh(m);chunks.delete(k);if(meshBytes<=budget)break}}}
if(tick%4===1){scanTowns(t);scanRelics(t);}if(!swim){drawTowns(t,grounded);drawRelics(grounded);drawLandmarks(t,grounded);}
drawStations(camera);drawWildlife(t);drawSeaFloor();drawBicycle();if(tick%8===1){updateTownHUD();let relic=nearestRelic();if(relic&&relic.d<20000+0*8000){let el=document.querySelector("#shipProgress");if(el)el.textContent+="\nCOSMETIC SIGNAL · "+SKINS[relic.r.type].name.toUpperCase()+"\n"+headingText(relic.r)+" · "+(relic.d>=1000?(relic.d/1000).toFixed(1)+" KM":Math.round(relic.d)+" M")+(mode==='walk'&&!swim&&relic.d<=3.5?"\n"+keyLabel(bindings.loot.find(Boolean))+" · COLLECT FINISH":"");}}if(!swim&&(!onGround()||cfg.groundPlants>0))drawDetails(camera,cf,cr,cu,w/h,realDt);if(tick%120===0)for(let [k,m] of detailCache)if(tick-m.used>240){gl.deleteBuffer(m.b);detailCache.delete(k)}if(!swim){if(mode==="walk"&&park){let saved=pos;pos=park.p;drawShip([Math.cos(park.yaw),0,-Math.sin(park.yaw)],[0,1,0],[Math.sin(park.yaw),0,Math.cos(park.yaw)],camera);pos=saved}else if(!cockpit||mode!=="flight"||photo)drawShip(rr,uu,f,camera);drawLandingGear(camera);}drawHalos(cf,cr,cu,w,h);drawClouds(camera,cf,cr,cu,fog,w/h,t/1000);drawMotion(dt);drawExpFX(t,dt,cf,cr,cu);drawBloom(w,h,realDt);if(shot){shot=false;saveScreenshot();}if(tick%8===1){expHUD();if(mode==='walk'&&!swim&&!tumble&&!progress.bicycle){let b=bicycleSite(townAt(pos[0],pos[2]));if(b&&Math.hypot(b.x-pos[0],b.z-pos[2])<3)msg(keyLabel(bindings.bike.find(Boolean))+' · DISCOVER LOST BICYCLE');}}flightDisplay(t);aimAt(camera,cf,cr,cu,w/h);if(tick%8===1||mode==="flight"&&tick%3===1)updateNotice(flightError||flightWarning()||(performance.now()<messageUntil?groundMessage:!$('guide').hidden?'':riding||swim||tumble||campaignOn()&&mode==="walk"?'':mode==="walk"?`${progress.bicycle?"ON FOOT · "+keyLabel(bindings.bike.find(Boolean))+" SUMMON BIKE":"ON FOOT"} · SHIP ${Math.round(Math.hypot(pos[0]-park.p[0],pos[2]-park.p[2]))} M · ${keyLabel(bindings.board.find(Boolean))} BOARD${nearbyFeatureText()}`:mode==="landed"?(groundReady()?`LANDED · ${keyLabel(bindings.board.find(Boolean))} EXIT · ${keyLabel(bindings.land.find(Boolean))} TAKE OFF`:"LANDED · LOADING LOCAL TERRAIN"):mode==="landing"?(landing.t<landing.brakeTime?"LANDING · RETRO BRAKING":landing.t<landing.alignEnd?"LANDING · SITE ALIGNMENT":"LANDING · CONTROLLED DESCENT"):flash>0?'TERRAIN WARNING':''),t)}updateQuickGuide();loadLocation();requestAnimationFrame(frame);
})();
