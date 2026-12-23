import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const source=readFileSync('src/render/effects.js','utf8')
// Exercise actual particle pool, simulation and vertex packing in isolation.
runInNewContext(source.slice(0,source.indexOf('function nearestParticleFalls'))+`
 assert.equal(localParticleBudget(0,2,1),0);
 assert.equal(localParticleBudget(2,0,1),0);
 assert.equal(localParticleBudget(1,1,1),96);
 assert.equal(localParticleBudget(2,2,1),176);
 assert.ok(localParticleBudget(2,2,.45)<localParticleBudget(2,2,1));
 const camera=[1e6,5,-1e6],forward=[0,0,1];
 for(let i=0;i<400;i++)
  emitLocalParticle(96,camera[0]+.125,6,camera[2]+8,1,.5,2,1,.4,.1,.7,.8,.9,.4,1);
 assert.equal(advanceLocalParticles(camera,forward,.2,96,1),96);
 assert.ok(Math.abs(particleVertices[0]-.325)<1e-5);
 assert.ok(Math.abs(particleVertices[2]-8.4)<1e-5);
 assert.ok(particleVertices[7]>0);
 assert.ok(particleVertices.every(Number.isFinite));
 assert.equal(advanceLocalParticles(camera,forward,0,8,1),8);
 assert.equal(advanceLocalParticles(camera,forward,1,96,1),0);
 clearLocalParticles();
 let spawned=0;emitParticleRate(0,10,.05,()=>spawned++);assert.equal(spawned,0);
 emitParticleRate(0,10,.05,()=>spawned++);assert.equal(spawned,1);
 emitParticleRate(0,0,.05,()=>spawned++);assert.equal(particleEmitCarry[0],0);
 emitLocalParticle(12,1e6,5,-1e6+5,0,0,0,2,.3,0,.8,.8,1,.5,-1);
 assert.equal(advanceLocalParticles(camera,forward,.2,12,1),1);
 assert.ok(particleVertices[7]<0);
 assert.equal(advanceLocalParticles([1e6,5,-1e6+10],forward,0,12,1),0);
 assert.equal(advanceLocalParticles([0,0,0],forward,0,12,1),0);
`,{assert})
console.log('Local particle pool, budget, rate, coordinate precision, fade and culling passed.')
