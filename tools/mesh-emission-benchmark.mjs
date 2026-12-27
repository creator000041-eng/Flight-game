// Compare native geometry generation only, not actual renderer FPS.
// Run from repository root: node tools/mesh-emission-benchmark.mjs --compare-base=607ed25
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
const baseline=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
const read=(p,b)=>b?execFileSync('git',['show',b+':'+p],{encoding:'utf8',maxBuffer:10e6}):fs.readFileSync(p,'utf8');
const worker=b=>JSON.parse(read('dist/game.js',b).split('\n').find(s=>s.startsWith('const WORKER_CODE=')).slice('const WORKER_CODE='.length,-1));
const triSource=(p,b)=>{const s=read(p,b);return s.slice(s.indexOf('function tri('),s.indexOf(p.includes('vectors')?'function mesh(':'function meshHeight('));}
const encode=vm.runInNewContext(triSource('src/core/vectors.js')+';tri',{});
const workerEncode=vm.runInNewContext(triSource('src/workers/context.js')+';tri',{});
for(const fixture of [
 [[0,-0,1],[2,3,4],[5,6,7],[48.25,.6,.7]],
 [new Float32Array([-.5,2,3]),[4,5,6],new Float32Array([7,8,9]),[28.1,2.4,3.5]],
 [[0,1],[2,3,4],[5,6,7],[.3,.4,.5,.6]], // generic path retains prior behavior
 [[0,1,2],[3,4,5],[6,7,8],[Infinity,NaN,0]]
]){
 const expected=[];for(const p of fixture.slice(0,3))expected.push(...p,...fixture[3]);
 for(const tri of [encode,workerEncode]){const actual=[];tri(actual,...fixture);assert.deepEqual(actual,expected);}
}
// Verify the direct box emitter against the old five-face primitive,
// including material-specific shading and its exact vertex winding.
const vsrc=read('src/core/vectors.js');
const blocks=vm.runInNewContext(vsrc.slice(vsrc.indexOf('function artMaterial('))+
  ';({block:meshBlock,shade:artShade})',{});
for(const [x,y,z,sx,h,sz,col,f,r] of [
 [-20000,2300,40000,.14,2.8,.55,[46.29,.35,.17],.82,.68],
 [3.1,-50,-10,.7,1.2,2.6,[.5,.6,.2],.8,.65],
 [0,0,0,1,0,1,[24.2,4,.36],.8,.65]
]){
 const a=[x-sx,y,z-sz],b=[x+sx,y,z-sz],c=[x+sx,y,z+sz],d=[x-sx,y,z+sz],e=[x-sx,y+h,z-sz],g=[x+sx,y+h,z-sz],h1=[x+sx,y+h,z+sz],j=[x-sx,y+h,z+sz];
 const expected=[],actual=[];
 function face(A,B,C,D,color){for(const p of [A,B,C,A,C,D])expected.push(...p,...color);}
 face(a,b,g,e,blocks.shade(col,f));face(b,c,h1,g,blocks.shade(col,r));face(c,d,j,h1,blocks.shade(col,.9));face(d,a,e,j,blocks.shade(col,.76));face(e,g,h1,j,col);
 blocks.block(actual,x,y,z,sx,h,sz,col,f,r);assert.deepEqual(actual,expected);
}
function makeContext(base){
 const vector=read('src/core/vectors.js',base),aircraft=read('src/render/aircraft.js',base),station=read('src/campaign/structures.js',base);
 const context=vm.createContext({console,performance});
 vm.runInContext([
  worker(base),vector.slice(0,vector.indexOf('function mesh(')),vector.slice(vector.indexOf('function artMaterial(')),
  read('src/game/settlements.js',base),read('src/bike/equipment.js',base),read('src/world/landmark-sites.js',base),
  read('src/world/landmarks.js',base),read('src/render/villages.js',base),aircraft.slice(0,aircraft.indexOf('function activeShipMesh(')),
  read('src/game/diving.js',base),read('src/campaign/operations.js',base),read('src/campaign/sites.js',base),
  station.slice(0,station.indexOf('let personSite=')),
  `
 const progress={claimed:{},floodlights:false},expedition={sites:{}},routeState={index:20,step:0};
 function ground(x,z){return Math.max(0,height(x,z));}
 function walkGround(x,z){return ground(x,z);}
 function mesh(a){return {data:new Float32Array(a),n:a.length/6};}
 const towns=[townSite(townCandidate(0,0))];
 for(let j=-5;j<=5&&towns.length<6;j++)for(let i=-5;i<=5&&towns.length<6;i++){
  const c=townCandidate(i,j);if(!c||c.id==='lumen')continue;
  const s=townSite(c);if(s)towns.push(s);
 }
 const landmarkFixtures=['temple','observatory','wreck','arch','monolith','crater','island'].map((kind,i)=>({kind,i,j:4,x:30000+i*800,z:30000,y:100,id:'mesh:'+kind}));
 landmarkFixtures.push(lmSite(lmCandidate(19,-16)));
 const tasks=[];
 for(const s of towns)for(const detail of [false,true])tasks.push({id:'town:'+s.id+':'+detail,run:()=>townGeometry(s,detail).data});
 for(const s of stationList)for(const detail of [false,true])tasks.push({id:'station:'+s.name+':'+detail,run:()=>new Float32Array(makeStation(s,detail))});
 for(const s of landmarkFixtures)tasks.push({id:'landmark:'+s.kind,run:()=>lmGeometry(s).data});
 function build(){return tasks.map(t=>[t.id,t.run()]);}
 function timed(){let sum=0;for(const t of tasks){const v=t.run();sum+=v.length;}return sum;}
 `
 ].join('\n'),context);
 return context;
}
const now=makeContext(),old=baseline?makeContext(baseline):null;
function hashGeometry(ctx){
 const out=vm.runInContext('build()',ctx),hash=createHash('sha256');let vertices=0;
 for(const [id,v] of out){assert.ok(v.every(Number.isFinite),id);assert.equal(v.length%18,0,id);hash.update(id);hash.update(Buffer.from(v.buffer,v.byteOffset,v.byteLength));vertices+=v.length/6;}
 return {fixtures:out.length,vertices,digest:hash.digest('hex')};
}
const result=hashGeometry(now);
if(old)assert.deepEqual(hashGeometry(old),result,'all packed vertex streams exactly identical');
function measure(ctx){const cpu=process.cpuUsage(),t=performance.now(),n=vm.runInContext('timed()',ctx),used=process.cpuUsage(cpu);return {wall:performance.now()-t,cpu:(used.user+used.system)/1000,n};}
if(old){
 for(let i=0;i<2;i++){measure(now);measure(old);}
 const a=[],b=[];
 for(let i=0;i<7;i++)for(const [ctx,arr] of i%2?[[old,b],[now,a]]:[[now,a],[old,b]])arr.push(measure(ctx));
 const med=(x,k)=>Math.round(x.map(y=>y[k]).sort((a,b)=>a-b)[x.length>>1]*10)/10;
 console.log('Cold native mesh construction:',{...result,medianCpuBefore:med(b,'cpu'),medianCpuAfter:med(a,'cpu'),medianWallBefore:med(b,'wall'),medianWallAfter:med(a,'wall'),cpuBefore:b.map(x=>Math.round(x.cpu)),cpuAfter:a.map(x=>Math.round(x.cpu))});
}else console.log('Native triangle and box emission checks:',result);
