import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
process.argv.push('--check')
await import('./build.mjs')

const game = readFileSync('dist/game.js','utf8')
function worker(name) {
  const prefix = 'const '+name+'_CODE='
  const line = game.split('\n').find(s=>s.startsWith(prefix))
  const code = JSON.parse(line.slice(prefix.length,-1))
  let result
  const context = {postMessage(message){ result=message }}
  runInNewContext(code,context)
  return data => {
    result = undefined
    context.onmessage({data})
    assert.ok(result && !result.error,result?.error)
    assert.equal(result.epoch,data.epoch)
    assert.ok(result.vertices.every(Number.isFinite))
    return result
  }
}
const terrain = worker('WORKER')
const scenery = worker('SCENERY')
const cfg = {density:2,quality:1,groundDetail:2,groundTextures:1,groundPlants:2}
for (const x of [-1,0,3]) {
  const tile = {x,z:0,k:String(x),size:60,segments:12,epoch:1}
  const m = terrain(tile)
  assert.ok(m.vertices.length && m.indices.length)
  assert.ok(m.water.every(Number.isFinite))
  assert.deepEqual(terrain(tile).vertices,m.vertices)
  m.heights = Float32Array.from({length:(tile.segments+1)**2},(_,i)=>m.vertices[i*6+1])
  Object.assign(m,{segments:tile.segments,size:tile.size})
  const params = {tile,m,cfg,epoch:2,key:tile.k,landing:null}
  const ground = scenery({...params,kind:'ground'})
  assert.ok(Array.isArray(ground.colliders))
  scenery({...params,kind:'detail'})
}
console.log('Terrain, water, ground and scenery worker checks passed.')

// Roll must affect projection alone, including the low-detail cloud budget.
const sky = readFileSync('src/render/sky.js','utf8')
const vertex = sky.split('const cloudVS=\x60')[1].split('\x60;')[0]
assert.doesNotMatch(vertex.slice(vertex.indexOf('void main'),vertex.indexOf('float z=')),/\b(right|up|forward)\b/)
const layers = []
const gl = new Proxy({
  uniform1f:(key,value)=>layers.push([key,value]),
  uniform2f:(key,x,y)=>layers.push([key,x,y])
},{get:(obj,key)=>obj[key]??(()=>{})})
const scene = {
  gl, cloudU:new Proxy({},{get:(_,name)=>name}),
  swim:false, onGround:()=>false, expWeather:false,
  cfg:{clouds:true,view:85}, viewFocal:1.2, worldLight:1, speed:250,
  clamp:(x,a,b)=>Math.max(a,Math.min(b,x)), cloudEntry:0,
  cloudProgram:1, program:2, cloudA:0, cloudBuffer:1, pa:0, ca:1
}
runInNewContext(sky.slice(sky.indexOf('function cloudRandom')),scene)
for (const quality of [0,1,2]) {
  scene.cfg.quality=quality
  function capture(right,up) {
    layers.length=0
    scene.drawClouds([52206,1100,6500],[0,0,1],right,up,[1,1,1],16/9,1)
    assert.ok(layers.some(([name])=>name==='center'))
    assert.ok(layers.every(([, ...values])=>values.every(Number.isFinite)))
    return layers.slice()
  }
  assert.deepEqual(capture([1,0,0],[0,1,0]),capture([0,1,0],[-1,0,0]))
}
console.log('Cloud roll checks passed at all three detail levels.')

// Follow a known three-reach stream across drainage cells and tile borders.
const hydrology = {}
const terrainLine = game.split('\n').find(line=>line.startsWith('const WORKER_CODE='))
runInNewContext(JSON.parse(terrainLine.slice('const WORKER_CODE='.length,-1)),hydrology)
let reach = hydrology.hydroEdge(7,-41)
for(let n=0;n<3;n++){
  assert.ok(reach && !(reach.source && reach.outlet))
  for(let q=0;q<=40;q++){
    const t=q/40, bend=hydrology.riverBend(reach,t)
    const x=reach.x+reach.dx*t-reach.dz/reach.L*bend
    const z=reach.z+reach.dz*t+reach.dx/reach.L*bend
    assert.equal(hydrology.waterAt(x,z),1,'Dry channel at '+x+','+z)
  }
  const next=hydrology.hydroEdge(reach.to.i,reach.to.j)
  if(next) assert.equal(next.y,reach.end)
  reach=next
}
for(const q of JSON.parse(readFileSync('src/quests/surveys.json','utf8'))){
  const pad=q[9]
  for(const [x,z] of [[q[4],q[5]],[pad.x,pad.z],[pad.exit.x,pad.exit.z],...q[11].map(([x,,z])=>[x,z])]){
    assert.equal(hydrology.waterAt(x,z),0,'Flooded route in '+q[7])
  }
}
console.log('Stream continuity and dry survey sites passed.')
await import('./campaign-test.mjs')
