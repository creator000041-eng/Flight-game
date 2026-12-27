// Sunward local recorder: fixed, scoped workflow. No arbitrary command endpoint.
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import { assembleCapture } from './assemble.mjs';
import { raiseCaptureWindow } from './focus-window.mjs';
import { CURRENT_CAPTURE as current, captureVersion, captureForPlan, reelSeconds, reelStartFrame, framesPerReel, batchFrames, batchSeconds } from './capture-spec.mjs';
import { readPlan, loadLatestPlan, plannedEdits, plannedAss } from './reel-plan.mjs';

const ROOT=path.dirname(fileURLToPath(import.meta.url)), ASSETS=path.join(ROOT,'assets'), OUTPUT=path.join(ROOT,'output');
const REELS=[
 {slug:'01-Cinematic',title:'01 - Sunward Dawn Flight',gain:4.8},
 {slug:'02-Speed',title:'02 - Sunward Lake and Canyon Run',gain:3.7},
 {slug:'03-Exploration',title:'03 - Sunward Hidden Landscapes',gain:4.1},
];
const MAX_BYTES=384*1024*1024,MAX_CAPTURE_MS=20*60*1000;
const nameFor=reel=>reel.title+'.mp4';
const rawName='Raw Gameplay.webm';
const legacyRawName='Sunward-Raw-1080p30.webm';

// Local date, human-readable sequence, atomic folder reservation. Never reuse a
// folder from another run, even if the recorder is launched twice in one second.
export async function createBatchFolder(output,now=new Date()){
 const pad=n=>String(n).padStart(2,'0');
 const date=now.getFullYear()+'-'+pad(now.getMonth()+1)+'-'+pad(now.getDate());
 for(let n=1;n<=9999;n++){
  const job=path.join(output,date+' - Batch '+pad(n));
  try{await fsp.mkdir(job);return job;}catch(e){if(e.code!=='EEXIST')throw e;}
 }
 throw Error('No available batch folder for '+date);
}
function exists(p){try{return fs.statSync(p).isFile()}catch{return false}}
function tryCommand(program,args){return spawnSync(program,args,{encoding:'utf8',windowsHide:true,timeout:12000,maxBuffer:4*1024*1024})}
function canRun(program,args){const r=tryCommand(program,args);return r.status===0}
// A long-running TRIGGERcmd process can inherit PATH from before a WinGet
// installation. Check the explicit WinGet portable links as well as PATH.
function windowsWingetExecutables(name){
 if(process.platform!=='win32')return [];
 const roots=[process.env.LOCALAPPDATA,path.join(os.homedir(),'AppData','Local')].filter(Boolean).map(p=>path.join(p,'Microsoft','WinGet','Links'));
 for(const p of [process.env.ProgramFiles,process.env['ProgramFiles(x86)']].filter(Boolean))roots.push(path.join(p,'WinGet','Links'));
 return [...new Set(roots.map(p=>path.join(p,name)))];
}
function ffmpegInfo(){
 const exe=process.platform==='win32'?'ffmpeg.exe':'ffmpeg';
 const candidates=[path.join(ROOT,'bin',exe),exe,...windowsWingetExecutables(exe)];
 let found=null;
 for(const p of new Set(candidates)){
  if(path.isAbsolute(p)&&!exists(p))continue;
  if(!canRun(p,['-version']))continue;
  found??=p;
  if(/\bass\b/.test(tryCommand(p,['-hide_banner','-filters']).stdout||''))return {ffmpeg:p,ffmpegFound:p,ass:true};
 }
 return {ffmpeg:null,ffmpegFound:found,ass:false};
}
function chromePath(){
 if(process.platform==='win32'){
  const env=process.env;
  const candidates=[env.ProgramFiles,env['ProgramFiles(x86)'],env.LOCALAPPDATA].filter(Boolean).flatMap(x=>[path.join(x,'Google','Chrome','Application','chrome.exe'),path.join(x,'Microsoft','Edge','Application','msedge.exe')]);
  return candidates.find(exists)||null;
 }
 const candidates=['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser','/opt/google/chrome/chrome'];
 return candidates.find(p=>exists(p)&&canRun(p,['--version']))||null;
}
function validateAssets(){
 for(const entry of ['capture-harness.js',...REELS.flatMap(r=>[r.slug+'.ass',r.slug+'-long.ass',r.slug+'.m4a'])]){
  if(!exists(path.join(ASSETS,entry)))throw Error('Missing kit file: '+entry+'. Pull the complete tools/reels folder from GitHub.');
 }
}
function toolInfo(){
 validateAssets();
 return {chrome:chromePath(),...ffmpegInfo(),node:process.version};
}
function execFile(file,args,options={}){
 return new Promise((resolve,reject)=>{
  const proc=spawn(file,args,{cwd:options.cwd??ROOT,windowsHide:true,shell:false,stdio:['ignore','pipe','pipe']});
  let out='',err='';
  proc.stdout.on('data',b=>{out=(out+b.toString()).slice(-24000)});
  proc.stderr.on('data',b=>{err=(err+b.toString()).slice(-24000)});
  proc.on('error',reject);proc.on('close',code=>code===0?resolve({out,err}):reject(Error(path.basename(file)+' exited '+code+': '+err.slice(-3500))));
 });
}
async function hasNvenc(ffmpeg){
 try{await execFile(ffmpeg,['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=black:s=128x128:r=30','-frames:v','1','-c:v','h264_nvenc','-f','null','-']);return true}catch{return false}
}
function ffprobePath(ffmpeg){
 const adjacent=path.join(path.dirname(ffmpeg),process.platform==='win32'?'ffprobe.exe':'ffprobe');
 if(path.isAbsolute(ffmpeg)&&exists(adjacent))return adjacent;
 const bin=process.platform==='win32'?'ffprobe.exe':'ffprobe';
 for(const p of [bin,...windowsWingetExecutables(bin)]){if((!path.isAbsolute(p)||exists(p))&&canRun(p,['-version']))return p;}
 return null;
}
async function checkVideo(ffmpeg,file,spec,duration,frameCount,requireAudio=false){
 if(!exists(file)||fs.statSync(file).size<1000)throw Error('Missing or empty video: '+file);
 const probe=ffprobePath(ffmpeg);
 if(probe){
  const {out}=await execFile(probe,['-v','error','-count_frames','-show_entries','stream=codec_type,width,height,nb_read_frames,r_frame_rate,avg_frame_rate,duration:format=duration','-of','json',file]);
  const info=JSON.parse(out),video=info.streams.find(x=>x.codec_type==='video');
  const rate=v=>{const [n,d]=String(v).split('/').map(Number);return d?n/d:NaN};
  const fps=rate(video?.avg_frame_rate),nominal=rate(video?.r_frame_rate);
  if(!video||video.width!==spec.width||video.height!==spec.height||Math.abs(Number(info.format.duration)-duration)>.11||Number(video.nb_read_frames)!==frameCount||
     (requireAudio?!(Math.abs(fps-spec.fps)<.01):!(Math.abs(fps-spec.fps)<.01||Math.abs(nominal-spec.fps)<.01)))throw Error('Video resolution, duration, frame rate or frame count mismatch: '+JSON.stringify(info));
  if(requireAudio){
   const audio=info.streams.find(x=>x.codec_type==='audio');
   if(!audio||!Number.isFinite(Number(audio.duration))||Math.abs(Number(audio.duration)-duration)>.11)throw Error('Soundtrack does not span the full reel: '+JSON.stringify(audio));
  }
 }
 await execFile(ffmpeg,['-hide_banner','-v','error','-i',file,'-f','null','-']);
}
// Technical QC is independent of creative approval. One visual sheet per
// reel shows the first frame and then one frame per second, left to right.
// Flag rather than delete suspicious takes; a dark or still scene can be intentional.
export async function reviewReels(ffmpeg,files,output,spec,plan,logger=console.log,runtimeWarnings=[]){
 const folder=path.join(output,'Source','Review');
 await fsp.mkdir(folder,{recursive:true});
 const results=[];
 for(let i=0;i<files.length;i++){
  const seconds=reelSeconds(spec,i),rows=Math.ceil(seconds/4),sheet='Review '+String(i+1).padStart(2,'0')+'.jpg';
  const warnings=[];
  try{
   const filter='scale=180:320,blackdetect=d=0.25:pix_th=0.07:pic_th=0.98,freezedetect=n=-55dB:d=1.25,select=not(mod(n\\,'+spec.fps+')),signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-,tile=4x'+rows+':padding=4:margin=4:color=black';
   const {out,err}=await execFile(ffmpeg,['-hide_banner','-loglevel','info','-y','-i',files[i],'-an','-vf',filter,'-frames:v','1','-q:v','3',path.join(folder,sheet)]);
   const levels=[...out.matchAll(/lavfi\.signalstats\.YAVG=([\d.]+)/g)].map(m=>Number(m[1]));
   const darkness=levels.filter(y=>y<45).length,bright=levels.filter(y=>y>225).length;
   if(!exists(path.join(folder,sheet))||levels.length<seconds-1)warnings.push('Incomplete sampled review');
   if(darkness>0)warnings.push(darkness+' of '+levels.length+' sampled frames have very low average luminance');
   if(bright>0)warnings.push(bright+' sampled frames are unusually bright');
   if(/black_start:/.test(err))warnings.push('Possible near-black interval');
   if(/freeze_start:/.test(err))warnings.push('Possible frozen or very still interval over 1.25 seconds');
   results.push({file:path.basename(files[i]),seconds,sheet,sampledFrames:levels.length,meanLuma:levels.map(v=>Math.round(v)),warnings});
  }catch(e){warnings.push('Review generation failed: '+e.message.slice(0,250));results.push({file:path.basename(files[i]),seconds,sheet:null,warnings})}
 }
 const report={planId:plan?.id??null,status:(runtimeWarnings.length||results.some(r=>r.warnings.length))?'technical-review-required':'visual-review-required',description:'MP4 decode/spec checks passed. Technical flags are not creative judgments. Review the contact sheets or full clips for terrain, composition, cut continuity, story, audio and believable motion before posting.',sampleIntervalSeconds:1,sampleOrder:'left to right, top to bottom',runtimeWarnings,reels:results};
 await fsp.writeFile(path.join(folder,'Quality Review.json'),JSON.stringify(report,null,2)+'\n');
 for(const r of results)logger('Review '+r.file+': '+(r.warnings.length?r.warnings.join('; '):'no automatic warning; visual review still required'));
 logger('Review sheets and report: '+folder);
 return {folder,status:report.status,warnings:[...runtimeWarnings,...results.flatMap(r=>r.warnings)]};
}
export async function renderReels(ffmpeg,raw,output,logger=console.log,spec=current,plan=null){
 const fps=spec.fps;
 const reels=spec.version>=3?plannedEdits(plan):REELS;
 if(reels.length!==spec.reels)throw Error('Reel count mismatch');
 await checkVideo(ffmpeg,raw,spec,batchSeconds(spec),batchFrames(spec));
 const nvenc=await hasNvenc(ffmpeg);
 logger('Encoder: '+(nvenc?'NVIDIA NVENC':'CPU libx264 (fallback)'));
 let files=[],captionDir=ASSETS;
 try{
 if(spec.version>=3){
  captionDir=await fsp.mkdtemp(path.join(os.tmpdir(),'Sunward-ReelCaptions-'));
  const template=await fsp.readFile(path.join(ASSETS,'01-Cinematic.ass'),'utf8');
  for(let i=0;i<reels.length;i++)await fsp.writeFile(path.join(captionDir,'reel-'+i+'.ass'),plannedAss(template,reels[i].captions));
 }
 for(let i=0;i<reels.length;i++){
  const seconds=reelSeconds(spec,i),frameCount=framesPerReel(spec,i);
  const reel=reels[i],start=reelStartFrame(spec,i),end=start+frameCount,target=path.join(output,nameFor(reel));
  if(exists(target))throw Error('Finished reel already exists: '+target);
  const partial=target+'.part.mp4';
  // Each video frame comes from a separate rendered source sample. Reset
  // timestamps to an exact frame timebase; never synthesize or interpolate frames.
  const captions=spec.version>=3?'reel-'+i+'.ass':reel.slug+(spec.version===1?'':'-long')+'.ass';
  const video=`[0:v]trim=start_frame=${start}:end_frame=${end},settb=expr=1/${fps},setpts=N,fps=${fps},setsar=1,eq=contrast=1.025:saturation=1.035,ass=${captions}[v]`;
  // The included tracks are eight seconds long. Repeat as many times as
  // necessary with overlapping 650 ms crossfades; trim to each reel's length.
  const count=spec.version===1?1:Math.max(1,Math.ceil((seconds-.65)/7.35));
  let chains=[],input='[1:a]';
  for(let k=2;k<=count;k++){const out='[music'+k+']';chains.push(input+'['+k+':a]acrossfade=d=0.65'+out);input=out;}
  const fade=spec.version===1?.34:.55;
  const audio=chains.concat(input+'atrim=duration='+seconds+',asetpts=PTS-STARTPTS,volume='+reel.gain+'dB,afade=t=in:st=0:d=0.10,afade=t=out:st='+(seconds-fade).toFixed(2)+':d='+fade+'[a]').join(';');
  const filter=video+';'+audio;
  const track=path.join(ASSETS,reel.slug+'.m4a');
  let args=['-hide_banner','-loglevel','error','-y','-i',raw,...Array.from({length:count},()=>['-i',track]).flat(),'-filter_complex_threads','2','-filter_complex',filter,'-map','[v]','-map','[a]','-pix_fmt','yuv420p'];
  const tail=['-c:a','aac','-b:a','192k','-ar','48000','-t',String(seconds),'-movflags','+faststart',partial];
  logger('Editing '+reel.title);
  if(nvenc){
   try{await execFile(ffmpeg,[...args,'-c:v','h264_nvenc','-preset','p4','-rc','vbr','-cq','19','-b:v','0',...tail],{cwd:captionDir})}
   catch(e){logger('NVENC unavailable for this clip; exporting using CPU.');await execFile(ffmpeg,[...args,'-c:v','libx264','-preset','fast','-crf','19',...tail],{cwd:captionDir})}
  }else await execFile(ffmpeg,[...args,'-c:v','libx264','-preset','fast','-crf','19',...tail],{cwd:captionDir});
  await checkVideo(ffmpeg,partial,spec,seconds,frameCount,true);
  await fsp.rename(partial,target);files.push(target);
  logger('Verified '+path.basename(target));
 }
 return files;
 }finally{if(captionDir!==ASSETS)await fsp.rm(captionDir,{recursive:true,force:true});}
}
function respond(res,status,body,type='text/plain; charset=utf-8'){res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(body)}
export async function createCaptureServer({raw,html,token,logger=console.log}){
 let resolveUpload,rejectUpload,uploaded=false,receiving=false,origin='';
 const result=new Promise((resolve,reject)=>{resolveUpload=resolve;rejectUpload=reject});
 result.catch(()=>{}); // Avoid an unhandled rejection before the launcher awaits it.
 const server=http.createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://127.0.0.1');
   if(req.method==='GET'&&url.pathname==='/'&&url.searchParams.get('job')===token){
    return respond(res,200,html,'text/html; charset=utf-8');
   }
   if(req.method==='GET'&&url.pathname==='/favicon.ico')return respond(res,204,'');
   if(req.method!=='POST'||req.headers['x-capture-token']!==token||req.headers.origin!==origin)return respond(res,403,'Not authorized');
   if(url.pathname==='/status'){
    let body='';
    for await(const c of req){body+=c.toString('utf8');if(body.length>2048){respond(res,413,'Too long');return}}
    logger(body.replace(/[\r\n]/g,' ').slice(0,512));
    if(/Capture error|Export failed|Capture unavailable|Encoder: /i.test(body))rejectUpload(Error(body));
    return respond(res,200,'OK');
   }
   if(url.pathname!=='/upload')return respond(res,404,'Not found');
   if(uploaded||receiving)return respond(res,409,'A capture already exists');
   if(req.headers['content-type']!=='video/webm')return respond(res,415,'Expected WebM');
   const length=Number(req.headers['content-length']);
   if(Number.isFinite(length)&&(length<1024||length>MAX_BYTES))return respond(res,413,'Capture size outside limit');
   receiving=true;let size=0;const incoming=raw+'.part';
   try{
    const limiter=new Transform({transform(chunk,encoding,callback){size+=chunk.length;callback(size>MAX_BYTES?Error('Capture exceeds size limit'):null,chunk)}});
    await pipeline(req,limiter,fs.createWriteStream(incoming,{flags:'wx'}));
    const fh=await fsp.open(incoming,'r');let header=Buffer.alloc(4);
    try{await fh.read(header,0,4,0)}finally{await fh.close()}
    if(size<1024||header.toString('hex')!=='1a45dfa3')throw Error('Invalid WebM header');
    await fsp.rename(incoming,raw);uploaded=true;receiving=false;
    respond(res,200,'Saved');resolveUpload(raw);
   }catch(e){receiving=false;await fsp.rm(incoming,{force:true}).catch(()=>{});if(!res.headersSent)respond(res,400,'Capture save failed');rejectUpload(e)}
  }catch(e){if(!res.headersSent)respond(res,500,'Local server error');rejectUpload(e)}
 });
 server.requestTimeout=MAX_CAPTURE_MS;
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 origin='http://127.0.0.1:'+server.address().port;
 return {server,origin,result};
}
async function main(){
 if(Number(process.versions.node.split('.')[0])<20)throw Error('Node.js 20 or newer is required.');
 const checking=process.argv.includes('--check');
 const info=toolInfo();
 console.log('Sunward Local Reels\nNode '+info.node+'\nBrowser: '+(info.chrome||'Chrome or Edge not found')+'\nFFmpeg: '+(info.ffmpeg||(info.ffmpegFound?'Found '+info.ffmpegFound+' but missing ASS subtitle filter':'Not found (PATH, local bin, or WinGet links)')));
 console.log('Loading '+(process.argv.includes('--local-plan')?'local':'latest GitHub')+' creative plan…');
 const plan=process.argv.includes('--local-plan')?await readPlan():await loadLatestPlan();
 const spec=captureForPlan(plan);
 console.log('PLAN: '+plan.id+' — '+plan.concept);
 for(const r of plan.reels)console.log('  '+r.title+' ('+r.shots.length+' shots, '+r.shots.reduce((n,s)=>n+s.seconds,0)+' seconds)');
 console.log('Preparing private capture page from the current checkout…');
 const html=await assembleCapture(plan);
 console.log('CAPTURE_BUILD_OK');
 if(checking){console.log('RECORD_READY='+Boolean(info.chrome)+'; MP4_READY='+Boolean(info.ffmpeg));return}
 if(!info.chrome)throw Error('Install Google Chrome or Microsoft Edge from its official website.');
 await fsp.mkdir(OUTPUT,{recursive:true});
 let lock=path.join(OUTPUT,'capture.lock'),lockFd;
 try{lockFd=fs.openSync(lock,'wx');fs.writeFileSync(lockFd,String(process.pid))}catch(e){if(e.code==='EEXIST')throw Error('A capture may already be running. Check output/capture.lock and the open capture window.');throw e}
 let browser,profile,server,timer,writeState,focusProcess;
 try{
 // New directory for every run; never overwrite existing reels.
 const job=await createBatchFolder(OUTPUT),sourceDir=path.join(job,'Source');
 await fsp.mkdir(sourceDir);
 await fsp.writeFile(path.join(sourceDir,'Reel Plan.json'),JSON.stringify(plan,null,2)+'\n');
 const statusFile=path.join(OUTPUT,'last-run.json'),logFile=path.join(sourceDir,'Recording Log.txt');
 writeState=async(state,extra={})=>fsp.writeFile(statusFile,JSON.stringify({state,job,captureVersion:spec.version,planId:plan.id,updated:new Date().toISOString(),...extra},null,2));
 const runtimeWarnings=[];
 const logger=s=>{if(/^Review warning /.test(s))runtimeWarnings.push(s);fs.appendFileSync(logFile,new Date().toISOString()+' '+s+'\n');if(/renderer|captur(e|ing) \d{2}|actual clock|^Shot |prepar|complete|error|verified|encoder|editing|upload|recorder window|^Review /i.test(s)){// Show concise status to TRIGGERcmd (every 5s for ongoing frames).
   if(!/Capturing|Preparing shot/.test(s)||Date.now()-(logger.last||0)>5000){console.log(s);logger.last=Date.now()}
 }};
  await writeState('recording');
  const raw=path.join(sourceDir,rawName),token=crypto.randomBytes(24).toString('hex');
  const capture=await createCaptureServer({raw,html,token,logger});server=capture.server;
  profile=await fsp.mkdtemp(path.join(os.tmpdir(),'Sunward-Reels-'));
  browser=spawn(info.chrome,[`--user-data-dir=${profile}`,`--app=${capture.origin}/?job=${token}`,'--window-size=900,950','--no-first-run','--no-default-browser-check','--enable-gpu','--disable-background-timer-throttling','--disable-renderer-backgrounding'],{stdio:'ignore',windowsHide:false,shell:false});
  focusProcess=raiseCaptureWindow(browser.pid,logger);
  const browserFailed=new Promise((_,reject)=>{browser.once('error',reject);browser.once('exit',code=>reject(Error('Capture browser exited before the recording was saved (code '+code+'). Leave the dedicated window open.')))});
  const timedOut=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Timed out waiting for the local capture. See Source/Recording Log.txt.')),MAX_CAPTURE_MS)});
  console.log('Recording native '+spec.width+' × '+spec.height+', '+spec.fps+' fps, '+spec.durations.join(' / ')+' seconds per reel ('+batchFrames(spec)+' rendered frames). Keep the capture window visible. Output: '+job);
  await Promise.race([capture.result,browserFailed,timedOut]);
  clearTimeout(timer);focusProcess?.kill();server.close();server.closeAllConnections?.();server=null;
  // Only terminate the browser instance launched by this job, which has its own new profile.
  browser.kill();browser=null;
  await writeState('captured',{raw});
  console.log('Saved raw gameplay: '+raw);
  if(!info.ffmpeg){
   await writeState('raw-only',{raw,message:'FFmpeg with ASS filter not available.'});
   console.log('RAW CAPTURE COMPLETE. Install FFmpeg with the ASS subtitle filter or put ffmpeg.exe in tools/reels/bin, then run Finish-Reels.cmd to create MP4s without recapturing.');
   return;
  }
  await writeState('editing',{raw});
  const files=await renderReels(info.ffmpeg,raw,job,logger,spec,plan);
  const review=await reviewReels(info.ffmpeg,files,job,spec,plan,logger,runtimeWarnings);
  await writeState('complete',{files,raw,review});
  console.log('SUCCESS: verified '+files.length+' MP4s in '+job);
 }catch(e){if(writeState)await writeState('failed',{error:e.message});throw e}
 finally{clearTimeout(timer);focusProcess?.kill();server?.close();server?.closeAllConnections?.();browser?.kill();if(lockFd!==undefined)fs.closeSync(lockFd);await fsp.rm(lock,{force:true});if(profile){try{await fsp.rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:300})}catch{/* Browser may still be shutting down; temporary profile is isolated. */}}}
}
async function finishExisting(){
 const info=toolInfo();if(!info.ffmpeg)throw Error('FFmpeg with ASS filters was not found.');
 const statePath=path.join(OUTPUT,'last-run.json');
 const state=JSON.parse(await fsp.readFile(statePath,'utf8'));
 const job=path.resolve(state.job),relative=path.relative(OUTPUT,job);
 if(!relative||relative.startsWith('..')||path.isAbsolute(relative))throw Error('Invalid job directory');
 const raw=[path.join(job,'Source',rawName),path.join(job,legacyRawName)].find(exists);
 if(!raw)throw Error('No completed raw capture in latest job');
 if((await fsp.readdir(job)).some(f=>/\.mp4$/i.test(f)&&!f.endsWith('.part.mp4')))throw Error('Existing finished MP4s present; keep them and run a fresh batch instead of overwriting.');
 const lock=path.join(OUTPUT,'capture.lock');let fd;
 try{fd=fs.openSync(lock,'wx');fs.writeFileSync(fd,String(process.pid));const plan=state.captureVersion>=3?await readPlan(path.join(job,'Source','Reel Plan.json')):null;const spec=captureVersion(state.captureVersion,plan);const files=await renderReels(info.ffmpeg,raw,job,console.log,spec,plan);const review=await reviewReels(info.ffmpeg,files,job,spec,plan,console.log);await fsp.writeFile(statePath,JSON.stringify({state:'complete',job,raw,files,review,captureVersion:spec.version,planId:plan?.id,updated:new Date().toISOString()},null,2));console.log('SUCCESS: verified '+files.length+' MP4s in '+job)}
 finally{if(fd!==undefined){fs.closeSync(fd);await fsp.rm(lock,{force:true})}}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 try{if(process.argv.includes('--finish'))await finishExisting();else await main()}catch(e){console.error('SUNWARD ERROR: '+e.message);process.exitCode=1}
}
