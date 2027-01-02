import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=name=>fs.readFileSync('src/render/'+name+'.js','utf8');
const stream=source('streaming'),scene=source('scenery'),ground=source('ground');
const calls=[],queue=[],draws=[],pending=new Map(),chunks=new Map(),detailCache=new Map();
let now=0,reveal=1;
const ctx=vm.createContext({
 pending,chunks,DETAIL:480,detailCache,tick:1,photo:null,pos:[240,100,240],speed:110,viewFocal:1,
 cfg:{density:2,alt:1000,near:1,far:1,quality:1,cutoff:5000,off:10000},
 currentLodScale:()=>1,lodAreaMultiplier:()=>1,onGround:()=>false,ground:()=>0,
 smooth:(a,b,x)=>Math.max(0,Math.min(1,(x-a)/(b-a))),
 performance:{now:()=>now},sceneWorkAvailable:()=>queue.length<3,
 requestScene:(kind,key)=>{queue.push([kind,key]);return true;},
 u:{sceneryReveal:1,lodFade:2},gl:{uniform1f(k,v){if(k===1)reveal=v;}},
 draw:m=>draws.push([m.id,reveal])
});
vm.runInContext(stream.slice(stream.indexOf('function requestFlightRoot'),stream.indexOf('function terrainUploadBudget'))+
 scene.slice(0,scene.indexOf('// Ground-only scenery')),ctx);
const roots=['loaded','pending','next','last'].map(k=>({k}));
chunks.set('loaded',{});pending.set('pending',1);
const ready=t=>{calls.push(t.k);pending.set(t.k,1);};
ctx.requestFlightRoot(roots,ready);
assert.deepEqual(calls,['next']);
for(let i=0;i<4;i++)pending.set(i,1);
ctx.requestFlightRoot(roots,ready);
assert.deepEqual(calls,['next']);

function frame(direction=1){
 draws.length=0;
 ctx.drawDetails(ctx.pos,[0,0,direction],[direction,0,0],[0,1,0],1.78,.05);
}
frame();
assert.deepEqual(queue,[['flight','0,0'],['flight','0,1']]);
queue.length=0;frame(-1);
assert.deepEqual(queue,[['flight','0,0'],['flight','0,-1']]);
queue.length=2;frame();
assert.equal(queue.length,3);
const base={n:3,id:'base'},proxy={n:3,id:'proxy'};
detailCache.set('far:0,0',proxy);
frame();assert.deepEqual(draws,[['proxy',0]]);
now=180;detailCache.set('0,0',base);frame();
assert.deepEqual(draws,[['base',.25],['proxy',.25]]);
assert.equal(reveal,1);
now=720;frame();
assert.ok(draws.every(([,weight])=>weight===1));
assert.equal(base.visibleAt,0);

// Startup allocation must leave a clear surface. No first-use resize
// during flight, and normal resizing still follows the viewport.
const motionOps=[],mc={};
for(const op of ['stroke','beginPath','moveTo','lineTo','clearRect'])mc[op]=()=>motionOps.push(op);
const canvas={getContext:()=>mc,style:{}};
Object.assign(ctx,{document:{querySelector:()=>canvas},innerWidth:800,innerHeight:600,
 active:true,mode:'flight',speedFX:1,boostFX:1,hash:()=>.5,clamp:x=>x});
vm.runInContext(ground.slice(ground.indexOf('const motion='),ground.indexOf('let cameraLift=')),ctx);
assert.deepEqual([canvas.width,canvas.height],[600,450]);
assert.deepEqual(motionOps.slice(-3),['stroke','clearRect','beginPath']);
motionOps.length=0;
ctx.drawMotion(.016);
assert.equal(motionOps.filter(k=>k==='stroke').length,18);
ctx.innerWidth=1024;ctx.drawMotion(.016);
assert.equal(canvas.width,768);
ctx.speedFX=ctx.boostFX=0;ctx.drawMotion(.016);
assert.equal(motionOps.at(-1),'clearRect');
console.log('Flight root priority, camera turns, queue limits, paired fades and motion surface passed.');

// Optional paired cold-cache replay. Count missing forward tile centers,
// independent of tree density, worker CPU speed and software GPU timing.
function replay(code){
 const cache=new Map(),jobs=[];
 const sim=vm.createContext({...ctx,detailCache:cache,sceneWorkAvailable:()=>jobs.length<3,
  requestScene(kind,key){
   if(jobs.includes(key))return false;
   assert.ok(jobs.length<3);jobs.push(key);return true;
  },draw:()=>{}});
 vm.runInContext(code.slice(0,code.indexOf('// Ground-only scenery')),sim);
 let missing=0,checks=0;
 for(let i=0;i<12;i++){
  const angle=i*Math.PI/6,x=Math.sin(angle),z=Math.cos(angle);
  cache.clear();jobs.length=0;
  for(let j=0;j<18;j++){
   now=50*j;
   if(jobs.length)cache.set(jobs.shift(),{n:3});
   sim.pos=[240+21*j*x,350,240+21*j*z];sim.speed=420;
   sim.drawDetails(sim.pos,[x,0,z],[z,0,-x],[0,1,0],1.78,.05);
   for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++){
    const dx=(a+.5)*480-sim.pos[0],dz=(b+.5)*480-sim.pos[2];
    if(Math.hypot(dx,dz)>1000||dx*x+dz*z<=0||Math.abs(dx*z-dz*x)>(dx*x+dz*z)*1.78)continue;
    checks++;
    const key=a+','+b;
    if(!cache.has(key)&&!cache.has('far:'+key))missing++;
   }
  }
 }
 return {checks,missing};
}
const current=replay(scene);
console.log('Forward coverage replay',current);
const revision=process.argv.find(s=>s.startsWith('--compare-base='))?.split('=')[1];
if(revision){
 const {execFileSync}=await import('node:child_process');
 const previous=replay(execFileSync('git',['show',revision+':src/render/scenery.js'],{encoding:'utf8'}));
 console.log('Previous forward coverage',previous);
 assert.equal(current.checks,previous.checks);
 assert.ok(current.missing<previous.missing);
}
