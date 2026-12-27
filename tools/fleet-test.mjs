// Production airframe geometry and attachment checks without WebGL state.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync('src/render/aircraft.js','utf8');
const fullVectorSource=readFileSync('src/core/vectors.js','utf8');
const vectorSource=fullVectorSource.split('function mesh')[0]+fullVectorSource.slice(fullVectorSource.indexOf('function artMaterial'));
const lights=readFileSync('src/render/lights.js','utf8');
const keys=['stock','summit','oasis','cliff','water','mesa'];
runInNewContext(vectorSource+'\n'+source.slice(0,source.indexOf('function activeShipMesh'))+'\n'+lights+`
const SKINS=Object.fromEntries(keys.map(k=>[k,{}]));
const progress={skin:'stock',unlimited:true,cosmetics:Object.fromEntries(keys.map(k=>[k,true]))};
const pos=[0,0,0],air={spool:.8};
let mode='flight';
const shapes=new Set(),counts=[];
for(const k of keys){
 progress.skin=k;
 const arr=buildRelicShip(k);
 assert.equal(arr.length%18,0,k+' triangle layout');
 assert.ok(arr.length/18<3600,k+' geometry budget');
 assert.ok(arr.length/18>1400,k+' detail');
 assert.ok(arr.every(Number.isFinite),k+' finite geometry');
 assert.equal(JSON.stringify(arr),JSON.stringify(buildRelicShip(k)),k+' deterministic mesh');
 const min=[Infinity,Infinity,Infinity],max=min.map(x=>-x),posOnly=[];
 for(let i=0;i<arr.length;i+=6){
  for(let j=0;j<3;j++){
   min[j]=Math.min(min[j],arr[i+j]);max[j]=Math.max(max[j],arr[i+j]);posOnly.push(arr[i+j]);
  }
  assert.ok(arr[i+3]>=0&&arr[i+4]>=0&&arr[i+5]>=0,k+' no material tag collision');
 }
 assert.ok(min[0]>-11.3&&max[0]<11.3&&min[1]>-1.3&&max[1]<3&&min[2]>-9.6&&max[2]<14.1,k+' attachment envelope');
 // Each ship has its own topology and silhouette even ignoring all colours.
 const shape=JSON.stringify(posOnly);assert.ok(!shapes.has(shape),k+' unique model');shapes.add(shape);
 const nozzles=relicShipExhausts(k);
 assert.equal(nozzles.length,['oasis','mesa'].includes(k)?4:2,k+' outlets');
 for(const n of nozzles){
  const bright=[];
  for(let i=0;i<arr.length;i+=6)if(arr[i+4]>1&&arr[i+5]>1.35&&Math.abs(arr[i]-n.x)<n.r*.5&&Math.abs(arr[i+1]-n.y)<n.r*.4&&Math.abs(arr[i+2]-n.back)<1.1)bright.push(i);
  assert.ok(bright.length>=50,k+' hot exhaust core at '+n.x);
 }
 haloCount=0;
 queueExhaust([1,0,0],[0,1,0],[0,0,1],[0,0,0]);
 assert.equal(haloCount,nozzles.length,k+' matched exhaust halos');
 for(let i=0;i<nozzles.length;i++){
  const n=nozzles[i];
  assert.ok(Math.abs(haloData[i*7]-n.x)<.001&&Math.abs(haloData[i*7+1]-n.y)<.001&&Math.abs(haloData[i*7+2]-n.back+.025)<.001,k+' emitter alignment');
 }
 // Both rear strut tops and front strut share the same body anchors.
 for(const [x,z] of [[-2.3,-4],[2.3,-4],[0,3]]){
  let hit=false;
  // Vertical ray: projected barycentric triangle intersection verifies
  // that the strut head falls inside/through the actual airframe skin.
  for(let i=0;i<arr.length;i+=18){
   const [ax,ay,az]=arr.slice(i,i+3),[bx,by,bz]=arr.slice(i+6,i+9),[cx,cy,cz]=arr.slice(i+12,i+15);
   const den=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
   if(Math.abs(den)<1e-9)continue;
   const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/den,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/den,w=1-u-v;
   if(u>=-1e-6&&v>=-1e-6&&w>=-1e-6&&u*ay+v*by+w*cy<=-.32)hit=true;
  }
  assert.ok(hit,k+' gear mount '+x+','+z);
 }
 counts.push(k+': '+arr.length/18);
}
progress.unlimited=false;progress.skin='mesa';assert.equal(selectedRelicAirframe(),'stock');
progress.skin='__proto__';assert.equal(selectedRelicAirframe(),'stock');assert.equal(relicShipExhausts('__proto__').length,2);
console.log('All six distinct, deterministic airframe meshes and attachment points passed. Triangles:',counts.join(', '));
`,{assert,keys,console,Math});
