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
function capPose(shot,u){
 const x=capLerp(shot.from[0],shot.to[0],u),z=capLerp(shot.from[2],shot.to[2],u);
 const terrain=capTerrain(x,z),alt=capLerp(shot.from[1],shot.to[1],u);
 const y=shot.altitudeMode==='clearance'?terrain+alt:Math.max(alt,terrain+15);
 const yaw=Math.atan2(shot.to[0]-shot.from[0],shot.to[2]-shot.from[2]),dx=Math.sin(yaw),dz=Math.cos(yaw),rx=dz,rz=-dx;
 const v=capEase(u),c0=shot.cameraFrom,c1=shot.cameraTo;
 const param=key=>capLerp(c0[key],c1[key],v);
 const side=param('side'),behind=param('behind'),above=param('above'),ahead=param('ahead'),lookSide=param('lookSide');
 const cx=x-dx*behind+rx*side,cz=z-dz*behind+rz*side;
 const cy=Math.max(y+above,capTerrain(cx,cz)+5);
 const look=[x+dx*ahead+rx*lookSide,y+param('lookHeight'),z+dz*ahead+rz*lookSide];
 return {p:[x,y,z],yaw,roll:shot.roll*Math.sin(u*Math.PI),cam:[cx,cy,cz],look,focal:param('focal')};
}
let capOffset=0,capNumber=0;
const capScenes=CAP_PLAN.reels.flatMap(reel=>reel.shots.map(shot=>{
 const frames=shot.seconds*CAP_FPS,firstFrame=capOffset;
 capOffset+=frames;capNumber++;
 return {...shot,label:String(capNumber).padStart(2,'0')+' · '+shot.label,frames,firstFrame};
}));
if(capOffset!==CAP_TOTAL)throw Error('Capture plan does not match the expected batch frame count');
const captureToken=new URLSearchParams(location.search).get('job')||'';
let lastReport=0,warmTime=0;
function capStatus(s){
 capLabel.textContent=s;
 if(performance.now()-lastReport>1500||/error|complete|failed|unavailable/i.test(s)){
  lastReport=performance.now();
  fetch('/status',{method:'POST',headers:{'X-Capture-Token':captureToken,'Content-Type':'text/plain'},body:s.slice(0,512)}).catch(()=>{});
 }
}
function capChoose(i){capState='preview';capScene=i;capIndex=0;capWarm=0;capStatus('Preview: '+capScenes[i].label);document.querySelector('#captureDownload').hidden=true}
function captureBeforeFrame(){
 if(capState==='done'||capState==='finishing'||capState==='error')return;
 try{
 const s=capScenes[capScene],u=capState==='record'?capIndex/(s.frames-1):0,v=capPose(s,u);
 photo={p:v.cam.slice(),yaw:0,pitch:0,view:v.focal};
 let dx=v.look[0]-v.cam[0],dy=v.look[1]-v.cam[1],dz=v.look[2]-v.cam[2];
 photo.yaw=Math.atan2(dx,dz);photo.pitch=Math.atan2(dy,Math.hypot(dx,dz));
 pos=v.p.slice();yaw=v.yaw;roll=v.roll;pitch=.01;speed=s.speed;target=speed;viewFocal=v.focal;mode='flight';cockpit=false;keys={};
 expedition.clock=s.clock;expDay=true;expWeather=false;
 }catch(e){capState='error';active=false;capStatus('Capture error: '+e.message)}
}
function captureAfterFrame(){
 if(capState==='warm'){
  if(!capWarm)warmTime=performance.now();capWarm++;
  capStatus('Preparing shot '+(capScene+1)+' / '+capScenes.length+' · '+Math.min(capWarm,capWarmTarget)+'/'+capWarmTarget);
  if(capWarm>=capWarmTarget&&performance.now()-warmTime>2500){capState='record';capIndex=0}
  return;
 }
 if(capState!=='record'||!capEncoder)return;
 if(capEncoder.encodeQueueSize>4)return;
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
  capChunks=[];capIndex=0;capScene=0;capWarm=0;capWarmTarget=90;capState='warm';
  capEncoder=new VideoEncoder({output(ch){let data=new Uint8Array(ch.byteLength);ch.copyTo(data);capChunks.push({ts:ch.timestamp,key:ch.type==='key',data})},error(e){capState='error';capStatus('Encoder: '+e.message)}});
  capEncoder.configure(config);document.querySelector('#captureDownload').hidden=true;capStatus('Preparing planned 3-reel batch…');active=true;
 }catch(e){capState='error';capStatus('Capture unavailable: '+e.message)}
}
// Initialize the separate portrait preview and hide the player HUD.
Object.assign(cfg,presets.Balanced,{view:35,near:2.4,far:1.1,density:2,effects:0,groundTextures:3,adaptive:0,groundDetail:2,clouds:1});
begun=true;active=true;guideOn=false;recordingMode=true;musicEnabled=0;expWeather=false;menu.style.display='none';document.body.classList.add('playing','recording');document.querySelector('#hud').style.display='none';
document.querySelector('#captureStart').onclick=startCapture;
document.querySelectorAll('[data-cap-scene]').forEach(el=>el.onclick=()=>{if(capState==='warm'||capState==='record'||capState==='finishing')return;active=true;capChoose(Number(el.dataset.capScene))});
capChoose(0);
const glInfo=gl.getExtension('WEBGL_debug_renderer_info');
let renderer=glInfo?gl.getParameter(glInfo.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
fetch('/status',{method:'POST',headers:{'X-Capture-Token':captureToken,'Content-Type':'text/plain'},body:'WebGL renderer: '+renderer}).catch(()=>{});
if(captureToken){if(/SwiftShader|llvmpipe|software rasterizer|Microsoft Basic Render Driver/i.test(renderer)){capState='error';active=false;capStatus('Capture unavailable: browser is using a software renderer. Enable hardware acceleration in Chrome or Edge and restart it.');}else setTimeout(startCapture,800);}
