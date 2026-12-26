import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(p,'utf8');
const game=read('dist/game.js');
const parts=['src/world/imported-models-data.js','src/world/imported-models.js','src/world/real-fir-asset.js','src/world/trees.js'].map(read).join('\n');
const yard=read('tools/dev-asset-yard.js').split('let devYardPage=')[0];
const sets=read('src/world/details.js').match(/const detailTreeBiomes=new Set\(\[[^\]]+\]\)/)[0]+';'+read('src/render/ground-streaming.js').match(/const evergreen=new Set\(\[[^\]]+\]\),broadleaf=new Set\(\[[^\]]+\]\)/)[0]+';';
const ctx={assert,Math,hash:(a,b)=>{const x=Math.sin(a*12.9898+b*78.233)*43758.5453;return x-Math.floor(x)},tri:(a,p,q,r,c)=>{for(const t of [p,q,r])a.push(...t,...c)}};
vm.runInNewContext(parts+'\n'+sets+'\n'+yard+`
 const families=new Set();
 for(const k of new Set([...detailTreeBiomes,...evergreen,...broadleaf,11,25,67]))
  for(const choice of [0,.999])families.add(treeAssetSlot(k,woodlandIsFir(k,choice)));
 families.add(treeAssetSlot(11,true,true));
 assert.deepEqual([...families].sort(),treeAssetSlots.map(s=>s.id).sort(),'All actual tree families have named slots');
 assert.equal(families.size,15);
 for(const id of Object.keys(importedModelMeshes))if(id.startsWith('tree-'))delete importedModelMeshes[id];
 const source=importedModelMeshes['sapling-lod']||Object.values(importedModelMeshes)[0];assert.ok(source);const example=source.slice(0,150);
 const models={'tree-fir':example,'tree-fir-near':Array.from({length:60*15},()=>0),'tree-fir-flight':example};
 assert.equal(treeReplacementModel('tree-fir',2,models),'tree-fir-near');
 assert.equal(treeReplacementModel('tree-fir',1,models),'tree-fir-flight');
 assert.equal(treeReplacementModel('tree-fir',-1,models),null);
 assert.equal(treeReplacementModel('tree-aspen',2,models),null);
 assert.equal(treeReplacementModel('tree-real-fir',2,models),null);
 assert.equal(treeReplacementModel('tree-fir',1,{'tree-fir':Array(60*15).fill(0)}),null);
 assert.equal(treeReplacementModel('tree-fir',2,{'tree-fir':Array(513*15).fill(0)}),null);
 const ids=[];
 for(let p=0;p<3;p++){
  const page=devTreeCatalogLayout(models,p,2);
  assert.equal(page.pages,3);assert.equal(page.slots.length,10);
  for(let i=0;i<10;i+=2){
   const left=page.slots[i],right=page.slots[i+1];
   assert.equal(left.kind,'original');assert.equal(right.kind,'replacement');
   assert.equal(left.id,right.id);assert.equal(left.z,right.z);assert.ok(left.x<right.x);
   ids.push(left.id);
   for(const tier of [1,2]){
    const specimen=devOriginalTree({...left,tier});
    assert.ok(specimen.arr.length>0&&specimen.arr.every(Number.isFinite));
    assert.ok(specimen.height>0);
   }
  }
 }
 assert.equal(new Set(ids).size,15);
 const near=devTreeCatalogLayout(models,0,2).slots[1],flight=devTreeCatalogLayout(models,0,1).slots[1];
 assert.equal(near.model,'tree-fir-near');assert.equal(flight.model,'tree-fir-flight');
 const old=[],newTree=[],low=[],missing=[],real=[];
 importedModelMeshes['tree-fir']=example;
 woodlandTree(old,100,200,100,18,11,12345,2,false,false);
 woodlandTree(newTree,100,200,100,18,11,12345,2,false,true);
 assert.ok(newTree.some((v,i)=>i%6===3&&v>=28&&v<29));assert.equal(newTree.length/18,example.length/15);
 woodlandTree(low,100,200,100,18,11,12345,-1,false,true);
 const lowOld=[];woodlandTree(lowOld,100,200,100,18,11,12345,-1,false,false);assert.deepEqual(low,lowOld);
 woodlandTree(missing,100,200,100,18,67,12345,2,false,true);
 const missingOld=[];woodlandTree(missingOld,100,200,100,18,67,12345,2,false,false);assert.deepEqual(missing,missingOld);
 woodlandTree(real,7410,200,8370,18,11,12345,2,true,true);
 assert.ok(real.some((v,i)=>i%6===3&&v>=13&&v<14));assert.ok(!real.some((v,i)=>i%6===3&&v>=28&&v<29));
 `,ctx);
function worker(name,replace=false){
 const prefix='const '+name+'_CODE=',line=game.split('\n').find(v=>v.startsWith(prefix));
 let code=JSON.parse(line.slice(prefix.length,-1));
 code=code.replace('const importedPreviewModels=',"for(const id of Object.keys(importedModelMeshes))if(id.startsWith('tree-'))delete importedModelMeshes[id];\n"+(replace?"importedModelMeshes['tree-fir']=(importedModelMeshes['sapling-lod']||Object.values(importedModelMeshes)[0]).slice(0,150);\n":'')+'const importedPreviewModels=');
 let result;const context={postMessage(d){result=d}};
 vm.runInNewContext(code,context);return data=>{result=null;context.onmessage({data});assert.ok(result&&!result.error,result?.error);return result};
}
const terrain=worker('WORKER'),original=worker('SCENERY'),replaced=worker('SCENERY',true);
const cfg={density:2,quality:1,groundDetail:1,groundTextures:2,groundPlants:2,firAsset:true,importedAsset:true};
const cases=[];
for(const [x,z] of [[128,130],[118,132],[133,133],[130,134],[123,139],[124,140]]){
 const tile={x,z,k:x+','+z,size:60,segments:24,epoch:1};
 const m=terrain(tile);m.heights=Float32Array.from({length:(tile.segments+1)**2},(_,i)=>m.vertices[i*6+1]);Object.assign(m,{segments:tile.segments,size:tile.size});
 cases.push({tile,m,key:tile.k,epoch:2,landing:null,kind:'ground'});
}
for(const [x,z] of [[16,16],[16,17],[17,16],[15,17],[15,16]])cases.push({tile:{x,z,k:x+','+z,size:480,segments:40,epoch:1},key:x+','+z,epoch:2,landing:null,kind:'detail'});
let ground=0,flight=0,colliders=0;
for(const c of cases){
 const a=original({...c,cfg}),b=replaced({...c,cfg});
 assert.equal(JSON.stringify(a.colliders),JSON.stringify(b.colliders));colliders+=a.colliders.length;
 if(a.vertices.length!==b.vertices.length||a.vertices.some((v,i)=>v!==b.vertices[i]))c.kind==='ground'?ground++:flight++;
 for(const x of [{...cfg,importedAsset:false},{...cfg,quality:0}])
  assert.deepEqual(Buffer.from(original({...c,cfg:x}).vertices.buffer),Buffer.from(replaced({...c,cfg:x}).vertices.buffer));
}
assert.ok(ground>0&&flight>0);
console.log('Tree asset slots:',{families:15,groundTilesChanged:ground,flightTilesChanged:flight,identicalColliders:colliders});
