function sample(x,z,mix=biomeMix(x,z),waterDetail=true,streams=true){if(lumenRange(x,z)<4000){
 const p=lumenSample(x,z);
 if(!p.river)p.h=terraceHeight(x,z,p.h,p.col);
 return p;
}let g=geo(x,z),base=0,amp=0,snow=0,dry=0,wet=0,ice=0,salt=0,rock=0,col=[0,0,0];for(let i=0;i<mix[1].length;i++){let k=mix[1][i],w=mix[2][i];base+=land(g,k)*w;amp+=(flatBiomes.has(k)?.08:1)*w;snow+=(snowBiomes.has(k)?1:0)*w;dry+=(dryBiomes.has(k)?1:0)*w;wet+=(wetBiomes.has(k)?1:0)*w;ice+=([16,52].includes(k)?1:0)*w;salt+=([12,62].includes(k)?1:0)*w;rock+=([2,3,8,10,14,15,19,20,27,28,29,31,36,37,38,39,40,41,42,43,44,45,49,50,53,54,55,56,58,61].includes(k)?1:0)*w;for(let c=0;c<3;c++)col[c]+=palettes[k][c]*w}let h=extremeHeight(x,z,base+amp*micro(x,z)),w=waterDetail?(streams||lowlandSites.has(mix[0])?hydrology(x,z,h,mix[0],mix[3]):localFeature(x,z,mix[0],h)):null;if(base<0&&h>0){col=[.26,.36,.22];wet=.3;rock=.55;}if(w){h=w.h;let bank=w.bank||0,sed=w.kind===1?[.58,.48,.30]:w.kind===2?[.28,.26,.18]:[.39,.35,.27];for(let c=0;c<3;c++)col[c]=lerp(col[c],sed[c],bank*.82);}if(!w||w.depth<=0)h=terraceHeight(x,z,h,col);return {h,river:w&&w.depth>0?1:0,pool:w&&w.kind?1:0,waterDepth:w?w.depth:-1,hasWater:!!w,waterLevel:w?w.level:h-1,waterGrade:w?w.grade:0,flowX:w?.flowX||0,flowZ:w?.flowZ||0,waterKind:w?w.kind:0,col,snow,dry,wet,ice,salt,rock,k:mix[0],b:g.broad,geologyMix:mix[1].length>1?[mix[1],mix[2]]:null};}

// Indexed terrain, local coordinates, smooth per-vertex material and slope shading.
// One scalar encoded alongside the existing RGB water color, avoiding a
// larger vertex buffer. Coarse triangles cannot produce a broad white shore.
function shoreMaterial(depth,step,green){
 const wet=1-smooth(.025,.52,Math.max(0,depth));
 const strength=wet*Math.min(1,8/Math.max(1,step));
 return 2+Math.round(strength*100)+green;
}
// Packed signed current vectors in the spare integer bits of the water's
// blue channel. Decode BEFORE interpolation; RGB and shore flags are intact.
// A zero vector leaves calm lakes, oceans and marsh pools entirely unchanged.
function flowMaterial(x,z,blue){
 const X=Math.max(-8,Math.min(8,Math.round(x*8))),Z=Math.max(-8,Math.min(8,Math.round(z*8)));
 return X||Z?2+(X+8)*17+Z+8+blue:blue;
}
// Adjacent mesh levels repeatedly sample coincident grid vertices. The
// world generator is deterministic; cache only the unmodified base sample.
// Separate detail modes preserve the existing hydrology and settlement rules.
const terrainVertexCache=new Map(),terrainEdgeCache=new Map();
function rememberTerrain(cache,key,value,limit){
 if(cache.size>=limit){let n=limit>>3;for(const k of cache.keys()){cache.delete(k);if(!--n)break}}
 cache.set(key,value);return value;
}
function terrainVertexSample(x,z,step,tile){
 const mode=step<=48?3:step<=100?2:tile<=1920?1:0;
 const key=x+","+z+","+mode;
 const cached=terrainVertexCache.get(key);if(cached!==undefined)return cached;
 const mix=biomeMix(x,z),waterDetail=mode>=2||mode===1&&lowlandSites.has(mix[0]);
 return rememberTerrain(terrainVertexCache,key,sample(x,z,mix,waterDetail,mode===3),24000);
}
function terrainEdgeHeight(x,z,waterDetail){
 const key=x+","+z+","+(waterDetail?1:0);
 if(terrainEdgeCache.has(key))return terrainEdgeCache.get(key);
 const value=Math.max(0,waterDetail?height(x,z):terraceHeight(x,z,naturalHeight(x,z)));
 return rememberTerrain(terrainEdgeCache,key,value,12000);
}
// A local sky-access approximation from the four already-sampled
// neighbours. Flat slopes and convex ridges have no occlusion.
function terrainCavity(h,l,r,b,f,step){
 const bowl=(l+r+b+f-4*h)/(4*step);
 return .19*smooth(.035,.34,bowl);
}
// Material slope and cavity are sampled on one fixed world grid, NOT the
// current render mesh. Interpolate the four gradient nodes so neighboring
// LODs share the same color and normal at coincident world positions. The
// cache keeps fine terrain from repeatedly probing the same coarse field.
const terrainStyleGrid=96,terrainStyleCache=new Map();
function terrainStyleNode(i,j){
 const key=i+','+j;let result=terrainStyleCache.get(key);if(result)return result;
 const x=i*terrainStyleGrid,z=j*terrainStyleGrid,d=terrainStyleGrid;
 const h=terrainEdgeHeight(x,z,false),l=terrainEdgeHeight(x-d,z,false),r=terrainEdgeHeight(x+d,z,false),
  b=terrainEdgeHeight(x,z-d,false),f=terrainEdgeHeight(x,z+d,false);
 result=[(r-l)/(2*d),(f-b)/(2*d),terrainCavity(h,l,r,b,f,d)*.62];
 return rememberTerrain(terrainStyleCache,key,result,12000);
}
// Fine meshes repeatedly interpolate the same few 96 m shading nodes.
// Retain immutable node references only for this mesh; the shared bounded
// world cache remains the source of every first lookup. Coarse tiles have
// little reuse and keep the original lookup path.
function terrainStyleLookup(x0,z0,tile,step){
 if(step>=terrainStyleGrid)return terrainStyleNode;
 const ix=Math.floor(x0/terrainStyleGrid),iz=Math.floor(z0/terrainStyleGrid),
  width=Math.ceil(tile/terrainStyleGrid)+2,local=new Array(width*width);
 return (i,j)=>{
  const k=(j-iz)*width+i-ix;
  return local[k]||(local[k]=terrainStyleNode(i,j));
 };
}
function terrainStyleAt(x,z,nodeAt=terrainStyleNode){
 const ix=Math.floor(x/terrainStyleGrid),iz=Math.floor(z/terrainStyleGrid),
  fx=x/terrainStyleGrid-ix,fz=z/terrainStyleGrid-iz;
 const a=nodeAt(ix,iz);
 if(fx===0&&fz===0)return a;
 const b=fx?nodeAt(ix+1,iz):a,c=fz?nodeAt(ix,iz+1):a,
  d=fx&&fz?nodeAt(ix+1,iz+1):fx?b:c;
 return [lerp(lerp(a[0],b[0],fx),lerp(c[0],d[0],fx),fz),
  lerp(lerp(a[1],b[1],fx),lerp(c[1],d[1],fx),fz),
  lerp(lerp(a[2],b[2],fx),lerp(c[2],d[2],fx),fz)];
}
// BiomeMix already blends height, soil tint and other major attributes.
// Do the same for steep rock: dominant-biome IDs alone make an abrupt
// sandstone/limestone switch at nearest-site boundaries. Blend complete
// stratum signals, not their frequencies (which would slide stripes in y).
function terrainMixedGeology(mix,h,phase,base,cliff){
 const stone=[0,0,0];let layer=0;
 for(let i=0;i<mix[0].length;i++){
  const g=geologyStyle(mix[0][i]),w=mix[1][i];
  for(let k=0;k<3;k++)stone[k]+=(base[k]+(g.stone[k]-base[k])*.61)*w;
  layer+=g.layer*Math.sin(h*g.frequency+phase)*w;
 }
 return [stone,1+cliff*layer];
}
function buildTerrain(ix,iz,segments,tile){let S=segments,N=S+1,step=tile/S,x0=ix*tile,z0=iz*tile,samples=new Array(N*N),ys=new Float32Array(N*N),minY=1e9,maxY=-1e9;
 const village=step<=10&&townAt(x0+tile/2,z0+tile/2,tile/2);
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){let q=j*N+i,x=x0+i*step,z=z0+j*step;
 let p=terrainVertexSample(x,z,step,tile);
 // Broad lowland bends need fewer vertices across the channel than upland streams.
 if(step>20&&p.hasWater&&p.waterKind===0){
  const spacing=lowlandSites.has(p.k)?32:16;
  if(step>spacing)return buildTerrain(ix,iz,Math.ceil(tile/spacing),tile);
 }
 if(village&&!p.river)p={...p,h:foundationHeight(village,x0+i*step,z0+j*step,p.h,step)};
 samples[q]=p;ys[q]=Math.max(0,p.h);minY=Math.min(minY,ys[q]);maxY=Math.max(maxY,ys[q])}
let vertices=new Float32Array((N*N+4*N)*6),indices=new Uint16Array((S*S*2+S*8)*3),styleNormals=new Int8Array((N*N+4*N)*2),vcount=0,icount=0;
function put(x,y,z,c,gx=0,gz=0){let index=vcount++,a=index*6,b=index*2,norm=Math.hypot(1,gx,gz);
 vertices[a]=x;vertices[a+1]=y;vertices[a+2]=z;vertices[a+3]=c[0];vertices[a+4]=c[1];vertices[a+5]=c[2];
 styleNormals[b]=Math.round(-gx/norm*127);styleNormals[b+1]=Math.round(-gz/norm*127);
}function face(a,b,c){indices[icount++]=a;indices[icount++]=b;indices[icount++]=c;}
const styleNodeAt=terrainStyleLookup(x0,z0,tile,step);
for(let j=0;j<N;j++)for(let i=0;i<N;i++){let q=j*N+i,p=samples[q],h=ys[q],x=x0+i*step,z=z0+j*step,style=terrainStyleAt(x,z,styleNodeAt),gx=style[0],gz=style[1],slope=Math.hypot(gx,gz),light=.54+.46*sat((-.61*gx+.78-.23*gz)/Math.hypot(1,gx,gz)),patch=noise(x/1100+3,z/1100-7),fine=noise(x/110,z/110),c=p.col.slice();
if(p.h<=0){let shall=smooth(-180,0,p.h),deep=[.055,.20,.29],shoal=[.19,.49,.46];c=deep.map((v,k)=>lerp(v,shoal[k],shall));light=1;}else{let cliff=smooth(.32,1.35,slope)*(.75+.25*p.rock)*(1-.7*p.salt),snowline=lerp(4350,1420,p.snow)+650*(patch-.5)+550*p.dry,snow=smooth(snowline-250,snowline+500,h)*(1-.72*smooth(.60,1.9,slope));snow=Math.max(snow,p.ice*.88);let shore=(1-smooth(0,32,h))*(.35+.65*p.wet)*(1-.7*p.salt),band=.94+.11*(patch-.5)+.07*(fine-.5)+p.rock*.065*Math.sin(h*.037+patch*2);let geoStyle=p.lumen?lumenGeology:geologyStyle(p.k),baseStone=[lerp(.416,.63,p.dry),lerp(.443,.386,p.dry),lerp(.49,.26,p.dry)],stone=p.lumen?[.385,.407,.408]:p.geologyMix?null:geologyColor(p.k,baseStone,.61);
const phase=noise(x/60,z/60)*2.5;let stratum=1+cliff*geoStyle.layer*Math.sin(h*geoStyle.frequency+phase);
if(!p.lumen&&p.geologyMix)[stone,stratum]=terrainMixedGeology(p.geologyMix,h,phase,baseStone,cliff);for(let k=0;k<3;k++){c[k]=lerp(c[k],stone[k],cliff);c[k]=lerp(c[k],(p.lumen?[.51,.485,.385]:[.71,.63,.46])[k],shore);c[k]=lerp(c[k],[.85,.89,.92][k],snow);c[k]*=band*light*stratum;}}if(p.h>0&&p.waterDepth>0){let muddy=[.23,.22,.16];for(let k=0;k<3;k++)c[k]=lerp(c[k],muddy[k],smooth(0,.7,p.waterDepth)*.82);}if(p.h>0&&light<.87){
 const shade=(.87-light)*.27;c[2]+=shade;c[1]+=shade*.39;
 }
 // Identical border samples at equal LOD, with coarse-mesh curvature
 // attenuated to keep the existing LOD blend subtle. Water is unchanged.
 if(p.h>0&&(!p.hasWater||p.lumen&&p.waterDepth<=0)){
  const ao=style[2];
  for(let k=0;k<3;k++)c[k]*=1-ao;
 }
 // Only the sea-level terrain carries a swell tag. Retain the negative
 // water flag and fractional red tint without another vertex attribute.
 if(p.h<=0)c[0]=-(2+Math.round(100*smooth(2,32,-p.h))+c[0]);
 put(i*step,h,j*step,c,gx,gz);}
for(let j=0;j<S;j++)for(let i=0;i<S;i++){let a=j*N+i,b=a+1,c=a+N,d=c+1;face(a,b,c);face(b,d,c)}
// Downward skirts hide LOD cracks, and share the surface's original vertices.
for(let e=0;e<4;e++){let base=vcount,edge=[];for(let i=0;i<N;i++){let q=e===0?i:e===1?S*N+i:e===2?i*N:i*N+S,a=q*6;edge.push(q);put(vertices[a],vertices[a+1]-Math.max(tile>=960?120:2.5,step*2.5),vertices[a+2],[vertices[a+3],vertices[a+4],vertices[a+5]]);
 styleNormals[(vcount-1)*2]=styleNormals[q*2];styleNormals[(vcount-1)*2+1]=styleNormals[q*2+1];}for(let i=0;i<S;i++){face(edge[i],edge[i+1],base+i);face(edge[i+1],base+i+1,base+i)}}// Water is a second mesh over the recessed bed, clipped at the interpolated shoreline.
const wet=terrainWaterMesh(samples,ys,N,step);
return {vertices,indices,styleNormals,...wet,x0,z0,minY,maxY};}

// Row-major triangles reuse grid vertices. Keep only two rows of immutable
// point coordinates and their lazily packed output, never a second mesh-wide
// cache. Cut points remain local to each triangle to preserve edge arithmetic.
const terrainWaterShallow=[[.25,.40,.36],[.25,.43,.33],[.25,.32,.21],[.26,.50,.48]],
 terrainWaterDark=[[.055,.21,.24],[.055,.21,.24],[.09,.17,.12],[.043,.225,.27]];
function terrainWaterMesh(samples,ys,N,step){
 const S=N-1,water=[];let waterMinY=Infinity,waterMaxY=-Infinity,points=null;
 function wp(q){
  points??=new Array(2*N);
  const k=q%(2*N),prior=points[k];if(prior&&prior.q===q)return prior;
  const p=samples[q],x=(q%N)*step,z=Math.floor(q/N)*step;
  return points[k]={q,x,z,h:ys[q],d:p.h>0&&p.hasWater?p.waterDepth:-Math.max(1,step*.35),grade:p.waterGrade,flowX:p.flowX||0,flowZ:p.flowZ||0,kind:p.waterKind,packed:null};
 }
 function cutWater(A,B){
  const t=A.d/(A.d-B.d);
  return {x:lerp(A.x,B.x,t),z:lerp(A.z,B.z,t),h:lerp(A.h,B.h,t),d:0,grade:lerp(A.grade,B.grade,t),flowX:lerp(A.flowX,B.flowX,t),flowZ:lerp(A.flowZ,B.flowZ,t),kind:A.d>0?A.kind:B.kind,packed:null};
 }
 function emitWater(p){
  let packed=p.packed;
  if(!packed){
   const k=p.kind===3?3:p.kind===2?2:p.kind===1?1:0,
    deep=smooth(0,k===3?14:2.2,p.d),foam=smooth(.10,.5,p.grade)*smooth(.05,.6,p.d)*.85,
    shallow=terrainWaterShallow[k],dark=terrainWaterDark[k];
   const r=lerp(lerp(shallow[0],dark[0],deep),.66,foam),
    g=lerp(lerp(shallow[1],dark[1],deep),.79,foam),
    b=lerp(lerp(shallow[2],dark[2],deep),.81,foam);
   packed=p.packed=[p.h+Math.max(0,p.d)+.025,-Math.max(.001,r),shoreMaterial(p.d,step,g),flowMaterial(p.flowX,p.flowZ,b)];
  }
  const y=packed[0];if(y<waterMinY)waterMinY=y;if(y>waterMaxY)waterMaxY=y;
  water.push(p.x,y,p.z,packed[1],packed[2],packed[3]);
 }
 function wetTri(a,b,c){
  const A=wp(a),B=wp(b),C=wp(c);
  if(Math.max(A.d,B.d,C.d)<=.015)return;
  if(A.d>0&&B.d>0&&C.d>0){emitWater(A);emitWater(B);emitWater(C);return;}
  const poly=[],src=[A,B,C];
  for(let j=0;j<3;j++){const p=src[j],q=src[(j+1)%3];if(p.d>0)poly.push(p);if((p.d>0)!==(q.d>0))poly.push(cutWater(p,q));}
  for(let j=1;j+1<poly.length;j++){emitWater(poly[0]);emitWater(poly[j]);emitWater(poly[j+1]);}
 }
 for(let j=0;j<S;j++)for(let i=0;i<S;i++){
  const a=j*N+i,b=a+1,c=a+N,d=c+1;
  if(samples[a].river||samples[b].river||samples[c].river||samples[d].river){wetTri(a,b,c);wetTri(b,d,c);}
 }
 return {water:new Float32Array(water),waterMinY,waterMaxY};
}
