import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read=p=>fs.readFileSync('src/'+p+'.js','utf8');
const manifest=JSON.parse(fs.readFileSync('src/manifest.json','utf8'));
const c=vm.createContext({assert});
vm.runInContext(manifest.scenery.map(read).join('\n')+`
 // Isolate identity from mesh-dependent height, shoreline and slope rejection.
 region=()=>1;biomeMix=()=>[1,[1],[1]];height=()=>200;
 waterAt=()=>0;dryFootprint=()=>true;localFeature=()=>null;
 townClearing=()=>false;lumenRange=()=>99999;
 let trees=[];
 woodlandTree=(arr,x,y,z,h,species,seed,tier)=>trees.push([x,z,h,species,seed]);
 function sampleTrees(ix,iz,quality,kind){
  trees=[];
  cfg={quality,density:quality+1,groundPlants:quality+1,groundTextures:quality+1,groundDetail:quality};
  if(kind==='ground'){
   const m={x0:ix*480,z0:iz*480,size:480,segments:20,heights:new Float32Array(441).fill(200)};
   const g=groundTile({x:ix,z:iz,size:480},m);
   assert.equal(g.colliders.filter(t=>t.treeHeight).length,trees.length);
  }else detailTile(ix,iz,kind==='far');
  return trees.map(t=>JSON.stringify(t));
 }
`,c);
let count=0;
for(const [x,z] of [[-3,2],[4,-6],[-12,-4],[0,0]]){
 let previous=[];
 for(let q=0;q<3;q++){
  const ground=new Set(c.sampleTrees(x,z,q,'ground'));
  const flight=c.sampleTrees(x,z,q,'flight');
  assert.deepEqual(c.sampleTrees(x,z,q,'far'),flight);
  assert.ok(flight.every(t=>ground.has(t)));
  assert.ok(previous.every(t=>flight.includes(t)));
  previous=flight;count+=flight.length;
 }
}
assert.ok(count>100);
const scene=read('render/scenery');
vm.runInContext(scene.slice(scene.indexOf('function closeSceneryWeight'),scene.indexOf('function drawDetails')),c);
assert.equal(c.closeSceneryWeight(10,80),1);
assert.equal(c.closeSceneryWeight(150,80),0);
assert.equal(c.closeSceneryWeight(15,200),0);
assert.ok(c.closeSceneryWeight(70,120)>0&&c.closeSceneryWeight(70,120)<1);
console.log('Shared tree identity across three densities, signed tiles and LODs:',count);
const tile=Object.freeze({k:'-1,0,60',size:60,cx:-30,cz:30});
assert.equal(c.sceneryLeafKey(tile,null),tile.k);
assert.equal(c.sceneryLeafKey(tile,{x:23,z:30}),tile.k);
assert.notEqual(c.sceneryLeafKey(tile,{x:21,z:30}),tile.k);
