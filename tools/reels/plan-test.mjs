import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { readPlan, validatePlan, plannedEdits, plannedAss, loadLatestPlan, PLAN_URL } from './reel-plan.mjs';
import { CURRENT_CAPTURE as spec, batchFrames } from './capture-spec.mjs';
import { assembleCapture } from './assemble.mjs';

const dir=path.dirname(fileURLToPath(import.meta.url)),repo=path.resolve(dir,'../..');
const plan=await readPlan();
assert.equal(plan.reels.length,3);
for(const mutate of [
 p=>p.command='cmd.exe',
 p=>p.reels[0].title='../overwrite',
 p=>p.reels[0].music='../../arbitrary',
 p=>p.reels[0].shots[0].seconds=10,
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
for(const edit of edits){const ass=plannedAss(template,edit.captions);assert(ass.includes('[Events]'));assert.equal(ass.split('\n').filter(x=>x.startsWith('Dialogue:')).length,edit.captions.length);assert(ass.includes('0:00:19.90'))}
// Run the terrain prelude from the current checkout, then the capture harness's
// pure camera functions. Sample every planned route, including endpoints.
const manifest=JSON.parse(await fs.readFile(path.join(repo,'src/manifest.json'),'utf8'));
const terrain=(await Promise.all(manifest.terrain.filter(p=>p!=='workers/terrain').map(p=>fs.readFile(path.join(repo,'src',p+'.js'),'utf8')))).join('\n');
const harness=(await fs.readFile(path.join(dir,'assets/capture-harness.js'),'utf8')).split('const captureToken=')[0];
const context={document:{getElementById:()=>null},CAP_PLAN:plan,CAP_FPS:spec.fps,CAP_TOTAL:batchFrames(spec)};
const results=vm.runInNewContext(terrain+'\n'+harness+'\n'+
 `capScenes.map(s=>({label:s.label,frames:s.frames,firstFrame:s.firstFrame,poses:Array.from({length:11},(_,i)=>{const v=capPose(s,i/10);return {p:v.p,cam:v.cam,look:v.look,focal:v.focal,clearance:v.p[1]-capTerrain(v.p[0],v.p[2]),cameraClearance:v.cam[1]-capTerrain(v.cam[0],v.cam[2]),aimDistance:Math.hypot(...v.look.map((x,j)=>x-v.cam[j]))}})}))`,
 context,{timeout:25000,filename:'planned-camera-test.js'});
let total=0;
for(const s of results){
 assert.equal(s.firstFrame,total);total+=s.frames;
 for(const v of s.poses){
  assert([...v.p,...v.cam,...v.look,v.focal].every(Number.isFinite));
  assert(v.clearance>=14.99&&v.cameraClearance>=4.99&&v.aimDistance>1);
 }
 console.log(s.label+': '+s.frames+' frames; lowest tested aircraft clearance '+Math.min(...s.poses.map(x=>x.clearance)).toFixed(1)+' m');
}
assert.equal(total,batchFrames(spec));
const html=await assembleCapture(plan);assert(html.includes('CAP_TOTAL=3600'));assert(html.includes(plan.id));
console.log('PASS: plan validation, native frame offsets, sampled terrain and camera clearances, custom ASS captions and current standalone build.');
