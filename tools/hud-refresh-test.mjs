// Focused HUD output and redundant-write regression, with no browser dependency.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=p=>readFileSync(p,'utf8');
const chunk=(p,a,b)=>{const s=read(p);return s.slice(s.indexOf(a),b?s.indexOf(b):undefined)};
const context=runInNewContext(`
let writes=0,created=0,houseCalls=0,cacheCalls=0;
function element(){
 let hidden=false,txt='',children=[],left='',top='';
 return {get hidden(){return hidden},set hidden(v){writes++;hidden=!!v},get textContent(){return txt+children.map(c=>typeof c==='string'?c:c.textContent).join('')},set textContent(v){writes++;txt=v;children=[]},
  replaceChildren(){writes++;txt='';children=[]},append(...v){writes++;children.push(...v)},classList:{toggle(){}},
  style:{get left(){return left},set left(v){writes++;left=parseFloat(v)+'%'},get top(){return top},set top(v){writes++;top=parseFloat(v)+'%'}}};
}
const nodes=new Map(),$=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)};
const document={createElement(){created++;return element()}};
const menu={style:{display:'grid'}};
let begun=true,active=true,photo=null,tumble=null,swim=null,mode='flight',riding=false,invertPitch=0,fps=60,distance=250,guideText='',guideTarget=null,campaignMark=null,viewFocal=1,guideOn=true,settlementTracking=true,nearTown=null;
let bindings=Object.fromEntries('forward back left right jump bike lights sprint loot board dive land pitchDown pitchUp turnLeft turnRight boost brake cockpit map journal photo dismiss'.split(' ').map(k=>[k,[k.toUpperCase()]]));
const bindText=id=>bindings[id][0],keyLabel=k=>k;
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
let campaign=false;const campaignOn=()=>campaign;
const LUMEN={x:8000,z:8000},pos=[8000,300,8000],yaw=0;
const townDist=t=>Math.hypot(t.x-pos[0],t.z-pos[2]),touchdownDistance=()=>120,approachIssue=()=>'',ground=()=>200;
let progress={engine:5,steer:5,unlimited:true,claimed:{},floodlights:false},cockpit=false,saveAvailable=true,locationFailed=false,atlasFailed=false;
const site={id:'lumen',x:8000,z:8000,buildings:[{district:0}]},townStyles=['Pine'];
let here=site,cacheRange=10,inside=null,target=null,spot={x:5,z:0,inside:true};
const townAt=()=>here,cacheSpot=()=>spot,cacheDistance=()=>{cacheCalls++;return cacheRange},houseAt=(x,z)=>{houseCalls++;return x===pos[0]?inside:target};
const bicycleSite=()=>null,shedLampDistance=()=>Infinity,lightKey=()=>'H',shipMaxed=()=>true,speedCap=()=>300;
const SKINS={summit:{name:'Summit'}};
let relic={r:{type:'summit',x:8000,z:8002},d:2};
const nearestRelic=()=>progress.unlimited?relic:null;
`+chunk('src/ui/instruments.js','function setReadout')+
chunk('src/core/session.js','let quickGuideState','function start(')+
chunk('src/ui/guidance.js','let guideBindings','function routeHint')+
chunk('src/ui/guidance.js','function aimAt')+
read('src/ui/settlements.js')+`
updateQuickGuide();
assert.equal(created,13);const initial=$('quickGuide').textContent;writes=created=0;
for(let i=0;i<120;i++)updateQuickGuide();assert.equal(writes,0);assert.equal(created,0);
fps=58;updateQuickGuide();assert.equal(writes,1);assert.match($('eyebrow').textContent,/58 fps/);
invertPitch=1;updateQuickGuide();assert.notEqual($('quickGuide').textContent,initial);assert.match($('quickGuide').textContent,/PITCHDOWN  \\/  PITCHUP/);
bindings={...bindings,pitchDown:['NEW']};updateQuickGuide();assert.match($('quickGuide').textContent,/NEW/);
mode='walk';updateQuickGuide();assert.match($('quickGuide').textContent,/Sprint \\/ jump/);
riding=true;updateQuickGuide();assert.match($('quickGuide').textContent,/Pedal \\/ brake/);
riding=false;mode='flight';guidePanel('Step','{forward}',[0,0,1]);assert.equal($('instruction').textContent,'FORWARD');
bindings={...bindings,forward:['F']};guidePanel('Step','{forward}',[0,0,2]);assert.equal($('instruction').textContent,'F');assert.equal(guideTarget[2],2);
const aim=()=>aimAt([0,0,0],[0,0,1],[1,0,0],[0,1,0],1);
aim();assert.equal($('aim').style.left,'50%');assert.equal($('aim').style.top,'50%');writes=0;
for(let i=0;i<120;i++)aim();assert.equal(writes,0);
guideTarget=[.4,0,2];aim();assert.equal($('aim').style.left,'60%');assert.equal(writes,1);
guideTarget=[0,0,-1];aim();assert.equal($('aim').hidden,true);writes=0;aim();assert.equal(writes,0);
guideTarget=null;campaignMark=[0,0,5];aim();assert.equal($('aim').hidden,false);
active=false;aim();assert.equal($('aim').hidden,true);active=true;
landingCue();assert.equal($('approach').hidden,false);assert.match($('landCue').textContent,/Approach Lumen/);writes=0;
for(let i=0;i<120;i++)landingCue();assert.equal(writes,0);
guideOn=false;pos[0]=20000;landingCue();assert.equal($('landCue').hidden,true);assert.equal($('approach').hidden,true);
pos[0]=8000;mode='walk';updateTownHUD(true);assert.match($('shipProgress').textContent,/COSMETIC SIGNAL · SUMMIT/);assert.match($('shipProgress').textContent,/COLLECT FINISH/);writes=houseCalls=cacheCalls=0;
for(let i=0;i<120;i++)updateTownHUD(true);assert.equal(writes,0);assert.equal(houseCalls,0);assert.equal(cacheCalls,120);
cacheRange=2;inside=target={p:{index:1}};updateTownHUD(true);assert.match($('shipProgress').textContent,/SALVAGE CACHE/);assert.equal(houseCalls,2);
target={p:{index:2}};updateTownHUD(true);assert.doesNotMatch($('shipProgress').textContent,/SALVAGE CACHE/);
progress.claimed.lumen=true;houseCalls=cacheCalls=0;updateTownHUD(true);assert.equal(houseCalls,0);assert.equal(cacheCalls,0);
assert.match($('shipProgress').textContent,/Cache salvaged/);updateTownHUD();assert.doesNotMatch($('shipProgress').textContent,/COSMETIC SIGNAL/);
mode='flight';campaign=true;updateTownHUD(true);assert.match($('shipProgress').textContent,/Engine 5/);assert.match($('shipProgress').textContent,/COSMETIC SIGNAL/);
relic=null;updateTownHUD(true);assert.doesNotMatch($('shipProgress').textContent,/COSMETIC SIGNAL/);
`,{assert});
console.log('HUD quick guide, binding refresh, aim, landing prompts and combined cosmetic signals passed.');
