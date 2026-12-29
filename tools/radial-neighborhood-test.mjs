import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const base=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
const paths=JSON.parse(fs.readFileSync('src/manifest.json','utf8')).terrain;
function context(old=false){
 const c=vm.createContext({assert});
 const s=paths.map(p=>old?execFileSync('git',['show',base+':src/'+p+'.js'],{encoding:'utf8'}):fs.readFileSync('src/'+p+'.js','utf8')).join('\n');
 vm.runInContext(s,c);
 return c;
}
// Real, inland radial-biome coordinates plus Lumen, Sandstone and a river.
const routes=[[193000,-681000],[-566000,-750000],[-60000,-336000],[538000,78000],[-497000,492000],
 [-382000,-152000],[400000,-681000],[584000,-244000],[745000,-704000],[-750000,285000],[492000,-359000],
 [-681000,170000],[-451000,630000],[239000,-474000],[-635000,-589000],[446000,-612000],[-681000,653000],
 [-60000,-750000],[-681000,239000],[-612000,423000],[538000,-727000],[-727000,-428000],[8000,8000],[-39210,21434],[3500,-19500]];
const fixtureCode=`
function referenceRadial(X,Z,scale,tag){
 let i=Math.floor(X/scale),j=Math.floor(Z/scale),best=10,variant=.5;
 for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
  let a=i+dx,b=j+dz,px=(a+.13+.74*hash(a+tag,b-71))*scale,pz=(b+.13+.74*hash(a-34,b+tag))*scale,
      rad=scale*(.25+.29*hash(a+tag+12,b+94)),r=Math.hypot(X-px,Z-pz)/rad;
  if(r<best){best=r;variant=hash(a+92,b-tag)}
 }
 return [best,variant];
}
const routes=${JSON.stringify(routes)};
function sampleRoutes(){
 const out=new Float64Array(routes.length*1800);
 let at=0;
 for(const [x,z] of routes)for(let i=0;i<1800;i++){
  // Consecutive 5 m probes across a continuous flight/riding corridor.
  const X=x+i*3.15,Z=z+i*3.88;
  out[at++]=naturalHeight(X,Z);
 }
 return out;
}
function sampleMeshes(){
 const out=[];
 for(const [x,z] of routes){
  const m=buildTerrain(Math.floor(x/960),Math.floor(z/960),20,960);
  out.push(m.vertices,m.indices,m.styleNormals,m.water);
 }
 return out;
}
`;
const current=context(),previous=base?context(true):null;
vm.runInContext(fixtureCode,current);
if(previous)vm.runInContext(fixtureCode,previous);
vm.runInContext(`
let n=0;
for(let tag=0;tag<90;tag++)for(const scale of [3200,22000])for(const i of [-70,-1,0,1,67]){
 for(const dx of [-1e-7,0,1e-7,scale*.63,scale-1e-7]){
  const x=i*scale+dx,z=(i-1)*scale+dx*.7;
  assert.deepEqual(radial(x,z,scale,tag),referenceRadial(x,z,scale,tag));
  n++;
 }
}
assert.ok(radialNeighborhoods.size<=64);
// Same tags, changing scale/cell, nonmonotonic revisit and eviction.
for(let i=89;i>=0;i--)assert.deepEqual(radial(-i*5400,i*4300,4500,i),referenceRadial(-i*5400,i*4300,4500,i));
radialNeighborhoods.clear();
`,current);
const digest=arrays=>{const h=createHash('sha256');for(const a of arrays)h.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));return h.digest('hex');};
function compare(c){
 const heights=vm.runInContext('sampleRoutes()',c),meshes=vm.runInContext('sampleMeshes()',c);
 const others=routes.flatMap(([x,z],i)=>x===8000&&z===8000?[]:[heights.subarray(i*1800,(i+1)*1800),...meshes.slice(i*4,i*4+4)]);
 return {outsideHash:digest(others),heights:heights.length,meshVertices:meshes.filter((_,i)=>i%4===0).reduce((n,a)=>n+a.length/6,0),hash:digest([heights,...meshes])};
}
const a=compare(current),b=previous?compare(previous):null;
assert.equal(a.hash,'054334d6d7c16093e89bc93a03c92b96c9cff76da2fc17b9675de7a5d0f07f04');
if(b){if(process.argv.includes('--lumen-art-change'))assert.equal(a.outsideHash,b.outsideHash);else assert.deepEqual(a,b);}
console.log('Radial geological neighborhood exact checks:',a);
if(base&&!process.argv.includes('--lumen-art-change')){
 // Instrument independent cold contexts only for counts, not timing.
 const counts={};
 for(const old of [true,false]){
  const c=context(old);vm.runInContext(fixtureCode,c);
  counts[old?'before':'after']=vm.runInContext(`let calls=0,originalHash=hash;hash=(...a)=>{calls++;return originalHash(...a);};sampleRoutes();calls;`,c);
 }
 console.log('Flight route hash queries:',counts);
 const times={before:[],after:[]};
 for(let i=0;i<5;i++)for(const old of i%2?[false,true]:[true,false]){
  const c=context(old);vm.runInContext(fixtureCode,c);
  const t=performance.now(),cpu=process.cpuUsage(),h=vm.runInContext('sampleRoutes()',c);
  const d=process.cpuUsage(cpu);
  times[old?'before':'after'].push({wall:performance.now()-t,cpu:(d.user+d.system)/1000});
  assert.equal(h.length,a.heights);
 }
 const median=(v,k)=>v.map(x=>x[k]).sort((a,b)=>a-b)[2];
 console.log('Flight terrain probe diagnostic:',Object.fromEntries(Object.entries(times).map(([k,v])=>[k,{wall:median(v,'wall'),cpu:median(v,'cpu')}])));
}
