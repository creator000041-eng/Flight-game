import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import {execFileSync} from 'node:child_process'
const game=fs.readFileSync('dist/game.js','utf8')
function context(bundle){
 const line=bundle.split('\n').find(x=>x.startsWith('const WORKER_CODE='));
 const ctx={postMessage(){},assert};
 vm.runInNewContext(JSON.parse(line.slice('const WORKER_CODE='.length,-1)),ctx);
 return ctx;
}
const ctx=context(game);
vm.runInNewContext(`
 let overlaps=0;
 for(const [i,j] of [[75,-110],[-21,11],[3,3],[9,9],[15,-10],[-28,37]]){
  const coarse=buildTerrain(i,j,10,1920),fine=buildTerrain(i*2,j*2,20,960);
  const S=m=>Math.round(Math.sqrt(m.indices.length/6+4)-2);
  for(const tile of [coarse,fine]){
   assert.equal(tile.styleNormals.length,tile.vertices.length/3);
   const n=S(tile)+1;
   for(let e=0;e<4;e++)for(let v=0;v<n;v++){
    const q=e===0?v:e===1?(n-1)*n+v:e===2?v*n:v*n+n-1;
    const dst=n*n+e*n+v;
    assert.deepEqual([...tile.vertices.slice(q*6+3,q*6+6)],[...tile.vertices.slice(dst*6+3,dst*6+6)]);
    assert.deepEqual([...tile.styleNormals.slice(q*2,q*2+2)],[...tile.styleNormals.slice(dst*2,dst*2+2)]);
   }
  }
  if(S(coarse)!==10||S(fine)!==20)continue;
  for(let z=0;z<=5;z++)for(let x=0;x<=5;x++){
   const a=z*11+x,b=z*4*21+x*4;
   if(coarse.vertices[a*6+3]<0||fine.vertices[b*6+3]<0)continue;
   assert.deepEqual([...coarse.vertices.slice(a*6+3,a*6+6)],[...fine.vertices.slice(b*6+3,b*6+6)],'coincident dry LOD colors match');
   assert.deepEqual([...coarse.styleNormals.slice(a*2,a*2+2)],[...fine.styleNormals.slice(b*2,b*2+2)],'coincident LOD normals match');
   overlaps++;
  }
 }
 assert.ok(overlaps>=100);result=overlaps;
`,ctx);
const baseline=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
if(baseline){
 const old=context(execFileSync('git',['show',baseline+':dist/game.js'],{encoding:'utf8',maxBuffer:10e6}));
 for(const [x,z,s,size] of [[75,-110,10,1920],[-21,11,10,1920],[8,8,20,960],[133,133,40,60]]){
  const before=vm.runInNewContext(`buildTerrain(${x},${z},${s},${size})`,old);
  const after=vm.runInNewContext(`buildTerrain(${x},${z},${s},${size})`,ctx);
  assert.equal(before.vertices.length,after.vertices.length);
  assert.deepEqual([...before.indices],[...after.indices]);
  assert.deepEqual([...before.water],[...after.water]);
  for(let i=0;i<before.vertices.length;i+=6){assert.equal(before.vertices[i],after.vertices[i]);assert.equal(before.vertices[i+1],after.vertices[i+1]);assert.equal(before.vertices[i+2],after.vertices[i+2]);}
 }
}
console.log('Stable terrain shading:',{coincidentDryVertices:ctx.result,baselineGeometryCompared:!!baseline,skirtColorsMatched:true})
