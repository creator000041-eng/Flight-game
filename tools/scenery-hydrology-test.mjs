import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import vm from 'node:vm';

// Exact worker output, including colliders and water exclusions, with real
// procedural biomes and hydrology (not the forced dry-flat asset fixtures).
const compareBounds=process.argv.includes('--compare-bounds');
const base=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
const paths=JSON.parse(fs.readFileSync('src/manifest.json','utf8')).scenery;
function context(old=false){
 const c=vm.createContext({postMessage:d=>c.reply=d});
 vm.runInContext(paths.map(p=>old?execFileSync('git',['show',base+':src/'+p+'.js'],{encoding:'utf8'}):fs.readFileSync('src/'+p+'.js','utf8')).join('\n'),c);
 return c;
}
const terrain=context(),current=context(),previous=base?context(true):null;
const coordinates=[[8000,8550],[7200,7730],[4500,8400],[3650,-19500],[-133800,44500],[-132900,44800],[-209800,89500],
 [160000,80000],[-220000,-160000],[485000,320000],[108000,-74000],[-52000,172000]];
const fixtures=[];
for(const [x,z] of coordinates){
 for(const size of [60,120,480]){
  const tile={x:Math.floor(x/size),z:Math.floor(z/size),size,segments:12,epoch:1,k:'hydrology-test'};
  // Use actual generated terrain for every ground grid. Build once outside
  // the timed scenery worker test, so identical inputs reach both workers.
  const m=size<480?terrain.buildTerrain(tile.x,tile.z,tile.segments,size):null;
  // Ground uses only the close 60/120 m grids, whose step <= 10 m.
  const mesh=m&&{x0:m.x0,z0:m.z0,size,segments:tile.segments,heights:Float32Array.from({length:169},(_,i)=>m.vertices[i*6+1])};
  if(size<480)for(const q of [0,1,2])fixtures.push({kind:'ground',tile,m:mesh,cfg:{quality:q,density:q+1,groundDetail:q,groundTextures:q+1,groundPlants:q+1},landing:null,key:tile.k,epoch:1});
  else for(const kind of ['detail','distant'])fixtures.push({kind,tile,cfg:{quality:2,density:3,groundDetail:2,groundTextures:3,groundPlants:3},landing:null,key:tile.k,epoch:1});
 }
}
const instrumentation=`
const probeCounts={mix:0,raw:0,wet:0,foot:0};
const realMix=biomeMix,realRaw=naturalHeight,realWet=waterAt,realFoot=dryFootprint;
biomeMix=(...a)=>{probeCounts.mix++;return realMix(...a)};
naturalHeight=(...a)=>{probeCounts.raw++;return realRaw(...a)};
waterAt=(...a)=>{probeCounts.wet++;return realWet(...a)};
dryFootprint=(...a)=>{probeCounts.foot++;return realFoot(...a)};
`;
function instrument(c){vm.runInContext(instrumentation,c);}
function output(c,timing){
 const h=createHash('sha256'),hBounds=createHash('sha256'),outside=createHash('sha256');let vertices=0,colliders=0,nonempty=0;
 for(const f of fixtures){
  const t=timing&&performance.now(),cpu=timing&&process.cpuUsage();
  c.onmessage({data:f});let r=c.reply;
  if(timing){const d=process.cpuUsage(cpu),kind=f.kind==='ground'?'ground':'flight';timing[kind].cpu+=(d.user+d.system)/1000;timing[kind].wall+=performance.now()-t;}
  assert.ok(r&&!r.error,r?.error);assert.ok(r.vertices.every(Number.isFinite));
  h.update(Buffer.from(r.vertices.buffer,r.vertices.byteOffset,r.vertices.byteLength));
  if(compareBounds){assert.equal(!!r.bounds,!!r.vertices.length);hBounds.update(JSON.stringify(r.bounds));}
  const metadata=JSON.stringify([r.colliders,r.heroTrees,f.kind==='ground'?null:r.bounds,r.x0,r.z0]);
  h.update(metadata);
  // Lumen and its 5.6 km transition are the only intended art changes.
  if(Math.max(Math.abs(r.x0+f.tile.size*.5-8000),Math.abs(r.z0+f.tile.size*.5-8000))>=6000){outside.update(Buffer.from(r.vertices.buffer,r.vertices.byteOffset,r.vertices.byteLength));outside.update(metadata);}
  if(r.bounds){const b=r.bounds;for(let i=0;i<r.vertices.length;i+=6){const x=r.vertices[i]+r.x0,y=r.vertices[i+1],z=r.vertices[i+2]+r.z0;assert.ok(x>=b[0]&&x<=b[3]&&y>=b[1]&&y<=b[4]&&z>=b[2]&&z<=b[5]);}}
  vertices+=r.vertices.length/6;colliders+=r.colliders.length;nonempty+=+!!r.vertices.length;
 }
 return {hash:h.digest('hex'),outsideHash:outside.digest('hex'),vertices,colliders,nonempty,...(compareBounds?{boundsHash:hBounds.digest('hex')}: {})};
}
instrument(current);
if(previous)instrument(previous);
const a=output(current),b=base?output(previous):null;
// Intentional Lumen-specific art baseline. Keep the outside digest fixed
// and normal compare mode exact; opt in only for the pre-art comparison.
assert.equal(a.hash,'640c306d9c84117af7f716b93bf4cfdf65215c8667419edf6bba8bad10807392');
assert.equal(a.outsideHash,'6d246360e400e70383c80db949bf1c8e7948afcf3d598b04d558bd04ffd1e1d0');
assert.equal(a.vertices,1410540);assert.equal(a.colliders,2741);assert.equal(a.nonempty,68);
if(b){
 if(process.argv.includes('--lumen-art-change'))assert.equal(a.outsideHash,b.outsideHash,'non-Lumen scenery must be byte-identical');
 else assert.deepEqual(a,b);
}
const counted=c=>JSON.parse(vm.runInContext('JSON.stringify(probeCounts)',c));
console.log('Scenery real-world worker fixtures:',{cases:fixtures.length,...a,baseline:b,after:counted(current),before:previous&&counted(previous)});
// Cold caches for each independent run; fixture terrain computed separately.
if(base&&!process.argv.includes('--counts-only')&&!process.argv.includes('--lumen-art-change')){
 const times={before:[],after:[]};
 for(let i=0;i<5;i++)for(const old of (i%2?[false,true]:[true,false])){
  const c=context(old),timing={ground:{cpu:0,wall:0},flight:{cpu:0,wall:0}};
  assert.deepEqual(output(c,timing),a);
  times[old?'before':'after'].push(timing);
 }
 const median=(l,fn)=>l.map(fn).sort((a,b)=>a-b)[2];
 console.log('Scenery generation benchmark:',Object.fromEntries(Object.entries(times).map(([k,v])=>[k,Object.fromEntries(['ground','flight','total'].map(kind=>[kind,Object.fromEntries(['cpu','wall'].map(key=>[key,median(v,t=>kind==='total'?t.ground[key]+t.flight[key]:t[kind][key])]))]))])));
}

// Explicit biome overrides are intentionally honored for waterAt. Footprint
// neighbors still resolve their own biome, never the center's blend.
for(const [x,z] of coordinates){
 const mix=current.biomeMix(x,z);
 for(const k of [undefined,mix[0],(mix[0]+1)%104]){
  assert.equal(current.waterAt(x,z,k,mix),current.waterAt(x,z,k));
  const dry=current.waterAt(x,z,k,mix)===0;
  assert.equal(current.dryFootprint(x,z,7,k,false,mix),current.dryFootprint(x,z,7,k));
  if(dry)assert.equal(current.dryFootprint(x,z,7,k,true),current.dryFootprint(x,z,7,k));
  if(previous)assert.equal(current.waterAt(x,z,k,mix),previous.waterAt(x,z,k));
 }
}
