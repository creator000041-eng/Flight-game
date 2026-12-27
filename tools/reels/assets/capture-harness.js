// Separate cinematic capture harness. Never included in the actual game.
// Capture constants are injected from capture-spec.mjs by assemble.mjs.
let capState='preview',capScene=0,capIndex=0,capWarm=0,capWarmTarget=90,capEncoder=null,capChunks=[],capError='',capURL='',capEncoded=0,capT0=0;
const capPanel=document.getElementById('recorder'),capLabel=document.getElementById('captureStatus');
// Flatten the data-only shot list into frame-indexed camera moves. The plan
// can change locations, length, framing, time of day and camera movement
// without changing the game or the renderer executable.
const capLerp=(a,b,u)=>a+(b-a)*u;
const capEase=u=>u*u*(3-2*u);
function capTerrain(x,z){
 const y=height(x,z);
 if(!Number.isFinite(y))throw Error('Terrain sample unavailable at planned camera position');
 return Math.max(0,y);
}
function capSurface(x,z){
 const site=outpostAt(x,z),field=site?fieldSurface(site,x,z):null;
 return field??capTerrain(x,z);
}
function capPose(shot,u,surface=capSurface){
 const m=shot.mode||'flight',flat=['walk','bike','landed'].includes(m);
 const x=capLerp(shot.from[0],shot.to[0],u),z=capLerp(shot.from[2],shot.to[2],u);
 const alt=capLerp(shot.from[1],shot.to[1],u),travel=Math.hypot(shot.to[0]-shot.from[0],shot.to[2]-shot.from[2]);
 const yaw=travel>.001?Math.atan2(shot.to[0]-shot.from[0],shot.to[2]-shot.from[2]):(shot.heading||0)*Math.PI/180;
 const dx=Math.sin(yaw),dz=Math.cos(yaw),rx=dz,rz=-dx;
 const base=flat?surface(x,z):capTerrain(x,z);
 let y;
 if(flat){
  if(waterAt(x,z))throw Error('Dry-land route enters water: '+shot.label);
  y=base+(m==='landed'?3:m==='bike'?1.86:1.72);
 }else if(m==='swim'){
  const seabed=naturalHeight(x,z);
  if(seabed>-2.5||seabed<-55||-alt<seabed+.65)throw Error('Dive route outside safe ocean depth: '+shot.label);
  y=-alt;
 }else y=shot.altitudeMode==='clearance'?base+alt:Math.max(alt,base+15);
 // Staged ballistic trajectory: same initial impulse and gravity as bikeKick
 // and bikeJumpStep. Find the first contact against the directed terrain
 // path, so a short uphill contact never causes a second accidental launch.
 let lift=0,airborne=false;
 if(shot.action==='bike-jump'){
  const launch=.55,elapsed=u*shot.seconds-launch;
  if(elapsed>0){
   const start=launch/shot.seconds;
   const xx=capLerp(shot.from[0],shot.to[0],start),zz=capLerp(shot.from[2],shot.to[2],start);
   const origin=capSurface(xx,zz);
   const grade=Math.atan2(capSurface(xx+dx*.65,zz+dz*.65)-capSurface(xx-dx*.65,zz-dz*.65),1.3);
   const impulse=5.65*Math.cos(Math.max(0,Math.min(1.5,-grade)));
   const heightAt=t=>{
    const f=(launch+t)/shot.seconds;
    return origin+impulse*t-4.905*t*t-capSurface(capLerp(shot.from[0],shot.to[0],f),capLerp(shot.from[2],shot.to[2],f));
   };
   // Use deterministic terrain for the contact search, not transient LOD state.
   // Sample the analytic trajectory from launch to the current frame.
   airborne=true;
   for(let t=1/30;t<elapsed;t+=1/30)if(heightAt(t)<=0){airborne=false;break;}
   lift=airborne?Math.max(0,heightAt(elapsed)):0;airborne=lift>.001;
   y+=lift;
  }
 }
 let actionT=0;
 if(shot.action==='wreck-salvage'){
  const site=stations.wreck,tx=site.x,tz=site.z+170,ty=naturalHeight(tx,tz)+1.3;
  if(Math.hypot(x-tx,z-tz)>2.8||Math.abs(y-ty)>1.7)throw Error('Salvage action must remain beside the actual chart case: '+shot.label);
  actionT=capEase(Math.max(0,Math.min(1,(u*shot.seconds-.3)/1.45)));
 }
 const v=capEase(u),c0=shot.cameraFrom,c1=shot.cameraTo;
 const param=key=>capLerp(c0[key],c1[key],v);
 const stride=travel*u,step=m==='walk'?stride*2*Math.PI/1.8:0;
 const side=param('side')+(m==='walk'?Math.sin(step)*.03:0),behind=param('behind'),above=param('above')+(m==='walk'?Math.sin(step*2)*.045:0),ahead=param('ahead'),lookSide=param('lookSide');
 const cx=x-dx*behind+rx*side,cz=z-dz*behind+rz*side;
 let cy;
 if(m==='swim'){
  const floor=naturalHeight(cx,cz)+.5;
  if(floor>-.55)throw Error('Dive camera leaves the ocean: '+shot.label);
  cy=Math.min(-.55,Math.max(y+above,floor));
 }else if(flat)cy=Math.max(y+above,surface(cx,cz)+.55);
 else cy=Math.max(y+above,capTerrain(cx,cz)+5);
 const look=[x+dx*ahead+rx*lookSide,y+param('lookHeight'),z+dz*ahead+rz*lookSide];
 if(Math.hypot(look[0]-cx,look[1]-cy,look[2]-cz)<.15)throw Error('Camera has no look direction: '+shot.label);
 const phase=shot.hour===undefined?shot.clock:((capLerp(shot.hour,shot.endHour,u)/24)%1+1)%1;
 const grade=m==='bike'?Math.atan2(surface(x+dx*.65,z+dz*.65)-surface(x-dx*.65,z-dz*.65),1.3):0;
 return {p:[x,y,z],base,yaw,grade,stride,travel,mode:m,phase,lift,airborne,actionT,roll:shot.roll*Math.sin(u*Math.PI),cam:[cx,cy,cz],look,focal:param('focal')};
}
let capOffset=0,capNumber=0;
const capScenes=CAP_PLAN.reels.flatMap(reel=>reel.shots.map(shot=>{
 const frames=shot.seconds*CAP_FPS,firstFrame=capOffset;
 capOffset+=frames;capNumber++;
 return {...shot,label:String(capNumber).padStart(2,'0')+' · '+shot.label,frames,firstFrame};
}));
if(capOffset!==CAP_TOTAL)throw Error('Capture plan does not match the expected batch frame count');
const captureToken=new URLSearchParams(location.search).get('job')||'';
let lastReport=0,warmTime=0,capLastScene=-1,capCurrent=null,capCollisionFrames=0,capWarned=false;
function captureDirected(){return capCurrent!==null}
function captureDrawShip(){return !capCurrent||["flight","landed"].includes(capCurrent.mode)}
function captureLockLens(){if(capCurrent)viewFocal=capCurrent.focal}
function capStatus(s){
 capLabel.textContent=s;
 if(performance.now()-lastReport>1500||/error|complete|failed|unavailable|^Ready |^Shot |^Review warning /i.test(s)){
  lastReport=performance.now();
  fetch('/status',{method:'POST',headers:{'X-Capture-Token':captureToken,'Content-Type':'text/plain'},body:s.slice(0,512)}).catch(()=>{});
 }
}
function capChoose(i){capState='preview';capScene=i;capIndex=0;capWarm=0;capStatus('Preview: '+capScenes[i].label);document.querySelector('#captureDownload').hidden=true}
function captureBeforeFrame(){
 if(capState==='done'||capState==='finishing'||capState==='error')return;
 try{
 const s=capScenes[capScene],u=capState==='record'?capIndex/(s.frames-1):0;
 const nextMode=s.mode||'flight',nextGround=['walk','bike','swim','landed'].includes(nextMode);
 if(capLastScene!==capScene){
  if(capCurrent&&onGround()&&!nextGround)clearGroundScenery();
  capLastScene=capScene;capCollisionFrames=0;capWarned=false;groundReveal=0;clearLocalParticles();clearWeatherParticles();
  park=null;landing=null;launch=null;tumble=null;fieldAction=null;
  for(const k in ride)ride[k]=0;
  walkVX=walkVZ=walkPhase=walkBob=walkSway=landingBob=jumpHeight=jumpVelocity=0;
  airReset();
  // Report the actual requested world clock and its solar elevation input.
  const phase=s.hour===undefined?s.clock:s.hour/24;
  capStatus('Shot '+s.label+' · '+nextMode+' · '+(phase*24).toFixed(2)+'h · '+(s.weather||'Clear'));
 }
 mode=nextMode==='landed'?'landed':nextGround?'walk':'flight';
 riding=nextMode==='bike';swim=nextMode==='swim'?{shore:[s.from[0],s.from[2]]}:null;
 // Use real ground height (including the streamed mesh and the field lane)
 // once available, instead of hovering above a mismatched terrain tile.
 const v=capPose(s,u,(x,z)=>walkGround(x,z));capCurrent=v;
 photo={p:v.cam.slice(),yaw:0,pitch:0,view:v.focal};
 let dx=v.look[0]-v.cam[0],dy=v.look[1]-v.cam[1],dz=v.look[2]-v.cam[2];
 photo.yaw=Math.atan2(dx,dz);photo.pitch=Math.atan2(dy,Math.hypot(dx,dz));
 pos=v.p.slice();yaw=v.yaw;roll=v.roll;pitch=nextMode==='flight'?.01:photo.pitch;
 speed=nextMode==='flight'?s.speed:0;target=speed;viewFocal=v.focal;cockpit=false;keys={};
 if(riding){
  ride.base=v.base;ride.grade=v.grade;ride.bank=v.roll;ride.crank=v.stride*.42;
  bikeSpin=v.stride/.34;bikeSpeed=v.travel/s.seconds;ride.clock=u*s.seconds;ride.lift=v.lift;ride.air=Number(v.airborne);ride.tilt=v.airborne?.16:0;
 }else bikeSpeed=0;
 // The real chart-case rendering animation uses fieldAction.t; photo mode
 // keeps campaign progression inactive. No save, unlock or mission is changed.
 fieldAction=s.action==='wreck-salvage'?{kind:'salvage',job:{site:'wreck',type:'dive',offset:0},t:v.actionT,seconds:1.45}:null;
 expedition.clock=v.phase;expDay=true;
 const strength=s.weatherStrength||0;expWeather=strength>0;
 worldWeather={kind:s.weather||'Clear',strength,storm:s.weather==='Thunderstorm'?strength:0};
 // Ground particles and weather are drawn by the real WebGL renderer.
 cfg.effects=strength>0||nextGround?1:0;
 }catch(e){capState='error';active=false;capStatus('Capture error: '+e.message)}
}
function captureAfterFrame(){
 if(capState==='warm'){
  if(!capWarm)warmTime=performance.now();capWarm++;
  capStatus('Preparing shot '+(capScene+1)+' / '+capScenes.length+' · '+Math.min(capWarm,capWarmTarget)+'/'+capWarmTarget);
  if(capWarm>=capWarmTarget&&performance.now()-warmTime>2500&&(!onGround()||swim||groundReady())){
   capStatus('Ready '+capScenes[capScene].label+' · actual clock '+(expedition.clock*24).toFixed(2)+'h · light '+worldLight.toFixed(3));capState='record';capIndex=0;
  }else if(performance.now()-warmTime>90000){capState='error';capStatus('Capture error: terrain did not refine for '+capScenes[capScene].label)}
  return;
 }
 if(capState!=='record'||!capEncoder)return;
 if(capEncoder.encodeQueueSize>4)return;
 // Inspect the real streamed collision geometry after it has drawn, not an
 // approximate foliage guess. Preserve footage and flag persistent contacts.
 if(!capWarned&&capCurrent){
  const v=capCurrent,m=v.mode;
  const hit=m==='swim'?wreckBlocked(...v.p):['bike','walk'].includes(m)&&groundReady()&&groundBlocked(v.p[0],v.p[2],false,v.base+v.lift,false);
  capCollisionFrames=hit?capCollisionFrames+1:0;
  if(capCollisionFrames>=4){capWarned=true;capStatus('Review warning '+capScenes[capScene].label+': possible path collision with streamed world geometry');}
 }
 try{
  const scene=capScenes[capScene],n=scene.firstFrame+capIndex,ts=Math.round(n*1000000/CAP_FPS),duration=Math.round((n+1)*1000000/CAP_FPS)-ts;
  const frame=new VideoFrame(c,{timestamp:ts,duration});
  capEncoder.encode(frame,{keyFrame:n%CAP_FPS===0||capIndex===0});frame.close();
  capIndex++;
  capStatus('Capturing '+capScenes[capScene].label+' · '+(n+1)+' / '+CAP_TOTAL+' frames');
  if(capIndex>=scene.frames){
   if(capScene===capScenes.length-1){capState='finishing';capFinish();}
   else{capScene++;capIndex=0;capWarm=0;capWarmTarget=90;capState='warm'}
  }
 }catch(e){capState='error';capError=String(e);capStatus('Capture error: '+capError)}
}
function bytes(...parts){const a=parts.map(p=>p instanceof Uint8Array?p:Uint8Array.from(p));const b=new Uint8Array(a.reduce((n,p)=>n+p.length,0));let off=0;for(const p of a){b.set(p,off);off+=p.length}return b}
function uv(v){let a=[];do{a.unshift(v%256);v=Math.floor(v/256)}while(v);return Uint8Array.from(a)}
function vint(v){for(let n=1;n<=8;n++){if(v<2**(7*n)-1){let a=new Uint8Array(n);for(let i=n-1;i>=0;i--){a[i]=v%256;v=Math.floor(v/256)}a[0]|=1<<(8-n);return a}}throw Error('Too large')}
function eb(id,body){return bytes(uv(id),vint(body.length),body)}
function num(id,v){return eb(id,uv(v))}
function str(id,s){return eb(id,new TextEncoder().encode(s))}
function flt(id,v){let b=new Uint8Array(8);new DataView(b.buffer).setFloat64(0,v,false);return eb(id,b)}
function webmFromChunks(chunks){
 const header=eb(0x1a45dfa3,bytes(num(0x4286,1),num(0x42f7,1),num(0x42f2,4),num(0x42f3,8),str(0x4282,'webm'),num(0x4287,4),num(0x4285,2)));
 const info=eb(0x1549a966,bytes(num(0x2ad7b1,1000000),flt(0x4489,CAP_TOTAL*1000/CAP_FPS),str(0x4d80,'Sunward Capture'),str(0x5741,'Sunward Capture')));
 const track=eb(0x1654ae6b,eb(0xae,bytes(num(0xd7,1),num(0x73c5,1),num(0x83,1),str(0x86,'V_VP8'),num(0x23e383,Math.round(1e9/CAP_FPS)),eb(0xe0,bytes(num(0xb0,CAP_W),num(0xba,CAP_H))))));
 let clusters=[],blocks=[],base=0;
 function close(){if(blocks.length)clusters.push(eb(0x1f43b675,bytes(num(0xe7,base),...blocks)));blocks=[]}
 chunks.sort((a,b)=>a.ts-b.ts);
 for(const ch of chunks){let ms=Math.round(ch.ts/1000);if(!blocks.length)base=ms;else if(ch.key&&ms-base>=1000){close();base=ms}const dt=ms-base;
  blocks.push(eb(0xa3,bytes([0x81,(dt>>8)&255,dt&255,ch.key?128:0],ch.data)));
 }
 close();return new Blob([header,eb(0x18538067,bytes(info,track,...clusters))],{type:'video/webm'});
}
async function capFinish(){
 try{await capEncoder.flush();capEncoder.close();
 if(capChunks.length!==CAP_TOTAL)throw Error('Expected '+CAP_TOTAL+' frames, got '+capChunks.length);
 let blob=webmFromChunks(capChunks);capStatus('Uploading local capture · '+(blob.size/1048576).toFixed(1)+' MB');active=false;
 const reply=await fetch('/upload',{method:'POST',headers:{'X-Capture-Token':captureToken,'Content-Type':'video/webm'},body:blob});if(!reply.ok)throw Error('Local save failed: '+reply.status);capState='done';capStatus('Complete · '+capChunks.length+' frames saved to this computer');
 }catch(e){capState='error';capStatus('Export failed: '+e.message)}
}
async function startCapture(){
 if(['warm','record','finishing'].includes(capState))return;
 try{
  if(!window.VideoEncoder||!window.VideoFrame)throw Error('WebCodecs is not supported by this browser.');
  const config={codec:'vp8',width:CAP_W,height:CAP_H,bitrate:CAP_BITRATE,framerate:CAP_FPS,latencyMode:'quality'};
  if(!(await VideoEncoder.isConfigSupported(config)).supported)throw Error('VP8 encoder unavailable.');
  capChunks=[];capIndex=0;capScene=0;capWarm=0;capLastScene=-1;capWarmTarget=90;capState='warm';
  capEncoder=new VideoEncoder({output(ch){let data=new Uint8Array(ch.byteLength);ch.copyTo(data);capChunks.push({ts:ch.timestamp,key:ch.type==='key',data})},error(e){capState='error';capStatus('Encoder: '+e.message)}});
  capEncoder.configure(config);document.querySelector('#captureDownload').hidden=true;capStatus('Preparing planned '+CAP_PLAN.reels.length+'-reel batch…');active=true;
 }catch(e){capState='error';capStatus('Capture unavailable: '+e.message)}
}
// Initialize the separate portrait preview and hide the player HUD.
Object.assign(cfg,presets.High,{view:55,near:3.4,far:1.4,density:3,effects:0,groundTextures:3,adaptive:0,groundDetail:2,groundPlants:3,groundClouds:1,groundFps:120,clouds:1});
begun=true;active=true;guideOn=false;routeState.active=false;recordingMode=true;musicEnabled=0;expWeather=false;menu.style.display='none';document.body.classList.add('playing','recording');document.querySelector('#hud').style.display='none';
document.querySelector('#captureStart').onclick=startCapture;
document.querySelectorAll('[data-cap-scene]').forEach(el=>el.onclick=()=>{if(capState==='warm'||capState==='record'||capState==='finishing')return;active=true;capChoose(Number(el.dataset.capScene))});
capChoose(0);
const glInfo=gl.getExtension('WEBGL_debug_renderer_info');
let renderer=glInfo?gl.getParameter(glInfo.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
fetch('/status',{method:'POST',headers:{'X-Capture-Token':captureToken,'Content-Type':'text/plain'},body:'WebGL renderer: '+renderer}).catch(()=>{});
if(captureToken){if(/SwiftShader|llvmpipe|software rasterizer|Microsoft Basic Render Driver/i.test(renderer)){capState='error';active=false;capStatus('Capture unavailable: browser is using a software renderer. Enable hardware acceleration in Chrome or Edge and restart it.');}else setTimeout(startCapture,800);}
