// Actual terrain arrays (base, water and stitched) and submission/reflection parity.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(p,'utf8');
const bundle=read('dist/game.js'),workerPrefix='const WORKER_CODE=';
const workerCode=JSON.parse(bundle.split('\n').find(l=>l.startsWith(workerPrefix)).slice(workerPrefix.length,-1));
const terrain=vm.createContext({postMessage:d=>terrain.reply=d});
vm.runInContext(workerCode,terrain);
const seam=read('src/render/terrain-seams.js'),frame=read('src/core/frame.js'),scenery=read('src/render/scenery.js');
const frustum=scenery.slice(scenery.indexOf('function detailFrustum'),scenery.indexOf('function drawDetails'));
const draw=frame.slice(frame.indexOf('function terrainDraw('),frame.indexOf('function visit('));
const fixtures=[];
const locations=[[8000,8000],[7200,7730],[3650,-19500],[-133800,44500],[-209800,89500],[-220000,-160000],[193000,-681000],[485000,320000]];
for(const [x,z] of locations)for(const size of [60,240,960,1920]){
 const ix=Math.floor(x/size),iz=Math.floor(z/size),segments=12;
 const m=terrain.buildTerrain(ix,iz,segments,size);
 fixtures.push({data:m,size});
}
// Two actual neighboring 1920/960 leaves, with distinct nondivisible grids.
for(const [x,z,size,segments] of [[0,0,1920,17],[2,0,960,19],[2,1,960,13],[3,0,960,16],[3,1,960,12]]){
 fixtures.push({data:terrain.buildTerrain(x,z,segments,size),size,stitch:true});
}
const result=vm.runInNewContext(seam+frustum+draw+`
 let camera=[0,0,0],events=[],refs=[],uniforms=[],styleEnabled=false,drawMask=0;
 const u={lodFade:1},terrainStyleAttribute=2;
 const gl={ARRAY_BUFFER:1,BYTE:2,uniform1f(_,v){drawMask=v;uniforms.push(v)},bindBuffer(){},enableVertexAttribArray(){assert.ok(!styleEnabled);styleEnabled=true},vertexAttribPointer(){},disableVertexAttribArray(){assert.ok(styleEnabled);styleEnabled=false},vertexAttrib2f(){}};
 function draw(m){events.push([m.id,drawMask]);assert.equal(styleEnabled,!!m.styleB);}
 function recordReflectionTerrain(m){refs.push(m.id);}
 const meshes=[];let landVerts=0,waterVerts=0,stitchedVerts=0,stitched=0;
 const includes=(v,x0,z0,bound)=>{
  assert.ok(bound);
  for(let i=0;i<v.length;i+=6){
   const x=v[i]+x0,y=v[i+1],z=v[i+2]+z0;
   assert.ok(x-3.6>=bound[0]&&x+3.6<=bound[3]&&y-3.6>=bound[1]&&y+3.6<=bound[4]&&z-3.6>=bound[2]&&z+3.6<=bound[5],JSON.stringify({x,y,z,bound}));
  }
 };
 for(let i=0;i<fixtures.length;i++){
  const {data:d,size,stitch}=fixtures[i],s=Math.round(Math.sqrt(d.indices.length/6+4)-2);
  const m={id:'l'+i,x0:d.x0,z0:d.z0,size,segments:s,baseVertices:d.vertices,baseNormals:d.styleNormals,styleB:1,n:d.indices.length,
   baseDrawBounds:terrainDrawBounds(d.x0,d.z0,size,d.minY-Math.max(size>=960?120:2.5,size/s*2.5),d.maxY),stitch};
  includes(d.vertices,d.x0,d.z0,m.baseDrawBounds);landVerts+=d.vertices.length/6;
  if(d.water.length){m.water={id:'w'+i,n:d.water.length/6,drawBounds:terrainDrawBounds(d.x0,d.z0,size,d.waterMinY,d.waterMaxY)};includes(d.water,d.x0,d.z0,m.water.drawBounds);waterVerts+=d.water.length/6;}
  meshes.push(m);
 }
 const stitchedMeshes=meshes.filter(m=>m.stitch);
 for(const [m,plan] of seamPlan(stitchedMeshes)){
  const d=seamGeometry(m,plan);if(!d)continue;
  includes(d.vertices,m.x0,m.z0,d.drawBounds);m.seamStage={drawBounds:d.drawBounds};m.n=d.indices.length;stitchedVerts+=d.vertices.length/6;stitched++;
 }
 assert.ok(waterVerts>0&&stitched>0);
 let checks=0,drawsBefore=0,drawsAfter=0,refCount=0,trianglesBefore=0,trianglesAfter=0;
 const sizes=Object.fromEntries(meshes.flatMap(m=>[[m.id,m.n/3],...(m.water?[[m.water.id,m.water.n/3]]:[])]));
 function run(m,mask,planes){events=[];refs=[];uniforms=[];terrainDraw(m,mask,planes);assert.equal(drawMask,0);assert.equal(styleEnabled,false);return {events,refs}}
 for(const m of meshes)for(let j=0;j<108;j++){
  const yaw=j*.77,pitch=Math.sin(j*.39)*1.35;
  const f=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],r=[Math.cos(yaw),0,-Math.sin(yaw)],up=cross(f,r);
  const lo=m.baseDrawBounds[1],hi=m.baseDrawBounds[4],spread=m.size*(.3+j%5*.38);
  camera=[m.x0+m.size/2+Math.sin(j*.71)*spread,lo+(hi-lo)*.5+(j%4-1.4)*m.size*.35,m.z0+m.size/2+Math.cos(j*.71)*spread];
  const planes=detailFrustum(f,r,up,[.56,1.78,2.4][j%3],[.9,1.25,5.4][j%3]),mask=[-.35,0,.35][j%3];
  const a=run(m,mask,null),b=run(m,mask,planes);
  assert.deepEqual(a.refs,b.refs);refCount+=a.refs.length;checks++;
  let k=0;for(const c of b.events){while(k<a.events.length&&JSON.stringify(a.events[k])!==JSON.stringify(c))k++;assert.ok(k<a.events.length);k++;}
  drawsBefore+=a.events.length;drawsAfter+=b.events.length;
  trianglesBefore+=a.events.reduce((s,v)=>s+sizes[v[0]],0);trianglesAfter+=b.events.reduce((s,v)=>s+sizes[v[0]],0);
 }
 // Unknown or staged-missing bounds always draw; independent water-only draw
 // keeps the regular disabled style attribute and retains reflection records.
 camera=[0,0,0];const planes=detailFrustum([0,0,1],[1,0,0],[0,1,0],1,1);
 const m={id:'land',styleB:1,baseDrawBounds:[-2,-2,-20,2,2,-10],water:{id:'water',drawBounds:[-2,-2,10,2,2,20]}};
 assert.deepEqual(run(m,.4,planes),{events:[['water',.4]],refs:['land']});
 m.seamStage={drawBounds:null};assert.deepEqual(run(m,-.4,planes),{events:[['land',-.4],['water',-.4]],refs:[]});
 m.seamStage={drawBounds:[-1,-1,10,1,1,20]};assert.equal(run(m,0,planes).events.length,2);
 delete m.seamStage;assert.equal(run(m,0,planes).events.length,1);
 assert.ok(drawsAfter<drawsBefore*.75);
 ({landVerts,waterVerts,stitchedVerts,stitched,checks,refCount,drawsBefore,drawsAfter,trianglesBefore,trianglesAfter})
`,{assert,fixtures,cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]});
console.log('Terrain culling bounds, skirts, waves, seam and reflection submission parity:',result);
