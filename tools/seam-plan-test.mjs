// Exact seam plan/profile parity and warmed native CPU measurement.
// node tools/seam-plan-test.mjs --compare-base=<pre-change commit>
// No GL/GPU timing is inferred from this benchmark.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
const path='src/render/terrain-seams.js',src=fs.readFileSync(path,'utf8');
const base=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
const before=base?execFileSync('git',['show',base+':'+path],{encoding:'utf8'}):null;
const get=source=>new Function(source+'\nreturn {seamPlan,seamGeometry,seamAt,seamSame,seamPlanSame,splice:typeof seamSplice==="function"?seamSplice:null};')();
const current=get(src),old=before?get(before):null;
const worker=JSON.parse(fs.readFileSync('dist/game.js','utf8').split('\n').find(x=>x.startsWith('const WORKER_CODE=')).slice('const WORKER_CODE='.length,-1));
const build=new Function(worker.slice(0,worker.lastIndexOf('onmessage=e=>'))+'\nreturn buildTerrain;')();
let serial=0;
function synthetic(x,z,size,s,offset=0){
 const n=s+1,v=new Float32Array(n*n*6),norms=new Int8Array(n*n*2);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const a=(j*n+i)*6,X=x+i*size/s,Z=z+j*size/s;
  v.set([i*size/s,1200+350*Math.sin(X/1700)*Math.cos(Z/730)+offset,j*size/s,.3,.4,.2],a);
  if((i%7===2&&j%5===1)&&offset===0)v[a+3]=-3.35; // packed ocean red
  norms[(a/6)*2]=Math.round(20*Math.sin(X/720));norms[(a/6)*2+1]=Math.round(20*Math.cos(Z/300));
 }
 return {serial:++serial,x0:x,z0:z,size,segments:s,baseVertices:v,baseNormals:norms};
}
const cases=[];
for(let seed=0;seed<7;seed++){
 const primary=[],overlays=[];
 const baseX=seed%2?-15360:30720,baseZ=seed%2?19200:-30720;
 for(let j=0;j<4;j++)for(let i=0;i<4;i++){
  const x=baseX+i*1920,z=baseZ+j*1920;
  if((i+j+seed)%2){primary.push(synthetic(x,z,1920,15+seed));continue;}
  if((i+j)%3===0)overlays.push(synthetic(x,z,1920,13+seed,5));
  for(let k=0;k<2;k++)for(let l=0;l<2;l++){
   const m=synthetic(x+l*960,z+k*960,960,23+seed*3+(k+l)%2,k+l+seed);
   if(i===2&&j===2&&k===0)m.runwayProtected=true;
   if(i===1&&j===2&&k===1)m.water=true;
   primary.push(m);
  }
 }
 cases.push({primary,overlays});
}
function native(x,z,size,s){
 const d=build(x,z,s,size),n=Math.round(Math.sqrt(d.indices.length/6+4)-2);
 return {serial:++serial,x0:d.x0,z0:d.z0,size,segments:n,baseVertices:d.vertices,baseNormals:d.styleNormals,water:d.water.length>0};
}
for(const [x,z] of [[-22,11],[3,3],[75,-110]]){
 const primary=[native(x,z,1920,13),native(x*2+2,z*2,960,24),native(x*2+2,z*2+1,960,25),native(x*2+3,z*2,960,19),native(x*2+3,z*2+1,960,17)];
 cases.push({primary,overlays:[native(x+1,z,1920,15)]});
}
function hashPlans(model){
 const planHash=createHash('sha256'),geoHash=createHash('sha256');let plans=0,meshes=0,vertices=0;
 for(const {primary,overlays} of cases){
  const p=model.seamPlan(primary,overlays);
  const q=model.seamPlan(primary.slice().reverse(),overlays.slice().reverse());
  for(const [m,a] of p){
   assert.deepEqual(a,q.get(m));assert.ok(model.seamPlanSame(a,q.get(m)));
   planHash.update(JSON.stringify([m.serial,a]));plans++;
   const g=model.seamGeometry(m,a);
   if(g){meshes++;vertices+=g.vertices.length/6;for(const v of [g.vertices,g.styleNormals,g.indices])geoHash.update(Buffer.from(v.buffer,v.byteOffset,v.byteLength));geoHash.update(JSON.stringify(g.drawBounds));}
  }
 }
 return {plans,meshes,vertices,planHash:planHash.digest('hex'),geometryHash:geoHash.digest('hex')};
}
const actual=hashPlans(current);
if(old)assert.deepEqual(actual,hashPlans(old),'byte-identical profiles, widths, vertices, normals, indices and bounds');
let spliceChecks=0;
const row=i=>[i,200+i, .3,.4,.5,0,0];
// Include repeated breakpoints and boundary exclusions ±1e-6.
const pts=[0,1,1,1+1e-7,1.5,2-1e-7,2,3].map(row);
for(const a of [0,1-1e-6,1,1+1e-6,1.5])for(const b of [1.5,2-1e-6,2,2+1e-6,3]){
 if(b<a)continue;
 const expected=[...pts.filter(v=>v[0]<a-1e-6),current.seamAt(pts,a),...pts.filter(v=>v[0]>a+1e-6&&v[0]<b-1e-6),current.seamAt(pts,b),...pts.filter(v=>v[0]>b+1e-6)];
 assert.deepEqual(current.splice(pts,pts,a,b),expected);spliceChecks++;
}
assert.ok(current.seamSame([row(1)],[row(1)]));assert.ok(!current.seamSame([[NaN]],[[NaN]]));
const result={...actual,spliceChecks,cases:cases.length};
if(old){
 function bench(model){let total=0,pairs=0;const t=performance.now();
 for(let r=0;r<20;r++)for(const {primary,overlays} of cases){
  const map=model.seamPlan(primary,overlays);
  for(const [,p] of map){total+=p.edges[0].length+p.width[0];pairs++;}
 }
 return {ms:performance.now()-t,total,pairs};}
 for(const m of [old,current]){bench(m);bench(m);}
 const times=[[],[]];let expected;
 for(let i=0;i<9;i++)for(const k of i%2?[1,0]:[0,1]){const r=bench([old,current][k]);expected??=r.total;assert.equal(r.total,expected);times[k].push(r.ms);result.planSamples=r.pairs;}
 result.planMs=times.map(a=>a.sort((a,b)=>a-b)[4]);
}
console.log('Exact terrain seam plan and geometry:',JSON.stringify(result));
