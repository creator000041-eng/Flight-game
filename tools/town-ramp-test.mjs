// Real 1m town terrain support, both signed doorway orientations, and the
// shared triangulated approach. Optional original source comparison.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const path='src/game/settlements.js',src=fs.readFileSync(path,'utf8');
const base=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
const before=base?execFileSync('git',['show',base+':'+path],{encoding:'utf8'}):null;
const code=JSON.parse(fs.readFileSync('dist/game.js','utf8').split('\n').find(s=>s.startsWith('const WORKER_CODE=')).slice('const WORKER_CODE='.length,-1));
const deck=src.slice(src.indexOf('const deckRise='),src.indexOf('function cacheSpot('));
const ramp=src.slice(src.indexOf('const doorHalf='),src.indexOf('// Small, deterministic street furniture'));
const oldFoot=before?before.slice(before.indexOf('function footGround('),before.indexOf('// Small, deterministic street furniture')):src.slice(src.indexOf('function footGround('),src.indexOf('// Small, deterministic street furniture')).replace('townRampHeight(t,p,x-t.x-p.x,out)','lerp(houseFloor(t,p),p.floor,out/rampLength)');
const result=new Function('assert',code.slice(0,code.lastIndexOf('onmessage=e=>'))+'\n'+deck+'\n'+ramp+'\n'+oldFoot.replace('function footGround(','function beforeFootGround(')+`
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let pos=[0,0,0],mode='walk',jumpHeight=0,activeTown=null;
let towns=[],badBefore=new Set(),badAfter=new Set(),steps=0,maxUp=0,maxDown=0,maxClip=0,maxLip=0,checks=0,wetCenters=0;
for(let j=-24;j<=24&&towns.length<160;j++)for(let i=-24;i<=24&&towns.length<160;i++){
 const c=townCandidate(i,j);if(!c)continue;const t=townSite(c);if(t)towns.push(t);
}
if(!towns.some(t=>t.id==='-12,-8'))towns.push(townSite(townCandidate(-12,-8)));
function vertex(t,x,z){
 let p=terrainVertexSample(x,z,1,60);
 return Math.fround(Math.max(0,t&&!p.river?foundationHeight(t,x,z,p.h,1):p.h));
}
// The actual near-town selection uses 60m/60 segments. These four native
// grid points and diagonal interpolation match the actual terrain worker;
// station-grade overrides mirror walkGround before the mesh query.
function walkGround(x,z){
 const site=outpostAt(x,z);
 if(site){
  const exact=fieldSurface(site,x,z);if(exact!==null)return exact;
  if(site.sea&&Math.abs(x-site.x)<24&&z-site.z>=58&&z-site.z<105)return Math.max(0,height(x,z));
 }
 const X=Math.floor(x),Z=Math.floor(z),u=x-X,v=z-Z;
 const t=townAt((Math.floor(x/60)+.5)*60,(Math.floor(z/60)+.5)*60,30);
 const a=vertex(t,X,Z),b=vertex(t,X+1,Z),c=vertex(t,X,Z+1),d=vertex(t,X+1,Z+1);
 return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
}
let actualMeshChecks=0,doors=0;
const examples=[];
for(const t of towns)for(const p of t.buildings){
 activeTown=t;
 let x=t.x+p.x,z=t.z+p.z,front=z-p.side*p.sz,id=t.id+':'+p.index;
 // Verify actual near mesh vertex/triangle inputs at the sloped fixtures.
 if(t.id==='-12,-8'){
  const tx=Math.floor(x/60),tz=Math.floor(front/60),m=buildTerrain(tx,tz,60,60);
  for(let j=0;j<=60;j+=6)for(let i=0;i<=60;i+=6){
   const village=townAt((tx+.5)*60,(tz+.5)*60,30);
   assert.equal(m.vertices[(j*61+i)*6+1],vertex(village,tx*60+i,tz*60+j));actualMeshChecks++;
  }
 }
 const grid=[];
 for(let i=0;i<=townRampColumns;i++){
  const lip=townRampGround(t,p,i,townRampRows),g=[];
  for(let j=0;j<=townRampRows;j++)g.push(townRampNode(t,p,i,j,lip));
  grid.push(g);
 }
 for(const dx of [-2.1,-1.7,-1.3,-.9,-.5,0,.5,.9,1.3,1.7,2.1]){
  let previous=null,oldPrevious=null;
  for(let n=0;n<=50;n++){
   const out=5-n*.14,zz=front-p.side*out;
   pos=[x+dx,(previous??walkGround(x+dx,zz))+1.72,zz]; // prior feet
   const now=footGround(x+dx,zz),old=beforeFootGround(x+dx,zz);
   if(out<=0||out>2)assert.equal(now,old,'outside the ramp retains exact original walking surface');
   if(out>0&&out<=2){
    const ground=walkGround(x+dx,zz);maxClip=Math.max(maxClip,ground-now);
    // Independent barycentric check of the exact emitted A/B/C/D strip.
    let u=(dx+doorHalf)/(2*doorHalf)*townRampColumns,v=out/rampLength*townRampRows;
    const i=Math.min(townRampColumns-1,Math.floor(u)),j=Math.min(townRampRows-1,Math.floor(v));u-=i;v-=j;
    const a=grid[i][j],b=grid[i+1][j],c=grid[i+1][j+1],d=grid[i][j+1];
    const expected=u>=v?a*(1-u)+b*(u-v)+c*v:a*(1-v)+c*u+d*(v-u);
    assert.ok(Math.abs(now-expected)<1e-8,'collision height must agree with ramp triangles');checks++;
   }
   if(previous!==null){
    const rise=now-previous;maxUp=Math.max(maxUp,rise);maxDown=Math.max(maxDown,-rise);
    if(rise>=.4||-rise>=.6)badAfter.add(id);
    if(old-oldPrevious>=.4||oldPrevious-old>=.6){badBefore.add(id);if(examples.length<8)examples.push({id,dx,out,oldStep:old-oldPrevious,newStep:rise});}
    steps++;
   }
   previous=now;oldPrevious=old;
  }
  maxLip=Math.max(maxLip,Math.abs(townRampHeight(t,p,dx,2)-walkGround(x+dx,front-p.side*2)));
 }
 if(waterAt(x,front-p.side*2))wetCenters++;
 doors++;
}
assert.ok(badBefore.has('-12,-8:0')&&badBefore.has('-12,-8:1'),'reproduce both blocked entrances');
assert.equal(badAfter.size,0);assert.ok(maxLip<.04&&maxClip<.035&&actualMeshChecks>0);
return {towns:towns.length,doors,steps,checks,actualMeshChecks,badBefore:[...badBefore],badAfter:[...badAfter],maxUp,maxDown,maxLip,maxClip,wetCenters,examples};
`)(assert);
console.log('Actual town ramp profiles:',JSON.stringify(result));
