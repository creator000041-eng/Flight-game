// Deterministic checks for the incremental water and atmosphere audit.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const sky=fs.readFileSync('src/render/sky.js','utf8');
const clouds={clamp};
vm.runInNewContext(sky.slice(sky.indexOf('function cloudWeatherProfile'),sky.indexOf('let cloudLastTime')),clouds);
let profiles=0,maxOpacityStep=0;
for(const high of [false,true])for(let k=0;k<100;k++){
 const seed=k/100,choice=((k*31)%100)/100;
 let old=clouds.cloudWeatherProfile(high,seed,choice,0);
 for(let w=1;w<=1000;w++){
  const a=clouds.cloudWeatherProfile(high,seed,choice,w/1000);
  assert.equal(a.kind,old.kind,'Weather must not replace a visible formation');
  assert.ok(a.presence>=old.presence-1.e-8&&a.presence>=0&&a.presence<=1);
  maxOpacityStep=Math.max(maxOpacityStep,a.presence-old.presence);
  if(high)assert.equal(a.presence,old.presence);
  old=a;profiles++;
 }
}
assert.ok(maxOpacityStep<.05);
const mean=(high,w)=>Array.from({length:10000},(_,i)=>clouds.cloudWeatherProfile(high,(i+.5)/10000,.3,w).presence).reduce((a,b)=>a+b,0)/10000;
assert.ok(Math.abs(mean(false,0)-.38)<.002,'Maintain calm cloud coverage');
assert.ok(Math.abs(mean(false,1)-.82)<.002,'Maintain storm cloud coverage');
assert.ok(Math.abs(mean(true,0)-.52)<.002,'Maintain high cloud coverage');

const reflections=fs.readFileSync('src/render/reflections.js','utf8');
const rc={dot};vm.runInNewContext(reflections.slice(reflections.indexOf('function waterPlaneSamples'),reflections.indexOf('const reflectionVS')),rc);
function oldSize(w,h){return [Math.min(256,Math.max(96,Math.round(w*.28))),Math.min(256,Math.max(48,Math.round(h*.28)))];}
const resolutions=[[640,400],[1280,720],[1920,1080],[1080,1920],[2160,972],[480,270]];
for(const [w,h] of resolutions){
 const [a,b]=rc.planarTargetSize(w,h);
 assert.ok(a<=256&&b<=256&&a>=32&&b>=32);
 assert.ok(Math.abs(a/b-w/h)<.14);
}
let oldChanges=0,newChanges=0,lastOld='',lastNew='';
for(let w=730;w<=830;w++){
 const h=Math.round(w*9/16),o=oldSize(w,h).join(),n=rc.planarTargetSize(w,h).join();
 if(lastOld&&o!==lastOld)oldChanges++;
 if(lastNew&&n!==lastNew)newChanges++;
 lastOld=o;lastNew=n;
}
assert.ok(newChanges<oldChanges/4);
const hdBefore=oldSize(1920,1080),hdAfter=rc.planarTargetSize(1920,1080);
assert.ok(hdAfter[0]*hdAfter[1]<hdBefore[0]*hdBefore[1]*.60);
const eye=[12000001.125,5.25,-16000000.375],mesh={x0:12000000,z0:-16000000};
const relative=rc.reflectionOrigin(mesh,eye);
assert.equal(relative[0],-1.125);assert.equal(relative[1],-5.25);assert.equal(relative[2],.375);
const beforeFloat=Math.fround(Math.fround(mesh.x0+.375)-Math.fround(eye[0]));
const afterFloat=Math.fround(.375+relative[0]);
assert.equal(afterFloat,-.75);assert.notEqual(beforeFloat,afterFloat);
const oldZ=Math.fround(Math.fround(mesh.z0+.125)-Math.fround(eye[2]));
assert.notEqual(oldZ,.125+relative[2]);
const view={camera:[10,20,30],forward:[0,.2,Math.sqrt(.96)],time:7};
const originalForward=[0,-.2,Math.sqrt(.96)];
assert.equal(rc.planarFreshness(view,view.camera,originalForward,7),1);
assert.equal(rc.planarFreshness(view,view.camera,originalForward,7.61),0);
assert.equal(rc.planarFreshness(view,[500,20,30],originalForward,7),0);
assert.equal(rc.planarFreshness(view,view.camera,[0,0,-1],7),0);
const slight=rc.planarFreshness(view,[130,20,30],originalForward,7.30);
assert.ok(slight>0&&slight<1);
console.log('Water/atmosphere audit:',{profiles,maxOpacityStep,calmCoverage:mean(false,0),stormCoverage:mean(false,1),hdBefore:[...hdBefore],hdAfter:[...hdAfter],oldTargetChanges:oldChanges,newTargetChanges:newChanges});
