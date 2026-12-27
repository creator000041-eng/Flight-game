import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const src=fs.readFileSync('src/render/terrain-seams.js','utf8')
const game=fs.readFileSync('dist/game.js','utf8')
const line=game.split('\n').find(x=>x.startsWith('const WORKER_CODE='))
const ctx=vm.createContext({assert,postMessage(){}})
vm.runInContext(JSON.parse(line.slice('const WORKER_CODE='.length,-1))+'\n'+src,ctx)
const result=vm.runInContext(`
 // Include odd grid ratios, negative world positions, a T-junction and
 // a 4:1 tile-size change. Different grids intentionally disagree in y.
 function wrap(data,s,size){
  s=Math.round(Math.sqrt(data.indices.length/6+4)-2);
  return {x0:data.x0,z0:data.z0,size,segments:s,baseVertices:data.vertices,baseNormals:data.styleNormals,baseIndices:data.indices,water:data.water.length>0};
 }
 function fake(x,z,size,s,offset=0){
  const n=s+1,vertices=new Float32Array(n*n*6),styleNormals=new Int8Array(n*n*2);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const a=(j*n+i)*6,X=x+i*size/s,Z=z+j*size/s;
   vertices.set([i*size/s,200+40*Math.sin(X/172)*Math.cos(Z/229)+offset,j*size/s,.3,.4,.2],a);
  }
  return {x0:x,z0:z,size,segments:s,baseVertices:vertices,baseNormals:styleNormals};
 }
 let cases=[
  [fake(-1920,0,1920,13),fake(0,0,960,20,11),fake(0,960,960,60,-7),
   fake(960,0,480,17,-3),fake(960,480,480,24),fake(960,960,960,19,4)],
  [fake(0,0,1920,32),fake(1920,0,480,13),fake(1920,480,480,21,2),fake(1920,960,960,23)],
  [wrap(buildTerrain(-22,11,13,1920),13,1920),wrap(buildTerrain(-42,22,40,960),40,960),wrap(buildTerrain(-42,23,40,960),40,960)],
  [wrap(buildTerrain(75,-110,14,1920),14,1920),wrap(buildTerrain(152,-220,20,960),20,960),wrap(buildTerrain(152,-219,20,960),20,960)],
  [wrap(buildTerrain(3,3,24,1920),24,1920),wrap(buildTerrain(8,6,40,960),40,960),wrap(buildTerrain(8,7,40,960),40,960)]
 ];
 // Randomized valid partitions with independently refined water grids.
 for(let seed=0;seed<10;seed++){
  const ms=[];
  function subdivide(x,z,size,depth){
   if(depth<3&&((Math.sin(x*.17+z*.2+seed*11+depth*31)+1)*.5)>.42){
    for(let j=0;j<2;j++)for(let i=0;i<2;i++)subdivide(x+i*size/2,z+j*size/2,size/2,depth+1);
   }else{
    const m=fake(x,z,size,10+Math.abs(Math.round(Math.sin(x+z*9+seed)*19)),Math.sin(x*.3+z*.2)*15);
    m.water=Math.cos(x+z+seed)>.7;ms.push(m);
   }
  }
  subdivide(-3840,-3840,3840,0);subdivide(0,-3840,3840,0);
  cases.push(ms);
 }
 let checked=0,changed=0,before=0,after=0,triangles=0;
 for(const ms of cases){
  const plan=seamPlan(ms);
  const planAgain=seamPlan(ms.slice().reverse());
  for(const m of ms){
   const p=plan.get(m),q=planAgain.get(m);assert.deepEqual(p,q);
   const base=m.baseVertices.slice(),g=seamGeometry(m,p);
   if(g){
    changed++;assert.ok(g.vertices.every(Number.isFinite));assert.ok(g.indices.every(i=>i<g.vertices.length/6));
    assert.deepEqual(base,m.baseVertices);
    // Every top-surface projected triangle has positive area and the sum
    // covers the entire tile exactly; only skirts are vertical.
    let area=0;
    for(let i=0;i<g.indices.length;i+=3){
     let a=g.indices[i]*6,b=g.indices[i+1]*6,c=g.indices[i+2]*6,v=g.vertices;
     const cross=(v[b]-v[a])*(v[c+2]-v[a+2])-(v[b+2]-v[a+2])*(v[c]-v[a]);
     assert.ok(cross>=-0.001,'flipped or overlapping terrain stitch');
     area+=cross*.5;
    }
    assert.ok(Math.abs(area-m.size*m.size)<.01*Math.max(1,m.size),'entire tile coverage');
    triangles+=g.indices.length/3;
    // Extract the actual rendered edge vertices from the generated buffer.
    let first=(m.segments+1)**2;
    for(let e=0;e<4;e++){
     const edge=seamEdge(m,e),profile=p.edges[e];
     for(let i=0;i<profile.length;i++){
      const a=(first+i)*6,t=g.vertices[a+(e<2?0:2)]+edge.start;
      assert.ok(Math.abs(t-profile[i][0])<.002);
      assert.ok(Math.abs(g.vertices[a+1]-profile[i][1])<.002);
     }
     first+=profile.length*2;
    }
   }
   for(const k of ms)if(k!==m)for(let e=0;e<4;e++){
    const a=seamEdge(m,e),b=seamEdge(k,seamOpposite[e]);
    if(a.line!==b.line||a.axis!==b.axis)continue;
    const lo=Math.max(a.start,b.start),hi=Math.min(a.end,b.end);if(hi<=lo)continue;
    const A=p.edges[e],B=plan.get(k).edges[seamOpposite[e]];
    for(let i=0;i<=200;i++){
     const t=lo+(hi-lo)*i/200;
     before=Math.max(before,Math.abs(seamAt(m.nativeEdges[e],t)[1]-seamAt(k.nativeEdges[seamOpposite[e]],t)[1]));
     const error=Math.abs(seamAt(A,t)[1]-seamAt(B,t)[1]);after=Math.max(after,error);
     assert.ok(error<1e-5,'all adjacent edge positions match '+[m.x0,m.z0,k.x0,k.z0,t,error]);checked++;
    }
   }
  }
 }
 assert.ok(checked>2000&&changed>0&&before>10&&after<1e-5);
 // Dithered parent exterior follows the already-stitched child partition.
 const parent=fake(0,0,1920,13),child=[fake(0,0,960,20),fake(960,0,960,20),fake(0,960,960,20),fake(960,960,960,20)],
 outside=fake(-1920,0,1920,18,7);
 let plan=seamPlan([outside,...child],[parent]);
 for(let i=0;i<=100;i++){
  const t=parent.size*i/100;
  assert.ok(Math.abs(seamAt(plan.get(parent).edges[2],t)[1]-seamAt(plan.get(outside).edges[3],t)[1])<1e-5);
 }
 // A graded runway retains its indoor/landing-critical interior points.
 const strip=fake(0,0,960,48),slope=fake(960,0,960,20,55);
 strip.runwayProtected=true;
 const protectedPlan=seamPlan([strip,slope]);
 assert.equal(seamGeometry(strip,protectedPlan.get(strip)),null);
 const forced=seamGeometry(strip,seamPlan([slope,strip]).get(strip));
 assert.equal(forced,null);
 // Mock buffer uploads: layout changes re-upload only modified surfaces;
 // repeated frames do not allocate, and switching to walking restores the
 // exact original buffer and shared index handle.
 let meshBytes=0,uploads=0,deleted=0,current=null;
 const gl={ARRAY_BUFFER:1,ELEMENT_ARRAY_BUFFER:2,STATIC_DRAW:3,DYNAMIC_DRAW:4,
  createBuffer(){return {}},bindBuffer(_,b){current=b},
  bufferData(_,data){current.data=data.slice();uploads++},deleteBuffer(){deleted++}};
 function gpu(m,id){
  m.serial=id;m.b={data:m.baseVertices.slice()};m.styleB={data:m.baseNormals.slice()};
  m.ib=m.baseIB={};m.n=m.baseN=123;m.seamBytes=0;return m;
 }
 const g1=gpu(fake(0,0,1920,13),1),g2=gpu(fake(1920,0,960,20,9),2);
 const leaves=[{m:g1,mask:0},{m:g2,mask:0}];
 updateTerrainSeams(leaves,false);assert.ok(g2.seamIB);assert.ok(uploads>0&&meshBytes>0);
 const firstUploads=uploads;
 updateTerrainSeams(leaves,false);assert.equal(uploads,firstUploads);
 updateTerrainSeams(leaves,true);assert.equal(g2.seamIB,null);
 assert.equal(g2.ib,g2.baseIB);assert.deepEqual(g2.b.data,g2.baseVertices);
 assert.deepEqual(g2.styleB.data,g2.baseNormals);assert.equal(meshBytes,0);assert.ok(deleted>0);
 updateTerrainSeams(leaves,false);assert.ok(g2.seamIB);
 ({checked,changed,before,after,triangles,stableFrameUploads:0});
`,ctx)
console.log('Terrain geometry seam checks:',result)
