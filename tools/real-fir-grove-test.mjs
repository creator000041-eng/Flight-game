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
 const make=(x,z,k,t,enabled)=>{const a=[];woodlandTree(a,x,300,z,18,k,12345,t,enabled);return a};
 const isFir=a=>a.some((v,i)=>i%6===3&&v>=13&&v<14);
 assert.ok(lumenRealFirGrove(7410,8370));assert.ok(!lumenRealFirGrove(8000,8000));assert.ok(!lumenRealFirGrove(7000,8000));
 for(const t of [-1,0,1,2,3]){
  const a=make(7410,8370,11,t,true),b=make(7410,8370,11,t,false);
  assert.ok(a.every(Number.isFinite));
  if(t<0){assert.deepEqual(a,b);continue;}
  assert.equal(a.length/18,t>=2?180:48);
  assert.ok(isFir(a));assert.ok(!isFir(b));assert.deepEqual(a,make(7410,8370,11,t,true));
  for(let i=0;i<a.length;i+=18)if(a[i+3]>=13&&a[i+3]<14){
   const uv=[0,6,12].map(j=>[Math.floor(a[i+j+4]-2),Math.floor(a[i+j+5]-2)]);
   assert.equal(new Set(uv.map(v=>v.join(','))).size,3);
   assert.ok(uv.flat().every(v=>v>=0&&v<=1024));
  }
  assert.deepEqual(make(8000,8000,11,t,true),make(8000,8000,11,t,false));
  assert.deepEqual(make(7410,8370,67,t,true),make(7410,8370,67,t,false));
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
let oldTriangles=0,newTriangles=0,colliders=0,changedGround=0,changedFlight=0;
for(const c of cases){
 const old=scenery({...c,cfg:{...cfg,firAsset:false}}),now=scenery({...c,cfg:{...cfg,firAsset:true}});
 assert.equal(JSON.stringify(now.colliders),JSON.stringify(old.colliders));colliders+=now.colliders.length;
 oldTriangles+=old.vertices.length/18;newTriangles+=now.vertices.length/18;
 let newTags=0;for(let i=3;i<now.vertices.length;i+=18)if(now.vertices[i]>=13&&now.vertices[i]<14)newTags++;
 if(newTags)c.kind==='ground'?changedGround++:changedFlight++;
 else assert.deepEqual(now.vertices,old.vertices,'Outside grove or non-pine should be unchanged');
 const a=scenery({...c,cfg:{...cfg,quality:0,firAsset:false}}),b=scenery({...c,cfg:{...cfg,quality:0,firAsset:true}});
 assert.deepEqual(a.vertices,b.vertices,'Low quality remains unchanged');
}
assert.ok(changedGround>0&&changedFlight>0);
const atlas=Buffer.from(fs.readFileSync('src/render/real-fir-atlas-data.js','utf8').match(/realFirAtlasWebP="([^"]+)"/)[1],'base64');
assert.equal(atlas.toString('ascii',0,4),'RIFF');assert.equal(atlas.toString('ascii',8,12),'WEBP');assert.ok(atlas.length<350000);
console.log('Real fir grove:',{testedTiles:cases.length,changedGround,changedFlight,identicalColliders:colliders,oldTriangles,newTriangles,atlasBytes:atlas.length});
