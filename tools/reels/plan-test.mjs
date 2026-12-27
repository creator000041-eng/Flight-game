import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { readPlan, validatePlan, plannedEdits, plannedAss, loadLatestPlan, PLAN_URL } from './reel-plan.mjs';
import { captureForPlan, captureVersion, batchFrames, reelStartFrame, reelSeconds, framesPerReel } from './capture-spec.mjs';
import { assembleCapture } from './assemble.mjs';

const dir=path.dirname(fileURLToPath(import.meta.url)),repo=path.resolve(dir,'../..');
const latest=await readPlan();
const plan=await readPlan(path.join(dir,'plans','director-v2-example.json'));const spec=captureForPlan(plan);
const old=await readPlan(path.join(dir,"plans","flight-v1-example.json"));
assert.equal(batchFrames(captureVersion(3,old)),3600);assert.equal(batchFrames(captureForPlan(old)),3600);
assert.equal(batchFrames(captureVersion(4,plan)),batchFrames(spec));
assert.deepEqual(spec.durations,[17,24,21]);assert.deepEqual([0,1,2].map(i=>reelStartFrame(spec,i)),[0,1020,2460]);
assert.equal(plan.reels.length,3);
for(const mutate of [
 p=>p.command='cmd.exe',
 p=>p.reels[0].title='../overwrite',
 p=>p.reels[0].music='../../arbitrary',
 p=>p.reels[0].shots[0].seconds=99,
 p=>p.reels[0].shots[0].hour=30,
 p=>p.reels[0].shots[0].weather="arbitrary",
 p=>p.reels[0].shots[0].mode="execute",
 p=>p.reels[0].shots[0].altitudeMode="depth",
 p=>p.reels[0].captions[0].end=45,
 p=>p.reels[0].shots[0].from[0]=1e12,
 p=>p.reels[0].captions[0].text='</script><script>alert(1)</script>',
 p=>p.reels[0].captions[0].text='{\\pos(10,20)}unsafe',
 p=>p.reels[0].shots[0].cameraTo.focal=99
]){
 const candidate=structuredClone(plan);mutate(candidate);
 assert.throws(()=>validatePlan(candidate),/Invalid reel plan/);
}
// Test the remote loader deterministically without a network request.
const originalFetch=globalThis.fetch;
try{
 globalThis.fetch=async(url,options)=>{
  assert(url.startsWith(PLAN_URL+'?fresh='));
  assert.equal(options.redirect,'error');
  return new Response(JSON.stringify(plan));
 };
 assert.equal((await loadLatestPlan()).id,plan.id);
 globalThis.fetch=async()=>new Response('x'.repeat(70000));
 await assert.rejects(loadLatestPlan,/64 KB/);
 globalThis.fetch=async()=>new Response('not found',{status:404});
 await assert.rejects(loadLatestPlan,/HTTP 404/);
}finally{globalThis.fetch=originalFetch;}
const edits=plannedEdits(plan);
assert.equal(new Set(edits.map(x=>x.title)).size,3);
const template=await fs.readFile(path.join(dir,'assets','01-Cinematic.ass'),'utf8');
for(const edit of edits){const ass=plannedAss(template,edit.captions);assert(ass.includes('[Events]'));assert.equal(ass.split('\n').filter(x=>x.startsWith('Dialogue:')).length,edit.captions.length);assert(ass.includes('Dialogue: 0,'))}
// Run the terrain prelude from the current checkout, then the capture harness's
// pure camera functions. Sample every planned route, including endpoints.
const manifest=JSON.parse(await fs.readFile(path.join(repo,'src/manifest.json'),'utf8'));
const terrain=(await Promise.all(manifest.terrain.filter(p=>p!=='workers/terrain').map(p=>fs.readFile(path.join(repo,'src',p+'.js'),'utf8')))).join('\n');
const harness=(await fs.readFile(path.join(dir,'assets/capture-harness.js'),'utf8')).split('const captureToken=')[0];
const context={document:{getElementById:()=>null},CAP_PLAN:plan,CAP_FPS:spec.fps,CAP_TOTAL:batchFrames(spec)};
const results=vm.runInNewContext(terrain+'\n'+harness+'\n'+
 `capScenes.map(s=>({label:s.label,mode:s.mode,frames:s.frames,firstFrame:s.firstFrame,poses:Array.from({length:21},(_,i)=>{const v=capPose(s,i/20);return {p:v.p,cam:v.cam,look:v.look,focal:v.focal,phase:v.phase,grade:v.grade,base:v.base,clearance:v.p[1]-capTerrain(v.p[0],v.p[2]),seaFloor:naturalHeight(v.p[0],v.p[2]),cameraClearance:v.cam[1]-(s.mode==='swim'?naturalHeight(v.cam[0],v.cam[2]):capSurface(v.cam[0],v.cam[2])),aimDistance:Math.hypot(...v.look.map((x,j)=>x-v.cam[j]))}})}))`,
 context,{timeout:25000,filename:'planned-camera-test.js'});
let total=0;
for(const s of results){
 assert.equal(s.firstFrame,total);total+=s.frames;
 for(const v of s.poses){
  assert([...v.p,...v.cam,...v.look,v.focal,v.phase,v.grade].every(Number.isFinite));
  assert(v.aimDistance>.15);
  if(s.mode==='flight'||s.mode==='scenic')assert(v.clearance>=14.99&&v.cameraClearance>=4.99);
  else if(s.mode==='swim')assert(v.p[1]<-.55&&v.cam[1]<=-.55&&v.p[1]-v.seaFloor>=.64&&v.cameraClearance>=.49);
  else assert(v.p[1]-v.base>=1.7&&v.cameraClearance>=.54);
 }
 console.log(s.label+': '+s.frames+' frames; '+s.mode+'; clock '+(s.poses[0].phase*24).toFixed(2)+'h');
}
assert.equal(total,batchFrames(spec));
const sun=phase=>Math.sin((phase-.25)*Math.PI*2);
assert(sun(results[0].poses[0].phase)<0&&sun(results[1].poses[0].phase)<0&&sun(results[2].poses[0].phase)<-.9);
// Exercise the actual state adapter and production updateExp solar math
// together. Only graphics/streaming are stubbed; the pose math and mode
// assignments come directly from the capture harness.
const stateHarness=(await fs.readFile(path.join(dir,'assets','capture-harness.js'),'utf8')).split('function captureAfterFrame()')[0];
const weather=(await fs.readFile(path.join(repo,'src/world/weather.js'),'utf8')).split('// Wildlife:')[0];
const weatherPrelude=`
let active=true,mode='flight',photo=null,swim=null,park=null,landing=null,launch=null,tumble=null,fieldAction=null;
let groundReveal=0,walkVX=0,walkVZ=0,walkPhase=0,walkBob=0,walkSway=0,landingBob=0,jumpHeight=0,jumpVelocity=0;
let riding=false,bikeSpeed=0,bikeSpin=0,ride={base:0,grade:0,bank:0,crank:0,clock:0};
let pos=[0,0,0],yaw=0,pitch=0,roll=0,speed=0,target=0,viewFocal=1,cockpit=false,keys={};
let expedition={clock:.5,cells:{}},expDay=true,expWeather=true,worldWeather={kind:'Clear',strength:0,storm:0};
let worldLight=1,worldTwilight=0,worldAurora=0,weatherClock=0,shock=0,wasMach=false,expCell='';
const cfg={};
function clamp(x,a,b){return Math.max(a,Math.min(b,x))}
function onGround(){return mode==='walk'||mode==='landed'}
function walkGround(x,z){return capSurface(x,z)}
function clearGroundScenery(){}
function clearLocalParticles(){}
function clearWeatherParticles(){}
function airReset(){}
function soundSpeed(){return 340}
`;
const adapter=vm.runInNewContext(terrain+'\n'+weatherPrelude+'\n'+weather+'\n'+stateHarness+'\n'+
 `capScenes.map((s,i)=>{capScene=i;capState='record';capIndex=s.frames-1;captureBeforeFrame();updateExp(100,.016);captureLockLens();return {mode,riding,swim:!!swim,phase:expedition.clock,light:worldLight,twilight:worldTwilight,cam:photo?.p,ship:captureDrawShip(),weather:worldWeather.kind,capState,focal:viewFocal}})`,
 {document:{getElementById:()=>({})},CAP_PLAN:plan,CAP_FPS:spec.fps,CAP_TOTAL:batchFrames(spec),location:{search:''},URLSearchParams,performance:{now:()=>2000},fetch:async()=>({})},{timeout:25000});
assert(adapter.every(a=>a.capState==='record'&&a.cam?.every(Number.isFinite)));
assert(adapter[0].light<.9&&adapter[1].light<.6&&adapter[2].light===.2);
assert(adapter[1].mode==='landed'&&adapter[1].ship);
assert(adapter[3].mode==='walk'&&!adapter[3].riding&&!adapter[3].ship);
assert(adapter[4].riding&&adapter[4].weather==='Rain'&&!adapter[4].ship);
assert(adapter[8].swim&&!adapter[8].riding&&!adapter[8].ship);
console.log('PASS: real solar updater, flight/park/walk/bike/swim state, rain, and lens adapter.');
// Version three adds only explicit, scoped actions. Keep a fixed example
// independent of future changes to the remotely selected creative plan.
const actionPlan=await readPlan(path.join(dir,'plans','director-v3-example.json'));
const actionSpec=captureForPlan(actionPlan);
assert.deepEqual(actionSpec.durations,[12,11,11]);
for(const mutate of [
 p=>p.reels[0].shots[0].action='execute',
 p=>p.reels[0].shots[0].action='bike-jump',
 p=>p.reels[1].shots[1].seconds=2,
 p=>p.reels[2].shots[2].action='bike-jump',
 p=>delete p.reels[2].shots[2].action
]){
 const candidate=structuredClone(actionPlan);mutate(candidate);
 assert.throws(()=>validatePlan(candidate),/Invalid reel plan/);
}
const motion=vm.runInNewContext(terrain+'\n'+harness+'\n'+
 `capScenes.map(s=>{const a=Array.from({length:101},(_,i)=>capPose(s,i/100));return {action:s.action,peak:Math.max(...a.map(v=>v.lift)),landed:!a.at(-1).airborne,actionT:a.at(-1).actionT,initialT:a[0].actionT}})`,
 {document:{getElementById:()=>null},CAP_PLAN:actionPlan,CAP_FPS:actionSpec.fps,CAP_TOTAL:batchFrames(actionSpec)},{timeout:25000});
const jump=motion.find(s=>s.action==='bike-jump'),salvage=motion.find(s=>s.action==='wreck-salvage');
assert(jump.peak>5&&jump.peak<12&&jump.landed);
assert.equal(salvage.initialT,0);assert.equal(salvage.actionT,1);
const actionAdapter=vm.runInNewContext(terrain+'\n'+weatherPrelude+'\n'+weather+'\n'+stateHarness+'\n'+
 `capScenes.flatMap((s,i)=>s.action==='none'?[]:[.0,.45,1].map(u=>{capScene=i;capState='record';capIndex=Math.round(u*(s.frames-1));captureBeforeFrame();return {action:s.action,lift:ride.lift,air:ride.air,fieldAction,capState}}))`,
 {document:{getElementById:()=>({})},CAP_PLAN:actionPlan,CAP_FPS:actionSpec.fps,CAP_TOTAL:batchFrames(actionSpec),location:{search:''},URLSearchParams,performance:{now:()=>2000},fetch:async()=>({})},{timeout:25000});
assert(actionAdapter.every(a=>a.capState==='record'));
assert(actionAdapter[1].air===1&&actionAdapter[1].lift>3&&actionAdapter[2].air===0);
assert.equal(actionAdapter[3].fieldAction.t,0);assert.equal(actionAdapter[5].fieldAction.kind,'salvage');assert.equal(actionAdapter[5].fieldAction.job.offset,0);assert.equal(actionAdapter[5].fieldAction.t,1);
console.log('PASS: scoped jump and chart case actions, ballistic trajectory and actual renderer state adapter.');
const html=await assembleCapture(latest);assert(html.includes('CAP_TOTAL='+batchFrames(captureForPlan(latest))));assert(html.includes(latest.id));
const oldHtml=await assembleCapture(old);assert(oldHtml.includes('CAP_TOTAL=3600'));
console.log('PASS: plan validation, native frame offsets, sampled terrain and camera clearances, custom ASS captions and current standalone build.');
