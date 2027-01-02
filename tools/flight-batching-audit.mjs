// Count potential instancing groups in actual procedural scenery buffers.
// Grouping by family/form is optimistic: individual seeds also change shape.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const manifest=JSON.parse(fs.readFileSync('src/manifest.json','utf8'));
const ctx=vm.createContext({postMessage:r=>ctx.result=r});
vm.runInContext(manifest.scenery.map(p=>fs.readFileSync('src/'+p+'.js','utf8')).join('\n')+`
const originalTree=woodlandTree;
woodlandTree=function(arr,x,y,z,h,k,seed,tier,imported){
 const first=arr.length;
 originalTree(arr,x,y,z,h,k,seed,tier,imported);
 const fir=woodlandIsFir(k,hash(seed,273));
 recordTree(woodlandGrowth(k,seed,fir),arr.length-first);
};`,ctx);
for(const kind of ['flight','distant']){
 let buffers=0,bytes=0,trees=0,treeBytes=0,groups=0;
 for(let x=14;x<19;x++)for(let z=14;z<19;z++){
  const forms=new Set();
  ctx.recordTree=(form,count)=>{
   if(!count)return;
   trees++;treeBytes+=count*4;
   // woodlandGrowth returns a stable object per family and growth form.
   forms.add(form);
  };
  ctx.onmessage({data:{kind,key:x+','+z,tile:{x,z},epoch:1,landing:null,
   cfg:{quality:1,density:2,groundPlants:2,groundTextures:2,groundDetail:1}}});
  assert.ok(ctx.result&&!ctx.result.error,ctx.result?.error);
  const n=ctx.result.vertices.byteLength;
  bytes+=n;if(n)buffers++;
  groups+=forms.size;
 }
 assert.ok(treeBytes>0&&treeBytes<=bytes);
 console.log({kind,buffers,bytes,trees,treeBytes,groups});
}
