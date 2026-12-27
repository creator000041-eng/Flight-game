// Actual generated collider arrays, strict radius boundaries and order.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const paths=JSON.parse(fs.readFileSync('src/manifest.json','utf8')).scenery;
const worker=vm.createContext({postMessage:g=>worker.reply=g});
vm.runInContext(paths.map(p=>fs.readFileSync('src/'+p+'.js','utf8')).join('\n'),worker);
const groups=[];
for(const [x,z,size] of [[7200,8400,60],[7200,8400,120],[7200,8400,240],[7200,8400,480],[-133800,44500,120],[160000,80000,240],[3650,-19500,480]]){
 const tx=Math.floor(x/size),tz=Math.floor(z/size),fixtures=[];
 for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
  const tile={x:tx+i,z:tz+j,size,segments:12},m=worker.buildTerrain(tile.x,tile.z,12,size);
  worker.onmessage({data:{kind:'ground',tile,m:{x0:m.x0,z0:m.z0,size,segments:12,heights:Float32Array.from({length:169},(_,i)=>m.vertices[i*6+1])},cfg:{quality:2,density:3,groundDetail:2,groundTextures:3,groundPlants:3},landing:null,key:'index-test',epoch:1}});
  const g=worker.reply;assert.ok(!g.error,g.error);
  fixtures.push({x0:m.x0,z0:m.z0,colliders:g.colliders});
 }
 groups.push({x,z,size,fixtures});
}
const source=fs.readFileSync('src/render/ground.js','utf8'),code=source.slice(source.indexOf('const groundColliderGroups='),source.indexOf('function drawGroundScenery('));
const next=vm.runInNewContext(code+'\nappendNearGroundColliders');
const old=vm.runInNewContext('(function old(list,x,z,radius,out){for(const p of list)if(Math.abs(p.x-x)<radius&&Math.abs(p.z-z)<radius)out.push(p)})')
const routes=[],boundary=[];
for(const g of groups){
 for(let i=0;i<240;i++){
  const x=g.x+Math.sin(i*.03)*g.size*.92,z=g.z+Math.cos(i*.047)*g.size*.92,r=[35,35,35,40,55,80][i%6];
  for(const t of g.fixtures)if(Math.hypot(t.x0+g.size*.5-x,t.z0+g.size*.5-z)<g.size*.5+r+5)routes.push([t.colliders,x,z,r]);
 }
 for(const t of g.fixtures)for(const p of t.colliders)for(const r of [0,35,80])for(const epsilon of [-1e-7,0,1e-7])boundary.push([t.colliders,p.x+r+epsilon,p.z,r],[t.colliders,p.x,p.z-r+epsilon,r]);
}
// Explicit overlapping, invalid and far-coordinate cases; do not change list
// order or identity when appending into the existing near list.
const special=Array.from({length:64},(_,i)=>({x:-5000000+i%8,z:5000000+(i>>3),r:1,i}));
special[9].x=NaN;special[12].z=Infinity;special[19].x=-Infinity;
special[38]=special[2];special[55]=special[4];
for(const r of [-1,0,1,4,Infinity,NaN])for(const x of [NaN,-5000000,-4999997,0])boundary.push([special,x,5000004,r]);
const digest=createHash('sha256');let checks=0,selected=0;
for(const query of [...routes,...boundary]){
 const prefix={prefix:true},a=[prefix],b=[prefix];old(...query,a);next(...query,b);
 assert.equal(a.length,b.length,'near list length mismatch');
 for(let i=0;i<a.length;i++)assert.equal(a[i],b[i],'identity/order differs');
 checks++;selected+=b.length-1;
 if(query[0]!==special)digest.update(JSON.stringify(b.slice(1)));
}
assert.ok(checks>10000&&selected>100000);
console.log('Scenery collider near-list parity:',{tiles:groups.length*9,colliders:groups.flatMap(g=>g.fixtures).reduce((s,t)=>s+t.colliders.length,0),routeQueries:routes.length,boundaryQueries:boundary.length,checks,selected,sha:digest.digest('hex')});
if(process.argv.includes('--benchmark')){
 const times={before:[],after:[]};
 function run(fn){let n=0;const out=[],t=performance.now(),cpu=process.cpuUsage();for(let j=0;j<10;j++)for(const q of routes){out.length=0;fn(...q,out);n+=out.length;}const d=process.cpuUsage(cpu);return {n,wall:performance.now()-t,cpu:(d.user+d.system)/1000};}
 run(old);run(next);
 for(let i=0;i<7;i++)for(const k of i%2?['after','before']:['before','after'])times[k].push(run(k==='after'?next:old));
 assert.equal(times.before[0].n,times.after[0].n);
 const median=(a,k)=>a.map(v=>v[k]).sort((a,b)=>a-b)[3];
 console.log('Isolated paired scan:',Object.fromEntries(Object.entries(times).map(([k,v])=>[k,{cpu:median(v,'cpu'),wall:median(v,'wall')}])));
}
