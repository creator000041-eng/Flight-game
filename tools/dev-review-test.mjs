import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const read=p=>fs.readFileSync(p,'utf8')
const game=read('dist/game.js'),src=read('tools/dev-visual-review.js'),pure=src.slice(0,src.indexOf('let devReviewCurrent='))
assert.ok(!game.includes('devReviewFrame')&&!game.includes('devReviewWarp'))
const worker=game.split('\n').find(s=>s.startsWith('const WORKER_CODE='))
const flightSurface=read('src/flight/integration.js').split('function airAdvance(')[0]
vm.runInNewContext(JSON.parse(worker.slice('const WORKER_CODE='.length,-1))+'\n'+flightSurface+'\n'+pure+`
 const ground=(x,z)=>Math.max(0,height(x,z)),footGround=ground;
 const biomes=new Set(),modes=new Set();
 assert.equal(DEV_REVIEW_STOPS.length,7);
 for(const stop of DEV_REVIEW_STOPS){
  const a=devReviewPlacement(stop);assert.ok(a.p.every(Number.isFinite));
  biomes.add(region(stop.x,stop.z));modes.add(stop.mode);
  if(stop.mode==='flight'){
   assert.equal(a.speed,130);assert.equal(a.park,null);
   for(let d=0;d<=700;d+=50)assert.ok(a.p[1]>=flightSurface(stop.x+Math.sin(stop.yaw)*d,stop.z+Math.cos(stop.yaw)*d)+105-1e-7);
  }else{
   assert.equal(a.speed,0);assert.ok(!waterAt(stop.x,stop.z));assert.ok(!waterAt(...stop.park));
   assert.equal(a.p[1],height(stop.x,stop.z)+1.72);
   assert.ok(Math.hypot(stop.x-stop.park[0],stop.z-stop.park[1])>12);
   const t=townAt(stop.x,stop.z);
   if(t)for(const b of t.buildings)assert.ok(Math.abs(stop.x-t.x-b.x)>b.sx+2||Math.abs(stop.z-t.z-b.z)>b.sz+2,'outside houses');
  }
 }
 assert.ok(biomes.size>=4);assert.equal(modes.size,2);
 assert.equal(devReviewStats([]),null);
 const stats=devReviewStats(Array(30).fill(1000/30));assert.ok(Math.abs(stats.fps-30)<1e-8);assert.equal(stats.hitches,0);
 const slow=devReviewStats([...Array(19).fill(10),100,120]);assert.equal(slow.hitches,2);assert.equal(slow.p95,100);
`,{assert,postMessage(){}})
console.log('Developer review: seven safe viewpoints, four biomes, both modes, real-frame timing math; production bundle unchanged.')
