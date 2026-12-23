import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const game=fs.readFileSync('dist/game.js','utf8')
const prefix='const WORKER_CODE=',line=game.split('\n').find(s=>s.startsWith(prefix))
const ctx={postMessage(){}}
vm.runInNewContext(JSON.parse(line.slice(prefix.length,-1))+';result={lumenBed,lumenSample,lumenForestCover,lumenTreeSpecies,townSite,townCandidate,noise,smooth}',ctx)
const {lumenBed,lumenSample,lumenForestCover,lumenTreeSpecies,townSite,townCandidate,noise,smooth}=ctx.result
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
