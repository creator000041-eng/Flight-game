import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
// All 15 catalogue families get four growth forms at every LOD, including
// the authored fir. Use the actual game's deterministic integer hash.
const hash=(x,z)=>{let n=Math.imul(x|0,374761393)+Math.imul(z|0,668265263)+83|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296};
const c={assert,hash,tri:(arr,a,b,d,col)=>{for(const p of [a,b,d])arr.push(...p,...col)}};
const read=p=>fs.readFileSync(p,'utf8');
vm.runInNewContext(read('src/world/real-fir-asset.js')+'\n'+read('src/world/trees.js')+`
 const maxima=[15,48,50,220,480],forms=new Set(woodlandGrowthForms.map(f=>f.name));
 let tests=0;
 for(const slot of treeAssetSlots){
  const chosen=new Map();
  for(let seed=0;seed<2000&&chosen.size<4;seed++){
   const fir=woodlandIsFir(slot.biome,hash(seed,273));
   if(treeAssetSlot(slot.biome,fir,!!slot.real)!==slot.id)continue;
   const g=woodlandGrowth(slot.biome,seed,fir,slot.real);
   if(!chosen.has(g.name))chosen.set(g.name,seed);
  }
  assert.deepEqual(new Set(chosen.keys()),forms,slot.id+' growth profiles');
  const envelope=new Set();
  for(let tier=-1;tier<=3;tier++){
   let count=0;
   for(const [name,seed] of chosen){
    const x=slot.real?7410:100,z=slot.real?8370:100,y=135,h=18;
    const a=[],b=[];
    const make=arr=>{
     if(slot.real&&tier>=0){
      const rand=i=>hash(seed,i+271),g=woodlandGrowth(slot.biome,seed,true,true),d=woodlandDimensions(woodlandStyle(slot.biome),rand,g);
      emitRealFir(arr,x,y,z,h,d.width,d.height,6.2831853*rand(1),(.86+.23*rand(3))*(.5+.5*g.light),tier);
     }else woodlandTree(arr,x,y,z,h,slot.biome,seed,tier,false);
    };make(a);make(b);
    assert.deepEqual(a,b);assert.ok(a.length>0&&a.every(Number.isFinite),slot.id);
    assert.equal(a.length%18,0);
    assert.ok(a.length/18<=maxima[tier+1],slot.id+' budget '+tier);
    if(count)assert.equal(a.length,count,slot.id+' stable topology '+tier);count=a.length;
    let radius=0,peak=-Infinity;
    for(let i=0;i<a.length;i+=6){
     const tag=a[i+3];if(tag>=10&&tag<14){radius=Math.max(radius,Math.hypot(a[i]-x,a[i+2]-z));peak=Math.max(peak,a[i+1]-y);}
     if(tier<2&&tag>=12&&tag<13)assert.fail('flight/distant procedural alpha card');
    }
    assert.ok(radius>0&&Number.isFinite(peak));
    if(tier===2)envelope.add(radius.toFixed(2)+':'+peak.toFixed(2));
    tests++;
   }
  }
  assert.equal(envelope.size,4,slot.id+' distinct crown envelopes');
 }
 assert.equal(tests,300);
`,c);
console.log('Tree variety: 15 families × four profiles × five LODs; deterministic envelopes, geometry budgets and packed material tags passed.');
