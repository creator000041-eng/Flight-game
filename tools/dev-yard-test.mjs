import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const game=fs.readFileSync('dist/game.js','utf8'),s=fs.readFileSync('tools/dev-asset-yard.js','utf8');
assert.ok(!game.includes('devYardWarp')&&!game.includes('sunwardDevStorage'),'No dev warp or storage changes in the player bundle');
assert.ok(!s.includes('devHeroGroveWarp'),'The test grove warp is removed');
assert.ok(!s.includes('devTreeCatalogLayout')&&!s.includes('devYardMode')&&!s.includes('Empty slot'),'Only actual gameplay gallery remains');
const layout=s.slice(0,s.indexOf('let devYardPage='));
const treeSource=fs.readFileSync('src/world/trees.js','utf8');
const hash=(x,z)=>{let n=Math.imul(x|0,374761393)+Math.imul(z|0,668265263)+83|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296};
vm.runInNewContext(treeSource+'\n'+layout+`
 const expected=new Set(treeAssetSlots.flatMap(slot=>woodlandGrowthForms.map(form=>slot.id+':'+form.name)));
 assert.equal(expected.size,56);
 const g=devYardLayout({},0,2);assert.equal(g.pages,6);assert.equal(g.slots.length,10);
 for(const tier of [-1,1,2,4]){
  const actual=new Set();
  for(let j=0;j<g.pages;j++){
   const page=devYardLayout({},j,tier);
   assert.equal(page.slots.length,j===5?6:10);
   for(const s of page.slots){
    actual.add(s.id+':'+s.form);
    const fir=woodlandIsFir(s.slot.biome,hash(s.seed,273));
    assert.equal(treeAssetSlot(s.slot.biome,fir),s.id);
    assert.equal(woodlandGrowth(s.slot.biome,s.seed,fir).name,s.form);
    const t=devOriginalTree(s);
    assert.ok(t.height>0&&t.arr.every(Number.isFinite)&&t.triangles>0);
   }
  }
  assert.deepEqual(actual,expected);
 }
 assert.equal(devYardLayout({},100).page,5);assert.equal(devYardLayout({},-2).page,0);
`,{assert,hash,tri:(arr,a,b,c,col)=>{for(const p of [a,b,c])arr.push(...p,...col)},importedModelMeshes:{},importedHeroCounts:{}});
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
