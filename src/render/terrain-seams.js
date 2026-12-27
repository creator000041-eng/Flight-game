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
// Preserve the exact sorted profile endpoints and tolerance exclusions.
// Construct a single replacement array rather than filter/spread temporaries.
function seamSplice(profile,points,a,b){
 const out=[],lo=a-1e-6,hi=b+1e-6,innerLo=a+1e-6,innerHi=b-1e-6;
 for(const v of profile){if(v[0]>=lo)break;out.push(v);}
 out.push(seamAt(points,a));
 for(const v of points){if(v[0]>=innerHi)break;if(v[0]>innerLo)out.push(v);}
 out.push(seamAt(points,b));
 for(const v of profile)if(v[0]>hi)out.push(v);
 return out;
}
function seamSame(a,b){
 if(a.length!==b.length)return false;
 for(let i=0;i<a.length;i++){
  const p=a[i],q=b[i];
  for(let j=0;j<p.length;j++)if(!(Math.abs(p[j]-q[j])<1e-6))return false;
 }
 return true;
}
function seamCorner(lines,x,z,axis){
 // As before, horizontal owners are considered before vertical owners;
 // equal order retains the first. Interpolate only the winning edge.
 let found=null,t=x;
 const horizontal=lines[0].get(z);
 if(horizontal)for(const p of horizontal)if(x>=p.start-1e-6&&x<=p.end+1e-6&&(!found||p.order<found.order))found=p;
 const vertical=lines[1].get(x);
 if(vertical)for(const p of vertical)if(z>=p.start-1e-6&&z<=p.end+1e-6&&(!found||p.order<found.order)){found=p;t=z;}
 return found?[axis===0?x:z,...seamAt(found.points,t).slice(1)]:null;
}
function seamPlan(meshes,overlays=[]){
 const lines=[new Map(),new Map()],out=new Map(),ordered=[...meshes].sort((a,b)=>Number(!!b.runwayProtected)-Number(!!a.runwayProtected)||Number(!!b.water)-Number(!!a.water)||b.size-a.size||a.segments-b.segments||a.x0-b.x0||a.z0-b.z0);
 function plan(m,order,register){
  const native=m.nativeEdges||(m.nativeEdges=[0,1,2,3].map(e=>seamNative(m,e))),edges=[],width=[];
  for(let e=0;e<4;e++){
   const edge=seamEdge(m,e),raw=native[e],pts=raw.slice(),{axis,line,start,end}=edge;
   pts[0]=seamCorner(lines,axis===0?start:line,axis===0?line:start,axis)||pts[0];
   pts[pts.length-1]=seamCorner(lines,axis===0?end:line,axis===0?line:end,axis)||pts[pts.length-1];
   const other=[],neighbors=lines[axis].get(line);
   if(neighbors)for(const p of neighbors)if(p.e===seamOpposite[e]&&p.start<end-1e-6&&p.end>start+1e-6)other.push(p);
   if(other.length>1)other.sort((a,b)=>a.start-b.start);
   let scale=m.size/m.segments;
   let profile=pts;
   for(const p of other){
    const a=Math.max(start,p.start),b=Math.min(end,p.end);
    profile=seamSplice(profile,p.points,a,b);
    scale=Math.max(scale,p.step);
   }
   // An unowned edge still has its shared corner corrected. Apply the
   // correction across a band instead of making a sharp one-cell cliff.
   edges.push({...edge,points:profile,order,step:m.size/m.segments});
   width.push(seamSame(profile,raw)?0:Math.min(m.size/3,Math.max(2*m.size/m.segments,scale*1.5)));
  }
  if(register)for(const edge of edges){
   const byLine=lines[edge.axis];let row=byLine.get(edge.line);
   if(!row){row=[];byLine.set(edge.line,row);}
   row.push(edge);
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
// The interior grid indices depend only on segment count; the zipper and
// skirts alone change with neighboring leaves. Keep a bounded cache so dense
// river variants cannot grow it without limit.
const seamInteriorCache=new Map();
let seamInteriorBytes=0;
function seamInteriorIndices(s){
 let result=seamInteriorCache.get(s);
 if(result)return result;
 const n=s+1,indices=new Uint16Array(6*(s-2)*(s-2));let k=0;
 for(let j=1;j<s-1;j++)for(let i=1;i<s-1;i++){
  const a=j*n+i,b=a+1,c=a+n,d=c+1;
  indices[k++]=a;indices[k++]=b;indices[k++]=c;
  indices[k++]=b;indices[k++]=d;indices[k++]=c;
 }
 const limit=1024*1024;
 if(indices.byteLength<=limit){
  while(seamInteriorBytes+indices.byteLength>limit){
   const key=seamInteriorCache.keys().next().value;
   seamInteriorBytes-=seamInteriorCache.get(key).byteLength;
   seamInteriorCache.delete(key);
  }
  seamInteriorCache.set(s,indices);seamInteriorBytes+=indices.byteLength;
 }
 return indices;
}
// Main-camera bounds encompass the complete skirted terrain/water tile.
// Ocean displacement can reach (1.24+.79+.49)*1.42 = 3.58 m vertically
// and .82 of that horizontally; retain an extra margin for Float32.
function terrainDrawBounds(x0,z0,size,lo,hi){
 if(![x0,z0,size,lo,hi].every(Number.isFinite)||lo>hi||size<=0)return null;
 return [x0-4,lo-4,z0-4,x0+size+4,hi+4,z0+size+4];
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
  const deltas=[],weights=[],bands=[];
  for(let e=0;e<4;e++){
   const d=new Float32Array(n*7),w=new Float32Array(n);let band=0;
   if(width[e])for(let i=1;i<s;i++){
    const q=e<2?i:i*n,t=source[q*6+(e<2?0:2)]+(e<2?m.x0:m.z0);
    const a=seamAt(profiles[e],t),b=seamAt(native[e],t),k=i*7;
    d[k]=a[1]-b[1];
    if(a[2]>=0&&b[2]>=0){
     for(let j=0;j<3;j++)d[k+1+j]=a[j+2]-b[j+2];d[k+4]=1;
    }
    d[k+5]=a[5]-b[5];d[k+6]=a[6]-b[6];
    const f=Math.max(0,1-i*step/width[e]);w[i]=f*f*(3-2*f);if(w[i]>0)band=i;
   }
   deltas.push(d);weights.push(w);bands.push(band);
  }
  // The tapered correction is identically zero outside the active bands.
  // Skip the untouched interior and avoid a temporary JS weight array on
  // every grid point. Keep the same edge accumulation order and Float32
  // correction tables, preserving the exact stitched vertex data.
  const [top,bottom,left,right]=weights,[dt,db,dl,dr]=deltas;
  for(let j=1;j<s;j++){
   const wt=top[j],wb=bottom[s-j],horizontal=wt>0||wb>0;
   const leftEnd=horizontal?s-1:bands[2],rightStart=horizontal?s:s-bands[3];
   const kz=j*7;
   for(let i=1;i<s;i++){
    if(i>leftEnd&&i<rightStart){i=rightStart-1;continue;}
    const q=j*n+i,a=q*6;
    if(vertices[a+3]<0)continue; // Do not lift the sea surface.
    const wl=left[i],wr=right[s-i],weight=wt+wb+wl+wr;
    if(weight<=0)continue;
    let sum=0,r=0,g=0,b=0,colorWeight=0,nx=0,nz=0;
    const kx=i*7;
    if(wt){
     sum+=dt[kx]*wt;r+=dt[kx+1]*wt;g+=dt[kx+2]*wt;b+=dt[kx+3]*wt;colorWeight+=dt[kx+4]*wt;
     nx+=dt[kx+5]*wt;nz+=dt[kx+6]*wt;
    }
    if(wb){
     sum+=db[kx]*wb;r+=db[kx+1]*wb;g+=db[kx+2]*wb;b+=db[kx+3]*wb;colorWeight+=db[kx+4]*wb;
     nx+=db[kx+5]*wb;nz+=db[kx+6]*wb;
    }
    if(wl){
     sum+=dl[kz]*wl;r+=dl[kz+1]*wl;g+=dl[kz+2]*wl;b+=dl[kz+3]*wl;colorWeight+=dl[kz+4]*wl;
     nx+=dl[kz+5]*wl;nz+=dl[kz+6]*wl;
    }
    if(wr){
     sum+=dr[kz]*wr;r+=dr[kz+1]*wr;g+=dr[kz+2]*wr;b+=dr[kz+3]*wr;colorWeight+=dr[kz+4]*wr;
     nx+=dr[kz+5]*wr;nz+=dr[kz+6]*wr;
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
 }
 function face(a,b,c){indices[nextIndex++]=a;indices[nextIndex++]=b;indices[nextIndex++]=c;}
 // Interior grid is unchanged topologically; only its outer ring is replaced.
 const interior=seamInteriorIndices(s);
 indices.set(interior);nextIndex=interior.length;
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
 // The stitched edge and tapered interior may exceed native sampled
 // heights. Compute the actual staged geometry extent in its producer.
 let lo=Infinity,hi=-Infinity;
 for(let i=1;i<vertices.length;i+=6){const y=vertices[i];if(y<lo)lo=y;if(y>hi)hi=y;}
 return {vertices,styleNormals:normals,indices,drawBounds:terrainDrawBounds(m.x0,m.z0,m.size,lo,hi)};
}
// Preserve the immutable base GPU buffers. A new stitched version is
// built away from the rendered buffers and installed atomically. Ground
// and landing restore by swapping handles, not by uploading base arrays.
function seamPlanSame(a,b){
 return !!a&&!!b&&a.width.every((w,i)=>w===b.width[i])&&a.edges.every((p,i)=>seamSame(p,b.edges[i]));
}
function terrainSeamKey(leaves){
 const a=[],b=[];
 for(const {m,mask} of leaves)(mask>=0?a:b).push(m.serial);
 return a.sort((x,y)=>x-y).join(',')+'|'+b.sort((x,y)=>x-y).join(',');
}
function seamBuffer(target,data){
 const b=gl.createBuffer();
 if(!b)throw Error('Terrain seam buffer unavailable');
 try{gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);}
 catch(e){gl.deleteBuffer(b);throw e;}
 return b;
}
function seamStage(data,withNormals){
 if(!data)return null;
 let b=null,styleB=null,ib=null;
 try{
  b=seamBuffer(gl.ARRAY_BUFFER,data.vertices);
  if(withNormals)styleB=seamBuffer(gl.ARRAY_BUFFER,data.styleNormals);
  ib=seamBuffer(gl.ELEMENT_ARRAY_BUFFER,data.indices);
 }catch(e){for(const v of [b,styleB,ib])if(v)gl.deleteBuffer(v);throw e;}
 const bytes=data.vertices.byteLength+(withNormals?data.styleNormals.byteLength:0)+data.indices.byteLength;
 meshBytes+=bytes;
 return {b,styleB,ib,n:data.indices.length,bytes,drawBounds:data.drawBounds||null};
}
function seamRelease(stage){
 if(!stage)return;
 gl.deleteBuffer(stage.b);if(stage.styleB)gl.deleteBuffer(stage.styleB);gl.deleteBuffer(stage.ib);
 meshBytes-=stage.bytes;
}
function installTerrainSeam(m,stage,plan=null,version=0){
 if(!m.baseB){m.baseB=m.b;m.baseStyleB=m.styleB;}
 seamRelease(m.seamStage);
 m.seamStage=stage;m.seamIB=stage?.ib||null;
 m.b=stage?.b||m.baseB;m.styleB=stage?.styleB||m.baseStyleB;
 m.ib=stage?.ib||m.baseIB;m.n=stage?.n||m.baseN;
 m.seamBytes=stage?.bytes||0;m.seamPlan=plan;m.seamVersion=version;
}
function restoreTerrainSeam(m){
 if(m.seamStage||m.seamPlan||m.seamVersion)installTerrainSeam(m,null);
}
// Correct synchronous fallback for missing workers, uncovered newly visible
// terrain, and runway refinement. The worker uses these same pure functions.
function updateTerrainSeams(leaves,grounded){
 if(grounded){
  terrainSeamLayout="";
  for(const {m} of leaves)restoreTerrainSeam(m);
  return leaves;
 }
 const key=terrainSeamKey(leaves);
 if(key===terrainSeamLayout)return leaves;
 const primary=leaves.filter(e=>e.mask>=0).map(e=>e.m),overlays=leaves.filter(e=>e.mask<0).map(e=>e.m);
 for(const [m,plan] of seamPlan(primary,overlays)){
  if(seamPlanSame(plan,m.seamPlan))continue;
  installTerrainSeam(m,seamStage(seamGeometry(m,plan),!!m.styleB),plan);
 }
 terrainSeamLayout=key;
 return leaves;
}
