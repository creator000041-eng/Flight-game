// Verify the materials of special biome props, shared seabed vertices and
// imported-atlas memory guard with actual production source, no test hooks.
// --compare-base=HEAD compares exact topology, positions and collisions.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {runInNewContext} from 'node:vm';

const base=process.argv.find(v=>v.startsWith('--compare-base='))?.split('=')[1];
const read=(path,old=false)=>old&&base?execFileSync('git',['show',base+':'+path],{encoding:'utf8',maxBuffer:10e6}):readFileSync(path,'utf8');
const manifest=JSON.parse(read('src/manifest.json'));
function worker(old){
 let message;
 const context={postMessage(result){message=result}};
 runInNewContext(manifest.scenery.map(path=>read('src/'+path+'.js',old&&['world/details','world/ground'].includes(path))).join('\n'),context);
 runInNewContext(`region=()=>testBiome;biomeMix=()=>[testBiome,[testBiome],[1]];
 height=()=>200;waterAt=()=>0;dryFootprint=()=>true;localFeature=()=>null;
 townClearing=()=>false;lumenRange=()=>99999;`,context);
 // Exercise a representative non-Lumen grid, not a cherry-picked object.
 return (k,quality,kind)=>{
  const cfg={quality,density:1+quality,groundDetail:quality,groundTextures:1+quality,groundPlants:1+quality};
  const size=kind==='ground'?60:480,segments=12,tile={x:80,z:70,size,segments,k:'test',epoch:1};
  const m={x0:tile.x*size,z0:tile.z*size,size,segments,heights:new Float32Array((segments+1)**2).fill(200)};
  context.testBiome=k;
  context.onmessage({data:{kind,tile,m,cfg,landing:null,key:tile.k,epoch:1}});
  assert.ok(!message.error,message.error);
  assert.ok(message.vertices.every(Number.isFinite));
  return message;
 }
}
const current=worker(false),original=base?worker(true):null;
let cases=0,vertices=0,taggedVertices=0,colliders=0,previousRaw=0,currentRaw=0,converted=0;
let glass=0,organic=0,plant=0;
function tag(r){return r>=8&&r<50?Math.floor(r):0}
for(let k=0;k<104;k++)for(const kind of ['ground','detail','distant']){
 const a=current(k,1,kind),b=original?original(k,1,kind):null;
 const v=a.vertices;
 if(b){
  assert.equal(v.length,b.vertices.length,'geometry unchanged '+k+'/'+kind);
  assert.equal(JSON.stringify(a.colliders),JSON.stringify(b.colliders),'collision unchanged '+k+'/'+kind);
 }
 for(let i=0;i<v.length;i+=18){
  const t=tag(v[i+3]);
  assert.equal(tag(v[i+9]),t,'whole triangle uses one material');
  assert.equal(tag(v[i+15]),t,'whole triangle uses one material');
  if(t===24)glass+=3;if(t===40)organic+=3;if(t===10)plant+=3;
  for(let n=0;n<3;n++){
   const j=i+n*6;vertices++;
   if(t)taggedVertices++;else currentRaw++;
   if(b){
    const bt=tag(b.vertices[j+3]);
    if(!bt)previousRaw++;
    for(const axis of [0,1,2,4,5])assert.equal(v[j+axis],b.vertices[j+axis],'position/tint unchanged '+k+'/'+kind);
    const red=!bt&&t?v[j+3]-t:v[j+3];
    assert.ok(Math.abs(red-b.vertices[j+3])<=.0011,'base red preserved '+k+'/'+kind);
    if(!bt&&t)converted++;
   }
  }
 }
 colliders+=a.colliders.length;cases++;
}
assert.ok(glass&&organic&&plant,'special biome materials exercised');
if(original){assert.ok(converted>0&&previousRaw>currentRaw);assert.equal(previousRaw-currentRaw,converted);}
console.log('Asset audit sampled coverage:',{cases,vertices,taggedVertices,previousRaw:base?previousRaw:null,currentRaw,converted,colliders,glass,organic,plant,baselineCompared:!!base});

// An exact point reused by either triangle, a neighboring cell or the next
// 64m seabed window must have identical color. Keep the old geometry.
const now=read('src/game/diving.js'),biomes=read('src/world/biomes.js').split('const names=')[0];
const tintSource=now.slice(now.indexOf('function seaFloorTint'),now.indexOf('function drawSeaFloor'));
const ctx={naturalHeight:(x,z)=>-11-Math.sin(x*.016)*5+Math.cos(z*.02)*4};
runInNewContext(biomes+tintSource,ctx);
const pair=[ctx.buildSeaFloor(0,0),ctx.buildSeaFloor(64,64)];
const seen=new Map();let shared=0;for(let t=0;t<pair.length;t++){
 const a=pair[t],shift=t*64;
 for(let i=0;i<a.length;i+=6){
  const p=[a[i]+shift,a[i+1],a[i+2]+shift].join(','),c=a.slice(i+3,i+6).join(',');
  if(seen.has(p)){assert.equal(seen.get(p),c,'seabed shared vertex color');shared++;}
  else seen.set(p,c);
 }
}
if(base){
 const before=read('src/game/diving.js',true);
 const legacy=before.slice(before.indexOf('function drawSeaFloor'),before.indexOf('// Journal'));
 const oldctx={...ctx,swim:{},pos:[0,-5,0],swimMeshKey:'',swimMesh:null,gl:{uniform1f(){},deleteBuffer(){}},u:{groundMaterial:1},
  tri:(a,p,q,r,c)=>a.push(...p,...c,...q,...c,...r,...c),mesh:(a)=>({a}),draw(){}};
 runInNewContext(biomes+legacy+';drawSeaFloor()',oldctx);
 assert.equal(pair[0].length,oldctx.swimMesh.a.length);
 for(let j=0;j<pair[0].length;j+=6)for(let axis=0;axis<3;axis++)assert.equal(pair[0][j+axis],oldctx.swimMesh.a[j+axis]);
}
assert.ok(shared>10000);
console.log('Seabed:',{triangles:pair[0].length/18,shared,geometryCompared:!!base});

// Stub just the WebGL calls and the Image load. Empty model resources must
// not decode/upload a full 1024 RGBA texture or invalidate scene caches.
const loader=read('src/render/imported-models-texture.js');
function atlas(models,hero,source=loader){
 const calls={image:0,full:0,tiny:0,mips:0,clears:0,deletes:0};
 const gl={TEXTURE2:2,TEXTURE0:0,TEXTURE_2D:3,RGBA:4,UNSIGNED_BYTE:5,TEXTURE_MIN_FILTER:6,TEXTURE_MAG_FILTER:7,TEXTURE_WRAP_S:8,TEXTURE_WRAP_T:9,LINEAR:10,CLAMP_TO_EDGE:11,LINEAR_MIPMAP_LINEAR:12,ACTIVE_TEXTURE:13,NO_ERROR:0,createTexture:()=>({}),activeTexture(){},bindTexture(){},texParameteri(){},uniform1i(){},isContextLost:()=>false,getParameter:()=>0,getError:()=>0,
 texImage2D(...a){if(a.length===9)calls.tiny++;else calls.full++},generateMipmap(){calls.mips++},deleteBuffer(){calls.deletes++}};
 class Image{
  constructor(){calls.image++;this.width=this.height=1024;}
  set src(v){this.onload();}
 }
 const context={gl,Image,u:{importedModelAtlas:0},importedModelAtlasWebP:'test',importedModelMeshes:models,heroModelMeshes:hero,
 scenePending:new Map([['work',true]]),sceneDone:[],detailCache:new Map([['a',{b:{}}]]),groundScenery:new Map(),clearGroundScenery(){calls.clears++}};
 runInNewContext(source,context);
 return calls;
}
assert.deepEqual(atlas({},{}),{image:0,full:0,tiny:1,mips:0,clears:0,deletes:0});
for(const [models,hero] of [[{tree:[1]},{}],[{},{tree:[1]}]])
 assert.deepEqual(atlas(models,hero),{image:1,full:1,tiny:1,mips:1,clears:1,deletes:1});
if(base)assert.equal(atlas({}, {},read('src/render/imported-models-texture.js',true)).full,1);
console.log('Empty atlas: 1 pixel fallback; no image/mips or invalidation. Assigned near/hero model uploads preserved.');
