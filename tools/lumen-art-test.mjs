import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import {execFileSync} from 'node:child_process'
const game=fs.readFileSync('dist/game.js','utf8')
const prefix='const WORKER_CODE=',line=game.split('\n').find(s=>s.startsWith(prefix))
const ctx={postMessage(){}}
vm.runInNewContext(JSON.parse(line.slice(prefix.length,-1))+';result={lumenBed,lumenSample,lumenForestCover,lumenWoodland,lumenTreeSpecies,townSite,townCandidate,noise,smooth,naturalHeight,buildTerrain}',ctx)
const {lumenBed,lumenSample,lumenForestCover,lumenWoodland,lumenTreeSpecies,townSite,townCandidate,noise,smooth,naturalHeight,buildTerrain}=ctx.result
// Opening flight, landing platform, lake level and cascade lip remain fixed.
assert.equal(lumenBed(8000,8000),202)
assert.equal(lumenBed(7988,8000),202)
assert.ok(Math.abs(lumenBed(6080,8000)-218.172)<.002)
assert.ok(Math.abs(lumenBed(7760,8000)-188.389)<.002)
assert.ok(Math.abs(lumenBed(7260,7412)-536.430)<.002)
const town=townSite(townCandidate(0,0));assert.equal(town.buildings.length,8)
assert.ok(town.buildings.every(p=>p.floor===202))
for(let z=5000;z<11000;z+=330)for(let x=5000;x<11000;x+=330){
 const p=lumenSample(x,z),f=lumenForestCover(x,z)
 assert.ok(Number.isFinite(p.h)&&p.col.every(n=>n>=0&&n<=1))
 assert.equal(p.waterLevel,171)
 assert.equal(p.river,p.h<171?1:0)
 assert.ok(f>=0&&f<=1)
 assert.ok([11,67].includes(lumenTreeSpecies(x,z,p.h)))
}
// The ecology mask is shared across terrain and ground planting: no trees
// in lake shallows or above treeline. Preserve the level town platform.
for(let z=5200;z<=10800;z+=80)for(let x=5200;x<=10800;x+=80){
 const cover=lumenWoodland(x,z,lumenBed(x,z));
 assert.ok(cover>=0&&cover<=1);
 assert.equal(lumenWoodland(x,z,171),0);
 assert.equal(lumenWoodland(x,z,1700),0);
}
const base=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
if(base){
 const oldGame=execFileSync('git',['show',base+':dist/game.js'],{encoding:'utf8',maxBuffer:10e6});
 const prior={postMessage(){}};
 vm.runInNewContext(JSON.parse(oldGame.split('\n').find(s=>s.startsWith(prefix)).slice(prefix.length,-1))+';result={lumenBed,lumenSample,townSite,townCandidate,naturalHeight,buildTerrain}',prior);
 const old=prior.result;let n=0,shaped=0,low=0,wet=0;
 for(let z=4000;z<=12000;z+=40)for(let x=4000;x<=12000;x+=40){
  const a=old.lumenBed(x,z),b=lumenBed(x,z);n++;
  assert.equal(a<171,b<171,'lake shoreline classification changed');
  if(a<400){assert.ok(Math.abs(a-b)<1e-8);low++;}
  if(a<171){assert.ok(Math.abs(a-b)<1e-8);wet++;}
  if(Math.abs(a-b)>1e-8)shaped++;
  assert.ok(Math.abs(a-b)<600,'bounded mountain displacement');
 }
 assert.ok(shaped>1000&&wet>100&&low>100);
 assert.equal(JSON.stringify(old.townSite(old.townCandidate(0,0))),JSON.stringify(town));
 for(const [x,z] of [[-30000,8000],[14000,8000],[8000,-20000],[100000,-135000]])assert.equal(naturalHeight(x,z),old.naturalHeight(x,z));
 const exact=(a,b)=>assert.deepEqual(Buffer.from(a.buffer),Buffer.from(b.buffer));
 for(const f of [[-200,-132,60,60],[-1302,714,60,60],[-139,46,40,960],[-140,46,40,960],[58,-325,60,60]]){
  const a=old.buildTerrain(...f),b=buildTerrain(...f);
  for(const k of ['vertices','indices','styleNormals','water'])exact(a[k],b[k]);
 }
 for(const f of [[117,129,60,60],[117,124,60,60],[99,129,60,60],[116,133,60,60],[131,129,60,60],[119,128,60,60]]){
  const a=old.buildTerrain(...f),b=buildTerrain(...f);exact(a.indices,b.indices);assert.equal(a.water.length,b.water.length);
  for(let i=0;i<a.water.length;i+=6)for(let j=0;j<3;j++)assert.equal(a.water[i+j],b.water[i+j]);
 }
 console.log('Lumen art comparison:',{n,shaped,low,wet,unrelatedMeshes:5,shoreMeshes:6});
}
const source=fs.readFileSync('src/render/villages.js','utf8')
const tri=(arr,a,b,c,color)=>{for(const p of [a,b,c])arr.push(...p,...color)}
const cascadeCtx={lumenBed,noise,smooth,lerp:(a,b,t)=>a+(b-a)*t,geometryBuilder:arr=>({quad:(a,b,c,d,col)=>{tri(arr,a,b,c,col);tri(arr,a,c,d,col)}})}
vm.runInNewContext(source.slice(source.indexOf('function cascadeGeometry'),source.indexOf('function drawCascade')),cascadeCtx)
const {verts,foam}=cascadeCtx.cascadeGeometry()
assert.ok(verts.length>0&&foam.length>0&&verts.every(Number.isFinite)&&foam.every(Number.isFinite))
const firstPart=14*36
// Adjacent columns share precisely the same three-dimensional border, even
// when the surface curves at the lip. No independently seeded column gaps.
for(let row=0;row<14;row++){
 const prev=row*36,next=firstPart+row*36
 assert.deepEqual(verts.slice(prev+6,prev+9),verts.slice(next,next+3))
 assert.deepEqual(verts.slice(prev+12,prev+15),verts.slice(next+30,next+33))
}
let transparent=0,opaque=0
for(let i=0;i<foam.length;i+=6){
 assert.ok(foam[i+5]<0&&foam[i+4]>=2)
 const coverage=(Math.floor(foam[i+4])-2)/8
 assert.ok(coverage>=0&&coverage<=1)
 if(coverage===0)transparent++;if(coverage>.5)opaque++
}
assert.ok(transparent&&opaque)
console.log('Lumen opening grades, forest palette, continuous waterfall and foam fade passed.')
