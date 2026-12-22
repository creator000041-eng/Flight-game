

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
c.addEventListener('webglcontextlost',e=>{e.preventDefault();active=false;keys={};cgPlay(false);try{saveLocation();saveProgress();saveExp();updateEnvAudio();if(gain&&ac)gain.gain.setTargetAtTime(0,ac.currentTime,.1);}catch(_){}document.body.classList.remove('playing','photoMode');
 $('expPanel').style.display=$('settings').style.display=$('crash').style.display=$('photoHelp').style.display='none';
 menu.style.display='grid';menu.innerHTML='<article><h2>Graphics connection lost</h2><p>Reload to continue. Saved discoveries and upgrades are retained.</p><button id="recoverGraphics">RELOAD GAME</button></article>';document.getElementById('recoverGraphics').onclick=()=>location.reload();});
const derivatives=!!gl.getExtension("OES_standard_derivatives");const derivativeHeader=derivatives?"#extension GL_OES_standard_derivatives : enable\n":"";const logDepth=!!gl.getExtension("EXT_frag_depth");const depthHeader=logDepth?"#extension GL_EXT_frag_depth : enable\n":"";const depthWrite=logDepth?"gl_FragDepthEXT=log2(1.0+max(0.0,depth))/log2(1.0+300000.0);":"";// Clip in linear eye space. A log transform on vertices behind the eye
// moves the far clip plane through large triangles that straddle the camera.
// The fragment shader still writes logarithmic depth when supported.
const projection="z*1.0000005-0.16";
const vs=`uniform float worldTime,groundTextures,groundMaterial;uniform vec3 sunDir;uniform vec4 treeShade[8];attribute vec3 p;attribute vec3 color;uniform vec3 eye,right,up,forward;uniform float aspect,focal;uniform vec3 shipOffset,tileOrigin,tileOffset,shipR,shipU,shipF;uniform float shipMode,tileMode;varying vec3 v;varying float waterMask;varying float depth;varying float altitude;varying vec2 worldXZ,detailXZ;varying vec3 eyeDelta;void main(){vec3 pp=shipMode>.5?shipR*p.x+shipU*p.y+shipF*p.z:p;altitude=shipMode>0.5?eye.y+shipOffset.y+pp.y:p.y;worldXZ=shipMode>0.5?eye.xz+shipOffset.xz+pp.xz:(tileMode>.5?p.xz+tileOrigin.xz:p.xz);detailXZ=p.xz+mod(tileOrigin.xz,8192.);vec3 d=shipMode>0.5?pp+shipOffset:(tileMode>.5?p+tileOffset:p-eye);if(color.r>=10.&&groundTextures>1.5&&dot(d,d)<40000.){
 float ripple=sin(worldTime*1.71+detailXZ.x*.53+detailXZ.y*.34+altitude*.9);
 float sway=sin(worldTime*.85+detailXZ.x*.19+detailXZ.y*.21);
 d.xz+=vec2(.048,.022)*(sway+ripple*(color.r>=12.?.63:.23))*(1.-smoothstep(120.,200.,length(d)));
}
eyeDelta=d;float z=dot(d,forward);float x=dot(d,right),y=dot(d,up);gl_Position=vec4(x/aspect*focal,y*focal,${projection},z);v=abs(color);
if(groundMaterial>.001&&groundTextures>2.5&&dot(d.xz,d.xz)<2304.&&color.r>=0.){
 float shade=0.;
 for(int i=0;i<8;i++){
  vec4 t=treeShade[i];vec2 p=d.xz-t.xy;
  vec2 q=p+sunDir.xz*t.z*.49;
  float crown=1.-smoothstep(.008,.13,dot(q,q)/(t.z*t.z+.01));
  float base=1.-smoothstep(.001,.012,dot(p,p)/(t.z*t.z+.01));
  shade=max(shade,t.w*(.23*crown+.26*base));
 }
 v*=1.-shade*groundMaterial;
}
waterMask=color.b<0.?-1.:(color.r<0.?1.:0.);depth=z;}`;const fs=`${depthHeader}${derivativeHeader}precision highp float;varying vec3 v;varying float waterMask;varying float depth;varying float altitude;varying vec2 worldXZ,detailXZ;varying vec3 eyeDelta;uniform vec3 fog;uniform vec3 eye;uniform float runwayLight,cloudShade,landPass;
uniform vec4 shipLamp,cycleLamp;
uniform vec4 shipShade,bikeShade;
uniform vec3 sunDir;
uniform vec3 shipBeam,cycleBeam;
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
uniform float surfaceDetail,worldTime,groundMaterial,groundZoomFactor,qualityFX,sceneryReveal,groundTextures,groundPixels,effectAlpha,dayLight,weatherHaze,underSea,solarPhase;
float h(vec2 p){return fract(sin(dot(mod(p,4096.),vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
// Periodic, world-anchored mineral grains and mottled ground.
float gh3(vec3 p,float period){p=mod(p,period);p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float gn3(vec3 p,float period){vec3 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(mix(gh3(i,period),gh3(i+vec3(1,0,0),period),q.x),mix(gh3(i+vec3(0,1,0),period),gh3(i+vec3(1,1,0),period),q.x),q.y),mix(mix(gh3(i+vec3(0,0,1),period),gh3(i+vec3(1,0,1),period),q.x),mix(gh3(i+vec3(0,1,1),period),gh3(i+vec3(1,1,1),period),q.x),q.y),q.z);}
float mist(vec2 p,float y){float weather=n(p/18000.+vec2(13.,81.));float patch=smoothstep(.31,.67,weather)*smoothstep(.18,.57,n(p/6300.+vec2(5.,17.)));float ceiling=400.+1750.*n(p/11000.+vec2(19.,23.));float low=exp(-max(y-100.,0.)/max(160.,ceiling*.48));float layer=exp(-pow((y-ceiling)/(160.+ceiling*.22),2.));return patch*(.000092*low+.000060*layer);}
void main(){if(depth<.08)discard;if(underSea>.5&&waterMask>.5)discard;if(sceneryReveal<.999){vec2 p=mod(floor(gl_FragCoord.xy),4.);float threshold=mod(p.x*2.+p.y*3.+mod(p.x+p.y,2.)*7.,16.)/16.;if(sceneryReveal<=threshold)discard;}float d=max(depth,0.);float opticalD=d/max(1.,groundZoomFactor);float a=0.,b=0.;if(d>90.&&qualityFX>1.5){a=mist(mix(eye.xz,worldXZ,.35),mix(eye.y,altitude,.35));b=mist(mix(eye.xz,worldXZ,.78),mix(eye.y,altitude,.78));}else if(d>90.&&qualityFX>.5){a=mist(mix(eye.xz,worldXZ,.6),mix(eye.y,altitude,.6));b=a;}float rangeM=length(eyeDelta);float down=clamp((eye.y-altitude)/max(1.,rangeM),0.,1.);float clearView=smoothstep(1800.,8500.,eye.y)*smoothstep(.12,.75,down);// Radial distance keeps the fog stable as the view turns. Approximate
// the low layer along the sightline rather than fogging a whole mountain.
float lowLayer=1.-smoothstep(80.,1650.,max(0.,mix(eye.y,altitude,.58)));
float patch=(a+b)*.5*smoothstep(90.,400.,rangeM);
float density=mix(.000029,.000006,clearView)+.000055*weatherHaze;
density+=(patch+.000023*lowLayer*lowLayer)*mix(1.,.30,clearView);
float dawn=1.-smoothstep(.09,.42,abs(sin((solarPhase-.25)*6.283185)));
density+=.00009*dawn*(1.-clearView);
float f=1.-exp(-rangeM*density);float timber=v.r>=8.?v.r:0.;vec3 surface=v;
bool windowPane=v.g>2.;
if(windowPane)surface.g=.714*surface.r;
if(timber>0.)surface.r=mod(v.r,2.);
if(underSea>.5)f=1.-exp(-d*.040);vec3 materialPos=vec3(detailXZ.x,altitude,detailXZ.y);float pixelFoot=max(.004,opticalD/max(100.,groundPixels)*1.9);float cliffWeight=0.;float landLight=1.;${derivatives?`if(groundMaterial>.001&&groundTextures>.5){vec3 ddx=dFdx(materialPos),ddy=dFdy(materialPos);vec3 nn=cross(ddx,ddy);float lenN=max(length(nn),.0000001);cliffWeight=1.-smoothstep(.30,.78,abs(nn.y)/lenN);vec3 normLand=nn/lenN;if(normLand.y<0.)normLand=-normLand;landLight=mix(1.,.77+.37*max(0.,dot(normLand,sunDir)),groundMaterial*dayLight);pixelFoot=max(.004,max(length(ddx),length(ddy)));}`:''}if(surfaceDetail>.5&&d<6500.&&(groundMaterial>.001||waterMask>.05||d>150.)){float nearFade=1.-smoothstep(700.,6500.,d);if(waterMask>.25){vec2 q=mod(detailXZ,8192.);float wave=sin(q.x*.022+q.y*.013+worldTime*.7)*sin(q.y*.047-q.x*.021-worldTime*.4);surface+=vec3(.012,.019,.023)*wave*nearFade*waterMask;}else if(altitude>0.){vec2 q=mod(detailXZ,8192.);float grain=n(q/9.);surface*=1.+(grain-.5)*.11*nearFade;}}if(groundTextures>.5&&groundMaterial>.001&&(altitude>.02||underSea>.5)&&waterMask<.25&&opticalD<4500.){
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
if(timber>0.&&opticalD<165.&&groundTextures>.5){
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
  if(timber>11.&&pattern<.42*closeUp)discard;
  surface*=1.+closeUp*((pattern-.5)*1.12+.13*smoothstep(.56,.71,speckle));
  float backlight=max(0.,dot(normalize(eyeDelta),sunDir));
  surface+=vec3(.094,.101,.027)*backlight*backlight*dayLight*closeUp*clusters;
 }
}
if(waterMask<-.5){
  float spray=n(vec2(detailXZ.x*.42,altitude*.045+worldTime*2.9));
  surface=mix(v,vec3(.91,.99,1.),.48*spray+.28*(1.-smoothstep(170.,235.,altitude)));
 }
 if(waterMask>.05){float wet=smoothstep(.12,.82,waterMask);vec2 q=mod(detailXZ,8192.);float distFade=1.-smoothstep(120.,1800.,opticalD);float ripple=0.;
 if(distFade>.001&&pixelFoot<1.9){
  ripple=sin(q.x*.64964+q.y*.36049-worldTime*1.45)*.6+sin(q.x*1.23025-q.y*.53996+worldTime*1.8)*.4;
 }float viewUp=abs(altitude-eye.y)/max(1.,length(eyeDelta));float skyMix=pow(1.-clamp(viewUp,0.,1.),3.);vec3 liquid=mix(surface,mix(vec3(.12,.22,.31),vec3(.47,.66,.78),dayLight),skyMix*.60);liquid+=vec3(.030,.041,.047)*ripple*distFade*(1.-smoothstep(.25,1.9,pixelFoot));liquid=mix(liquid,liquid*vec3(.84,.94,.92),.12*(1.-skyMix));if(qualityFX>.5&&distFade>.01){
  float glint=max(0.,dot(normalize(eyeDelta)*vec3(1.,-1.,1.),sunDir)+ripple*.024);
  liquid+=vec3(.23,.20,.14)*smoothstep(.935,1.02,glint)*dayLight*distFade*(1.-weatherHaze);
 }
 if(groundTextures>2.5&&underSea<.5&&distFade>.005){
   // Reflect the sky gradient and sun across animated wave normals.
   vec3 incoming=normalize(eyeDelta);
   float fineWave=(1.-smoothstep(.16,.68,pixelFoot))*sin(q.x*1.82+q.y*.77+worldTime*1.43)*sin(q.y*2.51-worldTime*.83);
   vec3 normal=normalize(vec3(.046*ripple,1.,.037*(ripple+fineWave*distFade)));
   vec3 reflected=reflect(incoming,normal);
   float skyHeight=sqrt(clamp(reflected.y,0.,1.));
   vec3 skyTint=mix(fog,vec3(.126,.366,.578)*dayLight,skyHeight);
   float fresnel=.064+.46*pow(1.-clamp(-dot(incoming,normal),0.,1.),4.);
   float horizon=pow(1.-skyHeight,3.);
   skyTint+=vec3(.28,.105,.045)*horizon*dayLight*(1.-smoothstep(.0,.44,abs(sunDir.y)));
   liquid=mix(liquid,skyTint,fresnel*distFade);
   float flare=clamp(dot(reflected,sunDir),0.,1.);
   liquid+=vec3(.54,.43,.30)*pow(flare,196.)*(1.-weatherHaze)*dayLight*distFade;
  }
 float foam=smoothstep(.39,.75,v.r)*smoothstep(.28,.72,v.g);if(qualityFX>.5&&distFade>.01&&foam>.01){float streak=sin(q.x*.91+q.y*1.37-worldTime*3.)*.5+.5;liquid=mix(liquid,vec3(.82,.89,.89),foam*streak*.34*distFade);}surface=mix(surface,liquid,wet);}${depthWrite}
 surface*=mix(vec3(1.),vec3(1.16,1.025,.92),dawn*dayLight);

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
  surface=surface*(1.+slopeLight)+cool*strength;
 }`:''}
 // Face normals from the camera-relative position follow moving meshes.
 // Terrain and water have their own light models.
 if(landPass<.5&&underSea<.5&&waterMask<.05&&timber<.5){
  float sunWeight=dayLight*(1.-.76*weatherHaze);
  vec3 skyFill=mix(vec3(.90,.97,1.10),vec3(.97,1.,1.05),dayLight);
  vec3 keyTint=mix(vec3(1.,.98,.91),vec3(1.,.70,.42),dawn);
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
  surface+=v*lamp*(.22+.48*(1.-dayLight));
  if(qualityFX>.5&&d<55.){
   vec2 q=materialPos.xz*.85+vec2(.24,-.19)*worldTime;
   float l=sin(q.x+sin(1.4*q.y))+.75*sin(1.6*q.y+.6*sin(q.x-worldTime*.4));
   float line=1.-smoothstep(.0,.21,abs(l));
   surface+=vec3(.08,.15,.13)*line*dayLight*transmission.g*(1.-smoothstep(20.,55.,d));
  }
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
 surface+=light*(.11+.75*min(v,vec3(1.)))*(1.-.68*dayLight);
}
if(underSea<.5){
 // Tagged amber panes and hot exhaust cores retain their own radiance.
 if(windowPane)surface=mix(surface,vec3(1.,.66,.29),.88*(1.-dayLight));
 if(v.b>1.35&&v.g>1.)surface=max(surface,vec3(.38,.91,1.));
}
if(runwayLight>.5){
  surface=v;
  f=min(f,.16+.62*smoothstep(2000.,19000.,d));
}
gl_FragColor=vec4(mix(surface,fog,clamp(f,0.,.995)),effectAlpha);}`;function shader(t,s){let a=gl.createShader(t);gl.shaderSource(a,s);gl.compileShader(a);if(!gl.getShaderParameter(a,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(a));return a}let program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);let pa=gl.getAttribLocation(program,'p'),ca=gl.getAttribLocation(program,'color');gl.enableVertexAttribArray(pa);gl.enableVertexAttribArray(ca);const u={};for(let n of ['landPass','cloudShade','runwayLight','sunDir','shipShade','bikeShade','shipLamp','shipBeam','cycleLamp','cycleBeam','eye','right','up','forward','aspect','focal','fog','shipOffset','shipMode','tileOrigin','tileOffset','tileMode','shipR','shipU','shipF','surfaceDetail','worldTime','groundMaterial','groundZoomFactor','qualityFX','sceneryReveal','groundTextures','groundPixels','effectAlpha','dayLight','solarPhase','weatherHaze','underSea'])u[n]=gl.getUniformLocation(program,n);gl.uniform1f(u.effectAlpha,1);gl.enable(gl.DEPTH_TEST);
const skyVS=`attribute vec2 screen;varying vec2 uv;void main(){uv=screen;gl_Position=vec4(screen,0.,1.);}`;
const skyFS=`precision highp float;varying vec2 uv;uniform vec3 eye,forward,right,up,fog;uniform float aspect,clock,clouds,focal,dayLight,dayPhase,twilight,aurora,weatherHaze,underSea;
float hash2(vec2 p){p=mod(p,4096.);return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash2(i),hash2(i+vec2(1.,0.)),f.x),mix(hash2(i+vec2(0.,1.)),hash2(i+vec2(1.,1.)),f.x),f.y);}
float fb(vec2 p){return noise2(p)*.53+noise2(p*2.03+17.)*.27+noise2(p*4.11-21.)*.13+noise2(p*8.23+9.)*.07;}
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
 col=mix(col,fog,(1.-smoothstep(0.,.065,elev))*.38);
 col+=vec3(.10,.085,.05)*pow(sunDot,150.)*dayLight*(1.-weatherHaze);
 col+=vec3(1.,.475,.185)*pow(sunDot,14.)*twilight*.38;col+=vec3(.139,.044,.021)*exp(-elev*7.)*twilight*(.4+.6*sunDot);col+=vec3(1.,.94,.705)*smoothstep(.9983,.9988,sunDot)*(1.-weatherHaze*.8)*dayLight;col+=vec3(.73,.84,1.)*(smoothstep(.9992,.99965,moonDot)+.16*pow(moonDot,92.))*(1.-dayLight)*(1.-weatherHaze*.85);
 col+=vec3(.085,.047,.023)*exp(-elev*10.)*dayLight*(1.-weatherHaze);if(dayLight<.90&&ray.y>0.&&underSea<.5){vec2 st=vec2(atan(ray.z,ray.x),asin(clamp(ray.y,-1.,1.)))*220.;float star=step(.995,hash2(floor(st)))*(1.-smoothstep(.08,.26,length(fract(st)-.5)))*smoothstep(0.,.15,ray.y)*(1.-dayLight)*(1.-weatherHaze);col+=vec3(.7,.85,1.)*star;}col+=vec3(.13,.095,.045)*pow(sunDot,48.)*dayLight*(1.-weatherHaze)*smoothstep(-.09,.05,ray.y);if(aurora>.01&&ray.y>.0){float az=atan(ray.z,ray.x),wave=.28+.10*sin(az*5.+clock*.02)+.045*sin(az*13.);float arc=(ray.y-wave)/.055;float ribbon=exp(-arc*arc)*fb(vec2(az*14.,ray.y*8.-clock*.018));col+=mix(vec3(.09,.45,.27),vec3(.23,.16,.49),smoothstep(.28,.5,ray.y))*ribbon*aurora*1.8;}gl_FragColor=vec4(col,1.);}`;
let skyProgram=gl.createProgram();gl.attachShader(skyProgram,shader(gl.VERTEX_SHADER,skyVS));gl.attachShader(skyProgram,shader(gl.FRAGMENT_SHADER,skyFS));gl.linkProgram(skyProgram);if(!gl.getProgramParameter(skyProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(skyProgram));let skyA=gl.getAttribLocation(skyProgram,'screen'),skyU={};for(let n of ['eye','forward','right','up','fog','aspect','clock','clouds','focal','dayLight','dayPhase','twilight','aurora','weatherHaze','underSea'])skyU[n]=gl.getUniformLocation(skyProgram,n);let skyBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,skyBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
function drawSky(camera,cf,cr,cu,fog,aspect,time){gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.useProgram(skyProgram);gl.disableVertexAttribArray(pa);gl.disableVertexAttribArray(ca);gl.enableVertexAttribArray(skyA);gl.bindBuffer(gl.ARRAY_BUFFER,skyBuffer);gl.vertexAttribPointer(skyA,2,gl.FLOAT,false,0,0);for(let [n,v] of [['eye',camera],['forward',cf],['right',cr],['up',cu],['fog',fog]])gl.uniform3fv(skyU[n],v);gl.uniform1f(skyU.aspect,aspect);gl.uniform1f(skyU.focal,viewFocal);gl.uniform1f(skyU.clock,time);gl.uniform1f(skyU.clouds,cfg.clouds);gl.uniform1f(skyU.dayLight,worldLight);gl.uniform1f(skyU.dayPhase,expDay?expedition.clock:.5);gl.uniform1f(skyU.twilight,worldTwilight);gl.uniform1f(skyU.aurora,worldAurora);gl.uniform1f(skyU.weatherHaze,worldWeather.strength);gl.uniform1f(skyU.underSea,swim?1:0);gl.drawArrays(gl.TRIANGLES,0,3);gl.disableVertexAttribArray(skyA);gl.useProgram(program);gl.enableVertexAttribArray(pa);gl.enableVertexAttribArray(ca);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);}

// Each slice has a fixed world-space footprint. The camera basis is only
// used for projection, so banking and pitching cannot rotate the cloud.
const cloudVS=`attribute vec2 corner;
uniform vec3 eye,forward,right,up;
uniform float aspect,level,angle,focal,rise;
uniform vec2 center,radii;
varying vec2 local;
varying vec3 relative;
varying float depth;
void main(){
 local=corner;
 vec2 p=corner*radii;
 float c=cos(angle),s=sin(angle);
 vec2 q=vec2(c*p.x-s*p.y,s*p.x+c*p.y);
 relative=vec3(center.x-eye.x,level-eye.y,center.y-eye.z)+vec3(q.x,rise*corner.y,q.y);
 float z=dot(relative,forward);
 depth=z;
 gl_Position=vec4(dot(relative,right)/aspect*focal,dot(relative,up)*focal,${projection},z);
}`;
const cloudFS=`${depthHeader}precision highp float;varying float depth;varying vec2 local;varying vec3 relative;uniform vec3 fog;uniform vec3 lightAxis;uniform float phase,flightSpeed,slice,kind,opacity,fade,dayLight;
float hash2(vec2 p){p=mod(p,4096.);return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash2(i),hash2(i+vec2(1.,0.)),f.x),mix(hash2(i+vec2(0.,1.)),hash2(i+vec2(1.,1.)),f.x),f.y);}
void main(){if(depth<.08)discard;float d=length(relative);float detail=(1.-smoothstep(1400.,6500.,flightSpeed))*(1.-smoothstep(18000.,65000.,d));vec2 p=local;float edge=1.-smoothstep(.34,.90,length(p)+.16*(n(p*4.+phase)-.5));float f=0.;float z=abs(slice);vec2 shift=vec2(phase,phase*.71);if(kind<.5){vec2 q=p*3.3+shift;f=.65*n(q)+.24*n(q*2.1+9.)+.11*mix(.5,n(q*5.),detail);f=smoothstep(.25,.63,f);}
else if(kind<1.5){vec2 q=p*vec2(3.,5.)+shift;f=smoothstep(.32,.66,.72*n(q)+.28*n(q*2.1));}
else if(kind<2.5){vec2 q=vec2(p.x*2.4,p.y*15.+sin(p.x*3.+phase)*1.6+p.x*p.x*2.)+shift;float fibers=n(q*vec2(1.,2.3));float body=n(q*vec2(.85,.43));f=smoothstep(.35,.75,.57*body+.43*fibers)*smoothstep(.18,.55,n(p*vec2(2.,4.)+shift));}
else if(kind<3.5){vec2 q=p*vec2(4.,5.)+shift;f=smoothstep(.38,.70,.72*n(q)+.28*n(q*2.3));}
else{vec2 q=p*3.8+shift;f=smoothstep(.23,.64,.73*n(q)+.27*n(q*2.2));}
float profile=1.-z*z*.60;float alpha=f*edge*profile*opacity*fade*smoothstep(35.,260.,d);float haze=1.-exp(-d*.000017);alpha*=1.-haze*.83;if(alpha<.004)discard;
 // Forward scattering on the sunward fringe of the cloud.
 float top=smoothstep(-100.,100.,-relative.y);float shade=n(p*3.+shift+vec2(.4,-.2));vec3 dark=kind>3.5?vec3(.38,.43,.51):vec3(.62,.67,.73);vec3 light=kind>3.5?vec3(.87,.89,.91):vec3(.99,.99,.97);vec3 cloud=mix(dark,light,clamp(.38+shade*.43+top*.25+slice*.13,0.,1.));float silver=pow(max(0.,dot(normalize(relative),lightAxis)),8.);
 cloud+=vec3(.34,.265,.18)*silver*(1.-smoothstep(.15,.85,f*edge))*dayLight;
 ${depthWrite}cloud*=mix(vec3(.40,.52,.76),vec3(1.),dayLight)*(.24+.76*dayLight);gl_FragColor=vec4(mix(cloud,fog,haze),alpha);}`;
const cloudProgram=gl.createProgram();gl.attachShader(cloudProgram,shader(gl.VERTEX_SHADER,cloudVS));gl.attachShader(cloudProgram,shader(gl.FRAGMENT_SHADER,cloudFS));gl.linkProgram(cloudProgram);if(!gl.getProgramParameter(cloudProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(cloudProgram));const cloudA=gl.getAttribLocation(cloudProgram,'corner'),cloudU={};for(const n of ['eye','forward','right','up','fog','aspect','focal','level','angle','center','radii','phase','flightSpeed','slice','kind','opacity','fade','rise','dayLight','lightAxis'])cloudU[n]=gl.getUniformLocation(cloudProgram,n);const cloudBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,cloudBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,-1,1,1,-1,1]),gl.STATIC_DRAW);
// Stable, sparse weather cells. Cloud bases and dimensions vary independently by formation.
function cloudRandom(x,z,k){let n=Math.imul(x+Math.imul(k,317),374761393)^Math.imul(z-Math.imul(k,911),668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;}
function drawClouds(camera,cf,cr,cu,fog,aspect,time){if(swim||!cfg.clouds||(onGround()&&!cfg.groundClouds)){cloudEntry=0;return;}let cell=22000,range=Math.min(100000,Math.max(35000,(onGround()?cfg.groundView:cfg.view)*1000)),windX=time*7,windZ=time*2.4,ix=Math.floor((camera[0]-windX)/cell),iz=Math.floor((camera[2]-windZ)/cell),nr=Math.ceil((range+17000)/cell),systems=[],cone=Math.hypot(1,aspect)/viewFocal;for(let j=iz-nr;j<=iz+nr;j++)for(let i=ix-nr;i<=ix+nr;i++)for(let high=0;high<2;high++){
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
cloudEntry=0;
for(const s of systems){
 const dy=(camera[1]-s.base)/s.thick;
 if(dy<=0||dy>=1)continue;
 const dx=camera[0]-s.x,dz=camera[2]-s.z,c=Math.cos(s.angle),sn=Math.sin(s.angle);
 const u=(dx*c+dz*sn)/s.rx,v=(dz*c-dx*sn)/s.rz;
 cloudEntry=Math.max(cloudEntry,.8*clamp((.9-u*u-v*v)*5,0,1)*Math.min(1,dy*8,(1-dy)*8));
}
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
function sat(v){return Math.max(0,Math.min(1,v))}function smooth(a,b,v){let t=sat((v-a)/(b-a));return t*t*(3-2*t)}function lerp(a,b,t){return a+(b-a)*t}function ridge(v){return 1-Math.abs(2*v-1)}
// Domain-warped regions. Narrow transitions keep large regional interiors intact.
// Cache the deterministic regional sites; only distances vary per sample.
const regionSites=new Map();
function regionalSites(i,j){let key=i+','+j,site=regionSites.get(key);if(site)return site;site=[];for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++){let u=i+a,v=j+b,k=hash(u+5021,v-9173)<.24?80+Math.floor(hash(u+7191,v+4327)*24):Math.floor(hash(u+319,v-227)*80);site.push([u+.16+.68*hash(u+71,v-18),v+.16+.68*hash(u-22,v+91),k]);}if(regionSites.size>=192)regionSites.delete(regionSites.keys().next().value);regionSites.set(key,site);return site;}
function biomeMix(x,z,onlyRegion=false){if(lumenRange(x,z)<4000)return onlyRegion?1:[1,[1],[1]];let X=x/104000+.8*(noise(x/125000+8,z/125000-19)-.5)+.48*(noise(x/34000,z/34000)-.5),Z=z/82000+.8*(noise(x/125000-41,z/125000+37)-.5)+.48*(noise(x/34000+37,z/34000-21)-.5),sites=regionalSites(Math.floor(X),Math.floor(Z)),best=Infinity,main=0;for(let s of sites){let dx=X-s[0],dz=Z-s[1],d=dx*dx+dz*dz;if(d<best){best=d;main=s[2];}}if(onlyRegion)return main;let nd=Math.sqrt(best),cut=(nd+.16)**2,ids=[],ws=[],sum=0;for(let s of sites){let dx=X-s[0],dz=Z-s[1],d=dx*dx+dz*dz;if(d>cut)continue;let w=1-smooth(0,.16,Math.sqrt(d)-nd);if(w<=0)continue;let idx=ids.indexOf(s[2]);if(idx<0){ids.push(s[2]);ws.push(w)}else ws[idx]+=w;sum+=w;}for(let q=0;q<ws.length;q++)ws[q]/=sum;return [main,ids,ws];}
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
case 5:{let v=channel(X,Z,7800,19);return 18+65*n+35*m-54*(1-smooth(.012,.13,v))+3*d;}
case 6:case 35:{let theta=6.28*noise(x/48000+25,z/48000),along=Math.cos(theta)*X+Math.sin(theta)*Z,phase=along/(k===6?410:280)+3*noise(X/5000,Z/5000),h=(.5+.5*Math.sin(phase))**2;return (k===6?60:2)+h*(k===6?35+340*B:18+80*B)+55*n;}
case 7:return 35+210*n+85*m+28*d-32*(1-smooth(.03,.19,channel(X,Z,2400,9)));
case 8:{let [r,v]=radial(X,Z,3200,52),tower=(1-smooth(.10,.65,r));return 22+tower**1.35*(450+2450*v)+95*m+40*d;}
case 9:return -1000-2700*B+900*n;
case 10:{let mesa=smooth(.39,.49,noise(X/6300,Z/6300)),edge=smooth(.1,.6,mesa);return 65+edge*(650+2200*B)+80*m+45*d;}
case 11:{let fjord=channel(X,Z,9300,45),wall=smooth(.075,.36,fjord),r=ridge(noise(X/4200,Z/4200));return -160+wall*(1100+4400*B)*(.45+.55*r)+70*d;}
case 12:return 7+3*n+1.3*m+.6*d;
case 13:{let v=channel(X,Z,3000,51);return -15+32*n+21*m-21*(1-smooth(.015,.18,v))+4*d;}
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
case 32:{let v=channel(X,Z,4400,71),branches=channel(X,Z,1700,18);return -9+25*n+18*m-35*(1-smooth(.02,.17,v))-15*(1-smooth(.02,.12,branches));}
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
case 46:{let a=channel(X,Z,6300,345),b=channel(X+900,Z,2700,37);return 15+45*n+28*m-75*(1-smooth(.025,.17,a))-28*(1-smooth(.012,.09,b));}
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
case 60:return -18+55*n+12*m-28*(1-smooth(.025,.14,channel(X,Z,3200,360)));
case 61:{let a=channel(X,Z,2700,361),b=ridge(noise(X/730,Z/730));return 80+smooth(.04,.44,a)*(300+1700*B)*(.60+.4*b)+60*m;}
case 62:{let t=6.28*noise(x/41000+12,z/41000),a=(X*Math.cos(t)+Z*Math.sin(t))/260+4*noise(X/3000,Z/3000);return 25+(.5+.5*Math.sin(a))**2*(35+110*B)+15*n;}
case 63:return 40+190*n+75*m-55*(1-smooth(.025,.19,channel(X,Z,4100,363)));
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
case 91:{return -19+58*smooth(.42,.67,n)+14*m-22*(1-smooth(.02,.16,channel(X,Z,2700,491)));}
case 92:{return 1100+2400*B+smooth(.04,.4,channel(X,Z,9000,492))*ridge(noise(X/3900,Z/3900))*(900+2100*n)+180*m;}
case 93:{let v=channel(X,Z,4200,493);return 70+smooth(.04,.38,v)*(450+2000*B)*(.45+.55*ridge(noise(X/1600,Z/1600)))+140*m;}
case 94:{return 100+smooth(.02,.37,channel(X,Z,1450,494))*(350+1250*B)+190*n+40*d;}
case 95:{let [r,v]=radial(X,Z,25000,495);return 12+smooth(.35,.9,r)*(220+800*v)+12*m;}
case 96:{let [r,v]=radial(X,Z,4500,496);return 180+500*n+Math.max(0,1-r*r)**2*(550+2200*v)+90*m;}
case 97:{return -8+33*n+17*m-19*(1-smooth(.015,.15,channel(X,Z,2500,497)));}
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
 const peak=(a,b,w,h)=>Math.max(0,1-Math.hypot(X-a,(Z-b)*.93)/w)*h;
 const summits=peak(2090,1740,1140,1320)+peak(3100,-1590,1450,1350)+peak(980,-1390,970,680)+peak(-700,1450,1150,650);
 let bed=202+crest+summits+far+21*folds+32*ridge+5*noise(x/34,z/34);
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
function lumenSample(x,z){
 const h=lumenBed(x,z),d=171-h;
 const detail=noise(x/220,z/220),meadow=smooth(.25,.78,detail);
 const col=[.13+.19*meadow,.30+.20*meadow,.27+.025*meadow];
 if(h<185){const t=smooth(171,185,h);for(let j=0;j<3;j++)col[j]=lerp([.62,.58,.42][j],col[j],t)}
 return {h,river:d>0?1:0,pool:0,waterDepth:d,hasWater:true,waterLevel:171,waterGrade:.015,waterKind:3,col,snow:1,dry:0,wet:.28,ice:0,salt:0,rock:.51,k:1,b:detail};
}
function extremeHeight(x,z,h){
 const reach=lumenRange(x,z);
 if(reach<5600)return lerp(lumenBed(x,z),h,smooth(4000,5600,reach));
 let i=Math.floor(x/24000),j=Math.floor(z/24000);let r=hash(i+27111,j-9287),choice=hash(i+192,j-36);if(r>.29||choice<=.82&&choice>=.12)return h;let cx=(i+.22+.56*hash(i+1917,j+857))*24000,cz=(j+.22+.56*hash(i-1239,j+738))*24000;if(Math.abs(x-cx)>1200||Math.abs(z-cz)>1200)return h;let f=extremeSite(i,j);if(!f)return h;let d=Math.hypot(x-f.x,z-f.z)/f.rad;if(d>=1)return h;let irregular=(noise(x/70,z/70)-.5)*5;if(f.kind==='crater'){let bowl=-f.depth*(1-smooth(.15,.78,d)),rim=38*Math.exp(-Math.pow((d-.78)/.10,2)),w=1-smooth(.82,1,d);return lerp(h,f.h+bowl+rim+irregular,w);}let dome=f.peak*(1-smooth(.15,.72,d))-Math.max(12,Math.min(100,-f.h*.14))*smooth(.55,.85,d);return lerp(h,dome+irregular,1-smooth(.72,1,d));}
function naturalHeight(x,z,mix=biomeMix(x,z)){if(lumenRange(x,z)<4000)return lumenBed(x,z);return extremeHeight(x,z,baseNaturalHeight(x,z,mix));}
function micro(x,z){return (noise(x/75,z/75)-.5)*18+(noise(x/24,z/24)-.5)*4+(noise(x/310,z/310)-.5)*42+(noise(x/3.8,z/3.8)-.5)*.48+(noise(x/1.2,z/1.2)-.5)*.13;}
function riverFactor(k){return wetBiomes.has(k)||[0,1,5,8,17,24,30,33,34,42,46,48,64,65,67,70,71,79].includes(k)?1:0;}
const hydroGrid=480,hydroNodes=new Map(),hydroEdges=new Map(),hydroCells=new Map(),featureCache=new Map();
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
 if(riverFactor(n.k)&&n.h>9&&n.h<3700){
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
     const level=lerp(e.y,e.end,t),h=naturalHeight(x,z);
     if(h<level-1||h>level+28||!riverFactor(region(x,z))||lumenRange(x,z)<4100){e=null;break;}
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
function streamAt(x,z,h,k){
 if(h<1||h>3800||!riverFactor(k))return null;
 const es=cellEdges(Math.floor(x/hydroGrid),Math.floor(z/hydroGrid));
 let best=null;
 for(const e of es){
  const t=sat(((x-e.x)*e.dx+(z-e.z)*e.dz)/(e.L*e.L));
  const dist=riverOffset(e,x,z,t);
  if(dist>185)continue;
  const width=e.width*(.92+.22*noise(x/95+14,z/95-22))*
    (e.source?.53+.47*smooth(0,.35,t):1);
  let r=dist/width,level=lerp(e.y,e.end,t),depth=e.depth;
  // A channel that runs into a depression spreads into a sheltered pool.
  // Limit the shoreline by local relief instead of carving a circular wall.
  if(e.outlet){
   const radius=74+39*noise(x/80,z/80)+16*noise(x/39,z/39);
   const pool=Math.hypot(x-e.to.x,z-e.to.z)/radius+
     .85*smooth(8,22,h-e.end)+smooth(0,5,e.end-h);
   if(pool<r){
    const blend=smooth(0,.65,r-pool);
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
  best={h:H,level,depth:level-H,r,grade:e.grade,bank:1-smooth(1,2.4,r),kind:0};
 }
 return best;
}
// Pools form only in natural low points with an enclosing rim and a low spill elevation.
function localFeature(x,z,k,h){if(lumenRange(x,z)<4000)return null;let size=680,i=Math.floor(x/size),j=Math.floor(z/size),key=i+','+j+','+k,f=featureCache.get(key);if(f===undefined){let wet=wetBiomes.has(k)||[1,5,17,24,30,33,42,46,48,64,67,69,70,73].includes(k),dry=dryBiomes.has(k)||[6,25,26,35,61].includes(k),chance=hash(i+847,j-261);f=null;if((wet&&chance<.64)||(dry&&chance<.22)){let cx=(i+.32+.36*hash(i+82,j-71))*size,cz=(j+.32+.36*hash(i-21,j+93))*size,rad=50+hash(i+46,j+17)*83,kind=dry&&!wet?1:2;let best=naturalHeight(cx,cz),bx=cx,bz=cz;for(let a=0;a<8;a++){let ang=a*Math.PI/4,px=cx+Math.cos(ang)*rad*.5,pz=cz+Math.sin(ang)*rad*.5,y=naturalHeight(px,pz);if(y<best){best=y;bx=px;bz=pz;}}cx=bx;cz=bz;let rim=Infinity,hi=-Infinity,valid=true;for(let a=0;a<16;a++){let ang=a*Math.PI/8,px=cx+Math.cos(ang)*rad,pz=cz+Math.sin(ang)*rad,y=naturalHeight(px,pz);rim=Math.min(rim,y);hi=Math.max(hi,y);if(region(px,pz)!==k)valid=false;}let level=Math.min(rim-1.1,best+(kind===1?3.8:6.0));if(valid&&best>4&&best<1800&&level>best+.65&&hi-best<rad*.30&&cx-rad>i*size&&cx+rad<(i+1)*size&&cz-rad>j*size&&cz+rad<(j+1)*size)f={cx,cz,rad,kind,level};}cachePut(featureCache,key,f,9000);}if(!f)return null;let d=Math.hypot(x-f.cx,z-f.cz)/f.rad;if(d>=1)return null;if(h===undefined)h=naturalHeight(x,z);let H=h; // Preserve the actual basin bed and irregular shoreline.
// Keep a dry outer rim even where tiny unsampled depressions could escape the basin.
if(d>.86)H=Math.max(h,lerp(h,Math.max(h,f.level+.4),smooth(.86,1,d)));let depth=f.level-H,water=depth>0?1:0,blend=(1-smooth(.68,1,d))*(1-smooth(1,5,Math.max(0,-depth)));return {...f,d,h:H,depth,water,blend,bank:1-smooth(.2,3,Math.abs(depth)),grade:0};}
function hydrology(x,z,h,k){if(lumenRange(x,z)<4000)return h<171?{h,level:171,depth:171-h,grade:.015,bank:0,kind:3}:null;let r=streamAt(x,z,h,k),f=localFeature(x,z,k,h);if(f&&(!r||f.depth>r.depth))return f;return r;}
function height(x,z,mix=biomeMix(x,z)){let h=naturalHeight(x,z,mix),w=hydrology(x,z,h,mix[0]);return w&&w.depth>0?w.h:terraceHeight(x,z,w?w.h:h);}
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
}let g=geo(x,z),base=0,amp=0,snow=0,dry=0,wet=0,ice=0,salt=0,rock=0,col=[0,0,0];for(let i=0;i<mix[1].length;i++){let k=mix[1][i],w=mix[2][i];base+=land(g,k)*w;amp+=(flatBiomes.has(k)?.08:1)*w;snow+=(snowBiomes.has(k)?1:0)*w;dry+=(dryBiomes.has(k)?1:0)*w;wet+=(wetBiomes.has(k)?1:0)*w;ice+=([16,52].includes(k)?1:0)*w;salt+=([12,62].includes(k)?1:0)*w;rock+=([2,3,8,10,14,15,19,20,27,28,29,31,36,37,38,39,40,41,42,43,44,45,49,50,53,54,55,56,58,61].includes(k)?1:0)*w;for(let c=0;c<3;c++)col[c]+=palettes[k][c]*w}let h=extremeHeight(x,z,base+amp*micro(x,z)),w=waterDetail?(streams?hydrology(x,z,h,mix[0]):localFeature(x,z,mix[0],h)):null;if(base<0&&h>0){col=[.26,.36,.22];wet=.3;rock=.55;}if(w){h=w.h;let bank=w.bank||0,sed=w.kind===1?[.58,.48,.30]:w.kind===2?[.28,.26,.18]:[.39,.35,.27];for(let c=0;c<3;c++)col[c]=lerp(col[c],sed[c],bank*.82);}if(!w||w.depth<=0)h=terraceHeight(x,z,h,col);return {h,river:w&&w.depth>0?1:0,pool:w&&w.kind?1:0,waterDepth:w?w.depth:-1,hasWater:!!w,waterLevel:w?w.level:h-1,waterGrade:w?w.grade:0,waterKind:w?w.kind:0,col,snow,dry,wet,ice,salt,rock,k:mix[0],b:g.broad};}

// Indexed terrain, local coordinates, smooth per-vertex material and slope shading.
function buildTerrain(ix,iz,segments,tile){let S=segments,N=S+1,step=tile/S,x0=ix*tile,z0=iz*tile,samples=new Array(N*N),ys=new Float32Array(N*N),minY=1e9,maxY=-1e9;
 const village=step<=10&&townAt(x0+tile/2,z0+tile/2,tile/2);
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){let q=j*N+i,p=sample(x0+i*step,z0+j*step,undefined,step<=100,step<=48);
 // Only subdivide coarse nearby tiles where the grid can miss a stream.
 // Farther away, omit streams instead of displaying scattered blue specks.
 if(step>20&&step<=48&&p.hasWater&&p.waterKind===0)
  return buildTerrain(ix,iz,Math.ceil(tile/16),tile);
 if(village&&!p.river)p.h=foundationHeight(village,x0+i*step,z0+j*step,p.h,step);
 samples[q]=p;ys[q]=Math.max(0,p.h);minY=Math.min(minY,ys[q]);maxY=Math.max(maxY,ys[q])}
let vertices=new Float32Array((N*N+4*N)*6),indices=new Uint16Array((S*S*2+S*8)*3),vcount=0,icount=0;function put(x,y,z,c){let a=vcount++*6;vertices[a]=x;vertices[a+1]=y;vertices[a+2]=z;vertices[a+3]=c[0];vertices[a+4]=c[1];vertices[a+5]=c[2];}function face(a,b,c){indices[icount++]=a;indices[icount++]=b;indices[icount++]=c;}
for(let j=0;j<N;j++)for(let i=0;i<N;i++){let q=j*N+i,p=samples[q],h=ys[q],x=x0+i*step,z=z0+j*step,gx=(i===0||i===S)?(Math.max(0,step<=100?height(x+step,z):terraceHeight(x+step,z,naturalHeight(x+step,z)))-Math.max(0,step<=100?height(x-step,z):terraceHeight(x-step,z,naturalHeight(x-step,z))))/(2*step):(ys[q+1]-ys[q-1])/(2*step),gz=(j===0||j===S)?(Math.max(0,step<=100?height(x,z+step):terraceHeight(x,z+step,naturalHeight(x,z+step)))-Math.max(0,step<=100?height(x,z-step):terraceHeight(x,z-step,naturalHeight(x,z-step))))/(2*step):(ys[q+N]-ys[q-N])/(2*step),slope=Math.hypot(gx,gz),light=.54+.46*sat((-.61*gx+.78-.23*gz)/Math.hypot(1,gx,gz)),patch=noise(x/1100+3,z/1100-7),fine=noise(x/110,z/110),c=p.col.slice();
if(p.h<=0){let shall=smooth(-180,0,p.h),deep=[.055,.20,.29],shoal=[.19,.49,.46];c=deep.map((v,k)=>lerp(v,shoal[k],shall));light=1;}else{let cliff=smooth(.32,1.35,slope)*(.75+.25*p.rock)*(1-.7*p.salt),snowline=lerp(4350,1420,p.snow)+650*(patch-.5)+550*p.dry,snow=smooth(snowline-250,snowline+500,h)*(1-.72*smooth(.60,1.9,slope));snow=Math.max(snow,p.ice*.88);let shore=(1-smooth(0,32,h))*(.35+.65*p.wet)*(1-.7*p.salt),band=.94+.11*(patch-.5)+.07*(fine-.5)+p.rock*.065*Math.sin(h*.037+patch*2);let stone=[lerp(.416,.63,p.dry),lerp(.443,.386,p.dry),lerp(.49,.26,p.dry)];for(let k=0;k<3;k++){c[k]=lerp(c[k],stone[k],cliff);c[k]=lerp(c[k],[.71,.63,.46][k],shore);c[k]=lerp(c[k],[.85,.89,.92][k],snow);c[k]*=band*light*(1+cliff*.062*Math.sin(h*.21+noise(x/60,z/60)*2.5));}}if(p.h>0&&p.waterDepth>0){let muddy=[.23,.22,.16];for(let k=0;k<3;k++)c[k]=lerp(c[k],muddy[k],smooth(0,.7,p.waterDepth)*.82);}if(p.h>0&&light<.87){
 const shade=(.87-light)*.27;c[2]+=shade;c[1]+=shade*.39;
 }if(p.h<=0)c[0]=-Math.max(.001,c[0]);put(i*step,h,j*step,c);}
for(let j=0;j<S;j++)for(let i=0;i<S;i++){let a=j*N+i,b=a+1,c=a+N,d=c+1;face(a,b,c);face(b,d,c)}
// Downward skirts hide LOD cracks, and share the surface's original vertices.
for(let e=0;e<4;e++){let base=vcount,edge=[];for(let i=0;i<N;i++){let q=e===0?i:e===1?S*N+i:e===2?i*N:i*N+S,a=q*6;edge.push(q);put(vertices[a],vertices[a+1]-Math.max(tile>=960?120:2.5,step*2.5),vertices[a+2],[vertices[a+3]*.8,vertices[a+4]*.8,vertices[a+5]*.8]);}for(let i=0;i<S;i++){face(edge[i],edge[i+1],base+i);face(edge[i+1],base+i+1,base+i)}}// Water is a second mesh over the recessed bed, clipped at the interpolated shoreline.
let water=[];function wp(q){let p=samples[q],x=(q%N)*step,z=Math.floor(q/N)*step;return {x,z,h:ys[q],d:p.h>0&&p.hasWater?p.waterDepth:-Math.max(1,step*.35),grade:p.waterGrade,kind:p.waterKind};}function cutWater(A,B){let t=A.d/(A.d-B.d);return {x:lerp(A.x,B.x,t),z:lerp(A.z,B.z,t),h:lerp(A.h,B.h,t),d:0,grade:lerp(A.grade,B.grade,t),kind:A.d>0?A.kind:B.kind};}function emitWater(p){let deep=smooth(0,2.2,p.d),foam=smooth(.10,.5,p.grade)*smooth(.05,.6,p.d),shallow=p.kind===3?[.37,.74,.69]:p.kind===1?[.25,.43,.33]:p.kind===2?[.25,.32,.21]:[.25,.40,.36],dark=p.kind===3?[.045,.40,.48]:p.kind===2?[.09,.17,.12]:[.055,.21,.24];let c=shallow.map((v,k)=>lerp(lerp(v,dark[k],deep),[.66,.79,.81][k],foam*.85));water.push(p.x,p.h+Math.max(0,p.d)+.025,p.z,-Math.max(.001,c[0]),c[1],c[2]);}function wetTri(a,b,c){let A=wp(a),B=wp(b),C=wp(c);if(Math.max(A.d,B.d,C.d)<=.015)return;let poly=[],src=[A,B,C];for(let j=0;j<3;j++){let p=src[j],q=src[(j+1)%3];if(p.d>0)poly.push(p);if((p.d>0)!==(q.d>0))poly.push(cutWater(p,q));}for(let j=1;j+1<poly.length;j++){emitWater(poly[0]);emitWater(poly[j]);emitWater(poly[j+1]);}}for(let j=0;j<S;j++)for(let i=0;i<S;i++){let a=j*N+i,b=a+1,c=a+N,d=c+1;if(samples[a].river||samples[b].river||samples[c].river||samples[d].river){wetTri(a,b,c);wetTri(b,d,c);}}return {vertices,indices,water:new Float32Array(water),x0,z0,minY,maxY};}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((x,i)=>x-b[i]),norm=a=>{let l=Math.hypot(...a)||1;return a.map(x=>x/l)},dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);function tri(arr,a,b,d,col){for(let p of [a,b,d])arr.push(...p,...col)}function mesh(arr){let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,arr instanceof Float32Array?arr:new Float32Array(arr),gl.STATIC_DRAW);return {b,n:arr.length/6}}let currentCamera=[0,0,0];function draw(m){if(!m.n)return;gl.uniform3f(u.tileOrigin,m.x0||0,0,m.z0||0);gl.uniform3f(u.tileOffset,(m.x0||0)-currentCamera[0],-currentCamera[1],(m.z0||0)-currentCamera[2]);gl.uniform1f(u.tileMode,m.local||m.ib?1:0);gl.bindBuffer(gl.ARRAY_BUFFER,m.b);gl.vertexAttribPointer(pa,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(ca,3,gl.FLOAT,false,24,12);if(m.ib){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_SHORT,0)}else gl.drawArrays(gl.TRIANGLES,0,m.n)}
const WORKER_CODE="let seed=83;function hash(x,z){let n=Math.imul(x|0,374761393)+Math.imul(z|0,668265263)+seed|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296}function noise(x,z){let i=Math.floor(x),j=Math.floor(z),a=x-i,b=z-j;a=a*a*(3-2*a);b=b*b*(3-2*b);return (hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b}const names=['ALPINE GIANTS','TEMPERATE FOREST','SANDSTONE CANYONS','VOLCANIC BADLANDS','TROPICAL ARCHIPELAGO','GREAT PLAINS','DUNE SEA','FROZEN TUNDRA','KARST TOWERS','OCEAN ABYSS','RED MESAS','COASTAL FJORDS','SALT FLATS','EMERALD WETLANDS','BASALT PLATEAU','CRIMSON CRATERS','GLACIAL ICE SHEET','ROLLING SAVANNA','LAVENDER HIGHLANDS','CRYSTAL BARRENS','LAVA RIFTS','MUSHROOM BASIN','GOLDEN STEPPE','BLACK SAND COAST','MISTY MOORLANDS','OASIS BASIN','THORN SCRUB','MARBLE UPLANDS','CANYON LABYRINTH','STORM PEAKS','BOREAL TAIGA','BADLANDS','RIVER DELTA','TROPICAL RAINFOREST','LOESS HILLS','COASTAL DUNES','GLACIAL MORAINE','LIMESTONE PAVEMENT','HIGH DESERT','RIFT VALLEY','COASTAL CHALK CLIFFS','TABLE MOUNTAINS','LIMESTONE SINKHOLES','FLOODED KARST','FROST SHATTERED RIDGES','SANDSTONE DOMES','BRAIDED RIVER PLAINS','PAMPAS','CLOUD FOREST','BOULDER FIELDS','CALDERA LAKES','COASTAL LAGOONS','POLAR DESERT','RAIN SHADOW BASIN','SCORIA FIELDS','CUESTA RIDGES','SERRATED ALPINE RANGE','CORAL ATOLLS','LATERITE PLATEAU','HEATHER UPLANDS','MANGROVE COAST','WIND CARVED DESERT','GYPSUM DUNES','GLACIAL OUTWASH','MEANDERING FLOODPLAINS','RIVER GORGES','TEMPERATE RAINFOREST','ASPEN HIGHLANDS','COASTAL PRAIRIE','CYPRESS SWAMPS','GLACIAL LAKE DISTRICT','PINE BARRENS','KOPJE SAVANNA','BAMBOO HILLS','SANDSTONE ESCARPMENTS','ROCKY TIDAL FLATS','PERIGLACIAL STEPPE','VOLCANIC ISLANDS','DUNED GRASSLAND','LIMESTONE VALLEYS','HIMALAYAN MASSIFS','COASTAL SEA STACKS','REDWOOD VALLEYS','SALT CANYONS','ALPINE LAKE BASINS','BLACK BASALT COLUMNS','CLOUD-SWEPT TEPUI','MOSSY LAVA FIELDS','SANDSTONE SLOT CANYONS','SNOWY VOLCANIC RANGE','SILVER BIRCH HILLS','COASTAL MANGROVE ISLANDS','HIGH ANDES STEPPE','TROPICAL LIMESTONE RIDGES','PAINTED BADLANDS','INLAND SALT BASINS','WIND-SCULPTED GRANITE','FLOODED CYPRESS FOREST','GLACIAL CIRQUES','GOLDEN ASPEN CANYONS','CORAL SHELF','DESERT INSELBERGS','EMERALD ESCARPMENTS','ARCTIC FJORD WALLS'];\nconst palettes=[[.40,.43,.46],[.19,.34,.17],[.70,.36,.20],[.23,.21,.20],[.21,.48,.25],[.46,.58,.27],[.78,.57,.30],[.46,.48,.43],[.43,.48,.32],[.07,.23,.32],[.60,.29,.18],[.27,.38,.29],[.84,.82,.72],[.26,.43,.25],[.29,.30,.31],[.51,.26,.21],[.70,.82,.88],[.55,.51,.25],[.45,.40,.49],[.43,.57,.58],[.28,.20,.18],[.40,.34,.27],[.63,.53,.28],[.17,.18,.19],[.32,.39,.27],[.60,.48,.25],[.42,.45,.25],[.68,.68,.62],[.65,.30,.17],[.40,.44,.48],[.20,.32,.24],[.57,.40,.29],[.36,.48,.29],[.15,.35,.20],[.56,.52,.32],[.73,.66,.46],[.45,.48,.47],[.56,.59,.51],[.53,.43,.32],[.48,.43,.30],[0.72, 0.75, 0.68],[0.47, 0.37, 0.26],[0.43, 0.49, 0.34],[0.27, 0.47, 0.38],[0.48, 0.52, 0.55],[0.68, 0.37, 0.22],[0.48, 0.56, 0.4],[0.52, 0.59, 0.34],[0.18, 0.37, 0.24],[0.48, 0.46, 0.4],[0.32, 0.39, 0.32],[0.47, 0.6, 0.43],[0.66, 0.7, 0.7],[0.65, 0.49, 0.3],[0.29, 0.24, 0.21],[0.58, 0.43, 0.29],[0.48, 0.51, 0.54],[0.72, 0.72, 0.5],[0.58, 0.28, 0.17],[0.43, 0.38, 0.42],[0.22, 0.39, 0.24],[0.74, 0.56, 0.35],[0.85, 0.82, 0.72],[0.55, 0.58, 0.55],[0.32, 0.48, 0.27],[0.47, 0.39, 0.29],[0.15, 0.31, 0.2],[0.4, 0.49, 0.24],[0.46, 0.55, 0.3],[0.21, 0.35, 0.24],[0.35, 0.44, 0.4],[0.37, 0.43, 0.26],[0.55, 0.48, 0.28],[0.22, 0.43, 0.23],[0.65, 0.4, 0.26],[0.48, 0.49, 0.43],[0.51, 0.52, 0.43],[0.28, 0.34, 0.27],[0.59, 0.56, 0.34],[0.4, 0.48, 0.31],[0.43,0.47,0.5],[0.48,0.47,0.41],[0.22,0.32,0.19],[0.72,0.63,0.48],[0.36,0.47,0.44],[0.23,0.25,0.28],[0.32,0.39,0.27],[0.27,0.33,0.25],[0.76,0.39,0.25],[0.53,0.56,0.6],[0.43,0.52,0.34],[0.27,0.42,0.29],[0.52,0.48,0.34],[0.34,0.48,0.27],[0.68,0.41,0.35],[0.8,0.78,0.65],[0.53,0.53,0.5],[0.24,0.36,0.24],[0.54,0.62,0.68],[0.57,0.51,0.29],[0.46,0.65,0.55],[0.62,0.47,0.31],[0.29,0.43,0.24],[0.49,0.57,0.62]];\nconst flatBiomes=new Set([5,9,12,13,22,24,32,35,46,47,51,52,57,60,62,63,64,68,69,75,91,95,97,100]),wetBiomes=new Set([4,9,11,13,23,32,35,40,43,46,50,51,57,60,63,64,66,68,69,70,73,75,77,79,81,82,84,86,91,93,97,98,100,102,103]),snowBiomes=new Set([0,7,11,16,29,30,36,44,52,56,63,70,76,80,89,92,98,103]),dryBiomes=new Set([2,3,6,10,12,14,15,20,22,25,26,28,31,35,38,39,41,45,49,53,54,55,58,61,62,72,74,78,83,85,88,92,94,95,96,101]);\nfunction sat(v){return Math.max(0,Math.min(1,v))}function smooth(a,b,v){let t=sat((v-a)/(b-a));return t*t*(3-2*t)}function lerp(a,b,t){return a+(b-a)*t}function ridge(v){return 1-Math.abs(2*v-1)}\n// Domain-warped regions. Narrow transitions keep large regional interiors intact.\n// Cache the deterministic regional sites; only distances vary per sample.\nconst regionSites=new Map();\nfunction regionalSites(i,j){let key=i+','+j,site=regionSites.get(key);if(site)return site;site=[];for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++){let u=i+a,v=j+b,k=hash(u+5021,v-9173)<.24?80+Math.floor(hash(u+7191,v+4327)*24):Math.floor(hash(u+319,v-227)*80);site.push([u+.16+.68*hash(u+71,v-18),v+.16+.68*hash(u-22,v+91),k]);}if(regionSites.size>=192)regionSites.delete(regionSites.keys().next().value);regionSites.set(key,site);return site;}\nfunction biomeMix(x,z,onlyRegion=false){if(lumenRange(x,z)<4000)return onlyRegion?1:[1,[1],[1]];let X=x/104000+.8*(noise(x/125000+8,z/125000-19)-.5)+.48*(noise(x/34000,z/34000)-.5),Z=z/82000+.8*(noise(x/125000-41,z/125000+37)-.5)+.48*(noise(x/34000+37,z/34000-21)-.5),sites=regionalSites(Math.floor(X),Math.floor(Z)),best=Infinity,main=0;for(let s of sites){let dx=X-s[0],dz=Z-s[1],d=dx*dx+dz*dz;if(d<best){best=d;main=s[2];}}if(onlyRegion)return main;let nd=Math.sqrt(best),cut=(nd+.16)**2,ids=[],ws=[],sum=0;for(let s of sites){let dx=X-s[0],dz=Z-s[1],d=dx*dx+dz*dz;if(d>cut)continue;let w=1-smooth(0,.16,Math.sqrt(d)-nd);if(w<=0)continue;let idx=ids.indexOf(s[2]);if(idx<0){ids.push(s[2]);ws.push(w)}else ws[idx]+=w;sum+=w;}for(let q=0;q<ws.length;q++)ws[q]/=sum;return [main,ids,ws];}\nfunction region(x,z){return biomeMix(x,z,true);}\n// Shared geological coordinates computed once even at biome boundaries.\nfunction geo(x,z){let X=x+18000*(noise(x/44000+13,z/44000-7)-.5)+2900*(noise(x/9700-8,z/9700+21)-.5),Z=z+18000*(noise(x/44000-37,z/44000+19)-.5)+2900*(noise(x/9700+41,z/9700-14)-.5);let broad=noise(x/38000+71,z/38000-11),n=noise(X/12600,Z/12600),m=noise(X/2200+9,Z/2200-5),d=noise(X/360,Z/360);return {x,z,X,Z,broad,n,m,d}}\n// Irregular, independently sized and offset circular geological features, without repeating sine grids.\nfunction radial(X,Z,scale,tag){let i=Math.floor(X/scale),j=Math.floor(Z/scale),best=10,variant=.5;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){let a=i+dx,b=j+dz,px=(a+.13+.74*hash(a+tag,b-71))*scale,pz=(b+.13+.74*hash(a-34,b+tag))*scale,rad=scale*(.25+.29*hash(a+tag+12,b+94)),r=Math.hypot(X-px,Z-pz)/rad;if(r<best){best=r;variant=hash(a+92,b-tag)}}return [best,variant]}\nfunction channel(X,Z,scale,tag){return Math.abs(noise(X/scale+tag,Z/scale-tag)-.5)*2}\nconst highRelief=new Set([0,2,3,8,10,11,14,20,27,28,29,36,38,39,41,44,45,50,53,55,56,65,74,79,80,83,85,86,88,89,92,93,96,98,99,101,102,103]);\nconst coastalRelief=new Set([4,11,23,40,43,51,57,75,77,81,91,100,103]);\nfunction land(g,k){let h=landBase(g,k);if(h>0&&!flatBiomes.has(k)){let r=highRelief.has(k)?1.52:1.24;if(coastalRelief.has(k))r=1.14;let envelope=.82+.37*g.broad+.24*noise(g.x/62000+131,g.z/62000-191);h*=lerp(1,r*envelope,smooth(30,350,h));}h=Math.min(15000,h);if(h<30||![0,1,2,8,10,11,14,18,20,27,28,29,30,31,33,36,38,39,40,41,44,45,48,50,53,55,56,58,61,65,66,67,73,74,79].includes(k))return h;let {x,z,X,Z,broad:B}=g;let gate=smooth(.52,.72,noise(X/7200+103,Z/7200-31)),v=noise(X/1900+51,Z/1900-82)+.075*(noise(x/180,z/180)-.5),edge=smooth(.475,.505,v),relief=(55+240*B)*gate*smooth(30,160,h);return h+relief*edge;}\nfunction landBase(g,k){let {x,z,X,Z,broad:B,n,m,d}=g;switch(k){\ncase 0:case 29:{let valley=channel(X,Z,10500,31),range=smooth(.045,.50,valley),r=ridge(noise(X/5100,Z/5100)),rr=ridge(noise(X/1400+19,Z/1400-13)),mass=1700+5400*B;return 110+range*(mass*(.36+.64*r**2)*(.74+.26*rr)+m*1050)+d*100+(k===29?450:0)}\ncase 1:return 55+300*n+230*m**1.4+45*d;\ncase 2:case 28:{let v=channel(X,Z,k===2?6800:3600,14),side=channel(X,Z,1750,82),wall=smooth(.018,.22,v)*(.72+.28*smooth(.03,.26,side)),h=wall*(900+3300*B);return 18+h*(.92+.08*noise(X/600,Z/600))+m*90;}\ncase 3:{let [r,v]=radial(X,Z,22000,77),cone=Math.max(0,1-r),crater=1-smooth(.10,.24,r),flanks=ridge(noise(X/2500,Z/2500));return 65+cone**1.4*(1800+4300*v)*(1-.55*crater)+flanks*160*cone+180*n+70*d;}\ncase 4:{let atoll=noise(X/7700,Z/7700),r=ridge(noise(X/2300,Z/2300));return (atoll-.57)*(650+2700*B)+Math.max(0,atoll-.6)*r*1300-28;}\ncase 5:{let v=channel(X,Z,7800,19);return 18+65*n+35*m-54*(1-smooth(.012,.13,v))+3*d;}\ncase 6:case 35:{let theta=6.28*noise(x/48000+25,z/48000),along=Math.cos(theta)*X+Math.sin(theta)*Z,phase=along/(k===6?410:280)+3*noise(X/5000,Z/5000),h=(.5+.5*Math.sin(phase))**2;return (k===6?60:2)+h*(k===6?35+340*B:18+80*B)+55*n;}\ncase 7:return 35+210*n+85*m+28*d-32*(1-smooth(.03,.19,channel(X,Z,2400,9)));\ncase 8:{let [r,v]=radial(X,Z,3200,52),tower=(1-smooth(.10,.65,r));return 22+tower**1.35*(450+2450*v)+95*m+40*d;}\ncase 9:return -1000-2700*B+900*n;\ncase 10:{let mesa=smooth(.39,.49,noise(X/6300,Z/6300)),edge=smooth(.1,.6,mesa);return 65+edge*(650+2200*B)+80*m+45*d;}\ncase 11:{let fjord=channel(X,Z,9300,45),wall=smooth(.075,.36,fjord),r=ridge(noise(X/4200,Z/4200));return -160+wall*(1100+4400*B)*(.45+.55*r)+70*d;}\ncase 12:return 7+3*n+1.3*m+.6*d;\ncase 13:{let v=channel(X,Z,3000,51);return -15+32*n+21*m-21*(1-smooth(.015,.18,v))+4*d;}\ncase 14:{let h=300+1800*n+550*m,step=160+180*B,a=h/step;return 70+step*(Math.floor(a)+smooth(.67,1,a%1))+55*d;}\ncase 15:{let [r,v]=radial(X,Z,15500,164),rim=Math.exp(-(((r-.67)/.16)**2));return 35+rim*(250+2300*v)+170*n-60*(1-smooth(.35,.6,r));}\ncase 16:return 250+1750*B+900*n+450*ridge(noise(X/3700,Z/3700));\ncase 17:return 55+240*n+155*m+25*d;\ncase 18:return 95+600*n+300*m**2+38*d;\ncase 19:{let [r,v]=radial(X,Z,2800,192);return 120+800*n+140*m+(1-smooth(.06,.65,r))**2*(350+1700*v);}\ncase 20:{let v=channel(X,Z,5200,92);return 55+smooth(.025,.34,v)*(800+3300*B)+180*m+70*d;}\ncase 21:return 70+420*n+230*m**2+25*d;\ncase 22:return 30+100*n+35*m+5*d;\ncase 23:{let shore=noise(X/11000,Z/11000);return (shore-.5)*850+80*m+35*d;}\ncase 24:return 35+200*n+100*m+16*d;\ncase 25:{let [r,v]=radial(X,Z,18000,229);return -20+smooth(.13,.8,r)*(280+650*v)+45*m;}\ncase 26:return 35+290*n+140*m+20*d;\ncase 27:return 140+700*n+400*m+900*smooth(.64,.83,noise(X/5500,Z/5500))+50*d;\ncase 30:return 80+450*n+260*m+35*d;\ncase 31:{let gully=channel(X,Z,1100,87),larger=channel(X,Z,6400,11);return 45+smooth(.015,.36,gully)*smooth(.04,.43,larger)*(450+1100*B)+55*d;}\ncase 32:{let v=channel(X,Z,4400,71),branches=channel(X,Z,1700,18);return -9+25*n+18*m-35*(1-smooth(.02,.17,v))-15*(1-smooth(.02,.12,branches));}\ncase 33:return 40+650*n+420*m**1.4+45*d;\ncase 34:return 45+580*n+240*m+22*d;\ncase 36:{let v=channel(X,Z,5800,15);return 40+smooth(.06,.55,v)*(450+1800*B)+220*m+55*d;}\ncase 37:return 80+450*n+150*m+35*d-30*(1-smooth(.01,.12,channel(X,Z,470,9)));\ncase 38:return 150+650*n+1000*smooth(.55,.85,noise(X/8300,Z/8300))+100*m+40*d;\ncase 39:{let rift=channel(X,Z,15000,95);return 50+smooth(.10,.28,rift)*(1200+2400*B)+120*m;}\ncase 40:{let coast=noise(X/17000,Z/17000);return -65+smooth(.43,.49,coast)*(130+420*B)+m*50;}\ncase 41:{let [r,v]=radial(X,Z,11500,340);return 80+(1-smooth(.42,.62,r))*(900+2900*v)+70*m;}\ncase 42:{let [r,v]=radial(X,Z,2400,341);return 350+700*n+170*m-(1-smooth(.12,.60,r))*(170+500*v);}\ncase 43:{let [r,v]=radial(X,Z,5100,342);return -85+(1-smooth(.10,.70,r))*(400+1800*v)+40*m;}\ncase 44:{let a=ridge(noise(X/4100,Z/4100)),b=ridge(noise(X/850,Z/850));return 240+a**2*(1300+2900*B)*(.55+.45*b)+120*m;}\ncase 45:{let [r,v]=radial(X,Z,6200,344);return 75+Math.max(0,1-r*r)**1.7*(450+2200*v)+65*m;}\ncase 46:{let a=channel(X,Z,6300,345),b=channel(X+900,Z,2700,37);return 15+45*n+28*m-75*(1-smooth(.025,.17,a))-28*(1-smooth(.012,.09,b));}\ncase 47:return 22+38*n+18*m+3*d;\ncase 48:{let r=ridge(noise(X/3900,Z/3900));return 300+1300*B+950*r*r+280*m;}\ncase 49:return 95+520*n+160*m+100*ridge(noise(X/650,Z/650))**3;\ncase 50:{let [r,v]=radial(X,Z,23000,350);return -140+smooth(.31,.62,r)*(600+1800*v)+Math.exp(-(((r-.70)/.14)**2))*1100*v+100*m;}\ncase 51:{let [r,v]=radial(X,Z,13000,351);return -45+smooth(.42,.53,r)*(100+250*v)+30*m;}\ncase 52:return 55+140*n+70*m+18*d;\ncase 53:{let [r,v]=radial(X,Z,33000,353);return 90+smooth(.25,.86,r)*(850+2400*v)+80*m;}\ncase 54:{let [r,v]=radial(X,Z,5500,354);return 100+Math.max(0,1-r)**1.55*(450+1200*v)-160*(1-smooth(.08,.23,r))+100*m;}\ncase 55:{let a=noise(X/6800,Z/6800)*5,frac=a%1;return 150+Math.floor(a)*220+smooth(.0,.85,frac)*210+80*m;}\ncase 56:{let a=ridge(noise(X/5400,Z/5400)),b=ridge(noise(X/1300,Z/1300)),v=channel(X,Z,12500,356);return 180+smooth(.03,.40,v)*a**2*(2500+4900*B)*(.5+.5*b)+120*m;}\ncase 57:{let [r,v]=radial(X,Z,11000,357);return -80+Math.exp(-(((r-.63)/.115)**2))*(105+85*v)+25*m;}\ncase 58:{let a=smooth(.40,.55,noise(X/9800,Z/9800));return 60+a*(600+1100*B)+100*m;}\ncase 59:return 130+650*n+220*m+35*d;\ncase 60:return -18+55*n+12*m-28*(1-smooth(.025,.14,channel(X,Z,3200,360)));\ncase 61:{let a=channel(X,Z,2700,361),b=ridge(noise(X/730,Z/730));return 80+smooth(.04,.44,a)*(300+1700*B)*(.60+.4*b)+60*m;}\ncase 62:{let t=6.28*noise(x/41000+12,z/41000),a=(X*Math.cos(t)+Z*Math.sin(t))/260+4*noise(X/3000,Z/3000);return 25+(.5+.5*Math.sin(a))**2*(35+110*B)+15*n;}\ncase 63:return 40+190*n+75*m-55*(1-smooth(.025,.19,channel(X,Z,4100,363)));\ncase 64:return 35+95*n+35*m;\ncase 65:return 180+smooth(.02,.40,channel(X,Z,4600,412))*(700+1800*B)+90*m;\ncase 66:return 180+1900*n*n+260*m;\ncase 67:return 350+1400*n+220*m;\ncase 68:return 24+95*n+35*m;\ncase 69:return 12+32*n+13*m;\ncase 70:return 65+380*n+110*m-220*(1-smooth(.35,1.1,radial(X,Z,6200,415)[0]));\ncase 71:return 60+220*n+70*m;\ncase 72:return 85+180*n+620*(1-smooth(.15,.85,radial(X,Z,3100,417)[0]));\ncase 73:return 160+1150*n*n+150*m;\ncase 74:return 150+(Math.floor((n+.13*m)*7)+smooth(.85,1,((n+.13*m)*7)%1))*180+80*m;\ncase 75:return -16+95*n+28*m;\ncase 76:return 80+350*n+90*m;\ncase 77:return -250+2300*(1-smooth(.15,1.2,radial(X,Z,14500,419)[0]))+90*m;\ncase 78:return 50+150*n+55*ridge(noise(X/490,Z/490));\ncase 79:return 130+smooth(.02,.65,channel(X,Z,3800,421))*(500+1000*n)+100*m;\ncase 80:{let r=ridge(noise(X/6700,Z/6700)),v=channel(X,Z,13500,480);return 550+smooth(.02,.48,v)*(3100+6500*B)*(.30+.70*r**2)+m*240;}\ncase 81:{let [r,v]=radial(X,Z,3600,481);return -120+(1-smooth(.25,.63,r))*(260+1300*v)+75*n;}\ncase 82:{let v=channel(X,Z,7500,482);return 75+smooth(.04,.42,v)*(400+1700*B)+300*m;}\ncase 83:{let v=channel(X,Z,4600,483);return 45+smooth(.01,.24,v)*(550+1800*B)+80*m;}\ncase 84:{let [r,v]=radial(X,Z,12500,484);return 120+smooth(.23,.86,r)*(850+3000*v)+240*m;}\ncase 85:{let a=noise(X/4600,Z/4600)*7;return 100+(Math.floor(a)+smooth(.77,1,a%1))*(140+120*B)+m*45;}\ncase 86:{let [r,v]=radial(X,Z,15500,486);return 90+(1-smooth(.47,.61,r))*(1300+3500*v)+120*m;}\ncase 87:{return 130+520*n+220*ridge(noise(X/750,Z/750))**3+65*d;}\ncase 88:{let v=channel(X,Z,3200,488),q=channel(X,Z,900,489);return 30+smooth(.012,.13,v)*smooth(.025,.23,q)*(900+2400*B)+70*m;}\ncase 89:{let [r,v]=radial(X,Z,17500,490);return 350+Math.max(0,1-r)**1.1*(2500+5200*v)*(1-.43*(1-smooth(.11,.24,r)))+180*m;}\ncase 90:{return 220+1050*n*n+440*m+45*d;}\ncase 91:{return -19+58*smooth(.42,.67,n)+14*m-22*(1-smooth(.02,.16,channel(X,Z,2700,491)));}\ncase 92:{return 1100+2400*B+smooth(.04,.4,channel(X,Z,9000,492))*ridge(noise(X/3900,Z/3900))*(900+2100*n)+180*m;}\ncase 93:{let v=channel(X,Z,4200,493);return 70+smooth(.04,.38,v)*(450+2000*B)*(.45+.55*ridge(noise(X/1600,Z/1600)))+140*m;}\ncase 94:{return 100+smooth(.02,.37,channel(X,Z,1450,494))*(350+1250*B)+190*n+40*d;}\ncase 95:{let [r,v]=radial(X,Z,25000,495);return 12+smooth(.35,.9,r)*(220+800*v)+12*m;}\ncase 96:{let [r,v]=radial(X,Z,4500,496);return 180+500*n+Math.max(0,1-r*r)**2*(550+2200*v)+90*m;}\ncase 97:{return -8+33*n+17*m-19*(1-smooth(.015,.15,channel(X,Z,2500,497)));}\ncase 98:{let [r,v]=radial(X,Z,7600,498);return 260+smooth(.24,.65,r)*(1300+3300*v)+250*ridge(noise(X/1300,Z/1300));}\ncase 99:{return 200+smooth(.03,.32,channel(X,Z,6100,499))*(500+2000*B)+130*m;}\ncase 100:{let [r,v]=radial(X,Z,14500,500);return -55+Math.exp(-(((r-.62)/.18)**2))*(65+45*v)+9*m;}\ncase 101:{let [r,v]=radial(X,Z,6400,501);return 50+Math.max(0,1-r)**1.35*(450+2500*v)+80*n;}\ncase 102:{let v=smooth(.44,.49,noise(X/8100,Z/8100));return 100+v*(700+2900*B)+220*m;}\ncase 103:{let v=channel(X,Z,11500,502),r=ridge(noise(X/4200,Z/4200));return -190+smooth(.045,.34,v)*(1800+5000*B)*(.40+.60*r)+95*m;}\ndefault:return 0;\n}}\n// Deterministic, cached drainage graph. Each edge must descend and fit the natural landform.\nfunction baseNaturalHeight(x,z,mix=biomeMix(x,z)){let g=geo(x,z),base=0,amp=0;for(let i=0;i<mix[1].length;i++){let k=mix[1][i],w=mix[2][i];base+=land(g,k)*w;amp+=(flatBiomes.has(k)?.08:1)*w}return base+micro(x,z)*amp;}\nconst extremeCache=new Map();\nfunction extremeSite(i,j){let key=i+','+j;if(extremeCache.has(key))return extremeCache.get(key);let r=hash(i+27111,j-9287),choice=hash(i+192,j-36),f=null;if(r<=.29&&(choice>.82||choice<.12)){let x=(i+.22+.56*hash(i+1917,j+857))*24000,z=(j+.22+.56*hash(i-1239,j+738))*24000,h=baseNaturalHeight(x,z),rad=choice>.82?500+hash(i+42,j)*350:680+hash(i,j+71)*420;let rim=[];for(let q=0;q<8;q++){let a=q*Math.PI/4;rim.push(baseNaturalHeight(x+Math.cos(a)*rad,z+Math.sin(a)*rad));}if(choice>.82&&h>220&&h<6500&&Math.max(h,...rim)-Math.min(h,...rim)<180){f={x,z,rad,h,kind:'crater',depth:90+hash(i+88,j)*70};}else if(choice<.12&&h< -8&&h> -1600&&rim.every(v=>v< -4)){f={x,z,rad,h,kind:'island',peak:65+hash(i+18,j-12)*100};}}if(extremeCache.size>=512)extremeCache.delete(extremeCache.keys().next().value);extremeCache.set(key,f);return f;}\n// East-facing valley. The plateau, cirque, lake bed and spillway share this\n// elevation function in the terrain worker, scenery worker and game simulation.\nfunction lumenRange(x,z){return Math.max(Math.abs(x-8000),Math.abs(z-8000))}\nfunction lumenBed(x,z){\n const X=x-8000,Z=z-8000;\n if(X*X+Z*Z<=12544)return 202;\n const bend=Z-110*Math.sin(X*.0021);\n const ridge=noise(x/630,z/630),folds=noise(x/162,z/162);\n const shelf=1-smooth(460,1080,Math.abs(X+700));\n const arm=Math.abs(bend);\n const skirt=smooth(390,2120,arm+450*(ridge-.5));\n const crest=skirt*(540+720*ridge+185*folds+97*noise(x/64,z/64));\n const far=smooth(900,3950,X)*(155+490*ridge+230*folds);\n const peak=(a,b,w,h)=>Math.max(0,1-Math.hypot(X-a,(Z-b)*.93)/w)*h;\n const summits=peak(2090,1740,1140,1320)+peak(3100,-1590,1450,1350)+peak(980,-1390,970,680)+peak(-700,1450,1150,650);\n let bed=202+crest+summits+far+21*folds+32*ridge+5*noise(x/34,z/34);\n const waterZ=-259+92*Math.sin(X/382);\n const lake=Math.hypot((X+970)/1020,(Z+242)/308);\n const river=Math.abs(Z-waterZ)/(84+60*ridge);\n const dist=Math.min(lake,river+.0009*Math.max(0,Math.abs(X+800)-1290));\n bed=lerp(138+25*dist,bed,smooth(.79,1.43,dist));\n const lip=smooth(514,563,-Z);\n const ledge=166+lip*(355+39*folds)+Math.max(0,-Z-610)*.28;\n bed=lerp(bed,ledge,shelf*smooth(425,493,-Z)*(1-smooth(720,1130,-Z)));\n bed=lerp(bed,140,shelf*(1-smooth(440,518,-Z))*smooth(305,400,-Z));\n return lerp(202,bed,smooth(112,243,Math.hypot(X,Z)));\n}\nfunction lumenSample(x,z){\n const h=lumenBed(x,z),d=171-h;\n const detail=noise(x/220,z/220),meadow=smooth(.25,.78,detail);\n const col=[.13+.19*meadow,.30+.20*meadow,.27+.025*meadow];\n if(h<185){const t=smooth(171,185,h);for(let j=0;j<3;j++)col[j]=lerp([.62,.58,.42][j],col[j],t)}\n return {h,river:d>0?1:0,pool:0,waterDepth:d,hasWater:true,waterLevel:171,waterGrade:.015,waterKind:3,col,snow:1,dry:0,wet:.28,ice:0,salt:0,rock:.51,k:1,b:detail};\n}\nfunction extremeHeight(x,z,h){\n const reach=lumenRange(x,z);\n if(reach<5600)return lerp(lumenBed(x,z),h,smooth(4000,5600,reach));\n let i=Math.floor(x/24000),j=Math.floor(z/24000);let r=hash(i+27111,j-9287),choice=hash(i+192,j-36);if(r>.29||choice<=.82&&choice>=.12)return h;let cx=(i+.22+.56*hash(i+1917,j+857))*24000,cz=(j+.22+.56*hash(i-1239,j+738))*24000;if(Math.abs(x-cx)>1200||Math.abs(z-cz)>1200)return h;let f=extremeSite(i,j);if(!f)return h;let d=Math.hypot(x-f.x,z-f.z)/f.rad;if(d>=1)return h;let irregular=(noise(x/70,z/70)-.5)*5;if(f.kind==='crater'){let bowl=-f.depth*(1-smooth(.15,.78,d)),rim=38*Math.exp(-Math.pow((d-.78)/.10,2)),w=1-smooth(.82,1,d);return lerp(h,f.h+bowl+rim+irregular,w);}let dome=f.peak*(1-smooth(.15,.72,d))-Math.max(12,Math.min(100,-f.h*.14))*smooth(.55,.85,d);return lerp(h,dome+irregular,1-smooth(.72,1,d));}\nfunction naturalHeight(x,z,mix=biomeMix(x,z)){if(lumenRange(x,z)<4000)return lumenBed(x,z);return extremeHeight(x,z,baseNaturalHeight(x,z,mix));}\nfunction micro(x,z){return (noise(x/75,z/75)-.5)*18+(noise(x/24,z/24)-.5)*4+(noise(x/310,z/310)-.5)*42+(noise(x/3.8,z/3.8)-.5)*.48+(noise(x/1.2,z/1.2)-.5)*.13;}\nfunction riverFactor(k){return wetBiomes.has(k)||[0,1,5,8,17,24,30,33,34,42,46,48,64,65,67,70,71,79].includes(k)?1:0;}\nconst hydroGrid=480,hydroNodes=new Map(),hydroEdges=new Map(),hydroCells=new Map(),featureCache=new Map();\nfunction cachePut(m,k,v,limit){if(m.size>=limit)m.delete(m.keys().next().value);m.set(k,v);return v;}\nfunction hydroNode(i,j){let key=i+','+j,n=hydroNodes.get(key);if(n)return n;let x=(i+.27+.46*hash(i+513,j-12))*hydroGrid,z=(j+.27+.46*hash(i-71,j+923))*hydroGrid,m=biomeMix(x,z),h=naturalHeight(x,z,m);return cachePut(hydroNodes,key,{i,j,x,z,h,k:m[0]},24000);}\nfunction downstream(n){if(n.out!==undefined)return n.out;let best=null,grade=.002;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;let b=hydroNode(n.i+dx,n.j+dz),d=Math.hypot(b.x-n.x,b.z-n.z),g=(n.h-b.h)/d;if(g>grade){grade=g;best=b;}}return n.out=best?{i:best.i,j:best.j,x:best.x,z:best.z,h:best.h}:null;}\nfunction catchment(n){if(n.acc!==undefined)return n.acc;let a=1;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;let b=hydroNode(n.i+dx,n.j+dz),o=downstream(b);if(o&&o.i===n.i&&o.j===n.j){a++;for(let zz=-1;zz<=1;zz++)for(let xx=-1;xx<=1;xx++){if(!xx&&!zz)continue;let c=hydroNode(b.i+xx,b.j+zz),p=downstream(c);if(p&&p.i===b.i&&p.j===b.j)a++;}}}return n.acc=a;}\n// Both ends stay on their drainage nodes. The same lateral offset drives\n// terrain, water, the bicycle and whitewater geometry.\nfunction riverBend(e,t){\n return e.bend*Math.sin(Math.PI*t)*(.72+.48*Math.sin(2*Math.PI*t+e.phase));\n}\nfunction riverOffset(e,x,z,t){\n const d=riverBend(e,t);\n return Math.hypot(x-e.x-e.dx*t+e.dz/e.L*d,z-e.z-e.dz*t-e.dx/e.L*d);\n}\nfunction crossesOutpost(n,dx,dz,L){\n for(const {x,z,trail} of stationList){\n  const radius=trail?700:225;\n  if(Math.abs(x-n.x)>L+radius+200||Math.abs(z-n.z)>L+radius+200)continue;\n  const t=sat(((x-n.x)*dx+(z-n.z)*dz)/(L*L));\n  if(Math.hypot(x-n.x-dx*t,z-n.z-dz*t)<radius+200)return true;\n }\n return false;\n}\nfunction candidateReach(i,j){\n const key=i+','+j;\n if(hydroEdges.has(key))return hydroEdges.get(key);\n const n=hydroNode(i,j);\n let e=null;\n if(riverFactor(n.k)&&n.h>9&&n.h<3700){\n  const b=downstream(n);\n  if(b&&b.h>9&&riverFactor(hydroNode(b.i,b.j).k)){\n   const dx=b.x-n.x,dz=b.z-n.z,L=Math.hypot(dx,dz),grade=(n.h-b.h)/L;\n   if(grade<.65&&!crossesOutpost(n,dx,dz,L)){\n    const a=catchment(n);\n    const width=26+Math.min(10,Math.sqrt(a)*2.6);\n    const bend=(hash(i+149,j)<.5?-1:1)*Math.min(64,L*.105);\n    e={x:n.x,z:n.z,dx,dz,L,width,depth:1.6+Math.min(2,a*.22),\n       y:n.h-6.5,end:b.h-6.5,grade,bend,phase:hash(i,j-121)*6.283,to:b};\n    // Reject the entire course if it crosses a ridge or cuts a hanging channel.\n    for(let k=0;k<=16;k++){\n     const t=k/16,d=riverBend(e,t),x=n.x+dx*t-dz/L*d,z=n.z+dz*t+dx/L*d;\n     const level=lerp(e.y,e.end,t),h=naturalHeight(x,z);\n     if(h<level-1||h>level+28||!riverFactor(region(x,z))||lumenRange(x,z)<4100){e=null;break;}\n     if(k%4===0){\n      const nx=-dz/L*width,nz=dx/L*width;\n      if(Math.min(naturalHeight(x+nx,z+nz),naturalHeight(x-nx,z-nz))<level-4){e=null;break;}\n     }\n    }\n   }\n  }\n }\n return cachePut(hydroEdges,key,e,24000);\n}\nfunction hydroEdge(i,j){\n const e=candidateReach(i,j);\n if(!e)return null;\n if(e.source===undefined){\n  // Check raw neighbours only, so visiting tiles in another order cannot\n  // change the network or recursively chase an entire watershed.\n  e.outlet=!candidateReach(e.to.i,e.to.j);\n  e.source=true;\n  for(let z=j-1;z<=j+1&&e.source;z++)for(let x=i-1;x<=i+1;x++){\n   const b=downstream(hydroNode(x,z));\n   if(b&&b.i===i&&b.j===j&&candidateReach(x,z)){e.source=false;break;}\n  }\n }\n return e.source&&e.outlet?null:e;\n}\nfunction cellEdges(i,j){let key=i+','+j,es=hydroCells.get(key);if(es)return es;es=[];for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){let e=hydroEdge(i+dx,j+dz);if(e)es.push(e);}return cachePut(hydroCells,key,es,12000);}\nfunction streamAt(x,z,h,k){\n if(h<1||h>3800||!riverFactor(k))return null;\n const es=cellEdges(Math.floor(x/hydroGrid),Math.floor(z/hydroGrid));\n let best=null;\n for(const e of es){\n  const t=sat(((x-e.x)*e.dx+(z-e.z)*e.dz)/(e.L*e.L));\n  const dist=riverOffset(e,x,z,t);\n  if(dist>185)continue;\n  const width=e.width*(.92+.22*noise(x/95+14,z/95-22))*\n    (e.source?.53+.47*smooth(0,.35,t):1);\n  let r=dist/width,level=lerp(e.y,e.end,t),depth=e.depth;\n  // A channel that runs into a depression spreads into a sheltered pool.\n  // Limit the shoreline by local relief instead of carving a circular wall.\n  if(e.outlet){\n   const radius=74+39*noise(x/80,z/80)+16*noise(x/39,z/39);\n   const pool=Math.hypot(x-e.to.x,z-e.to.z)/radius+\n     .85*smooth(8,22,h-e.end)+smooth(0,5,e.end-h);\n   if(pool<r){\n    const blend=smooth(0,.65,r-pool);\n    r=pool;\n    level=lerp(level,e.end,blend);\n    depth+=blend*1.8;\n   }\n  }\n  if(r>2.8||best&&r>=best.r)continue;\n  if(r>1&&(h<level-5||h>level+Math.max(30,width*2.2)))continue;\n  const bed=level-depth*(1-Math.min(1,r)**2);\n  const bank=level+(r-1)*Math.min(3.8,depth*1.9);\n  const target=r<=1?bed:lerp(bank,h,smooth(1,2.8,r));\n  let H=lerp(h,Math.min(h,target),1-smooth(2.25,2.8,r));\n  if(r>1)H=Math.max(level+.015,H);\n  best={h:H,level,depth:level-H,r,grade:e.grade,bank:1-smooth(1,2.4,r),kind:0};\n }\n return best;\n}\n// Pools form only in natural low points with an enclosing rim and a low spill elevation.\nfunction localFeature(x,z,k,h){if(lumenRange(x,z)<4000)return null;let size=680,i=Math.floor(x/size),j=Math.floor(z/size),key=i+','+j+','+k,f=featureCache.get(key);if(f===undefined){let wet=wetBiomes.has(k)||[1,5,17,24,30,33,42,46,48,64,67,69,70,73].includes(k),dry=dryBiomes.has(k)||[6,25,26,35,61].includes(k),chance=hash(i+847,j-261);f=null;if((wet&&chance<.64)||(dry&&chance<.22)){let cx=(i+.32+.36*hash(i+82,j-71))*size,cz=(j+.32+.36*hash(i-21,j+93))*size,rad=50+hash(i+46,j+17)*83,kind=dry&&!wet?1:2;let best=naturalHeight(cx,cz),bx=cx,bz=cz;for(let a=0;a<8;a++){let ang=a*Math.PI/4,px=cx+Math.cos(ang)*rad*.5,pz=cz+Math.sin(ang)*rad*.5,y=naturalHeight(px,pz);if(y<best){best=y;bx=px;bz=pz;}}cx=bx;cz=bz;let rim=Infinity,hi=-Infinity,valid=true;for(let a=0;a<16;a++){let ang=a*Math.PI/8,px=cx+Math.cos(ang)*rad,pz=cz+Math.sin(ang)*rad,y=naturalHeight(px,pz);rim=Math.min(rim,y);hi=Math.max(hi,y);if(region(px,pz)!==k)valid=false;}let level=Math.min(rim-1.1,best+(kind===1?3.8:6.0));if(valid&&best>4&&best<1800&&level>best+.65&&hi-best<rad*.30&&cx-rad>i*size&&cx+rad<(i+1)*size&&cz-rad>j*size&&cz+rad<(j+1)*size)f={cx,cz,rad,kind,level};}cachePut(featureCache,key,f,9000);}if(!f)return null;let d=Math.hypot(x-f.cx,z-f.cz)/f.rad;if(d>=1)return null;if(h===undefined)h=naturalHeight(x,z);let H=h; // Preserve the actual basin bed and irregular shoreline.\n// Keep a dry outer rim even where tiny unsampled depressions could escape the basin.\nif(d>.86)H=Math.max(h,lerp(h,Math.max(h,f.level+.4),smooth(.86,1,d)));let depth=f.level-H,water=depth>0?1:0,blend=(1-smooth(.68,1,d))*(1-smooth(1,5,Math.max(0,-depth)));return {...f,d,h:H,depth,water,blend,bank:1-smooth(.2,3,Math.abs(depth)),grade:0};}\nfunction hydrology(x,z,h,k){if(lumenRange(x,z)<4000)return h<171?{h,level:171,depth:171-h,grade:.015,bank:0,kind:3}:null;let r=streamAt(x,z,h,k),f=localFeature(x,z,k,h);if(f&&(!r||f.depth>r.depth))return f;return r;}\nfunction height(x,z,mix=biomeMix(x,z)){let h=naturalHeight(x,z,mix),w=hydrology(x,z,h,mix[0]);return w&&w.depth>0?w.h:terraceHeight(x,z,w?w.h:h);}\nfunction rawHeight(x,z,mix=biomeMix(x,z)){return naturalHeight(x,z,mix);}\nfunction waterAt(x,z,k){let mix=biomeMix(x,z);if(k===undefined)k=mix[0];let h=naturalHeight(x,z,mix);if(h<=0)return 1;let w=hydrology(x,z,h,k);return w&&w.depth>.015?1:0;}\nfunction dryFootprint(x,z,r,k){if(waterAt(x,z,k)>.06)return false;for(let [dx,dz] of [[r,0],[-r,0],[0,r],[0,-r],[r*.707,r*.707],[-r*.707,r*.707],[r*.707,-r*.707],[-r*.707,-r*.707]])if(waterAt(x+dx,z+dz)>.06)return false;return true;}\n\nconst TOWN_CELL=16000,TOWN_RADIUS=90,TOWN_CACHE=new Map();\n// World-fixed work sites shared by both mesh workers and the simulator.\n// Local coordinates are east, elevation and north in metres.\nconst stations = {\n  mesa:{name:'Sandstone Field',x:-38921,y:1127,z:21434,strip:true},\n  marsh:{name:'Floodplain Ridge',x:-55660,y:773,z:-17726,rescue:true},\n  aspen:{name:'Aspen Exchange',x:-180926,y:1918,z:-124604},\n  delta:{name:'Cypress Airfield',x:-122060,y:9,z:-265092,strip:true},\n  braid:{name:'River Post',x:28781,y:61,z:-299424}\n};\nObject.assign(stations,{\n pine:{name:'Juniper Station',x:110000,y:1010,z:-256000,trail:[[0,0,55],[36,2,72],[62,5,111],[99,9,136],[142,13,128],[175,16,92],[209,18,77],[252,20,95],[278,24,138]]},\n storm:{name:'Thunderhead',x:190000,y:2197,z:-234000,weather:'Thunderstorm',species:'eagle'},\n ice:{name:'Whitecap Refuge',x:170000,y:3048,z:-153000,rescue:true,weather:'Snow'},\n bluff:{name:'Red Bluff',x:150000,y:1175,z:-215000},\n meadow:{name:'Elk Meadow',x:130000,y:2517,z:-148000,species:'elk'},\n peak:{name:'High Ridge Observatory',x:90000,y:2469,z:-114000,lens:true},\n bay:{name:'Lantern Bay',x:60000,y:14,z:-276100,sea:true},\n reef:{name:'Salt House',x:60000,y:18,z:-268700,ruins:true},\n wreck:{name:'Keel Sound',x:60000,y:11,z:-254895,sea:true},\n archive:{name:'Stone Archive',x:210000,y:1102,z:-296000,ruins:true},\n pass:{name:'Survey Pass',x:180000,y:946,z:-290000,trail:[[0,0,55],[-42,-1,66],[-78,-4,88],[-98,-6,130],[-142,-9,151],[-182,-11,123],[-216,-13,90],[-261,-14,88],[-300,-16,121]]},\n cape:{name:'Starwatch Point',x:60000,y:15,z:-250705,lens:true,sea:true},\n saddle:{name:'Windgap Saddle',x:140000,y:1962,z:-279000,trail:[\n  [0,0,55],[38,-4,78],[67,-10,121],[112,-15,147],[158,-15,122],[191,-11,79],\n  [239,-6,69],[281,-1,99],[309,4,149],[358,10,159],[401,16,122],[451,21,105]]},\n summit:{name:'Sunrise Observatory',x:100000,y:3403,z:-135000,lens:true},\n vault:{name:'Vault of Tides',x:120000,y:864,z:-260000,ruins:true}\n});\nconst stationList=Object.values(stations);\nconst runways=stationList.filter(s=>s.strip);\n// Keep a full terrain cell of flat shoulder beyond the pavement. Otherwise\n// a triangle interpolating from outside the grade can bury the threshold.\nconst runwayHalfLength=152,runwayCell=20,runwayGrade=runwayHalfLength+runwayCell;\nfunction runwayTile(cx,cz,size){\n for(const s of runways){\n  if(Math.abs(cx-s.x)<=size/2+runwayHalfLength&&Math.abs(cz-s.z)<=size/2+20)return true;\n }\n return false;\n}\nstations.aspen.trail=[[0,0,55],[-28,-3,92],[-67,-5,132],[-110,-6,138],[-147,-6,108],\n [-182,-6,73],[-222,-6,68],[-264,-4,97],[-294,-3,129],[-329,-5,130],[-362,-8,121]];\nstations.braid.trail=[[0,0,55],[43,0,83],[88,0,120],[140,0,116],[191,0,75],\n [240,0,74],[291,0,109],[340,0,130],[395,0,106],[452,0,62],[498,0,68],[541,0,112],[600,0,116]];\n// Terrain samples far outnumber stations. Bucket by east coordinate and\n// include the entire blending margin on either side of each cell boundary.\nconst stationColumns=new Map();\nfor(const s of stationList){\n const reach=s.trail?690:280;\n for(let col=Math.floor((s.x-reach)/2048);col<=Math.floor((s.x+reach)/2048);col++){\n  if(!stationColumns.has(col))stationColumns.set(col,[]);\n  stationColumns.get(col).push(s);\n }\n}\nfunction outpostAt(x,z){\n const sites=stationColumns.get(Math.floor(x/2048));\n if(sites)for(const s of sites){\n  if(Math.abs(s.x-x)<=(s.trail?690:280)&&Math.abs(s.z-z)<=235)return s;\n }\n return null;\n}\nfunction trailProfile(s,x,z){\n let near=1e9,y=0,leg=0;\n for(let i=1;i<s.trail.length;i++){\n  const [ax,ay,az]=s.trail[i-1],[bx,by,bz]=s.trail[i];\n  const u=bx-ax,v=bz-az,t=sat(((x-ax)*u+(z-az)*v)/(u*u+v*v));\n  const d=(x-ax-u*t)**2+(z-az-v*t)**2;\n  if(d<near){near=d;y=lerp(ay,by,t);leg=i}\n }\n return {distance:Math.sqrt(near),y:s.y+y,leg};\n}\nfunction stationGrade(s,wx,wz,h,paint){\n const x=wx-s.x,z=wz-s.z;\n const east=Math.abs(x)-(s.strip?runwayGrade:54),north=Math.abs(z)-58;\n const yard=Math.max(east,s.sea&&north>0&&z>0?north*65/40:north);\n let value=lerp(s.y,h,smooth(0,65,yard));\n if(s.trail&&z>20){\n  const line=trailProfile(s,x,z),end=s.trail.at(-1);\n  const d=Math.hypot(x-end[0],z-end[2]);\n  value=lerp(line.y,value,smooth(6,28,line.distance));\n  value=lerp(s.y+end[1],value,smooth(13,31,d));\n  if(paint){\n   const cover=1-smooth(2.5,4.6,line.distance);\n   for(let i=0;i<3;i++)paint[i]=lerp(paint[i],[.47,.36,.23][i],cover);\n  }\n }\n return value;\n}\n// Use the exact graded surface under structures and in the riding lane.\n// Coarse terrain tiles during resume can be tens of metres off the pad.\nfunction fieldSurface(s,x,z){\n const a=x-s.x,b=z-s.z;\n if(Math.abs(a)<=(s.strip?runwayGrade:54)&&Math.abs(b)<=58)return stationGrade(s,x,z,s.y);\n if(s.trail&&b>20){\n  const end=s.trail.at(-1);\n  if(Math.hypot(a-end[0],b-end[2])<=13)return s.y+end[1];\n  const line=trailProfile(s,a,b);\n  if(line.distance<=6)return line.y;\n }\n return null;\n}\nfunction stationClearing(x,z,pad=0){\n const s=outpostAt(x,z);\n if(!s)return false;\n const a=x-s.x,b=z-s.z;\n if(Math.abs(a)<(s.strip?172:63)+pad&&Math.abs(b)<65+pad)return true;\n if(s.sea&&Math.abs(a)<24+pad&&b>50&&b<105)return true;\n if(!s.trail||b<20)return false;\n const end=s.trail.at(-1);\n return Math.hypot(a-end[0],b-end[2])<20+pad||trailProfile(s,a,b).distance<10+pad;\n}\n// Put signposts outside the turn. Cutting a corner should not hit the marker.\nfunction trailSign(trail,i){\n const [x,h,z]=trail[i],a=trail[Math.max(0,i-1)],b=trail[Math.min(trail.length-1,i+1)];\n const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);\n const side=(x-a[0])*dz-(z-a[2])*dx>=0?1:-1;\n return [x+side*6*dz/length,h,z-side*6*dx/length];\n}\nfor(const s of stationList)if(s.trail)s.signs=s.trail.map((_,i)=>trailSign(s.trail,i));\nfunction townCandidate(i,j){if(i===0&&j===0)return {id:'lumen',i,j,x:8000,z:8000,rare:false,kind:'engine'};if(hash(i+7139,j-2901)>.30)return null;let x=(i+.20+.60*hash(i+3347,j+8132))*TOWN_CELL,z=(j+.20+.60*hash(i-8123,j+3211))*TOWN_CELL,r=hash(i+6531,j-5483);return {id:i+','+j,i,j,x,z,rare:r<.025,kind:hash(i+1941,j-7251)<.5?'engine':'steer'};}\n// All three terrain samplers use the same seed and footprints.\nfunction townLayout(t){\n const rnd=n=>hash(t.i*151+53*n+83,t.j*113-29*n-301);\n const pattern=t.id==='lumen'?0:Math.floor(rnd(1)*5);\n const district=t.id==='lumen'?0:Math.floor(rnd(2)*5);\n const slots=[];\n if(t.id==='lumen'){\n  for(const [x,z] of [[-49,-33],[-16,-39],[18,-31],[49,-39],[-52,34],[-19,36],[15,32],[46,37]])slots.push([x,z]);\n }else if(pattern===0){\n  for(const d of [-1,1])for(let j=-2;j<=2;j++)slots.push([j*26,31*d]);\n }else if(pattern===1){\n  const flip=rnd(3)<.5?-1:1;\n  for(const [x,z] of [[-46,-31],[-15,-26],[15,-27],[46,-32],[-30,30],[3,35],[36,41]])slots.push([x*flip,z]);\n }else if(pattern===2){\n  for(const d of [-1,1])for(const x of [-45,-15,15,45])slots.push([x,d*49]);\n  for(const d of [-1,1])for(const z of [-20,20])slots.push([d*51,z]);\n }else if(pattern===3){\n  for(const [x,z] of [[-33,-26],[0,-36],[36,26],[-23,30],[31,-34]])slots.push([x,z]);\n }else{\n  for(let j=0;j<8;j++){\n   let a=(j+.5)*Math.PI/4;slots.push([Math.round(Math.sin(a)*54),Math.round(Math.cos(a)*53)]);\n  }\n }\n const count=t.id==='lumen'?8:slots.length-Math.floor(rnd(4)*3);\n // Remove lots in a seeded order while keeping at least one two-storey house.\n if(t.id!=='lumen')for(let i=slots.length-1;i>0;i--){const j=Math.floor(rnd(30+i)*(i+1));[slots[i],slots[j]]=[slots[j],slots[i]]}\n return slots.slice(0,count).map(([x,z],index)=>{\n  const n=80+index*12,storeys=index===0||rnd(n)<.62?2:1,roofKind=rnd(n+1)<.67?district%3:Math.floor(rnd(n+2)*3);\n  const jitter=t.id==='lumen'?0:1.6;\n  return {x:x+(rnd(n+3)-.5)*2*jitter,z:z+(rnd(n+4)-.5)*2*jitter,sx:8.35+rnd(n+5)*1.65,sz:6.65+rnd(n+6)*1.45,\n   side:Math.sign(z),index,h:(storeys===2?9.65:5.35)+1.3*rnd(n+7),district,pattern,storeys,roofKind,trimType:Math.floor(rnd(n+8)*3)};\n });\n}\nfunction townSite(t){if(!t)return null;if(TOWN_CACHE.has(t.id))return TOWN_CACHE.get(t.id);let result=null;const center=rawHeight(t.x,t.z);if(center>8&&center<12000){let lo=center,hi=center,valid=true;for(let dx of [-64,-32,0,32,64])for(let dz of [-48,0,48]){let h=rawHeight(t.x+dx,t.z+dz);lo=Math.min(lo,h);hi=Math.max(hi,h);}if(hi-lo>52)valid=false;let buildings=townLayout(t);if(valid){for(let p of [{x:0,z:0,sx:12,sz:12},...buildings]){let x=t.x+p.x,z=t.z+p.z,h=rawHeight(x,z);if(h<5||!dryFootprint(x,z,Math.max(p.sx,p.sz)+3)){valid=false;break;}for(let dx of [-p.sx,p.sx])for(let dz of [-p.sz,p.sz])if(Math.abs(rawHeight(x+dx,z+dz)-h)>11)valid=false;if(!valid)break;}}if(valid){for(let p of buildings){let x=t.x+p.x,z=t.z+p.z,hs=[];for(let dx of [-p.sx,0,p.sx])for(let dz of [-p.sz,0,p.sz])hs.push(rawHeight(x+dx,z+dz));hs.sort((a,b)=>a-b);p.floor=Math.max(5,hs[2]);}result={...t,buildings,y:center};}}TOWN_CACHE.set(t.id,result);if(TOWN_CACHE.size>768)TOWN_CACHE.delete(TOWN_CACHE.keys().next().value);return result;}\nlet townI=NaN,townJ=NaN,townLast=null;function townAt(x,z,pad=0){const i=Math.floor(x/TOWN_CELL),j=Math.floor(z/TOWN_CELL);if(i!==townI||j!==townJ){townI=i;townJ=j;townLast=townCandidate(i,j);}const t=townLast;if(!t||Math.abs(x-t.x)>TOWN_RADIUS+pad||Math.abs(z-t.z)>TOWN_RADIUS+pad)return null;return townSite(t);}\nfunction townClearing(x,z,pad=0){return !!townAt(x,z,pad)||stationClearing(x,z,pad);}\n// A neighbouring terrace can overlap a lot. Bound every supporting\n// vertex, including those just outside the walls, by the lowest floor.\nfunction foundationHeight(t,x,z,h,step){\n for(const p of t.buildings){\n  if(Math.abs(x-t.x-p.x)<=p.sx+step&&Math.abs(z-t.z-p.z)<=p.sz+step)\n   h=Math.min(h,p.floor);\n }\n return h;\n}\nfunction terraceHeight(x,z,h,paint){const site=outpostAt(x,z);if(site)return stationGrade(site,x,z,h,paint);let t=townAt(x,z);if(!t)return h;let X=x-t.x,Z=z-t.z,best=0,out=h;{let w=1-smooth(6,14,Math.hypot(X,Z));out=lerp(h,t.y,w);}for(let p of t.buildings){let dx=Math.max(0,Math.abs(X-p.x)-p.sx-3),dz=Math.max(0,Math.abs(Z-p.z)-p.sz-3),d=Math.hypot(dx,dz),w=1-smooth(0,10,d);if(w>best){best=w;out=lerp(h,p.floor,w);}}if(paint){\n // Worn earth at foundations and along the approaches to the square.\n const path=(1-smooth(1.6,4.4,Math.abs(Z)))*(1-smooth(55,76,Math.abs(X)));\n const dirt=Math.max(best*.48,path*.72);\n for(let i=0;i<3;i++)paint[i]=lerp(paint[i],[.47,.38,.27][i],dirt);\n }\n return out;}\n\nfunction sample(x,z,mix=biomeMix(x,z),waterDetail=true,streams=true){if(lumenRange(x,z)<4000){\n const p=lumenSample(x,z);\n if(!p.river)p.h=terraceHeight(x,z,p.h,p.col);\n return p;\n}let g=geo(x,z),base=0,amp=0,snow=0,dry=0,wet=0,ice=0,salt=0,rock=0,col=[0,0,0];for(let i=0;i<mix[1].length;i++){let k=mix[1][i],w=mix[2][i];base+=land(g,k)*w;amp+=(flatBiomes.has(k)?.08:1)*w;snow+=(snowBiomes.has(k)?1:0)*w;dry+=(dryBiomes.has(k)?1:0)*w;wet+=(wetBiomes.has(k)?1:0)*w;ice+=([16,52].includes(k)?1:0)*w;salt+=([12,62].includes(k)?1:0)*w;rock+=([2,3,8,10,14,15,19,20,27,28,29,31,36,37,38,39,40,41,42,43,44,45,49,50,53,54,55,56,58,61].includes(k)?1:0)*w;for(let c=0;c<3;c++)col[c]+=palettes[k][c]*w}let h=extremeHeight(x,z,base+amp*micro(x,z)),w=waterDetail?(streams?hydrology(x,z,h,mix[0]):localFeature(x,z,mix[0],h)):null;if(base<0&&h>0){col=[.26,.36,.22];wet=.3;rock=.55;}if(w){h=w.h;let bank=w.bank||0,sed=w.kind===1?[.58,.48,.30]:w.kind===2?[.28,.26,.18]:[.39,.35,.27];for(let c=0;c<3;c++)col[c]=lerp(col[c],sed[c],bank*.82);}if(!w||w.depth<=0)h=terraceHeight(x,z,h,col);return {h,river:w&&w.depth>0?1:0,pool:w&&w.kind?1:0,waterDepth:w?w.depth:-1,hasWater:!!w,waterLevel:w?w.level:h-1,waterGrade:w?w.grade:0,waterKind:w?w.kind:0,col,snow,dry,wet,ice,salt,rock,k:mix[0],b:g.broad};}\n\n// Indexed terrain, local coordinates, smooth per-vertex material and slope shading.\nfunction buildTerrain(ix,iz,segments,tile){let S=segments,N=S+1,step=tile/S,x0=ix*tile,z0=iz*tile,samples=new Array(N*N),ys=new Float32Array(N*N),minY=1e9,maxY=-1e9;\n const village=step<=10&&townAt(x0+tile/2,z0+tile/2,tile/2);\n for(let j=0;j<N;j++)for(let i=0;i<N;i++){let q=j*N+i,p=sample(x0+i*step,z0+j*step,undefined,step<=100,step<=48);\n // Only subdivide coarse nearby tiles where the grid can miss a stream.\n // Farther away, omit streams instead of displaying scattered blue specks.\n if(step>20&&step<=48&&p.hasWater&&p.waterKind===0)\n  return buildTerrain(ix,iz,Math.ceil(tile/16),tile);\n if(village&&!p.river)p.h=foundationHeight(village,x0+i*step,z0+j*step,p.h,step);\n samples[q]=p;ys[q]=Math.max(0,p.h);minY=Math.min(minY,ys[q]);maxY=Math.max(maxY,ys[q])}\nlet vertices=new Float32Array((N*N+4*N)*6),indices=new Uint16Array((S*S*2+S*8)*3),vcount=0,icount=0;function put(x,y,z,c){let a=vcount++*6;vertices[a]=x;vertices[a+1]=y;vertices[a+2]=z;vertices[a+3]=c[0];vertices[a+4]=c[1];vertices[a+5]=c[2];}function face(a,b,c){indices[icount++]=a;indices[icount++]=b;indices[icount++]=c;}\nfor(let j=0;j<N;j++)for(let i=0;i<N;i++){let q=j*N+i,p=samples[q],h=ys[q],x=x0+i*step,z=z0+j*step,gx=(i===0||i===S)?(Math.max(0,step<=100?height(x+step,z):terraceHeight(x+step,z,naturalHeight(x+step,z)))-Math.max(0,step<=100?height(x-step,z):terraceHeight(x-step,z,naturalHeight(x-step,z))))/(2*step):(ys[q+1]-ys[q-1])/(2*step),gz=(j===0||j===S)?(Math.max(0,step<=100?height(x,z+step):terraceHeight(x,z+step,naturalHeight(x,z+step)))-Math.max(0,step<=100?height(x,z-step):terraceHeight(x,z-step,naturalHeight(x,z-step))))/(2*step):(ys[q+N]-ys[q-N])/(2*step),slope=Math.hypot(gx,gz),light=.54+.46*sat((-.61*gx+.78-.23*gz)/Math.hypot(1,gx,gz)),patch=noise(x/1100+3,z/1100-7),fine=noise(x/110,z/110),c=p.col.slice();\nif(p.h<=0){let shall=smooth(-180,0,p.h),deep=[.055,.20,.29],shoal=[.19,.49,.46];c=deep.map((v,k)=>lerp(v,shoal[k],shall));light=1;}else{let cliff=smooth(.32,1.35,slope)*(.75+.25*p.rock)*(1-.7*p.salt),snowline=lerp(4350,1420,p.snow)+650*(patch-.5)+550*p.dry,snow=smooth(snowline-250,snowline+500,h)*(1-.72*smooth(.60,1.9,slope));snow=Math.max(snow,p.ice*.88);let shore=(1-smooth(0,32,h))*(.35+.65*p.wet)*(1-.7*p.salt),band=.94+.11*(patch-.5)+.07*(fine-.5)+p.rock*.065*Math.sin(h*.037+patch*2);let stone=[lerp(.416,.63,p.dry),lerp(.443,.386,p.dry),lerp(.49,.26,p.dry)];for(let k=0;k<3;k++){c[k]=lerp(c[k],stone[k],cliff);c[k]=lerp(c[k],[.71,.63,.46][k],shore);c[k]=lerp(c[k],[.85,.89,.92][k],snow);c[k]*=band*light*(1+cliff*.062*Math.sin(h*.21+noise(x/60,z/60)*2.5));}}if(p.h>0&&p.waterDepth>0){let muddy=[.23,.22,.16];for(let k=0;k<3;k++)c[k]=lerp(c[k],muddy[k],smooth(0,.7,p.waterDepth)*.82);}if(p.h>0&&light<.87){\n const shade=(.87-light)*.27;c[2]+=shade;c[1]+=shade*.39;\n }if(p.h<=0)c[0]=-Math.max(.001,c[0]);put(i*step,h,j*step,c);}\nfor(let j=0;j<S;j++)for(let i=0;i<S;i++){let a=j*N+i,b=a+1,c=a+N,d=c+1;face(a,b,c);face(b,d,c)}\n// Downward skirts hide LOD cracks, and share the surface's original vertices.\nfor(let e=0;e<4;e++){let base=vcount,edge=[];for(let i=0;i<N;i++){let q=e===0?i:e===1?S*N+i:e===2?i*N:i*N+S,a=q*6;edge.push(q);put(vertices[a],vertices[a+1]-Math.max(tile>=960?120:2.5,step*2.5),vertices[a+2],[vertices[a+3]*.8,vertices[a+4]*.8,vertices[a+5]*.8]);}for(let i=0;i<S;i++){face(edge[i],edge[i+1],base+i);face(edge[i+1],base+i+1,base+i)}}// Water is a second mesh over the recessed bed, clipped at the interpolated shoreline.\nlet water=[];function wp(q){let p=samples[q],x=(q%N)*step,z=Math.floor(q/N)*step;return {x,z,h:ys[q],d:p.h>0&&p.hasWater?p.waterDepth:-Math.max(1,step*.35),grade:p.waterGrade,kind:p.waterKind};}function cutWater(A,B){let t=A.d/(A.d-B.d);return {x:lerp(A.x,B.x,t),z:lerp(A.z,B.z,t),h:lerp(A.h,B.h,t),d:0,grade:lerp(A.grade,B.grade,t),kind:A.d>0?A.kind:B.kind};}function emitWater(p){let deep=smooth(0,2.2,p.d),foam=smooth(.10,.5,p.grade)*smooth(.05,.6,p.d),shallow=p.kind===3?[.37,.74,.69]:p.kind===1?[.25,.43,.33]:p.kind===2?[.25,.32,.21]:[.25,.40,.36],dark=p.kind===3?[.045,.40,.48]:p.kind===2?[.09,.17,.12]:[.055,.21,.24];let c=shallow.map((v,k)=>lerp(lerp(v,dark[k],deep),[.66,.79,.81][k],foam*.85));water.push(p.x,p.h+Math.max(0,p.d)+.025,p.z,-Math.max(.001,c[0]),c[1],c[2]);}function wetTri(a,b,c){let A=wp(a),B=wp(b),C=wp(c);if(Math.max(A.d,B.d,C.d)<=.015)return;let poly=[],src=[A,B,C];for(let j=0;j<3;j++){let p=src[j],q=src[(j+1)%3];if(p.d>0)poly.push(p);if((p.d>0)!==(q.d>0))poly.push(cutWater(p,q));}for(let j=1;j+1<poly.length;j++){emitWater(poly[0]);emitWater(poly[j]);emitWater(poly[j+1]);}}for(let j=0;j<S;j++)for(let i=0;i<S;i++){let a=j*N+i,b=a+1,c=a+N,d=c+1;if(samples[a].river||samples[b].river||samples[c].river||samples[d].river){wetTri(a,b,c);wetTri(b,d,c);}}return {vertices,indices,water:new Float32Array(water),x0,z0,minY,maxY};}\nonmessage=e=>{let t=e.data;try{let m=buildTerrain(t.x,t.z,t.segments,t.size);postMessage({key:t.k,epoch:t.epoch,...m},[m.vertices.buffer,m.indices.buffer,m.water.buffer])}catch(err){postMessage({key:t.k,epoch:t.epoch,error:String(err)})}};";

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
function uploadTerrain(data){let segments=Math.round((Math.sqrt(data.indices.length/6+4)-2));let N=segments+1,heights=new Float32Array(N*N);for(let i=0;i<heights.length;i++)heights[i]=data.vertices[i*6+1];let b=gl.createBuffer(),ib=gridBuffer(data,segments);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data.vertices,gl.STATIC_DRAW);let water=null;if(data.water&&data.water.length){water=mesh(data.water);Object.assign(water,{x0:data.x0,z0:data.z0,local:true});}let bytes=data.vertices.byteLength+heights.byteLength+(data.water?data.water.byteLength:0);meshBytes+=bytes;return {b,ib,water,n:data.indices.length,x0:data.x0,z0:data.z0,minY:data.minY,maxY:data.maxY,bytes,used:tick,segments,heights,size:data.vertices[segments*6]};}
function makeWorker(){try{workerURL=URL.createObjectURL(new Blob([WORKER_CODE],{type:'text/javascript'}));worker=new Worker(workerURL);worker.onmessage=e=>{let d=e.data;if(d.epoch!==epoch)return;if(d.error){worker.terminate();worker=null;pending.clear();return}finished.push(d)};worker.onerror=()=>{worker.terminate();worker=null;pending.clear()};}catch(e){worker=null;}}
makeWorker();
function flushTerrain(){let start=performance.now(),n=0;while(finished.length&&n<6&&(n===0||performance.now()-start<3)){let d=finished.shift();if(d.epoch!==epoch)continue;pending.delete(d.key);if(chunks.has(d.key))continue;chunks.set(d.key,uploadTerrain(d));n++;}}
// Sparse deterministic settlement sites. Shared by main renderer and scenery worker.


// Persistent progression. No purchases or network connection required.
const SHIP_LEVEL_MAX=5,PROGRESS_KEY='flight.expedition.progress.v1';
let progress={engine:0,steer:0,unlimited:false,claimed:{},legendary:{},cosmetics:{},skin:"stock",badges:{},announced:{},trailMetres:0},saveAvailable=true;
try{let p=JSON.parse(localStorage.getItem(PROGRESS_KEY)||'null');if(p&&typeof p==='object'){progress.trailMetres=Number.isFinite(p.trailMetres)?Math.max(0,p.trailMetres):0;
 for(const id of ['survey','recovery','nightRide']){
  if(typeof p.badges?.[id]==='string')progress.badges[id]=p.badges[id];
  if(p.announced?.[id])progress.announced[id]=1;
 }progress.bicycle=p.bicycle===true;progress.floodlights=p.floodlights===true;progress.shipDark=p.shipDark===true;progress.bikeDark=p.bikeDark===true;progress.engine=clamp(Math.floor(Number(p.engine)||0),0,SHIP_LEVEL_MAX);progress.steer=clamp(Math.floor(Number(p.steer)||0),0,SHIP_LEVEL_MAX);progress.unlimited=p.unlimited===true&&progress.engine===SHIP_LEVEL_MAX&&progress.steer===SHIP_LEVEL_MAX;if(p.claimed&&typeof p.claimed==='object'&&!Array.isArray(p.claimed))progress.claimed=p.claimed;if(p.legendary&&typeof p.legendary==='object'&&!Array.isArray(p.legendary))progress.legendary=p.legendary;if(p.cosmetics&&typeof p.cosmetics==='object'&&!Array.isArray(p.cosmetics))progress.cosmetics=p.cosmetics;if(typeof p.skin==='string')progress.skin=p.skin;}}catch(e){saveAvailable=false;}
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
function townGeometry(s,grounded){let arr=[],X=s.x,Z=s.z,at=(x,z)=>grounded?walkGround(X+x,Z+z):ground(X+x,Z+z),shade=(c,f)=>c.map(v=>v*f);function quad(a,b,c,d,col){tri(arr,a,b,c,col);tri(arr,a,c,d,col)}function block(x,y,z,sx,h,sz,col){let a=[x-sx,y,z-sz],b=[x+sx,y,z-sz],c=[x+sx,y,z+sz],d=[x-sx,y,z+sz],e=[x-sx,y+h,z-sz],f=[x+sx,y+h,z-sz],g=[x+sx,y+h,z+sz],j=[x-sx,y+h,z+sz];quad(a,b,f,e,shade(col,.82));quad(b,c,g,f,shade(col,.68));quad(c,d,j,g,shade(col,.90));quad(d,a,e,j,shade(col,.76));quad(e,f,g,j,col);}
let biome=region(X,Z),palette=palettes[biome],walls=[[.58,.55,.49],[.68,.65,.58],[.46,.47,.44],[.64,.51,.40]],roof=[.20,.25,.27];for(let p of s.buildings){let {x,z,sx,sz,h,side}=p,y=grounded?p.floor:at(x,z),base=y;for(let dx of [-sx,sx])for(let dz of [-sz,sz])base=Math.min(base,at(x+dx,z+dz));let style=p.trimType;
 if(grounded){
  // Timber sill, copper drip cap and paired supports at each open doorway.
  const face=z-side*(sz+.15),beam=[.29,.195,.13];
  for(const k of [-1,1]){
   block(x+k*2.88,y,face,.15,4.25,.22,beam);
   block(x+k*2.88,y+3.8,face-side*.32,.19,.22,.57,beam);
  }
  block(x,y+4.12,face-side*.37,3.28,.16,.76,[.24,.38,.34]);
  block(x,y+4.05,face-side*1.1,3.31,.13,.055,[.56,.35,.17]);
 }
roof=[[.13,.245,.293],[.64,.228,.13],[.15,.345,.325]][style];
 const accent=[[.146,.29,.239],[.63,.255,.143],[.68,.55,.39],[.18,.24,.31],[.33,.48,.44]][p.district];
 roof=roof.map((a,i)=>a*.28+accent[i]*.72);
 if(s.id==='lumen'&&p.index%3===0)roof=[.66,.236,.132];
let color=walls[Math.floor(hash(s.i+p.index*113,s.j+97)*walls.length)];const plaster=[[.46,.335,.235],[.85,.687,.51],[.82,.78,.67],[.51,.56,.59],[.56,.36,.235]][p.district];
 color=color.map((v,i)=>v*.25+plaster[i]*.67+palette[i]*.08);if(!grounded){block(x,base-3,z,sx,h+y-base+3,sz,color);}else{let floor=houseFloor(s,p),bottom=Math.min(base,p.floor)-3,top=y+h,wh=top-bottom,front=z-side*(sz-.19),back=z+side*(sz-.19);block(x-sx+.19,bottom,z,.19,wh,sz,color);block(x+sx-.19,bottom,z,.19,wh,sz,color);block(x,bottom,back,sx-.38,wh,.19,color);let opening=doorHalf+.31,half=(sx-.38-opening)/2;
 for(let d of [-1,1])block(x+d*(opening+half),bottom,front,half,wh,.19,color);
 block(x,y+4.1,front,opening,top-y-4.1,.19,color);block(x,floor-.40,z,sx-.19,.40,sz-.19,[.32,.29,.25]);block(x-sx+1.1,floor,z,.55,1.15,1.8,[.33,.25,.17]);block(x+sx-1.2,floor,z,.65,.72,1.25,[.38,.31,.23]);}let top=y+h,A=[x-sx-.6,top,z-sz-.6],B=[x+sx+.6,top,z-sz-.6],C=[x+sx+.6,top,z+sz+.6],D=[x-sx-.6,top,z+sz+.6],E=[x-sx-.6,top+3.8,z],F=[x+sx+.6,top+3.8,z];const timber=[.25,.178,.13],trim=[.78,.68,.49],windowColor=p.index%2?[.91,4.,.36]:[.27,.44,.5];
if(p.roofKind===0){
 quad(A,B,F,E,roof);quad(E,F,C,D,shade(roof,.8));tri(arr,A,E,D,shade(color,.76));tri(arr,B,C,F,shade(color,.84));
 block(x,top+3.73,z,sx+.72,.26,.24,timber);
}else if(p.roofKind===1){
 // Hip roof with a short ridge.
 const i=[x-sx*.47,top+3.15,z],j=[x+sx*.47,top+3.15,z];
 quad(A,B,j,i,roof);quad(i,j,C,D,shade(roof,.75));tri(arr,A,i,D,shade(roof,.68));tri(arr,B,C,j,shade(roof,.93));
 block(x,top+3.1,z,sx*.47,.21,.17,trim);
}else{
 block(x,top,z,sx+.4,.29,sz+.4,roof);
 for(let d of [-1,1]){
  block(x,top+.29,z+d*sz,sx+.17,.72,.17,color);
  block(x+d*sx,top+.29,z,.17,.72,sz,color);
  block(x+d*sx,top+.98,z,.24,.12,sz+.24,trim);
 }
}
block(x,top-.12,z,sx+.62,.12,sz+.62,shade(roof,.74));
if(p.trimType!==2){
 const cap=p.roofKind===2?1.68:4.12;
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
  if(p.roofKind===0)for(let j=0;j<5;j++){
    block(wallX,top+.12+j*.67,z,.056,.13,(sz+.3)*(1-(j+.25)/5),timber);
  }
  for(const sign of [-1,1]){
    let wz=z+sign*sz*.43;
    block(wallX,y+2.15,wz,.13,2.64,1.47,timber);
    block(wallX+d*.14,y+2.31,wz,.04,2.29,1.28,style===1?[.88,.575,.285]:[.29,.42,.475]);
    block(wallX+d*.19,y+2.2,wz,.038,2.49,.07,timber);
    block(wallX+d*.19,y+3.5,wz,.038,.13,1.45,timber);
    block(wallX,y+2.11,wz,.32,.15,1.67,trim);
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
 if(style===2)glass=[.76,.56,.31];quad([wx-1.25,y+2.5,face],[wx+1.25,y+2.5,face],[wx+1.25,y+4.3,face],[wx-1.25,y+4.3,face],glass);}}}
// Landmark mast and sealed salvage cache in an open central square.
if(workshop(s)){
 if(!progress.floodlights)lampKit(block,-2.8,s.y+1.17,2);
 shedParts((x,b,z,w,h,d,c)=>block(x,s.y+b,z,w,h,d,c));
 for(let i=0;i<6;i++)block(0,s.y+.5+i*.42,2.82,3.45,.055,.06,[.27,.19,.15]);
}
if(s.id==='lumen'){
 // Radial apron and stone footpath on the level part of the shelf.
 const slate=[.22,.30,.31],rim=[.54,.60,.54],paint=[.97,.68,.29];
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
   block(x,201.89,0,.962,.17,2.08,j%2?[.46,.461,.392]:[.443,.452,.38]);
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
    block(p.x,y-.16,z,1.82,.192,.45,i%2?[.47,.403,.304]:[.53,.46,.353]);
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
// Columns of spray following the spillway. A separate material scrolls
// vertically, so the edge of the cliff stays put while the water moves.
let cascadeMesh=null;
function drawCascade(){
 if(swim||Math.abs(pos[0]-7260)>6100||Math.abs(pos[2]-7470)>6100)return;
 if(!cascadeMesh){
  const verts=[],{quad}=geometryBuilder(verts);
  for(const [base,width] of [[-192,74],[-99,177],[94,31],[158,56]]){
   const parts=Math.ceil(width/5);
   for(let i=0;i<parts;i++){
    const x=base+i*width/parts,X=x+width/parts+.2,seed=hash(33,x|0),shade=.69+.28*seed;
    const point=(d,j)=>{
     const h=lumenBed(7260+d,7412);
     const t=j/12;
     return [d*(1+.15*t*t),lerp(h+3,167,t*t),-58+80*t+25*t*t+4*seed];
    };
    for(let j=0;j<12;j++)quad(point(x,j),point(X,j),point(X,j+1),point(x,j+1),[.56*shade,.92*shade,-shade]);
    const a=point(x,12),b=point(X,12);
    const f=seed*36+12;
    quad([a[0],174,a[2]-9],[b[0],174,b[2]-9],[b[0],171.5,b[2]+f],[a[0],171.5,a[2]+f],[.57,.83,-.82]);
   }
  }
  cascadeMesh=mesh(verts);cascadeMesh.x0=7260;cascadeMesh.z0=7470;cascadeMesh.local=true;
 }
 draw(cascadeMesh);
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
let musicNext=0,musicBar=0,musicTimer=null,musicPan=[],musicVoice=0,musicLevel=85,ambienceLevel=30,audioMaster=null,musicFilter=null;
try{let mix=JSON.parse(localStorage.getItem('flight.audio.mix'));if(mix){musicLevel=Number.isFinite(mix.music)?Math.max(0,Math.min(100,mix.music)):85;ambienceLevel=Number.isFinite(mix.ambience)?Math.max(0,Math.min(100,mix.ambience)):30;}}catch(e){}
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
function musicNote(midi,t,d,vol,pad){let o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=440*Math.pow(2,(midi-69)/12);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+(pad?3.2:2.4));g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);let dest=spatialAudio&&musicPan.length?musicPan[musicVoice++%musicPan.length]:gain;g.connect(dest);let overtone=null,harm=null;if(pad&&midi<=55){overtone=ac.createOscillator();harm=ac.createGain();overtone.type='sine';overtone.frequency.value=o.frequency.value*2.002;harm.gain.value=.17;overtone.connect(harm);harm.connect(g);overtone.start(t);overtone.stop(t+d+.03);}o.start(t);o.stop(t+d+.03);o.onended=()=>{o.disconnect();g.disconnect();if(overtone){overtone.disconnect();harm.disconnect();}};}
function musicSchedule(){if(!ac||ac.state!=='running'||!musicEnabled||!active){if(ac)musicNext=ac.currentTime+.08;return;}let now=ac.currentTime;if(musicNext<now-.2)musicNext=now+.08;while(musicNext<now+.35){let track=scoreForBar(musicBar),chord=track.chords[musicBar%8],t=musicNext;for(let j=0;j<4;j++)musicNote(chord[j],t+j*.25,track.pace+3.5,.025,true);musicNote(chord[0]-12,t,track.pace+2,.014,true);if(musicBar%2===0)musicNote(chord[2],t+2,track.pace-1,.008,false);musicBar++;musicNext+=track.pace;}}
function audio(){if(!ac){try{ac=new(window.AudioContext||window.webkitAudioContext)();audioMaster=ac.createDynamicsCompressor();audioMaster.threshold.value=-12;audioMaster.knee.value=16;audioMaster.ratio.value=4;audioMaster.attack.value=.025;audioMaster.release.value=.3;audioMaster.connect(ac.destination);gain=ac.createGain();gain.gain.value=0;musicFilter=ac.createBiquadFilter();musicFilter.type='lowpass';musicFilter.frequency.value=460;musicFilter.Q.value=.35;gain.connect(musicFilter);musicFilter.connect(audioMaster);if(ac.createPanner){for(let j=0;j<6;j++){let a=j*Math.PI/3+.35,p=ac.createPanner();p.panningModel='HRTF';p.distanceModel='inverse';p.rolloffFactor=0;p.setPosition(Math.sin(a)*3,j%2?.65:0,-Math.cos(a)*3);p.connect(gain);musicPan.push(p);}}musicNext=ac.currentTime+.1;musicTimer=setInterval(musicSchedule,150);}catch(e){ac=null;gain=null;musicPan.length=0;return;}}if(ac)ac.resume().then(musicSchedule).catch(()=>{});}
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
 if(active&&matches('photo',e.code)){enterPhoto();return;}if(photo){if(e.code==='Escape')exitPhoto();else if(matches('capture',e.code))shot=true;return;}if(active&&matches('map',e.code)){openExp('map');return;}if(active&&matches('journal',e.code)){openExp('journal');return;}if(active&&matches('capture',e.code)){shot=true;return;}if(active&&matches('cockpit',e.code)){cockpit=!cockpit;return;}if(active&&matches('dive',e.code)){toggleSwim();return;}if(active&&mode==="walk"&&matches("zoomReset",e.code))groundZoom=0;if(e.code==='Escape'&&!crashed&&begun){if(document.pointerLockElement===c)document.exitPointerLock?.();active=!active;keys={};last=0;menu.style.display=active?'none':'grid';mouse=[0,0];syncSession();cgPlay(active);if(active)audio();else{updateQuickGuide();updateEnvAudio();}}if((active||crashed)&&matches("respawn",e.code)){reset();start();}if(active&&matches("land",e.code))landRequest();if(active&&matches("board",e.code)){board();return;}if(active&&riding&&matches('jump',e.code)){queueBikeJump();return;}if(active&&matches('lights',e.code)){toggleLights();return;}if(active&&matches("bike",e.code)){toggleBike();return;}if(active&&matches("loot",e.code))lootTown();if(active&&!tumble&&!swim&&mode==='walk'&&matches("jump",e.code))jumpQueued=true};window.onkeyup=e=>keys[e.code]=false;window.onblur=()=>{if(photo)exitPhoto();keys={};mouse=[0,0];active=false;syncSession();if(gain&&ac)gain.gain.setTargetAtTime(0,ac.currentTime,.12);cgPlay(false);updateEnvAudio();if(!crashed&&!expUI&&$('settings').style.display!=='grid'){menu.style.display='grid';updateQuickGuide();}};c.onmousemove=e=>{mouse=[(e.clientX/innerWidth-.5)*2,(e.clientY/innerHeight-.5)*2]};c.onmouseleave=()=>mouse=[0,0];const ship=[];
const detailCache=new Map(),DETAIL=480;
// The same botanical profile is used for airborne and walking meshes.
// Tiers add secondary limbs and sprays without changing the main trunk.
function woodlandTree(arr,x,y,z,h,k,seed,tier){
 const rand=i=>hash(seed,i+271),pi2=6.2831853,phase=pi2*rand(1);
 const palm=[4,25,51,57].includes(k),pale=[67,90,99].includes(k);
 const fir=[11,30,71,82,84,98].includes(k)||([1,48,66,86,102].includes(k)&&rand(2)<.61);
 const flat=k===17||k===72,swamp=k===69||k===97;
 const bark=pale?[.69,.64,.51]:k===82?[.40,.205,.132]:palm?[.44,.335,.235]:[.325,.234,.169];
 const foliage=k===99?[.82,.53,.103]:pale?[.36,.54,.175]:palm?[.19,.48,.228]:
  fir?[.106,.302,.222]:flat?[.40,.46,.163]:swamp?[.21,.37,.205]:[.212,.427,.166];
 const sun=.86+.23*rand(3),warm=rand(4)-.5;
 const leaf=[foliage[0]*(1+warm*.5),foliage[1],foliage[2]*(1-warm*.42)];
 // Red offsets are material IDs for bark, foliage and perforated leaf sprays.
 const paint=(c,f,tag)=>[tag+Math.min(.99,c[0]*f),Math.min(.99,c[1]*f),Math.min(.99,c[2]*f)];
 const green=(f,spray=false)=>paint(leaf,f*sun,spray?12:10);
 const pt=(a,r,t)=>[x+h*r*Math.cos(a),y+h*t,z+h*r*Math.sin(a)];
 const ringPoint=(p,a,r,dy)=>[p[0]+h*r*Math.cos(a),p[1]+h*dy,p[2]+h*r*Math.sin(a)];
 const emit=(a,b,c,col)=>tri(arr,a,b,c,col);
 function wood(a,b,r,R,n,gain=1){
  let v=ringPoint(a,phase,r,0),w=ringPoint(b,phase,R,0);
  for(let i=1;i<=n;i++){
   const u=phase+i*pi2/n,A=ringPoint(a,u,r,0),B=ringPoint(b,u,R,0);
   const c=paint(bark,gain*(.79+.22*Math.cos(u-.74)+.12*rand(31+i)),8);
   emit(v,A,w,c);if(R)emit(w,A,B,c);v=A;w=B;
  }
 }
 const thickness=palm?.023:pale?.027:k===82?.046:.035;
 const lean=palm?.116:.028*rand(8),top=palm?.78:fir?.94:.68;
 const stem=t=>pt(phase,lean*(t/top)**2,t);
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
   const a=phase+i*2.39996,len=.29+.17*rand(50+i),up=.075+.12*rand(67+i);
   const ridge=ringPoint(base,a,len*.48,up),end=ringPoint(base,a,len,up-.29*rand(81+i)-.046);
   for(let side of [-1,1]){
    const edge=ringPoint(ridge,a+side*1.571,.048,-.034);
    emit(base,ridge,edge,green(.93+.15*side));emit(edge,ridge,end,green(.81+.15*side));
    if(tier===3)for(let j=1;j<=4;j++){
     const mid=ridge.map((v,d)=>v+(end[d]-v)*j*.18);
     emit(mid,ringPoint(mid,a+side*.99,.093-j*.008,-.067),ringPoint(mid,a,.037,-.009),green(.95+.24*rand(i*6+j),true));
    }
   }
  }
 }else if(fir){
  const bands=[3,3,5,6][tier],N=[5,7,9,12][tier],wide=.208+.062*rand(53);
  for(let j=0;j<bands;j++){
   const u=j/(bands-1),t=.225+.57*u,r=wide*(1-.65*u);
   const tip=stem(Math.min(1.045,t+.21+.22*(1-u))),base=stem(t),core=stem(t+.039);
   let last;
   for(let i=0;i<=N;i++){
    const a=phase+j*.86+i*pi2/N,id=100+j*41+i%N;
    const b=ringPoint(base,a,r*(.78+.31*rand(id)),.085*rand(id+19)-.039);
    if(last){
     const gain=.78+.29*u+.15*Math.cos(a)+.092*rand(id);
     emit(tip,last,b,green(gain));
     if(tier>=1)emit(core,b,last,green(gain*.65));
     if(tier>=2){
      const tuft=ringPoint(base,a-.43*pi2/N,r*1.08,-.057*rand(id));
      emit(stem(t+.138),last,tuft,green(gain*1.17,true));emit(stem(t+.138),tuft,b,green(gain*.92,true));
     }
    }
    last=b;
   }
  }
 }else{
  const count=[1,3,5,7][tier],N=[6,5,6,7][tier],width=flat?.46:swamp?.20:pale?.235:.32;
  for(let j=0;j<count;j++){
   const a=phase+j*2.39996,t=flat?.695:swamp?.60:.605;
   const d=j?width*(.49+.18*rand(54+j)):0;
   const base=pt(a,d,t+(j?.12*rand(90+j):.128));
   const r=width*(count===1?1:j?.53+.149*rand(63+j):.76);
   const tall=(flat?.126:swamp?.315:.234)*(j?.74+.34*rand(70+j):1.12);
   if(tier>=2&&j)wood(stem(.308+.17*rand(j+81)),base,.016,.006,3,.82);
   const peak=ringPoint(base,a,r*.16,tall),bottom=ringPoint(base,a,0,-tall*.61);
   let prev,upper;
   for(let i=0;i<=N;i++){
    const angle=a+pi2*i/N,id=120+j*31+i%N;
    const b=ringPoint(base,angle,r*(.82+.32*rand(id)),(.21*rand(id+9)-.14)*tall);
    const c=ringPoint(base,angle+.24,r*.77,tall*(.45+.27*rand(id+17)));
    if(prev){
     const gain=.83+.18*Math.cos(angle-.47)+.19*rand(id)+(j===0?.13:0);
     emit(prev,b,bottom,green(gain*.62));
     if(tier>=2){
      emit(prev,b,upper,green(gain));emit(upper,b,c,green(gain*1.09));emit(upper,c,peak,green(gain*1.24));
      if(tier===3){
       const edge=ringPoint(base,angle-.37,r*(1+.26*rand(id)),tall*(rand(id+11)-.36));
       emit(prev,b,edge,green(gain*.94,true));emit(b,upper,edge,green(gain*1.25,true));
      }
     }else emit(prev,b,peak,green(gain*1.07));
    }
    prev=b;upper=c;
   }
  }
 }
}
function detailTile(ix,iz){let arr=[];const x0=ix*DETAIL,z0=iz*DETAIL,groundCache=new Map(),wetCache=new Map();function wetVertex(x,z){let key=x+","+z;if(!wetCache.has(key))wetCache.set(key,waterAt(x,z)>.5||ground(x,z)<=0?1:0);return wetCache.get(key)}function ground(x,z){let k=x+","+z;if(groundCache.has(k))return groundCache.get(k);let h=Math.max(0,height(x,z));groundCache.set(k,h);return h;}
function cone(x,y,z,r,h,col,n=6){let top=[x,y+h,z];for(let i=0;i<n;i++){let a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;tri(arr,[x+r*Math.cos(a),y,z+r*Math.sin(a)],[x+r*Math.cos(b),y,z+r*Math.sin(b)],top,col.map(v=>v*(.78+.22*(i%3)/2)))}}
function rock(x,y,z,r,h,col){let pts=Array.from({length:6},(_,i)=>[x+r*Math.cos(i*Math.PI/3),y,z+r*Math.sin(i*Math.PI/3)]);for(let i=0;i<6;i++)tri(arr,pts[i],pts[(i+1)%6],[x+r*.21,y+h,z-r*.13],col.map(v=>v*(.74+.26*(i%3)/2)))}
function box(x,y,z,sx,sy,sz,col){let p=[[x-sx,y,z-sz],[x+sx,y,z-sz],[x+sx,y,z+sz],[x-sx,y,z+sz],[x-sx,y+sy,z-sz],[x+sx,y+sy,z-sz],[x+sx,y+sy,z+sz],[x-sx,y+sy,z+sz]],faces=[[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]];for(let f of faces){tri(arr,p[f[0]],p[f[1]],p[f[2]],col);tri(arr,p[f[0]],p[f[2]],p[f[3]],col)}}
function hoodoo(x,y,z,r,h,col){for(let n=0;n<3;n++)rock(x,y+h*n*.22,z,r*(1-.18*n),h*.28,col.map(v=>v*(1+.05*n)));rock(x,y+h*.72,z,r*.85,h*.18,col.map(v=>v*1.08));}
function mushroom(x,y,z,r,h){cone(x,y,z,r*.16,h*.72,[.76,.68,.57],6);for(let i=0;i<8;i++){let a=i*Math.PI/4,b=(i+1)*Math.PI/4;tri(arr,[x,y+h,z],[x+Math.cos(a)*r,y+h*.84,z+Math.sin(a)*r],[x+Math.cos(b)*r,y+h*.84,z+Math.sin(b)*r],[.67,.24,.58])}}
const grove=lumenRange(x0+240,z0+240)<2850;let grid=(grove?[0,7,13,16]:[0,4,7,11])[cfg.density]||4;for(let j=0;j<grid;j++)for(let i=0;i<grid;i++){
let gx=ix*grid+i,gz=iz*grid+j,x=x0+(i+.12+.76*hash(gx+98,gz))*DETAIL/grid,z=z0+(j+.12+.76*hash(gx,gz+81))*DETAIL/grid;if(hash(gx+913,gz-721) > (grove?.18+1.18*noise(x/194,z/194)**2:.28+.65*noise(x/850,z/850)**2))continue;let mx=biomeMix(x,z),pick=hash(gx+100,gz-25),k=mx[0];for(let q=0;q<mx[1].length;q++){pick-=mx[2][q];if(pick<=0){k=mx[1][q];break}}let y=height(x,z,mx),chance=hash(gx+11,gz-43),h=(7+hash(gx-21,gz+31)*17)*(grove?1.42:1);if(y<4||townClearing(x,z,Math.max(4,h*.34))||!dryFootprint(x,z,Math.max(4,h*.34),mx[0]))continue;let slope=Math.max(Math.abs(height(x+8,z)-y),Math.abs(height(x,z+8)-y));if(slope>(grove?6:13)&&![2,8,20,28,29].includes(k))continue;
let st=SIZE/[20,40,60][cfg.quality],ax=Math.floor(x/st)*st,az=Math.floor(z/st)*st,fx=(x-ax)/st,fz=(z-az)/st;let wa=wetVertex(ax,az),wb=wetVertex(ax+st,az),wc=wetVertex(ax,az+st),wd=wetVertex(ax+st,az+st),wet=fx+fz<=1?wa*(1-fx-fz)+wb*fx+wc*fz:wd*(fx+fz-1)+wc*(1-fx)+wb*(1-fz);if(wet>.08)continue;let A=ground(ax,az),B=ground(ax+st,az),C=ground(ax,az+st),D=ground(ax+st,az+st);y=fx+fz<=1?A+(B-A)*fx+(C-A)*fz:D+(C-D)*(1-fx)+(B-D)*(1-fz);y-=1;
if([1,4,8,11,13,17,18,24,25,30,32,33,43,48,51,59,60,66,67,69,71,73,82,84,86,90,91,93,97,99,102].includes(k)&&y<2200&&chance<([1,30,33,48,66,67,69,71,73,82,84,86,90,91,93,97,99,102].includes(k)?.94:k===17?.18:k===25?.14:.36)){
  woodlandTree(arr,x,y,z,h,k,Math.floor(hash(gx-44,gz+31)*1000000),cfg.groundTextures===3&&cfg.density===3?1:0);
}
else if(k===19&&chance<.45){for(let q=0;q<3;q++)cone(x+q*2,y,z-q*2,1.2+q*.6,h*(.9+q*.25),[.48,.73,.78],5)}
else if([7,16,29,36,44,52,56].includes(k)&&chance<.22){cone(x,y,z,2+h*.2,h*.9,[.72,.82,.85],5)}
else if([6,26,38,53,61].includes(k)&&chance<.22){box(x,y,z,.7,h*.55,.7,[.24,.39,.19]);box(x+1.7,y+h*.25,z,1.6,.7,.65,[.24,.39,.19]);box(x+3,y+h*.25,z,.65,h*.25,.65,[.24,.39,.19])}
else if(k===21&&chance<.22){mushroom(x,y,z,4+h*.24,4+h*.35)}
else if([2,10,15,28,31,41,45,54,55,61].includes(k)&&chance<.42){hoodoo(x,y,z,1.2+h*.14,5+h*.44,palettes[k].map(v=>v*.86));}
else if([23,4,11].includes(k)&&chance<.20){rock(x,y,z,2.5+h*.20,h*.35,[.20,.22,.24]);}
else if([6,22,26].includes(k)&&chance<.28){cone(x,y,z,1.4+h*.05,2.8+h*.10,[.38,.48,.18],5)}
else if(chance<.22){let col=palettes[k].map(v=>v*.78);rock(x,y,z,2+h*.22,h*.35,col)}
else if([5,13,17,1,22,24,32,34,46,47,59,63].includes(k)&&chance<.55){cone(x,y,z,2.1,3.8,[.27,.43,.16],5)}
}
for(let i=0;i<arr.length;i+=6){arr[i]-=x0;arr[i+2]-=z0}return {vertices:new Float32Array(arr),x0,z0,colliders:[]}}
function drawDetails(camera,cf,cr,cu,aspect){let kmh=onGround()?0:speed*3.6;if(!cfg.density||kmh>=cfg.off||pos[1]>18000+cfg.alt||pos[1]-ground(pos[0],pos[2])>cfg.alt)return;let fade=Math.max(0,Math.min(1,(kmh-cfg.cutoff*.8)/(cfg.cutoff*.2))),tail=Math.max(0,Math.min(1,(kmh-cfg.cutoff)/(cfg.off-cfg.cutoff))),radius=(cfg.near*(1-fade)+cfg.far*fade)*1000*(1-tail);let ix=Math.floor(pos[0]/DETAIL),iz=Math.floor(pos[2]/DETAIL),range=Math.ceil(radius/DETAIL),near=[];for(let z=iz-range;z<=iz+range;z++)for(let x=ix-range;x<=ix+range;x++){let dx=(x+.5)*DETAIL-pos[0],dz=(z+.5)*DETAIL-pos[2],d=Math.hypot(dx,dz);if(d>radius+DETAIL*.71)continue;
 if(groundApproach()&&d<Math.max(DETAIL,cfg.groundRange+DETAIL*.37))continue;let forward=dx*cf[0]+dz*cf[2],side=dx*cr[0]+dz*cr[2];if(d>DETAIL*2&&(forward<-DETAIL*2||Math.abs(side)>Math.max(0,forward)*aspect*.85+DETAIL*2))continue;near.push({x,z,d})}near.sort((a,b)=>a.d-b.d);let made=0,sceneClock=performance.now();for(let t of near){let key=t.x+','+t.z,m=detailCache.get(key);if(!m&&made<2){requestScene("flight",key,t,null);made++}if(m){
 m.used=tick;
 if(m.visibleAt===undefined)m.visibleAt=sceneClock;
 const fade=Math.min(1,(sceneClock-m.visibleAt)/720)*smooth(0,DETAIL*.82,radius+DETAIL*.71-t.d);
 if(fade<1)gl.uniform1f(u.sceneryReveal,fade);draw(m);
 if(fade<1)gl.uniform1f(u.sceneryReveal,1);
}}}
// Ground-only scenery is generated per rendered terrain leaf, so bases and collisions
// use precisely the same triangles as the visible ground.
let groundLeaves=new Map(),groundScenery=new Map(),groundColliders=[],gearMesh=null,gearKey="";
const SCENERY_CODE="let seed=83;function hash(x,z){let n=Math.imul(x|0,374761393)+Math.imul(z|0,668265263)+seed|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296}function noise(x,z){let i=Math.floor(x),j=Math.floor(z),a=x-i,b=z-j;a=a*a*(3-2*a);b=b*b*(3-2*b);return (hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b}const names=['ALPINE GIANTS','TEMPERATE FOREST','SANDSTONE CANYONS','VOLCANIC BADLANDS','TROPICAL ARCHIPELAGO','GREAT PLAINS','DUNE SEA','FROZEN TUNDRA','KARST TOWERS','OCEAN ABYSS','RED MESAS','COASTAL FJORDS','SALT FLATS','EMERALD WETLANDS','BASALT PLATEAU','CRIMSON CRATERS','GLACIAL ICE SHEET','ROLLING SAVANNA','LAVENDER HIGHLANDS','CRYSTAL BARRENS','LAVA RIFTS','MUSHROOM BASIN','GOLDEN STEPPE','BLACK SAND COAST','MISTY MOORLANDS','OASIS BASIN','THORN SCRUB','MARBLE UPLANDS','CANYON LABYRINTH','STORM PEAKS','BOREAL TAIGA','BADLANDS','RIVER DELTA','TROPICAL RAINFOREST','LOESS HILLS','COASTAL DUNES','GLACIAL MORAINE','LIMESTONE PAVEMENT','HIGH DESERT','RIFT VALLEY','COASTAL CHALK CLIFFS','TABLE MOUNTAINS','LIMESTONE SINKHOLES','FLOODED KARST','FROST SHATTERED RIDGES','SANDSTONE DOMES','BRAIDED RIVER PLAINS','PAMPAS','CLOUD FOREST','BOULDER FIELDS','CALDERA LAKES','COASTAL LAGOONS','POLAR DESERT','RAIN SHADOW BASIN','SCORIA FIELDS','CUESTA RIDGES','SERRATED ALPINE RANGE','CORAL ATOLLS','LATERITE PLATEAU','HEATHER UPLANDS','MANGROVE COAST','WIND CARVED DESERT','GYPSUM DUNES','GLACIAL OUTWASH','MEANDERING FLOODPLAINS','RIVER GORGES','TEMPERATE RAINFOREST','ASPEN HIGHLANDS','COASTAL PRAIRIE','CYPRESS SWAMPS','GLACIAL LAKE DISTRICT','PINE BARRENS','KOPJE SAVANNA','BAMBOO HILLS','SANDSTONE ESCARPMENTS','ROCKY TIDAL FLATS','PERIGLACIAL STEPPE','VOLCANIC ISLANDS','DUNED GRASSLAND','LIMESTONE VALLEYS','HIMALAYAN MASSIFS','COASTAL SEA STACKS','REDWOOD VALLEYS','SALT CANYONS','ALPINE LAKE BASINS','BLACK BASALT COLUMNS','CLOUD-SWEPT TEPUI','MOSSY LAVA FIELDS','SANDSTONE SLOT CANYONS','SNOWY VOLCANIC RANGE','SILVER BIRCH HILLS','COASTAL MANGROVE ISLANDS','HIGH ANDES STEPPE','TROPICAL LIMESTONE RIDGES','PAINTED BADLANDS','INLAND SALT BASINS','WIND-SCULPTED GRANITE','FLOODED CYPRESS FOREST','GLACIAL CIRQUES','GOLDEN ASPEN CANYONS','CORAL SHELF','DESERT INSELBERGS','EMERALD ESCARPMENTS','ARCTIC FJORD WALLS'];\nconst palettes=[[.40,.43,.46],[.19,.34,.17],[.70,.36,.20],[.23,.21,.20],[.21,.48,.25],[.46,.58,.27],[.78,.57,.30],[.46,.48,.43],[.43,.48,.32],[.07,.23,.32],[.60,.29,.18],[.27,.38,.29],[.84,.82,.72],[.26,.43,.25],[.29,.30,.31],[.51,.26,.21],[.70,.82,.88],[.55,.51,.25],[.45,.40,.49],[.43,.57,.58],[.28,.20,.18],[.40,.34,.27],[.63,.53,.28],[.17,.18,.19],[.32,.39,.27],[.60,.48,.25],[.42,.45,.25],[.68,.68,.62],[.65,.30,.17],[.40,.44,.48],[.20,.32,.24],[.57,.40,.29],[.36,.48,.29],[.15,.35,.20],[.56,.52,.32],[.73,.66,.46],[.45,.48,.47],[.56,.59,.51],[.53,.43,.32],[.48,.43,.30],[0.72, 0.75, 0.68],[0.47, 0.37, 0.26],[0.43, 0.49, 0.34],[0.27, 0.47, 0.38],[0.48, 0.52, 0.55],[0.68, 0.37, 0.22],[0.48, 0.56, 0.4],[0.52, 0.59, 0.34],[0.18, 0.37, 0.24],[0.48, 0.46, 0.4],[0.32, 0.39, 0.32],[0.47, 0.6, 0.43],[0.66, 0.7, 0.7],[0.65, 0.49, 0.3],[0.29, 0.24, 0.21],[0.58, 0.43, 0.29],[0.48, 0.51, 0.54],[0.72, 0.72, 0.5],[0.58, 0.28, 0.17],[0.43, 0.38, 0.42],[0.22, 0.39, 0.24],[0.74, 0.56, 0.35],[0.85, 0.82, 0.72],[0.55, 0.58, 0.55],[0.32, 0.48, 0.27],[0.47, 0.39, 0.29],[0.15, 0.31, 0.2],[0.4, 0.49, 0.24],[0.46, 0.55, 0.3],[0.21, 0.35, 0.24],[0.35, 0.44, 0.4],[0.37, 0.43, 0.26],[0.55, 0.48, 0.28],[0.22, 0.43, 0.23],[0.65, 0.4, 0.26],[0.48, 0.49, 0.43],[0.51, 0.52, 0.43],[0.28, 0.34, 0.27],[0.59, 0.56, 0.34],[0.4, 0.48, 0.31],[0.43,0.47,0.5],[0.48,0.47,0.41],[0.22,0.32,0.19],[0.72,0.63,0.48],[0.36,0.47,0.44],[0.23,0.25,0.28],[0.32,0.39,0.27],[0.27,0.33,0.25],[0.76,0.39,0.25],[0.53,0.56,0.6],[0.43,0.52,0.34],[0.27,0.42,0.29],[0.52,0.48,0.34],[0.34,0.48,0.27],[0.68,0.41,0.35],[0.8,0.78,0.65],[0.53,0.53,0.5],[0.24,0.36,0.24],[0.54,0.62,0.68],[0.57,0.51,0.29],[0.46,0.65,0.55],[0.62,0.47,0.31],[0.29,0.43,0.24],[0.49,0.57,0.62]];\nconst flatBiomes=new Set([5,9,12,13,22,24,32,35,46,47,51,52,57,60,62,63,64,68,69,75,91,95,97,100]),wetBiomes=new Set([4,9,11,13,23,32,35,40,43,46,50,51,57,60,63,64,66,68,69,70,73,75,77,79,81,82,84,86,91,93,97,98,100,102,103]),snowBiomes=new Set([0,7,11,16,29,30,36,44,52,56,63,70,76,80,89,92,98,103]),dryBiomes=new Set([2,3,6,10,12,14,15,20,22,25,26,28,31,35,38,39,41,45,49,53,54,55,58,61,62,72,74,78,83,85,88,92,94,95,96,101]);\nfunction sat(v){return Math.max(0,Math.min(1,v))}function smooth(a,b,v){let t=sat((v-a)/(b-a));return t*t*(3-2*t)}function lerp(a,b,t){return a+(b-a)*t}function ridge(v){return 1-Math.abs(2*v-1)}\n// Domain-warped regions. Narrow transitions keep large regional interiors intact.\n// Cache the deterministic regional sites; only distances vary per sample.\nconst regionSites=new Map();\nfunction regionalSites(i,j){let key=i+','+j,site=regionSites.get(key);if(site)return site;site=[];for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++){let u=i+a,v=j+b,k=hash(u+5021,v-9173)<.24?80+Math.floor(hash(u+7191,v+4327)*24):Math.floor(hash(u+319,v-227)*80);site.push([u+.16+.68*hash(u+71,v-18),v+.16+.68*hash(u-22,v+91),k]);}if(regionSites.size>=192)regionSites.delete(regionSites.keys().next().value);regionSites.set(key,site);return site;}\nfunction biomeMix(x,z,onlyRegion=false){if(lumenRange(x,z)<4000)return onlyRegion?1:[1,[1],[1]];let X=x/104000+.8*(noise(x/125000+8,z/125000-19)-.5)+.48*(noise(x/34000,z/34000)-.5),Z=z/82000+.8*(noise(x/125000-41,z/125000+37)-.5)+.48*(noise(x/34000+37,z/34000-21)-.5),sites=regionalSites(Math.floor(X),Math.floor(Z)),best=Infinity,main=0;for(let s of sites){let dx=X-s[0],dz=Z-s[1],d=dx*dx+dz*dz;if(d<best){best=d;main=s[2];}}if(onlyRegion)return main;let nd=Math.sqrt(best),cut=(nd+.16)**2,ids=[],ws=[],sum=0;for(let s of sites){let dx=X-s[0],dz=Z-s[1],d=dx*dx+dz*dz;if(d>cut)continue;let w=1-smooth(0,.16,Math.sqrt(d)-nd);if(w<=0)continue;let idx=ids.indexOf(s[2]);if(idx<0){ids.push(s[2]);ws.push(w)}else ws[idx]+=w;sum+=w;}for(let q=0;q<ws.length;q++)ws[q]/=sum;return [main,ids,ws];}\nfunction region(x,z){return biomeMix(x,z,true);}\n// Shared geological coordinates computed once even at biome boundaries.\nfunction geo(x,z){let X=x+18000*(noise(x/44000+13,z/44000-7)-.5)+2900*(noise(x/9700-8,z/9700+21)-.5),Z=z+18000*(noise(x/44000-37,z/44000+19)-.5)+2900*(noise(x/9700+41,z/9700-14)-.5);let broad=noise(x/38000+71,z/38000-11),n=noise(X/12600,Z/12600),m=noise(X/2200+9,Z/2200-5),d=noise(X/360,Z/360);return {x,z,X,Z,broad,n,m,d}}\n// Irregular, independently sized and offset circular geological features, without repeating sine grids.\nfunction radial(X,Z,scale,tag){let i=Math.floor(X/scale),j=Math.floor(Z/scale),best=10,variant=.5;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){let a=i+dx,b=j+dz,px=(a+.13+.74*hash(a+tag,b-71))*scale,pz=(b+.13+.74*hash(a-34,b+tag))*scale,rad=scale*(.25+.29*hash(a+tag+12,b+94)),r=Math.hypot(X-px,Z-pz)/rad;if(r<best){best=r;variant=hash(a+92,b-tag)}}return [best,variant]}\nfunction channel(X,Z,scale,tag){return Math.abs(noise(X/scale+tag,Z/scale-tag)-.5)*2}\nconst highRelief=new Set([0,2,3,8,10,11,14,20,27,28,29,36,38,39,41,44,45,50,53,55,56,65,74,79,80,83,85,86,88,89,92,93,96,98,99,101,102,103]);\nconst coastalRelief=new Set([4,11,23,40,43,51,57,75,77,81,91,100,103]);\nfunction land(g,k){let h=landBase(g,k);if(h>0&&!flatBiomes.has(k)){let r=highRelief.has(k)?1.52:1.24;if(coastalRelief.has(k))r=1.14;let envelope=.82+.37*g.broad+.24*noise(g.x/62000+131,g.z/62000-191);h*=lerp(1,r*envelope,smooth(30,350,h));}h=Math.min(15000,h);if(h<30||![0,1,2,8,10,11,14,18,20,27,28,29,30,31,33,36,38,39,40,41,44,45,48,50,53,55,56,58,61,65,66,67,73,74,79].includes(k))return h;let {x,z,X,Z,broad:B}=g;let gate=smooth(.52,.72,noise(X/7200+103,Z/7200-31)),v=noise(X/1900+51,Z/1900-82)+.075*(noise(x/180,z/180)-.5),edge=smooth(.475,.505,v),relief=(55+240*B)*gate*smooth(30,160,h);return h+relief*edge;}\nfunction landBase(g,k){let {x,z,X,Z,broad:B,n,m,d}=g;switch(k){\ncase 0:case 29:{let valley=channel(X,Z,10500,31),range=smooth(.045,.50,valley),r=ridge(noise(X/5100,Z/5100)),rr=ridge(noise(X/1400+19,Z/1400-13)),mass=1700+5400*B;return 110+range*(mass*(.36+.64*r**2)*(.74+.26*rr)+m*1050)+d*100+(k===29?450:0)}\ncase 1:return 55+300*n+230*m**1.4+45*d;\ncase 2:case 28:{let v=channel(X,Z,k===2?6800:3600,14),side=channel(X,Z,1750,82),wall=smooth(.018,.22,v)*(.72+.28*smooth(.03,.26,side)),h=wall*(900+3300*B);return 18+h*(.92+.08*noise(X/600,Z/600))+m*90;}\ncase 3:{let [r,v]=radial(X,Z,22000,77),cone=Math.max(0,1-r),crater=1-smooth(.10,.24,r),flanks=ridge(noise(X/2500,Z/2500));return 65+cone**1.4*(1800+4300*v)*(1-.55*crater)+flanks*160*cone+180*n+70*d;}\ncase 4:{let atoll=noise(X/7700,Z/7700),r=ridge(noise(X/2300,Z/2300));return (atoll-.57)*(650+2700*B)+Math.max(0,atoll-.6)*r*1300-28;}\ncase 5:{let v=channel(X,Z,7800,19);return 18+65*n+35*m-54*(1-smooth(.012,.13,v))+3*d;}\ncase 6:case 35:{let theta=6.28*noise(x/48000+25,z/48000),along=Math.cos(theta)*X+Math.sin(theta)*Z,phase=along/(k===6?410:280)+3*noise(X/5000,Z/5000),h=(.5+.5*Math.sin(phase))**2;return (k===6?60:2)+h*(k===6?35+340*B:18+80*B)+55*n;}\ncase 7:return 35+210*n+85*m+28*d-32*(1-smooth(.03,.19,channel(X,Z,2400,9)));\ncase 8:{let [r,v]=radial(X,Z,3200,52),tower=(1-smooth(.10,.65,r));return 22+tower**1.35*(450+2450*v)+95*m+40*d;}\ncase 9:return -1000-2700*B+900*n;\ncase 10:{let mesa=smooth(.39,.49,noise(X/6300,Z/6300)),edge=smooth(.1,.6,mesa);return 65+edge*(650+2200*B)+80*m+45*d;}\ncase 11:{let fjord=channel(X,Z,9300,45),wall=smooth(.075,.36,fjord),r=ridge(noise(X/4200,Z/4200));return -160+wall*(1100+4400*B)*(.45+.55*r)+70*d;}\ncase 12:return 7+3*n+1.3*m+.6*d;\ncase 13:{let v=channel(X,Z,3000,51);return -15+32*n+21*m-21*(1-smooth(.015,.18,v))+4*d;}\ncase 14:{let h=300+1800*n+550*m,step=160+180*B,a=h/step;return 70+step*(Math.floor(a)+smooth(.67,1,a%1))+55*d;}\ncase 15:{let [r,v]=radial(X,Z,15500,164),rim=Math.exp(-(((r-.67)/.16)**2));return 35+rim*(250+2300*v)+170*n-60*(1-smooth(.35,.6,r));}\ncase 16:return 250+1750*B+900*n+450*ridge(noise(X/3700,Z/3700));\ncase 17:return 55+240*n+155*m+25*d;\ncase 18:return 95+600*n+300*m**2+38*d;\ncase 19:{let [r,v]=radial(X,Z,2800,192);return 120+800*n+140*m+(1-smooth(.06,.65,r))**2*(350+1700*v);}\ncase 20:{let v=channel(X,Z,5200,92);return 55+smooth(.025,.34,v)*(800+3300*B)+180*m+70*d;}\ncase 21:return 70+420*n+230*m**2+25*d;\ncase 22:return 30+100*n+35*m+5*d;\ncase 23:{let shore=noise(X/11000,Z/11000);return (shore-.5)*850+80*m+35*d;}\ncase 24:return 35+200*n+100*m+16*d;\ncase 25:{let [r,v]=radial(X,Z,18000,229);return -20+smooth(.13,.8,r)*(280+650*v)+45*m;}\ncase 26:return 35+290*n+140*m+20*d;\ncase 27:return 140+700*n+400*m+900*smooth(.64,.83,noise(X/5500,Z/5500))+50*d;\ncase 30:return 80+450*n+260*m+35*d;\ncase 31:{let gully=channel(X,Z,1100,87),larger=channel(X,Z,6400,11);return 45+smooth(.015,.36,gully)*smooth(.04,.43,larger)*(450+1100*B)+55*d;}\ncase 32:{let v=channel(X,Z,4400,71),branches=channel(X,Z,1700,18);return -9+25*n+18*m-35*(1-smooth(.02,.17,v))-15*(1-smooth(.02,.12,branches));}\ncase 33:return 40+650*n+420*m**1.4+45*d;\ncase 34:return 45+580*n+240*m+22*d;\ncase 36:{let v=channel(X,Z,5800,15);return 40+smooth(.06,.55,v)*(450+1800*B)+220*m+55*d;}\ncase 37:return 80+450*n+150*m+35*d-30*(1-smooth(.01,.12,channel(X,Z,470,9)));\ncase 38:return 150+650*n+1000*smooth(.55,.85,noise(X/8300,Z/8300))+100*m+40*d;\ncase 39:{let rift=channel(X,Z,15000,95);return 50+smooth(.10,.28,rift)*(1200+2400*B)+120*m;}\ncase 40:{let coast=noise(X/17000,Z/17000);return -65+smooth(.43,.49,coast)*(130+420*B)+m*50;}\ncase 41:{let [r,v]=radial(X,Z,11500,340);return 80+(1-smooth(.42,.62,r))*(900+2900*v)+70*m;}\ncase 42:{let [r,v]=radial(X,Z,2400,341);return 350+700*n+170*m-(1-smooth(.12,.60,r))*(170+500*v);}\ncase 43:{let [r,v]=radial(X,Z,5100,342);return -85+(1-smooth(.10,.70,r))*(400+1800*v)+40*m;}\ncase 44:{let a=ridge(noise(X/4100,Z/4100)),b=ridge(noise(X/850,Z/850));return 240+a**2*(1300+2900*B)*(.55+.45*b)+120*m;}\ncase 45:{let [r,v]=radial(X,Z,6200,344);return 75+Math.max(0,1-r*r)**1.7*(450+2200*v)+65*m;}\ncase 46:{let a=channel(X,Z,6300,345),b=channel(X+900,Z,2700,37);return 15+45*n+28*m-75*(1-smooth(.025,.17,a))-28*(1-smooth(.012,.09,b));}\ncase 47:return 22+38*n+18*m+3*d;\ncase 48:{let r=ridge(noise(X/3900,Z/3900));return 300+1300*B+950*r*r+280*m;}\ncase 49:return 95+520*n+160*m+100*ridge(noise(X/650,Z/650))**3;\ncase 50:{let [r,v]=radial(X,Z,23000,350);return -140+smooth(.31,.62,r)*(600+1800*v)+Math.exp(-(((r-.70)/.14)**2))*1100*v+100*m;}\ncase 51:{let [r,v]=radial(X,Z,13000,351);return -45+smooth(.42,.53,r)*(100+250*v)+30*m;}\ncase 52:return 55+140*n+70*m+18*d;\ncase 53:{let [r,v]=radial(X,Z,33000,353);return 90+smooth(.25,.86,r)*(850+2400*v)+80*m;}\ncase 54:{let [r,v]=radial(X,Z,5500,354);return 100+Math.max(0,1-r)**1.55*(450+1200*v)-160*(1-smooth(.08,.23,r))+100*m;}\ncase 55:{let a=noise(X/6800,Z/6800)*5,frac=a%1;return 150+Math.floor(a)*220+smooth(.0,.85,frac)*210+80*m;}\ncase 56:{let a=ridge(noise(X/5400,Z/5400)),b=ridge(noise(X/1300,Z/1300)),v=channel(X,Z,12500,356);return 180+smooth(.03,.40,v)*a**2*(2500+4900*B)*(.5+.5*b)+120*m;}\ncase 57:{let [r,v]=radial(X,Z,11000,357);return -80+Math.exp(-(((r-.63)/.115)**2))*(105+85*v)+25*m;}\ncase 58:{let a=smooth(.40,.55,noise(X/9800,Z/9800));return 60+a*(600+1100*B)+100*m;}\ncase 59:return 130+650*n+220*m+35*d;\ncase 60:return -18+55*n+12*m-28*(1-smooth(.025,.14,channel(X,Z,3200,360)));\ncase 61:{let a=channel(X,Z,2700,361),b=ridge(noise(X/730,Z/730));return 80+smooth(.04,.44,a)*(300+1700*B)*(.60+.4*b)+60*m;}\ncase 62:{let t=6.28*noise(x/41000+12,z/41000),a=(X*Math.cos(t)+Z*Math.sin(t))/260+4*noise(X/3000,Z/3000);return 25+(.5+.5*Math.sin(a))**2*(35+110*B)+15*n;}\ncase 63:return 40+190*n+75*m-55*(1-smooth(.025,.19,channel(X,Z,4100,363)));\ncase 64:return 35+95*n+35*m;\ncase 65:return 180+smooth(.02,.40,channel(X,Z,4600,412))*(700+1800*B)+90*m;\ncase 66:return 180+1900*n*n+260*m;\ncase 67:return 350+1400*n+220*m;\ncase 68:return 24+95*n+35*m;\ncase 69:return 12+32*n+13*m;\ncase 70:return 65+380*n+110*m-220*(1-smooth(.35,1.1,radial(X,Z,6200,415)[0]));\ncase 71:return 60+220*n+70*m;\ncase 72:return 85+180*n+620*(1-smooth(.15,.85,radial(X,Z,3100,417)[0]));\ncase 73:return 160+1150*n*n+150*m;\ncase 74:return 150+(Math.floor((n+.13*m)*7)+smooth(.85,1,((n+.13*m)*7)%1))*180+80*m;\ncase 75:return -16+95*n+28*m;\ncase 76:return 80+350*n+90*m;\ncase 77:return -250+2300*(1-smooth(.15,1.2,radial(X,Z,14500,419)[0]))+90*m;\ncase 78:return 50+150*n+55*ridge(noise(X/490,Z/490));\ncase 79:return 130+smooth(.02,.65,channel(X,Z,3800,421))*(500+1000*n)+100*m;\ncase 80:{let r=ridge(noise(X/6700,Z/6700)),v=channel(X,Z,13500,480);return 550+smooth(.02,.48,v)*(3100+6500*B)*(.30+.70*r**2)+m*240;}\ncase 81:{let [r,v]=radial(X,Z,3600,481);return -120+(1-smooth(.25,.63,r))*(260+1300*v)+75*n;}\ncase 82:{let v=channel(X,Z,7500,482);return 75+smooth(.04,.42,v)*(400+1700*B)+300*m;}\ncase 83:{let v=channel(X,Z,4600,483);return 45+smooth(.01,.24,v)*(550+1800*B)+80*m;}\ncase 84:{let [r,v]=radial(X,Z,12500,484);return 120+smooth(.23,.86,r)*(850+3000*v)+240*m;}\ncase 85:{let a=noise(X/4600,Z/4600)*7;return 100+(Math.floor(a)+smooth(.77,1,a%1))*(140+120*B)+m*45;}\ncase 86:{let [r,v]=radial(X,Z,15500,486);return 90+(1-smooth(.47,.61,r))*(1300+3500*v)+120*m;}\ncase 87:{return 130+520*n+220*ridge(noise(X/750,Z/750))**3+65*d;}\ncase 88:{let v=channel(X,Z,3200,488),q=channel(X,Z,900,489);return 30+smooth(.012,.13,v)*smooth(.025,.23,q)*(900+2400*B)+70*m;}\ncase 89:{let [r,v]=radial(X,Z,17500,490);return 350+Math.max(0,1-r)**1.1*(2500+5200*v)*(1-.43*(1-smooth(.11,.24,r)))+180*m;}\ncase 90:{return 220+1050*n*n+440*m+45*d;}\ncase 91:{return -19+58*smooth(.42,.67,n)+14*m-22*(1-smooth(.02,.16,channel(X,Z,2700,491)));}\ncase 92:{return 1100+2400*B+smooth(.04,.4,channel(X,Z,9000,492))*ridge(noise(X/3900,Z/3900))*(900+2100*n)+180*m;}\ncase 93:{let v=channel(X,Z,4200,493);return 70+smooth(.04,.38,v)*(450+2000*B)*(.45+.55*ridge(noise(X/1600,Z/1600)))+140*m;}\ncase 94:{return 100+smooth(.02,.37,channel(X,Z,1450,494))*(350+1250*B)+190*n+40*d;}\ncase 95:{let [r,v]=radial(X,Z,25000,495);return 12+smooth(.35,.9,r)*(220+800*v)+12*m;}\ncase 96:{let [r,v]=radial(X,Z,4500,496);return 180+500*n+Math.max(0,1-r*r)**2*(550+2200*v)+90*m;}\ncase 97:{return -8+33*n+17*m-19*(1-smooth(.015,.15,channel(X,Z,2500,497)));}\ncase 98:{let [r,v]=radial(X,Z,7600,498);return 260+smooth(.24,.65,r)*(1300+3300*v)+250*ridge(noise(X/1300,Z/1300));}\ncase 99:{return 200+smooth(.03,.32,channel(X,Z,6100,499))*(500+2000*B)+130*m;}\ncase 100:{let [r,v]=radial(X,Z,14500,500);return -55+Math.exp(-(((r-.62)/.18)**2))*(65+45*v)+9*m;}\ncase 101:{let [r,v]=radial(X,Z,6400,501);return 50+Math.max(0,1-r)**1.35*(450+2500*v)+80*n;}\ncase 102:{let v=smooth(.44,.49,noise(X/8100,Z/8100));return 100+v*(700+2900*B)+220*m;}\ncase 103:{let v=channel(X,Z,11500,502),r=ridge(noise(X/4200,Z/4200));return -190+smooth(.045,.34,v)*(1800+5000*B)*(.40+.60*r)+95*m;}\ndefault:return 0;\n}}\n// Deterministic, cached drainage graph. Each edge must descend and fit the natural landform.\nfunction baseNaturalHeight(x,z,mix=biomeMix(x,z)){let g=geo(x,z),base=0,amp=0;for(let i=0;i<mix[1].length;i++){let k=mix[1][i],w=mix[2][i];base+=land(g,k)*w;amp+=(flatBiomes.has(k)?.08:1)*w}return base+micro(x,z)*amp;}\nconst extremeCache=new Map();\nfunction extremeSite(i,j){let key=i+','+j;if(extremeCache.has(key))return extremeCache.get(key);let r=hash(i+27111,j-9287),choice=hash(i+192,j-36),f=null;if(r<=.29&&(choice>.82||choice<.12)){let x=(i+.22+.56*hash(i+1917,j+857))*24000,z=(j+.22+.56*hash(i-1239,j+738))*24000,h=baseNaturalHeight(x,z),rad=choice>.82?500+hash(i+42,j)*350:680+hash(i,j+71)*420;let rim=[];for(let q=0;q<8;q++){let a=q*Math.PI/4;rim.push(baseNaturalHeight(x+Math.cos(a)*rad,z+Math.sin(a)*rad));}if(choice>.82&&h>220&&h<6500&&Math.max(h,...rim)-Math.min(h,...rim)<180){f={x,z,rad,h,kind:'crater',depth:90+hash(i+88,j)*70};}else if(choice<.12&&h< -8&&h> -1600&&rim.every(v=>v< -4)){f={x,z,rad,h,kind:'island',peak:65+hash(i+18,j-12)*100};}}if(extremeCache.size>=512)extremeCache.delete(extremeCache.keys().next().value);extremeCache.set(key,f);return f;}\n// East-facing valley. The plateau, cirque, lake bed and spillway share this\n// elevation function in the terrain worker, scenery worker and game simulation.\nfunction lumenRange(x,z){return Math.max(Math.abs(x-8000),Math.abs(z-8000))}\nfunction lumenBed(x,z){\n const X=x-8000,Z=z-8000;\n if(X*X+Z*Z<=12544)return 202;\n const bend=Z-110*Math.sin(X*.0021);\n const ridge=noise(x/630,z/630),folds=noise(x/162,z/162);\n const shelf=1-smooth(460,1080,Math.abs(X+700));\n const arm=Math.abs(bend);\n const skirt=smooth(390,2120,arm+450*(ridge-.5));\n const crest=skirt*(540+720*ridge+185*folds+97*noise(x/64,z/64));\n const far=smooth(900,3950,X)*(155+490*ridge+230*folds);\n const peak=(a,b,w,h)=>Math.max(0,1-Math.hypot(X-a,(Z-b)*.93)/w)*h;\n const summits=peak(2090,1740,1140,1320)+peak(3100,-1590,1450,1350)+peak(980,-1390,970,680)+peak(-700,1450,1150,650);\n let bed=202+crest+summits+far+21*folds+32*ridge+5*noise(x/34,z/34);\n const waterZ=-259+92*Math.sin(X/382);\n const lake=Math.hypot((X+970)/1020,(Z+242)/308);\n const river=Math.abs(Z-waterZ)/(84+60*ridge);\n const dist=Math.min(lake,river+.0009*Math.max(0,Math.abs(X+800)-1290));\n bed=lerp(138+25*dist,bed,smooth(.79,1.43,dist));\n const lip=smooth(514,563,-Z);\n const ledge=166+lip*(355+39*folds)+Math.max(0,-Z-610)*.28;\n bed=lerp(bed,ledge,shelf*smooth(425,493,-Z)*(1-smooth(720,1130,-Z)));\n bed=lerp(bed,140,shelf*(1-smooth(440,518,-Z))*smooth(305,400,-Z));\n return lerp(202,bed,smooth(112,243,Math.hypot(X,Z)));\n}\nfunction lumenSample(x,z){\n const h=lumenBed(x,z),d=171-h;\n const detail=noise(x/220,z/220),meadow=smooth(.25,.78,detail);\n const col=[.13+.19*meadow,.30+.20*meadow,.27+.025*meadow];\n if(h<185){const t=smooth(171,185,h);for(let j=0;j<3;j++)col[j]=lerp([.62,.58,.42][j],col[j],t)}\n return {h,river:d>0?1:0,pool:0,waterDepth:d,hasWater:true,waterLevel:171,waterGrade:.015,waterKind:3,col,snow:1,dry:0,wet:.28,ice:0,salt:0,rock:.51,k:1,b:detail};\n}\nfunction extremeHeight(x,z,h){\n const reach=lumenRange(x,z);\n if(reach<5600)return lerp(lumenBed(x,z),h,smooth(4000,5600,reach));\n let i=Math.floor(x/24000),j=Math.floor(z/24000);let r=hash(i+27111,j-9287),choice=hash(i+192,j-36);if(r>.29||choice<=.82&&choice>=.12)return h;let cx=(i+.22+.56*hash(i+1917,j+857))*24000,cz=(j+.22+.56*hash(i-1239,j+738))*24000;if(Math.abs(x-cx)>1200||Math.abs(z-cz)>1200)return h;let f=extremeSite(i,j);if(!f)return h;let d=Math.hypot(x-f.x,z-f.z)/f.rad;if(d>=1)return h;let irregular=(noise(x/70,z/70)-.5)*5;if(f.kind==='crater'){let bowl=-f.depth*(1-smooth(.15,.78,d)),rim=38*Math.exp(-Math.pow((d-.78)/.10,2)),w=1-smooth(.82,1,d);return lerp(h,f.h+bowl+rim+irregular,w);}let dome=f.peak*(1-smooth(.15,.72,d))-Math.max(12,Math.min(100,-f.h*.14))*smooth(.55,.85,d);return lerp(h,dome+irregular,1-smooth(.72,1,d));}\nfunction naturalHeight(x,z,mix=biomeMix(x,z)){if(lumenRange(x,z)<4000)return lumenBed(x,z);return extremeHeight(x,z,baseNaturalHeight(x,z,mix));}\nfunction micro(x,z){return (noise(x/75,z/75)-.5)*18+(noise(x/24,z/24)-.5)*4+(noise(x/310,z/310)-.5)*42+(noise(x/3.8,z/3.8)-.5)*.48+(noise(x/1.2,z/1.2)-.5)*.13;}\nfunction riverFactor(k){return wetBiomes.has(k)||[0,1,5,8,17,24,30,33,34,42,46,48,64,65,67,70,71,79].includes(k)?1:0;}\nconst hydroGrid=480,hydroNodes=new Map(),hydroEdges=new Map(),hydroCells=new Map(),featureCache=new Map();\nfunction cachePut(m,k,v,limit){if(m.size>=limit)m.delete(m.keys().next().value);m.set(k,v);return v;}\nfunction hydroNode(i,j){let key=i+','+j,n=hydroNodes.get(key);if(n)return n;let x=(i+.27+.46*hash(i+513,j-12))*hydroGrid,z=(j+.27+.46*hash(i-71,j+923))*hydroGrid,m=biomeMix(x,z),h=naturalHeight(x,z,m);return cachePut(hydroNodes,key,{i,j,x,z,h,k:m[0]},24000);}\nfunction downstream(n){if(n.out!==undefined)return n.out;let best=null,grade=.002;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;let b=hydroNode(n.i+dx,n.j+dz),d=Math.hypot(b.x-n.x,b.z-n.z),g=(n.h-b.h)/d;if(g>grade){grade=g;best=b;}}return n.out=best?{i:best.i,j:best.j,x:best.x,z:best.z,h:best.h}:null;}\nfunction catchment(n){if(n.acc!==undefined)return n.acc;let a=1;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;let b=hydroNode(n.i+dx,n.j+dz),o=downstream(b);if(o&&o.i===n.i&&o.j===n.j){a++;for(let zz=-1;zz<=1;zz++)for(let xx=-1;xx<=1;xx++){if(!xx&&!zz)continue;let c=hydroNode(b.i+xx,b.j+zz),p=downstream(c);if(p&&p.i===b.i&&p.j===b.j)a++;}}}return n.acc=a;}\n// Both ends stay on their drainage nodes. The same lateral offset drives\n// terrain, water, the bicycle and whitewater geometry.\nfunction riverBend(e,t){\n return e.bend*Math.sin(Math.PI*t)*(.72+.48*Math.sin(2*Math.PI*t+e.phase));\n}\nfunction riverOffset(e,x,z,t){\n const d=riverBend(e,t);\n return Math.hypot(x-e.x-e.dx*t+e.dz/e.L*d,z-e.z-e.dz*t-e.dx/e.L*d);\n}\nfunction crossesOutpost(n,dx,dz,L){\n for(const {x,z,trail} of stationList){\n  const radius=trail?700:225;\n  if(Math.abs(x-n.x)>L+radius+200||Math.abs(z-n.z)>L+radius+200)continue;\n  const t=sat(((x-n.x)*dx+(z-n.z)*dz)/(L*L));\n  if(Math.hypot(x-n.x-dx*t,z-n.z-dz*t)<radius+200)return true;\n }\n return false;\n}\nfunction candidateReach(i,j){\n const key=i+','+j;\n if(hydroEdges.has(key))return hydroEdges.get(key);\n const n=hydroNode(i,j);\n let e=null;\n if(riverFactor(n.k)&&n.h>9&&n.h<3700){\n  const b=downstream(n);\n  if(b&&b.h>9&&riverFactor(hydroNode(b.i,b.j).k)){\n   const dx=b.x-n.x,dz=b.z-n.z,L=Math.hypot(dx,dz),grade=(n.h-b.h)/L;\n   if(grade<.65&&!crossesOutpost(n,dx,dz,L)){\n    const a=catchment(n);\n    const width=26+Math.min(10,Math.sqrt(a)*2.6);\n    const bend=(hash(i+149,j)<.5?-1:1)*Math.min(64,L*.105);\n    e={x:n.x,z:n.z,dx,dz,L,width,depth:1.6+Math.min(2,a*.22),\n       y:n.h-6.5,end:b.h-6.5,grade,bend,phase:hash(i,j-121)*6.283,to:b};\n    // Reject the entire course if it crosses a ridge or cuts a hanging channel.\n    for(let k=0;k<=16;k++){\n     const t=k/16,d=riverBend(e,t),x=n.x+dx*t-dz/L*d,z=n.z+dz*t+dx/L*d;\n     const level=lerp(e.y,e.end,t),h=naturalHeight(x,z);\n     if(h<level-1||h>level+28||!riverFactor(region(x,z))||lumenRange(x,z)<4100){e=null;break;}\n     if(k%4===0){\n      const nx=-dz/L*width,nz=dx/L*width;\n      if(Math.min(naturalHeight(x+nx,z+nz),naturalHeight(x-nx,z-nz))<level-4){e=null;break;}\n     }\n    }\n   }\n  }\n }\n return cachePut(hydroEdges,key,e,24000);\n}\nfunction hydroEdge(i,j){\n const e=candidateReach(i,j);\n if(!e)return null;\n if(e.source===undefined){\n  // Check raw neighbours only, so visiting tiles in another order cannot\n  // change the network or recursively chase an entire watershed.\n  e.outlet=!candidateReach(e.to.i,e.to.j);\n  e.source=true;\n  for(let z=j-1;z<=j+1&&e.source;z++)for(let x=i-1;x<=i+1;x++){\n   const b=downstream(hydroNode(x,z));\n   if(b&&b.i===i&&b.j===j&&candidateReach(x,z)){e.source=false;break;}\n  }\n }\n return e.source&&e.outlet?null:e;\n}\nfunction cellEdges(i,j){let key=i+','+j,es=hydroCells.get(key);if(es)return es;es=[];for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){let e=hydroEdge(i+dx,j+dz);if(e)es.push(e);}return cachePut(hydroCells,key,es,12000);}\nfunction streamAt(x,z,h,k){\n if(h<1||h>3800||!riverFactor(k))return null;\n const es=cellEdges(Math.floor(x/hydroGrid),Math.floor(z/hydroGrid));\n let best=null;\n for(const e of es){\n  const t=sat(((x-e.x)*e.dx+(z-e.z)*e.dz)/(e.L*e.L));\n  const dist=riverOffset(e,x,z,t);\n  if(dist>185)continue;\n  const width=e.width*(.92+.22*noise(x/95+14,z/95-22))*\n    (e.source?.53+.47*smooth(0,.35,t):1);\n  let r=dist/width,level=lerp(e.y,e.end,t),depth=e.depth;\n  // A channel that runs into a depression spreads into a sheltered pool.\n  // Limit the shoreline by local relief instead of carving a circular wall.\n  if(e.outlet){\n   const radius=74+39*noise(x/80,z/80)+16*noise(x/39,z/39);\n   const pool=Math.hypot(x-e.to.x,z-e.to.z)/radius+\n     .85*smooth(8,22,h-e.end)+smooth(0,5,e.end-h);\n   if(pool<r){\n    const blend=smooth(0,.65,r-pool);\n    r=pool;\n    level=lerp(level,e.end,blend);\n    depth+=blend*1.8;\n   }\n  }\n  if(r>2.8||best&&r>=best.r)continue;\n  if(r>1&&(h<level-5||h>level+Math.max(30,width*2.2)))continue;\n  const bed=level-depth*(1-Math.min(1,r)**2);\n  const bank=level+(r-1)*Math.min(3.8,depth*1.9);\n  const target=r<=1?bed:lerp(bank,h,smooth(1,2.8,r));\n  let H=lerp(h,Math.min(h,target),1-smooth(2.25,2.8,r));\n  if(r>1)H=Math.max(level+.015,H);\n  best={h:H,level,depth:level-H,r,grade:e.grade,bank:1-smooth(1,2.4,r),kind:0};\n }\n return best;\n}\n// Pools form only in natural low points with an enclosing rim and a low spill elevation.\nfunction localFeature(x,z,k,h){if(lumenRange(x,z)<4000)return null;let size=680,i=Math.floor(x/size),j=Math.floor(z/size),key=i+','+j+','+k,f=featureCache.get(key);if(f===undefined){let wet=wetBiomes.has(k)||[1,5,17,24,30,33,42,46,48,64,67,69,70,73].includes(k),dry=dryBiomes.has(k)||[6,25,26,35,61].includes(k),chance=hash(i+847,j-261);f=null;if((wet&&chance<.64)||(dry&&chance<.22)){let cx=(i+.32+.36*hash(i+82,j-71))*size,cz=(j+.32+.36*hash(i-21,j+93))*size,rad=50+hash(i+46,j+17)*83,kind=dry&&!wet?1:2;let best=naturalHeight(cx,cz),bx=cx,bz=cz;for(let a=0;a<8;a++){let ang=a*Math.PI/4,px=cx+Math.cos(ang)*rad*.5,pz=cz+Math.sin(ang)*rad*.5,y=naturalHeight(px,pz);if(y<best){best=y;bx=px;bz=pz;}}cx=bx;cz=bz;let rim=Infinity,hi=-Infinity,valid=true;for(let a=0;a<16;a++){let ang=a*Math.PI/8,px=cx+Math.cos(ang)*rad,pz=cz+Math.sin(ang)*rad,y=naturalHeight(px,pz);rim=Math.min(rim,y);hi=Math.max(hi,y);if(region(px,pz)!==k)valid=false;}let level=Math.min(rim-1.1,best+(kind===1?3.8:6.0));if(valid&&best>4&&best<1800&&level>best+.65&&hi-best<rad*.30&&cx-rad>i*size&&cx+rad<(i+1)*size&&cz-rad>j*size&&cz+rad<(j+1)*size)f={cx,cz,rad,kind,level};}cachePut(featureCache,key,f,9000);}if(!f)return null;let d=Math.hypot(x-f.cx,z-f.cz)/f.rad;if(d>=1)return null;if(h===undefined)h=naturalHeight(x,z);let H=h; // Preserve the actual basin bed and irregular shoreline.\n// Keep a dry outer rim even where tiny unsampled depressions could escape the basin.\nif(d>.86)H=Math.max(h,lerp(h,Math.max(h,f.level+.4),smooth(.86,1,d)));let depth=f.level-H,water=depth>0?1:0,blend=(1-smooth(.68,1,d))*(1-smooth(1,5,Math.max(0,-depth)));return {...f,d,h:H,depth,water,blend,bank:1-smooth(.2,3,Math.abs(depth)),grade:0};}\nfunction hydrology(x,z,h,k){if(lumenRange(x,z)<4000)return h<171?{h,level:171,depth:171-h,grade:.015,bank:0,kind:3}:null;let r=streamAt(x,z,h,k),f=localFeature(x,z,k,h);if(f&&(!r||f.depth>r.depth))return f;return r;}\nfunction height(x,z,mix=biomeMix(x,z)){let h=naturalHeight(x,z,mix),w=hydrology(x,z,h,mix[0]);return w&&w.depth>0?w.h:terraceHeight(x,z,w?w.h:h);}\nfunction rawHeight(x,z,mix=biomeMix(x,z)){return naturalHeight(x,z,mix);}\nfunction waterAt(x,z,k){let mix=biomeMix(x,z);if(k===undefined)k=mix[0];let h=naturalHeight(x,z,mix);if(h<=0)return 1;let w=hydrology(x,z,h,k);return w&&w.depth>.015?1:0;}\nfunction dryFootprint(x,z,r,k){if(waterAt(x,z,k)>.06)return false;for(let [dx,dz] of [[r,0],[-r,0],[0,r],[0,-r],[r*.707,r*.707],[-r*.707,r*.707],[r*.707,-r*.707],[-r*.707,-r*.707]])if(waterAt(x+dx,z+dz)>.06)return false;return true;}\n\nconst TOWN_CELL=16000,TOWN_RADIUS=90,TOWN_CACHE=new Map();\n// World-fixed work sites shared by both mesh workers and the simulator.\n// Local coordinates are east, elevation and north in metres.\nconst stations = {\n  mesa:{name:'Sandstone Field',x:-38921,y:1127,z:21434,strip:true},\n  marsh:{name:'Floodplain Ridge',x:-55660,y:773,z:-17726,rescue:true},\n  aspen:{name:'Aspen Exchange',x:-180926,y:1918,z:-124604},\n  delta:{name:'Cypress Airfield',x:-122060,y:9,z:-265092,strip:true},\n  braid:{name:'River Post',x:28781,y:61,z:-299424}\n};\nObject.assign(stations,{\n pine:{name:'Juniper Station',x:110000,y:1010,z:-256000,trail:[[0,0,55],[36,2,72],[62,5,111],[99,9,136],[142,13,128],[175,16,92],[209,18,77],[252,20,95],[278,24,138]]},\n storm:{name:'Thunderhead',x:190000,y:2197,z:-234000,weather:'Thunderstorm',species:'eagle'},\n ice:{name:'Whitecap Refuge',x:170000,y:3048,z:-153000,rescue:true,weather:'Snow'},\n bluff:{name:'Red Bluff',x:150000,y:1175,z:-215000},\n meadow:{name:'Elk Meadow',x:130000,y:2517,z:-148000,species:'elk'},\n peak:{name:'High Ridge Observatory',x:90000,y:2469,z:-114000,lens:true},\n bay:{name:'Lantern Bay',x:60000,y:14,z:-276100,sea:true},\n reef:{name:'Salt House',x:60000,y:18,z:-268700,ruins:true},\n wreck:{name:'Keel Sound',x:60000,y:11,z:-254895,sea:true},\n archive:{name:'Stone Archive',x:210000,y:1102,z:-296000,ruins:true},\n pass:{name:'Survey Pass',x:180000,y:946,z:-290000,trail:[[0,0,55],[-42,-1,66],[-78,-4,88],[-98,-6,130],[-142,-9,151],[-182,-11,123],[-216,-13,90],[-261,-14,88],[-300,-16,121]]},\n cape:{name:'Starwatch Point',x:60000,y:15,z:-250705,lens:true,sea:true},\n saddle:{name:'Windgap Saddle',x:140000,y:1962,z:-279000,trail:[\n  [0,0,55],[38,-4,78],[67,-10,121],[112,-15,147],[158,-15,122],[191,-11,79],\n  [239,-6,69],[281,-1,99],[309,4,149],[358,10,159],[401,16,122],[451,21,105]]},\n summit:{name:'Sunrise Observatory',x:100000,y:3403,z:-135000,lens:true},\n vault:{name:'Vault of Tides',x:120000,y:864,z:-260000,ruins:true}\n});\nconst stationList=Object.values(stations);\nconst runways=stationList.filter(s=>s.strip);\n// Keep a full terrain cell of flat shoulder beyond the pavement. Otherwise\n// a triangle interpolating from outside the grade can bury the threshold.\nconst runwayHalfLength=152,runwayCell=20,runwayGrade=runwayHalfLength+runwayCell;\nfunction runwayTile(cx,cz,size){\n for(const s of runways){\n  if(Math.abs(cx-s.x)<=size/2+runwayHalfLength&&Math.abs(cz-s.z)<=size/2+20)return true;\n }\n return false;\n}\nstations.aspen.trail=[[0,0,55],[-28,-3,92],[-67,-5,132],[-110,-6,138],[-147,-6,108],\n [-182,-6,73],[-222,-6,68],[-264,-4,97],[-294,-3,129],[-329,-5,130],[-362,-8,121]];\nstations.braid.trail=[[0,0,55],[43,0,83],[88,0,120],[140,0,116],[191,0,75],\n [240,0,74],[291,0,109],[340,0,130],[395,0,106],[452,0,62],[498,0,68],[541,0,112],[600,0,116]];\n// Terrain samples far outnumber stations. Bucket by east coordinate and\n// include the entire blending margin on either side of each cell boundary.\nconst stationColumns=new Map();\nfor(const s of stationList){\n const reach=s.trail?690:280;\n for(let col=Math.floor((s.x-reach)/2048);col<=Math.floor((s.x+reach)/2048);col++){\n  if(!stationColumns.has(col))stationColumns.set(col,[]);\n  stationColumns.get(col).push(s);\n }\n}\nfunction outpostAt(x,z){\n const sites=stationColumns.get(Math.floor(x/2048));\n if(sites)for(const s of sites){\n  if(Math.abs(s.x-x)<=(s.trail?690:280)&&Math.abs(s.z-z)<=235)return s;\n }\n return null;\n}\nfunction trailProfile(s,x,z){\n let near=1e9,y=0,leg=0;\n for(let i=1;i<s.trail.length;i++){\n  const [ax,ay,az]=s.trail[i-1],[bx,by,bz]=s.trail[i];\n  const u=bx-ax,v=bz-az,t=sat(((x-ax)*u+(z-az)*v)/(u*u+v*v));\n  const d=(x-ax-u*t)**2+(z-az-v*t)**2;\n  if(d<near){near=d;y=lerp(ay,by,t);leg=i}\n }\n return {distance:Math.sqrt(near),y:s.y+y,leg};\n}\nfunction stationGrade(s,wx,wz,h,paint){\n const x=wx-s.x,z=wz-s.z;\n const east=Math.abs(x)-(s.strip?runwayGrade:54),north=Math.abs(z)-58;\n const yard=Math.max(east,s.sea&&north>0&&z>0?north*65/40:north);\n let value=lerp(s.y,h,smooth(0,65,yard));\n if(s.trail&&z>20){\n  const line=trailProfile(s,x,z),end=s.trail.at(-1);\n  const d=Math.hypot(x-end[0],z-end[2]);\n  value=lerp(line.y,value,smooth(6,28,line.distance));\n  value=lerp(s.y+end[1],value,smooth(13,31,d));\n  if(paint){\n   const cover=1-smooth(2.5,4.6,line.distance);\n   for(let i=0;i<3;i++)paint[i]=lerp(paint[i],[.47,.36,.23][i],cover);\n  }\n }\n return value;\n}\n// Use the exact graded surface under structures and in the riding lane.\n// Coarse terrain tiles during resume can be tens of metres off the pad.\nfunction fieldSurface(s,x,z){\n const a=x-s.x,b=z-s.z;\n if(Math.abs(a)<=(s.strip?runwayGrade:54)&&Math.abs(b)<=58)return stationGrade(s,x,z,s.y);\n if(s.trail&&b>20){\n  const end=s.trail.at(-1);\n  if(Math.hypot(a-end[0],b-end[2])<=13)return s.y+end[1];\n  const line=trailProfile(s,a,b);\n  if(line.distance<=6)return line.y;\n }\n return null;\n}\nfunction stationClearing(x,z,pad=0){\n const s=outpostAt(x,z);\n if(!s)return false;\n const a=x-s.x,b=z-s.z;\n if(Math.abs(a)<(s.strip?172:63)+pad&&Math.abs(b)<65+pad)return true;\n if(s.sea&&Math.abs(a)<24+pad&&b>50&&b<105)return true;\n if(!s.trail||b<20)return false;\n const end=s.trail.at(-1);\n return Math.hypot(a-end[0],b-end[2])<20+pad||trailProfile(s,a,b).distance<10+pad;\n}\n// Put signposts outside the turn. Cutting a corner should not hit the marker.\nfunction trailSign(trail,i){\n const [x,h,z]=trail[i],a=trail[Math.max(0,i-1)],b=trail[Math.min(trail.length-1,i+1)];\n const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);\n const side=(x-a[0])*dz-(z-a[2])*dx>=0?1:-1;\n return [x+side*6*dz/length,h,z-side*6*dx/length];\n}\nfor(const s of stationList)if(s.trail)s.signs=s.trail.map((_,i)=>trailSign(s.trail,i));\nfunction townCandidate(i,j){if(i===0&&j===0)return {id:'lumen',i,j,x:8000,z:8000,rare:false,kind:'engine'};if(hash(i+7139,j-2901)>.30)return null;let x=(i+.20+.60*hash(i+3347,j+8132))*TOWN_CELL,z=(j+.20+.60*hash(i-8123,j+3211))*TOWN_CELL,r=hash(i+6531,j-5483);return {id:i+','+j,i,j,x,z,rare:r<.025,kind:hash(i+1941,j-7251)<.5?'engine':'steer'};}\n// All three terrain samplers use the same seed and footprints.\nfunction townLayout(t){\n const rnd=n=>hash(t.i*151+53*n+83,t.j*113-29*n-301);\n const pattern=t.id==='lumen'?0:Math.floor(rnd(1)*5);\n const district=t.id==='lumen'?0:Math.floor(rnd(2)*5);\n const slots=[];\n if(t.id==='lumen'){\n  for(const [x,z] of [[-49,-33],[-16,-39],[18,-31],[49,-39],[-52,34],[-19,36],[15,32],[46,37]])slots.push([x,z]);\n }else if(pattern===0){\n  for(const d of [-1,1])for(let j=-2;j<=2;j++)slots.push([j*26,31*d]);\n }else if(pattern===1){\n  const flip=rnd(3)<.5?-1:1;\n  for(const [x,z] of [[-46,-31],[-15,-26],[15,-27],[46,-32],[-30,30],[3,35],[36,41]])slots.push([x*flip,z]);\n }else if(pattern===2){\n  for(const d of [-1,1])for(const x of [-45,-15,15,45])slots.push([x,d*49]);\n  for(const d of [-1,1])for(const z of [-20,20])slots.push([d*51,z]);\n }else if(pattern===3){\n  for(const [x,z] of [[-33,-26],[0,-36],[36,26],[-23,30],[31,-34]])slots.push([x,z]);\n }else{\n  for(let j=0;j<8;j++){\n   let a=(j+.5)*Math.PI/4;slots.push([Math.round(Math.sin(a)*54),Math.round(Math.cos(a)*53)]);\n  }\n }\n const count=t.id==='lumen'?8:slots.length-Math.floor(rnd(4)*3);\n // Remove lots in a seeded order while keeping at least one two-storey house.\n if(t.id!=='lumen')for(let i=slots.length-1;i>0;i--){const j=Math.floor(rnd(30+i)*(i+1));[slots[i],slots[j]]=[slots[j],slots[i]]}\n return slots.slice(0,count).map(([x,z],index)=>{\n  const n=80+index*12,storeys=index===0||rnd(n)<.62?2:1,roofKind=rnd(n+1)<.67?district%3:Math.floor(rnd(n+2)*3);\n  const jitter=t.id==='lumen'?0:1.6;\n  return {x:x+(rnd(n+3)-.5)*2*jitter,z:z+(rnd(n+4)-.5)*2*jitter,sx:8.35+rnd(n+5)*1.65,sz:6.65+rnd(n+6)*1.45,\n   side:Math.sign(z),index,h:(storeys===2?9.65:5.35)+1.3*rnd(n+7),district,pattern,storeys,roofKind,trimType:Math.floor(rnd(n+8)*3)};\n });\n}\nfunction townSite(t){if(!t)return null;if(TOWN_CACHE.has(t.id))return TOWN_CACHE.get(t.id);let result=null;const center=rawHeight(t.x,t.z);if(center>8&&center<12000){let lo=center,hi=center,valid=true;for(let dx of [-64,-32,0,32,64])for(let dz of [-48,0,48]){let h=rawHeight(t.x+dx,t.z+dz);lo=Math.min(lo,h);hi=Math.max(hi,h);}if(hi-lo>52)valid=false;let buildings=townLayout(t);if(valid){for(let p of [{x:0,z:0,sx:12,sz:12},...buildings]){let x=t.x+p.x,z=t.z+p.z,h=rawHeight(x,z);if(h<5||!dryFootprint(x,z,Math.max(p.sx,p.sz)+3)){valid=false;break;}for(let dx of [-p.sx,p.sx])for(let dz of [-p.sz,p.sz])if(Math.abs(rawHeight(x+dx,z+dz)-h)>11)valid=false;if(!valid)break;}}if(valid){for(let p of buildings){let x=t.x+p.x,z=t.z+p.z,hs=[];for(let dx of [-p.sx,0,p.sx])for(let dz of [-p.sz,0,p.sz])hs.push(rawHeight(x+dx,z+dz));hs.sort((a,b)=>a-b);p.floor=Math.max(5,hs[2]);}result={...t,buildings,y:center};}}TOWN_CACHE.set(t.id,result);if(TOWN_CACHE.size>768)TOWN_CACHE.delete(TOWN_CACHE.keys().next().value);return result;}\nlet townI=NaN,townJ=NaN,townLast=null;function townAt(x,z,pad=0){const i=Math.floor(x/TOWN_CELL),j=Math.floor(z/TOWN_CELL);if(i!==townI||j!==townJ){townI=i;townJ=j;townLast=townCandidate(i,j);}const t=townLast;if(!t||Math.abs(x-t.x)>TOWN_RADIUS+pad||Math.abs(z-t.z)>TOWN_RADIUS+pad)return null;return townSite(t);}\nfunction townClearing(x,z,pad=0){return !!townAt(x,z,pad)||stationClearing(x,z,pad);}\n// A neighbouring terrace can overlap a lot. Bound every supporting\n// vertex, including those just outside the walls, by the lowest floor.\nfunction foundationHeight(t,x,z,h,step){\n for(const p of t.buildings){\n  if(Math.abs(x-t.x-p.x)<=p.sx+step&&Math.abs(z-t.z-p.z)<=p.sz+step)\n   h=Math.min(h,p.floor);\n }\n return h;\n}\nfunction terraceHeight(x,z,h,paint){const site=outpostAt(x,z);if(site)return stationGrade(site,x,z,h,paint);let t=townAt(x,z);if(!t)return h;let X=x-t.x,Z=z-t.z,best=0,out=h;{let w=1-smooth(6,14,Math.hypot(X,Z));out=lerp(h,t.y,w);}for(let p of t.buildings){let dx=Math.max(0,Math.abs(X-p.x)-p.sx-3),dz=Math.max(0,Math.abs(Z-p.z)-p.sz-3),d=Math.hypot(dx,dz),w=1-smooth(0,10,d);if(w>best){best=w;out=lerp(h,p.floor,w);}}if(paint){\n // Worn earth at foundations and along the approaches to the square.\n const path=(1-smooth(1.6,4.4,Math.abs(Z)))*(1-smooth(55,76,Math.abs(X)));\n const dirt=Math.max(best*.48,path*.72);\n for(let i=0;i<3;i++)paint[i]=lerp(paint[i],[.47,.38,.27][i],dirt);\n }\n return out;}\n\nfunction sample(x,z,mix=biomeMix(x,z),waterDetail=true,streams=true){if(lumenRange(x,z)<4000){\n const p=lumenSample(x,z);\n if(!p.river)p.h=terraceHeight(x,z,p.h,p.col);\n return p;\n}let g=geo(x,z),base=0,amp=0,snow=0,dry=0,wet=0,ice=0,salt=0,rock=0,col=[0,0,0];for(let i=0;i<mix[1].length;i++){let k=mix[1][i],w=mix[2][i];base+=land(g,k)*w;amp+=(flatBiomes.has(k)?.08:1)*w;snow+=(snowBiomes.has(k)?1:0)*w;dry+=(dryBiomes.has(k)?1:0)*w;wet+=(wetBiomes.has(k)?1:0)*w;ice+=([16,52].includes(k)?1:0)*w;salt+=([12,62].includes(k)?1:0)*w;rock+=([2,3,8,10,14,15,19,20,27,28,29,31,36,37,38,39,40,41,42,43,44,45,49,50,53,54,55,56,58,61].includes(k)?1:0)*w;for(let c=0;c<3;c++)col[c]+=palettes[k][c]*w}let h=extremeHeight(x,z,base+amp*micro(x,z)),w=waterDetail?(streams?hydrology(x,z,h,mix[0]):localFeature(x,z,mix[0],h)):null;if(base<0&&h>0){col=[.26,.36,.22];wet=.3;rock=.55;}if(w){h=w.h;let bank=w.bank||0,sed=w.kind===1?[.58,.48,.30]:w.kind===2?[.28,.26,.18]:[.39,.35,.27];for(let c=0;c<3;c++)col[c]=lerp(col[c],sed[c],bank*.82);}if(!w||w.depth<=0)h=terraceHeight(x,z,h,col);return {h,river:w&&w.depth>0?1:0,pool:w&&w.kind?1:0,waterDepth:w?w.depth:-1,hasWater:!!w,waterLevel:w?w.level:h-1,waterGrade:w?w.grade:0,waterKind:w?w.kind:0,col,snow,dry,wet,ice,salt,rock,k:mix[0],b:g.broad};}\n\n// Indexed terrain, local coordinates, smooth per-vertex material and slope shading.\nfunction buildTerrain(ix,iz,segments,tile){let S=segments,N=S+1,step=tile/S,x0=ix*tile,z0=iz*tile,samples=new Array(N*N),ys=new Float32Array(N*N),minY=1e9,maxY=-1e9;\n const village=step<=10&&townAt(x0+tile/2,z0+tile/2,tile/2);\n for(let j=0;j<N;j++)for(let i=0;i<N;i++){let q=j*N+i,p=sample(x0+i*step,z0+j*step,undefined,step<=100,step<=48);\n // Only subdivide coarse nearby tiles where the grid can miss a stream.\n // Farther away, omit streams instead of displaying scattered blue specks.\n if(step>20&&step<=48&&p.hasWater&&p.waterKind===0)\n  return buildTerrain(ix,iz,Math.ceil(tile/16),tile);\n if(village&&!p.river)p.h=foundationHeight(village,x0+i*step,z0+j*step,p.h,step);\n samples[q]=p;ys[q]=Math.max(0,p.h);minY=Math.min(minY,ys[q]);maxY=Math.max(maxY,ys[q])}\nlet vertices=new Float32Array((N*N+4*N)*6),indices=new Uint16Array((S*S*2+S*8)*3),vcount=0,icount=0;function put(x,y,z,c){let a=vcount++*6;vertices[a]=x;vertices[a+1]=y;vertices[a+2]=z;vertices[a+3]=c[0];vertices[a+4]=c[1];vertices[a+5]=c[2];}function face(a,b,c){indices[icount++]=a;indices[icount++]=b;indices[icount++]=c;}\nfor(let j=0;j<N;j++)for(let i=0;i<N;i++){let q=j*N+i,p=samples[q],h=ys[q],x=x0+i*step,z=z0+j*step,gx=(i===0||i===S)?(Math.max(0,step<=100?height(x+step,z):terraceHeight(x+step,z,naturalHeight(x+step,z)))-Math.max(0,step<=100?height(x-step,z):terraceHeight(x-step,z,naturalHeight(x-step,z))))/(2*step):(ys[q+1]-ys[q-1])/(2*step),gz=(j===0||j===S)?(Math.max(0,step<=100?height(x,z+step):terraceHeight(x,z+step,naturalHeight(x,z+step)))-Math.max(0,step<=100?height(x,z-step):terraceHeight(x,z-step,naturalHeight(x,z-step))))/(2*step):(ys[q+N]-ys[q-N])/(2*step),slope=Math.hypot(gx,gz),light=.54+.46*sat((-.61*gx+.78-.23*gz)/Math.hypot(1,gx,gz)),patch=noise(x/1100+3,z/1100-7),fine=noise(x/110,z/110),c=p.col.slice();\nif(p.h<=0){let shall=smooth(-180,0,p.h),deep=[.055,.20,.29],shoal=[.19,.49,.46];c=deep.map((v,k)=>lerp(v,shoal[k],shall));light=1;}else{let cliff=smooth(.32,1.35,slope)*(.75+.25*p.rock)*(1-.7*p.salt),snowline=lerp(4350,1420,p.snow)+650*(patch-.5)+550*p.dry,snow=smooth(snowline-250,snowline+500,h)*(1-.72*smooth(.60,1.9,slope));snow=Math.max(snow,p.ice*.88);let shore=(1-smooth(0,32,h))*(.35+.65*p.wet)*(1-.7*p.salt),band=.94+.11*(patch-.5)+.07*(fine-.5)+p.rock*.065*Math.sin(h*.037+patch*2);let stone=[lerp(.416,.63,p.dry),lerp(.443,.386,p.dry),lerp(.49,.26,p.dry)];for(let k=0;k<3;k++){c[k]=lerp(c[k],stone[k],cliff);c[k]=lerp(c[k],[.71,.63,.46][k],shore);c[k]=lerp(c[k],[.85,.89,.92][k],snow);c[k]*=band*light*(1+cliff*.062*Math.sin(h*.21+noise(x/60,z/60)*2.5));}}if(p.h>0&&p.waterDepth>0){let muddy=[.23,.22,.16];for(let k=0;k<3;k++)c[k]=lerp(c[k],muddy[k],smooth(0,.7,p.waterDepth)*.82);}if(p.h>0&&light<.87){\n const shade=(.87-light)*.27;c[2]+=shade;c[1]+=shade*.39;\n }if(p.h<=0)c[0]=-Math.max(.001,c[0]);put(i*step,h,j*step,c);}\nfor(let j=0;j<S;j++)for(let i=0;i<S;i++){let a=j*N+i,b=a+1,c=a+N,d=c+1;face(a,b,c);face(b,d,c)}\n// Downward skirts hide LOD cracks, and share the surface's original vertices.\nfor(let e=0;e<4;e++){let base=vcount,edge=[];for(let i=0;i<N;i++){let q=e===0?i:e===1?S*N+i:e===2?i*N:i*N+S,a=q*6;edge.push(q);put(vertices[a],vertices[a+1]-Math.max(tile>=960?120:2.5,step*2.5),vertices[a+2],[vertices[a+3]*.8,vertices[a+4]*.8,vertices[a+5]*.8]);}for(let i=0;i<S;i++){face(edge[i],edge[i+1],base+i);face(edge[i+1],base+i+1,base+i)}}// Water is a second mesh over the recessed bed, clipped at the interpolated shoreline.\nlet water=[];function wp(q){let p=samples[q],x=(q%N)*step,z=Math.floor(q/N)*step;return {x,z,h:ys[q],d:p.h>0&&p.hasWater?p.waterDepth:-Math.max(1,step*.35),grade:p.waterGrade,kind:p.waterKind};}function cutWater(A,B){let t=A.d/(A.d-B.d);return {x:lerp(A.x,B.x,t),z:lerp(A.z,B.z,t),h:lerp(A.h,B.h,t),d:0,grade:lerp(A.grade,B.grade,t),kind:A.d>0?A.kind:B.kind};}function emitWater(p){let deep=smooth(0,2.2,p.d),foam=smooth(.10,.5,p.grade)*smooth(.05,.6,p.d),shallow=p.kind===3?[.37,.74,.69]:p.kind===1?[.25,.43,.33]:p.kind===2?[.25,.32,.21]:[.25,.40,.36],dark=p.kind===3?[.045,.40,.48]:p.kind===2?[.09,.17,.12]:[.055,.21,.24];let c=shallow.map((v,k)=>lerp(lerp(v,dark[k],deep),[.66,.79,.81][k],foam*.85));water.push(p.x,p.h+Math.max(0,p.d)+.025,p.z,-Math.max(.001,c[0]),c[1],c[2]);}function wetTri(a,b,c){let A=wp(a),B=wp(b),C=wp(c);if(Math.max(A.d,B.d,C.d)<=.015)return;let poly=[],src=[A,B,C];for(let j=0;j<3;j++){let p=src[j],q=src[(j+1)%3];if(p.d>0)poly.push(p);if((p.d>0)!==(q.d>0))poly.push(cutWater(p,q));}for(let j=1;j+1<poly.length;j++){emitWater(poly[0]);emitWater(poly[j]);emitWater(poly[j+1]);}}for(let j=0;j<S;j++)for(let i=0;i<S;i++){let a=j*N+i,b=a+1,c=a+N,d=c+1;if(samples[a].river||samples[b].river||samples[c].river||samples[d].river){wetTri(a,b,c);wetTri(b,d,c);}}return {vertices,indices,water:new Float32Array(water),x0,z0,minY,maxY};}\n\nconst SIZE=960,DETAIL=480;let cfg={},landing=null;function clamp(x,a,b){return Math.max(a,Math.min(b,x))}function tri(arr,a,b,d,col){for(let p of [a,b,d])arr.push(...p,...col)}\nfunction meshHeight(m,x,z){let n=m.segments+1,step=m.size/m.segments,fx=clamp((x-m.x0)/step,0,m.segments),fz=clamp((z-m.z0)/step,0,m.segments),i=Math.min(m.segments-1,Math.floor(fx)),j=Math.min(m.segments-1,Math.floor(fz));fx-=i;fz-=j;let a=m.heights[j*n+i],b=m.heights[j*n+i+1],c=m.heights[(j+1)*n+i],d=m.heights[(j+1)*n+i+1];return fx+fz<=1?a+(b-a)*fx+(c-a)*fz:d+(c-d)*(1-fx)+(b-d)*(1-fz)}const evergreen=new Set([1,11,30,48,66,71,82,84,86,98,102]),broadleaf=new Set([1,4,8,13,17,25,32,33,42,43,48,50,51,60,64,66,67,68,69,72,73,79,82,86,87,90,91,93,97,99,102]),lush=new Set([1,4,5,8,11,13,17,18,21,22,24,25,26,30,32,33,34,42,43,46,47,48,50,51,59,60,63,64,66,67,68,69,70,71,72,73,77,78,79,82,84,86,87,90,91,93,97,99,102]),sand=new Set([6,12,23,35,53,57,61,62,83,95,100,101]),arid=new Set([2,3,6,10,12,14,15,20,22,23,26,28,31,35,38,39,41,45,49,53,54,55,58,61,62,74,78,83,85,88,92,94,95,96,101]);\nfunction groundTile(t,m){let arr=[],colliders=[],x0=m.x0,z0=m.z0,S=t.size;const rnd=(a,b,c)=>hash(a+Math.imul(c,137),b-Math.imul(c,193)),shade=(c,f)=>c.map(v=>clamp(v*f,0,1));function localBiome(x,z){return region(x,z)}\nfunction emit(a,b,c,col){tri(arr,a,b,c,col)}\nfunction ring(x,y,z,r,h,r2,col,n=7,lean=0){for(let i=0;i<n;i++){let a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n,A=[x+Math.cos(a)*r,y,z+Math.sin(a)*r],B=[x+Math.cos(b)*r,y,z+Math.sin(b)*r],C=[x+lean+Math.cos(b)*r2,y+h,z+Math.sin(b)*r2],D=[x+lean+Math.cos(a)*r2,y+h,z+Math.sin(a)*r2],c=shade(col,.76+.24*(.5+.5*Math.cos(a+.7)));emit(A,B,C,c);emit(A,C,D,c)}}\nfunction lump(x,y,z,rx,ry,rz,col,seed,n=8){let top=[x+rx*.14,y+ry,z-rz*.12],bottom=[x,y-ry*.33,z],mid=[],upper=[];for(let i=0;i<n;i++){let a=i*2*Math.PI/n,r=.82+.32*hash(seed+i,531);mid.push([x+Math.cos(a)*rx*r,y+ry*.06*hash(seed+i,22),z+Math.sin(a)*rz*r]);upper.push([x+Math.cos(a+.19)*rx*.72*r,y+ry*.64,z+Math.sin(a+.19)*rz*.72*r]);}for(let i=0;i<n;i++){let j=(i+1)%n,c=shade(col,.73+.27*(.5+.5*Math.cos(i*2*Math.PI/n+.8)));emit(mid[i],mid[j],upper[i],c);emit(mid[j],upper[j],upper[i],c);emit(upper[i],upper[j],top,shade(c,1.12));emit(mid[j],mid[i],bottom,shade(c,.82));}}\nfunction grass(x,y,z,h,col,seed,reed=false,flower=false){for(let i=0;i<(cfg.groundDetail===2?(reed?3:3):1);i++){let a=hash(seed+i,32)*6.283,r=.04+hash(seed+i,45)*.14,dx=Math.cos(a),dz=Math.sin(a),w=(reed?.025:.045)*(.5+hash(seed+i,89)),H=h*(.55+.65*hash(seed+i,201));let X=x+dx*r,Z=z+dz*r,Y=meshHeight(m,X,Z),base=[X,Y-.09,Z],mid=[X+dx*H*.22,Y+H*.58,Z+dz*H*.22],tip=[X+dx*H*.62,Y+H,Z+dz*H*.62];let L=[base[0]-dz*w,base[1],base[2]+dx*w],R=[base[0]+dz*w,base[1],base[2]-dx*w],M=[mid[0]-dz*w*.55,mid[1],mid[2]+dx*w*.55],N=[mid[0]+dz*w*.55,mid[1],mid[2]-dx*w*.55];emit(L,R,M,shade(col,.78));emit(R,N,M,col);emit(M,N,tip,shade(col,1.12));if(flower&&i===0){let fc=[.83,.68,.30];if(hash(seed,45)>.5)fc=[.63,.40,.72];for(let j=0;j<5;j++){let a=j*1.257;emit(tip,[tip[0]+Math.cos(a)*.095,tip[1]+.025,tip[2]+Math.sin(a)*.095],[tip[0]+Math.cos(a+1.1)*.095,tip[1]+.025,tip[2]+Math.sin(a+1.1)*.095],fc)}}}}\nfunction tree(x,y,z,h,k,seed){\n const tier=!cfg.groundDetail||S>=480?0:S>=240?1:S===60&&cfg.groundTextures===3&&cfg.groundDetail===2?3:2;\n woodlandTree(arr,x,y,z,h,k,seed,tier);\n const trunk=h*([4,25,51,57].includes(k)?.023:[67,90,99].includes(k)?.027:k===82?.046:.035);\n colliders.push({x,z,r:Math.max(.18,trunk*1.29),trunk,treeHeight:h});\n}\n// Large plants and boulders use stable world-space positions. Coarse tiles retain only larger objects.\nlet stride=Math.max(cfg.groundPlants===1?2:1,S<=120?1:S<=240?2:S<=480?4:8),nx=S/6;if(cfg.groundPlants)for(let j=0;j<nx;j+=stride)for(let i=0;i<nx;i+=stride){let gx=x0/6+i,gz=z0/6+j,x=(gx+.14+.72*rnd(gx,gz,1))*6,z=(gz+.14+.72*rnd(gx,gz,2))*6;let y=meshHeight(m,x,z),k=localBiome(x,z),r=rnd(gx,gz,3),seed=Math.floor(rnd(gx,gz,7)*1000000);if(y<2||townClearing(x,z)||waterAt(x,z,k)>.10||landing&&Math.hypot(x-landing.x,z-landing.z)<22)continue;let f=localFeature(x,z,k);let slope=Math.max(Math.abs(meshHeight(m,x+1,z)-y),Math.abs(meshHeight(m,x,z+1)-y)),patch=noise(x/45,z/45),forest=smooth(.32,.68,noise(x/310+71,z/310-19)*.72+noise(x/85,z/85)*.28),dense=evergreen.has(k)||[1,33,48,66,67,69,73,82,86,90,93,97,99,102].includes(k);let canTree=(evergreen.has(k)||broadleaf.has(k)||f&&f.kind===1)&&y<2600&&slope<.9;\nif(canTree&&dryFootprint(x,z,2.5,k)&&r<(f&&f.kind===1?.60:dense?(.12+.70*forest):(.035+.25*forest))*(.70+.40*patch)*[0,.55,.8,1][cfg.groundPlants]){tree(x,y,z,5+(dense?22:15)*rnd(gx,gz,8),f&&f.kind===1?25:k,seed)}else if(slope<1.7&&r<.11+(arid.has(k)||snowBiomes.has(k)?.14:0)){let R=.35+Math.pow(rnd(gx,gz,9),2)*2.5;let c=k===19?[.43,.72,.76]:shade(palettes[k],.65+.45*rnd(gx,gz,10));lump(x,y-R*.08,z,R,R*(.55+rnd(gx,gz,11)*.7),R*.83,c,seed);colliders.push({x,z,r:R*1.05,rock:R,rz:R*.83,rise:R*(.47+rnd(gx,gz,11)*.7),bikeOnly:R<=.45})}else if(slope<.8&&arid.has(k)&&![12,23,35,62].includes(k)&&r<.24){let H=.5+rnd(gx,gz,11)*2.8;ring(x,y-.1,z,H*.09,H,H*.06,[.25,.40,.21],7);for(let a of [-1,1])ring(x+a*H*.20,y+H*.40,z,H*.065,H*.35,H*.035,[.30,.43,.22],6,a*H*.08);colliders.push({x,z,r:H*.29,trunk:H*.105,rise:H-.1})}else if(lush.has(k)&&slope<1&&r<.36){let R=.3+rnd(gx,gz,10)*.9;for(let q=0;q<3;q++)lump(x+Math.cos(q*2.1)*R*.36,y-.08,z+Math.sin(q*2.1)*R*.36,R*.68,R*.65,R*.68,[.22,.35+.12*rnd(gx,gz,12),.16],seed+q,6)}}\n// Close carpet: hundreds to thousands of separate three-dimensional blades, flowers, and stones per tile.\nif(cfg.groundPlants>=2&&S<=120){let spacing=[5,3.4,2.0][cfg.groundDetail]*(cfg.groundPlants===3?1:1.35),stride=S===60?1:3,N=Math.round(S/spacing);for(let j=0;j<N;j+=stride)for(let i=0;i<N;i+=stride){let gx=Math.round(x0/spacing)+i,gz=Math.round(z0/spacing)+j,x=x0+(i+.05+.9*rnd(gx,gz,21))*spacing,z=z0+(j+.05+.9*rnd(gx,gz,22))*spacing,y=meshHeight(m,x,z),k=localBiome(x,z),r=rnd(gx,gz,23),seed=Math.floor(rnd(gx,gz,24)*1e6);if(y<2||townClearing(x,z)||waterAt(x,z,k)>.10||landing&&Math.hypot(x-landing.x,z-landing.z)<10)continue;let f=localFeature(x,z,k);let slope=Math.max(Math.abs(meshHeight(m,x+.6,z)-y),Math.abs(meshHeight(m,x,z+.6)-y))/.6,patch=noise(x/12,z/12),snow=[16,52].includes(k)||snowBiomes.has(k)&&y>1200||y>3800;\nif((lush.has(k)||f)&&!snow&&slope<1.2&&r<.55+patch*.40){let reed=!!f||[13,32,43,46,51,60,63,69].includes(k),dry=[17,22,34,47].includes(k),col=dry?[.50,.49,.23]:k===59?[.34,.32,.22]:[.24,.42,.16];grass(x,y,z,(reed?.48:.18)+rnd(gx,gz,25)*(reed?.65:.42),shade(col,.74+.43*rnd(gx,gz,26)),seed,reed,r<.09&&S===60)}else if(r<(snow||sand.has(k)?.10:.22)){let R=.07+rnd(gx,gz,25)*.22;lump(x,y-.02,z,R,R*.6,R*.8,shade(palettes[k],.7+.5*rnd(gx,gz,26)),seed,5)}else if(arid.has(k)&&!snow&&r<.18&&slope<.7){grass(x,y,z,.15+rnd(gx,gz,25)*.3,[.43,.40,.22],seed)}}}\n// Ground-only small features, separate from the ordinary plant density setting.\nif(S<=240){let step=S<=120?12:24;for(let zz=step*.5;zz<S;zz+=step)for(let xx=step*.5;xx<S;xx+=step){let x=x0+xx,z=z0+zz,y=meshHeight(m,x,z),k=localBiome(x,z),f=localFeature(x,z,k),r=hash(Math.floor(x/step)+397,Math.floor(z/step)-133);if(y<3||townClearing(x,z))continue;\nif(f&&f.water<.30&&f.d<.96&&r<.7&&dryFootprint(x,z,2,k)){if(f.kind===2){if(r<.24){ring(x,y-.12,z,.25,1.1,.08,[.27,.21,.13],5);ring(x+.6,y-.1,z,.17,.6,.03,[.30,.24,.15],4);colliders.push({x,z,r:.30,rise:.98},{x:x+.6,z,r:.20,rise:.5});}grass(x,y,z,1.1,[.29,.40,.19],Math.floor(r*1e6),true);}else if(r<.15&&cfg.groundPlants<2&&dryFootprint(x,z,3,k))tree(x,y,z,7+r*35,25,Math.floor(r*1e6));}\nlet a=meshHeight(m,x+2,z)-meshHeight(m,x-2,z),b=meshHeight(m,x,z+2)-meshHeight(m,x,z-2),slope=Math.hypot(a,b)/4;\nif(slope>.65&&slope<2.0&&r<.13&&cfg.groundPlants&&waterAt(x,z,k)<.06){let R=.5+r*7;lump(x,y-.10,z,R,R*.7,R*.65,[.43,.40,.35],Math.floor(r*1e6),5);colliders.push({x,z,r:R*1.05,rock:R,rz:R*.65,rise:R*.7-.10});}\n}}\nfor(let i=0;i<arr.length;i+=6){arr[i]-=x0;arr[i+2]-=z0}return {vertices:new Float32Array(arr),x0,z0,colliders};}\n// The same botanical profile is used for airborne and walking meshes.\n// Tiers add secondary limbs and sprays without changing the main trunk.\nfunction woodlandTree(arr,x,y,z,h,k,seed,tier){\n const rand=i=>hash(seed,i+271),pi2=6.2831853,phase=pi2*rand(1);\n const palm=[4,25,51,57].includes(k),pale=[67,90,99].includes(k);\n const fir=[11,30,71,82,84,98].includes(k)||([1,48,66,86,102].includes(k)&&rand(2)<.61);\n const flat=k===17||k===72,swamp=k===69||k===97;\n const bark=pale?[.69,.64,.51]:k===82?[.40,.205,.132]:palm?[.44,.335,.235]:[.325,.234,.169];\n const foliage=k===99?[.82,.53,.103]:pale?[.36,.54,.175]:palm?[.19,.48,.228]:\n  fir?[.106,.302,.222]:flat?[.40,.46,.163]:swamp?[.21,.37,.205]:[.212,.427,.166];\n const sun=.86+.23*rand(3),warm=rand(4)-.5;\n const leaf=[foliage[0]*(1+warm*.5),foliage[1],foliage[2]*(1-warm*.42)];\n // Red offsets are material IDs for bark, foliage and perforated leaf sprays.\n const paint=(c,f,tag)=>[tag+Math.min(.99,c[0]*f),Math.min(.99,c[1]*f),Math.min(.99,c[2]*f)];\n const green=(f,spray=false)=>paint(leaf,f*sun,spray?12:10);\n const pt=(a,r,t)=>[x+h*r*Math.cos(a),y+h*t,z+h*r*Math.sin(a)];\n const ringPoint=(p,a,r,dy)=>[p[0]+h*r*Math.cos(a),p[1]+h*dy,p[2]+h*r*Math.sin(a)];\n const emit=(a,b,c,col)=>tri(arr,a,b,c,col);\n function wood(a,b,r,R,n,gain=1){\n  let v=ringPoint(a,phase,r,0),w=ringPoint(b,phase,R,0);\n  for(let i=1;i<=n;i++){\n   const u=phase+i*pi2/n,A=ringPoint(a,u,r,0),B=ringPoint(b,u,R,0);\n   const c=paint(bark,gain*(.79+.22*Math.cos(u-.74)+.12*rand(31+i)),8);\n   emit(v,A,w,c);if(R)emit(w,A,B,c);v=A;w=B;\n  }\n }\n const thickness=palm?.023:pale?.027:k===82?.046:.035;\n const lean=palm?.116:.028*rand(8),top=palm?.78:fir?.94:.68;\n const stem=t=>pt(phase,lean*(t/top)**2,t);\n const sides=[3,4,6,9][tier];\n if(tier>=2){\n  wood(stem(-.055),stem(.09),thickness*1.65,thickness,sides,.80);\n  wood(stem(.09),stem(.43),thickness,thickness*.78,sides);\n  wood(stem(.43),stem(top),thickness*.78,thickness*(palm?.63:.25),sides,.88);\n  if(tier===3)for(let i=0;i<5;i++){\n   const a=phase+i*1.257,tip=pt(a,.085+.034*rand(14+i),-.027);\n   const root=stem(.076+.051*rand(i+20)),l=pt(a-.64,.046,-.015),r=pt(a+.64,.046,-.015);\n   emit(root,l,tip,paint(bark,.79,8));emit(root,tip,r,paint(bark,.58,8));\n  }\n }else wood(stem(-.065),stem(top),thickness*1.25,thickness*.45,sides);\n if(palm){\n  const base=stem(top),count=[6,8,10,13][tier];\n  for(let i=0;i<count;i++){\n   const a=phase+i*2.39996,len=.29+.17*rand(50+i),up=.075+.12*rand(67+i);\n   const ridge=ringPoint(base,a,len*.48,up),end=ringPoint(base,a,len,up-.29*rand(81+i)-.046);\n   for(let side of [-1,1]){\n    const edge=ringPoint(ridge,a+side*1.571,.048,-.034);\n    emit(base,ridge,edge,green(.93+.15*side));emit(edge,ridge,end,green(.81+.15*side));\n    if(tier===3)for(let j=1;j<=4;j++){\n     const mid=ridge.map((v,d)=>v+(end[d]-v)*j*.18);\n     emit(mid,ringPoint(mid,a+side*.99,.093-j*.008,-.067),ringPoint(mid,a,.037,-.009),green(.95+.24*rand(i*6+j),true));\n    }\n   }\n  }\n }else if(fir){\n  const bands=[3,3,5,6][tier],N=[5,7,9,12][tier],wide=.208+.062*rand(53);\n  for(let j=0;j<bands;j++){\n   const u=j/(bands-1),t=.225+.57*u,r=wide*(1-.65*u);\n   const tip=stem(Math.min(1.045,t+.21+.22*(1-u))),base=stem(t),core=stem(t+.039);\n   let last;\n   for(let i=0;i<=N;i++){\n    const a=phase+j*.86+i*pi2/N,id=100+j*41+i%N;\n    const b=ringPoint(base,a,r*(.78+.31*rand(id)),.085*rand(id+19)-.039);\n    if(last){\n     const gain=.78+.29*u+.15*Math.cos(a)+.092*rand(id);\n     emit(tip,last,b,green(gain));\n     if(tier>=1)emit(core,b,last,green(gain*.65));\n     if(tier>=2){\n      const tuft=ringPoint(base,a-.43*pi2/N,r*1.08,-.057*rand(id));\n      emit(stem(t+.138),last,tuft,green(gain*1.17,true));emit(stem(t+.138),tuft,b,green(gain*.92,true));\n     }\n    }\n    last=b;\n   }\n  }\n }else{\n  const count=[1,3,5,7][tier],N=[6,5,6,7][tier],width=flat?.46:swamp?.20:pale?.235:.32;\n  for(let j=0;j<count;j++){\n   const a=phase+j*2.39996,t=flat?.695:swamp?.60:.605;\n   const d=j?width*(.49+.18*rand(54+j)):0;\n   const base=pt(a,d,t+(j?.12*rand(90+j):.128));\n   const r=width*(count===1?1:j?.53+.149*rand(63+j):.76);\n   const tall=(flat?.126:swamp?.315:.234)*(j?.74+.34*rand(70+j):1.12);\n   if(tier>=2&&j)wood(stem(.308+.17*rand(j+81)),base,.016,.006,3,.82);\n   const peak=ringPoint(base,a,r*.16,tall),bottom=ringPoint(base,a,0,-tall*.61);\n   let prev,upper;\n   for(let i=0;i<=N;i++){\n    const angle=a+pi2*i/N,id=120+j*31+i%N;\n    const b=ringPoint(base,angle,r*(.82+.32*rand(id)),(.21*rand(id+9)-.14)*tall);\n    const c=ringPoint(base,angle+.24,r*.77,tall*(.45+.27*rand(id+17)));\n    if(prev){\n     const gain=.83+.18*Math.cos(angle-.47)+.19*rand(id)+(j===0?.13:0);\n     emit(prev,b,bottom,green(gain*.62));\n     if(tier>=2){\n      emit(prev,b,upper,green(gain));emit(upper,b,c,green(gain*1.09));emit(upper,c,peak,green(gain*1.24));\n      if(tier===3){\n       const edge=ringPoint(base,angle-.37,r*(1+.26*rand(id)),tall*(rand(id+11)-.36));\n       emit(prev,b,edge,green(gain*.94,true));emit(b,upper,edge,green(gain*1.25,true));\n      }\n     }else emit(prev,b,peak,green(gain*1.07));\n    }\n    prev=b;upper=c;\n   }\n  }\n }\n}\nfunction detailTile(ix,iz){let arr=[];const x0=ix*DETAIL,z0=iz*DETAIL,groundCache=new Map(),wetCache=new Map();function wetVertex(x,z){let key=x+\",\"+z;if(!wetCache.has(key))wetCache.set(key,waterAt(x,z)>.5||ground(x,z)<=0?1:0);return wetCache.get(key)}function ground(x,z){let k=x+\",\"+z;if(groundCache.has(k))return groundCache.get(k);let h=Math.max(0,height(x,z));groundCache.set(k,h);return h;}\nfunction cone(x,y,z,r,h,col,n=6){let top=[x,y+h,z];for(let i=0;i<n;i++){let a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;tri(arr,[x+r*Math.cos(a),y,z+r*Math.sin(a)],[x+r*Math.cos(b),y,z+r*Math.sin(b)],top,col.map(v=>v*(.78+.22*(i%3)/2)))}}\nfunction rock(x,y,z,r,h,col){let pts=Array.from({length:6},(_,i)=>[x+r*Math.cos(i*Math.PI/3),y,z+r*Math.sin(i*Math.PI/3)]);for(let i=0;i<6;i++)tri(arr,pts[i],pts[(i+1)%6],[x+r*.21,y+h,z-r*.13],col.map(v=>v*(.74+.26*(i%3)/2)))}\nfunction box(x,y,z,sx,sy,sz,col){let p=[[x-sx,y,z-sz],[x+sx,y,z-sz],[x+sx,y,z+sz],[x-sx,y,z+sz],[x-sx,y+sy,z-sz],[x+sx,y+sy,z-sz],[x+sx,y+sy,z+sz],[x-sx,y+sy,z+sz]],faces=[[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]];for(let f of faces){tri(arr,p[f[0]],p[f[1]],p[f[2]],col);tri(arr,p[f[0]],p[f[2]],p[f[3]],col)}}\nfunction hoodoo(x,y,z,r,h,col){for(let n=0;n<3;n++)rock(x,y+h*n*.22,z,r*(1-.18*n),h*.28,col.map(v=>v*(1+.05*n)));rock(x,y+h*.72,z,r*.85,h*.18,col.map(v=>v*1.08));}\nfunction mushroom(x,y,z,r,h){cone(x,y,z,r*.16,h*.72,[.76,.68,.57],6);for(let i=0;i<8;i++){let a=i*Math.PI/4,b=(i+1)*Math.PI/4;tri(arr,[x,y+h,z],[x+Math.cos(a)*r,y+h*.84,z+Math.sin(a)*r],[x+Math.cos(b)*r,y+h*.84,z+Math.sin(b)*r],[.67,.24,.58])}}\nconst grove=lumenRange(x0+240,z0+240)<2850;let grid=(grove?[0,7,13,16]:[0,4,7,11])[cfg.density]||4;for(let j=0;j<grid;j++)for(let i=0;i<grid;i++){\nlet gx=ix*grid+i,gz=iz*grid+j,x=x0+(i+.12+.76*hash(gx+98,gz))*DETAIL/grid,z=z0+(j+.12+.76*hash(gx,gz+81))*DETAIL/grid;if(hash(gx+913,gz-721) > (grove?.18+1.18*noise(x/194,z/194)**2:.28+.65*noise(x/850,z/850)**2))continue;let mx=biomeMix(x,z),pick=hash(gx+100,gz-25),k=mx[0];for(let q=0;q<mx[1].length;q++){pick-=mx[2][q];if(pick<=0){k=mx[1][q];break}}let y=height(x,z,mx),chance=hash(gx+11,gz-43),h=(7+hash(gx-21,gz+31)*17)*(grove?1.42:1);if(y<4||townClearing(x,z,Math.max(4,h*.34))||!dryFootprint(x,z,Math.max(4,h*.34),mx[0]))continue;let slope=Math.max(Math.abs(height(x+8,z)-y),Math.abs(height(x,z+8)-y));if(slope>(grove?6:13)&&![2,8,20,28,29].includes(k))continue;\nlet st=SIZE/[20,40,60][cfg.quality],ax=Math.floor(x/st)*st,az=Math.floor(z/st)*st,fx=(x-ax)/st,fz=(z-az)/st;let wa=wetVertex(ax,az),wb=wetVertex(ax+st,az),wc=wetVertex(ax,az+st),wd=wetVertex(ax+st,az+st),wet=fx+fz<=1?wa*(1-fx-fz)+wb*fx+wc*fz:wd*(fx+fz-1)+wc*(1-fx)+wb*(1-fz);if(wet>.08)continue;let A=ground(ax,az),B=ground(ax+st,az),C=ground(ax,az+st),D=ground(ax+st,az+st);y=fx+fz<=1?A+(B-A)*fx+(C-A)*fz:D+(C-D)*(1-fx)+(B-D)*(1-fz);y-=1;\nif([1,4,8,11,13,17,18,24,25,30,32,33,43,48,51,59,60,66,67,69,71,73,82,84,86,90,91,93,97,99,102].includes(k)&&y<2200&&chance<([1,30,33,48,66,67,69,71,73,82,84,86,90,91,93,97,99,102].includes(k)?.94:k===17?.18:k===25?.14:.36)){\n  woodlandTree(arr,x,y,z,h,k,Math.floor(hash(gx-44,gz+31)*1000000),cfg.groundTextures===3&&cfg.density===3?1:0);\n}\nelse if(k===19&&chance<.45){for(let q=0;q<3;q++)cone(x+q*2,y,z-q*2,1.2+q*.6,h*(.9+q*.25),[.48,.73,.78],5)}\nelse if([7,16,29,36,44,52,56].includes(k)&&chance<.22){cone(x,y,z,2+h*.2,h*.9,[.72,.82,.85],5)}\nelse if([6,26,38,53,61].includes(k)&&chance<.22){box(x,y,z,.7,h*.55,.7,[.24,.39,.19]);box(x+1.7,y+h*.25,z,1.6,.7,.65,[.24,.39,.19]);box(x+3,y+h*.25,z,.65,h*.25,.65,[.24,.39,.19])}\nelse if(k===21&&chance<.22){mushroom(x,y,z,4+h*.24,4+h*.35)}\nelse if([2,10,15,28,31,41,45,54,55,61].includes(k)&&chance<.42){hoodoo(x,y,z,1.2+h*.14,5+h*.44,palettes[k].map(v=>v*.86));}\nelse if([23,4,11].includes(k)&&chance<.20){rock(x,y,z,2.5+h*.20,h*.35,[.20,.22,.24]);}\nelse if([6,22,26].includes(k)&&chance<.28){cone(x,y,z,1.4+h*.05,2.8+h*.10,[.38,.48,.18],5)}\nelse if(chance<.22){let col=palettes[k].map(v=>v*.78);rock(x,y,z,2+h*.22,h*.35,col)}\nelse if([5,13,17,1,22,24,32,34,46,47,59,63].includes(k)&&chance<.55){cone(x,y,z,2.1,3.8,[.27,.43,.16],5)}\n}\nfor(let i=0;i<arr.length;i+=6){arr[i]-=x0;arr[i+2]-=z0}return {vertices:new Float32Array(arr),x0,z0,colliders:[]}}\n\nonmessage=e=>{let t=e.data;try{cfg=t.cfg;landing=t.landing;let g=t.kind==='ground'?groundTile(t.tile,t.m):detailTile(t.tile.x,t.tile.z);postMessage({key:t.key,kind:t.kind,epoch:t.epoch,...g},[g.vertices.buffer])}catch(err){postMessage({key:t.key,kind:t.kind,epoch:t.epoch,error:String(err)})}};\n// Sparse deterministic settlement sites. Shared by main renderer and scenery worker.\n\n";
let sceneWorker=null,sceneEpoch=0,scenePending=new Map(),sceneDone=[],groundRenderScale=1,sceneError=false;
try{sceneWorker=new Worker(URL.createObjectURL(new Blob([SCENERY_CODE],{type:'text/javascript'})));sceneWorker.onmessage=e=>{let d=e.data;if(d.epoch!==sceneEpoch)return;scenePending.delete(d.kind+':'+d.key);if(d.error){sceneError=true;sceneWorker.terminate();sceneWorker=null;scenePending.clear();return}sceneDone.push(d)};sceneWorker.onerror=()=>{sceneError=true;sceneWorker.terminate();sceneWorker=null;scenePending.clear()};}catch(e){sceneError=true;}
function invalidateScenery(){sceneEpoch++;scenePending.clear();sceneDone.length=0;}
function uploadScene(d){let g=mesh(d.vertices);g.x0=d.x0;g.z0=d.z0;g.local=true;g.colliders=d.colliders;g.used=tick;return g;}
function requestScene(kind,key,tile,m){let id=kind+':'+key;if(scenePending.has(id)||sceneDone.some(d=>d.kind===kind&&d.key===key)||scenePending.size+sceneDone.length>=3)return;if(sceneWorker){scenePending.set(id,tick);sceneWorker.postMessage({kind,key,tile,m:m?{x0:m.x0,z0:m.z0,size:m.size,segments:m.segments,heights:m.heights}:null,cfg,landing,epoch:sceneEpoch});return;} // fallback generates only one cheap tile every few frames
if(tick%8!==0||fallbackTick===tick)return;fallbackTick=tick;let old=cfg;try{cfg={...cfg,groundDetail:0,groundPlants:Math.min(1,cfg.groundPlants),density:Math.min(1,cfg.density)};let d=kind==='ground'?groundTile(tile,m):detailTile(tile.x,tile.z);(kind==='ground'?groundScenery:detailCache).set(key,uploadScene(d));}finally{cfg=old;}}
let fallbackTick=-1;function flushScenery(){let d=sceneDone.shift();if(!d||d.epoch!==sceneEpoch)return;let cache=d.kind==='ground'?groundScenery:detailCache;if(!cache.has(d.key))cache.set(d.key,uploadScene(d));}
function clearGroundScenery(){invalidateScenery();if(gearMesh)gl.deleteBuffer(gearMesh.b);gearMesh=null;gearKey="";for(let m of groundScenery.values())gl.deleteBuffer(m.b);groundScenery.clear();groundLeaves.clear();footMap=footTile=null;groundColliders=[];}
function groundReady(){for(let dx of [-18,0,18])for(let dz of [-18,0,18])if(!groundLeaves.has(Math.floor((pos[0]+dx)/60)+','+Math.floor((pos[2]+dz)/60)+',60'))return false;return true}
function groundBlocked(x,z,solidOnly=false,bottom=-Infinity,allowExit=true){if(stationBlocked(x,z,bottom)||landmarkBlocked(x,z,bottom)||townObstacle(x,z,null,.45,bottom))return true;if(progress.unlimited)for(let r of relicList)if(!progress.cosmetics[r.type]&&(x-r.x)**2+(z-r.z)**2<.95**2&&(bottom===-Infinity||bottom<walkGround(r.x,r.z)+1.6))return true;if(park&&bottom<park.p[1]+4&&(x-park.p[0])**2+(z-park.p[2])**2<81)return true;if(solidOnly)return false;for(let p of groundColliders){if(p.bikeOnly)continue;if((x-p.x)**2+(z-p.z)**2<(p.r+.30)**2){if(bottom!==-Infinity&&p.rise&&bottom>footGround(p.x,p.z)+p.rise)continue;if(allowExit&&mode==='walk'&&(pos[0]-p.x)**2+(pos[2]-p.z)**2<(p.r+.30)**2&&(x-p.x)**2+(z-p.z)**2>(pos[0]-p.x)**2+(pos[2]-p.z)**2)continue;return true;}}return false}
const evergreen=new Set([1,11,30,48,66,71,82,84,86,98,102]),broadleaf=new Set([1,4,8,13,17,25,32,33,42,43,48,50,51,60,64,66,67,68,69,72,73,79,82,86,87,90,91,93,97,99,102]),lush=new Set([1,4,5,8,11,13,17,18,21,22,24,25,26,30,32,33,34,42,43,46,47,48,50,51,59,60,63,64,66,67,68,69,70,71,72,73,77,78,79,82,84,86,87,90,91,93,97,99,102]),sand=new Set([6,12,23,35,53,57,61,62,83,95,100,101]),arid=new Set([2,3,6,10,12,14,15,20,22,23,26,28,31,35,38,39,41,45,49,53,54,55,58,61,62,74,78,83,85,88,92,94,95,96,101]);
function groundTile(t,m){let arr=[],colliders=[],x0=m.x0,z0=m.z0,S=t.size;const rnd=(a,b,c)=>hash(a+Math.imul(c,137),b-Math.imul(c,193)),shade=(c,f)=>c.map(v=>clamp(v*f,0,1));function localBiome(x,z){return region(x,z)}
function emit(a,b,c,col){tri(arr,a,b,c,col)}
function ring(x,y,z,r,h,r2,col,n=7,lean=0){for(let i=0;i<n;i++){let a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n,A=[x+Math.cos(a)*r,y,z+Math.sin(a)*r],B=[x+Math.cos(b)*r,y,z+Math.sin(b)*r],C=[x+lean+Math.cos(b)*r2,y+h,z+Math.sin(b)*r2],D=[x+lean+Math.cos(a)*r2,y+h,z+Math.sin(a)*r2],c=shade(col,.76+.24*(.5+.5*Math.cos(a+.7)));emit(A,B,C,c);emit(A,C,D,c)}}
function lump(x,y,z,rx,ry,rz,col,seed,n=8){let top=[x+rx*.14,y+ry,z-rz*.12],bottom=[x,y-ry*.33,z],mid=[],upper=[];for(let i=0;i<n;i++){let a=i*2*Math.PI/n,r=.82+.32*hash(seed+i,531);mid.push([x+Math.cos(a)*rx*r,y+ry*.06*hash(seed+i,22),z+Math.sin(a)*rz*r]);upper.push([x+Math.cos(a+.19)*rx*.72*r,y+ry*.64,z+Math.sin(a+.19)*rz*.72*r]);}for(let i=0;i<n;i++){let j=(i+1)%n,c=shade(col,.73+.27*(.5+.5*Math.cos(i*2*Math.PI/n+.8)));emit(mid[i],mid[j],upper[i],c);emit(mid[j],upper[j],upper[i],c);emit(upper[i],upper[j],top,shade(c,1.12));emit(mid[j],mid[i],bottom,shade(c,.82));}}
function grass(x,y,z,h,col,seed,reed=false,flower=false){for(let i=0;i<(cfg.groundDetail===2?(reed?3:3):1);i++){let a=hash(seed+i,32)*6.283,r=.04+hash(seed+i,45)*.14,dx=Math.cos(a),dz=Math.sin(a),w=(reed?.025:.045)*(.5+hash(seed+i,89)),H=h*(.55+.65*hash(seed+i,201));let X=x+dx*r,Z=z+dz*r,Y=meshHeight(m,X,Z),base=[X,Y-.09,Z],mid=[X+dx*H*.22,Y+H*.58,Z+dz*H*.22],tip=[X+dx*H*.62,Y+H,Z+dz*H*.62];let L=[base[0]-dz*w,base[1],base[2]+dx*w],R=[base[0]+dz*w,base[1],base[2]-dx*w],M=[mid[0]-dz*w*.55,mid[1],mid[2]+dx*w*.55],N=[mid[0]+dz*w*.55,mid[1],mid[2]-dx*w*.55];emit(L,R,M,shade(col,.78));emit(R,N,M,col);emit(M,N,tip,shade(col,1.12));if(flower&&i===0){let fc=[.83,.68,.30];if(hash(seed,45)>.5)fc=[.63,.40,.72];for(let j=0;j<5;j++){let a=j*1.257;emit(tip,[tip[0]+Math.cos(a)*.095,tip[1]+.025,tip[2]+Math.sin(a)*.095],[tip[0]+Math.cos(a+1.1)*.095,tip[1]+.025,tip[2]+Math.sin(a+1.1)*.095],fc)}}}}
function tree(x,y,z,h,k,seed){
 const tier=!cfg.groundDetail||S>=480?0:S>=240?1:S===60&&cfg.groundTextures===3&&cfg.groundDetail===2?3:2;
 woodlandTree(arr,x,y,z,h,k,seed,tier);
 const trunk=h*([4,25,51,57].includes(k)?.023:[67,90,99].includes(k)?.027:k===82?.046:.035);
 colliders.push({x,z,r:Math.max(.18,trunk*1.29),trunk,treeHeight:h});
}
// Large plants and boulders use stable world-space positions. Coarse tiles retain only larger objects.
let stride=Math.max(cfg.groundPlants===1?2:1,S<=120?1:S<=240?2:S<=480?4:8),nx=S/6;if(cfg.groundPlants)for(let j=0;j<nx;j+=stride)for(let i=0;i<nx;i+=stride){let gx=x0/6+i,gz=z0/6+j,x=(gx+.14+.72*rnd(gx,gz,1))*6,z=(gz+.14+.72*rnd(gx,gz,2))*6;let y=meshHeight(m,x,z),k=localBiome(x,z),r=rnd(gx,gz,3),seed=Math.floor(rnd(gx,gz,7)*1000000);if(y<2||townClearing(x,z)||waterAt(x,z,k)>.10||landing&&Math.hypot(x-landing.x,z-landing.z)<22)continue;let f=localFeature(x,z,k);let slope=Math.max(Math.abs(meshHeight(m,x+1,z)-y),Math.abs(meshHeight(m,x,z+1)-y)),patch=noise(x/45,z/45),forest=smooth(.32,.68,noise(x/310+71,z/310-19)*.72+noise(x/85,z/85)*.28),dense=evergreen.has(k)||[1,33,48,66,67,69,73,82,86,90,93,97,99,102].includes(k);let canTree=(evergreen.has(k)||broadleaf.has(k)||f&&f.kind===1)&&y<2600&&slope<.9;
if(canTree&&dryFootprint(x,z,2.5,k)&&r<(f&&f.kind===1?.60:dense?(.12+.70*forest):(.035+.25*forest))*(.70+.40*patch)*[0,.55,.8,1][cfg.groundPlants]){tree(x,y,z,5+(dense?22:15)*rnd(gx,gz,8),f&&f.kind===1?25:k,seed)}else if(slope<1.7&&r<.11+(arid.has(k)||snowBiomes.has(k)?.14:0)){let R=.35+Math.pow(rnd(gx,gz,9),2)*2.5;let c=k===19?[.43,.72,.76]:shade(palettes[k],.65+.45*rnd(gx,gz,10));lump(x,y-R*.08,z,R,R*(.55+rnd(gx,gz,11)*.7),R*.83,c,seed);colliders.push({x,z,r:R*1.05,rock:R,rz:R*.83,rise:R*(.47+rnd(gx,gz,11)*.7),bikeOnly:R<=.45})}else if(slope<.8&&arid.has(k)&&![12,23,35,62].includes(k)&&r<.24){let H=.5+rnd(gx,gz,11)*2.8;ring(x,y-.1,z,H*.09,H,H*.06,[.25,.40,.21],7);for(let a of [-1,1])ring(x+a*H*.20,y+H*.40,z,H*.065,H*.35,H*.035,[.30,.43,.22],6,a*H*.08);colliders.push({x,z,r:H*.29,trunk:H*.105,rise:H-.1})}else if(lush.has(k)&&slope<1&&r<.36){let R=.3+rnd(gx,gz,10)*.9;for(let q=0;q<3;q++)lump(x+Math.cos(q*2.1)*R*.36,y-.08,z+Math.sin(q*2.1)*R*.36,R*.68,R*.65,R*.68,[.22,.35+.12*rnd(gx,gz,12),.16],seed+q,6)}}
// Close carpet: hundreds to thousands of separate three-dimensional blades, flowers, and stones per tile.
if(cfg.groundPlants>=2&&S<=120){let spacing=[5,3.4,2.0][cfg.groundDetail]*(cfg.groundPlants===3?1:1.35),stride=S===60?1:3,N=Math.round(S/spacing);for(let j=0;j<N;j+=stride)for(let i=0;i<N;i+=stride){let gx=Math.round(x0/spacing)+i,gz=Math.round(z0/spacing)+j,x=x0+(i+.05+.9*rnd(gx,gz,21))*spacing,z=z0+(j+.05+.9*rnd(gx,gz,22))*spacing,y=meshHeight(m,x,z),k=localBiome(x,z),r=rnd(gx,gz,23),seed=Math.floor(rnd(gx,gz,24)*1e6);if(y<2||townClearing(x,z)||waterAt(x,z,k)>.10||landing&&Math.hypot(x-landing.x,z-landing.z)<10)continue;let f=localFeature(x,z,k);let slope=Math.max(Math.abs(meshHeight(m,x+.6,z)-y),Math.abs(meshHeight(m,x,z+.6)-y))/.6,patch=noise(x/12,z/12),snow=[16,52].includes(k)||snowBiomes.has(k)&&y>1200||y>3800;
if((lush.has(k)||f)&&!snow&&slope<1.2&&r<.55+patch*.40){let reed=!!f||[13,32,43,46,51,60,63,69].includes(k),dry=[17,22,34,47].includes(k),col=dry?[.50,.49,.23]:k===59?[.34,.32,.22]:[.24,.42,.16];grass(x,y,z,(reed?.48:.18)+rnd(gx,gz,25)*(reed?.65:.42),shade(col,.74+.43*rnd(gx,gz,26)),seed,reed,r<.09&&S===60)}else if(r<(snow||sand.has(k)?.10:.22)){let R=.07+rnd(gx,gz,25)*.22;lump(x,y-.02,z,R,R*.6,R*.8,shade(palettes[k],.7+.5*rnd(gx,gz,26)),seed,5)}else if(arid.has(k)&&!snow&&r<.18&&slope<.7){grass(x,y,z,.15+rnd(gx,gz,25)*.3,[.43,.40,.22],seed)}}}
// Ground-only small features, separate from the ordinary plant density setting.
if(S<=240){let step=S<=120?12:24;for(let zz=step*.5;zz<S;zz+=step)for(let xx=step*.5;xx<S;xx+=step){let x=x0+xx,z=z0+zz,y=meshHeight(m,x,z),k=localBiome(x,z),f=localFeature(x,z,k),r=hash(Math.floor(x/step)+397,Math.floor(z/step)-133);if(y<3||townClearing(x,z))continue;
if(f&&f.water<.30&&f.d<.96&&r<.7&&dryFootprint(x,z,2,k)){if(f.kind===2){if(r<.24){ring(x,y-.12,z,.25,1.1,.08,[.27,.21,.13],5);ring(x+.6,y-.1,z,.17,.6,.03,[.30,.24,.15],4);colliders.push({x,z,r:.30,rise:.98},{x:x+.6,z,r:.20,rise:.5});}grass(x,y,z,1.1,[.29,.40,.19],Math.floor(r*1e6),true);}else if(r<.15&&cfg.groundPlants<2&&dryFootprint(x,z,3,k))tree(x,y,z,7+r*35,25,Math.floor(r*1e6));}
let a=meshHeight(m,x+2,z)-meshHeight(m,x-2,z),b=meshHeight(m,x,z+2)-meshHeight(m,x,z-2),slope=Math.hypot(a,b)/4;
if(slope>.65&&slope<2.0&&r<.13&&cfg.groundPlants&&waterAt(x,z,k)<.06){let R=.5+r*7;lump(x,y-.10,z,R,R*.7,R*.65,[.43,.40,.35],Math.floor(r*1e6),5);colliders.push({x,z,r:R*1.05,rock:R,rz:R*.65,rise:R*.7-.10});}
}}
for(let i=0;i<arr.length;i+=6){arr[i]-=x0;arr[i+2]-=z0}return {vertices:new Float32Array(arr),x0,z0,colliders};}
function drawLandingGear(camera){if(mode!=="landed"&&mode!=="walk"&&!(mode==="landing"&&landing.t>landing.alignEnd&&pos[1]-landing.y<18))return;let p=mode==="walk"&&park?park.p:pos,heading=mode==="walk"&&park?park.yaw:yaw,cs=Math.cos(heading),sn=Math.sin(heading),key=(mode==="landing"?p.map(v=>Math.round(v*4)/4).join(","):p.join(","))+":"+heading+":"+(groundLeaves.get(Math.floor(p[0]/60)+","+Math.floor(p[2]/60)+",60")?.segments||0);if(key!==gearKey){if(gearMesh)gl.deleteBuffer(gearMesh.b);let a=[],col=[.30,.34,.36];function post(x,z,top,bottom,r){for(let i=0;i<8;i++){let t=i*Math.PI/4,u=(i+1)*Math.PI/4,A=[x+Math.cos(t)*r,top,z+Math.sin(t)*r],B=[x+Math.cos(u)*r,top,z+Math.sin(u)*r],C=[x+Math.cos(u)*r,bottom,z+Math.sin(u)*r],D=[x+Math.cos(t)*r,bottom,z+Math.sin(t)*r];tri(a,A,B,C,col);tri(a,A,C,D,col)}}for(let [lx,lz] of [[0,3],[-2.3,-4],[2.3,-4]]){let x=lx*cs+lz*sn,z=-lx*sn+lz*cs,y=mode==="landing"?Math.min(p[1]-1.2,Math.max(p[1]-3.8,walkGround(p[0]+x,p[2]+z))):walkGround(p[0]+x,p[2]+z);post(x,z,p[1]-.32,y+.14,.15);post(x,z,y+.18,y-.12,.64);for(let i=0;i<8;i++){let t=i*Math.PI/4,u=(i+1)*Math.PI/4;tri(a,[x,y+.18,z],[x+Math.cos(t)*.64,y+.18,z+Math.sin(t)*.64],[x+Math.cos(u)*.64,y+.18,z+Math.sin(u)*.64],col)}}gearMesh=mesh(a);gearMesh.local=true;gearMesh.x0=p[0];gearMesh.z0=p[2];gearKey=key;}draw(gearMesh)}
// Project the nearest tree crowns onto the terrain mesh in camera space.
// Eight entries keep the extra work bounded and avoid another render pass.
const canopySlots=Array.from({length:8},(_,i)=>gl.getUniformLocation(program,'treeShade['+i+']'));
function updateCanopy(camera,grounded){
 if(!grounded||cfg.groundTextures<3)return;
 const near=[];
 for(const p of groundColliders){
  if(!p.treeHeight)continue;
  const x=p.x-camera[0],z=p.z-camera[2],d=x*x+z*z;
  if(d>1024)continue;
  let i=near.length;
  while(i>0&&near[i-1].d>d)i--;
  if(i>=8)continue;
  near.splice(i,0,{x,z,d,h:p.treeHeight});
  if(near.length>8)near.pop();
 }
 for(let i=0;i<8;i++){
  const t=near[i];
  if(t)gl.uniform4f(canopySlots[i],t.x,t.z,t.h,(1-smooth(18,32,Math.sqrt(t.d)))*(1-smooth(3,8,i)));
  else gl.uniform4f(canopySlots[i],0,0,1,0);
 }
}
function drawGroundScenery(leaves){const sceneTime=performance.now(),nearRange=Math.max(35,(riding?bikeSpeed:0)*.075+4),fade=easeLanding(0,1,groundReveal);let made=0,triangles=0,draws=0,cap=cfg.groundTextures===3&&cfg.groundDetail===2?390000:[32000,100000,270000][cfg.groundDetail],drawCap=[25,52,95][cfg.groundDetail],radius=cfg.groundRange*sceneryZoom;groundColliders=[];leaves.sort((a,b)=>a.tile.dist-b.tile.dist);for(let {tile,m} of leaves){if(tile.dist>radius||tile.size>480)continue;let key=tile.k,g=groundScenery.get(key);if(!g&&made<(cfg.groundDetail===0?1:2)&&draws<drawCap&&triangles<cap){requestScene("ground",key,tile,m);made++}if(g){g.used=tick;if(tile.dist<tile.size*.5+nearRange+5){if(g.revealStart!==undefined&&sceneTime-g.revealStart>240)for(let p of g.colliders)if(Math.abs(p.x-pos[0])<nearRange&&Math.abs(p.z-pos[2])<nearRange)groundColliders.push(p);}if((tile.dist<tile.size*.5+nearRange+5)||(draws<drawCap&&(triangles+g.n/3<cap||draws===0))){if(g.revealStart===undefined)g.revealStart=sceneTime;
 const fraction=fade*Math.min(1,(sceneTime-g.revealStart)/650);
 if(fraction<1)gl.uniform1f(u.sceneryReveal,fraction);
 draw(g);
 if(fraction<1)gl.uniform1f(u.sceneryReveal,1);triangles+=g.n/3;draws++;}}}if(tick%45===0){let bytes=0;for(let [k,g] of groundScenery){if(tick-g.used>100){gl.deleteBuffer(g.b);groundScenery.delete(k)}else bytes+=g.n*24;}let limit=[12,32,80][cfg.groundDetail]*1048576;if(bytes>limit)for(let [k,g] of [...groundScenery].sort((a,b)=>a[1].used-b[1].used)){if(g.used===tick)continue;gl.deleteBuffer(g.b);groundScenery.delete(k);bytes-=g.n*24;if(bytes<=limit)break}}}

function nearbyFeatureText(){let k=region(pos[0],pos[2]),f=localFeature(pos[0],pos[2],k);if(f)return f.kind===1?" · OASIS":" · WETLAND POOL";if(waterAt(pos[0],pos[2],k)>.1)return " · RIVERBANK";return "";}
// Flight motion cues.
const motion=document.querySelector("#motion"),mc=motion.getContext("2d");let flowTime=0,motionHidden=false,motionPainted=false;function drawMotion(dt){if(mode==="walk"){if(!motionHidden){motion.style.display="none";motionHidden=true;}let z=clamp(Math.log(Math.max(1,viewFocal/.90))/Math.log(6),0,1);$("opticsShade").style.opacity=z.toFixed(3);return;}if(motionHidden){motion.style.display="block";motionHidden=false;$("opticsShade").style.opacity=0;}const power=active&&!photo?clamp(speedFX*.45+boostFX*.25-.22,0,1):0;
 if(power<.02){if(motionPainted)mc.clearRect(0,0,motion.width,motion.height);motionPainted=false;return}
 const W=Math.max(1,Math.round(innerWidth*.75)),H=Math.max(1,Math.round(innerHeight*.75));
 if(motion.width!==W||motion.height!==H){motion.width=W;motion.height=H}
 else if(motionPainted)mc.clearRect(0,0,W,H);
 motionPainted=true;flowTime+=dt*(.22+speedFX*.9+boostFX*.55);let cx=W*.5,cy=H*.43;mc.lineWidth=1;for(let i=0;i<18;i++){let angle=hash(i,881)*Math.PI*2,phase=(hash(i,937)+flowTime*(.65+hash(i,991)*.6))%1,rad=.55+phase*.63,dx=Math.cos(angle)*W*.65,dy=Math.sin(angle)*H*.75,len=.012+power*.035;let alpha=Math.sin(phase*Math.PI)*power*.075;mc.strokeStyle="rgba(235,244,249,"+alpha+")";mc.beginPath();mc.moveTo(cx+dx*rad,cy+dy*rad);mc.lineTo(cx+dx*(rad+len),cy+dy*(rad+len));mc.stroke()}}let cameraLift=0,boostFX=0,speedFX=0,viewFocal=1.25,groundZoom=0;let zoomLOD=1,sceneryZoom=1;const skinMeshes=new Map();
// Each collectible has an independent airframe and material palette.
const nozzleSpan=new Map();
function buildRelicShip(k){
 let a=[],pal={stock:[[.91,.906,.845],[.075,.145,.205],[.04,.86,1.12]],summit:[[.78,.91,.98],[.19,.35,.49],[.43,.93,1]],oasis:[[.91,.67,.25],[.27,.13,.07],[1,.91,.58]],cliff:[[.19,.21,.25],[.065,.075,.095],[.73,.22,.26]],water:[[.18,.63,.48],[.07,.20,.21],[.54,.99,.76]],mesa:[[.47,.37,.76],[.13,.10,.23],[.93,.75,.42]]}[k];
 let [main,dark,accent]=pal,glass=[.09,.255,.345];
 function face(p,q,r,c){let raw=cross(sub(q,p),sub(r,p));if(Math.hypot(...raw)<1e-7)return;let n=norm(raw),v=.58+.42*Math.abs(dot(n,norm([-.4,1,.3])));tri(a,p,q,r,c.map(x=>x*v));}
 function quad(p,q,r,t,c){face(p,q,r,c);face(p,r,t,c);}
 function pod(rings,c,n=10,cap=true){let pts=rings.map(([x,y,z,rx,ry])=>Array.from({length:n},(_,i)=>[x+rx*Math.cos(i*2*Math.PI/n),y+ry*Math.sin(i*2*Math.PI/n),z]));for(let j=0;j<pts.length-1;j++)for(let i=0;i<n;i++)quad(pts[j][i],pts[j][(i+1)%n],pts[j+1][(i+1)%n],pts[j+1][i],c);if(cap)for(let j of [0,pts.length-1])for(let i=0;i<n;i++)face(pts[j][i],pts[j][(i+1)%n],rings[j].slice(0,3),c);return pts;}
 function slab(points,thick,c,edge=dark){let top=points,bot=top.map(p=>[p[0],p[1]-thick,p[2]]),idx=top.map((_,i)=>i),tris=[],area=0;for(let i=0;i<top.length;i++){let p=top[i],q=top[(i+1)%top.length];area+=p[0]*q[2]-q[0]*p[2];}let sign=Math.sign(area),cross2=(p,q,r)=>(q[0]-p[0])*(r[2]-p[2])-(q[2]-p[2])*(r[0]-p[0]);if(Math.abs(area)>.001){for(let guard=0;idx.length>3&&guard<40;guard++){let found=false;for(let j=0;j<idx.length;j++){let i=idx[(j+idx.length-1)%idx.length],k=idx[j],l=idx[(j+1)%idx.length],p=top[i],q=top[k],r=top[l];if(cross2(p,q,r)*sign<.00001)continue;if(idx.some(m=>m!==i&&m!==k&&m!==l&&cross2(p,q,top[m])*sign>=0&&cross2(q,r,top[m])*sign>=0&&cross2(r,p,top[m])*sign>=0))continue;tris.push([i,k,l]);idx.splice(j,1);found=true;break;}if(!found)break;}if(idx.length===3)tris.push(idx.slice());}if(tris.length!==top.length-2){tris=[];for(let i=1;i<top.length-1;i++)tris.push([0,i,i+1]);}for(let [i,j,k] of tris){face(top[i],top[j],top[k],c);face(bot[i],bot[k],bot[j],edge);}for(let i=0;i<top.length;i++)quad(top[i],top[(i+1)%top.length],bot[(i+1)%top.length],bot[i],edge);}
 function engine(x,y,z,r){pod([[x,y,z+4,r*.65,r*.55],[x,y,z+1,r,r*.78],[x,y,z-2,r*.9,r*.7]],dark,12,false);pod([[x,y,z-2.02,r*.85,r*.65],[x,y,z-2.25,r*.62,r*.48]],accent,12,false);let rear=Array.from({length:12},(_,i)=>[x+r*.62*Math.cos(i*Math.PI/6),y+r*.48*Math.sin(i*Math.PI/6),z-2.25]);for(let i=0;i<12;i++)face(rear[i],rear[(i+1)%12],[x,y,z-2.21],[.66,1.22,1.6]);}
 let shapes={stock:{nose:12,body:2.35,wing:[[1.4,0,5],[3.8,.05,3],[8.8,.10,-4],[8.5,.10,-7],[4.5,0,-8],[1.4,0,-7]],eng:3.0},summit:{nose:14,body:1.45,wing:[[1,0,5],[4,.1,3],[11,1.4,-6],[9,1.6,-9],[3,0,-5],[1,0,-6]],eng:3.1},oasis:{nose:11,body:2.1,wing:[[1,0,7],[7,.2,3],[11,.1,-2],[8,.0,-8],[2,0,-9]],eng:3.5},cliff:{nose:10,body:2.5,wing:[[1,0,7],[6,.1,2],[10,0,-7],[5,0,-9],[3,0,-5],[1,0,-7]],eng:3.1},water:{nose:12,body:1.8,wing:[[1,0,4],[5,.4,7],[9,.7,4],[8,.3,-1],[11,.1,-6],[5,0,-5],[1,0,-7]],eng:3.2},mesa:{nose:13,body:1.6,wing:[[1,0,5],[5,.4,2],[11,.8,-1],[10,.6,-8],[6,.2,-9],[3,0,-3],[1,0,-7]],eng:3.0}}[k];
 nozzleSpan.set(k,shapes.eng);
 let B=shapes.body;pod([[0,0,shapes.nose,.04,.04],[0,0,6,B*.45,.55],[0,0,0,B,1.05],[0,0,-5,B*.85,.8],[0,0,-9,.65,.4]],main,k==='cliff'?6:12);pod([[0,.45,6,.05,.05],[0,1,3,.75,.52],[0,1.12,-1,.95,.6],[0,.65,-3,.4,.12]],glass,10);
 for(let sign of [-1,1]){let P=(x,y,z)=>[sign*x,y,z],wing=shapes.wing.map(v=>P(...v));slab(wing,.46,main);engine(sign*shapes.eng,.05,-7,1.02);if(k==='stock'){
  const ember=[1.,.34,.12];
  slab([P(4.45,.145,1.76),P(5.2,.145,.89),P(7.08,.15,-7.25),P(6.26,.14,-7.49)],.04,ember);
  slab([P(6.6,.16,-1.1),P(8.72,.16,-4),P(8.52,.16,-6.95),P(7.72,.16,-7.06)],.075,dark);
  slab([P(8.2,.15,-4),P(9.15,.87,-5.16),P(8.55,.44,-7),P(8.1,.16,-6.1)],.16,ember);
  slab([P(1.8,.35,-2),P(3.0,.45,-4),P(3.9,1.8,-7.8),P(3.4,1.7,-8.8),P(2.4,.3,-7.5)],.20,dark);pod([[sign*2.4,.13,4,.12,.12],[sign*2.65,.12,1,.44,.30],[sign*2.9,.10,-4,.54,.32],[sign*3,.10,-6,.36,.25]],dark,8);}
 if(k==='summit'){slab([P(7,1,-4),P(10,2.8,-6),P(9,2.6,-8),P(7,1,-7)],.16,main);}
 if(k==='oasis'){engine(sign*6,.1,-5,.78);slab([P(1,.25,7),P(3,.35,8),P(5,.2,5),P(1,.2,4)],.25,accent);}
 if(k==='cliff'){slab([P(2,.3,-4),P(4,2.4,-8),P(4,2.4,-9),P(2,.3,-8)],.25,dark);slab([P(4,.3,-1),P(7,.2,-4),P(6,.2,-6),P(3,.3,-3)],.12,dark);}
 if(k==='water'){pod([[sign*5,.05,6,.12,.12],[sign*6,.05,2,.65,.4],[sign*6,.05,-5,.8,.45],[sign*5,.05,-8,.12,.1]],accent,8);}
 if(k==='mesa'){engine(sign*7,.15,-6,.74);slab([P(3,.4,-3),P(5,2.5,-7),P(6,2.2,-9),P(3,.3,-8)],.22,accent);slab([P(1,.2,7),P(3,.3,7),P(4,.2,4),P(1,.2,4)],.24,main);}
 }
 return a;
}
function activeShipMesh(){let k=progress.skin;if(!Object.prototype.hasOwnProperty.call(SKINS,k)||k!=='stock'&&(!progress.unlimited||!progress.cosmetics[k]))k='stock';let key=k;if(!skinMeshes.has(key)){if(skinMeshes.size>=12){let [id,m]=skinMeshes.entries().next().value;gl.deleteBuffer(m.b);skinMeshes.delete(id);}skinMeshes.set(key,mesh(buildRelicShip(k)));}return skinMeshes.get(key);}
const landingPlumes=new Map();function landingPlume(stage){let key=stage;if(landingPlumes.has(key))return landingPlumes.get(key);let a=[],L=1.3+stage*1.85;for(let x of [-.82,.82])for(let z of [-2.5,-5.1]){let rings=[[0,.34],[-L*.20,.48],[-L*.58,.31],[-L,.025]];for(let j=0;j<rings.length-1;j++){let [y,r]=rings[j],[y2,r2]=rings[j+1],col=j===0?[.90,.96,1]:j===1?[.60,.78,.95]:[.32,.55,.78];for(let k=0;k<8;k++){let A=k*Math.PI/4,B=(k+1)*Math.PI/4,p=[x+Math.cos(A)*r,-.92+y,z+Math.sin(A)*r],q=[x+Math.cos(B)*r,-.92+y,z+Math.sin(B)*r],v=[x+Math.cos(B)*r2,-.92+y2,z+Math.sin(B)*r2],w=[x+Math.cos(A)*r2,-.92+y2,z+Math.sin(A)*r2];tri(a,p,q,v,col);tri(a,p,v,w,col);}}}let m=mesh(a);landingPlumes.set(key,m);return m;}
function drawLandingThrusters(){if(mode!=="landing"||!landing)return;let l=landing,t=l.t,q=clamp(t/l.brakeTime,0,1),brake=t<l.brakeTime?l.profile.power*easeLanding(0,.23,q)*(1-easeLanding(.55,1,q)):0,hover=.24*easeLanding(.42,.95,q)*(1-easeLanding(l.alignEnd+(l.descent||5)*.70,l.alignEnd+(l.descent||5),t)),level=Math.max(brake,hover);if(level<.02)return;gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.depthMask(false);gl.uniform1f(u.effectAlpha,.07+.30*level);draw(landingPlume(Math.max(0,Math.min(5,Math.round(level*5)))));gl.uniform1f(u.effectAlpha,1);gl.depthMask(true);gl.disable(gl.BLEND);}
let shockMesh=null;
let condensationMesh=null;function drawWingCondensation(){if(mode!=='flight'||photo||cockpit)return;
const moisture=Math.max(cloudEntry,worldWeather.strength);
const vapor=moisture*(.09*smooth(215,300,speed)+.084*smooth(1.6,3.5,air.load));
if(vapor<.015)return;if(!condensationMesh){let a=[];for(let sign of [-1,1]){let co=[.74,.83,.89];tri(a,[sign*2,.3,1],[sign*7,.4,-4],[sign*7,.38,-7],co);tri(a,[sign*2,.3,1],[sign*7,.38,-7],[sign*4,.2,-4],co);}condensationMesh=mesh(a);}gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.uniform1f(u.effectAlpha,vapor);draw(condensationMesh);gl.uniform1f(u.effectAlpha,1);gl.depthMask(true);gl.disable(gl.BLEND);}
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

function refreshExpSettings(){$('settlementTracking').checked=settlementTracking;$('envSound').checked=expSound;$('envWeather').checked=expWeather;$('envDay').checked=expDay;$('musicLevel').value=musicLevel;$('ambienceLevel').value=ambienceLevel;}
function applyExpSettings(){settlementTracking=$('settlementTracking').checked;musicLevel=Number($('musicLevel').value);ambienceLevel=Number($('ambienceLevel').value);try{localStorage.setItem('flight.audio.mix',JSON.stringify({music:musicLevel,ambience:ambienceLevel}));}catch(e){}expSound=$('envSound').checked;expWeather=$('envWeather').checked;expDay=$('envDay').checked;try{localStorage.setItem('flight.exp.preferences',JSON.stringify({sound:expSound,weather:expWeather,day:expDay,settlementTracking}));}catch(e){}saveExp();}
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
function geometryBuilder(arr){const quad=(a,b,c,d,col)=>{tri(arr,a,b,c,col);tri(arr,a,c,d,col);};function block(x,y,z,sx,h,sz,col){let A=[x-sx,y,z-sz],B=[x+sx,y,z-sz],C=[x+sx,y,z+sz],D=[x-sx,y,z+sz],E=[x-sx,y+h,z-sz],F=[x+sx,y+h,z-sz],G=[x+sx,y+h,z+sz],H=[x-sx,y+h,z+sz];quad(A,B,F,E,col.map(v=>v*.8));quad(B,C,G,F,col.map(v=>v*.65));quad(C,D,H,G,col.map(v=>v*.9));quad(D,A,E,H,col.map(v=>v*.76));quad(E,F,G,H,col);}
function column(x,y,z,r,h,r2,col,n=8){for(let i=0;i<n;i++){let a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n,A=[x+r*Math.cos(a),y,z+r*Math.sin(a)],B=[x+r*Math.cos(b),y,z+r*Math.sin(b)],C=[x+r2*Math.cos(b),y+h,z+r2*Math.sin(b)],D=[x+r2*Math.cos(a),y+h,z+r2*Math.sin(a)],cc=col.map(v=>v*(.72+.28*(.5+.5*Math.sin(a+1))));quad(A,B,C,D,cc);tri(arr,D,C,[x,y+h,z],col);}}
return {quad,block,column};}
function lmGeometry(s){let a=[],{quad,block,column}=geometryBuilder(a),stone=palettes[region(s.x,s.z)].map(v=>Math.max(.22,v*.55+.20)),dark=[.15,.19,.21],base=(x,z)=>ground(s.x+x,s.z+z);if(s.kind==='temple'){for(let z of [-17,17])for(let x of [-22,-11,11,22]){let y=base(x,z);column(x,y-.7,z,2.1,17,1.65,stone);block(x,y+16,z,2.7,1.4,2.7,stone);}for(let x of [-22,22]){let y=base(x,0);for(let k=-1;k<=1;k++)block(x,y-2,k*10,2.5,4+hash(s.i+k,s.j)*7,4,stone);}for(let j=0;j<4;j++){let y=base(0,29);block(0,y-1+j*.5,29+j*2,9-j,1,2,stone);}}
else if(s.kind==='observatory'){let y=base(0,-17);column(0,y-2,-17,11,12,11,stone,16);for(let j=0;j<5;j++){let t=j*Math.PI/10,u=(j+1)*Math.PI/10;for(let i=0;i<16;i++){let a0=i*Math.PI/8,a1=(i+1)*Math.PI/8,P=(t,a)=>[11*Math.cos(t)*Math.cos(a),y+10+11*Math.sin(t),-17+11*Math.cos(t)*Math.sin(a)];quad(P(t,a0),P(t,a1),P(u,a1),P(u,a0),i===3||i===4?dark:[.58,.62,.62]);}}for(let x of [-13,13])column(x,base(x,13),13,1,8,1.4,stone);}
else if(s.kind==='wreck'){let wreck=buildRelicShip(['stock','summit','cliff','water'][Math.floor(hash(s.i,s.j)*4)]),angle=hash(s.i+99,s.j)*6.28,cs=Math.cos(angle),sn=Math.sin(angle);let y=base(0,-14)+1;for(let i=0;i<wreck.length;i+=6){let x=wreck[i],z=wreck[i+2];a.push(x*cs+z*sn,y+wreck[i+1]+x*.15,-14+z*cs-x*sn,wreck[i+3]*.58,wreck[i+4]*.56,wreck[i+5]*.50);}for(let j=0;j<8;j++){let x=12*Math.sin(j*2.4),z=12*Math.cos(j*2.4)-14;block(x,base(x,z)-.3,z,1+hash(j,s.i),.5,.7,dark);}}
else if(s.kind==='arch'){let y=Math.max(base(-19,-17),base(19,-17));let rings=[];for(let i=0;i<=12;i++){let t=i*Math.PI/12,x=-19*Math.cos(t),h=y+27*Math.sin(t),r=3.5+hash(i+s.i,s.j)*1.7;let pts=[];for(let j=0;j<8;j++){let q=j*Math.PI/4;pts.push([x+Math.cos(t)*Math.cos(q)*r,h-Math.sin(t)*Math.cos(q)*r,-17+Math.sin(q)*r]);}rings.push(pts);}for(let i=0;i<12;i++)for(let j=0;j<8;j++)quad(rings[i][j],rings[i][(j+1)%8],rings[i+1][(j+1)%8],rings[i+1][j],stone.map(v=>v*(.78+.22*hash(i,j))));for(let x of [-19,19])column(x,base(x,-17)-1,-17,5,Math.max(2,y-base(x,-17)+2),4,stone);}
else if(s.kind==='monolith'){for(let j=0;j<5;j++){let q=j*Math.PI*2/5,x=17*Math.sin(q),z=17*Math.cos(q),y=base(x,z);column(x,y-1,z,2.8,13+j*3,.8,stone,5);column(x,y+12+j*3,z,.8,3,0,[.55,.73,.77],5);}}
else if(s.kind==='crater'||s.kind==='island'||s.kind==='falls'){for(let j=0;j<3;j++){let x=8*Math.sin(j*2.1),z=8*Math.cos(j*2.1),y=base(x,z);column(x,y-.4,z,1.3,3,.6,stone,6);}}
if(s.kind==='falls'&&s.edge){let e=s.edge;for(let j=0;j<36;j++){let u=.12+j*.021,v=u+.017,nx=-e.dz/e.L,nz=e.dx/e.L,du=riverBend(e,u),dv=riverBend(e,v),px=e.x+e.dx*u+nx*du,pz=e.z+e.dz*u+nz*du,qx=e.x+e.dx*v+nx*dv,qz=e.z+e.dz*v+nz*dv;for(let l=-1;l<=1;l++){let off=l*e.width*.24,ww=e.width*.08,x=px+nx*off,z=pz+nz*off,X=qx+nx*off,Z=qz+nz*off;let a0=hydrology(x,z,naturalHeight(x,z),region(x,z)),b0=hydrology(X,Z,naturalHeight(X,Z),region(X,Z));if(!a0||!b0||a0.depth<.08||b0.depth<.08)continue;let p=[x-s.x+nx*ww,a0.level+.045,z-s.z+nz*ww],q=[x-s.x-nx*ww,a0.level+.045,z-s.z-nz*ww],r=[X-s.x-nx*ww,b0.level+.045,Z-s.z-nz*ww],t=[X-s.x+nx*ww,b0.level+.045,Z-s.z+nz*ww];quad(p,q,r,t,[.77,.87,.88]);}}}
// The survey terminal is accessible outside every structure, including the wreck.
const trim=[.68,.475,.245],light=[.43,.82,.865];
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
   column(10.94*Math.cos(a),y,-17+10.94*Math.sin(a),.34,8.4,.23,dark,5);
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
 if((positionTimer+=dt)>=4+saveBackoff){positionTimer=saveBackoff=0;saveLocation()}if(!document.getElementById('devFreezeTime')?.checked) expedition.clock=(expedition.clock+dt/1500)%1;let p=pos.slice();if(expDistancePos){let d=Math.hypot(p[0]-expDistancePos[0],p[1]-expDistancePos[1],p[2]-expDistancePos[2]);if(d<Math.max(1000,speed*dt*2+150)){expedition.stats.distance+=d;if(riding)progress.trailMetres+=Math.hypot(p[0]-expDistancePos[0],p[2]-expDistancePos[2]);let steps=Math.min(24,Math.floor(d/EXP_CELL));for(let i=1;i<=steps;i++){let x=lerp(expDistancePos[0],p[0],i/(steps+1)),z=lerp(expDistancePos[2],p[2],i/(steps+1)),key=Math.floor(x/EXP_CELL)+','+Math.floor(z/EXP_CELL);if(expedition.cells[key]===undefined){let b=region(x,z);expedition.cells[key]=b;expedition.biomes[b]=1;}}}}expDistancePos=p;expedition.stats.speed=Math.max(expedition.stats.speed,(riding?bikeSpeed:mode==="flight"?speed:0)*3.6);expedition.stats.altitude=Math.max(expedition.stats.altitude,p[1]);let k=Math.floor(p[0]/EXP_CELL)+','+Math.floor(p[2]/EXP_CELL);if(k!==expCell||tick%120===0){expCell=k;let b=region(p[0],p[2]);if(!expedition.biomes[b]){expedition.biomes[b]=1;dirtyExp();}expedition.cells[k]=b;if(tick%120===0&&t-lastAtlasTrim>12000){lastAtlasTrim=t;let cells=Object.keys(expedition.cells);for(let i=0;i<cells.length-24000;i++)delete expedition.cells[cells[i]];}dirtyExp();}if(t-expSaveTime>15000){expSaveTime=t;if(riding)saveProgress();if(expDirty||active)saveExp();}if(t-weatherScan>550){weatherScan=t;let k=region(p[0],p[2]),q=noise(p[0]/28000+expedition.clock*2,p[2]/28000-expedition.clock*1.5);let strength=expWeather?smooth(.56,.84,q)*smooth(2500,4400,lumenRange(p[0],p[2])):0,kind=strength<.05?'Clear':snowBiomes.has(k)||p[1]>5000?'Snow':dryBiomes.has(k)?'Sandstorm':q>.78?'Thunderstorm':q>.66?'Rain':'Mist';if(expWeather){
 for(const site of [stations.storm,stations.ice]){
  const center=site===stations.storm?balloonPosition():[site.x+550*Math.sin(weatherClock*.05),0,site.z];
  const band=1-smooth(900,5200,Math.hypot(p[0]-center[0],p[2]-center[2]));
  if(band>strength){strength=band;kind=site.weather}
 }
}
worldWeather={kind,strength,storm:kind==='Thunderstorm'?strength:0};}if(tick%8===1){scanLandmarks(t);let visited=townList.find(v=>townDist(v)<350);if(visited&&!expedition.sites['town:'+visited.id]){expedition.sites['town:'+visited.id]={name:visited.id==='lumen'?'Lumen Outpost':'Settlement',kind:'town',x:visited.x,z:visited.z,looted:!!progress.claimed[visited.id]};dirtyExp();}}}
let clock=expDay?expedition.clock:.5,sun=Math.sin((clock-.25)*Math.PI*2);worldLight=.20+.80*smooth(-.14,.22,sun);worldTwilight=(1-smooth(.04,.32,Math.abs(sun)))*smooth(-.27,.02,sun);worldAurora=(1-smooth(-.35,-.04,sun))*((snowBiomes.has(expedition.cells[expCell])||Math.abs(pos[2])>900000)&&noise(pos[0]/55000,Math.floor(clock*4))>.48?1:0);if(!expWeather)worldWeather={kind:'Clear',strength:0,storm:0};weatherClock+=active?dt:0;shock=Math.max(0,shock-dt);const sonic=soundSpeed();let mach=speed>sonic*(wasMach?.978:1);if(active&&mode==='flight'&&!photo&&mach&&!wasMach){shock=1.25;sonicSound();}wasMach=mach;}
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
function drawExpFX(t,dt,cf,cr,cu){ride.impact=Math.max(0,ride.impact-dt);const fxScale=cockpit&&mode==="flight"&&!photo?1:.65;let w=Math.round(innerWidth*fxScale),h=Math.round(innerHeight*fxScale);if(w!==fxW||h!==fxH){fxW=fxCanvas.width=w;fxH=fxCanvas.height=h;fxW=w;fxH=h;}let s=worldWeather.strength,kind=worldWeather.kind,cloud=mode==='flight'&&!photo?cloudEntry:0,need=(ride.impact>0&&!photo&&mode==="walk")||!!swim||(s>.03&&expWeather)||cloud>.05||(cockpit&&mode==='flight'&&!photo);if(!need&&!fxWasDrawn)return;fx.clearRect(0,0,w,h);fxWasDrawn=need;if(ride.impact>0&&!photo&&mode==="walk"){
 let edge=fx.createRadialGradient(w*.5,h*.5,h*.14,w*.5,h*.5,w*.58);
 edge.addColorStop(0,"transparent");edge.addColorStop(1,"rgba(98,30,20,"+ride.impact+")");
 fx.fillStyle=edge;fx.fillRect(0,0,w,h);
}if(swim){fx.fillStyle='rgba(13,92,111,.15)';fx.fillRect(0,0,w,h);for(let i=0;i<22;i++){let x=hash(i,18)*w,y=((hash(i,26)+t*.00006)%1)*h;fx.strokeStyle='#b6dce329';fx.beginPath();fx.arc(x,h-y,1+hash(i,3)*3,0,Math.PI*2);fx.stroke();}}else if(s>.03&&expWeather){let count=Math.round(s*[24,55,105][cfg.quality]);if(kind==='Rain'||kind==='Thunderstorm'||kind==='Snow'||kind==='Sandstorm'){let snow=kind==='Snow',sand=kind==='Sandstorm';fx.lineWidth=snow?1.8:1;for(let i=0;i<count;i++){let x=((hash(i,911)+t*.00006*(sand?2:.5))%1)*w,y=((hash(i,377)+t*(snow?.00012:.00065)*(1+hash(i,11)))%1)*h;fx.strokeStyle=snow?'rgba(245,250,255,.30)':sand?'rgba(234,194,135,.20)':'rgba(193,220,239,.22)';fx.beginPath();fx.moveTo(x,y);fx.lineTo(x+(snow?2:sand?18:3),y+(snow?2:sand?3:13));fx.stroke();}}if(worldWeather.storm>.5){let phase=(t*.001)%19;if(phase>18.8){let a=1-(phase-18.8)/.2;fx.fillStyle='rgba(220,235,255,'+(.19*a)+')';fx.fillRect(0,0,w,h);let x=w*(.22+.56*hash(Math.floor(t/19000),8)),y=h*.06;fx.strokeStyle='rgba(220,235,255,'+(.7*a)+')';fx.lineWidth=2;fx.beginPath();fx.moveTo(x,y);for(let j=0;j<8;j++){x+=(hash(j,Math.floor(t/19000))-.5)*w*.055;y+=h*.06;fx.lineTo(x,y);}fx.stroke();}}}if(cloud>.05){fx.fillStyle='rgba(220,230,237,'+Math.min(.20,cloud*.16)+')';fx.fillRect(0,0,w,h);}if(cockpit&&mode==='flight'&&!photo){let gradient=fx.createLinearGradient(0,h*.72,0,h);gradient.addColorStop(0,'#26343de8');gradient.addColorStop(1,'#090f16');fx.fillStyle=gradient;fx.beginPath();fx.moveTo(0,h);fx.lineTo(0,h*.88);fx.lineTo(w*.24,h*.78);fx.lineTo(w*.40,h*.73);fx.lineTo(w*.60,h*.73);fx.lineTo(w*.76,h*.78);fx.lineTo(w,h*.88);fx.lineTo(w,h);fx.fill();fx.strokeStyle='#1b2834';fx.lineWidth=9;fx.beginPath();fx.moveTo(0,h*.1);fx.lineTo(w*.18,h*.74);fx.moveTo(w,h*.1);fx.lineTo(w*.82,h*.74);fx.stroke();fx.fillStyle='#e0e3e4';fx.font=Math.max(11,w*.019)+'px monospace';fx.textAlign='center';fx.fillText(Math.round(speed*3.6)+' KM/H',w*.39,h*.88);fx.fillText(Math.round(pos[1])+' M',w*.61,h*.88);fx.font=Math.max(10,w*.012)+'px monospace';fx.fillText('HDG '+(Math.round(((yaw*180/Math.PI)%360+360)%360)%360).toString().padStart(3,'0')+'   |   MACH '+(speed/soundSpeed()).toFixed(2),w*.5,h*.94);const vel=airVelocity(),vs=Math.round(vel[1]);
fx.fillStyle='#d7dddb';fx.fillText(air.load.toFixed(1)+' G     '+(vs>0?'+':'')+vs+' M/S',w*.5,h*.805);
fx.strokeStyle='#d4d7d8';fx.lineWidth=1;
fx.beginPath();fx.moveTo(w*.47,h*.48);fx.lineTo(w*.49,h*.48);fx.lineTo(w*.5,h*.49);fx.lineTo(w*.51,h*.48);fx.lineTo(w*.53,h*.48);fx.stroke();fx.textAlign='left';}}
// Offline procedural soundscape. A separate, gain-capped effects bus keeps the score in front.
let nextBubble=0;
let audioLastUpdate=-Infinity,audioAnimal=null,nextAnimal=0,nextThunder=0,lastAudioStep=-Infinity,audioHabitat='plains',audioHabitatKey='',audioMode='',audioEventCount=0;
function noteAudioAnimal(kind,x,y,z){if(!active||!expSound||swim||!onGround()||kind==='fish'||kind==='ray')return;let d=Math.hypot(x-pos[0],y-pos[1],z-pos[2]);if(d>100||audioAnimal&&audioAnimal.d<=d)return;audioAnimal={kind,x,y,z,d};}
function audioNoiseBuffer(seconds,seed,decay){let n=Math.floor(ac.sampleRate*seconds),b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0),v=0,r=seed|0;for(let i=0;i<n;i++){r=(Math.imul(r,1664525)+1013904223)|0;let w=(r>>>0)/2147483648-1;v=decay*v+(1-decay)*w;d[i]=Math.max(-1,Math.min(1,v*2.1+w*.10));}let fade=Math.min(Math.floor(ac.sampleRate*.025),Math.floor(n/2));for(let i=0;i<fade;i++){let k=i/fade;d[i]*=k;d[n-1-i]*=k;}return b;}
function audioPanner(dest){if(!ac.createPanner)return null;let p=ac.createPanner();p.panningModel=spatialAudio?'HRTF':'equalpower';p.distanceModel='inverse';p.rolloffFactor=0;p.setPosition(0,0,-2);p.connect(dest);return p;}
function audioDirection(p,x,y,z){if(!p)return;let len=Math.max(1,Math.hypot(x,y,z)),now=ac.currentTime,px=x/len*3,py=y/len*3,pz=-z/len*3;if(p.positionX){p.positionX.setTargetAtTime(px,now,.20);p.positionY.setTargetAtTime(py,now,.20);p.positionZ.setTargetAtTime(pz,now,.20);}else p.setPosition(px,py,pz);}
function initEnvAudio(){if(!ac||expAudio)return;try{let bus=ac.createGain(),limit=ac.createDynamicsCompressor(),context=ac.createBiquadFilter();bus.gain.value=0;limit.threshold.value=-26;limit.knee.value=10;limit.ratio.value=8;limit.attack.value=.018;limit.release.value=.35;context.type='lowpass';context.frequency.value=1600;context.Q.value=.25;bus.connect(context);context.connect(limit);limit.connect(audioMaster||ac.destination);let sources=[];for(let [type,decay,cutoff,seed] of [['wind',.96,500,7],['rain',.55,1350,19],['water',.87,950,29],['forest',.90,620,41],['underwater',.985,170,52],['cabin',.992,135,67],['sand',.78,720,81],['coast',.98,380,93],['insects',.68,1250,105]]){let src=ac.createBufferSource(),filter=ac.createBiquadFilter(),g=ac.createGain();src.buffer=audioNoiseBuffer(4.7,seed,decay);src.loop=true;filter.type=type==='insects'?'bandpass':'lowpass';filter.frequency.value=cutoff;filter.Q.value=type==='insects'?1.1:.32;g.gain.value=0;src.connect(filter);filter.connect(g);let p=['wind','water','forest','coast','insects'].includes(type)?audioPanner(bus):null;if(p)g.connect(p);else g.connect(bus);src.start(0,seed%4);sources.push({type,src,filter,gain:g,p});}expAudio={sources,bus,context,noise:audioNoiseBuffer(2.8,251,.78)};}catch(e){expAudio={sources:[]};}}
function audioProfile(modeName,habitat,velocity,weather,wind,water,under,cock,t){let flight=modeName==='flight'||modeName==='landing'||modeName==='takeoff',grounded=modeName==='walk'||modeName==='landed',v=clamp(Math.log1p(Math.max(0,velocity)/65)/4,0,1),gust=.80+.20*Math.sin(t*.65),wet=weather.kind==='Rain'||weather.kind==='Thunderstorm',forest=['forest','tropical','wetland'].includes(habitat),dry=habitat==='desert',cold=habitat==='cold'||habitat==='mountain';if(under)return {wind:0,rain:0,water:.065,forest:0,underwater:.115,cabin:0,sand:0,coast:0,insects:0};return {wind:(flight?.045+.11*v: .020+Math.min(.04,wind*.0014))*gust*(cock?.27:1)*(cold?1.15:1),rain:(wet?.06*weather.strength:weather.kind==='Snow'?.014*weather.strength:0)*(cock?.4:1),water:grounded?water*.85:0,forest:grounded&&forest?.052*(.7+.3*Math.sin(t*.37)):grounded&&habitat==='plains'?.015:0,underwater:0,cabin:flight&&cock?.025+.025*v:0,sand:dry||weather.kind==='Sandstorm'?(grounded?.038:.025)*(.5+weather.strength*.5)*(cock?.28:1):0,coast:grounded&&habitat==='coast'?.035*(.65+.35*Math.sin(t*.45)):0,insects:grounded&&['tropical','wetland','forest'].includes(habitat)?.015:0};}
let ambientWater={x:Infinity,z:Infinity,t:-Infinity,level:0,dir:[0,0]};
function stationHabitat(x,z){
 const s=outpostAt(x,z);
 if(!s)return '';
 if(s.sea||s===stations.cape||s===stations.reef)return 'coast';
 if(s===stations.pine||s===stations.meadow)return 'forest';
 if(s===stations.ice||s===stations.peak)return 'cold';
 return '';
}
function updateEnvAudio(){if(!ac||ac.state!=='running')return;audioLastUpdate=performance.now();if(!expSound&&!expAudio)return;initEnvAudio();if(!expAudio?.bus)return;let enable=expSound&&active&&!expUI&&ambienceLevel>0,now=ac.currentTime,x=pos[0],z=pos[2],key=Math.floor(x/250)+','+Math.floor(z/250);if(enable&&key!==audioHabitatKey){audioHabitatKey=key;audioHabitat=animalHabitat(region(x,z));}if(enable&&onGround()&&!swim&&(audioLastUpdate-ambientWater.t>2400||Math.hypot(x-ambientWater.x,z-ambientWater.z)>16)){ambientWater={x,z,t:audioLastUpdate,level:0,dir:[0,0]};for(let [dx,dz] of [[0,0],[12,0],[-12,0],[0,12],[0,-12],[28,0],[-28,0],[0,28],[0,-28],[55,0],[-55,0],[0,55],[0,-55]]){if(waterAt(x+dx,z+dz)>.15||seaDepth(x+dx,z+dz)>1){ambientWater.level=.085*(1-Math.hypot(dx,dz)/85);ambientWater.dir=[dx,dz];break;}}}let cock=cockpit&&mode==='flight',velocity=riding?bikeSpeed:speed,v=clamp(Math.log1p(Math.max(0,velocity)/(riding?12:65))/4,0,1),weights=audioProfile(mode,stationHabitat(x,z)||audioHabitat,velocity,worldWeather,riding?Math.hypot(windX-bikeSpeed*Math.sin(yaw),windZ-bikeSpeed*Math.cos(yaw)):Math.hypot(windX,windZ),ambientWater.level,!!swim,cock,now),sum=Object.values(weights).reduce((a,b)=>a+b,0),scale=Math.min(1,.18/Math.max(.001,sum));let mix=Math.min(.32,ambienceLevel/100*.42);if(musicEnabled&&musicLevel>0)mix=Math.min(mix,.16*musicLevel/85);expAudio.bus.gain.setTargetAtTime(enable?mix:0,now,.24);expAudio.context.frequency.setTargetAtTime(swim?330:cock?620:1600,now,.6);for(let s of expAudio.sources){s.gain.gain.setTargetAtTime(enable?weights[s.type]*scale:0,now,.55);if(s.type==='wind')s.filter.frequency.setTargetAtTime(cock?175:280+v*440,now,.6);if(s.type==='water')s.filter.frequency.setTargetAtTime(swim?180:950,now,.6);if(s.p){let model=spatialAudio?'HRTF':'equalpower';if(s.p.panningModel!==model)s.p.panningModel=model;if(s.type==='wind')audioDirection(s.p,windX-(riding?bikeSpeed*Math.sin(yaw):0),.2,windZ-(riding?bikeSpeed*Math.cos(yaw):0));else if(s.type==='water'||s.type==='coast')audioDirection(s.p,ambientWater.dir[0],-.5,ambientWater.dir[1]);else audioDirection(s.p,-2,.4,1);}}
if(!enable)return;
 if(swim&&now>=nextBubble){
  nextBubble=now+3.5+Math.random();
  audioCue('splash',.023,.45,0,1,.4);
 }
 if(audioMode!==mode+(swim?':swim':'') ){if(swim||audioMode.endsWith(':swim'))audioCue('splash',.06,.65,0,0,1);else if(mode==='landed'&&audioMode==='landing')audioCue('impact',.045,.65,0,-1,0);audioMode=mode+(swim?':swim':'');}if(audioAnimal&&audioAnimal.d<100&&now>=nextAnimal&&!swim&&onGround()){let a=audioAnimal;nextAnimal=now+6+Math.random()*9;animalCall(a);}if(worldWeather.storm>.5&&now>=nextThunder){nextThunder=now+16+Math.random()*18;audioCue('thunder',.075,1.8,windX,1,windZ);}}
function audioCue(kind,vol,d,x,y,z){if(!ac||!expSound||!active||!expAudio?.bus||ac.state!=='running'||audioEventCount>=5)return;try{let t=ac.currentTime,src=ac.createBufferSource(),filter=ac.createBiquadFilter(),g=ac.createGain(),p=spatialAudio?audioPanner(expAudio.bus):null;src.buffer=expAudio.noise;src.playbackRate.value=kind==='thunder'?.48:kind==='splash'?.85:1.15;filter.type='lowpass';filter.frequency.value=kind==='thunder'?115:kind==='impact'?230:kind==='sand'?620:kind==='snow'?460:kind==='splash'?850:kind==='gravel'?1050:720;filter.Q.value=.35;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+Math.min(.055,d*.25));g.gain.exponentialRampToValueAtTime(.0001,t+d);src.connect(filter);filter.connect(g);g.connect(p||expAudio.bus);audioDirection(p,x,y,z);audioEventCount++;src.start(t,Math.random()*.45);src.stop(t+d+.02);src.onended=()=>{audioEventCount=Math.max(0,audioEventCount-1);src.disconnect();filter.disconnect();g.disconnect();p?.disconnect();};}catch(e){}}
function audioFootstep(impact){if(!ac||swim||mode!=='walk'||ac.currentTime-lastAudioStep<.13)return;lastAudioStep=ac.currentTime;let kind=audioHabitat==='cold'?'snow':audioHabitat==='desert'?'sand':audioHabitat==='mountain'?'gravel':impact?'impact':'earth';audioCue(kind,impact?.085:.048,impact?.32:.18,0,-1,0);}
function animalCall(a){if(audioEventCount>=5||!expAudio?.bus)return;let type=a.kind,bird=['bird','eagle','gull'].includes(type),small=['fox','rabbit','penguin','turtle'].includes(type);if(type==='rabbit'||type==='turtle')return;let base=bird?450:type==='elephant'?72:type==='wolf'?170:type==='bear'?95:type==='seal'?160:small?230:135,d=bird?.45:type==='wolf'?1.4:.85,vol=.045*Math.max(.06,1-a.d/110);try{let t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain(),f=ac.createBiquadFilter(),p=spatialAudio?audioPanner(expAudio.bus):null;o.type=bird?'sine':'triangle';o.frequency.setValueAtTime(base*.86,t);o.frequency.exponentialRampToValueAtTime(base*1.14,t+d*.28);o.frequency.exponentialRampToValueAtTime(base*.67,t+d*.86);f.type='lowpass';f.frequency.value=bird?800:420;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+d*.22);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(f);f.connect(g);g.connect(p||expAudio.bus);audioDirection(p,a.x-pos[0],a.y-pos[1],a.z-pos[2]);audioEventCount++;o.start(t);o.stop(t+d+.03);o.onended=()=>{audioEventCount=Math.max(0,audioEventCount-1);o.disconnect();f.disconnect();g.disconnect();p?.disconnect();};}catch(e){}}
function sonicSound(){audioCue('thunder',.11,.7,0,0,-1);}
window.addEventListener('pagehide',saveExp);document.addEventListener('visibilitychange',()=>{if(document.hidden){if(active)window.onblur();saveProgress();saveExp();}});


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
  let possible=!!localFeature(x,z,k,0);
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
  audioFootstep(true);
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
 audioFootstep(true);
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
   t.landed=step;t.vx*=.32;t.vz*=.32;t.vy=0;
   ride.impact=t.bail?.13:.46;audioFootstep(true);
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
   audioFootstep(true);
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
 if(impact>1.4)audioFootstep(true);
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
 const span=nozzleSpan.get(progress.skin)??3;
 const gain=.29+.45*air.spool;
 for(const side of [-1,1]){
  const at=i=>pos[i]-camera[i]+side*span*right[i]+.05*up[i]-9.47*forward[i];
  queueHalo(at(0),at(1),at(2),4.8,.13*gain,.72*gain,gain);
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
function syncSession(){if(!active)saveLocation();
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
   siteBox(s,x,y-4,z+12*k,1.2,10,1.25,pass?siteStone:siteWood);
   siteBox(s,x,y+5,z+k*10,1.4,1.3,2.7,siteDark,{overhead:true});
  }
  siteBox(s,x,y+6,z,1.35,1.45,13.5,pass?siteStone:siteWood,{overhead:true});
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
 for(const s of [stations.peak,stations.cape,stations.summit]){
  for(let j=0;j<7;j++){
   const r=Math.sqrt(49-j*j);
   siteBox(s,39,4+j,-36,r,1,r,j%2?siteSnow:siteStone);
  }
  siteBox(s,39,-1,-36,7,5,7,siteDark);
  siteBox(s,39,4,-29,1.1,5,.18,siteGreen);
  siteBox(s,39,7,-27,1,1.7,3,siteDark);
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
function makeStation(s,detail,lights=false,submerged=false){
 const arr=[],{block,quad,column}=geometryBuilder(arr);
 const slate=[.12,.18,.21],iron=[.26,.34,.37],ash=[.68,.72,.70],chalk=[.9,.87,.75],
   rust=[.81,.29,.09],amber=[1,.65,.19],wood=[.44,.28,.17],sea=[.08,.41,.43],glass=[.12,.26,.32];
 const y=s.y;
 const box=(x,b,z,w,h,d,c)=>block(x,y+b,z,w,h,d,c);
 const pole=(x,b,z,r,h,c,r2=r)=>column(x,y+b,z,r,h,r2,c,8);
 function house(x,b,z,w,d,roof){
  box(x,b-.9,z,w,1.35,d,iron);
  box(x,b+.45,z,w,3.7,d,wood);
  for(const side of [-1,1]){
   const a=[x-w-.6,y+b+4,z+side*(d+.6)],c=[x+w+.6,y+b+4,z+side*(d+.6)];
   quad(a,c,[c[0],y+b+6,z],[a[0],y+b+6,z],roof);
   const ex=x+side*w;
   tri(arr,[ex,y+b+4,z-d],[ex,y+b+4,z+d],[ex,y+b+6,z],wood);
   if(detail){
    box(x+side*w*.58,b+1.55,z-d-.09,w*.23,1.5,.09,slate);
    for(const k of [-1,1])box(x+side*w*.58+k*w*.105,b+1.68,z-d-.2,w*.092,1.22,.04,[.78,.56,.28]);
    box(x+side*(w-.18),b,z-d-.05,.14,4.12,.13,slate);
   }
  }
  box(x,b+.38,z-d-.1,1,2.7,.12,sea);
  box(x,b-.24,z-d-.65,1.45,.7,.55,wood);
  box(x+w*.6,b+4,z+1,.45,2.4,.4,iron);
  if(detail)for(let j=1;j<8;j++)box(x,b+j*.51,z-d-.016,w,.045,.016,[.32,.21,.14]);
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
  box(0,-.45,0,runwayHalfLength,.56,18,[.20,.23,.24]);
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
  box(0,-.4,0,23,.51,21,[.38,.37,.30]);
  for(const i of [-1,1])box(i*6,.11,0,.78,.05,9,chalk);
  box(0,.11,0,6,.05,.8,chalk);
  for(const i of [-1,1]){
   box(0,.11,i*18,20,.04,.25,amber);
   box(i*20,.11,0,.25,.04,18,amber);
  }
 }
 house(-12,0,44,7,5,s===stations.aspen?sea:rust);
 box(-54,-.2,34,2,2.7,1.5,iron);
 box(-54,.08,32.4,1.9,.58,.16,amber);
 for(let i=-3;i<=3;i++)box(-54+i*.43,.92,32.45,.09,1.2,.08,slate);
 // Segmented radio tower with signal cabinet and aerial.
 for(let i=0;i<8;i++)pole(-30,i*2,36,.5-i*.04,2,i%2?chalk:rust,.46-i*.04);
 box(-30,0,36,1.4,2.2,1.3,slate); box(-30,1,34.68,.83,.82,.06,sea);
 for(let k=0;k<3;k++)box(-30,11+k*1.7,36,2.4-k*.55,.13,.12,ash);
 box(-30,16,36,.23,.46,.23,amber);
 // Freight platform, rain canopy, pallet stacks and bicycle rack.
 box(28,-.5,41,7,1.28,4,wood);box(28,5,41,7.6,.28,4.6,sea);
 for(const side of [-1,1]){
  for(const z of [37.3,44.7])box(28+side*6.55,.7,z,.16,4.4,.16,iron);
  crate(28+side*4.3,.8,40,1.31);
 }
 box(28,.7,36.98,7,.23,.09,amber);
 for(let i=-2;i<=2;i++)box(10+i*.91,0,41,.06,1.1,.55,iron);
 box(10,1,41,2,.12,.62,sea);
 if(detail){
  for(let k=0;k<5;k++)box(24+k*2,.76,36.84,.28,.17,.05,slate);
  for(let k=0;k<6;k++)box(-31+k*.36,1.32,34.59,.10,.19,.04,k%3?amber:chalk);
 }
 if(s.trail){
  const [x,b,z]=s.trail.at(-1);
  house(x,b,z+10,5,4,rust);
  for(const [i,[a,h,c]] of s.trail.entries()){
   const [sx,sy,sz]=s.signs[i];
   box(sx,sy-.55,sz,.21,2.7,.21,wood);
   box(sx,sy+1.4,sz,.24,.49,.24,i%2?rust:sea);
   box(sx,sy+1.96,sz,.24,.22,.24,chalk);
   if(!i)continue;
   const [px,ph,pz]=s.trail[i-1],dx=a-px,dz=c-pz,len=Math.hypot(dx,dz);
   const v=(t,r,dh)=>[px+t*dx-r*dz/len,y+lerp(ph,h,t)+dh,pz+t*dz+r*dx/len];
   const planks=detail&&(i===5||i===6||s===stations.braid&&i===9);
   if(planks)for(const sign of [-1,1]){
    const edge=sign*2.7;
    quad(v(0,edge,-1),v(1,edge,-1),v(1,edge,.09),v(0,edge,.09),slate);
    for(let k=0;k<7;k++){
     const t=k/7;
     box(px+t*dx-edge*dz/len,lerp(ph,h,t)-.5,pz+t*dz+edge*dx/len,.11,.7,.11,ash);
    }
   }
   const n=planks?Math.ceil(len/1.5):1;
   for(let j=0;j<n;j++){
    const start=j/n,end=(j+(planks?.96:1))/n;
    quad(v(start,-2.7,.07),v(end,-2.7,.07),v(end,2.7,.07),v(start,2.7,.07),
      planks?(j%2?wood:[.53,.37,.23]):[.47,.35,.22]);
   }
  }
 }
 if(s.ruins){
  for(const x of [-20,20]){
   for(let j=0;j<5;j++)box(x,j*1.4,-32,1.6-j*.12,1.38,1.6-j*.12,chalk);
   box(x,7,-32,1.75,.55,1.75,iron);
   for(let i=0;i<(x<0?3:5);i++)box(x,1+i*.33,-30.54,.5,.12,.15,sea);
  }
  for(const x of [-3,3])box(x,0,-33,1,5,1.5,chalk);
  box(0,5,-33,4.2,1.1,1.65,iron);
  if(s!==stations.vault){
   box(0,0,-33,2,5,1.15,slate);
   box(0,1,-31.8,.55,.9,.15,amber);
  }
 }
 if(s===stations.vault)atlasRoom(box,quad,y,detail);
 if(s.lens)fieldTelescope(box,pole,quad,y,detail);
 return arr;
}
let personSite=null,stationMeshes=new Map(),freightMesh=null,signalMesh=null,personMesh=null,canopyMesh=null;
function drawFreight(){
 if(!campaignOn()||!operation().load||operation().load==='Courier')return;
 if(!freightMesh){
  const a=[],{block}=geometryBuilder(a);
  block(0,-1.62,-.6,1.35,.94,1.67,[.87,.33,.09]);
  for(const z of [-1.9,.72])block(0,-1.66,z,1.42,1.07,.105,[.22,.26,.28]);
  freightMesh=mesh(a);
 }
 draw(freightMesh);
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
  B(0,-.1,0,.65,.1,.60,ink);B(0,-.09,-.435,.52,.055,.012,gold);break;
 case 'glass':
  C(0,0,0,.33,.11,.33,gold,20);C(0,.11,0,.29,.12,.21,[.16,.62,.72],20);
  C(.1,.23,.07,.055,.01,.045,white,10);break;
 case 'motor':
  C(0,0,0,.26,.53,.26,teal,12);
  for(let j=0;j<4;j++)C(0,j*.12,0,.31,.045,.31,ink,12);
  C(0,.53,0,.08,.2,.08,gold);break;
 case 'radio':case 'battery':case 'kit':
  B(0,0,0,.39,.51,.22,id==='kit'?red:teal);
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
  if(id==='radio')C(.31,.5,0,.023,.52,.012,ink);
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
  B(0,0,0,.48,.44,.27,teal);B(0,.02,-.27,.44,.39,.022,ink);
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
 if(size>SIZE)return (size===1920?[13,18,24]:[10,14,20])[cfg.quality];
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
   pos=[x,y,z];distance+=travel*u;crashed=true;active=false;syncSession();cgPlay(false);keys={};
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
}else nextGroundFrame=0;let realDt=last?Math.max(.001,(t-last)/1000):.016;let dt=Math.min(realDt,.075);last=t;fps=fps*.97+.03/realDt;flushTerrain();flushScenery();tick++;tuneResolution(realDt*1000,frameGround,targetFps);let scale=frameGround?groundRenderScale*cfg.groundResolution/100:renderScale*cfg.resolution/100,dpr=Math.min(devicePixelRatio,frameGround&&cfg.groundDetail<2?1:1.25);let w=Math.max(1,Math.round(innerWidth*dpr*scale)),h=Math.max(1,Math.round(innerHeight*dpr*scale));if(c.width!==w||c.height!==h){c.width=w;c.height=h;gl.viewport(0,0,w,h)}if(active&&!photo&&mode==="flight"){
airAdvance(dt);}if(active&&mode==="landing"){let l=landing;l.t+=dt;let t=l.t,old=pos.slice();if(t<l.brakeTime){let q=clamp(t/l.brakeTime,0,1),travel=l.brakeTime*brakeIntegral(q);pos[0]=l.start[0]+l.vx*travel;pos[2]=l.start[2]+l.vz*travel;pos[1]=l.start[1]+l.vy*travel+l.brakeLift*easeLanding(0,1,q);pitch=lerp(l.initialPitch,l.profile.tilt,easeLanding(0,.38,q))*(1-easeLanding(.52,1,q));roll=lerp(l.initialRoll,0,easeLanding(0,.8,q));yaw=l.heading;}else if(t<l.alignEnd){let liftEnd=l.brakeTime+l.liftTime,u=easeLanding(liftEnd,l.alignEnd,t);pos[0]=lerp(l.stopX,l.x,u);pos[2]=lerp(l.stopZ,l.z,u);pos[1]=lerp(l.stopY,l.clearance,easeLanding(l.brakeTime,liftEnd,t));yaw=l.heading;pitch=0;roll=0;}else{if(l.finalY===null){let finalY=l.y;for(let dx of [-7,0,7])for(let dz of [-7,0,7])finalY=Math.max(finalY,ground(l.x+dx,l.z+dz)+3);l.finalY=finalY;l.descent=Math.max(3.8,Math.min(16,Math.sqrt(Math.max(0,l.clearance-finalY))*.28))/(1+(routeState.index>=14?.12:0));}let v=easeLanding(l.alignEnd,l.alignEnd+l.descent,t);pos[0]=l.x;pos[2]=l.z;pos[1]=lerp(l.clearance,l.finalY,v);pitch=roll=0;if(v>=1){pos[1]=l.finalY;mode="landed";if(!guideOn||townDist(LUMEN)>3600)msg("LANDED · READY TO EXPLORE")}}if(mode==="landing"&&t<l.alignEnd)pos[1]=Math.max(pos[1],flightSurface(pos[0],pos[2])+7);let moved=Math.hypot(pos[0]-old[0],pos[1]-old[1],pos[2]-old[2]);distance+=moved;speed=mode==="landed"?0:moved/Math.max(.001,dt);}if(active&&mode==="takeoff"){// Match the outgoing velocity at the end of the vertical launch.
 const old=pos.slice(),t=launch.t=launch.t+dt>5-1e-8?5:launch.t+dt,u=smooth(0,2.6,t),q=clamp((t-2.2)/2.8,0,1);
 const v=q*q*(3-2*q),tail=2.8*q*q*(q-1)*85;
 const horizontal=110*v+tail*Math.cos(.18);
 pos[1]=launch.p[1]+launch.lift*u+65*v+tail*Math.sin(.18);
 pitch=.18*v;pos[0]=launch.p[0]+Math.sin(yaw)*horizontal;pos[2]=launch.p[2]+Math.cos(yaw)*horizontal;
 const moved=Math.hypot(pos[0]-old[0],pos[1]-old[1],pos[2]-old[2]);
 distance+=moved;speed=t>=5?85:moved/dt;
 if(t>=5){airReset();windX=windY=windZ=0;mode="flight";launch=null;landing=null;clearGroundScenery();if(performance.now()>=routeAlertEnd)msg("FLIGHT CONTROL RESTORED")}}if(active&&mode==="walk"&&!photo&&tumble)riderStep(dt);else if(active&&mode==="walk"&&!photo&&!swim&&riding)bikeStep(dt);else if(active&&mode==="walk"&&!photo&&!swim&&!riding){let a=(held("forward")?1:0)-(held("back")?1:0),b=(held("right")?1:0)-(held("left")?1:0),sprint=held("sprint"),max=sprint?11:4.8,n=Math.max(1,Math.hypot(a,b)),alpha=1-Math.exp(-dt*(a||b?9:13));yaw+=((held("lookRight")?1:0)-(held("lookLeft")?1:0))*dt*1.5;pitch=clamp(pitch+((held("lookUp")?1:0)-(held("lookDown")?1:0))*dt,-1.35,1.35);walkVX+=((Math.sin(yaw)*a+Math.cos(yaw)*b)*max/n-walkVX)*alpha;walkVZ+=((Math.cos(yaw)*a-Math.sin(yaw)*b)*max/n-walkVZ)*alpha;if(jumpQueued&&jumpHeight<=.001){jumpVelocity=5.8;jumpHeight=.001;}jumpQueued=false;if(jumpHeight>0||jumpVelocity>0){jumpHeight+=(jumpVelocity-7.25*dt)*dt;jumpVelocity-=14.5*dt;if(jumpHeight<=0){landingBob=Math.min(.16,Math.abs(jumpVelocity)*.019);audioFootstep(true);jumpHeight=jumpVelocity=0;}}let ox=pos[0],oz=pos[2],steps=Math.max(1,Math.ceil(Math.hypot(walkVX,walkVZ)*dt/.18));let oldFoot=footGround(pos[0],pos[2]);function pass(x,z){if(groundBlocked(x,z,false,oldFoot+jumpHeight))return false;let h=footGround(x,z);if(h<=.1||h-oldFoot>=Math.max(.40,jumpHeight+.22)||oldFoot-h>=Math.max(.6,jumpHeight+.5)||waterAt(x,z)>=.65)return false;oldFoot=h;return true;}for(let i=0;i<steps&&(walkVX||walkVZ);i++){let x=pos[0]+walkVX*dt/steps,z=pos[2]+walkVZ*dt/steps;if(pass(x,z)){pos[0]=x;pos[2]=z;}else{if(pass(x,pos[2]))pos[0]=x;else walkVX=0;if(pass(pos[0],z))pos[2]=z;else walkVZ=0;}}let actual=Math.hypot(pos[0]-ox,pos[2]-oz)/Math.max(dt,.001),stride=sprint?2.6:1.8;let oldStep=Math.floor(walkPhase/Math.PI);walkPhase+=actual*dt*Math.PI*2/stride;if(jumpHeight<=.001&&actual>.7&&Math.floor(walkPhase/Math.PI)!==oldStep)audioFootstep(false);let amp=clamp(actual/max,0,1)*(jumpHeight>0?0:1),zoomFade=1/Math.max(1,viewFocal/.90);walkBob+=(Math.sin(walkPhase*2)*(sprint?.085:.043)*amp-walkBob)*(1-Math.exp(-dt*14));walkSway+=(Math.sin(walkPhase)*(sprint?.055:.027)*amp-walkSway)*(1-Math.exp(-dt*10));landingBob*=Math.exp(-dt*12);pos[1]=oldFoot+1.72+jumpHeight;}if(active&&swim&&!photo)swimStep(dt);if(photo)photoStep(dt);updateExp(t,dt);if(!active||performance.now()-audioLastUpdate>180)updateEnvAudio();watchGoals(dt);campaignTick(dt);if(campaignOn())campaignHud(t);boostFX+=((active&&mode==="flight"?air.spool*(1-air.brake):0)-boostFX)*(1-Math.exp(-dt*5));speedFX+=((active&&(mode==="flight"||mode==="landing")?clamp(Math.log1p(speed/150)/4,0,1):0)-speedFX)*(1-Math.exp(-dt*3));viewFocal+=((mode==="walk"?0.90*Math.pow(6,held("zoom")?Math.max(groundZoom,0.65):groundZoom):1.25-.065*speedFX-.045*boostFX)-viewFocal)*(1-Math.exp(-dt*8));if(gain){gain.gain.setTargetAtTime(active&&musicEnabled?1.05*musicLevel/85:0,ac.currentTime,.35);if(musicFilter)musicFilter.frequency.setTargetAtTime(swim?230:cockpit&&mode==='flight'?400:460,ac.currentTime,.55);if(musicPan.length&&tick%6===0){let l=ac.listener,fx=Math.sin(yaw),fz=-Math.cos(yaw);if(l.forwardX){l.forwardX.setTargetAtTime(fx,ac.currentTime,.35);l.forwardZ.setTargetAtTime(fz,ac.currentTime,.35);}else if(l.setOrientation)l.setOrientation(fx,0,fz,0,1,0);}}let f=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],r=[Math.cos(yaw),0,-Math.sin(yaw)],up=cross(f,r),rr=r.map((v,i)=>v*Math.cos(roll)+up[i]*Math.sin(roll)),uu=up.map((v,i)=>v*Math.cos(roll)-r[i]*Math.sin(roll));// Rotate visual airframe about its wing axis without rotating momentum.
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
}if(cockpit&&mode==='flight'&&!photo){cr=rr;cu=uu;}drawSky(camera,cf,cr,cu,fog,w/h,t/1000);currentCamera=camera;updateBeams(camera,f,uu);gl.uniform3fv(u.eye,camera);gl.uniform3fv(u.forward,cf);gl.uniform3fv(u.right,cr);gl.uniform3fv(u.up,cu);gl.uniform3fv(u.fog,fog);gl.uniform1f(u.aspect,w/h);gl.uniform1f(u.focal,viewFocal);gl.uniform1f(u.groundZoomFactor,mode==="walk"?Math.max(1,viewFocal/.90):1);gl.uniform1f(u.qualityFX,cfg.effects);gl.uniform1f(u.surfaceDetail,cfg.effects===2&&scale>.65?1:0);gl.uniform1f(u.worldTime,t/1000);gl.uniform1f(u.dayLight,worldLight);gl.uniform1f(u.solarPhase,expDay?expedition.clock:.5);gl.uniform1f(u.weatherHaze,swim?0:worldWeather.strength);gl.uniform1f(u.underSea,swim?1:0);let ix=Math.floor(pos[0]/SIZE),iz=Math.floor(pos[2]/SIZE),origin=ix+','+iz;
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
function visit(tile,checked=false){if(!checked&&!visible(tile))return;if(!ready(tile))return;let m=chunks.get(tile.k),split=runwayApproachTile(tile)||(tile.size>SIZE&&tile.dist<tile.size*(m.split?2.68:2.2))||(grounded&&tile.size<=SIZE&&tile.size>60&&tile.dist<({1920:900,960:550,480:320,240:150,120:125}[tile.size]||0)*[.85,1.2,1.65][cfg.groundDetail]*(tile.dist<150?1:zoomLOD)*(m.split?1.12:1));if(grounded&&tile.size>60&&tile.dist<650){let village=localVillage;if(village&&Math.abs(tile.cx-village.x)<tile.size*.5+110&&Math.abs(tile.cz-village.z)<tile.size*.5+110)split=true;}if(split){let children=[];for(let j=0;j<2;j++)for(let i=0;i<2;i++)children.push(node(tile.x*2+i,tile.z*2+j,tile.size/2));children.sort((a,b)=>a.dist-b.dist);let complete=true;for(let child of children)if(!ready(child))complete=false;if(complete){m.split=true;for(let child of children)visit(child);return}}m.split=false;draw(m);if(m.water)draw(m.water);if(grounded){nextGroundLeaves.set(tile.x+","+tile.z+","+tile.size,m);if(tile.size<=480)groundVisible.push({tile,m})}}
let roots=[],rx=Math.floor(lodX/root),rz=Math.floor(lodZ/root),viewDistance=(onGround()?cfg.groundView:cfg.view)*1000,rradius=Math.ceil(viewDistance/root);for(let z=rz-rradius;z<=rz+rradius;z++)for(let x=rx-rradius;x<=rx+rradius;x++){let n=node(x,z,root);if(n.dist<=viewDistance+root*.5&&visible(n))roots.push(n)}roots.sort((a,b)=>a.dist-b.dist);
// Coarse coverage first, but give near refinements a chance every few frames.
updateCanopy(camera,grounded);gl.uniform1f(u.cloudShade,grounded?cfg.groundClouds:cfg.clouds);gl.uniform1f(u.groundTextures,cfg.groundTextures);gl.uniform1f(u.groundPixels,h);gl.uniform1f(u.groundMaterial,reveal);gl.uniform1f(u.landPass,1);for(let n of roots)visit(n,true);gl.uniform1f(u.landPass,0);gl.uniform1f(u.groundMaterial,0);if(grounded){groundLeaves=nextGroundLeaves;if(!swim)drawGroundScenery(groundVisible);}
if(tick%90===0){for(let [k,m] of chunks)if(tick-m.used>480){freeMesh(m);chunks.delete(k)}let budget=[48,96,160][cfg.quality]*1024*1024;if(meshBytes>budget){let old=[...chunks].filter(([k,m])=>tick-m.used>2).sort((a,b)=>a[1].used-b[1].used);for(let [k,m] of old){freeMesh(m);chunks.delete(k);if(meshBytes<=budget)break}}}
if(tick%4===1){scanTowns(t);scanRelics(t);}if(!swim){drawTowns(t,grounded);drawRelics(grounded);drawLandmarks(t,grounded);}
drawStations(camera);drawWildlife(t);drawSeaFloor();drawBicycle();if(tick%8===1){updateTownHUD();let relic=nearestRelic();if(relic&&relic.d<20000+0*8000){let el=document.querySelector("#shipProgress");if(el)el.textContent+="\nCOSMETIC SIGNAL · "+SKINS[relic.r.type].name.toUpperCase()+"\n"+headingText(relic.r)+" · "+(relic.d>=1000?(relic.d/1000).toFixed(1)+" KM":Math.round(relic.d)+" M")+(mode==='walk'&&!swim&&relic.d<=3.5?"\n"+keyLabel(bindings.loot.find(Boolean))+" · COLLECT FINISH":"");}}if(!swim&&(!onGround()||cfg.groundPlants>0))drawDetails(camera,cf,cr,cu,w/h);if(tick%120===0)for(let [k,m] of detailCache)if(tick-m.used>240){gl.deleteBuffer(m.b);detailCache.delete(k)}if(!swim){if(mode==="walk"&&park){let saved=pos;pos=park.p;drawShip([Math.cos(park.yaw),0,-Math.sin(park.yaw)],[0,1,0],[Math.sin(park.yaw),0,Math.cos(park.yaw)],camera);pos=saved}else if(!cockpit||mode!=="flight"||photo)drawShip(rr,uu,f,camera);drawLandingGear(camera);}drawHalos(cf,cr,cu,w,h);drawClouds(camera,cf,cr,cu,fog,w/h,t/1000);drawMotion(dt);drawExpFX(t,dt,cf,cr,cu);if(shot){shot=false;saveScreenshot();}if(tick%8===1){expHUD();if(mode==='walk'&&!swim&&!tumble&&!progress.bicycle){let b=bicycleSite(townAt(pos[0],pos[2]));if(b&&Math.hypot(b.x-pos[0],b.z-pos[2])<3)msg(keyLabel(bindings.bike.find(Boolean))+' · DISCOVER LOST BICYCLE');}}flightDisplay(t);aimAt(camera,cf,cr,cu,w/h);if(tick%8===1||mode==="flight"&&tick%3===1)updateNotice(flightError||flightWarning()||(performance.now()<messageUntil?groundMessage:!$('guide').hidden?'':riding||swim||tumble||campaignOn()&&mode==="walk"?'':mode==="walk"?`${progress.bicycle?"ON FOOT · "+keyLabel(bindings.bike.find(Boolean))+" SUMMON BIKE":"ON FOOT"} · SHIP ${Math.round(Math.hypot(pos[0]-park.p[0],pos[2]-park.p[2]))} M · ${keyLabel(bindings.board.find(Boolean))} BOARD${nearbyFeatureText()}`:mode==="landed"?(groundReady()?`LANDED · ${keyLabel(bindings.board.find(Boolean))} EXIT · ${keyLabel(bindings.land.find(Boolean))} TAKE OFF`:"LANDED · LOADING LOCAL TERRAIN"):mode==="landing"?(landing.t<landing.brakeTime?"LANDING · RETRO BRAKING":landing.t<landing.alignEnd?"LANDING · SITE ALIGNMENT":"LANDING · CONTROLLED DESCENT"):flash>0?'TERRAIN WARNING':''),t)}updateQuickGuide();loadLocation();requestAnimationFrame(frame);
const devTime=document.getElementById('devTime');
if(devTime){
 const showTime=()=>{const m=Number(devTime.value);document.getElementById('devTimeLabel').textContent=String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');};
 devTime.value=Math.floor(expedition.clock*1440)%1440;
 showTime();
 devTime.oninput=()=>{expDay=true;document.getElementById('envDay').checked=true;expedition.clock=Number(devTime.value)/1440;showTime();dirtyExp();};
 document.getElementById('devSetTime').onclick=()=>{devTime.oninput();saveExp();};
}
const devButton=document.getElementById('devMaxShip');
if(devButton) devButton.onclick=function(){
 const status=document.getElementById('devMenuStatus');
 try {
  const key=PROGRESS_KEY+'.devBackup';
  try { if(!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(progress)); } catch(_) {}
  Object.assign(progress,{engine:SHIP_LEVEL_MAX,steer:SHIP_LEVEL_MAX,unlimited:true,bicycle:true});
  saveProgress();
  changeGuide(false);
  refreshResetPanel();
  updateTownHUD();
  status.textContent='Acceleration '+progress.engine+'/5 | Turning '+progress.steer+'/5 | Unlimited drive '+progress.unlimited+' | Bicycle '+progress.bicycle+(saveAvailable?' | Saved':' | Session only');
 } catch(e){status.textContent='Dev menu error: '+e.message;}
};
})();
