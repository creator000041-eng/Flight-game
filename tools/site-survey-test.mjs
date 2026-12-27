import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
const read=(p,base)=>base?execFileSync('git',['show',base+':'+p],{encoding:'utf8',maxBuffer:10e6}):fs.readFileSync(p,'utf8');
const code=(name,base)=>JSON.parse(read('dist/game.js',base).split('\n').find(s=>s.startsWith('const '+name+'=')).slice(('const '+name+'=').length,-1));
const baseline=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
const workerMessages=[];
const w=vm.createContext({postMessage:d=>workerMessages.push(structuredClone(d)),onmessage:null});
vm.runInContext(code('SCENERY_CODE'),w);
const candidates=vm.runInContext(`
const surveyFixtures=[];
for(let j=-4;j<=5;j++)for(let i=-4;i<=5;i++){
 const t=townCandidate(i,j),l=lmCandidate(i,j);
 if(t)surveyFixtures.push({kind:'town',candidate:t});
 if(l)surveyFixtures.push({kind:'landmark',candidate:l});
}
for(const [i,j] of [[-4,-23],[18,-23],[19,-16]])surveyFixtures.push({kind:"landmark",candidate:lmCandidate(i,j)});
surveyFixtures;
`,w);
const m=vm.createContext({});
let main=code('WORKER_CODE',baseline);
if(baseline){
 const old=read('src/world/landmarks.js',baseline).split('function lmDist(')[0];
 main+="\nconst landmarkCache=new Map(),LM_CELL=24000;const LM_NAMES={temple:'Ancient Sanctuary',observatory:'Abandoned Observatory',wreck:'Lost Expedition',arch:'Stone Arch',crater:'Impact Basin',falls:'Great Cascades',island:'Lost Island',monolith:'Legendary Monolith'};function ground(x,z){return Math.max(0,height(x,z));}\n"+old;
}else main+='\n'+read('src/world/landmark-sites.js');
vm.runInContext(main,m);
let validTowns=0,validLandmarks=0,empty=0,maxOffset=0;
const kinds=new Set();
for(const [i,c] of candidates.entries()){
 w.onmessage({data:{kind:'site-survey',survey:c.kind,candidate:structuredClone(c.candidate),token:i+1}});
 const d=workerMessages.shift();
 assert.equal(d.kind,'site-survey');assert.equal(d.token,i+1);assert.equal(d.id,c.candidate.id);assert.equal(d.survey,c.kind);assert.ok(!d.error,d.error);
 m.candidate=structuredClone(c.candidate);
 const expected=vm.runInContext(c.kind==='town'?'townSite(candidate)':'lmSite(candidate)',m);
 // Metadata, exact building floors and hydrology parameters (if present)
 // must match the authoritative synchronous sampler.
 assert.equal(JSON.stringify(d.site),JSON.stringify(expected??null),c.candidate.id);
 if(d.site&&c.kind==='town')validTowns++;
 else if(d.site){validLandmarks++;kinds.add(d.site.kind);maxOffset=Math.max(maxOffset,Math.hypot(d.site.x-c.candidate.x,d.site.z-c.candidate.z));}
 else empty++;
}
assert.ok(validTowns>0&&validLandmarks>0&&empty>0);
assert.ok(maxOffset<3000,'landmark follow-up margin');
for(const k of ['falls','crater','island'])assert.ok(kinds.has(k),'special landmark clone '+k);
console.log('Shared site search:',{candidates:candidates.length,validTowns,validLandmarks,empty,maxOffset:Math.round(maxOffset),kinds:[...kinds]});
const controller=read('src/render/site-survey.js');
vm.runInNewContext(`
const TOWN_CACHE=new Map(),landmarkCache=new Map(),scenePending=new Map(),sceneDone=[];
let pos=[0,200,0],speed=400,bikeSpeed=0,riding=false,grounded=false,ready=true,tick=2;
const requests=[],sync=[];
let sceneWorker={postMessage:d=>requests.push(d)};
const groundApproach=()=>grounded,groundReady=()=>ready;
function townSite(c){sync.push(c.id);const s={...c,y:100};TOWN_CACHE.set(c.id,s);return s;}
function lmSite(c){sync.push(c.id);const s={...c,y:120};landmarkCache.set(c.id,s);return s;}
function cachePut(m,k,v,limit){if(m.size>=limit)m.delete(m.keys().next().value);m.set(k,v);return v;}
`+controller+`
const c=(id,x)=>({id,x,z:0,i:1,j:1});
const a=c('far-town',26000),b=c('far-landmark',50000),towns=[a],landmarks=[b];
assert.equal(scanSiteCandidate('town',towns,0),null);
assert.equal(scanSiteCandidate('landmark',landmarks,0),null);
assert.equal(towns.length,1);assert.equal(sync.length,0);
scenePending.set('ground:0',1);serviceSiteSurvey(0);assert.equal(requests.length,0);
scenePending.clear();sceneDone.push({},{},{});serviceSiteSurvey(1);assert.equal(requests.length,0);
sceneDone.length=0;grounded=true;ready=false;serviceSiteSurvey(2);assert.equal(requests.length,0);
ready=true;riding=true;bikeSpeed=15;serviceSiteSurvey(3);assert.equal(requests.length,0);
grounded=riding=false;bikeSpeed=0;scenePending.set('flight:1',1);scenePending.set('flight:2',1);
serviceSiteSurvey(10);assert.equal(requests.length,1);assert.equal(requests[0].survey,'town');
serviceSiteSurvey(11);assert.equal(requests.length,1);
scenePending.clear();const t=requests[0];
completeSiteSurvey({token:t.token+500,survey:'town',id:a.id,site:{...a,y:1}});assert.ok(siteSurveyPending);
completeSiteSurvey({token:t.token,survey:'town',id:a.id,site:{...a,y:100}});
assert.equal(siteSurveyPending,null);assert.equal(towns.length,1);assert.equal(scanSiteCandidate('town',towns,20).site.id,a.id);assert.equal(towns.length,0);
assert.equal(sync.length,0);
serviceSiteSurvey(21);assert.equal(requests.length,2);
const q=requests[1];completeSiteSurvey({token:q.token,survey:'landmark',id:b.id,site:null});
assert.equal(scanSiteCandidate('landmark',landmarks,22).site,null);assert.equal(landmarks.length,0);assert.ok(landmarkCache.has(b.id));
// A fast-moving pilot approaches a previously later candidate. Validate
// immediately rather than waiting for a far queued result or stale worker.
const far=c('further',60000),near=c('near',5000),queue=[far,near];
pos=[3500,200,0];assert.equal(scanSiteCandidate('town',queue,25).site.id,near.id);assert.deepEqual(queue,[far]);
assert.ok(sync.includes(near.id));
const r=c('relocated',30000),arr=[r];pos=[0,200,0];
scanSiteCandidate('town',arr,30);serviceSiteSurvey(31);const stale=requests.at(-1);
cancelSiteSurveyWanted('town');arr.length=0;
completeSiteSurvey({token:stale.token,survey:'town',id:r.id,site:{...r,y:101}});assert.equal(arr.length,0);assert.ok(TOWN_CACHE.has(r.id));
// If collision code computes the site before the response, preserve its
// object identity and cached details.
const k=c('duplicate',30000),next=[k];scanSiteCandidate('town',next,40);serviceSiteSurvey(41);
const dupe=requests.at(-1);const owner=townSite(k);owner.localMemo=true;
completeSiteSurvey({token:dupe.token,survey:'town',id:k.id,site:{...k,y:100}});
assert.equal(TOWN_CACHE.get(k.id),owner);assert.equal(scanSiteCandidate('town',next,42).site,owner);
// A perpetually busy worker cannot starve the discovery queue forever.
const p=c('busy',45000),busy=[p];for(let i=0;i<3;i++)scenePending.set('flight:'+i,1);
scanSiteCandidate('town',busy,100);serviceSiteSurvey(101);
assert.equal(scanSiteCandidate('town',busy,1000),null);assert.equal(scanSiteCandidate('town',busy,1101).site.id,p.id);
scenePending.clear();
// Failure and timeout degrade only the metadata path; geometry worker
// remains available and the next scan uses the exact source.
const f=c('failure',48000),bad=[f];scanSiteCandidate('town',bad,1200);serviceSiteSurvey(1201);
const badReq=requests.at(-1);completeSiteSurvey({token:badReq.token,survey:'town',id:f.id,error:'test'});
assert.ok(siteSurveyFailed&&sceneWorker);assert.equal(scanSiteCandidate('town',bad,1202).site.id,f.id);
siteSurveyFailed=false;const h=c('hung',50000),hung=[h];scanSiteCandidate('town',hung,1300);serviceSiteSurvey(1301);serviceSiteSurvey(6302);
assert.ok(siteSurveyFailed&&sceneWorker&&!siteSurveyPending);assert.equal(scanSiteCandidate('town',hung,6303).site.id,h.id);
siteSurveyFailed=false;const reserved=c('reserved',50000),rq=[reserved];
scanSiteCandidate('town',rq,6400);const nReq=requests.length;
serviceSiteSurvey(6600,true);assert.equal(requests.length,nReq,'only one designated flight frame');
tick=3;grounded=true;serviceSiteSurvey(6600,true);assert.equal(requests.length,nReq,'never reserve a ground slot');
grounded=false;serviceSiteSurvey(6500,true);assert.equal(requests.length,nReq,'normal geometry priority for fresh survey');
serviceSiteSurvey(6600,true);assert.equal(requests.length,nReq+1);assert.ok(siteSurveyPending);
console.log('Site survey queue and safe fallback:',siteSurveyStats);
`,{assert,console});
