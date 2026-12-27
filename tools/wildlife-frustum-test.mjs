import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
const read=(p,base)=>base?execFileSync('git',['show',base+':'+p],{encoding:'utf8'}):fs.readFileSync(p,'utf8');
function setup(base){
 const v=read('src/core/vectors.js',base),l=read('src/world/landmarks.js',base),w=read('src/world/weather.js',base),a=read('src/world/wildlife.js',base),s=read('src/render/scenery.js',base);
 const code=[v.split('function mesh')[0],v.slice(v.indexOf('function artMaterial')),l.slice(l.indexOf('function geometryBuilder'),l.indexOf('function landmarkArtStyle')),w.slice(w.indexOf('const animalSpecs=')),s.slice(s.indexOf('function detailFrustum'),s.indexOf('function detailBoundsVisible')),a,
 read('src/world/biomes.js',base).split('function noise')[0],`
 let currentCamera=[0,0,0],active=true,photo=null,shot=false,mode='walk',pos=[0,12,0],speed=0,swim=null,viewFocal=.9;
 let cfg={density:3,quality:2,groundDetail:2,groundPlants:3},audioAnimal=null,calls=[],captures=[],draws=0,vertices=0;
 const snowBiomes=new Set(),dryBiomes=new Set(),evergreen=new Set([1]),broadleaf=new Set();
 const onGround=()=>mode==='walk',ground=()=>10,walkGround=ground,waterAt=()=>0,region=()=>1,townClearing=()=>false,landmarkBlocked=()=>false,seaDepth=()=>18;
 const gl={uniform3fv(){},uniform1f(){}},u={},mesh=a=>new Float32Array(a),draw=m=>{draws++;vertices+=m.length/6};
 function noteAudioAnimal(...args){calls.push(args);audioAnimal=args;}
 function frameAnimal(...args){captures.push(args);}
 function axes(yaw,pitch){const f=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],r=[Math.cos(yaw),0,-Math.sin(yaw)];return [f,r,cross(f,r)]}
 function route(useCull){
  let trace=[],totalDraws=0,totalVertices=0;
  for(let i=1;i<=510;i++){
   const phase=i<260?0:i<350?1:i<470?2:3;
   mode=phase===1?'flight':'walk';speed=phase===1?130:0;swim=phase===2?{}:null;photo=phase===3?{p:pos}:null;shot=phase===3;
   cfg.quality=phase===0?2:1;cfg.groundDetail=phase===0?2:1;viewFocal=phase===3?4:.9;
   pos=[-280+i*.8,swim?-4:phase===1?80:12,160+Math.sin(i*.04)*120];currentCamera=pos.slice();
   const [f,r,u0]=axes(i*.07,Math.sin(i*.03)*.7);calls=[];captures=[];draws=vertices=0;
   if(useCull)drawWildlife(i*120,f,r,u0,16/9);else drawWildlife(i*120);
   totalDraws+=draws;totalVertices+=vertices;
   trace.push(JSON.stringify([calls,captures,audioAnimal,[...wildlifePos],[...wildlifeSeen],[...birdFlocks],[...fishGround],wildlifeQueue]));
  }
  return {trace,totalDraws,totalVertices};
 }
 `].join('\n');
 return code;
}
function run(base,fixture){const code=setup(base);return vm.runInNewContext(code+'\n'+fixture,{assert,console});}
const geometry=run(null,`
 const kinds=[...Object.keys(animalSpecs),'bird','gull','eagle','fish','ray'];
 assert.equal(kinds.length,Object.keys(wildlifeRadii).length);
 let verts=0,rejected=0,checks=0;
 for(const k of kinds)for(let step=0;step<4;step++){
  const a=creatureMesh(k,step),radius=wildlifeRadii[k];
  for(let i=0;i<a.length;i+=6){assert.ok(Math.hypot(a[i],a[i+1],a[i+2])<radius-.1,k);verts++;}
  // Test actual transformed vertices of every rejected pose against a
  // common clip plane. Include negative world coordinates, near-camera
  // straddling, steep pitch, tall views, zoom and lateral edges.
  for(let j=0;j<96;j++){
   const camera=[-987654.5+j*.02,12,456789.25],yaw=j*.61,pitch=Math.sin(j*.3)*1.44;
   currentCamera=camera;
   const [f,r,u0]=axes(yaw,pitch),aspect=[.56,1,1.78,2.4][j%4],focal=[.9,1.25,5.4][j%3],planes=wildlifeFrustum(f,r,u0,aspect,focal);
   const angle=j*.47,co=Math.cos(angle),sn=Math.sin(angle),depth=[-.12,.09,2,7,50,220][j%6],side=(j%8-3.5)*Math.max(1,Math.abs(depth))*aspect/focal*.6,up=(j%7-3)*Math.max(1,Math.abs(depth))/focal*.45;
   const p=camera.map((x,i)=>x+depth*f[i]+side*r[i]+up*u0[i]);checks++;
   if(wildlifeVisible(k,...p,planes))continue;
   rejected++;
   const candidate=planes.find(([nx,ny,nz,offset])=>{
    for(let i=0;i<a.length;i+=6){const x=p[0]-camera[0]+co*a[i]+sn*a[i+2],y=p[1]-camera[1]+a[i+1],z=p[2]-camera[2]-sn*a[i]+co*a[i+2];if(x*nx+y*ny+z*nz>=offset-.001)return false;}
    return true;
   });
   assert.ok(candidate,k+' rejected without common clipping plane');
  }
 }
 currentCamera=[0,0,0];const planes=wildlifeFrustum([0,0,1],[1,0,0],[0,1,0],1,1);
 assert.ok(wildlifeVisible('elk',0,0,.02,planes));assert.ok(wildlifeVisible('unknown',0,0,-100,planes));
 creatureMeshes.clear();draws=0;calls=[];drawCreature('elk',0,0,0,-100,0,planes);
 assert.equal(draws,0);assert.equal(calls.length,1);assert.equal(creatureMeshes.size,0);
 drawCreature('elk',0,0,0,-100,0);assert.equal(draws,1); // mission caller
 photo={p:currentCamera};shot=true;drawCreature('elk',1,0,0,-100,0,planes);assert.equal(draws,2);assert.equal(captures.length,1);
 ({verts,checks,rejected})
`);
const current=run(null,'route(true)');
const base=process.argv.find(x=>x.startsWith('--compare-base='))?.split('=')[1];
const original=run(base||null,'route(false)');
assert.deepEqual(JSON.parse(JSON.stringify(current.trace)),JSON.parse(JSON.stringify(original.trace)));
assert.ok(current.totalDraws<original.totalDraws*.6);
console.log('Wildlife frustum all poses and exact simulation/audio/capture:',{...geometry,frames:current.trace.length,drawsBefore:original.totalDraws,drawsAfter:current.totalDraws,verticesBefore:original.totalVertices,verticesAfter:current.totalVertices});
