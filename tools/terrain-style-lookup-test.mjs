// Exact shading values, native mesh bytes and bounded mesh-local lookups.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
const base=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
const bundle=b=>b?execFileSync('git',['show',b+':dist/game.js'],{encoding:'utf8',maxBuffer:10e6}):fs.readFileSync('dist/game.js','utf8');
function pure(game){const code=JSON.parse(game.split('\n').find(s=>s.startsWith('const WORKER_CODE=')).slice(18,-1));return code.slice(0,code.lastIndexOf('onmessage=e=>'));}
const fixtures=[
 [133,133,60,60],[132,133,60,60],[-200,-132,60,60],[-1302,714,60,60],
 [-1622,-396,60,60],[-2120,-4600,60,60],[66,66,24,120],[-100,-66,24,120],
 [8,8,20,960],[-21,11,10,1920],[75,-110,20,960],[-60,-8,20,960],
 [1,-1,20,15360],[0,0,20,3840],[154,-109,25,240],[645,-669,37,240]
];
const script=`
function direct(x,z){
 const ix=Math.floor(x/terrainStyleGrid),iz=Math.floor(z/terrainStyleGrid),
 fx=x/terrainStyleGrid-ix,fz=z/terrainStyleGrid-iz;
 const a=terrainStyleNode(ix,iz);
 if(fx===0&&fz===0)return a;
 const b=fx?terrainStyleNode(ix+1,iz):a,c=fz?terrainStyleNode(ix,iz+1):a,
 d=fx&&fz?terrainStyleNode(ix+1,iz+1):fx?b:c;
 return [0,1,2].map(k=>lerp(lerp(a[k],b[k],fx),lerp(c[k],d[k],fx),fz));
}
const getLookup=(x,z,tile,step)=>typeof terrainStyleLookup==='function'?terrainStyleLookup(x,z,tile,step):terrainStyleNode;
function styles(rounds,validate=false){
 let total=0,checks=0;
 for(let r=0;r<rounds;r++)for(const [ix,iz,s,tile] of fixtures){
  const x0=ix*tile,z0=iz*tile,step=tile/s,node=getLookup(x0,z0,tile,step);
  for(let j=0;j<=s;j++)for(let i=0;i<=s;i++){
   const x=x0+i*step,z=z0+j*step,a=terrainStyleAt(x,z,node);
   if(validate)assert.deepEqual(a,direct(x,z));
   total+=a[0]+a[1]+a[2];checks++;
  }
 }
 return {total,checks};
}
function meshes(){return fixtures.map(([x,z,s,size])=>buildTerrain(x,z,s,size));}
function counts(){
 const original=terrainStyleNode;let calls=0;
 terrainStyleNode=(...a)=>{calls++;return original(...a);};
 const r=styles(1);
 terrainStyleNode=original;
 return {...r,calls,worldCache:terrainStyleCache.size};
}
return {styles,meshes,counts};`;
const make=b=>new Function('fixtures','assert',pure(bundle(b))+'\n'+script)(fixtures,assert);
const now=make(),old=base?make(base):null;
const probes=now.styles(1,true);
const after=now.counts(),before=old?.counts();
assert.ok(after.calls<probes.checks/3,'dense mesh shading must reuse world nodes');
assert.ok(after.worldCache<=12000);
function data(ctx){
 const all=ctx.meshes(),h=createHash('sha256');let vertices=0;
 for(const m of all){
  vertices+=m.vertices.length/6;
  for(const a of [m.vertices,m.indices,m.styleNormals,m.water])h.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));
  h.update(JSON.stringify([m.minY,m.maxY,m.waterMinY,m.waterMaxY,m.x0,m.z0]));
 }
 return {meshes:all.length,vertices,sha:h.digest('hex')};
}
// Reference refreshed for the intentional Lumen Valley artwork; the direct
// interpolation parity and bounded-cache checks above remain unchanged.
const actual=data(now);
assert.equal(actual.sha,'3699c3f5a821257922605b12022df208eb55f54d71313ec699afc313eea297aa','reference vertex, index, normal, water and bound bytes');
if(old){assert.deepEqual(actual,data(old));assert.equal(before.total,after.total);assert.equal(before.checks,after.checks);}
console.log('Terrain style lookup parity:',{...actual,probes,after,before});
if(old){
 const times={before:[],after:[]},measure=(ctx,label)=>{const cpu=process.cpuUsage(),start=performance.now();const data=ctx.styles(30);const d=process.cpuUsage(cpu);times[label].push({cpu:(d.user+d.system)/1000,wall:performance.now()-start});assert.equal(data.checks,probes.checks*30);};
 now.styles(10);old.styles(10);
 for(let i=0;i<7;i++){if(i%2){measure(now,'after');measure(old,'before');}else{measure(old,'before');measure(now,'after');}}
 const median=(a,k)=>a.map(v=>v[k]).sort((a,b)=>a-b)[3];
 console.log('Warm shading computation only:',Object.fromEntries(Object.entries(times).map(([k,v])=>[k,{cpu:median(v,'cpu'),wall:median(v,'wall')}])));
}
