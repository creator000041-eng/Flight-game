import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(p,'utf8');
const stationSrc=read('src/campaign/structures.js');
const landmarkSrc=read('src/world/landmarks.js');
const outpostSrc=read('src/world/outposts.js').split('const stationList=')[0];
const vectorSrc=read('src/core/vectors.js');
const palettes=[[.45,.4,.35]];
const context={assert,Math,palettes,ground:()=>100,region:()=>0,geologyColor:(_,c)=>c,
 hash:(a,b)=>{const n=Math.sin(a*127.1+b*311.7)*43758.5453;return n-Math.floor(n)},
 expedition:{sites:{}},progress:{floodlights:true},buildRelicShip:()=>[],lmList:[],LM_CELL:1000,
 mesh:a=>a, lampKit:()=>{}, height:()=>100};
vm.runInNewContext(outpostSrc+'\n'+vectorSrc+'\n'+landmarkSrc+'\n'+stationSrc+`
 function mesh(a){return a;}
 const styles=new Set(Object.values(stations).map(s=>JSON.stringify(stationArtStyle(s))));
 assert.ok(styles.size>=5,'distinct service station architecture');
 const samples=new Set();
 for(let i=0;i<100;i++)samples.add(landmarkArtStyle({i,j:i*2}).variant);
 assert.equal(samples.size,4,'landmark profile variety');
 // Bounded geometry and stable generation for each ordinary landmark type.
 for(const kind of ['temple','observatory','wreck','arch','monolith','crater','island','falls']){
  const s={kind,i:3,j:4,x:30,z:50,y:100,id:'test'};
  const a=lmGeometry(s),b=lmGeometry(s);
  assert.ok(a.length>0&&a.length%18===0&&a.every(Number.isFinite),kind);
  assert.deepEqual(a,b,kind+' deterministic');
  assert.ok(a.length/18<5000,kind+' geometry budget');
  lmList=[s];assert.ok(!landmarkBlocked(s.x+3,s.z,100),'terminal approach preserved');
 }
 console.log('Station and landmark art profile variety; deterministic, finite landmark meshes');
 `,context);
