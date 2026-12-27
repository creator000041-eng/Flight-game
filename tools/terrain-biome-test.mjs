// Test cliff-geology blending across real dominant-biome boundaries.
// Optional --compare-base=<commit> verifies that mesh positions, water,
// normals and indexed topology remain byte-identical.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import {execFileSync} from 'node:child_process'
function context(bundle){
 const line=bundle.split('\n').find(l=>l.startsWith('const WORKER_CODE='));
 const ctx=vm.createContext({assert,postMessage(){}});
 vm.runInContext(JSON.parse(line.slice('const WORKER_CODE='.length,-1)),ctx);return ctx;
}
const current=context(fs.readFileSync('dist/game.js','utf8'));
const result=vm.runInContext(`
 const base=[.47,.42,.38],cliff=.9,phase=1.7,h=1500;
 const sampleVisual=(m)=>{
  return terrainMixedGeology([m[1],m[2]],h,phase,base,cliff);
 };
 const oldVisual=(m)=>{
  const g=geologyStyle(m[0]);
  return [geologyColor(m[0],base,.61),1+cliff*g.layer*Math.sin(h*g.frequency+phase)];
 };
 const maxDiff=(a,b)=>Math.max(...a[0].map((x,i)=>Math.abs(x-b[0][i])),Math.abs(a[1]-b[1]));
 // Discover actual warped regional boundaries. Bisect the dominant change
 // to sub-centimetre world spacing; retain boundaries between rock families.
 let tested=0,before=0,after=0;const tiles=[];
 for(let z=-180000;z<=180000&&tested<24;z+=12000)for(let x=-180000;x<180000&&tested<24;x+=3000){
  let left=x,right=x+3000,k=region(left,z),r=region(right,z);
  if(k===r||geologyStyle(k)===geologyStyle(r))continue;
  for(let q=0;q<24;q++){
   const m=(left+right)*.5;
   if(region(m,z)===k)left=m;else right=m;
  }
  const a=biomeMix(left,z),b=biomeMix(right,z);
  if(a[0]===b[0]||geologyStyle(a[0])===geologyStyle(b[0]))continue;
  assert.ok(a[1].length>=2&&b[1].length>=2,'both sides have blended geology');
  const oldDifference=maxDiff(oldVisual(a),oldVisual(b)),newDifference=maxDiff(sampleVisual(a),sampleVisual(b));
  before=Math.max(before,oldDifference);after=Math.max(after,newDifference);
  assert.ok(newDifference<.0001,'continuous at actual biome flip');
  tested++;
  if(tiles.length<6)tiles.push([Math.floor(left/960),Math.floor(z/960),20,960]);
 }
 // Weighted band energies rather than averaged frequencies; verify exact
 // single-source endpoints and the weighted transition midpoint.
 const A=terrainMixedGeology([[2],[1]],h,phase,base,cliff),
 B=terrainMixedGeology([[89],[1]],h,phase,base,cliff),
 midpoint=terrainMixedGeology([[2,89],[.5,.5]],h,phase,base,cliff);
 assert.ok(maxDiff(A,oldVisual([2]))<1e-12&&maxDiff(B,oldVisual([89]))<1e-12);
 assert.ok(maxDiff(midpoint,[A[0].map((v,i)=>(v+B[0][i])*.5),(A[1]+B[1])*.5])<1e-12);
 assert.ok(tested>=12&&before>.1&&after<.0001);
 ({tested,before,after,tiles});
`, current);
const baseArg=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
let changedColors=0,vertices=0;
if(baseArg){
 const old=context(execFileSync('git',['show',baseArg+':dist/game.js'],{encoding:'utf8',maxBuffer:10e6}));
 for(const [x,z,s,size] of [...result.tiles,[7,8,40,960],[8,8,20,960],[75,-110,10,1920]]){
  const call=`buildTerrain(${x},${z},${s},${size})`;
  const a=vm.runInContext(call,old),b=vm.runInContext(call,current);
  assert.equal(a.vertices.length,b.vertices.length);
  for(const key of ['styleNormals','indices','water']){
   assert.deepEqual(Buffer.from(a[key].buffer),Buffer.from(b[key].buffer),'unmodified '+key);
  }
  for(let i=0;i<a.vertices.length;i+=6){
   for(let j=0;j<3;j++)assert.equal(a.vertices[i+j],b.vertices[i+j],'preserve terrain position');
   for(let j=3;j<6;j++)if(a.vertices[i+j]!==b.vertices[i+j])changedColors++;
   vertices++;
  }
 }
 assert.ok(changedColors>0,'real transition vertices receive new cliff tint');
}
console.log('Biome cliff transitions:',{boundaryPairs:result.tested,maximumOldJump:result.before,maximumBlendedJump:result.after,geometryCompared:!!baseArg,vertices,changedColorChannels:changedColors});
