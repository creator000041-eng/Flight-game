// Isolate the CPU cost of building seam geometry. Run from repo root:
// node tools/terrain-seam-benchmark.mjs --compare-base=02151c4
// This does not measure WebGL upload latency or hardware FPS.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {performance} from 'node:perf_hooks'
const base=process.argv.find(x=>x.startsWith('--compare-base='))?.split('=')[1];
const path='src/render/terrain-seams.js';
const src=fs.readFileSync(path,'utf8');
function setup(source){
 const ctx=vm.createContext({});
 vm.runInContext(source+`
  function model(x,z,size,s,offset=0){
   const n=s+1,v=new Float32Array(n*n*6),norms=new Int8Array(n*n*2);
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const a=(j*n+i)*6,X=x+i*size/s,Z=z+j*size/s;
    v.set([i*size/s,1200+350*Math.sin(X/1700)*Math.cos(Z/730)+offset,j*size/s,.3,.4,.2],a);
    norms[(a/6)*2]=Math.round(20*Math.sin(X/720));
    norms[(a/6)*2+1]=Math.round(20*Math.cos(Z/300));
   }
   return {x0:x,z0:z,size,segments:s,baseVertices:v,baseNormals:norms};
  }
  const cases=[];
  // Coarse/fine neighbors as in flight; include independently refined
  // odd river grids, T junctions, runway support and high-detail leaves.
  for(let seed=0;seed<6;seed++){
   const a=[];
   for(let j=0;j<4;j++)for(let i=0;i<4;i++){
    const x=i*1920-3840,z=j*1920-3840;
    if((i+j+seed)%2){a.push(model(x,z,1920,20+seed));continue;}
    for(let k=0;k<2;k++)for(let l=0;l<2;l++){
     let m=model(x+l*960,z+k*960,960,60+2*seed+((k+l)%2),k+l+seed);
     if(i===2&&j===2&&k===0)m.runwayProtected=true;
     if(i===1&&j===2&&k===1)m.water=true;
     if(i===3&&j===3&&l===0)m=model(x+l*960,z+k*960,960,121,7);
     a.push(m);
    }
   }
   cases.push(a);
  }
  const plans=cases.map(group=>seamPlan(group));
  function geometry(){const out=[];for(const plan of plans)for(const [m,p] of plan){const g=seamGeometry(m,p);if(g)out.push(g);}return out;}
  function checksum(){let total=0;for(const g of geometry())total+=g.vertices[8]+g.indices.length;return total;}
 `,ctx);
 return ctx;
}
const checked=setup(src);
const previous=base?setup(execFileSync('git',['show',base+':'+path],{encoding:'utf8'})):null;
function digest(ctx){
 const hash=createHash('sha256');let meshes=0,vertices=0;
 for(const g of vm.runInContext('geometry()',ctx)){
  meshes++;vertices+=g.vertices.length/6;
  for(const a of [g.vertices,g.styleNormals,g.indices])hash.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));
 }
 return {digest:hash.digest('hex'),meshes,vertices};
}
const actual=digest(checked);
if(previous)assert.deepEqual(actual,digest(previous),'same complete stitched bytes before/after');
function sample(ctx){
 const cpu=process.cpuUsage(),t=performance.now(),value=vm.runInContext('checksum()',ctx),used=process.cpuUsage(cpu);return {ms:performance.now()-t,cpuMs:(used.user+used.system)/1000,value};
}
for(let i=0;i<2;i++){sample(checked);if(previous)sample(previous);}
const a=[],b=[];
for(let i=0;i<7;i++){
 for(const [ctx,arr] of i%2?[[previous,b],[checked,a]]:[[checked,a],[previous,b]])if(ctx)arr.push(sample(ctx));
}
const median=(a,key)=>Math.round(a.map(x=>x[key]).sort((x,y)=>x-y)[a.length>>1]*10)/10;
console.log(JSON.stringify({...actual,baseline:base||null,medianBeforeMs:previous?median(b,"ms"):null,medianAfterMs:median(a,"ms"),medianBeforeCpuMs:previous?median(b,"cpuMs"):null,medianAfterCpuMs:median(a,"cpuMs"),beforeMs:b.map(x=>Math.round(x.ms)),afterMs:a.map(x=>Math.round(x.ms)),beforeCpuMs:b.map(x=>Math.round(x.cpuMs)),afterCpuMs:a.map(x=>Math.round(x.cpuMs))}));
