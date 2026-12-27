// Build a private capture page from the current checkout, never rewriting its
// generated player bundle or exposing capture controls to the released game.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { Script, runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { captureForPlan, batchFrames } from './capture-spec.mjs';
import { validatePlan } from './reel-plan.mjs';

const DIR=path.dirname(fileURLToPath(import.meta.url));
const REPO=path.resolve(DIR,'../..');
const panel=spec=>`<div id="recorder"><h2>Sunward Recorder</h2><p id="captureStatus">Initializing local GPU…</p><p>${spec.width} × ${spec.height} · ${spec.fps} fps<br>${spec.reels} videos · ${spec.durations.join(" / ")}s</p><button id="captureStart">Start recording</button><a id="captureDownload" hidden></a><p>Leave this window visible until the recording is complete.</p></div>`;
const css='<style>body{background:#111820!important}#c,#worldFX,#motion,#opticsShade{position:fixed!important;height:100vh!important;width:56.25vh!important;left:50%!important;top:0!important;transform:translateX(-50%)!important;right:auto!important}#motion,#worldFX,#opticsShade,#photoHelp{display:none!important}#recorder{position:fixed;top:16px;left:14px;max-width:220px;padding:14px;z-index:10000;background:#172432;color:#fff;border:1px solid #526473;border-radius:10px;font:14px/1.5 system-ui}#recorder h2{margin:0 0 10px;font-size:19px}#recorder button{display:block;width:100%;margin:7px 0;padding:9px;border-radius:4px}#recorder p{margin:10px 0}</style>';

function replaceOnce(source,anchor,replacement){
 if(source.split(anchor).length!==2)throw Error('Capture integration needs updating for this game version: '+anchor.slice(0,100));
 return source.replace(anchor,()=>replacement);
}
export async function assembleCapture(plan){
 validatePlan(plan);const spec=captureForPlan(plan);
 // The normal standalone build writes dist/game.js. Run it in a disposable
 // directory so even users with uncommitted source work keep their repo intact.
 const staging=await fs.mkdtemp(path.join(os.tmpdir(),'Sunward-ReelBuild-'));
 try{
  for(const entry of ['src','assets','styles','ui','index.html'])await fs.cp(path.join(REPO,entry),path.join(staging,entry),{recursive:true});
  await fs.mkdir(path.join(staging,'tools'));
  await fs.copyFile(path.join(REPO,'tools/build.mjs'),path.join(staging,'tools/build.mjs'));
  const built=spawnSync(process.execPath,[path.join(staging,'tools/build.mjs'),'--standalone'],{cwd:staging,encoding:'utf8',timeout:120000,windowsHide:true,maxBuffer:4*1024*1024});
  if(built.error||built.status!==0)throw Error('Standalone build failed: '+(built.error?.message||built.stderr||built.stdout||built.status));
  let page=await fs.readFile(path.join(staging,'dist/Sunward.html'),'utf8');
  // Embed validated JSON as data. Escape markup delimiters as defense in depth.
  const json=JSON.stringify(plan).replace(/</g,'\\u003c').replace(/>/g,'\\u003e');
  const constants=`const CAP_W=${spec.width},CAP_H=${spec.height},CAP_FPS=${spec.fps},CAP_TOTAL=${batchFrames(spec)},CAP_BITRATE=${spec.bitrate};\nconst CAP_PLAN=${json};\n`;
  const source=(await fs.readFile(path.join(DIR,'assets/capture-harness.js'),'utf8')).replace(/\r\n/g,'\n');
  const harness=constants+source;
  // Reject invalid dry-land or underwater paths before opening the browser.
  // The separate preview and final rendering still use streamed game surfaces.
  const manifest=JSON.parse(await fs.readFile(path.join(staging,'src/manifest.json'),'utf8'));
  const terrain=(await Promise.all(manifest.terrain.filter(p=>p!=='workers/terrain').map(p=>fs.readFile(path.join(staging,'src',p+'.js'),'utf8')))).join('\n');
  runInNewContext(terrain+'\n'+constants+source.split('const captureToken=')[0]+
   '\nfor(const s of capScenes){const poses=Array.from({length:49},(_,i)=>capPose(s,i/48));if(s.action==="bike-jump"&&(Math.max(...poses.map(v=>v.lift))<.35||Math.max(...poses.map(v=>v.lift))>25||poses.at(-1).airborne))throw Error("Bike jump needs a visible arc and safe landing before the cut: "+s.label);}',
   {document:{getElementById:()=>null}},{timeout:30000,filename:'capture-route-preflight.js'});

  if(/<\/script/i.test(harness))throw Error('Unsafe inline capture script');
  page=replaceOnce(page,'const dimensions=renderDimensions(innerWidth,innerHeight,devicePixelRatio,frameGround,cfg,frameGround?groundRenderScale:renderScale,resolutionLimits);','const dimensions={w:CAP_W,h:CAP_H,scale:1};');
  page=replaceOnce(page,'if(active&&!photo&&mode==="flight"){\nairAdvance(dt);}','captureBeforeFrame();if(active&&!photo&&mode==="flight"){\nairAdvance(dt);}');
  // The capture pose controls the focal length after player smoothing, and
  // a walking scene must never draw a ship at the player's eye coordinates.
  page=replaceOnce(page,'}}let f=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],r=', '}}captureLockLens();let f=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],r=');
  page=replaceOnce(page,'drawDetails(camera,cf,cr,cu,w/h,realDt);pruneFlightScenery();serviceSiteSurvey(t);if(!swim){','drawDetails(camera,cf,cr,cu,w/h,realDt);pruneFlightScenery();serviceSiteSurvey(t);if(!swim&&captureDrawShip()){');
  page=replaceOnce(page,'if(photo)photoStep(dt);updateExp(t,dt);','if(photo&&!captureDirected())photoStep(dt);updateExp(t,dt);');
  page=replaceOnce(page,'tile.dist<=tile.size*.5+18&&onGround()&&!swim&&!photo&&requiredGroundTile(tile,lodX,lodZ)','onGround()&&!swim&&requiredGroundTile(tile,pos[0],pos[2])');
  page=replaceOnce(page,'if(grounded&&tile.dist<Math.max(95,tile.size*.72))return true;','if(grounded&&(tile.dist<Math.max(95,tile.size*.72)||captureDirected()&&!swim&&requiredGroundTile(tile,pos[0],pos[2])))return true;');
  page=replaceOnce(page,'drawBloom(w,h,realDt);if(shot)','drawBloom(w,h,realDt);captureAfterFrame();if(shot)');
  page=replaceOnce(page,'updateQuickGuide();loadLocation();requestAnimationFrame(frame);','updateQuickGuide();loadLocation();\n'+harness+'\nrequestAnimationFrame(frame);');
  const titles=page.match(/<title>[\s\S]*?<\/title>/gi);
  if(titles?.length!==1)throw Error('Capture page needs a unique window title');
  page=replaceOnce(page,titles[0],'<title>Sunward Recorder</title>');
  page=replaceOnce(page,'<body>','<body>'+panel(spec));
  page=replaceOnce(page,'</head>',css+'</head>');
  // Reject syntax errors, duplicate declarations or missing integration points
  // before opening a browser or starting an upload.
  let scripts=0;
  for(const match of page.matchAll(/<script>([\s\S]*?)<\/script>/gi)){new Script(match[1],{filename:'Sunward-Reels-inline-'+(++scripts)+'.js'});}
  if(!scripts||!page.includes('captureAfterFrame();if(shot)'))throw Error('Incomplete capture page');
  return page;
 }finally{await fs.rm(staging,{recursive:true,force:true,maxRetries:3,retryDelay:200});}
}
