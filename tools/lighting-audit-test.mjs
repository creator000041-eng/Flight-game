import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const code=fs.readFileSync('src/render/ground.js','utf8');
const ctx={};
vm.runInNewContext(code.slice(code.indexOf('function groundShadowSources('),code.indexOf('function foundationSources(')),ctx);
const sun=[.98,.20,0],cam=[0,200,0];
const buildings=[{x:62,z:0,sx:8,sz:7,height:18},{x:-62,z:0,sx:8,sz:7,height:18}];
// A caster whose contact footprint is beyond 44 m can still shade the
// visible area along its projected shadow; the opposite caster cannot.
assert.equal(ctx.groundShadowSources([],cam,buildings).length,0);
const lit=ctx.groundShadowSources([],cam,buildings,sun);
assert.equal(lit.length,1);
assert.equal(lit[0].x,62);
assert.ok(lit[0].d<1936);
assert.equal(ctx.groundShadowSources([],cam,buildings,[-sun[0],sun[1],0])[0].x,-62);
const trees=Array.from({length:100},(_,i)=>({x:i-50,z:5,treeHeight:12}));
const slots=ctx.groundShadowSources(trees,cam,buildings,sun);
assert.equal(slots.length,8);
assert.ok(slots.every((p,i)=>i===0||p.d>=slots[i-1].d));
const lights=fs.readFileSync('src/render/lights.js','utf8');
const c={norm:a=>a.map(x=>x/Math.hypot(...a))};
vm.runInNewContext(lights.slice(lights.indexOf('function boundedSunDirection'),lights.indexOf('function updateBeams')),c);
for(const phase of [0,.25,.35,.5,.74,1]){
 const v=c.boundedSunDirection(phase);
 assert.ok(v[1]>0&&Math.abs(Math.hypot(...v)-1)<1e-8);
}
console.log('Sun-directed shadow source selection passed (eight unchanged slots; symmetric low-sun reach).');
