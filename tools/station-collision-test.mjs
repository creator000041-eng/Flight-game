import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const base=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
const read=(path,ref)=>ref?execFileSync('git',['show',ref+':'+path],{encoding:'utf8',maxBuffer:10e6}):fs.readFileSync(path,'utf8');
function setup(ref){
 const bundle=read('dist/game.js',ref),prefix='const WORKER_CODE=';
 const worker=JSON.parse(bundle.split('\n').find(l=>l.startsWith(prefix)).slice(prefix.length,-1));
 const ctx=vm.createContext({assert,Math});
 vm.runInContext(worker+'\nconst expedition={stats:{gorgeBest:0}},progress={badges:{},engine:0,steer:0},SHIP_LEVEL_MAX=5;\n'+['routes','operations','sites','structures'].map(n=>read('src/campaign/'+n+'.js',ref)).join('\n')+`
 // Fixed inputs avoid timing PRNG generation. Include exact signs,
 // overhead spans, hidden gates, underwater boxes and landing padding.
 const stationPoints=[],featurePoints=[],trailPoints=[],motionPoints=[];
 for(const [i,s] of stationList.entries()){
  for(let j=0;j<1200;j++){
   const X=(hash(i+j*3,17)-.5)*(s.trail?1380:560),Z=(hash(i-j*5,31)-.5)*470;
   const pad=[0,.05,.32,.42,3,12,12.01,25,-.1][j%9],bottom=j%5===0?-Infinity:s.y+(hash(i*7,j+11)-.5)*70;
   stationPoints.push([s.x+X,s.z+Z,bottom,pad,j%4]);
  }
  const near=[[-30,36,1.4,1.3,16,0],[28,41,7,4,6,0],[-54,34,2,1.5,3,0],[-12,44,7,5,8,0],[10,41,2,1,2,0],[-34,32,5,2.8,3,0],[-36,37,1.5,4,1,0],[36,36,1.6,1.3,2,0],[41,40,3,3,3,0],[-20,-32,1.75,1.75,7.55,0],[20,-32,1.75,1.75,7.55,0],[0,-33,4.2,1.65,6.1,0],[0,-33,3,3.6,7,0],[100,-30,.4,.4,8,0]];
  if(s.trail){
   const [x,y,z]=s.trail.at(-1);near.push([x,z+10,5,4,6,y]);
   for(const [x,y,z] of s.signs)near.push([x,z,.26,.26,2.3,y]);
   for(let j=0;j<2600;j++){
    const k=1+j%(s.trail.length-1),a=s.trail[k-1],b=s.trail[k],t=hash(i,j);
    trailPoints.push([s,a[0]+(b[0]-a[0])*t+(hash(i+j,1)-.5)*70,a[2]+(b[2]-a[2])*t+(hash(i-j,2)-.5)*70]);
   }
   for(const p of s.trail)trailPoints.push([s,p[0],p[2]]);
   for(let j=1;j<s.trail.length;j++){
    const a=s.trail[j-1],b=s.trail[j],dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz),n=Math.ceil(length/.18);
    for(let k=0;k<=n;k++){const t=k/n,x=a[0]+dx*t,z=a[2]+dz*t;motionPoints.push([s,x,z,dx/length,dz/length]);}
   }
  }
  for(const b of s.features||[])near.push([b.x,b.z,b.w,b.d,b.h,b.y]);
  for(const [x,z,w,d,h,y] of near)for(const pad of [.05,.42,3,12,12.01])for(const off of [-.000001,0,.000001]){
   stationPoints.push([s.x+x+w+pad+off,s.z+z,s.y+y+h+off,pad,0],[s.x+x,s.z+z+d+pad+off,s.y+y,pad,3]);
  }
  if(s.features)for(const b of s.features)for(const pad of [.05,.32,.42,3,12,12.01])for(const off of [-.000001,0,.000001]){
   for(let state=0;state<4;state++)featurePoints.push([s,b.x+b.w+pad+off,b.z,s.y+b.y+b.h+off,pad,!!b.wet,state],[s,b.x,b.z+b.d+pad+off,s.y+b.y+off,pad,!!b.wet,state]);
  }
 }
 // State changes are explicit rather than frozen into the static index.
 const states=[{index:0,step:0},{index:26,step:1},{index:34,step:1},{index:40,step:0}];
 function collisionRecords(){
  const result=new Uint8Array(stationPoints.length+featurePoints.length);let n=0;
  for(const [x,z,bottom,pad,state] of stationPoints){routeState.index=states[state].index;routeState.step=states[state].step;result[n++]=+stationBlocked(x,z,bottom,pad);}
  for(const [s,x,z,bottom,pad,wet,state] of featurePoints){routeState.index=states[state].index;routeState.step=states[state].step;result[n++]=+featureHit(s,x,z,bottom,pad,wet);}
  return result;
 }
 function trailRecords(){
  const result=new Float64Array(trailPoints.length*3);let n=0;
  for(const [s,x,z] of trailPoints){const v=trailProfile(s,x,z);result[n++]=v.distance;result[n++]=v.y;result[n++]=v.leg;}
  return result;
 }
 function motionRecords(){
  const result=new Float64Array(motionPoints.length*5);let n=0;routeState.index=30;routeState.step=2;
  for(const [s,x,z,dx,dz] of motionPoints){
   result[n++]=+stationBlocked(s.x+x,s.z+z);
   result[n++]=+stationBlocked(s.x+x+dx*.65,s.z+z+dz*.65);
   const p=trailProfile(s,x,z);result[n++]=p.distance;result[n++]=p.y;result[n++]=p.leg;
  }
  return result;
 }
 function queryMetadata(){return [stationPoints.length,featurePoints.length,trailPoints.length,motionPoints.length]}
 `,ctx);
 return ctx;
}
const current=setup(),old=base?setup(base):null;
const get=(c,src)=>vm.runInContext(src,c);
function result(c){
 const collision=get(c,'collisionRecords()'),trail=get(c,'trailRecords()'),motion=get(c,'motionRecords()');
 return {collision:Buffer.from(collision.buffer),trail:Buffer.from(trail.buffer),motion:Buffer.from(motion.buffer),hits:collision.reduce((s,v)=>s+v,0),counts:Array.from(get(c,'queryMetadata()'))};
}
const a=result(current);
if(old)assert.deepEqual(a,result(old));
assert.ok(a.hits>1000&&a.counts[0]>20000&&a.counts[1]>10000);
const sha=createHash('sha256').update(a.collision).update(a.trail).update(a.motion).digest('hex');
assert.equal(sha,'695b86cbf7d7d71ca6b666d906e465998279a31f4138928ed48f54f2a0b5ac97');
console.log('Exact station hit, dynamic gate and trail profiles:',{counts:a.counts,hits:a.hits,sha});
if(old&&!process.argv.includes('--counts-only')){
 const timing={before:[],after:[]};
 function bench(c){const m={};for(const k of ['collision','trail','motion']){const cpu=process.cpuUsage(),t=performance.now();get(c,k+'Records()');const d=process.cpuUsage(cpu);m[k]={cpu:(d.user+d.system)/1000,wall:performance.now()-t};}return m;}
 for(let i=0;i<7;i++)for(const [k,c] of i%2===0?[['before',old],['after',current]]:[['after',current],['before',old]])timing[k].push(bench(c));
 const med=a=>a.sort((a,b)=>a-b)[3];
 console.log('Paired query benchmark:',Object.fromEntries(Object.entries(timing).map(([k,v])=>[k,Object.fromEntries(['collision','trail','motion'].map(i=>[i,{cpu:med(v.map(x=>x[i].cpu)),wall:med(v.map(x=>x[i].wall))}]))])));
}
