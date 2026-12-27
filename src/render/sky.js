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
// Weather cells used to switch from .38 to .82 occupancy and replace the
// entire cloud type as soon as one noise threshold was crossed. Keep each
// formation's identity deterministic, and fade additional cloudy-weather
// formations in/out over a continuous weather interval.
function cloudWeatherProfile(high,seed,choice,weather){
 const t=clamp((weather-.56)/.28,0,1),wet=t*t*(3-2*t);
 // Centre the opacity ramp so the expected coverage matches the old
 // .38/.82 (low deck) and .52 (high deck) occupancy.
 const chance=high?.5575:.4175+.44*wet;
 const u=clamp((chance-seed)/.075,0,1);
 const presence=u*u*(3-2*u);
 const kind=high?2:seed>.38?(choice<.64?4:1):choice<.46?0:choice<.64?1:choice<.83?2:choice<.94?3:4;
 return {kind,presence,wet};
}
// A 16x16 direct-mapped cache holds only world-fixed cell identities. The
// largest view examines 13x13 cells; distant travel replaces conflicting
// slots instead of accumulating formations. Weather and wind stay live.
const cloudCells=new Array(16*16);
function cloudCell(i,j){
 const index=(i&15)+((j&15)<<4);
 let cell=cloudCells[index];
 if(!cell||cell.i!==i||cell.j!==j){
  cell={i,j,decks:[]};
  for(let high=0;high<2;high++){
   const R=k=>cloudRandom(i,j,k+high*101),seed=R(0),choice=R(3);
   // A permanently absent cell cannot cross the original presence cutoff,
   // even at maximum wetness. High-deck coverage is independent of weather.
   const maximum=cloudWeatherProfile(high,seed,choice,1);
   if(maximum.presence<.006){cell.decks.push(null);continue;}
   cell.decks.push({seed,choice,kind:maximum.kind,highProfile:high?cloudWeatherProfile(high,seed,choice,0):null,shape:null});
  }
  cloudCells[index]=cell;
 }
 return cell;
}
function cloudFormation(cell,high,deck){
 if(deck.shape)return deck.shape;
 const R=k=>cloudRandom(cell.i,cell.j,k+high*101),kind=deck.kind;
 let base,thick,rx,rz,opacity;
 // Cumulus, stratus, cirrus, altocumulus, cumulonimbus.
 if(kind===0){base=950+R(4)*1900;thick=450+R(5)*1400;rx=2200+R(6)*4500;rz=rx*(.65+.35*R(7));opacity=.78;}
 else if(kind===1){base=450+R(4)*1000;thick=100+R(5)*260;rx=7000+R(6)*8000;rz=rx*(.35+.4*R(7));opacity=.43;}
 else if(kind===2){base=7200+R(4)*6000;thick=70+R(5)*220;rx=6500+R(6)*12000;rz=rx*(.10+.24*R(7));opacity=.27+R(10)*.13;}
 else if(kind===3){base=2600+R(4)*3000;thick=250+R(5)*550;rx=3500+R(6)*5500;rz=rx*(.55+.35*R(7));opacity=.48;}
 else{base=1300+R(4)*1200;thick=2000+R(5)*2800;rx=4200+R(6)*4700;rz=rx*(.7+.3*R(7));opacity=.75;}
 return deck.shape={x:(cell.i+.12+.76*R(1))*22000,z:(cell.j+.12+.76*R(2))*22000,kind,base,thick,rx,rz,opacity,angle:R(8)*6.283,phase:R(9)*200,rad:1.32*Math.max(rx,rz)+thick,layers:[]};
}
function cloudLayerTemplates(s,count){
 if(s.layers[count])return s.layers[count];
 const layers=[];
 for(let i=0;i<count;i++){
  let t=count===1?.5:i/(count-1),slice=t*2-1,shape=s.kind===4?(t>.8?1.12:.65+.4*Math.sin(t*2.7)):s.kind===0?.67+.33*Math.sin(t*Math.PI):.94+.06*Math.sin(t*Math.PI),level=s.base+t*s.thick;
  const puff=s.kind===0||s.kind===4;
  const rise=(i%2?-1:1)*(puff?Math.max(.62*s.thick,.22*s.rx):s.thick*.48);
  const xOffset=Math.cos(s.phase+i*2.4)*s.rx*.16,zOffset=Math.sin(s.phase+i*2.4)*s.rz*.16;
  const angle=s.angle+(puff?i*1.2:0),width=s.rz*shape;
  layers.push({slice,shape,level,rise,xOffset,zOffset,angle,width,sin:Math.sin(angle),cos:Math.cos(angle),normalLength:Math.hypot(width,rise),incidenceLimit:puff?.23:.075});
 }
 return s.layers[count]=layers;
}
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
 if(swim||!cfg.clouds||(onGround()&&!cfg.groundClouds)){cloudEntry=0;return;}let cell=22000,range=Math.min(100000,Math.max(35000,(onGround()?cfg.groundView:cfg.view)*1000)),windX=time*7,windZ=time*2.4,ix=Math.floor((camera[0]-windX)/cell),iz=Math.floor((camera[2]-windZ)/cell),nr=Math.ceil((range+17000)/cell),systems=[],cone=Math.hypot(1,aspect)/viewFocal,coneRadius=Math.hypot(1,cone);
for(let j=iz-nr;j<=iz+nr;j++)for(let i=ix-nr;i<=ix+nr;i++){
 const cached=cloudCell(i,j);
 for(let high=0;high<2;high++){
 const deck=cached.decks[high];if(!deck)continue;
 const localWeather=!high&&expWeather?noise((i+.5)*cell/28000+expedition.clock*2,(j+.5)*cell/28000-expedition.clock*1.5):0;
 const profile=deck.highProfile||cloudWeatherProfile(high,deck.seed,deck.choice,localWeather);
 if(profile.presence<.006)continue;
 const formation=cloudFormation(cached,high,deck),{base,thick,rx,rz,kind,angle,phase,rad}=formation;
 const x=formation.x+windX,z=formation.z+windZ,opacity=formation.opacity*(profile.presence*(high?1:1+.12*profile.wet));
 let dx=x-camera[0],dz=z-camera[2],dy=base+thick*.5-camera[1];
 let dist=Math.hypot(dx,dy,dz);
 if(dist>range+rad)continue;
 let depth=dx*cf[0]+dy*cf[1]+dz*cf[2];
 // Bound the viewport by its diagonal, independent of camera roll.
 if(depth+rad<0 || Math.hypot(dx-cf[0]*depth,dy-cf[1]*depth,dz-cf[2]*depth)>
    Math.max(0,depth)*cone+rad*coneRadius)continue;
 let fade=1-Math.max(0,Math.min(1,(dist-range*.72)/(range*.28+rad)));
 systems.push({x,z,base,thick,rx,rz,kind,opacity,angle,phase,dist,fade,presence:profile.presence,formation});
 }}
let inside=0;
for(const s of systems){
 if(Math.abs(camera[1]-(s.base+s.thick*.5))>s.thick*.65)continue;
 inside=Math.max(inside,cloudEnvelope(s,camera)*s.presence);
}
cloudEntry=advanceCloudVeil(cloudEntry,inside,elapsed);
systems.sort((a,b)=>a.dist-b.dist);let cq=onGround()&&cfg.groundClouds===1?0:cfg.quality;let layers=[];
let lowBudget=[4,9,20][cq],highBudget=[3,7,15][cq];
for(const s of systems){
 if(!lowBudget&&!highBudget)break;
 if(s.kind===2){if(!highBudget)continue;highBudget--}
 else{if(!lowBudget)continue;lowBudget--}
 let count=s.kind===2?2:s.kind===4?6:s.kind===0?5:3;if(s.dist>35000||cq===0)count=Math.min(count,cq===0?2:3);else if(cq===1)count=Math.min(count,4);if(s.dist>65000)count=Math.min(count,2);for(const l of cloudLayerTemplates(s.formation,count)){
 const {level,rise,angle,width,shape,slice}=l,x=s.x+l.xOffset,z=s.z+l.zOffset;
 // Fade nearly edge-on sheets before they become bright diagonal lines.
 const facing=Math.abs(width*(level-camera[1])+rise*(l.sin*(x-camera[0])-l.cos*(z-camera[2])));
 const incidence=facing/(l.normalLength*Math.max(1,Math.hypot(x-camera[0],level-camera[1],z-camera[2])));
 const weight=clamp(incidence/l.incidenceLimit,0,1);
 const edgeFade=weight*weight*(3-2*weight);
 if(edgeFade*s.fade*s.opacity<.004)continue;
 layers.push({x,z,level,slice,shape,rise,angle,phase:s.phase,kind:s.kind,opacity:s.opacity,rx:s.rx,rz:s.rz,fade:s.fade*edgeFade,
   depth:(x-camera[0])*cf[0]+(level-camera[1])*cf[1]+(z-camera[2])*cf[2]});
}}
if(!layers.length)return;layers.sort((a,b)=>b.depth-a.depth);gl.useProgram(cloudProgram);gl.disableVertexAttribArray(pa);gl.disableVertexAttribArray(ca);gl.enableVertexAttribArray(cloudA);gl.bindBuffer(gl.ARRAY_BUFFER,cloudBuffer);gl.vertexAttribPointer(cloudA,2,gl.FLOAT,false,0,0);for(const [n,v] of [['eye',camera],['forward',cf],['right',cr],['up',cu],['fog',fog]])gl.uniform3fv(cloudU[n],v);const solarAngle=((expDay?expedition.clock:.5)-.25)*Math.PI*2;
 gl.uniform3fv(cloudU.lightAxis,[Math.cos(solarAngle),Math.sin(solarAngle),.084]);
 gl.uniform1f(cloudU.aspect,aspect);gl.uniform1f(cloudU.focal,viewFocal);gl.uniform1f(cloudU.flightSpeed,speed);gl.uniform1f(cloudU.dayLight,worldLight);gl.enable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);for(const l of layers){gl.uniform1f(cloudU.rise,l.rise);gl.uniform2f(cloudU.center,l.x,l.z);gl.uniform2f(cloudU.radii,l.rx*l.shape,l.rz*l.shape);for(const n of ['level','angle','phase','slice','kind','opacity','fade'])gl.uniform1f(cloudU[n],l[n]);gl.drawArrays(gl.TRIANGLES,0,6);}gl.disable(gl.BLEND);gl.depthMask(true);gl.disableVertexAttribArray(cloudA);gl.useProgram(program);gl.enableVertexAttribArray(pa);gl.enableVertexAttribArray(ca);}

