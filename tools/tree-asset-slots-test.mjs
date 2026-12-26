import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(p,'utf8');
const game=read('dist/game.js');
const parts=['src/world/imported-models-data.js','src/world/imported-models.js','src/world/trees.js'].map(read).join('\n');
const yard=read('tools/dev-asset-yard.js').split('let devYardPage=')[0];
const sets=read('src/world/details.js').match(/const detailTreeBiomes=new Set\(\[[^\]]+\]\)/)[0]+';'+read('src/render/ground-streaming.js').match(/const evergreen=new Set\(\[[^\]]+\]\),broadleaf=new Set\(\[[^\]]+\]\)/)[0]+';';
const ctx={assert,Math,hash:(a,b)=>{const x=Math.sin(a*12.9898+b*78.233)*43758.5453;return x-Math.floor(x)},tri:(a,p,q,r,c)=>{for(const t of [p,q,r])a.push(...t,...c)}};
vm.runInNewContext(parts+'\n'+sets+'\n'+yard+`
 const families=new Set();
 for(const k of new Set([...detailTreeBiomes,...evergreen,...broadleaf,11,25,67]))
  for(const choice of [0,.999])families.add(treeAssetSlot(k,woodlandIsFir(k,choice)));
 assert.deepEqual([...families].sort(),treeAssetSlots.map(s=>s.id).sort(),'All actual tree families have named slots');
 assert.equal(families.size,14);
 for(const id of Object.keys(importedModelMeshes))if(id.startsWith('tree-'))delete importedModelMeshes[id];
 const example=[-5000,0,0,10,20,5000,0,0,100,20,5000,10000,0,100,200,-5000,0,0,10,20,5000,10000,0,100,200,-5000,10000,0,10,200];
 const models={'tree-fir':example,'tree-fir-near':Array.from({length:60*15},()=>0),'tree-fir-flight':example};
 assert.equal(treeReplacementModel('tree-fir',2,models),'tree-fir-near');
 assert.equal(treeReplacementModel('tree-fir',1,models),'tree-fir-flight');
 assert.equal(treeReplacementModel('tree-fir',-1,models),null);
 assert.equal(treeReplacementModel('tree-aspen',2,models),null);
 assert.equal(treeReplacementModel('tree-unknown',2,models),null);
 assert.equal(treeReplacementModel('tree-fir',1,{'tree-fir':Array(60*15).fill(0)}),null);
 assert.equal(treeReplacementModel('tree-fir',2,{'tree-fir':Array(513*15).fill(0)}),null);
 const ids=new Set();
 for(let p=0;p<6;p++){
  const page=devYardLayout({},p,2);
  assert.equal(page.pages,6);
  for(const entry of page.slots)ids.add(entry.id+':'+entry.form);
 }
 assert.equal(ids.size,56);
 const old=[],newTree=[],low=[],missing=[];
 importedModelMeshes['tree-fir']=example;
 woodlandTree(old,100,200,100,18,11,12345,2,false);
 woodlandTree(newTree,100,200,100,18,11,12345,2,true);
 assert.ok(newTree.some((v,i)=>i%6===3&&v>=28&&v<29));assert.equal(newTree.length/18,example.length/15);
 woodlandTree(low,100,200,100,18,11,12345,-1,true);
 const lowOld=[];woodlandTree(lowOld,100,200,100,18,11,12345,-1,false);assert.deepEqual(low,lowOld);
 woodlandTree(missing,100,200,100,18,67,12345,2,true);
 const missingOld=[];woodlandTree(missingOld,100,200,100,18,67,12345,2,false);assert.deepEqual(missing,missingOld);
 `,ctx);
function worker(name,replace=false){
 const prefix='const '+name+'_CODE=',line=game.split('\n').find(v=>v.startsWith(prefix));
 let code=JSON.parse(line.slice(prefix.length,-1));
 code=code.replace('function emitImportedModel(', "for(const id of Object.keys(importedModelMeshes))delete importedModelMeshes[id];\n"+(replace?"importedModelMeshes['tree-fir']=[-5000,0,0,10,20,5000,0,0,100,20,5000,10000,0,100,200,-5000,0,0,10,20,5000,10000,0,100,200,-5000,10000,0,10,200];\n":'')+'function emitImportedModel(');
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
console.log('Tree asset slots:',{families:14,groundTilesChanged:ground,flightTilesChanged:flight,identicalColliders:colliders});
