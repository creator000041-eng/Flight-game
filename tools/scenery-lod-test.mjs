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

// Record cell choices before mesh emission on the same dry, level terrain.
// Flight keeps only a subset. Every retained prop must exist at ground LOD.
vm.runInContext(`
 const chooseProp=scatterProp,seen=new Map();
 scatterProp=(gx,gz,k,slope,r)=>{
  const p=chooseProp(gx,gz,k,slope,r);
  if(p)seen.set(gx+','+gz,JSON.stringify(p));
  return p;
 };
 function compareProps(k){
  biomeMix=()=>[k,[k],[1]];region=()=>k;
  seen.clear();sampleTrees(-3,2,2,'ground');
  const near=new Map(seen);seen.clear();
  const m=detailTile(-3,2,false);
  assert.equal(m.ends.length,64);
  assert.equal(m.ends[63]*6,m.vertices.length);
  for(let i=0;i<64;i++){
   assert.equal(m.ends[i]%3,0);
   if(i)assert.ok(m.ends[i]>=m.ends[i-1]);
  }
  const kinds=new Set();
  for(const [key,value] of seen){
   assert.equal(near.get(key),value);
   kinds.add(JSON.parse(value).kind);
  }
  return [...kinds];
 }
`,c);
const kinds=new Set([1,2,5,6,19,21,30].flatMap(k=>Array.from(c.compareProps(k))));
assert.deepEqual([...kinds].sort(),['cactus','rock','shrub']);

const patches=new Map(),calls=[];
let mask=1;
Object.assign(c,{gl:{uniform1f:(_,v)=>{mask=v}},u:{sceneryReveal:0},draw:(_,first,n)=>calls.push([first,n,mask])});
c.markSceneryPatches(patches,-480,0,60,1);
c.markSceneryPatches(patches,-420,0,60,.5);
const patch=patches.get('-1,0');
assert.equal(patch.filter(v=>v>0).length,2);
c.drawSceneryPatches({ends:Array.from({length:64},(_,i)=>(i+1)*3)},patch,1);
assert.deepEqual(calls,[[3,3,-.5],[6,186,1]]);
assert.equal(mask,1);
c.markSceneryPatches(patches,-240,240,240,1);
assert.equal(patch.filter(v=>v===1).length,17);

// Move through the same settlement in both directions, checking handed-off
// buffers and complementary screen masks without creating a WebGL context.
const villages=read('render/villages');
vm.runInContext(villages.slice(villages.indexOf('function townRenderKey'))+`
 const townList=[{id:'test',x:0,y:100,z:0}],pos=[0,100,0],townMeshes=new Map();
 const progress={claimed:{},floodlights:false},sceneryZoom=1;
 cfg={groundView:15,view:35};let lastTownBuild=-Infinity;
 const drawCascade=()=>{},siteMeshKey=()=>'',takeSiteMesh=()=>null;
 let freed=0;const parkSiteMesh=()=>freed++;
 gl.deleteBuffer=()=>freed++;
 const townGeometry=(_,detail)=>({detail}),townGroundKey=()=>null;
 function approach(time,x,contact){
  drawTowns(time,contact,[x,100,0]);
  return townMeshes.get('test')?.mesh.detail;
 }
`,c);
calls.length=0;
assert.equal(c.approach(200,700,false),false);
assert.equal(c.approach(400,500,false),true);
calls.length=0;
assert.equal(c.approach(610,560,true),true);
assert.deepEqual(calls.map(row=>row[2]),[.5,-.5]);
assert.equal(mask,0);
assert.equal(c.approach(830,580,false),true);
assert.equal(c.approach(1100,640,true),false);
assert.equal(c.approach(1350,9000,false),undefined);
assert.equal(vm.runInContext('freed',c),3);
console.log('Shared prop identity, partial leaf coverage, town blends and buffer disposal passed.');
