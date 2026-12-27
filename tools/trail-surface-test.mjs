// The actual Float32 terrain reconstruction and native dirt ribbon agree
// with the shared terminal field grade, including angles and both shoulders.
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';import {createHash} from 'node:crypto';
const read=p=>fs.readFileSync(p,'utf8'),prefix='const WORKER_CODE=';
function worker(bundle){return JSON.parse(bundle.split('\n').find(l=>l.startsWith(prefix)).slice(prefix.length,-1));}
const startup=read('src/core/startup.js'),structures=read('src/campaign/structures.js'),base=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
const context=vm.createContext({assert});
const result=vm.runInContext(worker(read('dist/game.js'))+'\nconst SIZE=960,cfg={};\n'+startup.slice(startup.indexOf('function runwayApproachTile'),startup.indexOf('const initialTiles'))+structures.slice(structures.indexOf('function timberCrossing'),structures.indexOf('function makeStation'))+`
let samples=0,oldBuried=0,newBuried=0,oldWorst=-Infinity,newWorst=-Infinity,maxGradeError=0,maxRibbonTris=0,joins=0,terminalSamples=0,unchangedLane=0;
const terrainFixtures=[];
for(const s of stationList.filter(s=>s.trail)){
 const end=s.trail.at(-1),previous=s.trail.at(-2),len=Math.hypot(end[0]-previous[0],end[2]-previous[2]);
 function atDistance(d){return [s.x+end[0]+(previous[0]-end[0])*d/len,s.z+end[2]+(previous[2]-end[2])*d/len];}
 assert.ok(Math.abs(fieldSurface(s,...atDistance(12.999))-fieldSurface(s,...atDistance(13.001)))<.01,'continuous terminal pad');
 for(let d=0;d<=40;d+=.25){if(d>len)break;const [x,z]=atDistance(d);assert.ok(Math.abs(fieldSurface(s,x,z)-stationGrade(s,x,z,s.y))<1e-8,'shared terminal surface');terminalSamples++;}
 let stationTris=0;
 for(let i=2;i<s.trail.length;i++)dirtTrailJoin(s,i,(...a)=>{joins++;assert.ok(a.slice(0,3).flat().every(Number.isFinite))},[]);
 for(let q=0;q<3;q++){
  cfg.quality=cfg.groundDetail=q;let cache=new Map(),size=60;
  function terrainAt(x,z){const tx=Math.floor(x/size),tz=Math.floor(z/size),key=tx+','+tz;let m=cache.get(key);if(!m){m={x0:tx*size,z0:tz*size,S:resolutionFor(tx,tz,size),ys:new Map()};cache.set(key,m)}const S=m.S,N=S+1,step=size/S,fx=(x-m.x0)/step,fz=(z-m.z0)/step,i=Math.min(S-1,Math.floor(fx)),j=Math.min(S-1,Math.floor(fz)),u=fx-i,v=fz-j;function h(i,j){const k=j*N+i;if(!m.ys.has(k))m.ys.set(k,Math.fround(Math.max(0,terrainVertexSample(m.x0+i*step,m.z0+j*step,step,size).h)));return m.ys.get(k)}return u+v<=1?h(i,j)+(h(i+1,j)-h(i,j))*u+(h(i,j+1)-h(i,j))*v:h(i+1,j+1)+(h(i,j+1)-h(i+1,j+1))*(1-u)+(h(i+1,j)-h(i+1,j+1))*(1-v)}
  for(let i=1;i<s.trail.length;i++){
   if(timberCrossing(s,i))continue;
   const triangles=[];dirtTrailRibbon(s,i,(a,b,c,d)=>triangles.push([a,b,c],[a,c,d]),[]);if(q===0)stationTris+=triangles.length;
   const [ax,ay,az]=s.trail[i-1],[bx,by,bz]=s.trail[i],dx=bx-ax,dz=bz-az,L=Math.hypot(dx,dz);
   function ribbon(x,z){let h=-Infinity;for(const [a,b,c] of triangles){const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],det=ux*vz-uz*vx,u=((x-a[0])*vz-(z-a[2])*vx)/det,v=(ux*(z-a[2])-uz*(x-a[0]))/det;if(u>=-1e-7&&v>=-1e-7&&u+v<=1+1e-7)h=Math.max(h,a[1]+(b[1]-a[1])*u+(c[1]-a[1])*v)}return h}
   for(let j=0;j<=Math.ceil(L);j++){const t=j/Math.ceil(L);for(const r of [-2.5,-1.25,0,1.25,2.5]){
    const lx=ax+t*dx-r*dz/L,lz=az+t*dz+r*dx/L,x=s.x+lx,z=s.z+lz,actual=ribbon(lx,lz),previous=s.y+lerp(ay,by,t)+.07,land=terrainAt(x,z),grade=fieldSurface(s,x,z);
    assert.ok(Number.isFinite(actual),'ribbon continuous');assert.ok(Math.abs(grade-stationGrade(s,x,z,s.y))<1e-8,'terrain and player grade agree');
    if(Math.hypot(lx-end[0],lz-end[2])>=31&&Math.abs(lx)>54){assert.equal(grade,trailProfile(s,x-s.x,z-s.z).y);unchangedLane++;}
    samples++;if(land-previous>.001)oldBuried++;if(land-actual>.001)newBuried++;
    oldWorst=Math.max(oldWorst,land-previous);newWorst=Math.max(newWorst,land-actual);maxGradeError=Math.max(maxGradeError,Math.abs(actual-dirtTrailLift-grade));
   }}
  }
  // Confirm the corner reconstruction above is exactly the actual uploaded
  // Float32 grid in a terminal tile for each real preset.
  const [x,z]=atDistance(Math.min(25,len*.7)),tx=Math.floor(x/60),tz=Math.floor(z/60),S=resolutionFor(tx,tz,60),data=buildTerrain(tx,tz,S,60);
  assert.equal(Math.round(Math.sqrt(data.indices.length/6+4)-2),S);
  for(let j=0;j<=S;j++)for(let i=0;i<=S;i++)assert.equal(data.vertices[(j*(S+1)+i)*6+1],Math.fround(Math.max(0,terrainVertexSample(tx*60+i*60/S,tz*60+j*60/S,60/S,60).h)));
  terrainFixtures.push([tx,tz,S,60]);
 }
 maxRibbonTris=Math.max(maxRibbonTris,stationTris);
}
assert.ok(oldBuried>100&&oldWorst>1,'original metre-high path bleed reproduced');
assert.equal(newBuried,0);assert.ok(newWorst<-.001);assert.ok(maxRibbonTris<400&&maxGradeError<.16&&joins>10);
({samples,oldBuried,newBuried,oldWorst,newWorst,maxGradeError,maxRibbonTris,joins,terminalSamples,unchangedLane,terrainFixtures})
`,context);
console.log('Terminal trail grade, native dirt ribbon and near terrain:',result);
if(base){
 const previous=vm.createContext({});vm.runInContext(worker(execFileSync('git',['show',base+':dist/game.js'],{encoding:'utf8',maxBuffer:10e6})),previous);
 const hash=createHash('sha256');let vertices=0;
 for(const f of result.terrainFixtures){const a=context.buildTerrain(...f),b=previous.buildTerrain(...f);for(const k of ['vertices','indices','styleNormals','water']){const A=Buffer.from(a[k].buffer),B=Buffer.from(b[k].buffer);assert.deepEqual(A,B,'unchanged raw terrain '+f+' '+k);hash.update(A)}vertices+=a.vertices.length/6;}
 console.log('Exact raw terminal terrain and water unchanged:',{tiles:result.terrainFixtures.length,vertices,sha:hash.digest('hex')});
}
