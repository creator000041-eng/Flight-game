import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const game=fs.readFileSync('dist/game.js','utf8');
function worker(name){
 const prefix='const '+name+'_CODE=',line=game.split('\n').find(v=>v.startsWith(prefix));
 let result;const context={postMessage(d){result=d}};
 vm.runInNewContext(JSON.parse(line.slice(prefix.length,-1)),context);
 return data=>{result=null;context.onmessage({data});assert.ok(result&&!result.error,result?.error);return result};
}
const ctx={hash:(a,b)=>{const x=Math.sin(a*12.9898+b*78.233)*43758.5453;return x-Math.floor(x)},tri:(a,p,q,r,c)=>{for(const t of [p,q,r])a.push(...t,...c)},assert,console};
vm.runInNewContext(fs.readFileSync('src/world/real-fir-asset.js','utf8')+'\n'+fs.readFileSync('src/world/trees.js','utf8')+`
 for(const t of [0,1,2,3]){
  const a=[],b=[];emitRealFir(a,0,300,0,18,1,1,.5,1,t);emitRealFir(b,0,300,0,18,1,1,.5,1,t);
  assert.deepEqual(a,b);assert.ok(a.every(Number.isFinite));
  assert.equal(a.length/18,t>=2?180:48);
  assert.ok(a.some((v,i)=>i%6===3&&v>=13&&v<14));
  for(let i=0;i<a.length;i+=18)if(a[i+3]>=13&&a[i+3]<14){
   const uv=[0,6,12].map(j=>[Math.floor(a[i+j+4]-2),Math.floor(a[i+j+5]-2)]);
   assert.equal(new Set(uv.map(v=>v.join(','))).size,3);
   assert.ok(uv.flat().every(v=>v>=0&&v<=1024));
  }
 }

`,ctx);
const cfg={density:2,quality:1,groundDetail:1,groundTextures:2,groundPlants:2};
const terrain=worker('WORKER'),scenery=worker('SCENERY');
const cases=[];
for(const [x,z] of [[122,138],[123,139],[124,140],[125,139],[128,130],[118,132],[133,133]]){
 const tile={x,z,k:x+','+z,size:60,segments:24,epoch:1};
 const m=terrain(tile);m.heights=Float32Array.from({length:(tile.segments+1)**2},(_,i)=>m.vertices[i*6+1]);Object.assign(m,{segments:tile.segments,size:tile.size});
 cases.push({tile,m,key:tile.k,epoch:2,landing:null,kind:'ground'});
}
for(const [x,z] of [[15,17],[15,16],[14,17],[16,16],[16,17]])cases.push({tile:{x,z,k:x+','+z,size:480,segments:40,epoch:1},key:x+','+z,epoch:2,landing:null,kind:'detail'});
let colliders=0;
for(const c of cases){
 const old=scenery({...c,cfg:{...cfg,firAsset:false}}),now=scenery({...c,cfg:{...cfg,firAsset:true}});
 assert.equal(JSON.stringify(now.colliders),JSON.stringify(old.colliders));colliders+=now.colliders.length;
 assert.deepEqual(now.vertices,old.vertices,'Former test grove has no special tree geometry');
 for(let i=3;i<now.vertices.length;i+=18)assert.ok(now.vertices[i]<13||now.vertices[i]>=14,'No prototype foliage in the world');
 const a=scenery({...c,cfg:{...cfg,quality:0,firAsset:false}}),b=scenery({...c,cfg:{...cfg,quality:0,firAsset:true}});
 assert.deepEqual(a.vertices,b.vertices,'Low quality remains unchanged');
}
assert.ok(colliders>0);
const atlas=Buffer.from(fs.readFileSync('src/render/real-fir-atlas-data.js','utf8').match(/realFirAtlasWebP="([^"]+)"/)[1],'base64');
assert.equal(atlas.toString('ascii',0,4),'RIFF');assert.equal(atlas.toString('ascii',8,12),'WEBP');assert.ok(atlas.length<350000);
console.log('Real fir yard reference:',{testedTiles:cases.length,worldPrototypeTriangles:0,identicalColliders:colliders,atlasBytes:atlas.length});
