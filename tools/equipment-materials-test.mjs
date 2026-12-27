import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
function read(p,base){
 return base?execFileSync('git',['show',base+':'+p],{encoding:'utf8',maxBuffer:10e6}):fs.readFileSync(p,'utf8');
}
function models(base){
 const vector=read('src/core/vectors.js',base),landmark=read('src/world/landmarks.js',base),
 aircraft=read('src/render/aircraft.js',base),bike=read('src/bike/model.js',base),
 weather=read('src/world/weather.js',base),wild=read('src/world/wildlife.js',base);
 const code=[vector.split('function mesh')[0],vector.slice(vector.indexOf('function artMaterial')),landmark.slice(landmark.indexOf('function geometryBuilder'),landmark.indexOf('function landmarkArtStyle')),
  aircraft.slice(0,aircraft.indexOf('function activeShipMesh')),bike.slice(0,bike.indexOf('function stationBicycle')),
  weather.slice(weather.indexOf('const animalSpecs='),weather.indexOf('const habitatGroups=')),wild.slice(0,wild.indexOf('function drawCreature')),
  'let bikeModel,bikeWheel;const creatureMeshes=new Map();function mesh(a){return a;}',
  `const result={};for(const k of Object.keys(relicAirframes))result['ship:'+k]=buildRelicShip(k);
  buildBike();Object.assign(result,{'bike:frame':bikeModel,'bike:fork':bikeFork,'bike:crank':bikeCrank,'bike:wheel':bikeWheel});
  for(const k of [...Object.keys(animalSpecs),'bird','gull','eagle','fish','ray'])for(let pose=0;pose<4;pose++)result['animal:'+k+':'+pose]=creatureMesh(k,pose);result;`].join('\n');
 return vm.runInNewContext(code,{});
}
const current=models(),base=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1],old=base?models(base):null;
let verts=0,tagged=0;
for(const [id,a] of Object.entries(current)){
 assert.ok(a.length%18===0&&a.every(Number.isFinite),id);
 if(old){
  const b=old[id];assert.equal(a.length,b.length,id+' unchanged topology');
  for(let i=0;i<a.length;i+=6)for(let j=0;j<3;j++)assert.equal(a[i+j],b[i+j],id+' unchanged positions');
 }
 const counts={};for(let i=0;i<a.length;i+=18){
  let tags=[];for(let j=0;j<3;j++){
   const r=a[i+j*6+3],tag=(r>=14&&r<28||r>=30&&r<50)?2*Math.floor(r/2):0;
   tags.push(tag);
   if(tag){assert.ok(r-tag<1.001,id+' valid RGB packing');counts[tag]=(counts[tag]||0)+1;tagged++;}
   verts++;
  }
  assert.equal(tags[0],tags[1],id+' no interpolated material IDs');assert.equal(tags[1],tags[2],id+' no interpolated material IDs');
 }
 if(id.startsWith('ship:'))for(const t of [24,30,32])assert.ok(counts[t]>0,id+' canopy, exposed metal and paint');
 if(id==='bike:wheel')assert.ok(counts[34]>0&&counts[30]>0,id+' tyre and alloy');
 if(id.startsWith('bike:'))assert.ok(counts[30]>0,id+' metal');
 if(id.startsWith('animal:'))assert.ok(counts[38]>0||counts[40]>0,id+' organic detail');
}
console.log('Equipment & wildlife surface coverage:',{models:Object.keys(current).length,verts,tagged,geometryCompared:!!old});
