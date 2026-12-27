// Separate cinematic capture harness. Never included in the actual game.
// Capture constants are injected from capture-spec.mjs by assemble.mjs.
let capState='preview',capScene=0,capIndex=0,capWarm=0,capWarmTarget=90,capEncoder=null,capChunks=[],capError='',capURL='',capEncoded=0,capT0=0;
const capPanel=document.getElementById('recorder'),capLabel=document.getElementById('captureStatus');
// Film three 8-second reels, with two deliberate shots in each.
// Paths use the real game height field; camera looks point at the aircraft and scenery.
function filmPose(x,z,alt,yaw,roll,side=11,behind=45,above=14,ahead=25,focal=.95){
  const p=[x,alt,z],dx=Math.sin(yaw),dz=Math.cos(yaw),rx=dz,rz=-dx;
  return {p,yaw,roll,cam:[x-dx*behind+rx*side,alt+above,z-dz*behind+rz*side],look:[x+dx*ahead,alt+4,z+dz*ahead],focal};
}
function flyLine(x,z,heading,dist,u,clearance,roll,opts={}){
  let xx=x+Math.sin(heading)*dist*u,zz=z+Math.cos(heading)*dist*u;
  // Vertical profiles are smooth across the scripted route.
  let yy=opts.level??Math.max(0,height(xx,zz))+clearance;
  return filmPose(xx,zz,yy,heading,roll,opts.side??11,opts.behind??45,opts.above??14,opts.ahead??25,opts.focal??.95);
}
const capScenes=[
 {label:'01 · Dawn over Lumen',clock:.30,pose:u=>{
  const x=6530+550*u,z=7850+38*u,p=[x,300+18*u,z],yaw=Math.PI/2-.07;
  return {p,yaw,roll:.07*Math.sin(u*3),cam:[x-47,p[1]+12,z+12],look:[x+35,p[1]+12,z-20],focal:.94};
 }},
 {label:'02 · Climb into the mountains',clock:.31,pose:u=>{
  return flyLine(8180,8070,1.51,770,u,0,-.16*Math.sin(u*Math.PI),{level:550+330*u,side:-12,behind:43,above:12,ahead:22,focal:.94});
 }},
 {label:'03 · Skim the lake',clock:.47,pose:u=>{
  return flyLine(7400,7815,-Math.PI/2,1080,u,0,.12*Math.sin(u*5),{level:245,side:4,behind:27,above:8,ahead:20,focal:.79});
 }},
 {label:'04 · Canyon acceleration',clock:.52,pose:u=>{
  const x=-39000+1300*u,z=21400+220*u;
  return filmPose(x,z,1430+190*u,1.4,.17*Math.sin(u*3),-9,30,9,20,.81);
 }},
 {label:'05 · Karst towers',clock:.45,pose:u=>{
  return flyLine(158650,175200,1.12,900,u,0,.08*Math.sin(u*3),{level:455,side:11,behind:42,above:13,ahead:22,focal:.88});
 }},
 {label:'06 · Above the glacial cirque',clock:.38,pose:u=>{
  return flyLine(83000,-21600,1.46,1000,u,0,-.09*Math.sin(u*3),{level:9600,side:-9,behind:54,above:21,ahead:25,focal:.92});
 }}
];
if(capScenes.length!==CAP_SCENES)throw Error('Capture shot count does not match the current format');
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
 const s=capScenes[capScene],u=capState==='record'?capIndex/(CAP_LEN-1):0,v=s.pose(u);
 photo={p:v.cam.slice(),yaw:0,pitch:0,view:v.focal};
 let dx=v.look[0]-v.cam[0],dy=v.look[1]-v.cam[1],dz=v.look[2]-v.cam[2];
 photo.yaw=Math.atan2(dx,dz);photo.pitch=Math.atan2(dy,Math.hypot(dx,dz));
 pos=v.p.slice();yaw=v.yaw;roll=v.roll;pitch=.01;speed=capScene===2||capScene===3?320:130;target=speed;viewFocal=v.focal;mode='flight';cockpit=false;keys={};
 expedition.clock=s.clock;expDay=true;expWeather=false;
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
  const n=capScene*CAP_LEN+capIndex,ts=Math.round(n*1000000/CAP_FPS),duration=Math.round((n+1)*1000000/CAP_FPS)-ts;
  const frame=new VideoFrame(c,{timestamp:ts,duration});
  capEncoder.encode(frame,{keyFrame:n%CAP_FPS===0||capIndex===0});frame.close();
  capIndex++;
  capStatus('Capturing '+capScenes[capScene].label+' · '+(n+1)+' / '+CAP_LEN*capScenes.length+' frames');
  if(capIndex>=CAP_LEN){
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
 const info=eb(0x1549a966,bytes(num(0x2ad7b1,1000000),flt(0x4489,CAP_LEN*capScenes.length*1000/CAP_FPS),str(0x4d80,'Sunward Capture'),str(0x5741,'Sunward Capture')));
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
 if(capChunks.length!==CAP_LEN*capScenes.length)throw Error('Expected '+CAP_LEN*capScenes.length+' frames, got '+capChunks.length);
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
  capEncoder.configure(config);document.querySelector('#captureDownload').hidden=true;capStatus('Preparing 3-reel batch…');active=true;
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
