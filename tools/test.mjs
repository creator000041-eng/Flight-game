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
