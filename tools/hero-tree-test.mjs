import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const text=path=>fs.readFileSync(path,'utf8');
const src=text('src/render/ground.js');
const select=src.slice(src.indexOf('function selectHeroTrees('),src.indexOf('function groundHeroPlan('));
const draw=src.slice(src.indexOf('function drawHeroTile('),src.indexOf('function drawGroundScenery('));
vm.runInNewContext(select+'\n'+draw+`
 const a=Array.from({length:30},(_,i)=>({id:'tree-real-fir-hero',key:'t'+i,x:i*3,z:0,triangles:19969}));
 const sets=[{quality:0,groundDetail:0,groundTextures:1},{quality:1,groundDetail:1,groundTextures:2},{quality:2,groundDetail:2,groundTextures:2},{quality:2,groundDetail:2,groundTextures:3}];
 for(let i=0;i<sets.length;i++){const result=selectHeroTrees(a,0,0,sets[i]);assert.equal(result.length,[0,2,3,4][i]);assert.ok(result.reduce((s,x)=>s+x.triangles,0)<=[0,40000,60000,80000][i]);}
 const retained=selectHeroTrees(a,5,0,sets[1],new Set(['t0']));assert.ok(retained.some(t=>t.key==='t0'));
 assert.equal(selectHeroTrees([{key:'bad',x:0,z:0,triangles:20001}],0,0,sets[3]).length,0);
 const calls=[];function draw(m,first=0,count=m.n){calls.push([m.id,first,count]);}
 const g={id:'fallback',n:120},hero={id:'hero',n:300};
 const result=drawHeroTile(g,[{first:9,count:12,mesh:hero},{first:48,count:24,mesh:hero}]);
 assert.deepEqual(calls,[['fallback',0,9],['hero',0,300],['fallback',21,27],['hero',0,300],['fallback',72,48]]);
 assert.equal(result.triangles,(120-36+600)/3);assert.equal(result.draws,5);
`,{assert});
// Hero geometry stays in the main renderer only; workers get counts,
// candidates, and all original fallback geometry/collisions.
const game=text('dist/game.js');
function worker(name,assign=false){
 const prefix='const '+name+'_CODE=',line=game.split('\n').find(v=>v.startsWith(prefix));
 let code=JSON.parse(line.slice(prefix.length,-1));
 if(assign)code=code.replace(/const importedHeroCounts=[^;]*;/,'const importedHeroCounts={"tree-fir-hero":19969};');
 assert.ok(!code.includes('const heroModelData='));
 let r;const c={postMessage(v){r=v}};vm.runInNewContext(code,c);
 return d=>{c.onmessage({data:d});assert.ok(r&&!r.error,r?.error);return r;};
}
const ter=worker('WORKER'),a=worker('SCENERY'),b=worker('SCENERY',true);
const cfg={quality:1,density:2,groundDetail:1,groundTextures:2,groundPlants:2,firAsset:true,importedAsset:true};
let count=0,colliders=0,tiles=0;

for(const [x,z] of [[122,138],[123,139],[124,140],[125,139],[121,138],[123,138],[122,139],[124,139],[128,130],[118,132]]){
 const tile={x,z,k:x+','+z,size:60,segments:24,epoch:1};
 const m=ter(tile);m.heights=Float32Array.from({length:(tile.segments+1)**2},(_,i)=>m.vertices[i*6+1]);Object.assign(m,{segments:tile.segments,size:tile.size});
 const req={kind:'ground',key:tile.k,tile,m,cfg,epoch:2,landing:null};
 const old=a(req),h=b(req);
 assert.equal(old.heroTrees.length,0,'Yard-only real fir hero must never spawn');
 assert.equal(JSON.stringify(h.colliders),JSON.stringify(old.colliders));
 assert.deepEqual(Buffer.from(h.vertices.buffer),Buffer.from(old.vertices.buffer));colliders+=old.colliders.length;tiles++;
 for(const t of h.heroTrees){assert.equal(t.id,'tree-fir-hero');assert.ok(t.count>0&&t.count%3===0&&t.first+t.count<=h.vertices.length/6);assert.ok(t.triangles<=20000);count++;}
 const low=b({...req,cfg:{...cfg,quality:0}});assert.equal(low.heroTrees.length,0);
}
assert.ok(count>0,"Explicitly named closest-tree replacements still work");
console.log('Closest tree LOD:',{candidateTrees:count,tiles,identicalColliders:colliders,lowDisabled:true,mainOnlyMesh:true,extraTriangleCaps:[0,40000,60000,80000]});
