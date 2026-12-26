import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const game=fs.readFileSync('dist/game.js','utf8'),s=fs.readFileSync('tools/dev-asset-yard.js','utf8');
assert.ok(!game.includes('devYardWarp')&&!game.includes('sunwardDevStorage'),'No dev warp or storage changes in the player bundle');
assert.ok(!s.includes('devHeroGroveWarp'),'The test grove warp is removed');
const layout=s.slice(0,s.indexOf('let devYardPage='));
vm.runInNewContext(layout+`
 const models=Object.fromEntries(Array.from({length:23},(_,i)=>['tree-'+i,[0,0,0,0,0,10000,10000,0,1,1,-10000,0,0,1,0]]));
 const p=devYardLayout(models,0),q=devYardLayout(models,1),r=devYardLayout(models,2);
 assert.equal(p.slots.length,10);assert.equal(q.slots.length,10);assert.equal(r.slots.length,3);
 assert.equal(new Set([...p.slots,...q.slots,...r.slots].map(x=>x.id)).size,23);
 assert.equal(devYardLayout(models,100).page,2);assert.equal(devYardLayout({},10).page,0);
 const one=devYardLayout({'sapling-lod':[0,0,0,0,0,1000,10000,0,0,0,0,0,1000,1,1]},0);
 assert.equal(one.slots[0].x,DEV_YARD.x);assert.equal(one.slots[0].z,7986);
 assert.equal(one.slots[0].triangles,1);assert.ok(one.slots[0].height>0);
 const studio=devFirStudioLayout(Object.fromEntries(['fir-hybrid-preview','fir-preview','tree-real-fir-hero'].map(id=>[id,models['tree-0']])));
 assert.equal(studio.slots.length,3);assert.ok(studio.slots.every(s=>s.height===14&&s.labelY===2.7));
 assert.equal(studio.slots[0].z,studio.slots[1].z);assert.ok(studio.slots[0].x<studio.slots[1].x);
 assert.equal(devFirStudioLayout({}).slots.length,0);
`,{assert});
const worker=game.split('\n').find(v=>v.startsWith('const WORKER_CODE='));
vm.runInNewContext(JSON.parse(worker.slice('const WORKER_CODE='.length,-1))+'\n'+layout+`
 const t=townSite(townCandidate(0,0));assert.ok(t);
 // Every bed, approach and parked ship lies in the existing town clearing,
 // with dry, level terrain and separation from houses.
 for(let x=7915;x<=7935;x+=2)for(let z=7952;z<=8026;z+=2){
  assert.ok(townClearing(x,z));assert.ok(waterAt(x,z)<.01);
  assert.ok(Math.abs(height(x,z)-t.y)<.01);
  assert.ok(t.buildings.every(b=>Math.abs(x-t.x-b.x)>b.sx+2||Math.abs(z-t.z-b.z)>b.sz+2));
 }
`,{assert,postMessage(){}});
const warp=s.slice(s.indexOf('function devYardWarp(){'),s.indexOf("$('devYardWarp').onclick"));
vm.runInNewContext(layout+`
 let distance=43,pos=[],yaw=19,pitch=4,roll=3,speed=100,target=100,viewFocal=1,groundZoom=1,groundReveal=1,mode='flight',park,landing,expDistancePos=5,wasMach=true,guideOn=true,guideDepart=true;
 let expedition={campaign:{active:true,index:5}},calls=[];
 const reset=(val)=>{assert.equal(val,true);distance=0;calls.push('reset')},ground=(x,z)=>202,guidePanel=()=>{},start=()=>calls.push('start'),saveLocation=()=>calls.push('save'),msg=()=>{};
 `+warp+`
 devYardWarp();assert.equal(mode,'walk');assert.equal(distance,43);assert.equal(pos[1],203.72);
 assert.equal(pos[0],7925);assert.equal(pos[2],7975);assert.equal(speed,0);assert.equal(park.p[2],7956);
 assert.ok(Math.hypot(pos[0]-park.p[0],pos[2]-park.p[2])<30);assert.equal(expedition.campaign.index,5);
 assert.equal(expedition.campaign.active,false);assert.equal(calls.join(','),'reset,start,save');
`,{assert});
console.log('Dev yard: all model pages, clear dry terrace, on-foot warp state, and absence from player bundle passed.');
