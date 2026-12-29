// Reference comparison for the clipped inland-water mesh stage and real
// terrain worker output. Synthetic fixtures include every wet/dry mask.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
const base=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
const bundle=b=>b?execFileSync('git',['show',b+':dist/game.js'],{encoding:'utf8',maxBuffer:10e6}):fs.readFileSync('dist/game.js','utf8');
function pure(game){const c=JSON.parse(game.split('\n').find(l=>l.startsWith('const WORKER_CODE=')).slice(18,-1));return c.slice(0,c.lastIndexOf('onmessage=e=>'));}
const fixtures=[[117,129,60,60],[117,124,60,60],[99,129,60,60],[116,133,60,60],[131,129,60,60],[119,128,60,60],[58,-325,60,60],[-2224,736,60,60],[-139,46,40,960],[-140,46,40,960],[7,8,40,960],[7,7,40,960],[8,8,40,960],[-219,93,20,960],[133,133,60,60],[25,-84,30,240]];
const reference=`function originalWaterMesh(samples,ys,N,step){const S=N-1;
let water=[],waterMinY=Infinity,waterMaxY=-Infinity;function wp(q){let p=samples[q],x=(q%N)*step,z=Math.floor(q/N)*step;return {x,z,h:ys[q],d:p.h>0&&p.hasWater?p.waterDepth:-Math.max(1,step*.35),grade:p.waterGrade,flowX:p.flowX||0,flowZ:p.flowZ||0,kind:p.waterKind};}function cutWater(A,B){let t=A.d/(A.d-B.d);return {x:lerp(A.x,B.x,t),z:lerp(A.z,B.z,t),h:lerp(A.h,B.h,t),d:0,grade:lerp(A.grade,B.grade,t),flowX:lerp(A.flowX,B.flowX,t),flowZ:lerp(A.flowZ,B.flowZ,t),kind:A.d>0?A.kind:B.kind};}function emitWater(p){let deep=smooth(0,p.kind===3?14:2.2,p.d),foam=smooth(.10,.5,p.grade)*smooth(.05,.6,p.d),shallow=p.kind===3?[.26,.50,.48]:p.kind===1?[.25,.43,.33]:p.kind===2?[.25,.32,.21]:[.25,.40,.36],dark=p.kind===3?[.043,.225,.27]:p.kind===2?[.09,.17,.12]:[.055,.21,.24];let c=shallow.map((v,k)=>lerp(lerp(v,dark[k],deep),[.66,.79,.81][k],foam*.85));const y=p.h+Math.max(0,p.d)+.025;if(y<waterMinY)waterMinY=y;if(y>waterMaxY)waterMaxY=y;water.push(p.x,y,p.z,-Math.max(.001,c[0]),shoreMaterial(p.d,step,c[1]),flowMaterial(p.flowX,p.flowZ,c[2]));}function wetTri(a,b,c){let A=wp(a),B=wp(b),C=wp(c);if(Math.max(A.d,B.d,C.d)<=.015)return;let poly=[],src=[A,B,C];for(let j=0;j<3;j++){let p=src[j],q=src[(j+1)%3];if(p.d>0)poly.push(p);if((p.d>0)!==(q.d>0))poly.push(cutWater(p,q));}for(let j=1;j+1<poly.length;j++){emitWater(poly[0]);emitWater(poly[j]);emitWater(poly[j+1]);}}for(let j=0;j<S;j++)for(let i=0;i<S;i++){let a=j*N+i,b=a+1,c=a+N,d=c+1;if(samples[a].river||samples[b].river||samples[c].river||samples[d].river){wetTri(a,b,c);wetTri(b,d,c);}}return {water:new Float32Array(water),waterMinY,waterMaxY};}`;
const harness=`
function grids(){
 const out=[];
 for(const [ix,iz,S,tile] of fixtures){
  const N=S+1,step=tile/S,x0=ix*tile,z0=iz*tile,samples=[],ys=new Float32Array(N*N),village=step<=10&&townAt(x0+tile/2,z0+tile/2,tile/2);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
   const x=x0+i*step,z=z0+j*step;let p=terrainVertexSample(x,z,step,tile);
   if(village&&!p.river)p={...p,h:foundationHeight(village,x,z,p.h,step)};
   samples.push(p);ys[j*N+i]=Math.max(0,p.h);
  }
  out.push([samples,ys,N,step]);
 }
 return out;
}
function synthetic(){
 const out=[];
 // Every four-corner wet mask repeated across more than two rows; vary
 // exact shoreline threshold, zero depth, negative ocean heights, flow
 // quantization and colors for all four kinds, including absent water.
 for(let mask=0;mask<16;mask++)for(let kind=0;kind<4;kind++)for(let pass=0;pass<4;pass++){
  const N=5,ys=new Float32Array(N*N),samples=[];
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
   const bit=(j%2)*2+i%2,q=j*N+i,wet=!!(mask&(1<<bit)),h=pass===3&&q%7===0?-3:30+q*.127;
   const d=wet?[.015,.016,.0004,4.6][pass]+(pass===3?q*.13:0):[0,-.25,-.7,0][pass];
   ys[q]=Math.max(0,h);samples.push({h,hasWater:pass!==2||q%6!==0,river:wet?1:0,waterDepth:d,waterGrade:(q%8)*.12,flowX:q%11/5-1,flowZ:q%7/3-1,waterKind:kind});
  }
  out.push([samples,ys,N,pass===0?1:pass===1?7.3:pass===2?48:16]);
 }
 return out;
}
const current=typeof terrainWaterMesh==='function'?terrainWaterMesh:originalWaterMesh;
function realMeshes(){return fixtures.map(([x,z,s,tile])=>buildTerrain(x,z,s,tile));}
function run(g,fn=current,rounds=1){let r;for(let i=0;i<rounds;i++)r=g.map(p=>fn(...p));return r;}
return {grids,synthetic,realMeshes,current,originalWaterMesh,run};`;
const make=b=>new Function('fixtures',pure(bundle(b))+'\n'+reference+'\n'+harness)(fixtures);
const ctx=make(),old=base?make(base):null,grids=ctx.grids(),synthetic=ctx.synthetic();
const outputs=ctx.run([...grids,...synthetic]),referenceOutputs=ctx.run([...grids,...synthetic],ctx.originalWaterMesh);
function verify(a,b){
 assert.equal(a.length,b.length);
 for(let i=0;i<a.length;i++){
  assert.equal(a[i].waterMinY,b[i].waterMinY);assert.equal(a[i].waterMaxY,b[i].waterMaxY);
  if(!Buffer.from(a[i].water.buffer).equals(Buffer.from(b[i].water.buffer))){const j=a[i].water.findIndex((v,k)=>v!==b[i].water[k]);console.log('difference',i,j,Array.from(a[i].water.slice(j-j%6,j-j%6+6)),Array.from(b[i].water.slice(j-j%6,j-j%6+6)));assert.fail('water bytes at fixture '+i);}
 }
}
verify(outputs,referenceOutputs);
function digest(meshes){
 const h=createHash('sha256');let waterVertices=0,landVertices=0;
 for(const m of meshes){for(const a of [m.vertices,m.indices,m.styleNormals,m.water])h.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));h.update(JSON.stringify([m.minY,m.maxY,m.waterMinY,m.waterMaxY,m.x0,m.z0]));waterVertices+=m.water.length/6;landVertices+=m.vertices.length/6;}
 return {sha:h.digest('hex'),waterVertices,landVertices,meshes:meshes.length};
}
// Lumen lake palette is intentional. The original clipping reference
// uses the same palette and compares all geometry and packed output.
const actual=digest(ctx.realMeshes());if(old)assert.deepEqual(actual,digest(old.realMeshes()));
assert.equal(actual.sha,'5b747d7c1c523c0dbc1d1c28e3888907293cb54a02cc6b88e5d8fa958ecfede6','reference vertex/index/normal/water/bounds bytes');
assert.ok(actual.waterVertices>30000);
console.log('Inland water row-cache parity:',{...actual,synthetic:synthetic.length,stageVertices:outputs.reduce((sum,m)=>sum+m.water.length/6,0),wetReal:grids.filter(p=>ctx.current(...p).water.length>0).length});
if(base){
 // Instrument independent copies of the real source to count allocations
 // and material computations, without contaminating benchmark runs.
 function count(b){
  let code=pure(bundle(b));let stage=b?reference:code.slice(code.indexOf('function terrainWaterMesh('));let name=b?'originalWaterMesh':'terrainWaterMesh';
  if(b)stage=stage.replace('function wp(q){','function wp(q){points++;').replace('function emitWater(p){','function emitWater(p){shades++;');
  else stage=stage.replace('return points[k]={q,','pointCount++;return points[k]={q,').replace('if(!packed){','if(!packed){shadeCount++;');
  const prefix=b?code:code.slice(0,code.indexOf('function terrainWaterMesh('));
  const measure=new Function('grids',prefix+'\nlet '+(b?'points=0,shades=0':'pointCount=0,shadeCount=0')+';\n'+stage+'\nfor(const g of grids)'+name+'(...g);return '+(b?'{points,shades}':'{points:pointCount,shades:shadeCount}')+';');
  return measure(grids);
 }
 console.log('Real water stage work:',{before:count(base),after:count(null)});
 const times={before:[],after:[]},run=(label,fn)=>{const cpu=process.cpuUsage(),t=performance.now();ctx.run(grids,fn,20);const d=process.cpuUsage(cpu);times[label].push({cpu:(d.user+d.system)/1000,wall:performance.now()-t});};
 ctx.run(grids,ctx.originalWaterMesh,5);ctx.run(grids,ctx.current,5);
 for(let i=0;i<7;i++)if(i%2){run('after',ctx.current);run('before',ctx.originalWaterMesh);}else{run('before',ctx.originalWaterMesh);run('after',ctx.current);}
 const mid=(a,k)=>a.map(v=>v[k]).sort((a,b)=>a-b)[3];
 console.log('Isolated real water emission median:',Object.fromEntries(Object.entries(times).map(([k,v])=>[k,{cpu:mid(v,'cpu'),wall:mid(v,'wall')}])));
}
