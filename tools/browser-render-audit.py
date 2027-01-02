"""Optional local browser render audit, no test hooks in shipped game.
Run from a built repository with Python Playwright and installed Chromium.
SUNWARD_CHROME=/path/to/chrome-headless-shell python tools/browser-render-audit.py --output /tmp/audit-logs
Set --root to benchmark a different built checkout with the identical harness.
Default 480x270 CSS viewport, DPR=1, fixed resolution; range overrides keep
software-rendered comparisons bounded. Warm just the framebuffer at 12%
resolution to stream geometry cheaply, then restore the requested preset
for measured frames. --native-range / --adaptive opt in. --hardware uses
Chrome's normal GPU selection; inspect adapter metadata to verify hardware.
Timing is actual rendered-frame cadence, NOT target-device or GPU-only FPS.
"""
import argparse
import base64
import functools
import hashlib
import json
import math
import os
from pathlib import Path
import shutil
import statistics
import threading
import time
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

SCENES = [
    dict(id="lumen-low", preset="Balanced", mode="flight", x=7690, z=8000,
         agl=55, yaw=math.pi/2, pitch=0, speed=80, day=.5, motion=True, clearance=45),
    dict(id="lumen-fast", preset="Balanced", mode="flight", x=6080, z=8000,
         agl=380, yaw=math.pi/2, pitch=-.06, speed=420, day=.5, motion=True, key="Shift"),
    dict(id="karst-fast", preset="Balanced", mode="flight", x=193000, z=-681000,
         agl=550, yaw=.68, pitch=-.05, speed=420, day=.5, motion=True, key="Shift"),
    dict(id="relic-cell-cross", preset="Balanced", mode="flight", x=191800, z=-681000,
         altitude=4000, yaw=math.pi/2, pitch=.0, speed=1600, day=.5, motion=True, key="Shift"),
    dict(id="cloud-cumulus-fast", preset="Balanced", mode="flight", x=-95163.52337379009, z=-12044.5910089463,
         altitude=3375.7694237167016, yaw=.07253033691225574, pitch=.01, speed=900, day=.5, motion=True, key="Shift"),
    dict(id="lumen-reflection", preset="High", mode="flight", x=6420, z=7700,
         agl=140, yaw=math.pi/2, pitch=-.35, speed=130, day=.5, motion=False),
    dict(id="sandstone-high", preset="Balanced", mode="flight", x=-39210, z=21434,
         agl=4200, yaw=math.pi/2, pitch=-.72, speed=130, day=.5, motion=False),
    dict(id="lumen-foot", preset="Low", mode="walk", x=7995, z=8014,
         park=[7984, 8003], yaw=0, pitch=0, day=.5, motion=True, key="w"),
    dict(id="lumen-sprint", preset="High", mode="walk", x=7995, z=8014,
         park=[7984, 8003], yaw=0, pitch=0, day=.5, motion=True, keys=["w","Shift"]),
    dict(id="survey-pass-bike", preset="Low", mode="walk", x=180000, z=-289945,
         park=[180016, -289976], yaw=math.atan2(-42,11), pitch=0, day=.5, motion=True, bike=True, key="w"),
    dict(id="survey-pass-fast-bike", preset="Balanced", mode="walk", x=180000, z=-289945,
         park=[180016, -289976], yaw=math.atan2(-42,11), pitch=0, day=.5, motion=True, bike=True, bikeInitialSpeed=20, key="w"),
    dict(id="survey-pass-faster-bike", preset="Balanced", mode="walk", x=180000, z=-289945,
         park=[180016, -289976], yaw=math.atan2(-42,11), pitch=0, day=.5, motion=True, bike=True, bikeInitialSpeed=60, key="w"),
    dict(id="survey-low-fast-bike", preset="Low", mode="walk", x=180000, z=-289945,
         park=[180016,-289976], yaw=math.atan2(-42,11), pitch=0, day=.5, motion=True, bike=True, bikeInitialSpeed=20, key="w"),
    dict(id="windgap-intermediate-bike", preset="Low", mode="walk", x=140162.95, z=-278884.45,
         park=[140000,-279000], yaw=math.atan2(33,-43), pitch=0, day=.5, motion=True, bike=True, bikeInitialSpeed=20, key="w"),
    dict(id="pine-terminal-bike", preset="Balanced", mode="walk", x=110268, z=-255878.54,
         park=[110000,-255990], yaw=math.atan2(26,43), pitch=0, day=.5, motion=True, bike=True, bikeInitialSpeed=20, key="w"),
    dict(id="windgap-terminal-foot", preset="High", mode="walk", x=140436.7142857143, z=-278890.14285714284,
         park=[140000,-279000], yaw=math.atan2(50,-17), pitch=-.15, day=.5, motion=True, key="w"),
    dict(id="sandstone-runway-foot", preset="Low", mode="walk", x=-38793, z=21434,
         park=[-38820,21448], yaw=-math.pi/2, pitch=-.10, day=.5, motion=True, key="w"),
    dict(id="starwatch-night", preset="Low", mode="walk", x=60000, z=-250625,
         park=[60013,-250650], yaw=0, pitch=-.07, day=.08, motion=False),
    dict(id="gorge-evening", preset="High", mode="flight", x=145400, z=-210300,
         agl=220, yaw=.32, pitch=-.08, speed=130, day=.72, motion=False),
    dict(id="great-cascades", preset="Balanced", mode="flight", x=464280,z=-367450,
         agl=240, yaw=.56, pitch=-.35, speed=130, day=.5, motion=False, landmark=[19,-16]),
    dict(id="starwatch-rain", preset="Balanced", mode="walk", x=60000, z=-250625,
         park=[60013,-250650], yaw=0, pitch=-.07, day=.5, weather="Rain", motion=False),
]

# Lives in the temporary intercepted script only. The production frame, draw
# routines, WebGL shaders, streaming workers and physics are the actual game.
HOOK = r"""
let auditState=null,auditFrameStart=0,auditDraws=0,auditTriangles=0,auditOther=0,auditTownBuilds=0,auditTownPatches=0,auditWildlifeDraws=0,auditWildlifeTriangles=0,auditGroundDraws=0,auditGroundTriangles=0,auditGroundCpu=0,auditVirtualGroundDraws=0,auditVirtualGroundTriangles=0,auditTerrainDraws=0,auditTerrainTriangles=0,auditTerrainBefore=0,auditTerrainBeforeTriangles=0;
let auditRelicRequests=0,auditRelicCompletions=0,auditRelicCold=0,auditRelicFarCold=0;
if(typeof relicSite==='function'){
 const original=relicSite;
 relicSite=function(i,j){
  if(auditState&&!relicSites.has(i+','+j)){
   auditRelicCold++;
   const x=(i+.25+.5*hash(i+8272,j+723))*RELIC_CELL,z=(j+.25+.5*hash(i-293,j+779))*RELIC_CELL;
   if(Math.hypot(x-pos[0],z-pos[2])>6000+Math.max(0,speed||0,bikeSpeed||0)*2)auditRelicFarCold++;
  }
  return original(i,j);
 };
}
if(typeof completeSiteSurvey==='function'){
 const original=completeSiteSurvey;
 completeSiteSurvey=function(data){
  const matched=siteSurveyPending?.kind==='relic'&&siteSurveyPending.token===data.token&&!data.error;
  const result=original(data);if(auditState&&matched&&relicSites.has(data.id))auditRelicCompletions++;return result;
 };
 if(sceneWorker){
  const post=sceneWorker.postMessage.bind(sceneWorker);
  sceneWorker.postMessage=function(msg,...rest){const result=post(msg,...rest);if(auditState&&msg.kind==='site-survey'&&msg.survey==='relic')auditRelicRequests++;return result;};
 }
}
const auditTownGeometry=townGeometry;
townGeometry=function(...args){if(auditState&&args[1])auditTownBuilds++;return auditTownGeometry(...args);};
if(typeof refreshTownFootingMesh==='function'){
 const original=refreshTownFootingMesh;
 refreshTownFootingMesh=function(...args){const done=original(...args);if(auditState&&done)auditTownPatches++;return done;};
}
const auditCount=(mode,count)=>{
 auditDraws++;
 if(mode===gl.TRIANGLES)auditTriangles+=Math.floor(count/3);
 else if(mode===gl.TRIANGLE_STRIP||mode===gl.TRIANGLE_FAN)auditTriangles+=Math.max(0,count-2);
 else auditOther+=count;
};
for(const name of ['drawElements','drawArrays']){
 const original=gl[name].bind(gl);
 gl[name]=function(...args){if(auditState&&auditState.phase!=='done')auditCount(args[0],name==='drawElements'?args[1]:args[2]);return original(...args)};
}
let auditMainDraws=0,auditOriginWrites=0,auditOffsetWrites=0,auditModeWrites=0;
const auditMainDraw=draw;
draw=function(m,first=0,count=m.n){if(auditState&&count)auditMainDraws++;return auditMainDraw(m,first,count);};
const auditUniform3f=gl.uniform3f.bind(gl),auditUniform1f=gl.uniform1f.bind(gl);
gl.uniform3f=function(loc,...v){if(auditState){if(loc===u.tileOrigin)auditOriginWrites++;if(loc===u.tileOffset)auditOffsetWrites++;}return auditUniform3f(loc,...v);};
gl.uniform1f=function(loc,v){if(auditState&&loc===u.tileMode)auditModeWrites++;return auditUniform1f(loc,v);};
let auditPasses={};
function auditPass(name,fn){
 return function(...args){
  const before=auditDraws,triangles=auditTriangles;
  const result=fn.apply(this,args);
  const pass=auditPasses[name]??={draws:0,triangles:0};
  pass.draws+=auditDraws-before;
  pass.triangles+=auditTriangles-triangles;
  return result;
 };
}
drawDetails=auditPass('coarse',drawDetails);
drawTowns=auditPass('towns',drawTowns);
const auditWildlife=drawWildlife;
drawWildlife=function(...args){const before=auditDraws,triangles=auditTriangles;const result=auditWildlife(...args);auditWildlifeDraws=auditDraws-before;auditWildlifeTriangles=auditTriangles-triangles;return result;};
const auditHeroTile=drawHeroTile;
drawHeroTile=function(...args){const result=auditHeroTile(...args);auditVirtualGroundDraws+=result.draws;auditVirtualGroundTriangles+=result.triangles;return result;};
const auditGroundScenery=drawGroundScenery;
drawGroundScenery=function(...args){const before=auditDraws,triangles=auditTriangles,time=performance.now();const result=auditGroundScenery(...args);auditGroundDraws=auditDraws-before;auditGroundTriangles=auditTriangles-triangles;auditGroundCpu=performance.now()-time;return result;};
function auditTerrainStart(){auditTerrainBefore=auditDraws;auditTerrainBeforeTriangles=auditTriangles;}
function auditTerrainEnd(){auditTerrainDraws=auditDraws-auditTerrainBefore;auditTerrainTriangles=auditTriangles-auditTerrainBeforeTriangles;}
function auditBegin(t){
 if(!auditState||auditState.phase==='done')return;
 auditPasses={};auditWildlifeDraws=auditWildlifeTriangles=0;
 auditMainDraws=auditOriginWrites=auditOffsetWrites=auditModeWrites=0;
 auditFrameStart=performance.now();auditDraws=auditTriangles=auditOther=auditGroundDraws=auditGroundTriangles=auditGroundCpu=auditVirtualGroundDraws=auditVirtualGroundTriangles=0;
 expedition.clock=auditState.scene.day;weatherScan=Infinity;mouse=[0,0];
}
function auditEnd(t,terrainLeaves,camera,scale,frameGround){
 const a=auditState;if(!a||a.phase==='done')return;
 const now=performance.now(), data={
  motionSize:[motion.width,motion.height],motionPainted,passes:auditPasses,agl:pos[1]-ground(pos[0],pos[2]),
  tick,mode,riding,crashed,tumble:!!tumble,pos:pos.slice(),camera:camera.slice(),
  speed,bikeSpeed,viewFocal,cloudVeil:cloudEntry,groundReady:frameGround?groundReady():null,
  nearLeaf:terrainLeaves.some(({m})=>m.size<=960&&Math.hypot(m.x0+m.size*.5-pos[0],m.z0+m.size*.5-pos[2])<1700),
  leaves:terrainLeaves.length,chunks:chunks.size,pending:pending.size,sceneryPending:scenePending.size,
  groundLeaves:groundLeaves.size,groundMeshes:groundScenery.size,detailMeshes:detailCache.size,
  trailIntermediate:(()=>{const support=typeof trailSupport120!=='undefined'&&cfg.groundDetail===0?terrainLeaves.filter(({m})=>m.size===120&&m.segments===24&&trailSupport120.get(m.x0/120)?.has(m.z0/120)).length:0;return {selected:support,extraNominalTriangles:support*960};})(),
  terrainDraws:{draws:auditTerrainDraws,triangles:auditTerrainTriangles,virtualDraws:terrainLeaves.reduce((s,{m})=>s+1+Number(!!m.water),0),virtualTriangles:terrainLeaves.reduce((s,{m})=>s+(m.n+(m.water?.n||0))/3,0)},
  groundSceneryDraws:{draws:auditGroundDraws,triangles:auditGroundTriangles,virtualDraws:auditVirtualGroundDraws,virtualTriangles:auditVirtualGroundTriangles,cpu:auditGroundCpu},
  wildlife:{land:wildlifeSeen.size,groups:wildlifeGroups.length,flocks:birdFlocks.size,draws:auditWildlifeDraws,triangles:auditWildlifeTriangles},
  terrainMaterialsReady,objectMaterialsReady,equipmentMaterialsReady,
  tileUniforms:{mainDraws:auditMainDraws,virtualWrites:auditMainDraws*3,origin:auditOriginWrites,offset:auditOffsetWrites,mode:auditModeWrites},
  relicSurvey:{cell:relicKey,queue:relicQueue.length,sites:relicList.length,cached:relicSites.size,pending:siteSurveyPending?.kind==='relic',requests:auditRelicRequests,completed:auditRelicCompletions,cold:auditRelicCold,farCold:auditRelicFarCold},
  width:c.width,height:c.height,scale,draws:auditDraws,triangles:auditTriangles,otherVertices:auditOther,
  siteSurvey:typeof siteSurveyStats!=='undefined'?{...siteSurveyStats,pending:!!siteSurveyPending}:null,
  siteCache:typeof siteMeshStats!=='undefined'?{...siteMeshStats,bytes:siteMeshBytes,entries:siteMeshCache.size,lumenActive:townMeshes.has('lumen')}:null,
  landmarkDraws:[...landmarkMeshes.keys()],
  townFooting:{builds:auditTownBuilds,patches:auditTownPatches,active:[...townMeshes].filter(([_,e])=>e.mesh.footingCells).map(([id,e])=>({id,cells:e.mesh.footingCells.length,current:e.footing===townGroundKey(e.mesh.footingCells)}))},
  planarReflection:planarView?{draws:planarView.draws,plane:planarView.plane,size:planarTarget?[planarTarget.width,planarTarget.height]:null}:null,
  meshBytes,seamStats:typeof seamStats!=='undefined'?{...seamStats}:null,frameMs:a.previous===null?null:t-a.previous,submitMs:now-auditFrameStart,
  lighting:worldLight,day:expedition.clock,weather:worldWeather.kind,
 };
 a.previous=t;a.last=data;
 if(a.phase==='warm'){
  a.warm++;
  a.ready=frameGround?data.groundReady:data.nearLeaf;
  const banks=terrainMaterialsReady&&objectMaterialsReady&&equipmentMaterialsReady;
  if(banks&&(a.ready&&a.warm>=a.minWarm||a.warm>=a.maxWarm)){
   a.phase='await-input';a.warmData=data;
  }
 }else if(a.phase==='sample'){
  a.samples.push(data);
  if(a.samples.length>=a.frames){
   // One readback after samples; it is deliberately not in measured intervals.
   a.image=c.toDataURL('image/png');a.glError=gl.getError();
   a.phase='done';keys={};active=false;
  }
 }
}
window.sunwardRenderAudit={
 configure(scene,opt){
  reset(true);guideOn=guideDepart=false;routeState.active=false;
  if(expedition.campaign)expedition.campaign.active=false;
  fieldAction=cacheMotion=fallingCrate=null;progress.bicycle=true;progress.engine=progress.steer=5;progress.unlimited=true;progress.claimed.lumen=true;
  cfg={...presets[scene.preset]};
  if(!opt.nativeRange){cfg.view=opt.view;cfg.groundView=opt.groundView;}
  if(!opt.adaptive)cfg.adaptive=0;
  presetName=scene.preset;renderScale=groundRenderScale=1;qualityMs=qualityFrames=qualityFast=0;
  expDay=true;expWeather=!!scene.weather;expedition.clock=scene.day;
  worldWeather={kind:scene.weather||'Clear',strength:scene.weather ? .75:0,storm:0};cloudEntry=shock=0;weatherScan=Infinity;
  townSearchKey=lmKey='';nearTown=nearLM=null;campaignMark=null;
  // Static photo-mode fixtures do not run discovery; prepare this exact
  // real procedural landmark for a controlled rendering regression.
  if(scene.landmark){const s=lmSite(lmCandidate(...scene.landmark));if(!s)throw Error('landmark fixture unavailable');lmList=[s];}
  yaw=scene.yaw;pitch=scene.pitch;roll=0;mode=scene.mode;cockpit=false;viewFocal=mode==='walk'?.90:1.25;groundReveal=1;groundZoom=0;
  if(mode==='walk'){
   pos=[scene.x,footGround(scene.x,scene.z)+1.72,scene.z];
   const [x,z]=scene.park;park={p:[x,ground(x,z)+3,z],yaw};
   landing={x:park.p[0],y:park.p[1],z:park.p[2],exit:{x:scene.x,z:scene.z}};
   speed=target=0;
  }else{
   let y=scene.altitude??(flightSurface(scene.x,scene.z)+scene.agl);
   for(let d=0;d<=700;d+=50)y=Math.max(y,flightSurface(scene.x+Math.sin(yaw)*d,scene.z+Math.cos(yaw)*d)+(scene.clearance??105));
   pos=[scene.x,y,scene.z];speed=target=scene.speed;park=null;
  }
  airReset();weatherClock=0;windClock=0;
  const p=mode==='walk'?pos.slice():[pos[0]-Math.sin(yaw)*35,pos[1]+14,pos[2]-Math.cos(yaw)*35];
  photo={p,yaw,pitch,view:viewFocal};
  const targetCfg={...cfg};
  cfg.resolution=cfg.groundResolution=opt.warmResolution;cfg.adaptive=0;
  auditState={scene,phase:'warm',targetCfg,minWarm:opt.minWarm,maxWarm:opt.maxWarm,frames:opt.frames,warm:0,samples:[],last:null,previous:null,ready:false};
  keys={};expDistancePos=null;refreshRoute();start();
  return {motionSetupMs:window.auditMotionSetupMs,scene,config:targetCfg,warmResolution:opt.warmResolution,biome:names[region(scene.x,scene.z)],initial:pos.slice(),renderer:gl.getParameter(gl.RENDERER),vendor:gl.getParameter(gl.VENDOR),
   adapter:(()=>{const ext=gl.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null})(),contextAttributes:gl.getContextAttributes(),actualDpr:devicePixelRatio};
 },
 status(){const a=auditState;return a?{phase:a.phase,warm:a.warm,ready:a.ready,last:a.last,samples:a.samples.length}:null;},
 begin(){
  const a=auditState;if(a.phase!=='await-input')throw Error('Not warmed: '+a.phase);
  cfg.resolution=a.targetCfg.resolution;cfg.groundResolution=a.targetCfg.groundResolution;cfg.adaptive=a.targetCfg.adaptive;
  renderScale=groundRenderScale=1;qualityMs=qualityFrames=qualityFast=0;
  if(a.scene.motion){photo=null;keys={};mouse=[0,0];airReset();}
  a.phase='armed';a.previous=null;return {mode,pos:pos.slice(),riding};
 },
 mount(){toggleBike();if(riding&&auditState.scene.bikeInitialSpeed)bikeSpeed=auditState.scene.bikeInitialSpeed;return {mode,riding,pos:pos.slice(),bikeSpeed,notice:notice.textContent};},
 go(){const a=auditState;if(a.phase!=='armed')throw Error('Not armed: '+a.phase);
  for(const key of a.scene.keys||(a.scene.key?[a.scene.key]:[])){const code=key==='Shift'?'ShiftLeft':'Key'+key.toUpperCase();window.dispatchEvent(new KeyboardEvent('keydown',{key,code,bubbles:true,cancelable:true}));}
  a.phase='sample';return {mode,pos:pos.slice(),riding};},
 result(){const a=auditState;return {phase:a.phase,ready:a.ready,warm:a.warm,warmData:a.warmData,last:a.last,samples:a.samples,glError:a.glError,image:a.image};}
};
"""

def instrument(source,profile_sections=False):
    marker = "loadLocation();requestAnimationFrame(frame);"
    assert source.count(marker)==1, "Game entry point changed; review harness anchor"
    source=source.replace(marker, HOOK + "\n" + marker)
    marker="function frame(t){requestAnimationFrame(frame);"; assert source.count(marker)==1, "Render loop changed; review harness anchor"
    source=source.replace(marker,marker+'if(auditState&&["await-input","armed","done"].includes(auditState.phase))return;')
    marker="}else nextGroundFrame=0;"
    assert source.count(marker)==1, "Frame gate changed; review harness anchor"
    source=source.replace(marker,marker+"auditBegin(t);")
    marker="let dt=Math.min(realDt,.075);"
    assert source.count(marker)==1, "Simulation dt declaration changed; review harness anchor"
    source=source.replace(marker,'let dt=auditState&&auditState.phase==="sample"?.05:Math.min(realDt,.075);')
    marker="drawBloom(w,h,realDt);"
    assert source.count(marker)==1, "Post render path changed; review harness anchor"
    source=source.replace(marker,marker+"auditEnd(t,terrainLeaves,camera,scale,frameGround);")
    if profile_sections:
        source=source.replace("let auditState=null,auditFrameStart=0","let auditSections={},auditCalls={},auditMark=0,auditState=null,auditFrameStart=0")
        source=source.replace("auditFrameStart=performance.now();","auditFrameStart=performance.now();auditMark=auditFrameStart;auditSections={};auditCalls={};")
        source=source.replace("const now=performance.now(), data={","const now=performance.now(), data={sections:auditSections,profileCalls:auditCalls,")
        # Nested calls within broad sections distinguish CPU work from
        # synchronous WebGL/driver waits. Timings overlap; never sum them.
        source=source.replace("\nprepareMotionSurface();","\nconst motionStart=performance.now();prepareMotionSurface();window.auditMotionSetupMs=performance.now()-motionStart;")
        functions=["airAdvance","bikeStep","tuneResolution","tuneMaterialFiltering","updateExp","updateEnvAudio",
                   "drawMotion","drawExpFX","drawBloom","watchGoals","campaignTick","campaignHud","worldFog","scanTowns","scanRelics","relicSite","scanLandmarks","drawTowns","drawRelics","drawLandmarks","drawStations","updateTerrainSeams","seamPlan","seamGeometry",
                   "seamStage","requestSeamJob"]
        wrappers=r"""
function auditTimed(name,fn){
 return function(...args){
  if(!auditState||auditState.phase==='done')return fn.apply(this,args);
  const start=performance.now();
  try{return fn.apply(this,args);}
  finally{const d=performance.now()-start,c=auditCalls[name]||(auditCalls[name]={count:0,ms:0,max:0});c.count++;c.ms+=d;c.max=Math.max(c.max,d);}
 };
}
"""
        for name in functions:
            if "function "+name+"(" in source:
                wrappers+=f"{name}=auditTimed('{name}',{name});\n"
        wrappers+=r"""
for(const key of ['width','height']){
 const descriptor=Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,key);
 Object.defineProperty(motion,key,{get:descriptor.get,set:auditTimed('motion.'+key,descriptor.set)});
}
for(const key of ['clearRect','stroke','fillRect']){
 mc[key]=auditTimed('motion.'+key,mc[key].bind(mc));
}
"""
        for name in ["clear","bufferData","bufferSubData"]:
            wrappers+=f"gl.{name}=auditTimed('gl.{name}',gl.{name}.bind(gl));\n"
        # The entry-point marker follows all production function declarations.
        entry="loadLocation();requestAnimationFrame(frame);"
        assert source.count(entry)==1
        source=source.replace(entry,wrappers+entry)
        upload=[("flushWorldStreaming(realDt*1000);","stream_upload")] if "flushWorldStreaming(realDt*1000);" in source else [("flushTerrain(realDt*1000);","terrain_upload"),("flushScenery();tick++;","scenery_upload")]
        reflection="updatePlanarReflection(camera,cf,cr,cu,fog,w,h,t/1000,realDt);"
        assert source.count(reflection)==1, "Reflection profile marker changed"
        source=source.replace(reflection,"if(auditState){auditSections.simulation=performance.now()-auditMark;auditMark=performance.now();}"+reflection)
        anchors=upload+[
          (reflection,"reflection"),
          ("for(let n of roots)visit(n,true);","selection"),(("terrainLeaves=selectTerrainSeams(terrainLeaves,grounded);" if "terrainLeaves=selectTerrainSeams(terrainLeaves,grounded);" in source else "updateTerrainSeams(terrainLeaves,grounded);"),"seam"),
          (("for(const {m,mask} of terrainLeaves)terrainDraw(m,mask,terrainPlanes);" if "terrainDraw(m,mask,terrainPlanes);" in source else "for(const {m,mask} of terrainLeaves)terrainDraw(m,mask);"),"terrain_draw"),
          ("drawStations(camera);","towns_stations"),(("drawWildlife(t,cf,cr,cu,w/h);" if "drawWildlife(t,cf,cr,cu,w/h);" in source else "drawWildlife(t);"),"wildlife"),("pruneFlightScenery();","scenery"),
          ("drawClouds(camera,cf,cr,cu,fog,w/h,t/1000);","clouds"),
        ]
        for anchor,key in anchors:
            assert source.count(anchor)==1, "Profile section changed: "+key
            source=source.replace(anchor,anchor+f"if(auditState){{auditSections.{key}=performance.now()-auditMark;auditMark=performance.now();}}")
    terrain_draw="for(const {m,mask} of terrainLeaves)terrainDraw(m,mask,terrainPlanes);" if "terrainDraw(m,mask,terrainPlanes);" in source else "for(const {m,mask} of terrainLeaves)terrainDraw(m,mask);"
    assert source.count(terrain_draw)==1
    source=source.replace(terrain_draw,"auditTerrainStart();"+terrain_draw+"auditTerrainEnd();")
    return source

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

def summary(samples):
    if len(samples)<2:return {}
    dt=[s["frameMs"] for s in samples if s["frameMs"] and s["frameMs"]>0]
    med=lambda key: round(statistics.median(s[key] for s in samples),2)
    return {
        "renderedIntervals":len(dt), "medianFrameMs":round(statistics.median(dt),2) if dt else None,
        "p95FrameMs":round(sorted(dt)[math.ceil(len(dt)*.95)-1],2) if dt else None,
        "medianSubmitMs":med("submitMs"),"medianDraws":med("draws"),
        "medianSubmittedTriangles":med("triangles"),"medianTerrainLeaves":med("leaves"),
        "medianMeshBytes":med("meshBytes"),"canvasSizes":sorted({f'{s["width"]}x{s["height"]}' for s in samples}),
        "allLocalReady":all(s["groundReady"] if s["groundReady"] is not None else s["nearLeaf"] for s in samples),
        "modeAndRide":sorted({f'{s["mode"]} / bike={s["riding"]}' for s in samples}),
    }

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--root",type=Path,default=Path.cwd());p.add_argument("--output",type=Path,required=True)
    p.add_argument("--scenes",nargs="*",choices=[s["id"] for s in SCENES],default=[s["id"] for s in SCENES])
    p.add_argument("--width",type=int,default=480);p.add_argument("--height",type=int,default=270)
    p.add_argument("--dpr",type=float,default=1)
    p.add_argument("--min-warm",type=int,default=24);p.add_argument("--max-warm",type=int,default=100);p.add_argument("--warm-resolution",type=float,default=12)
    p.add_argument("--frames",type=int,default=7);p.add_argument("--timeout",type=int,default=100)
    p.add_argument("--native-range",action="store_true");p.add_argument("--adaptive",action="store_true")
    p.add_argument("--view",type=float,default=35);p.add_argument("--ground-view",type=float,default=15)
    p.add_argument("--hardware",action="store_true",help="Do not force SwiftShader; verify actual adapter in report")
    p.add_argument("--profile-sections",action="store_true",help="Record CPU submission time by renderer section; not GPU timing")
    args=p.parse_args();root=args.root.resolve();out=args.output.resolve();out.mkdir(parents=True,exist_ok=True)
    original=(root/"dist/game.js").read_text(encoding="utf-8");bundle=instrument(original,args.profile_sections)
    server=ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    results=[]
    opts=dict(nativeRange=args.native_range,adaptive=args.adaptive,minWarm=args.min_warm,maxWarm=args.max_warm,frames=args.frames,warmResolution=args.warm_resolution,view=args.view,groundView=args.ground_view)
    meta=dict(bundleSha256=hashlib.sha256(original.encode()).hexdigest(),viewport=[args.width,args.height],dpr=args.dpr,options=opts,
        hardwareRequested=args.hardware,profileSections=args.profile_sections,timing="Rendered-frame intervals and main-thread submission times. Verify adapter; short streaming samples are not steady-state GPU benchmarks.")
    try:
      with sync_playwright() as pw:
        chrome=os.getenv("SUNWARD_CHROME") or shutil.which("chromium")
        flags=["--disable-dev-shm-usage"]
        if not args.hardware:flags += ["--enable-unsafe-swiftshader","--use-angle=swiftshader"]
        browser=pw.chromium.launch(executable_path=chrome,args=flags)
        for scene in SCENES:
          if scene["id"] not in args.scenes:continue
          rec={"scene":scene,"errors":[],"consoleErrors":[],"failedRequests":[]}
          page=browser.new_page(viewport={"width":args.width,"height":args.height},device_scale_factor=args.dpr)
          page.on("pageerror",lambda error:(rec["errors"].append(str(error)),print(scene["id"],"pageerror:",str(error)[:200],flush=True)))
          page.on("console",lambda m:rec["consoleErrors"].append({"text":m.text,"url":m.location.get("url","")}) if m.type=="error" else None)
          page.on("requestfailed",lambda req:rec["failedRequests"].append({"url":req.url,"failure":req.failure}))
          try:
            page.route("**/dist/game.js",lambda route:route.fulfill(status=200,body=bundle,content_type="application/javascript"))
            print("Loading",scene["id"],flush=True);page.goto(f"http://127.0.0.1:{server.server_port}/index.html",wait_until="domcontentloaded")
            page.wait_for_function("!!window.sunwardRenderAudit",timeout=30000)
            # User gesture unlocks normal game start, ordinary keydown handler is exercised below.
            page.locator("#start").click(force=True)
            rec["setup"]=page.evaluate("([s,o])=>sunwardRenderAudit.configure(s,o)",[scene,opts]);print("Warming",scene["id"],rec["setup"]["initial"],flush=True)
            page.wait_for_function("sunwardRenderAudit.status()?.phase==='await-input'",timeout=args.timeout*1000,polling=250)
            warm_status=page.evaluate("sunwardRenderAudit.status()")
            rec["warmStatus"]=warm_status
            print("Warm status",scene["id"],warm_status,flush=True)
            # Retain readiness diagnostics even if the process is externally timed out.
            (out/"render-audit.json").write_text(json.dumps({"meta":meta,"results":results+[{**rec,"pass":False,"partial":True}]},indent=2),encoding="utf-8")
            page.evaluate("sunwardRenderAudit.begin()")
            if scene.get("bike"):
              print("Mounting",scene["id"],flush=True)
              rec["mount"]=page.evaluate("sunwardRenderAudit.mount()");print("Mounted",rec["mount"],flush=True)
            rec["start"]=page.evaluate("sunwardRenderAudit.go()");print("Sampling",scene["id"],rec["start"],flush=True)
            page.wait_for_function("sunwardRenderAudit.status()?.phase==='done'",timeout=args.timeout*1000,polling=250)
            raw=page.evaluate("sunwardRenderAudit.result()")
            if raw.get("image") and raw["image"].startswith("data:image/png;"):
              (out/(scene["id"]+".png")).write_bytes(base64.b64decode(raw.pop("image").split(",",1)[1]))
            rec.update(raw);rec["summary"]=summary(rec["samples"])
            localFailures=[r for r in rec["failedRequests"] if r["url"].startswith(f"http://127.0.0.1:{server.server_port}/") and not r["url"].endswith("favicon.ico")]
            local_console=[e for e in rec["consoleErrors"] if not e["url"].startswith("https://sdk.crazygames.com/")]
            rec["pass"]=not rec["errors"] and not local_console and not localFailures and rec["glError"]==0 and not any(s["crashed"] or s["tumble"] for s in rec["samples"])
            if scene.get("bike"):rec["pass"]=rec["pass"] and any(s["riding"] for s in rec["samples"])
          except Exception as exc:
            rec["pass"]=False;rec["error"]=str(exc)[:500]
            try:rec["status"]=page.evaluate("window.sunwardRenderAudit?.status()")
            except Exception:pass
          finally:
            results.append(rec)
            print(scene["id"],json.dumps({"pass":rec["pass"],"ready":rec.get("ready"),"summary":rec.get("summary"),"error":rec.get("error"),"errors":rec.get("errors"),"failedRequests":rec.get("failedRequests")}),flush=True)
            (out/"render-audit.json").write_text(json.dumps({"meta":meta,"results":results},indent=2),encoding="utf-8")
            page.close()
        browser.close()
    finally:server.shutdown()
    print("Report:",out/"render-audit.json",flush=True)
    if not all(r["pass"] for r in results):raise SystemExit(1)
if __name__=="__main__":main()
