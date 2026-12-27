import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {runInNewContext} from 'node:vm'

// Run from source without stepping on the shared generated bundle.
// Optional --compare-base=<commit> checks just these visual passes against
// an older version while using the exact same current tree implementation.
const manifest=JSON.parse(readFileSync('src/manifest.json','utf8'))
const sources=manifest.scenery.map(path=>[path,readFileSync('src/'+path+'.js','utf8')])
const base=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1]
function worker(old){
 let result
 const context={postMessage(message){result=message}}
 const code=sources.map(([path,source])=>old&&['world/ground','world/details'].includes(path)?
   execFileSync('git',['show',base+':src/'+path+'.js'],{encoding:'utf8'}):source).join('\n')
 runInNewContext(code,context)
 // Isolate each biome on ideal dry ground; keep the production hashes,
 // selection rules, shape functions, and colliders.
 runInNewContext(`region=()=>testBiome;biomeMix=()=>[testBiome,[testBiome],[1]];
  height=()=>200;waterAt=()=>0;dryFootprint=()=>true;localFeature=()=>null;
  townClearing=()=>false;lumenRange=()=>99999;`,context)
 return (kind,k,cfg)=>{
  context.testBiome=k
  const size=kind==='ground'?60:480,segments=12,tile={x:80,z:70,size,segments,k:'test',epoch:1}
  const m={x0:tile.x*size,z0:tile.z*size,size,segments,heights:new Float32Array((segments+1)**2).fill(200)}
  context.onmessage({data:{kind,tile,m,cfg,landing:null,key:tile.k,epoch:1}})
  assert.ok(result&&!result.error,result?.error)
  assert.ok(result.vertices.every(Number.isFinite))
  assert.equal(result.vertices.length%18,0)
  return result
 }
}
const current=worker(false),original=base?worker(true):null
let cases=0,colliders=0,stoneVertices=0,plantVertices=0
for(const k of [1,2,3,5,7,13,17,24,33,67,73,82,85,99]){
 for(const q of [0,1,2]){
  const cfg={quality:q,density:1+q,groundDetail:q,groundTextures:1+q,groundPlants:1+q}
  for(const kind of ['ground','detail','distant']){
   const a=current(kind,k,cfg),b=current(kind,k,cfg)
   assert.deepEqual(a.vertices,b.vertices)
   assert.deepEqual(a.colliders,b.colliders)
   for(let i=0;i<a.vertices.length;i+=18){
    const stone=a.vertices[i+3]>=26&&a.vertices[i+3]<27;
    if(a.vertices[i+3]>=10&&a.vertices[i+3]<11)plantVertices+=3;
    if(stone){assert.ok(a.vertices[i+9]>=26&&a.vertices[i+9]<27&&a.vertices[i+15]>=26&&a.vertices[i+15]<27,'whole triangle uses the stone material');stoneVertices+=3;}
   }
   if(original){
    const prev=original(kind,k,cfg)
    assert.equal(JSON.stringify(a.colliders),JSON.stringify(prev.colliders))
    assert.equal(a.vertices.length,prev.vertices.length)
    if(process.argv.includes('--material-only'))for(let i=0;i<a.vertices.length;i+=6){
     assert.equal(a.vertices[i],prev.vertices[i]);assert.equal(a.vertices[i+1],prev.vertices[i+1]);assert.equal(a.vertices[i+2],prev.vertices[i+2]);
     assert.equal(a.vertices[i+4],prev.vertices[i+4]);assert.equal(a.vertices[i+5],prev.vertices[i+5]);
     const red=a.vertices[i+3]>=26&&a.vertices[i+3]<27&&prev.vertices[i+3]<1.001?a.vertices[i+3]-26:a.vertices[i+3]>=10&&a.vertices[i+3]<11&&prev.vertices[i+3]<1.001?a.vertices[i+3]-10:a.vertices[i+3];
     assert.ok(Math.abs(red-prev.vertices[i+3])<=.0011,'preserve base rock color');
    }
   }
   if(kind!=='ground')assert.equal(a.colliders.length,0)
   cases++;colliders+=a.colliders.length
  }
 }
}
assert.ok(stoneVertices>0&&plantVertices>0);console.log('Ground and flight scenery variation:',{cases,colliders,stoneVertices,plantVertices,baselineCompared:!!base})
