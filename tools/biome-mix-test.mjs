// Regional interior fast path: exact former 25-site blend, site identity,
// boundary/tie behavior, and mixed/region-only native CPU diagnostics.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
const path='src/world/biomes.js',src=fs.readFileSync(path,'utf8'),land=fs.readFileSync('src/world/landforms.js','utf8');
const base=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
function context(source){
 return new Function(source+'\n'+land+`
 // Reference former algorithm, retaining its original order and all weights.
 function reference(x,z,onlyRegion=false){
  if(lumenRange(x,z)<4000)return onlyRegion?1:[1,[1],[1]];
  let X=x/104000+.8*(noise(x/125000+8,z/125000-19)-.5)+.48*(noise(x/34000,z/34000)-.5),Z=z/82000+.8*(noise(x/125000-41,z/125000+37)-.5)+.48*(noise(x/34000+37,z/34000-21)-.5),sites=regionalSites(Math.floor(X),Math.floor(Z)),best=Infinity,main=0,site;
  for(let s of sites){let dx=X-s[0],dz=Z-s[1],d=dx*dx+dz*dz;if(d<best){best=d;main=s[2];site=s;}}
  if(onlyRegion==='site')return site;if(onlyRegion)return main;
  let nd=Math.sqrt(best),cut=(nd+.16)**2,ids=[],ws=[],sum=0;
  for(let s of sites){let dx=X-s[0],dz=Z-s[1],d=dx*dx+dz*dz;if(d>cut)continue;let w=1-smooth(0,.16,Math.sqrt(d)-nd);if(w<=0)continue;let idx=ids.indexOf(s[2]);if(idx<0){ids.push(s[2]);ws.push(w)}else ws[idx]+=w;sum+=w;}
  for(let q=0;q<ws.length;q++)ws[q]/=sum;return [main,ids,ws,site];
 }
 function synthetic(){
  const oldSites=regionalSites,oldNoise=noise;
  noise=()=>.5;
  const a=[.5,.5,17],b=[1.5,.5,12],c=[2.16,.5,17];
  try{regionalSites=()=>[a,b,c];
   return [-1e-10,0,1e-10,.16,-.16,-.5,.5,.9,1.16,1.5].map(dx=>{
    const x=(1+dx)*104000,z=.5*82000;
    return [biomeMix(x,z),reference(x,z),biomeMix(x,z,'site')===reference(x,z,'site')];
   });
  }finally{noise=oldNoise;regionalSites=oldSites;}
 }
 function residency(){
  const first=regionalSites(-12345,56789),again=regionalSites(-12345,56789);
  for(let i=0;i<220;i++)regionalSites(i-800,-i-500);
  const revisit=regionalSites(-12345,56789);
  return {same:first===again,evicted:revisit!==first,exact:JSON.stringify(first)===JSON.stringify(revisit),size:regionSites.size};
 }
 return {biomeMix,reference,synthetic,residency};
 `)()
}
const model=context(src),old=base?context(execFileSync('git',['show',base+':'+path],{encoding:'utf8'})):null;
const samples=[];let single=0,blend=0,maxSites=0,types=new Set(),count=0;
function check(x,z){
 const a=model.biomeMix(x,z),b=model.reference(x,z);
 assert.deepEqual(a,b);assert.equal(a[3],b[3],'same actual nearest site instance');
 assert.equal(model.biomeMix(x,z,true),model.reference(x,z,true));
 assert.equal(model.biomeMix(x,z,'site'),model.reference(x,z,'site'));
 if(old)assert.deepEqual(a,old.biomeMix(x,z));
 types.add(a[0]);maxSites=Math.max(maxSites,a[1].length);
 if(a[1].length===1)single++;else blend++;
 samples.push([x,z]);count++;
}
for(let i=0;i<45000;i++)check((i%300)*5900-850000,Math.floor(i/300)*12900-950000);
// Exact interior, special Lumen transition, high-speed consecutive probes,
// and actual warped boundary bisections to sub-centimetre coordinates.
for(const [x,z] of [[8000,8000],[-39210,21434],[-95000,-12000],[193000,-681000]]){
 for(let i=0;i<1000;i++)check(x+i*3.15,z+i*3.88);
}
let boundaries=0;
for(let z=-270000;z<270000&&boundaries<75;z+=19000)for(let x=-300000;x<300000&&boundaries<75;x+=4500){
 const k=model.biomeMix(x,z,true);
 if(model.biomeMix(x+4500,z,true)===k)continue;
 let l=x,r=x+4500;
 for(let i=0;i<25;i++){const m=(l+r)*.5;if(model.biomeMix(m,z,true)===k)l=m;else r=m;}
 for(const dx of [-10,-.01,0,.01,10])check((l+r)*.5+dx,z);
 boundaries++;
}
let ties=0;
for(const [a,b,identity] of model.synthetic()){assert.deepEqual(a,b);assert.ok(identity);ties++;}
assert.ok(single>25000&&blend>10000&&types.size>=90&&maxSites>=3&&boundaries===75);
const residency=model.residency();assert.deepEqual(residency,{same:true,evicted:true,exact:true,size:192});
const stats={residency,samples:count,single,blend,types:types.size,maxSites,boundaries,ties};
if(old){
 const bench=(m,mode)=>{let sum=0,t=performance.now();for(let i=0;i<6;i++)for(const [x,z] of samples){const r=m.biomeMix(x,z,mode);sum+=mode?r:r[0];}return {time:performance.now()-t,sum}};
 for(const mode of [false,true]){
  const times=[[],[]],models=[old,model];let expected;
  for(let i=0;i<9;i++)for(const k of i%2?[1,0]:[0,1]){const r=bench(models[k],mode);expected??=r.sum;assert.equal(r.sum,expected);times[k].push(r.time);}
  stats[mode?'regionMs':'mixedMs']=times.map(a=>a.sort((a,b)=>a-b)[4]);
 }
}
console.log('Exact biome region/interior blend:',JSON.stringify(stats));
