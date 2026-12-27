import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const game=fs.readFileSync('dist/game.js','utf8');
const fixture=[-5000,0,0,10,20,5000,0,0,100,20,5000,10000,0,100,200,-5000,0,0,10,20,5000,10000,0,100,200,-5000,10000,0,10,200];

function worker(name){
 const prefix='const '+name+'_CODE=',line=game.split('\n').find(v=>v.startsWith(prefix));
 let result;const context={postMessage(d){result=d}};
 const code=JSON.parse(line.slice(prefix.length,-1)).replace('function emitImportedModel(', "for(const id of Object.keys(importedModelMeshes))delete importedModelMeshes[id];\nimportedModelMeshes['yard-test-fixture']="+JSON.stringify(fixture)+";\nfunction emitImportedModel(");
 vm.runInNewContext(code,context);
 return data=>{result=null;context.onmessage({data});assert.ok(result&&!result.error,result?.error);return result};
}
vm.runInNewContext(fs.readFileSync('src/world/imported-models-data.js','utf8')+'\n'+fs.readFileSync('src/world/imported-models.js','utf8')+`
 const verts=[];importedModelMeshes['yard-test-fixture']=${JSON.stringify(fixture)};let model=importedModelMeshes['yard-test-fixture'];
 assert.ok(model&&model.length>0&&model.length%15===0);
 for(let i=0;i<model.length;i+=5){
  assert.ok(model[i+1]>=0&&model[i+1]<=10000);
  assert.ok(model[i+3]>0&&model[i+3]<1024&&model[i+4]>0&&model[i+4]<1024);
 }
 assert.equal(emitImportedModel(verts,'unknown',0,0,0,2,0),false);assert.equal(verts.length,0);
 assert.equal(emitImportedModel(verts,'yard-test-fixture',10,20,30,2,Math.PI/2),true);
 assert.equal(verts.length,model.length/5*6);
 assert.ok(verts.every(Number.isFinite));
 for(let i=0;i<verts.length;i+=6){
  assert.ok(verts[i+1]>=20&&verts[i+1]<=22);
  assert.ok(verts[i+3]>=28&&verts[i+3]<29);
  assert.equal(Math.floor(verts[i+4]-2),model[i/6*5+3]);
  assert.ok(Math.abs(verts[i]-(10-model[i/6*5+2]*.0002))<1e-9);
 }
`,{assert});
const terrain=worker('WORKER'),scenery=worker('SCENERY');
const cfg={density:2,quality:1,groundDetail:1,groundTextures:2,groundPlants:2,firAsset:true};
let n=0,checked=0;
for(const [x,z] of [[122,138],[123,139],[124,140],[125,139],[121,138],[123,138],[122,139],[128,130],[118,132]]) {
 const tile={x,z,k:x+','+z,size:60,segments:24,epoch:1};
 const m=terrain(tile);m.heights=Float32Array.from({length:(tile.segments+1)**2},(_,i)=>m.vertices[i*6+1]);
 Object.assign(m,{segments:tile.segments,size:tile.size});
 const call=(c)=>scenery({tile,m,key:tile.k,epoch:2,landing:null,kind:'ground',cfg:c});
 const off=call({...cfg,importedAsset:false}),on=call({...cfg,importedAsset:true});
 assert.equal(JSON.stringify(on.colliders),JSON.stringify(off.colliders));
 checked+=on.colliders.length;
 assert.deepEqual(on.vertices,off.vertices,'Unassigned test assets are not scattered in the world');
 for(let i=3;i<on.vertices.length;i+=18)assert.ok(on.vertices[i]<28||on.vertices[i]>=29,'No unassigned model material tags');
 assert.deepEqual(call({...cfg,quality:0,importedAsset:true}).vertices,call({...cfg,quality:0,importedAsset:false}).vertices);
 n++;
}
assert.ok(n>0&&checked>0);
const atlas=Buffer.from(fs.readFileSync('src/render/imported-models-atlas-data.js','utf8').match(/importedModelAtlasWebP="([^"]+)"/)[1],'base64');
assert.equal(atlas.toString('ascii',0,4),'RIFF');assert.equal(atlas.toString('ascii',8,12),'WEBP');assert.ok(atlas.length<450001);
console.log('Imported models yard-only:',{testedTiles:n,identicalColliders:checked,unassignedWorldTriangles:0,atlasBytes:atlas.length});
