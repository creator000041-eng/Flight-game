// Exact worker bounds + submission-only ground visibility budget regression.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
const read=(p,base)=>base?execFileSync('git',['show',base+':'+p],{encoding:'utf8'}):fs.readFileSync(p,'utf8');
const paths=JSON.parse(read('src/manifest.json')).scenery;
const worker=vm.createContext({postMessage:g=>worker.reply=g});
vm.runInContext(paths.map(p=>read('src/'+p+'.js')).join('\n'),worker);
const fixtures=[];
for(const [x,z,size] of [[7200,8400,60],[-133800,44500,120],[160000,80000,240],[3650,-19500,480]]){
 const tx=Math.floor(x/size),tz=Math.floor(z/size),segments=12;
 for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
  const tile={x:tx+i,z:tz+j,size,segments,k:'tile:'+fixtures.length};
  const m=worker.buildTerrain(tile.x,tile.z,segments,size);
  const req={kind:'ground',tile,m:{x0:m.x0,z0:m.z0,size,segments,heights:Float32Array.from({length:169},(_,i)=>m.vertices[i*6+1])},cfg:{quality:2,density:3,groundDetail:2,groundTextures:3,groundPlants:3},landing:null,key:tile.k,epoch:1};
  worker.onmessage({data:req});const g=worker.reply;assert.ok(!g.error,g.error);
  if(g.vertices.length){
   const b=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
   for(let k=0;k<g.vertices.length;k+=6)for(let a=0;a<3;a++){
    const val=g.vertices[k+a]+([g.x0,0,g.z0][a]);b[a]=Math.min(b[a],val);b[a+3]=Math.max(b[a+3],val);
   }
   assert.deepEqual(Array.from(g.bounds),b);
  }else assert.equal(g.bounds,null);
  fixtures.push({tile,center:[x,z],m:{x0:m.x0,z0:m.z0},g});
 }
}
const scenery=read('src/render/scenery.js'),ground=read('src/render/ground.js');
const frustum=scenery.slice(scenery.indexOf('function detailFrustum'),scenery.indexOf('function drawDetails'));
const base=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
function render(base,enabled){
 const source=base?read('src/render/ground.js',base):ground;
 const a=source.slice(source.indexOf(base?'function drawHeroTile':'function groundTileVisible'),source.indexOf('function nearbyFeatureText'));
 return vm.runInNewContext(frustum+a+`
  let groundScenery=new Map(),groundColliders=[],pos=[0,0,0],tick=0,viewFocal=.9,sceneryZoom=1,groundReveal=1,riding=false,bikeSpeed=0;
  const easeLanding=(a,b,t)=>t,groundSceneryReach=()=>540,performance={now:()=>tick*125},cfg={quality:2,groundDetail:2,groundTextures:3};
  let calls=[],requests=[],prunes=[],uniforms=[],heroPlan=new Map();
  const gl={uniform1f(u,v){uniforms.push(v)},deleteBuffer(){}},u={sceneryReveal:1};
  const sceneWorkAvailable=()=>true,requestScene=(kind,key,tile,m)=>{requests.push(key);return true;};
  function pruneSceneryCache(...args){prunes.push(args.slice(1,4));}
  function groundHeroPlan(){return heroPlan;}
  const submittedTiles=new Set();
  function draw(m,first=0,count=m.n){submittedTiles.add(m.id.replace(/:hero$/,''));if(count)calls.push([m.id,first,count]);}
  function axes(yaw,pitch){const f=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],r=[Math.cos(yaw),0,-Math.sin(yaw)],up=[f[1]*r[2]-f[2]*r[1],f[2]*r[0]-f[0]*r[2],f[0]*r[1]-f[1]*r[0]];return [f,r,up];}
  const groups=[];for(let i=0;i<fixtures.length;i+=25)groups.push(fixtures.slice(i,i+25));
  const states=[],submitted=[];let totalVertices=0,totalDraws=0;
  for(const group of groups){
   const [x,z]=group[0].center;groundScenery.clear();heroPlan.clear();
   for(let i=0;i<group.length;i++){const {tile,g}=group[i];if(i===5||i===19)continue;groundScenery.set(tile.k,{...g,id:tile.k,n:g.vertices.length/6,used:0,revealStart:i%3===0?undefined:0});}
   // A hero can exceed the low-detail bounds, and two original spans
   // may be replaced by three actual draw ranges. Force one explicit plan.
   const key=group[12].tile.k,g=groundScenery.get(key);
   if(g.n>18)heroPlan.set(key,[{first:3,count:12,mesh:{id:key+':hero',n:60,bounds:[x-20,100,z-10,x+20,400,z+10]}}]);
   for(let i=0;i<48;i++){
    tick++;calls=[];requests=[];prunes=[];uniforms=[];
    const y=group[12].g.bounds?.[1]??150;pos=[x+i*.25,y+2,z+i*.3];riding=i%3===0;bikeSpeed=20;viewFocal=[.9,1.25,5.4][i%3];
    cfg.groundDetail=i%3;cfg.quality=i%3;cfg.groundTextures=i%3+1;
    const leaves=group.map(({tile,m})=>({tile:{...tile,dist:Math.hypot((tile.x+.5)*tile.size-pos[0],(tile.z+.5)*tile.size-pos[2])},m}));
    const [f,r,up]=axes(i*.23,Math.sin(i*.7)*1.25),aspect=[.56,1.78,2.4][i%3];
    if(enabled){
     submittedTiles.clear();
     const coverage=new Map(),expected=new Map();
     drawGroundScenery(leaves,pos,f,r,up,aspect,true,coverage);
     for(const {tile,m} of leaves){
      const g=groundScenery.get(tile.k);
      if(!submittedTiles.has(tile.k))continue;
      markSceneryPatches(expected,m.x0,m.z0,tile.size,Math.min(1,(performance.now()-g.revealStart)/650));
     }
     assert.deepEqual(coverage,expected);
    }else drawGroundScenery(leaves);
    states.push(JSON.stringify([requests,prunes,groundColliders,[...groundScenery].map(([k,v])=>[k,v.used,v.revealStart])]));
    submitted.push(calls.slice());
    totalDraws+=calls.length;totalVertices+=calls.reduce((s,c)=>s+c[2],0);
   }
  }
  ({states,submitted,totalDraws,totalVertices})
 `,{fixtures,enabled,assert,DETAIL:480});
}
const a=render(null,true),b=render(base||null,false);
assert.deepEqual(JSON.parse(JSON.stringify(a.states)),JSON.parse(JSON.stringify(b.states)));
for(let i=0;i<a.submitted.length;i++){
 const before=b.submitted[i].map(x=>JSON.stringify(x)),after=a.submitted[i].map(x=>JSON.stringify(x));let j=0;
 for(const call of after){while(j<before.length&&before[j]!==call)j++;assert.ok(j<before.length,'draw order/subranges changed');j++;}
}
assert.ok(a.totalDraws<b.totalDraws*.8);
vm.runInNewContext(frustum+ground.slice(ground.indexOf('function groundTileVisible'),ground.indexOf('function drawGroundScenery'))+`
 const plane=detailFrustum([0,0,1],[1,0,0],[0,1,0],1,1),cam=[0,0,0];
 const g={bounds:[10,10,-40,15,15,-35],n:120},h={mesh:{bounds:[-1,-1,15,1,4,20],n:60},first:9,count:12};
 assert.equal(groundTileVisible(g,[],cam,plane),false);
 assert.equal(groundTileVisible(g,[h],cam,plane),true);
 assert.equal(groundTileVisible(g,[{mesh:{bounds:null}}],cam,plane),true);
 assert.equal(groundTileVisible({bounds:null},[],cam,plane),true);
 const calls=[];function draw(...args){calls.push(args)}
 const usage=drawHeroTile(g,[h],false);assert.equal(calls.length,0);
 const actual=drawHeroTile(g,[h],true);assert.deepEqual(usage,actual);assert.equal(calls.length,3);
 `,{assert});
console.log('Ground frustum real worker bounds, budget/collider/reveal parity and hero safety:',{tiles:fixtures.length,vertices:fixtures.reduce((s,f)=>s+f.g.vertices.length/6,0),frames:a.states.length,drawsBefore:b.totalDraws,drawsAfter:a.totalDraws,verticesBefore:b.totalVertices,verticesAfter:a.totalVertices});
