// Rare cosmetic metadata must be exact in the real scenery worker, and
// never block ground geometry or change the authoritative nearby search.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const base=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
const read=(path,b)=>b?execFileSync('git',['show',b+':'+path],{encoding:'utf8',maxBuffer:10e6}):fs.readFileSync(path,'utf8');
const bundle=(name,b)=>JSON.parse(read('dist/game.js',b).split('\n').find(s=>s.startsWith('const '+name+'=')).slice(('const '+name+'=').length,-1));
const shared=read('src/world/relic-sites.js');
const reference=base?read('src/game/upgrades.js',base):shared;
const original=base?'const RELIC_CELL=12000,relicSites=new Map();\n'+reference.slice(reference.indexOf('function relicSite('),reference.indexOf('function scanRelics(')):shared;
const old=vm.createContext({});vm.runInContext(bundle('WORKER_CODE',base)+'\n'+original,old);
const replies=[],worker=vm.createContext({postMessage:d=>replies.push(structuredClone(d))});vm.runInContext(bundle('SCENERY_CODE'),worker);
const candidates=vm.runInContext(`
 const candidates=[];
 // Real negative and positive world cells, away from Lumen and including it.
 for(let j=-10;j<=10;j+=2)for(let i=-12;i<=12;i+=2){const c=relicCandidate(i,j);if(c)candidates.push(c);}
 for(const [i,j] of [[-56,-99],[-40,-40],[-22,-40],[14,-38],[15,-57],[16,-57],[17,-57],[16,-56],[17,-56],[0,0],[1,0]]){const c=relicCandidate(i,j);if(c&&!candidates.some(a=>a.id===c.id))candidates.push(c);}
 candidates;
`,worker);
let valid=0,nulls=0,maxOffset=0;const kinds=new Set(),hash=createHash('sha256');
for(const [i,c] of candidates.entries()){
 worker.onmessage({data:{kind:'site-survey',survey:'relic',candidate:structuredClone(c),token:i+1}});
 const result=replies.shift();assert.equal(result.token,i+1);assert.equal(result.id,c.id);assert.equal(result.survey,'relic');assert.ok(!result.error,result.error);
 old.c=structuredClone(c);const expected=vm.runInContext('relicSite(c.i,c.j)',old);
 assert.equal(JSON.stringify(result.site),JSON.stringify(expected??null),c.id);
 if(result.site){valid++;kinds.add(result.site.type);maxOffset=Math.max(maxOffset,Math.hypot(result.site.x-c.x,result.site.z-c.z));}else nulls++;
 hash.update(JSON.stringify([c,result.site]));
}
assert.ok(valid>3&&nulls>0&&kinds.size===5&&maxOffset<2240);
console.log('Relic metadata exact worker parity:',{candidates:candidates.length,valid,nulls,kinds:[...kinds],maxOffset,sha:hash.digest('hex')});
// Reuse the existing queue/cap/fallback with an actual scanRelics controller.
const upgrades=read('src/game/upgrades.js');
const scan=upgrades.slice(upgrades.indexOf('function scanRelics('),upgrades.indexOf('function lootRelic'));
const controller=read('src/render/site-survey.js');
vm.runInNewContext(`
const TOWN_CACHE=new Map(),landmarkCache=new Map(),relicSites=new Map(),scenePending=new Map(),sceneDone=[];
let pos=[0,200,0],speed=400,bikeSpeed=0,riding=false,grounded=false,ready=true,tick=3;
let progress={unlimited:true,cosmetics:{}};
let relicKey='',relicList=[],relicQueue=[],relicLast=-1000;
const RELIC_CELL=12000,requests=[],sync=[];
let sceneWorker={postMessage:d=>requests.push(d)};
const groundApproach=()=>grounded,groundReady=()=>ready;
function townSite(c){sync.push(c.id);return c;}
function lmSite(c){sync.push(c.id);return c;}
function relicCandidate(i,j){return (i===0&&j===0||i===1&&j===0||i===2&&j===0)?{i,j,id:i+','+j,x:i*12000+6000,z:6000}:null;}
function relicSite(i,j){const c=relicCandidate(i,j);sync.push(c.id);const r={id:c.id,x:c.x,z:c.z,type:'cliff',score:4};relicSites.set(c.id,r);return r;}
function cachePut(m,k,v,limit){if(m.size>=limit)m.delete(m.keys().next().value);m.set(k,v);return v;}
`+controller+scan+`
scanRelics(0);assert.equal(relicQueue.length,3);assert.equal(sync.length,0);assert.ok(siteSurveyWanted.has('relic'));
for(let i=0;i<3;i++)scenePending.set('flight:'+i,1);serviceSiteSurvey(1);assert.equal(requests.length,0);
scenePending.clear();scenePending.set('ground:0',1);serviceSiteSurvey(2);assert.equal(requests.length,0);
scenePending.clear();grounded=true;ready=false;serviceSiteSurvey(3);assert.equal(requests.length,0);
grounded=false;ready=true;serviceSiteSurvey(4);assert.equal(requests.length,1);assert.equal(requests[0].survey,'relic');
const first=requests[0];const r={id:first.candidate.id,x:first.candidate.x,z:first.candidate.z,type:'summit',score:4};
completeSiteSurvey({token:first.token+1,survey:'relic',id:r.id,site:r});assert.ok(siteSurveyPending);
completeSiteSurvey({token:first.token,survey:'relic',id:r.id,site:r});assert.equal(relicList.length,0);
scanRelics(351);assert.equal(relicList.length,1);assert.equal(relicList[0],r);assert.equal(relicQueue.length,2);assert.equal(nearestRelic().r,r);
// Moving into urgent reach validates a previously distant queued candidate.
pos=[17500,200,6000];scanRelics(702);assert.ok(sync.includes('1,0'));assert.ok(relicList.some(v=>v.id==='1,0'));
// A stale response after disabling unlimited is cached but never published.
pos=[0,200,0];scanRelics(1053);serviceSiteSurvey(1054);const stale=requests.at(-1);
progress.unlimited=false;scanRelics(1404);assert.equal(relicList.length,0);assert.equal(relicQueue.length,0);assert.ok(!siteSurveyWanted.has('relic'));
if(siteSurveyPending){completeSiteSurvey({token:stale.token,survey:'relic',id:stale.candidate.id,site:null});assert.equal(relicList.length,0);}
assert.equal(nearestRelic(),null);
// All original fallback conditions remain exact.
progress.unlimited=true;sceneWorker=null;pos=[0,200,0];scanRelics(1755);scanRelics(2106);scanRelics(2457);assert.ok(relicList.length>0);
console.log('Relic survey queue, local priority, unlimited gating, stale results and fallback passed.');
`,{assert,console});
