// Verify the actual renderer's frustum/cache/request rules without a GPU.
// Scenario counts are not hardware FPS measurements.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const read=p=>fs.readFileSync(p,'utf8')
const scenery=read('src/render/scenery.js'),stream=read('src/render/ground-streaming.js'),ground=read('src/world/ground.js')
const sources=[scenery.slice(0,scenery.indexOf('function drawDetails(')),
 stream.slice(stream.indexOf('function sceneWorkAvailable('),stream.indexOf('let fallbackTick=')),
 stream.slice(stream.indexOf('function flightSceneStillUseful('),stream.indexOf('function flushScenery(')),
 stream.slice(stream.indexOf('function pruneSceneryCache('),stream.indexOf('function pruneFlightScenery(')),
 ground.slice(ground.indexOf('function sceneBounds('),ground.indexOf('const coverStyles='))]
const ctx=vm.createContext({assert,DETAIL:480})
const res=vm.runInContext(sources.join('\n')+`
 const settings={quality:1,density:2,near:2.4,far:1,cutoff:5000,off:10000};
 function lodAreaMultiplier(){return 1;}
 assert.equal(flightSceneRadius(settings,0,1),2400);
 assert.equal(flightSceneRadius(settings,5000,1),1000);
 assert.equal(flightSceneRadius(settings,10000,1),0);
 assert.ok(flightSceneStillUseful({x0:0,z0:0},[0,300,0],settings,0,1));
 assert.ok(!flightSceneStillUseful({x0:10000,z0:10000},[0,300,0],settings,0,1));
 assert.ok(!flightSceneStillUseful({x0:0,z0:0},[0,300,0],settings,10000,1));
 assert.ok(flightSceneStillUseful({x0:10000,z0:10000},[10000,300,10000],settings,0,1),'photo camera center');

 const a=new Float32Array([-2,10,3,.4,.3,.2,7,22,-6,.7,.3,.2,5,19,9,.4,.8,.1]);
 assert.deepEqual(sceneBounds(a,480,-480),[478,10,-486,487,22,-471]);
 assert.equal(sceneBounds(new Float32Array(),0,0),null);
 // Invalid XYZ cannot be used for culling; packed material data is not XYZ.
 for(const bad of [NaN,Infinity,-Infinity])for(const axis of [0,1,2]){
  const v=a.slice();v[6+axis]=bad;assert.equal(sceneBounds(v,480,-480),null);
 }
 assert.equal(sceneBounds(a,Infinity,0),null);
 assert.equal(sceneBounds(new Float32Array(5),0,0),null);
 const zero=new Float32Array([0,-0,0,NaN,0,0,0,0,0,0,0,0]);
 assert.ok(sceneBounds(zero,0,0).every(v=>v===0));

 // Compare grid projections in a steep aerial view with the old ground-plane
 // wedge. Check a dense sample of corners/centers, never reject a box with
 // even one point on-screen; frustum planes conservatively accept overlap.
 const camera=[0,2000,0],cf=[0,-1,0],cr=[1,0,0],cu=[0,0,1],aspect=1.6,focal=1.25;
 const planes=detailFrustum(cf,cr,cu,aspect,focal);
 let downVisible=0,oldMisses=0,downChecked=0,falseRejects=0;
 for(let ix=-8;ix<=8;ix++)for(let iz=-8;iz<=8;iz++){
  const x=ix*480,z=iz*480,b=[x-15,0,z-15,x+495,35,z+495],dx=x+240,dz=z+240,d=Math.hypot(dx,dz);
  const visible=detailBoundsVisible(b,camera,planes);
  const oldVisible=!(d>960&&Math.abs(dx)>960);
  if(visible){downVisible++;if(!oldVisible)oldMisses++;}
  for(let i=0;i<=4;i++)for(let j=0;j<=4;j++)for(let k=0;k<=1;k++){
   const X=b[0]+(b[3]-b[0])*i/4,Y=b[1]+(b[4]-b[1])*k,Z=b[2]+(b[5]-b[2])*j/4;
   const depth=2000-Y;
   if(Math.abs(X)*focal<=depth*aspect&&Math.abs(Z)*focal<=depth){
    downChecked++;if(!visible)falseRejects++;
   }
  }
 }
 assert.ok(downVisible>40&&oldMisses>20&&downChecked>1000&&falseRejects===0);
 // Level flight: exact vertical bounds reject scenery below/behind the
 // frame without discarding any potentially visible branch/crown.
 const forward=detailFrustum([0,0,1],[1,0,0],[0,1,0],1.6,1.25);
 assert.ok(detailBoundsVisible([-50,250,500,50,450,600],[0,350,0],forward));
 assert.ok(!detailBoundsVisible([-50,0,-500,50,30,-400],[0,350,0],forward));
 assert.ok(!detailBoundsVisible([-50,0,100,50,30,200],[0,350,0],forward));
 assert.ok(detailBoundsVisible(null,[0,350,0],forward),'pending/fallback conservatively visible');

 // Cache pressure: resident view plus old, nonvisible tiles. Previous age
 // policy would retain all of these until another 240 ticks.
 const cache=new Map(),oldBytes=72*1048576,removed=[];
 for(let i=0;i<72;i++)cache.set('t'+i,{n:1048576/24,used:i<9?400:300+i%15});
 const pressure=pruneSceneryCache(cache,400,12*1048576,240,m=>removed.push(m));
 assert.equal(pressure.bytes,12*1048576);assert.equal(pressure.removed,60);
 for(let i=0;i<9;i++)assert.ok(cache.has('t'+i),'visible tile retained');
 const over=new Map([['visible',{n:1048576,used:401}],['old',{n:4096,used:80}]]);
 pruneSceneryCache(over,401,1048576,240,()=>{});assert.ok(over.has('visible'));assert.ok(!over.has('old'));

 // Pending requests must not transfer GL buffer references from render
 // selection records. A duplicate should not consume a per-frame slot.
 let siteSurveyPending=null;
 const posts=[],scenePending=new Map(),sceneDone=[],sceneWorker={postMessage(v){posts.push(v);assert.deepEqual(Object.keys(v.tile),['x','z']);}};
 const sceneEpoch=1,tick=8,importedModelAtlasReady=false,landing=null;
 let cfg=settings,fallbackTick=-1;
 assert.equal(requestScene('flight','a',{x:1,z:2,base:{b:'GPU buffer'}},null),true);
 assert.equal(requestScene('flight','a',{x:1,z:2},null),false);
 assert.equal(requestScene('flight','b',{x:2,z:2},null),true);
 assert.equal(requestScene('distant','c',{x:3,z:2},null),true);
 assert.equal(sceneWorkAvailable(),false);
 assert.equal(requestScene('flight','d',{x:4,z:2},null),false);
 assert.equal(posts.length,3);
 scenePending.clear();siteSurveyPending={token:1};
 assert.ok(requestScene('flight','e',{x:5,z:2},null));
 assert.ok(requestScene('flight','f',{x:6,z:2},null));
 assert.equal(sceneWorkAvailable(),false);
 assert.equal(requestScene('flight','g',{x:7,z:2},null),false);
 siteSurveyPending=null;assert.equal(sceneWorkAvailable(),true);
 ({downVisible,oldMisses,downChecked,falseRejects,oldCacheMiB:oldBytes/1048576,newCacheMiB:pressure.bytes/1048576,removed:pressure.removed,requests:posts.length});
`,ctx)
console.log('Scenery view and cache budget:',res)
