// Targeted intermediate trail support. Compare the same native dirt mesh
// against ordinary Low 120m terrain (10m cells) and the aligned 5m grid.
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';
const base=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
const read=(p,b)=>b?execFileSync('git',['show',b+':'+p],{encoding:'utf8',maxBuffer:10e6}):fs.readFileSync(p,'utf8');
const worker=JSON.parse(read('dist/game.js').split('\n').find(l=>l.startsWith('const WORKER_CODE=')).slice('const WORKER_CODE='.length,-1));
const startup=read('src/core/startup.js'),structures=read('src/campaign/structures.js'),stream=read('src/render/streaming.js'),frame=read('src/core/frame.js');
const ctx=vm.createContext({assert});
vm.runInContext(worker+'\nconst SIZE=960,cfg={quality:0,groundDetail:0,adaptive:0};\n'+startup.slice(startup.indexOf('function runwayApproachTile'),startup.indexOf('const initialTiles'))+structures.slice(structures.indexOf('function timberCrossing'),structures.indexOf('function makeStation'))+stream.slice(stream.indexOf('function terrainDetailReach'))+`
const tileList=[...trailSupport120].flatMap(([x,rows])=>[...rows].map(z=>[x,z]));
const terrainByGrid=new Map(),sites=[];
function terrainAt(x,z,S){const size=120,tx=Math.floor(x/size),tz=Math.floor(z/size),key=tx+','+tz+','+S;let m=terrainByGrid.get(key);if(!m){m={x0:tx*size,z0:tz*size,S,ys:new Map()};terrainByGrid.set(key,m)}const N=S+1,step=size/S,fx=(x-m.x0)/step,fz=(z-m.z0)/step,i=Math.min(S-1,Math.floor(fx)),j=Math.min(S-1,Math.floor(fz)),u=fx-i,v=fz-j;function h(i,j){const k=j*N+i;if(!m.ys.has(k))m.ys.set(k,Math.fround(Math.max(0,terrainVertexSample(m.x0+i*step,m.z0+j*step,step,size).h)));return m.ys.get(k)}return u+v<=1?h(i,j)+(h(i+1,j)-h(i,j))*u+(h(i,j+1)-h(i,j))*v:h(i+1,j+1)+(h(i,j+1)-h(i+1,j+1))*(1-u)+(h(i+1,j)-h(i+1,j+1))*(1-v)}
function ribbonHeight(tris,x,z){let h=-Infinity;for(const [a,b,c] of tris){const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],det=ux*vz-uz*vx,u=((x-a[0])*vz-(z-a[2])*vx)/det,v=(ux*(z-a[2])-uz*(x-a[0]))/det;if(u>=-1e-7&&v>=-1e-7&&u+v<=1+1e-7)h=Math.max(h,a[1]+(b[1]-a[1])*u+(c[1]-a[1])*v)}return h}
for(const s of stationList.filter(s=>s.trail)){
 let oldBuried=0,newBuried=0,n=0,oldWorst=-Infinity,newWorst=-Infinity,oldBridge=0,newBridge=0,bridgeN=0,bridgeCenter=0,bridgeWorst=-Infinity,worstPoint=null;const keys=new Set();
 for(let i=1;i<s.trail.length;i++){
  const [ax,ay,az]=s.trail[i-1],[bx,by,bz]=s.trail[i],dx=bx-ax,dz=bz-az,L=Math.hypot(dx,dz),bridge=timberCrossing(s,i),tris=[];
  if(!bridge)dirtTrailRibbon(s,i,(a,b,c,d)=>tris.push([a,b,c],[a,c,d]),[]);
  for(let j=0;j<=Math.ceil(L);j++){const t=j/Math.ceil(L);for(const r of [-2.5,-1.25,0,1.25,2.5]){
   const lx=ax+t*dx-r*dz/L,lz=az+t*dz+r*dx/L,x=s.x+lx,z=s.z+lz,tx=Math.floor(x/120),tz=Math.floor(z/120),key=tx+','+tz;
   assert.ok(trailSupport120.get(tx)?.has(tz),'every real ribbon sample supported');keys.add(key);
   assert.equal(resolutionFor(tx,tz,120),24);
   const surface=bridge?s.y+lerp(ay,by,t)+.07:ribbonHeight(tris,lx,lz),a=terrainAt(x,z,12)-surface,b=terrainAt(x,z,24)-surface;
   assert.ok(Number.isFinite(surface));
   if(bridge){bridgeN++;if(a>.001)oldBridge++;if(b>.001){newBridge++;if(!r)bridgeCenter++;}bridgeWorst=Math.max(bridgeWorst,b);continue;}
   n++;if(a>.001)oldBuried++;if(b>.001)newBuried++;if(a>oldWorst){oldWorst=a;worstPoint=[x,z,dx/L,dz/L];}newWorst=Math.max(newWorst,b);
  }}
 }
 sites.push({site:s.name,tiles:keys.size,n,oldBuried,newBuried,oldWorst,newWorst,bridgeN,oldBridge,newBridge,bridgeCenter,bridgeWorst,worstPoint});
}
assert.equal(sites.reduce((sum,r)=>sum+r.newBuried,0),0);
assert.ok(sites.reduce((sum,r)=>sum+r.oldBuried,0)>100);
// Every actual common Float32 sample/normal/colour is unchanged, and the
// new 120m grid matches every adjacent 60m child at its original Low grid.
let shared=0,childSamples=0,oldVertices=0,newVertices=0,oldTriangles=0,newTriangles=0,waterTiles=0;
function compare(a,ai,b,bi,dx=0,dz=0){for(let k=0;k<6;k++){const shift=k===0?dx:k===2?dz:0;assert.equal(a.vertices[ai*6+k]+shift,b.vertices[bi*6+k]);}for(let k=0;k<2;k++)assert.equal(a.styleNormals[ai*2+k],b.styleNormals[bi*2+k]);}
for(const [x,z] of tileList){const a=buildTerrain(x,z,12,120),b=buildTerrain(x,z,24,120);
 assert.equal(a.indices.length/3,384);assert.equal(b.indices.length/3,1344);
 for(let j=0;j<=12;j++)for(let i=0;i<=12;i++){compare(a,j*13+i,b,2*j*25+2*i);shared++;}
 for(let dz=0;dz<2;dz++)for(let dx=0;dx<2;dx++){const c=buildTerrain(x*2+dx,z*2+dz,12,60);for(let j=0;j<=12;j++)for(let i=0;i<=12;i++){compare(c,j*13+i,b,(dz*12+j)*25+dx*12+i,dx*60,dz*60);childSamples++;}}
 oldVertices+=a.vertices.length/6;newVertices+=b.vertices.length/6;oldTriangles+=a.indices.length/3;newTriangles+=b.indices.length/3;waterTiles+=+(a.water.length>0||b.water.length>0);
}
function resolutionRecords(){const out=[];for(const s of stationList){const x=Math.floor(s.x/120),z=Math.floor(s.z/120);for(let j=-3;j<=3;j++)for(let i=-6;i<=6;i++)for(let q=0;q<3;q++)for(let g=0;g<3;g++)for(const size of [60,120,240,480,960]){cfg.quality=q;cfg.groundDetail=g;out.push([x+i,z+j,size,q,g,resolutionFor(x+i,z+j,size)]);}}return out;}
let lodX=0,lodZ=0,grounded=true,swim=false,photo=null,zoomLOD=1,localVillage=null,tick=1,realDt=.016,active=true;
const chunks=new Map(),onGround=()=>true,renderScale=1,groundRenderScale=1;
function node(x,z,size){return terrainNode(x,z,size,lodX,lodZ);}
function ready(tile){let m=chunks.get(tile.k);if(!m){m={id:tile.k,size:tile.size,x0:tile.x*tile.size,z0:tile.z*tile.size,segments:tile.segments,used:tick};chunks.set(tile.k,m);}return true;}
function visible(tile){return tile.dist<Math.max(95,tile.size*.72)||tile.dist<tile.size*2.8+1000;}
function select(x,z){
 lodX=x;lodZ=z;cfg.quality=cfg.groundDetail=0;chunks.clear();tick++;let nextGroundLeaves=new Map(),groundVisible=[];
`+frame.slice(frame.indexOf('let terrainLeaves=[];'),frame.indexOf('\nlet roots='))+`
 const root=15360,rx=Math.floor(x/root),rz=Math.floor(z/root),roots=[];for(let j=rz-1;j<=rz+1;j++)for(let i=rx-1;i<=rx+1;i++)roots.push(node(i,j,root));roots.sort((a,b)=>a.dist-b.dist);for(const t of roots)visit(t,true);
 return terrainLeaves.map(({m,mask})=>[m.id,mask]);
}
function routes(){const out=[];for(const s of stationList.filter(s=>s.trail))for(let i=1;i<s.trail.length;i++){const a=s.trail[i-1],b=s.trail[i];for(const t of [0,.5,1])for(const side of [0,25]){const dx=b[0]-a[0],dz=b[2]-a[2],L=Math.hypot(dx,dz);out.push(select(s.x+lerp(a[0],b[0],t)-side*dz/L,s.z+lerp(a[2],b[2],t)+side*dx/L));}}return out;}
`,ctx);
const result=vm.runInContext('({sites,tileList,shared,childSamples,oldVertices,newVertices,oldTriangles,newTriangles,waterTiles})',ctx);
console.log('Intermediate dirt/bridge surface support:',JSON.stringify(result,null,2));
if(base){
 const oldStartup=read('src/core/startup.js',base),oldFrame=read('src/core/frame.js',base),oldStream=read('src/render/streaming.js',base),old=vm.createContext({assert});
 const oldWorker=JSON.parse(read('dist/game.js',base).split('\n').find(l=>l.startsWith('const WORKER_CODE=')).slice('const WORKER_CODE='.length,-1));
 // Reuse the actual fixture functions, independent of the new table.
 const readback=vm.runInContext('[resolutionRecords.toString(),node.toString(),ready.toString(),visible.toString(),routes.toString()]',ctx);
 vm.runInContext(oldWorker+'\nconst SIZE=960,cfg={quality:0,groundDetail:0,adaptive:0};\n'+oldStartup.slice(oldStartup.indexOf('function runwayApproachTile'),oldStartup.indexOf('const initialTiles'))+oldStream.slice(oldStream.indexOf('function terrainDetailReach'))+`\nlet lodX=0,lodZ=0,grounded=true,swim=false,photo=null,zoomLOD=1,localVillage=null,tick=1,realDt=.016,active=true;const chunks=new Map(),onGround=()=>true,renderScale=1,groundRenderScale=1;\n`+readback.slice(0,4).join('\n')+`\nfunction select(x,z){lodX=x;lodZ=z;cfg.quality=cfg.groundDetail=0;chunks.clear();tick++;let nextGroundLeaves=new Map(),groundVisible=[];\n`+oldFrame.slice(oldFrame.indexOf('let terrainLeaves=[];'),oldFrame.indexOf('\nlet roots='))+`\nconst root=15360,rx=Math.floor(x/root),rz=Math.floor(z/root),roots=[];for(let j=rz-1;j<=rz+1;j++)for(let i=rx-1;i<=rx+1;i++)roots.push(node(i,j,root));roots.sort((a,b)=>a.dist-b.dist);for(const t of roots)visit(t,true);return terrainLeaves.map(({m,mask})=>[m.id,mask]);}\n`+readback[4],old);
 const a=vm.runInContext('resolutionRecords()',ctx),b=vm.runInContext('resolutionRecords()',old),keys=new Set(result.tileList.map(k=>k.join(',')));let changed=0;
 assert.equal(a.length,b.length);for(let i=0;i<a.length;i++){assert.equal(JSON.stringify(a[i].slice(0,5)),JSON.stringify(b[i].slice(0,5)));if(a[i][5]!==b[i][5]){const [x,z,S,q,g,n]=a[i];assert.ok(S===120&&g===0&&n===24&&b[i][5]===12&&keys.has(x+','+z));changed++;}}
 const current=vm.runInContext('routes()',ctx),previous=vm.runInContext('routes()',old);let framesChanged=0,added=0,maxExtra=0,maxSupport=0;
 for(let i=0;i<current.length;i++){const A=current[i],B=previous[i];assert.equal(A.length,B.length);let extra=0,support=0;for(let j=0;j<A.length;j++){const x=A[j][0].split(',').map(Number),z=B[j][0].split(',').map(Number);assert.equal(JSON.stringify(x.slice(0,3)),JSON.stringify(z.slice(0,3)));assert.equal(A[j][1],B[j][1]);if(x[3]!==z[3]){assert.ok(x[2]===120&&x[3]===24&&z[3]===12&&keys.has(x[0]+','+x[1]));support++;extra+=960;}}if(extra)framesChanged++;added+=extra;maxExtra=Math.max(maxExtra,extra);maxSupport=Math.max(maxSupport,support);}
 console.log('Exact targeted resolution/selection:',{resolutionCases:a.length,changed,routeFrames:current.length,framesChanged,addedNominalTriangles:added,maxExtra,maxSupport});
}
