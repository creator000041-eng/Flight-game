import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
const source=fs.readFileSync('src/render/reflections.js','utf8');
const base=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
const setup=code=>{
 const c=vm.createContext({});
 vm.runInContext('const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);\n'+code.slice(0,code.indexOf('const reflectionVS'))+
   (code.includes('function reflectionDistanceOrder')?code.slice(code.indexOf('function reflectionDistanceOrder'),code.indexOf('function staticReflectionMeshes')):'function reflectionDistanceOrder(meshes,camera){return meshes.slice().sort((a,b)=>reflectionMeshDistance(a,camera)-reflectionMeshDistance(b,camera));}'),c);
 return c;
};
const current=setup(source);
const original=base?setup(execFileSync('git',['show',base+':src/render/reflections.js'],{encoding:'utf8'})):null;
// Compare exact original selection/ranking independently of shader state.
function prior(meshes,camera,forward,right,up,aspect,focal,previous){
 const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
 let best=null,score=Infinity;
 for(const m of meshes)for(const p of m.reflectionSamples||[]){
  const d=p.map((v,i)=>v-camera[i]),height=-d[1];
  if(height<.25||height>420)continue;
  const range=Math.hypot(...d);if(range>1800)continue;
  const depth=dot(d,forward);
  if(depth<.7||Math.abs(dot(d,right))*focal>depth*aspect*1.6||Math.abs(dot(d,up))*focal>depth*1.6)continue;
  const rank=range*(previous!==undefined&&Math.abs(previous-p[1])<.35?.79:1);
  if(rank<score){score=rank;best=p;}
 }
 return best;
}
let state=987654321;
const random=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296;
const scenarios=[];
for(let i=0;i<160;i++){
 const camera=[(random()-.5)*2e7,10+random()*800,(random()-.5)*2e7];
 const angle=random()*Math.PI*2,pitch=(random()-.5)*1.4;
 const forward=[Math.sin(angle)*Math.cos(pitch),Math.sin(pitch),Math.cos(angle)*Math.cos(pitch)],
 right=[Math.cos(angle),0,-Math.sin(angle)],up=[-Math.sin(angle)*Math.sin(pitch),Math.cos(pitch),-Math.cos(angle)*Math.sin(pitch)];
 const meshes=Array.from({length:160},(_,m)=>({id:m,x0:camera[0]+(random()-.5)*10000,z0:camera[2]+(random()-.5)*10000,size:60*2**(m%7),
 reflectionSamples:Array.from({length:25},()=>[camera[0]+(random()-.5)*8500,camera[1]-random()*700-1,camera[2]+(random()-.5)*8500])}));
 for(const h of [.249999,.25,420,420.00001]){
  meshes[0].reflectionSamples.push([camera[0]+80*forward[0],camera[1]-h,camera[2]+80*forward[2]]);
 }
 // Identical sort keys retain traversal order.
 meshes[0].x0=meshes[1].x0;meshes[0].z0=meshes[1].z0;meshes[0].size=meshes[1].size;
 const aspect=[.56,1,1.777,2.33][i%4],focal=[.9,1.25,4.5][i%3],previous=i%2?undefined:camera[1]-120;
 scenarios.push({meshes,camera,args:[meshes,camera,forward,right,up,aspect,focal,previous]});
}
for(const {meshes,camera,args} of scenarios){
 assert.equal(current.choosePlanarWater(...args),prior(...args));
 assert.deepEqual(Array.from(current.reflectionDistanceOrder(meshes,camera)),meshes.slice().sort((a,b)=>current.reflectionMeshDistance(a,camera)-current.reflectionMeshDistance(b,camera)));
 if(original)assert.equal(current.choosePlanarWater(...args),original.choosePlanarWater(...args));
}
console.log('Reflection exact selection:',{scenarios:scenarios.length,samples:scenarios.length*(160*25+4),sortedMeshes:scenarios.length*160});
if(original){
 const timings={before:[],after:[]};
 for(let i=0;i<5;i++)for(const old of i%2?[false,true]:[true,false]){
  const c=old?original:current,t=performance.now(),cpu=process.cpuUsage();
  for(const {args,meshes,camera} of scenarios){c.choosePlanarWater(...args);c.reflectionDistanceOrder(meshes,camera);}
  const d=process.cpuUsage(cpu);timings[old?'before':'after'].push({cpu:(d.user+d.system)/1000,wall:performance.now()-t});
 }
 const median=(v,k)=>v.map(x=>x[k]).sort((a,b)=>a-b)[2];
 console.log('Reflection selection-only benchmark:',Object.fromEntries(Object.entries(timings).map(([k,v])=>[k,{cpu:median(v,'cpu'),wall:median(v,'wall')}])));
}
const calls={textures:0,frames:0,depths:0,deletes:0,failed:false};
const live=new Set();
const make=kind=>{if(calls.failed&&kind==='frames')return null;const v={kind,n:++calls[kind]};live.add(v);return v;};
const remove=v=>{assert.ok(live.delete(v));calls.deletes++;};
const gl=new Proxy({createTexture:()=>make('textures'),createFramebuffer:()=>make('frames'),createRenderbuffer:()=>make('depths'),
 deleteTexture:remove,deleteFramebuffer:remove,deleteRenderbuffer:remove,checkFramebufferStatus:()=>1,FRAMEBUFFER_COMPLETE:1},
 {get:(obj,key)=>key in obj?obj[key]:typeof key==='string'&&key.toUpperCase()===key?0:()=>{}});
const ctx=vm.createContext({gl,assert,calls,live});
vm.runInContext(source.slice(0,source.indexOf('const reflectionVS'))+
 '\nlet planarTarget=null,planarView=null,planarProgram={},planarFallback={};\n'+source.slice(source.indexOf('function releasePlanarTarget'),source.indexOf('function recordReflectionTerrain'))+
 `let changes=0,last=null;
 for(let w=730;w<=830;w++){
  assert.ok(ensurePlanarTarget(w,Math.round(w*9/16)));
  assert.deepEqual([planarTarget.width,planarTarget.height],planarTargetSize(w,Math.round(w*9/16)));
  if(planarTarget!==last){changes++;last=planarTarget;}
 }
 assert.equal(changes,2);assert.equal(calls.textures,2);assert.equal(live.size,3);
 releasePlanarTarget();assert.equal(live.size,0);assert.equal(planarTarget,null);
 assert.ok(ensurePlanarTarget(1920,1080));assert.deepEqual([planarTarget.width,planarTarget.height],[256,144]);
 calls.failed=true;
 assert.equal(ensurePlanarTarget(600,360),false);assert.equal(live.size,0);assert.equal(planarTarget,null);
 calls.failed=false;
 assert.ok(ensurePlanarTarget(1080,1920));assert.deepEqual([planarTarget.width,planarTarget.height],[144,256]);
 releasePlanarTarget();assert.equal(live.size,0);
 `,ctx);
console.log('Actual allocation lifecycle checks:',calls);
