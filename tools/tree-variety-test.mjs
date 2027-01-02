import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
// All 14 gameplay families get four growth forms at every LOD. Use the actual game's deterministic integer hash.
const hash=(x,z)=>{let n=Math.imul(x|0,374761393)+Math.imul(z|0,668265263)+83|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296};
const c={assert,hash,tri:(arr,a,b,d,col)=>{for(const p of [a,b,d])arr.push(...p,...col)}};
const read=p=>fs.readFileSync(p,'utf8');
vm.runInNewContext(read('src/world/trees.js')+`
 const maxima=[15,48,50,220,480],forms=new Set(woodlandGrowthForms.map(f=>f.name));
 let tests=0;
 for(const slot of treeAssetSlots){
  const chosen=new Map();
  for(let seed=0;seed<2000&&chosen.size<4;seed++){
   const fir=woodlandIsFir(slot.biome,hash(seed,273));
   if(treeAssetSlot(slot.biome,fir)!==slot.id)continue;
   const g=woodlandGrowth(slot.biome,seed,fir);
   if(!chosen.has(g.name))chosen.set(g.name,seed);
  }
  assert.deepEqual(new Set(chosen.keys()),forms,slot.id+' growth profiles');
  const envelope=new Set();
  for(let tier=-1;tier<=3;tier++){
   let count=0;
   for(const [name,seed] of chosen){
    const x=100,z=100,y=135,h=18;
    const a=[],b=[];
    woodlandTree(a,x,y,z,h,slot.biome,seed,tier,false);
    woodlandTree(b,x,y,z,h,slot.biome,seed,tier,false);
    assert.deepEqual(a,b);assert.ok(a.length>0&&a.every(Number.isFinite),slot.id);
    assert.equal(a.length%18,0);
    assert.ok(a.length/18<=maxima[tier+1],slot.id+' budget '+tier);
    if(count)assert.equal(a.length,count,slot.id+' stable topology '+tier);count=a.length;
    let radius=0,peak=-Infinity,trunk=-Infinity,gradient=false;
    for(let i=0;i<a.length;i+=6){
     const tag=a[i+3];if(tag>=10&&tag<14){radius=Math.max(radius,Math.hypot(a[i]-x,a[i+2]-z));peak=Math.max(peak,a[i+1]-y);}
     if(tag>=8&&tag<9)trunk=Math.max(trunk,a[i+1]-y);
     if(i%18===0&&tag>=10&&tag<11&&a[i+13]>a[i+1]&&a[i+16]!==a[i+4])gradient=true;
     if(tier<2&&tag>=12&&tag<13)assert.fail('flight/distant procedural alpha card');
    }
    assert.ok(radius>0&&Number.isFinite(peak));
    if(woodlandIsFir(slot.biome,hash(seed,273))){
     assert.ok(peak>trunk,slot.id+' leader above trunk at tier '+tier);
     assert.ok(gradient,slot.id+' foliage gradient');
    }
    if(tier===2)envelope.add(radius.toFixed(2)+':'+peak.toFixed(2));
    tests++;
   }
  }
  assert.equal(envelope.size,4,slot.id+' distinct crown envelopes');
 }
 assert.equal(tests,280);
`,c);
console.log('Tree variety: 14 families × four profiles × five LODs; deterministic envelopes, geometry budgets and packed material tags passed.');
