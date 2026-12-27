// Stitch the *selected* quadtree leaves, not the requested tiles. A tile may
// be waiting for a worker, have a river-refined grid, or border several smaller
// leaves. Give the larger leaf (or a river-refined leaf) ownership of the common edge.
// Include every breakpoint on the adjoining mesh, even for odd grid counts.
// The original terrain (and its walking/river/collision samples) stays intact.
let terrainMeshSerial=0,terrainSeamLayout="";
const seamOpposite=[1,0,3,2];
function seamEdge(m,e){
 const axis=e<2?0:1,start=e<2?m.x0:m.z0,line=e<2?m.z0+(e===1?m.size:0):m.x0+(e===3?m.size:0);
 return {axis,start,end:start+m.size,line,e};
}
function seamNative(m,e){
 const s=m.segments,n=s+1,base=seamEdge(m,e),v=m.baseVertices,norm=m.baseNormals,points=[];
 for(let i=0;i<=s;i++){
  const q=e===0?i:e===1?s*n+i:e===2?i*n:i*n+s,a=q*6;
  points.push([base.start+v[a+(e<2?0:2)],v[a+1],v[a+3],v[a+4],v[a+5],norm?.[q*2]||0,norm?.[q*2+1]||0]);
 }
 return points;
}
// Red is packed on ocean vertices. Interpolate the actual tint and wave
// exposure, never the packed integers as if they were RGB.
function seamInterpolate(a,b,t){
 if(t<=a[0])return a;if(t>=b[0])return b;
 const f=(t-a[0])/(b[0]-a[0]),p=[t];
 for(let i=1;i<7;i++)p[i]=a[i]+(b[i]-a[i])*f;
 if(a[2]<0||b[2]<0){
  const A=Math.abs(a[2]),B=Math.abs(b[2]),r=(A%1)*(1-f)+(B%1)*f;
  const wet=f<.5?a[2]<0:b[2]<0;
  p[2]=wet?-(2+Math.round(Math.max(0,Math.floor(A)-2)*(1-f)+Math.max(0,Math.floor(B)-2)*f)+r):r;
 }
 p[5]=Math.round(p[5]);p[6]=Math.round(p[6]);
 return p;
}
function seamAt(p,t){
 let lo=0,hi=p.length-1;
 while(hi-lo>1){const mid=(lo+hi)>>1;if(p[mid][0]<=t)lo=mid;else hi=mid;}
 return seamInterpolate(p[lo],p[hi],t);
}
function seamSlice(p,a,b){
 return [seamAt(p,a),...p.filter(v=>v[0]>a+1e-6&&v[0]<b-1e-6),seamAt(p,b)];
}
function seamSame(a,b){
 return a.length===b.length&&a.every((p,i)=>p.every((v,j)=>Math.abs(v-b[i][j])<1e-6));
}
function seamLineKey(e){return e.axis+','+e.line;}
function seamCorner(lines,x,z,axis){
 // Any prior edge crossing the corner supplies the same endpoint, including
 // a T-junction halfway along a larger tile. Prefer the earliest owner.
 let found=null;
 for(const [a,line,t] of [[0,z,x],[1,x,z]])for(const p of lines.get(a+','+line)||[]){
  if(t>=p.start-1e-6&&t<=p.end+1e-6&&(!found||p.order<found.order))found={order:p.order,point:seamAt(p.points,t)};
 }
 return found?[axis===0?x:z,...found.point.slice(1)]:null;
}
function seamPlan(meshes,overlays=[]){
 const lines=new Map(),out=new Map(),ordered=[...meshes].sort((a,b)=>Number(!!b.runwayProtected)-Number(!!a.runwayProtected)||Number(!!b.water)-Number(!!a.water)||b.size-a.size||a.segments-b.segments||a.x0-b.x0||a.z0-b.z0);
 function plan(m,order,register){
  const native=m.nativeEdges||(m.nativeEdges=[0,1,2,3].map(e=>seamNative(m,e))),edges=[],width=[];
  for(let e=0;e<4;e++){
   const edge=seamEdge(m,e),raw=native[e],pts=raw.slice(),{axis,line,start,end}=edge;
   const corner=t=>seamCorner(lines,axis===0?t:line,axis===0?line:t,axis);
   pts[0]=corner(start)||pts[0];pts[pts.length-1]=corner(end)||pts[pts.length-1];
   const other=(lines.get(seamLineKey(edge))||[]).filter(p=>p.e===seamOpposite[e]&&p.start<end-1e-6&&p.end>start+1e-6).sort((a,b)=>a.start-b.start);
   let scale=m.size/m.segments;
   let profile=pts;
   for(const p of other){
    const a=Math.max(start,p.start),b=Math.min(end,p.end);
    profile=[...profile.filter(v=>v[0]<a-1e-6),...seamSlice(p.points,a,b),...profile.filter(v=>v[0]>b+1e-6)];
    scale=Math.max(scale,p.step);
   }
   // An unowned edge still has its shared corner corrected. Apply the
   // correction across a band instead of making a sharp one-cell cliff.
   edges.push({...edge,points:profile,order,step:m.size/m.segments});
   width.push(seamSame(profile,raw)?0:Math.min(m.size/3,Math.max(2*m.size/m.segments,scale*1.5)));
  }
  if(register)for(const edge of edges){
   const key=seamLineKey(edge);
   if(!lines.has(key))lines.set(key,[]);
   lines.get(key).push(edge);
  }
  out.set(m,{edges:edges.map(e=>e.points),width});
 }
 ordered.forEach((m,i)=>plan(m,i,true));
 // Inland water tiles take precedence where possible to preserve channel
 // cuts. Their separately rendered water surfaces are not regenerated.
 // A dithered parent overlaps its children. Match its *outside* edges to
 // the primary partition without treating it as another neighboring leaf.
 overlays.forEach((m,i)=>plan(m,ordered.length+i,false));
 return out;
}
function seamGeometry(m,plan){
 const s=m.segments,n=s+1,step=m.size/s,source=m.baseVertices,normal=m.baseNormals;
 const native=m.nativeEdges,profiles=plan.edges,width=plan.width;
 if(width.every(w=>!w))return null;
 const surface=n*n,extra=profiles.reduce((a,p)=>a+p.length*2,0);
 if(surface+extra>65535)return null; // WebGL1 unsigned-short index budget.
 const vertices=new Float32Array((surface+extra)*6),normals=new Int8Array((surface+extra)*2);
 const indexCount=3*(2*(s-2)*(s-2)+profiles.reduce((sum,p)=>sum+3*(p.length-1)+s-2,0));
 const indices=new Uint16Array(indexCount);let nextIndex=0;
 vertices.set(source.subarray(0,surface*6));if(normal)normals.set(normal.subarray(0,surface*2));
 // Precompute each edge's correction at the original grid coordinates.
 // A layout change only touches its tapered border band; no new samples
 // of the procedural world and no per-vertex profile search are required.
 if(!m.runwayProtected){
  const deltas=[],weights=[];
  for(let e=0;e<4;e++){
   const d=new Float32Array(n*7),w=new Float32Array(n);
   if(width[e])for(let i=1;i<s;i++){
    const q=e<2?i:i*n,t=source[q*6+(e<2?0:2)]+(e<2?m.x0:m.z0);
    const a=seamAt(profiles[e],t),b=seamAt(native[e],t),k=i*7;
    d[k]=a[1]-b[1];
    if(a[2]>=0&&b[2]>=0){
     for(let j=0;j<3;j++)d[k+1+j]=a[j+2]-b[j+2];d[k+4]=1;
    }
    d[k+5]=a[5]-b[5];d[k+6]=a[6]-b[6];
    const f=Math.max(0,1-i*step/width[e]);w[i]=f*f*(3-2*f);
   }
   deltas.push(d);weights.push(w);
  }
  for(let j=1;j<s;j++)for(let i=1;i<s;i++){
   const q=j*n+i,a=q*6;
   if(vertices[a+3]<0)continue; // Do not lift the sea surface.
   const W=[weights[0][j],weights[1][s-j],weights[2][i],weights[3][s-i]],weight=W[0]+W[1]+W[2]+W[3];
   if(weight<=0)continue;
   let sum=0,r=0,g=0,b=0,colorWeight=0,nx=0,nz=0;
   for(let e=0;e<4;e++)if(W[e]){
    const k=(e<2?i:j)*7,d=deltas[e],w=W[e];
    sum+=d[k]*w;r+=d[k+1]*w;g+=d[k+2]*w;b+=d[k+3]*w;colorWeight+=d[k+4]*w;
    nx+=d[k+5]*w;nz+=d[k+6]*w;
   }
   const total=Math.max(1,weight),col=Math.max(1,colorWeight);
   vertices[a+1]=Math.max(0,vertices[a+1]+sum/total);
   vertices[a+3]=Math.max(0,Math.min(1,vertices[a+3]+r/col));
   vertices[a+4]=Math.max(0,Math.min(1,vertices[a+4]+g/col));
   vertices[a+5]=Math.max(0,Math.min(1,vertices[a+5]+b/col));
   normals[q*2]=Math.round(Math.max(-127,Math.min(127,normals[q*2]+nx/total)));
   normals[q*2+1]=Math.round(Math.max(-127,Math.min(127,normals[q*2+1]+nz/total)));
  }
 }
 function face(a,b,c){indices[nextIndex++]=a;indices[nextIndex++]=b;indices[nextIndex++]=c;}
 // Interior grid is unchanged topologically; only its outer ring is replaced.
 for(let j=1;j<s-1;j++)for(let i=1;i<s-1;i++){
  const a=j*n+i,b=a+1,c=a+n,d=c+1;face(a,b,c);face(b,d,c);
 }
 let count=surface;
 for(let e=0;e<4;e++){
  const p=profiles[e],edge=seamEdge(m,e),first=count;
  function add(v,drop=0){
   const q=count++,a=q*6,t=v[0]-edge.start;
   vertices[a]=e<2?t:e===2?0:m.size;
   vertices[a+1]=v[1]-drop;
   vertices[a+2]=e<2?(e===0?0:m.size):t;
   vertices[a+3]=v[2];vertices[a+4]=v[3];vertices[a+5]=v[4];
   normals[q*2]=v[5];normals[q*2+1]=v[6];
  }
  for(const v of p)add(v);
  const skirt=count;
  for(const v of p)add(v,Math.max(m.size>=960?120:2.5,step*2.5));
  // Zipper triangulation between the common outer profile and the original
  // inner grid row. It accepts any ratio, including non-divisible grids.
  const inner=k=>e===0?n+k:e===1?(s-1)*n+k:e===2?k*n+1:k*n+s-1;
  const flip=e===1||e===2;
  const tri=(a,b,c)=>flip?face(a,c,b):face(a,b,c);
  let a=0,b=1;
  while(a<p.length-1||b<s-1){
   if(b===s-1||a<p.length-1&&p[a+1][0]-edge.start<=(b+1)*step){
    tri(first+a,first+a+1,inner(b));a++;
   }else{tri(first+a,inner(b+1),inner(b));b++;}
  }
  for(let k=0;k<p.length-1;k++){
   face(first+k,first+k+1,skirt+k);face(first+k+1,skirt+k+1,skirt+k);
  }
 }
 return {vertices,styleNormals:normals,indices};
}
function restoreTerrainSeam(m){
 if(!m.seamIB)return;
 gl.bindBuffer(gl.ARRAY_BUFFER,m.b);gl.bufferData(gl.ARRAY_BUFFER,m.baseVertices,gl.STATIC_DRAW);
 if(m.styleB){gl.bindBuffer(gl.ARRAY_BUFFER,m.styleB);gl.bufferData(gl.ARRAY_BUFFER,m.baseNormals,gl.STATIC_DRAW);}
 gl.deleteBuffer(m.seamIB);m.seamIB=null;m.ib=m.baseIB;m.n=m.baseN;
 meshBytes-=m.seamBytes;m.seamBytes=0;m.seamPlan=null;
}
function updateTerrainSeams(leaves,grounded){
 if(grounded){
  terrainSeamLayout="";
  for(const {m} of leaves)restoreTerrainSeam(m);
  return;
 }
 const primary=leaves.filter(e=>e.mask>=0).map(e=>e.m),overlays=leaves.filter(e=>e.mask<0).map(e=>e.m);
 const key=primary.map(m=>m.serial).sort((a,b)=>a-b).join(',')+'|'+overlays.map(m=>m.serial).sort((a,b)=>a-b).join(',');
 if(key===terrainSeamLayout)return;
 terrainSeamLayout=key;
 for(const [m,plan] of seamPlan(primary,overlays)){
  if(m.seamPlan&&plan.edges.every((p,i)=>seamSame(p,m.seamPlan.edges[i]))&&plan.width.every((w,i)=>w===m.seamPlan.width[i]))continue;
  const data=seamGeometry(m,plan);
  if(!data){restoreTerrainSeam(m);continue;}
  gl.bindBuffer(gl.ARRAY_BUFFER,m.b);gl.bufferData(gl.ARRAY_BUFFER,data.vertices,gl.DYNAMIC_DRAW);
  if(m.styleB){gl.bindBuffer(gl.ARRAY_BUFFER,m.styleB);gl.bufferData(gl.ARRAY_BUFFER,data.styleNormals,gl.DYNAMIC_DRAW);}
  if(!m.seamIB)m.seamIB=gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.seamIB);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.indices,gl.DYNAMIC_DRAW);
  m.ib=m.seamIB;m.n=data.indices.length;m.seamPlan=plan;
  const bytes=data.vertices.byteLength+data.styleNormals.byteLength+data.indices.byteLength-m.baseVertices.byteLength-(m.baseNormals?.byteLength||0);
  meshBytes+=bytes-(m.seamBytes||0);m.seamBytes=bytes;
 }
}
