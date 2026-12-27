import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import {createHash} from 'node:crypto'
const read=p=>fs.readFileSync(p,'utf8')
const source=read('src/render/weather-particles.js'),effects=read('src/render/effects.js')
assert.ok(!effects.includes('else if(s>.03&&expWeather)'),'No screen precipitation branch')
assert.match(effects,/drawWorldWeather\(dt,cf,cr,cu\)/)
assert.match(source,/gl\.LINES/)
const roof={x:1e6,z:-1e6,w:5,d:5,top:12,bottom:0}
const town={x:1e6,z:-1e6,buildings:[{x:0,z:0,sx:5,sz:5,floor:0,h:10,roofKind:0,side:1}]}
const station={x:1e6,z:-1e6,y:0,trail:[[0,0,0],[52,4,55]],features:[{x:0,y:5,z:0,w:3,d:4,h:1,overhead:true}]}
const bike=read('src/bike/equipment.js');
const panels=bike.slice(bike.indexOf('function shedRoofPanels('),bike.indexOf('function shedParts('));
// Shared sheet layout must not change the original emitted shed geometry.
const shed=vm.runInNewContext(bike.slice(bike.indexOf('function shedRoofPanels('))+`
 const boxes=[];function artMaterial(k,c){return [k+c[0],c[1],c[2]]}
 shedParts((...a)=>boxes.push(a));JSON.stringify(boxes)
`);
assert.equal(JSON.parse(shed).length,23);
assert.equal(createHash('sha256').update(shed).digest('hex'),'899717a9cf4482afb9072e5f6d78d7e177b5ac158da169e0e70a5bd8ff814996');
const ctx={assert,roof,town,station,townAt:()=>town,outpostAt:()=>null,workshop:t=>!!t?.rare,townArchitecture:()=>({rise:2}),stationArtStyle:()=>({rise:1.5})}
vm.runInNewContext(panels+source+`
 const cam=[1e6,5,-1e6],f=[0,0,1],r=[1,0,0];
 assert.ok(weatherParticleBudget(0,1,1)>0,'Low preset has world weather');
 assert.ok(weatherParticleBudget(2,1,1)<=weatherParticleLimit);
 assert.ok(weatherParticleBudget(1,.3,.5)<weatherParticleBudget(1,1,1));
 const roofs=weatherShelters(cam,24);
 assert.equal(roofs.length,2);assert.ok(weatherSheltered(roofs,cam[0],cam[1],cam[2]));
 assert.ok(!weatherSheltered(roofs,cam[0],13,cam[2]));
 assert.ok(!weatherSheltered(roofs,cam[0]+17,cam[1],cam[2]));
 // The real workshop roof is broken, not an opaque rectangular canopy.
 const shed={...town,buildings:[],rare:true,y:0};
 townAt=()=>shed;
 let parts=weatherShelters(cam,24);
 assert.equal(parts.length,8);
 assert.ok(weatherSheltered(parts,shed.x,2,shed.z));
 assert.ok(!weatherSheltered(parts,shed.x+1.78,2,shed.z),'missing panel');
 assert.ok(!weatherSheltered(parts,shed.x+.89,2,shed.z+3),'short panel');
 assert.ok(weatherSheltered(parts,shed.x+.89,2,shed.z+1),'short panel interior');
 assert.ok(!weatherSheltered(parts,shed.x,5,shed.z),'above roof');
 // Corner-crossing streak missed by endpoint/midpoint probes.
 const corner=[{x:0,z:0,w:1,d:1,top:4,bottom:0}];
 const a=[-2,1,.9],b=[2,2,2];
 assert.ok(!weatherSheltered(corner,...a)&&!weatherSheltered(corner,...b)&&!weatherSheltered(corner,0,1.5,1.45));
 const crossA=[-1.2,1,.65],crossB=[.8,2,2.4];
 assert.ok(weatherStreakSheltered(corner,...crossA,...crossB));
 assert.ok(!weatherSheltered(corner,...crossA)&&!weatherSheltered(corner,...crossB)&&!weatherSheltered(corner,-.2,1.5,1.525));
 assert.ok(!weatherStreakSheltered(corner,...a,...b));
 assert.ok(weatherStreakSheltered(corner,0,6,0,0,-1,0));
 assert.ok(!weatherStreakSheltered(corner,2,6,0,2,-1,0));
 // Actual station roof data includes the trail shelter and vault-style cover.
 townAt=()=>null;outpostAt=()=>station;
 const covers=weatherShelters([station.x,3,station.z],90);
 assert.ok(weatherSheltered(covers,station.x-12,2,station.z+44));
 assert.ok(weatherSheltered(covers,station.x+28,3,station.z+41));
 assert.ok(weatherSheltered(covers,station.x+52,5,station.z+65));
 assert.ok(weatherSheltered(covers,station.x,3,station.z));
 assert.ok(!weatherSheltered(covers,station.x+15,3,station.z+15));
 const budget=weatherParticleBudget(2,1,1),shelters=[roof];
 let count=advanceWeatherParticles(cam,f,.016,budget,24,'Rain',[1,2],shelters,1);
 assert.ok(count>0&&count%2===0&&count<=budget*2,'weather is still visible outside an indoor camera');
 for(let j=0;j<count;j++){
  const i=j*8,x=cam[0]+weatherVertices[i],y=cam[1]+weatherVertices[i+1],z=cam[2]+weatherVertices[i+2];
  assert.ok(!weatherSheltered(shelters,x,y,z),'no vertices enter an interior');
 }
 for(let j=0;j<count;j+=2)assert.ok(weatherVertices[j*8+1]>weatherVertices[(j+1)*8+1],'rain points down in world space');
 const previous=weatherParticles.slice();
 // A pure camera turn doesn't change particle world coordinates.
 advanceWeatherParticles(cam,r,0,budget,24,'Rain',[1,2],shelters,1);
 for(let i=0;i<previous.length;i+=weatherParticleStride)if(previous[i+7]>0)assert.deepEqual(weatherParticles.slice(i,i+3),previous.slice(i,i+3));
 // Simulate long storms, walking from exterior to covered space.
 for(const kind of ['Snow','Sandstorm','Rain','Thunderstorm'])for(let frame=0;frame<80;frame++){
  const camera=[cam[0]+(frame-40)*.3,5,cam[2]];
  const n=advanceWeatherParticles(camera,f,.075,budget,24,kind,[2,3],shelters,.8);
  for(let j=0;j<n;j++){
   const i=j*8;
   assert.ok(!weatherSheltered(shelters,camera[0]+weatherVertices[i],camera[1]+weatherVertices[i+1],camera[2]+weatherVertices[i+2]));
  }
  assert.ok(weatherVertices.every(Number.isFinite));
 }
 // Abrupt fast-flight movement, large world coordinates and visibility.
 const n=advanceWeatherParticles([5e6,3500,-5e6],f,.075,budget,90,'Rain',[4,2],[],1);
 assert.ok(n>0&&n<=budget*2);
 for(let j=0;j<n;j++)assert.ok(Math.abs(weatherVertices[j*8])<=91);
 clearWeatherParticles();assert.equal(weatherParticleKind,'');assert.ok(weatherParticles.every(v=>v===0));
`,ctx)
console.log('Weather: quality-scaled world particles, roof coverage, outdoor visibility, stable camera turns, fast travel and precision passed.')
