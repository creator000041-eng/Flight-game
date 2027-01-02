import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
process.argv.push('--check')
await import('./build.mjs')
await import('./build-platform-test.mjs')

const game = readFileSync('dist/game.js','utf8')
const page = readFileSync('index.html','utf8')
assert.match(page, /id="settings"><article><header>.*id="gameVersion">v[0-9]+[.][0-9]+[.][0-9]+<[/]span>/)
assert.doesNotMatch(page + game, /temporaryDevMenu|devMaxShip|devFreezeTime|devSetTime|devTimeLabel|devBackup|devMenuStatus/i)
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
// Cheap tree cards preserve world anchoring and have bounded geometry
// for every common tree type (including palms and firs).
const treeContext={hash:(a,b)=>{const x=Math.sin(a*12.9898+b*78.233)*43758.5453;return x-Math.floor(x)},
 tri:(arr,a,b,c,col)=>{for(let pt of [a,b,c])arr.push(...pt,...col)}}
runInNewContext(readFileSync('src/world/trees.js','utf8'),treeContext)
for(const type of [1,4,17,30,67,69,99]){
 const full=[],proxy=[],repeat=[]
 for(const [arr,tier] of [[full,1],[proxy,-1],[repeat,-1]])
  treeContext.woodlandTree(arr,400,135,800,18,type,12345,tier)
 assert.ok(proxy.length>0&&proxy.every(Number.isFinite))
 assert.ok(proxy.length<full.length,'Distant tree geometry must be cheaper')
 assert.deepEqual(proxy,repeat)
 assert.ok(proxy.filter((_,i)=>i%6===1).every(y=>y>=126&&y<=161))
}
const farContext={}
runInNewContext(readFileSync('src/render/scenery.js','utf8'),farContext)
assert.equal(farContext.forestDetailRadius(1000,0,1,0),1000)
assert.equal(farContext.forestDetailRadius(1000,2,0,0),1000)
assert.ok(farContext.forestDetailRadius(2400,1,2,0)>2400)
assert.equal(farContext.forestDetailRadius(5000,2,3,0),8000)
assert.equal(farContext.forestDetailRadius(1000,2,3,1),1000)
const distantTile={x:0,z:0,k:'far:0,0',size:480,segments:20,epoch:1}
const distant=scenery({tile:distantTile,cfg,epoch:2,key:distantTile.k,landing:null,kind:'distant'})
assert.equal(distant.colliders.length,0)
assert.deepEqual(scenery({tile:distantTile,cfg,epoch:2,key:distantTile.k,landing:null,kind:'distant'}).vertices,distant.vertices)
// Actual worker bounds enclose the whole generated flight tile including
// foliage beyond tile edges, not merely the tile's nominal footprint.
const forestTile={x:12,z:16,k:'12,16',size:480,segments:20,epoch:1}
const forestBounds=scenery({tile:forestTile,cfg,epoch:2,key:forestTile.k,landing:null,kind:'flight'})
assert.ok(forestBounds.vertices.length&&forestBounds.bounds?.length===6)
for(let i=0;i<forestBounds.vertices.length;i+=6){
 const point=[forestBounds.vertices[i]+forestBounds.x0,forestBounds.vertices[i+1],forestBounds.vertices[i+2]+forestBounds.z0]
 for(let axis=0;axis<3;axis++)assert.ok(point[axis]>=forestBounds.bounds[axis]&&point[axis]<=forestBounds.bounds[axis+3])
}

// The art profiles vary dimensions within the same topology. Tall redwoods,
// wind-shaped coast trees and golden aspen each retain their tree budget.
for(const type of [1,4,17,30,67,69,73,82,90,97,99]){
 const profiles=Array.from({length:4},(_,tier)=>{
  const a=[],b=[];treeContext.woodlandTree(a,100,100,100,15,type,12345,tier)
  treeContext.woodlandTree(b,100,100,100,15,type,98765,tier)
  assert.ok(a.every(Number.isFinite)&&b.every(Number.isFinite))
  if(type!==1)assert.equal(a.length,b.length)
  assert.notDeepEqual(a,b)
  return a.length
 })
 assert.ok(profiles.every((n,i)=>i===0||n>=profiles[i-1]))
}
assert.notEqual(treeContext.woodlandStyle(82).width,treeContext.woodlandStyle(17).width)
assert.notDeepEqual(treeContext.woodlandStyle(99).foliage,treeContext.woodlandStyle(30).foliage)
// Near-only recursive limbs and packed UV cutouts retain the six-float
// vertex stride; distant tiers may never pay for the alpha mask.
for(const biome of [4,11,17,33,67,82,99]){
 for(const tier of [-1,0,1,2,3]){
  const tree=[],again=[];
  treeContext.woodlandTree(tree,400,135,800,18,biome,12345,tier)
  treeContext.woodlandTree(again,400,135,800,18,biome,12345,tier)
  assert.deepEqual(tree,again)
  assert.equal(tree.length%18,0)
  let cardCount=0
  for(let i=0;i<tree.length;i+=18){
   const uv=[]
   for(let j=0;j<3;j++){
    const a=i+6*j,r=tree[a+3],g=tree[a+4],b=tree[a+5]
    if(r>=12&&r<14&&g>=2&&b>=2){
     const u=Math.floor(g-2)/8,v=Math.floor(b-2)/8
     assert.ok(u>=0&&u<=1&&v>=0&&v<=1)
     assert.ok(g-2-u*8>=0&&g-2-u*8<1&&b-2-v*8>=0&&b-2-v*8<1)
     uv.push([u,v])
    }
   }
   if(uv.length){assert.equal(uv.length,3);assert.equal(new Set(uv.map(p=>p.join(','))).size,3);cardCount++}
  }
  if(tier<2)assert.equal(cardCount,0)
  else assert.ok(cardCount>0)
  if(tier===2)assert.ok(tree.length/18<=220)
  if(tier===3)assert.ok(tree.length/18<=480)
 }
}
console.log('Fractal tree budgets and packed leaf UVs passed.')
console.log('Distant tree silhouette and quality budget checks passed.')
// Material tags must survive geometry face shading without leaking into
// foliage IDs, and ordinary colors must remain unmodified.
const vectorSource=readFileSync('src/core/vectors.js','utf8')
const artContext={}
runInNewContext(vectorSource.slice(vectorSource.indexOf('function artMaterial')),artContext)
for(const id of [14,16,18,20,22,24,26,30,32,34,36,38,40,42,44,46,48]){
 const c=artContext.artMaterial(id,[.53,.38,.21]);
 for(const gain of [.65,.8,1,1.6]){
  const shaded=artContext.artShade(c,gain)
  assert.equal(2*Math.floor(shaded[0]/2),id)
  assert.ok(Math.abs(shaded[0]-id-Math.min(.999,.53*gain))<1e-9)
  assert.ok(Math.abs(shaded[1]-.38*gain)<1e-9)
 }
}
assert.equal(JSON.stringify(artContext.artShade([.3,.5,.8],.5)),JSON.stringify([.15,.25,.4]))
console.log('Settlement material tag and shade checks passed.')

// Deterministic terrain transitions and contact-shadow budget.
const lodSource=readFileSync('src/render/streaming.js','utf8')
const lodContext={}
runInNewContext(lodSource.slice(lodSource.indexOf('function terrainDetailReach')),lodContext)
assert.equal(lodContext.lodTransitionBudget(0,.016),0)
assert.equal(lodContext.lodTransitionBudget(2,.2),0)
assert.equal(lodContext.lodTransitionBudget(1,.05),1)
assert.ok(lodContext.lodTransitionBudget(2,.016)>lodContext.lodTransitionBudget(2,.05))
assert.equal(lodContext.terrainDetailReach(0,false),1)
assert.ok(Math.abs(lodContext.terrainDetailReach(1,false)-1.232)<1e-12)
assert.ok(Math.abs(lodContext.terrainDetailReach(2,false)-1.44)<1e-12)
assert.ok(Math.abs(lodContext.terrainDetailReach(2,true)-1.20)<1e-12)
assert.equal(lodContext.terrainDetailReach(2,false,.8),1.2)
assert.equal(lodContext.terrainDetailReach(2,true,.65),1)
assert.ok(Math.abs(lodContext.lodAreaMultiplier(1,.9)-1.06)<1e-12)
assert.equal(lodContext.lodAreaMultiplier(0,1),1)
assert.equal(lodContext.lodAreaMultiplier(2,.45),1)
Object.assign(lodContext,{cfg:{quality:1,adaptive:1,groundRange:650},onGround:()=>true,groundRenderScale:1,renderScale:.7})
assert.ok(Math.abs(lodContext.groundSceneryReach()-728)<1e-12)
lodContext.groundRenderScale=.70
assert.equal(lodContext.groundSceneryReach(),650)
lodContext.cfg.adaptive=0
assert.ok(Math.abs(lodContext.groundSceneryReach()-728)<1e-12)

let mix=0
for(let i=0;i<6;i++)mix=lodContext.terrainLodMix(mix,true,.075)
assert.equal(mix,1)
for(let i=0;i<6;i++)mix=lodContext.terrainLodMix(mix,false,.075)
assert.equal(mix,0)
assert.ok(lodContext.terrainLodMix(0,true,5)<.2,'Long pauses must not jump through transitions')
const masks=new Set()
for(let x=0;x<4;x++)for(let y=0;y<4;y++){
 const a=x%2,b=y%2,c=Math.floor(x/2),d=Math.floor(y/2)
 const t=(4*(2*a+3*b-4*a*b)+(2*c+3*d-4*c*d)+.5)/16
 masks.add(t)
 for(const blend of [.1,.3,.5,.8,.99])assert.notEqual(t>=blend,t<blend)
}
assert.equal(masks.size,16)
const shadowSource=readFileSync('src/render/ground.js','utf8')
const shadowContext={}
runInNewContext(shadowSource.slice(shadowSource.indexOf('function groundShadowSources'),shadowSource.indexOf('function updateCanopy')),shadowContext)
const objects=[{x:2,z:0,treeHeight:15},{x:1,z:0,rock:2},{x:0,z:0,r:1},{x:45,z:0,rock:2},...Array.from({length:12},(_,i)=>({x:i+4,z:0,treeHeight:8}))]
const shadows=shadowContext.groundShadowSources(objects,[0,100,0])
assert.equal(shadows.length,8)
assert.equal(shadows[0].size,-2)
assert.equal(shadows[1].size,15)
assert.ok(shadows.every((p,i)=>i===0||p.d>=shadows[i-1].d))
// Structures compete for the same eight slots by distance to their edge.
const foundations=[{x:13,z:0,sx:10,sz:7.25},{x:500,z:500,sx:9,sz:9}]
const mixShadows=shadowContext.groundShadowSources(objects,[0,100,0],foundations)
assert.equal(mixShadows.length,8)
assert.ok(mixShadows.some(p=>p.size===1418&&p.depth===7.25&&p.d===9))
assert.ok(!mixShadows.some(p=>p.x===500))
Object.assign(shadowContext,{townAt:()=>({x:8000,z:8000,buildings:[{x:20,z:30,sx:9,sz:7}]}),workshop:()=>false,outpostAt:()=>null,lmList:[]})
const selected=shadowContext.foundationSources([8020,200,8030])
assert.equal(selected.length,1)
assert.equal(selected[0].x,8020)
assert.equal(selected[0].z,8030)
const packed=shadowContext.groundShadowSources([],[0,100,0],[{x:11,z:0,sx:3.5,sz:0,height:17}])[0]
assert.equal(packed.d,56.25)
assert.equal((packed.size-1024)%32,3.5)
assert.equal(Math.floor((packed.size-1024)/32)*.5,17)
assert.equal(packed.depth,0)
const cavityTerrainSource=readFileSync('src/world/terrain.js','utf8')
const cavityContext={smooth(a,b,v){const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t)}}
runInNewContext(cavityTerrainSource.slice(cavityTerrainSource.indexOf('function terrainCavity'),cavityTerrainSource.indexOf('function buildTerrain')),cavityContext)
assert.equal(cavityContext.terrainCavity(100,100,100,100,100,10),0)
assert.equal(cavityContext.terrainCavity(100,90,110,80,120,10),0)
assert.equal(cavityContext.terrainCavity(100,95,95,95,95,10),0)
assert.ok(cavityContext.terrainCavity(100,105,105,105,105,10)>.15)
assert.ok(cavityContext.terrainCavity(100,104,104,100,100,10)>0)
// Mirrored camera projection must agree with main projection for all
// points on the reflecting plane, and avoid water behind or above the eye.
const reflectionSource=readFileSync('src/render/reflections.js','utf8')
const reflectionContext={dot:(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0)}
runInNewContext(reflectionSource.slice(reflectionSource.indexOf('function waterPlaneSamples'),reflectionSource.indexOf('const reflectionVS')),reflectionContext)
const reflectionCamera=[100,20,100],reflectionForward=[0,-.6,.8],reflectionRight=[1,0,0],reflectionUp=[0,.8,.6]
const mirror=reflectionContext.mirroredWaterView(reflectionCamera,reflectionForward,reflectionRight,reflectionUp,5)
assert.equal(JSON.stringify(mirror.eye),JSON.stringify([100,-10,100]))
for(const pt of [[110,5,140],[90,5,105],[100,5,125]]){
 const a=pt.map((v,i)=>v-reflectionCamera[i]),b=pt.map((v,i)=>v-mirror.eye[i])
 for(const [major,minor] of [[reflectionForward,mirror.forward],[reflectionRight,mirror.right],[reflectionUp,mirror.up]])
  assert.equal(reflectionContext.dot(a,major),reflectionContext.dot(b,minor))
}
const potential=[{reflectionSamples:[[100,5,130],[100,5,60],[100,25,120],[100,5,4000]]}]
assert.equal(JSON.stringify(reflectionContext.choosePlanarWater(potential,reflectionCamera,reflectionForward,reflectionRight,reflectionUp,1.78,1.2)),JSON.stringify([100,5,130]))
assert.equal(reflectionContext.choosePlanarWater([{reflectionSamples:[[100,25,120]]}],reflectionCamera,reflectionForward,reflectionRight,reflectionUp,1.78,1.2),null)
const sampleData={x0:100,z0:200,vertices:new Float32Array(24),water:new Float32Array([0,5,0,-.1,.2,.3,2,5,0,-.1,.2,.3,0,5,2,-.1,.2,.3,0,5,0,-.1,.2,.3,2,9,0,-.1,.2,.3,0,5,2,-.1,.2,.3])}
const sampled=reflectionContext.waterPlaneSamples(sampleData,1)
assert.equal(sampled.length,1)
assert.equal(sampled[0][1],5)
console.log('Planar reflection camera and flat-water selection checks passed.')
console.log('Terrain cavity and foundation contact checks passed.')
// Exercise the real quadtree presentation branch for split, merge and
// grounding, not just the interpolation helper.
const frameSource=readFileSync('src/core/frame.js','utf8')
const frameLod=frameSource.slice(frameSource.indexOf('let terrainLeaves=[];'),frameSource.indexOf('\nlet roots='))
const parent={x:0,z:0,size:1920,dist:1000,cx:960,cz:960,k:'0,0,1920'}
const chunksLod=new Map(),events=[]
let currentMask=0
const makeNode=(x,z,size)=>({x,z,size,dist:1000,cx:(x+.5)*size,cz:(z+.5)*size,k:x+','+z+','+size})
const lodFrameContext={
 recordReflectionTerrain:()=>{},camera:[0,0,0],
 SIZE:960,chunks:chunksLod,node:makeNode,visible:()=>true,ready:tile=>chunksLod.has(tile.k),
 gl:{uniform1f:(name,value)=>{currentMask=value}},u:{lodFade:'lodFade'},
 draw:m=>events.push([m.id,currentMask]),runwayApproachTile:()=>false,
 terrainDetailReach:lodContext.terrainDetailReach,lodAreaMultiplier:lodContext.lodAreaMultiplier,currentLodScale:()=>1,swim:false,terrainLodMix:lodContext.terrainLodMix,lodTransitionBudget:lodContext.lodTransitionBudget,
 cfg:{quality:2,groundDetail:1},grounded:false,onGround:()=>lodFrameContext.grounded,photo:null,lodX:10000,lodZ:10000,active:true,realDt:.075,tick:1,
 zoomLOD:1,localVillage:null,nextGroundLeaves:new Map(),groundVisible:[]
}
chunksLod.set(parent.k,{id:'parent'})
for(let z=0;z<2;z++)for(let x=0;x<2;x++)chunksLod.set(makeNode(x,z,960).k,{id:'child'})
runInNewContext(frameLod+';function drawTest(tile){terrainTransitions=0;terrainLeaves.length=0;visit(tile,true);for(const {m,mask} of terrainLeaves)terrainDraw(m,mask)}',lodFrameContext)
lodFrameContext.drawTest(parent)
assert.equal(events.length,5)
assert.ok(events[0][1]<0&&events.slice(1).every(e=>e[1]===-events[0][1]))
assert.equal(currentMask,0)
for(let i=0;i<5;i++)lodFrameContext.drawTest(parent)
assert.equal(chunksLod.get(parent.k).lodMix,1)
parent.dist=10000;events.length=0
lodFrameContext.drawTest(parent)
assert.equal(events.length,5)
assert.ok(events[0][1]<0&&events.slice(1).every(e=>e[1]===-events[0][1]))
lodFrameContext.grounded=true;events.length=0
lodFrameContext.drawTest(parent)
assert.deepEqual(events,[['parent',0]])
assert.equal(lodFrameContext.nextGroundLeaves.size,1)
const uploadBudgetContext={}
runInNewContext(lodSource.slice(lodSource.indexOf('function terrainUploadBudget'),lodSource.indexOf('function flushTerrain')),uploadBudgetContext)
assert.equal(uploadBudgetContext.terrainUploadBudget(16).count,4)
assert.equal(uploadBudgetContext.terrainUploadBudget(80).count,1)
assert.equal(uploadBudgetContext.terrainUploadBudget(28).count,2)
console.log('Terrain LOD blend and contact shadow checks passed.')

console.log('Terrain, water, ground and scenery worker checks passed.')

// Roll must affect projection alone, including the low-detail cloud budget.
const sky = readFileSync('src/render/sky.js','utf8')
const vertex = sky.split('const cloudVS=\x60')[1].split('\x60;')[0]
assert.doesNotMatch(vertex.slice(vertex.indexOf('void main'),vertex.indexOf('float z=')),/\b(right|up|forward)\b/)
// Even when a runway or cloud spans the eye, geometry in front of
// the near plane must stay between both clip planes before depth writes.
const shaderSource=readFileSync('src/render/webgl.js','utf8')
const projection=shaderSource.match(/const projection="([^"]+)"/)[1]
const clip=z=>runInNewContext(projection,{z})
for(const extent of [30,152,7000]){
  const t=(extent+1)/(2*extent)
  const z=clip(-extent)*(1-t)+clip(extent)*t
  assert.ok(z>=-1&&z<=1,'Missing surface one metre ahead')
}
const layers = []
const gl = new Proxy({
  uniform1f:(key,value)=>layers.push([key,value]),
  uniform2f:(key,x,y)=>layers.push([key,x,y])
},{get:(obj,key)=>obj[key]??(()=>{})})
const scene = {
  gl, cloudU:new Proxy({},{get:(_,name)=>name}),
  swim:false, onGround:()=>false, expWeather:false, expDay:false,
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
// Cloud-enter/exit visibility is continuous at sides, top and bottom,
// and does not change according to the direction the camera is pointing.
const cloudEnv={clamp:(x,a,b)=>Math.max(a,Math.min(b,x))}
runInNewContext(sky.slice(sky.indexOf('function cloudEnvelope'),sky.indexOf('function drawClouds')),cloudEnv)
const puff={x:0,z:0,base:1000,thick:1000,rx:2000,rz:1200,angle:0}
assert.equal(cloudEnv.cloudEnvelope(puff,[0,1500,0]),.82)
assert.equal(cloudEnv.cloudEnvelope(puff,[3000,1500,0]),0)
assert.equal(cloudEnv.cloudEnvelope(puff,[0,2200,0]),0)
let veil=cloudEnv.cloudEnvelope(puff,[0,1500,0])
let prior=veil
for(let i=0;i<130;i++){
 veil=cloudEnv.advanceCloudVeil(veil,0,1/60)
 assert.ok(veil>=0&&veil<prior);prior=veil
}
assert.ok(veil<.001)
assert.ok(cloudEnv.cloudEnvelope(puff,[2000,1500,0])>0)
assert.ok(cloudEnv.cloudEnvelope(puff,[0,2000,0])>0)
assert.ok(cloudEnv.cloudEnvelope(puff,[0,2000,0])<cloudEnv.cloudEnvelope(puff,[0,1800,0]))
// River shoreline metadata restores the original green channel on decode;
// coarse mesh triangles receive much less shoreline intensity.
const terrainSource=readFileSync('src/world/terrain.js','utf8')
const shoreContext={smooth:(a,b,v)=>{let x=Math.max(0,Math.min(1,(v-a)/(b-a)));return x*x*(3-2*x)}}
runInNewContext(terrainSource.slice(terrainSource.indexOf('function shoreMaterial'),terrainSource.indexOf('function buildTerrain')),shoreContext)
function unpackShore(packed){
 const color=Math.fround(packed)
 return [(Math.floor(color)-2)/100,color-Math.floor(color)]
}
for(const green of [.21,.32,.74,.79]){
 let [edge,g]=unpackShore(shoreContext.shoreMaterial(0,1,green))
 assert.equal(edge,1);assert.ok(Math.abs(g-green)<1e-5)
 edge=unpackShore(shoreContext.shoreMaterial(1,1,green))[0];assert.equal(edge,0)
 const coarse=unpackShore(shoreContext.shoreMaterial(0,80,green))[0]
 assert.ok(coarse<=.1)
}
// Current metadata preserves blue and quantizes two signed components
// independently before raster interpolation; still water has no flow tag.
for(const x of [-1,-.63,0,.26,1])for(const z of [-1,-.33,0,.41,1]){
 const blue=.374,encoded=Math.fround(shoreContext.flowMaterial(x,z,blue));
 if(x===0&&z===0){assert.ok(encoded<1);continue}
 const bits=Math.floor(encoded)-2;
 const decodedX=(Math.floor(bits/17)-8)/8,decodedZ=(bits%17-8)/8;
 assert.ok(Math.abs(decodedX-x)<=.063&&Math.abs(decodedZ-z)<=.063);
 assert.ok(Math.abs(encoded-Math.floor(encoded)-blue)<.00004);
}
let sampleCalls=0,heightCalls=0
const cacheTest={biomeMix:()=>[0,[0],[1]],lowlandSites:new Set(),sample:(x,z,mix,water,streams)=>({h:x+z,water,streams,col:[.1,.2,.3],tag:++sampleCalls}),height:(x,z)=>{heightCalls++;return x+z},naturalHeight:(x,z)=>x+z,terraceHeight:(x,z,h)=>h}
runInNewContext(terrainSource.slice(terrainSource.indexOf('const terrainVertexCache'),terrainSource.indexOf('function buildTerrain')),cacheTest)
const aCache=cacheTest.terrainVertexSample(12,18,24,960)
assert.equal(cacheTest.terrainVertexSample(12,18,24,960),aCache)
assert.notEqual(cacheTest.terrainVertexSample(12,18,60,960),aCache)
assert.equal(cacheTest.terrainEdgeHeight(12,18,true),30)
assert.equal(cacheTest.terrainEdgeHeight(12,18,true),30)
assert.equal(heightCalls,1)
for(let i=0;i<30000;i++)cacheTest.terrainVertexSample(i,1,24,960)
assert.ok(runInNewContext('terrainVertexCache.size',cacheTest)<=24000)
console.log('Cloud veil, shoreline material and bounded terrain cache checks passed.')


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
    if(q>2&&q<38){
      const p=hydrology.sample(x,z);
      assert.ok(p.flowX*reach.dx+p.flowZ*reach.dz>0,'Current must flow downstream');
      assert.ok(Math.hypot(p.flowX,p.flowZ)<=1.001&&Math.hypot(p.flowX,p.flowZ)>.015);
    }
  }
  const next=hydrology.hydroEdge(reach.to.i,reach.to.j)
  if(next) assert.equal(next.y,reach.end)
  reach=next
}
console.log('Stream continuity passed.')
// A single lowland channel must survive coarse flight tiles and ground queries.
for(const [a,b] of [[-2,0],[-2,-3],[-1,3],[0,-4],[-3,-2]]){
  const site=hydrology.regionalSites(a,b)[12]
  const c=hydrology.lowlandCourse(site)
  assert.ok(c&&c.levels.length>=32,'Expected a long course at '+site)
  let previous=Infinity
  for(let n=0;n<=(c.levels.length-1)*8;n++){
    const s=c.start+c.sign*n*40
    const [x,z]=hydrology.coursePoint(c,s)
    const p=hydrology.sample(x,z,undefined,true,false)
    assert.ok(p.river&&p.waterLevel<=previous+1e-6,'Broken or uphill river at '+[x,z])
    assert.ok((p.flowX*c.u+p.flowZ*c.v)*c.sign>0,'Lowland current must follow the descending course');
    assert.ok(Math.hypot(p.flowX,p.flowZ)<=1.001);
    assert.equal(hydrology.waterAt(x,z),1)
    assert.equal(hydrology.height(x,z),p.h)
    assert.equal(hydrology.hydroEdge(Math.floor(x/480),Math.floor(z/480)),null)
    previous=p.waterLevel
    if(n>24&&n<(c.levels.length-4)*8&&n%8===0){
      for(const offset of [-70,70])assert.equal(hydrology.waterAt(x-offset*c.v,z+offset*c.u),1)
    }
  }
  runInNewContext('courses.clear()',hydrology)
  assert.deepEqual(hydrology.lowlandCourse(site),c)
}
// Compare the shared edge of adjacent 960 m tiles at different input resolutions.
const riverMesh=hydrology.buildTerrain(-139,46,40,960).water;
assert.ok(riverMesh.length>0&&riverMesh.some((v,i)=>i%6===5&&v>=2),'River mesh lost packed flow maps');
const lakeMesh=hydrology.buildTerrain(7,8,40,960).water;
assert.ok(lakeMesh.length>0&&lakeMesh.every((v,i)=>i%6!==5||v<1),'Lake acquired a false current');
// Ocean displacement belongs to the renderer. Keep physics at mean sea level
// and ensure no inland water can trigger the packed ocean tag.
const seaMesh=hydrology.buildTerrain(-219,93,20,960).vertices
for(let i=0;i<21*21*6;i+=6){
  assert.equal(seaMesh[i+1],0)
  assert.equal(Math.floor(-seaMesh[i+3]),102)
  assert.ok(Math.abs(-seaMesh[i+3]-102-.055)<1e-5)
}
for(const mesh of [riverMesh,lakeMesh])assert.ok(mesh.every((v,i)=>i%6!==3||v>=-1))
const boundary=-139*960
function riverSeam(i,segments){
  const {water}=hydrology.buildTerrain(i,46,segments,960)
  const edge=[]
  for(let q=0;q<water.length;q+=6){
    if(water[q]+i*960===boundary)edge.push(water[q+2])
  }
  assert.ok(edge.length,'No floodplain crossing on tile '+i)
  return [Math.min(...edge),Math.max(...edge)]
}
assert.deepEqual(riverSeam(-140,12),riverSeam(-139,20))
console.log('Lowland river courses and tile seams passed.')
await import('./campaign-test.mjs')
await import('./trail-surface-test.mjs')
await import('./trail-lod-test.mjs')
await import('./landing-corridor-test.mjs')
await import('./traversal-test.mjs')

// Test the vertices supporting every runway triangle, including corners
// outside the paint. Sampling just the centre misses coarse LOD clipping.
const startup=readFileSync('src/core/startup.js','utf8')
const code=game.split('\n').find(s=>s.startsWith('const WORKER_CODE='))
runInNewContext([
  JSON.parse(code.slice('const WORKER_CODE='.length,-1)),
  'const SIZE=960,cfg={};',
  startup.slice(startup.indexOf('function runwayApproachTile'),startup.indexOf('const initialTiles')),
  `
  // A sloped settlement, including walls that cross grid boundaries.
  const village=townSite(townCandidate(-5,5))
  for(const size of [60,120,240,480]){
    cfg.groundDetail=0
    const p=village.buildings[0]
    const x=Math.floor((village.x+p.x)/size),z=Math.floor((village.z+p.z)/size)
    const n=resolutionFor(x,z,size),cell=size/n
    assert.ok(cell<=10)
    const {vertices}=buildTerrain(x,z,n,size)
    let checked=0
    for(let i=0;i<(n+1)**2;i++){
      const dx=vertices[i*6]+x*size-village.x,dz=vertices[i*6+2]+z*size-village.z
      for(const house of village.buildings){
        if(Math.abs(dx-house.x)>house.sx+cell||Math.abs(dz-house.z)>house.sz+cell)continue
        assert.ok(vertices[i*6+1]<house.floor+.24)
        checked++
      }
    }
    assert.ok(checked)
  }
  for(const s of runways){
    for(const size of [15360,7680,3840,1920,960,480,240,120,60]){
      for(let x=Math.floor((s.x-152)/size);x<=Math.floor((s.x+152)/size);x++)
      for(let z=Math.floor((s.z-20)/size);z<=Math.floor((s.z+20)/size);z++){
        const cx=(x+.5)*size,cz=(z+.5)*size
        if(size>SIZE){
          assert.ok(runwayApproachTile({size,cx,cz,dist:8500+size/2}))
          continue
        }
        for(let quality=0;quality<=2;quality++){
          cfg.quality=cfg.groundDetail=quality
          const n=resolutionFor(x,z,size),step=size/n
          assert.ok(step<=20)
          for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){
            const a=x*size+i*step,b=z*size+j*step
            if(Math.abs(a-s.x)>152+step||Math.abs(b-s.z)>20+step)continue
            assert.equal(sample(a,b).h,s.y,s.name+' runway support at '+[a,b,size])
          }
        }
      }
    }
  }
  cfg.quality=cfg.groundDetail=0
  assert.equal(resolutionFor(0,0,960),20)
  assert.equal(resolutionFor(0,0,480),10)
  `
].join('\n'),{assert,Math})
console.log('Sandstone and Cypress runway support passed across terrain detail levels.')

// Run the actual source selection and camera-relative emitter positions.
runInNewContext(readFileSync('src/render/lights.js','utf8')+`
 const camera=[1000,5,2000],s={x:1000,y:0,z:2000};
 let worldLight=1,swim=false;
 const smooth=(a,b,x)=>Math.min(1,Math.max(0,(x-a)/(b-a)));
 queueRunwayLights(s,camera,2000);
 assert.equal(haloCount,0);
 queueRunwayLights(s,camera,5);
 assert.equal(haloCount,50);
 const day=haloData[4];
 haloCount=0;worldLight=.2;
 queueRunwayLights(s,camera,5);
 assert.ok(haloData[4]>day);
 assert.equal(haloData[0],-144);
 assert.equal(haloData[2],-19);
 const pos=camera,air={spool:.5},selectedRelicAirframe=()=> 'stock',relicShipExhausts=()=>[-3,3].map(x=>({x,y:.05,r:1.02,back:-9.48}));
 let mode='landed';
 const emit=()=>queueExhaust([1,0,0],[0,1,0],[0,0,1],camera);
 emit();assert.equal(haloCount,50);
 mode='flight';emit();
 assert.equal(haloCount,52);
 assert.equal(haloData[350],-3);assert.equal(haloData[357],3);
 assert.ok(haloData.every(Number.isFinite));
`,{assert})
console.log('Runway and engine light placement passed.')

await import('./particles-test.mjs')
await import('./terrain-materials-test.mjs')
await import('./terrain-style-test.mjs')
await import('./terrain-style-lookup-test.mjs')
await import('./terrain-water-mesh-test.mjs')
await import('./terrain-seams-test.mjs')
await import('./seam-plan-test.mjs')
await import('./seam-streaming-test.mjs')
await import('./terrain-biome-test.mjs')
await import('./biome-mix-test.mjs')
await import('./scenery-budget-test.mjs')
await import('./streaming-stutter-test.mjs')
await import('./flight-streaming-test.mjs')
await import('./resolution-audit-test.mjs')
await import('./lighting-audit-test.mjs')
await import('./water-atmosphere-test.mjs')
await import('./cloud-cache-test.mjs')
await import('./reflection-runtime-test.mjs')
await import('./weather-particles-test.mjs')

await import('./lumen-art-test.mjs')

await import('./fleet-test.mjs')
await import('./equipment-materials-test.mjs')


await import('./imported-models-test.mjs')

await import('./dev-yard-test.mjs')
await import('./dev-review-test.mjs')

await import('./tree-asset-slots-test.mjs')

await import('./hero-tree-test.mjs')

await import('./tree-variety-test.mjs')
await import('./ground-variety-test.mjs')
await import('./scenery-lod-test.mjs')
await import('./scenery-hydrology-test.mjs')
await import('./radial-neighborhood-test.mjs')
await import('./asset-audit-test.mjs')
await import('./settlement-variety-test.mjs')
await import('./town-ramp-test.mjs')
await import('./site-mesh-cache-test.mjs')
await import('./site-survey-test.mjs')
await import('./relic-survey-test.mjs')
await import('./mesh-emission-benchmark.mjs')
await import('./terrain-selection-test.mjs')
await import('./ground-ready-test.mjs')
await import('./landmark-variety-test.mjs')

await import('./hud-refresh-test.mjs')

await import('./wildlife-frustum-test.mjs')

await import('./ground-frustum-test.mjs')
await import('./ground-collider-index-test.mjs')

await import('./terrain-frustum-test.mjs')

await import('./station-collision-test.mjs')
