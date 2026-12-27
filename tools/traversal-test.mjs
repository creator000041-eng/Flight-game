// Exercise continuous controls with the production flight, cycling and dive
// solvers. The worker supplies terrain. Streamed scenery is tested separately.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'

const readFile=(path,base)=>base?execFileSync('git',['show',base+':'+path],{encoding:'utf8',maxBuffer:10e6}):readFileSync(path,'utf8')
const read=(name,base)=>readFile('src/'+name+'.js',base)
const modules = ['campaign/routes','campaign/operations','campaign/sites','campaign/structures','campaign/actions',
  'flight/aerodynamics','flight/integration','flight/warnings','bike/mount','bike/collisions',
  'bike/crashes','bike/handling','bike/jumps','bike/simulation','game/diving']
const scenario = `
const expedition={stats:{gorgeBest:0}},progress={badges:{},engine:0,steer:0},SHIP_LEVEL_MAX=5
const groundColliders=[],lmList=[],notice={style:{}},worldWeather={strength:0}
let cloudEntry=0,invertPitch=false,windX=0,windY=0,windZ=0,windClock=0
let cockpit=false,active=true,mode='flight',pos=[0,0,0],pitch=0,roll=0,yaw=0,speed=0,target=0,distance=0
let pitchRate=0,yawRate=0,flash=0,landing=null,park=null,photo=null,swim=null,riding=false
let bikeSpeed=0,bikeSpin=0,landingBob=0,jumpHeight=0,jumpVelocity=0,jumpQueued=false
let walkVX=0,walkVZ=0,walkBob=0,walkSway=0,noticeKey='',messageUntil=0,keys={}
const held=id=>!!keys[id],speedCap=()=>5000/3.6,ground=height
function footGround(x,z){
 const site=outpostAt(x,z)
 return (site&&fieldSurface(site,x,z))??height(x,z)
}
const townDist=s=>Math.hypot(s.x-pos[0],s.z-pos[2])
const groundBlocked=(x,z,solid,bottom)=>stationBlocked(x,z,bottom)
const landmarkFlightObstacle=()=>false,landmarkBlocked=()=>false,houseAt=()=>false
// This fixture has no detailed town mesh; preserve its conservative
// ground-site test, but do not model buildings as infinitely tall.
const townObstacle=(x,z,y)=>!!townAt(x,z)&&(y==null||y<height(x,z)+40),bindText=x=>x
const msg=()=>{},audioImpact=()=>{},saveExp=()=>{},saveLocation=()=>{},toast=()=>{}
const $=()=>({classList:{remove(){}}}),syncSession=()=>assert.fail('impact at '+pos)
function begin(index,step){
 routeState=readCampaign({index,step,active:true})
}
`
const runs = `
// Every apron admits a real, wind-corrected stop and an exit on dry ground.
for(const site of stationList){
 for(const v of [85,155]){
  mode='flight';yaw=0;speed=v;windX=9;windZ=-4
  pos=[site.x,site.y+265,site.z]
  const path=brakingPath()
  pos[0]+=site.x-path.stopX;pos[2]+=site.z-path.stopZ
  landRequest()
  assert.equal(mode,'landing',site.name)
  assert.ok(Math.hypot(landing.x-site.x,landing.z-site.z)<=12.01)
  assert.ok(!stationBlocked(landing.exit.x,landing.exit.z))
  recordLandingTrace([site.name,v,landing])
 }
}
// Fly a real pass through every new survey at a legal height and speed.
for(let index=14;index<operationsBook.length;index++){
 const steps=operationsBook[index].steps
 for(let step=0;step<steps.length;step++){
  const job=steps[step]
  if(job.type!=='scan')continue
  begin(index,step);airReset();mode='flight';yaw=pitch=roll=0;speed=130;windX=windY=windZ=0
  const site=stations[job.site],p=campaignTarget()
  cockpit=!!job.cockpit;worldWeather.strength=site.weather?1:0
  pos=[p[0],site.y+Math.min(800,job.ceiling-60),p[2]-job.seconds*65]
  for(let i=0;i<240&&operation()===job;i++){
   keys={boost:speed<122}
   airAdvance(1/30);campaignTick(1/30)
  }
  assert.notEqual(operation(),job,job.text)
 }
}
airReset();worldWeather.strength=0;windClock=0
// Hold a shallow climbing course with a stock engine and real wind.
begin(gorgeIndex,0)
mode='flight';pos=[145380,540,-210100];yaw=.19;pitch=roll=0;speed=149;windX=windZ=0
for(let i=0;i<1800&&operation().type==='race';i++){
 const next=gorgeTarget()
 const desired=Math.atan2(next[0]-pos[0],Math.max(300,next[2]-pos[2]))-windX/speed
 const steer=desired-yaw+.2*roll
 const aim=(next[1]-pos[1])/1200-windY/speed
 keys={turnRight:steer>.03,turnLeft:steer<-.03,pitchUp:pitch<aim-.03,pitchDown:pitch>aim+.03,boost:speed<140}
 airAdvance(1/30);campaignTick(1/30)
}
assert.equal(routeState.index,gorgeIndex+1,'missed gorge turn '+gorgeLeg+' at '+pos)
assert.ok(expedition.stats.gorgeBest>10&&expedition.stats.gorgeBest<65)
console.log('Stock aircraft gorge run:',expedition.stats.gorgeBest.toFixed(1),'s')
// Begin outside the first post. Use rider inputs for the complete route.
for(const [index,step] of [[17,2],[17,4],[30,2],[30,4],[36,1],[36,3]]){
 begin(index,step)
 const job=operation(),s=stations[job.site],p=trailPoint(job)
 mode='walk';riding=false;pos=[p[0],p[1],p[2]-3];yaw=0
 toggleBike();assert.ok(riding)
 for(let i=0;i<2400&&operation()===job;i++){
  const next=trailPoint(job)
  const angle=Math.atan2(next[0]-pos[0],next[2]-pos[2])-yaw
  const steer=Math.atan2(Math.sin(angle),Math.cos(angle))-.07*ride.turn
  keys={left:steer<-.07,right:steer>.07,forward:Math.abs(steer)<.8&&bikeSpeed<9,back:bikeSpeed>10}
  bikeStep(.05);campaignTick(.05);recordBikeTrace([index,step,i,pos,yaw,pitch,bikeSpeed,bikeSpin,riding,ride,tumble,routeState])
  assert.ok(riding,s.name+' impact at '+pos)
 }
 assert.notEqual(operation(),job,s.name+' post '+routeState.post+' at '+pos)
}
riding=false
// Swim from the actual shore marker through the opening and collect the case.
const bindings={dive:['KeyG'],bike:['KeyV']},keyLabel=x=>x
let expDistancePos,groundZoom
for(const [index,step] of [[25,0],[28,0],[32,2],[37,1]]){
 begin(index,step)
 const job=operation(),s=stations[job.site],p=campaignTarget()
 pos=[s.x,height(s.x,s.z+99)+1.72,s.z+99]
 toggleSwim();assert.ok(swim);pitch=0
 for(let i=0;i<500&&localDistance(p)>2.1;i++){
  yaw=Math.atan2(p[0]-pos[0],p[2]-pos[2])
  keys={forward:true,sprint:pos[1]>p[1]+.1}
  swimStep(.05)
  assert.ok(!wreckBlocked(...pos))
 }
 keys={loot:true}
 assert.ok(campaignAction())
 for(let i=0;i<35&&fieldAction;i++)campaignTick(.05)
 assert.notEqual(operation(),job,s.name+' dive at '+pos)
 toggleSwim()
}
// Short higher-speed runs on real graded surfaces, including deliberate
// approaches to a solid sign from a safe starting clearance.
progress.bicycle=true;mode='walk';swim=null;
for(const s of [stations.pass,stations.pine,stations.saddle,stations.braid,stations.aspen]){
 const a=s.trail[0],b=s.trail[1],direction=Math.atan2(b[0]-a[0],b[2]-a[2]);
 for(const initial of [20,35,60]){
  riding=false;tumble=null;jumpHeight=jumpVelocity=0;mode='walk';yaw=direction;
  pos=[s.x+a[0],s.y+a[1]+1.72,s.z+a[2]];
  toggleBike();assert.ok(riding,s.name+' fast mount');bikeSpeed=initial;keys={forward:true};
  for(let i=0;i<8&&riding;i++){bikeStep(.05);recordBikeTrace([s.name,initial,i,pos,yaw,pitch,bikeSpeed,bikeSpin,riding,ride,tumble]);}
 }
 // Head into a trail sign from four metres away, while still testing
 // the original swept front wheel and full wall-normal/impact solver.
 const [x,y,z]=s.signs[1];riding=false;tumble=null;jumpHeight=jumpVelocity=0;mode='walk';
 pos=[s.x+x-4,footGround(s.x+x-4,s.z+z)+1.72,s.z+z];yaw=Math.PI/2;
 toggleBike();if(riding){bikeSpeed=20;keys={forward:true};for(let i=0;i<8&&riding;i++){bikeStep(.05);recordBikeTrace([s.name,'sign',i,pos,yaw,pitch,bikeSpeed,bikeSpin,riding,ride,tumble]);}}
}
console.log('Landing corridors, six trail rides, faster cycling/sign contacts and four shore-to-case dives passed.')
`
function run(base){
 const worker=readFile('dist/game.js',base).split('\n').find(s=>s.startsWith('const WORKER_CODE='))
 const aircraft=read('render/aircraft',base),walk=read('game/walking',base);
 const landingDigest=createHash('sha256');let approaches=0;
 const recordLandingTrace=v=>{landingDigest.update(JSON.stringify(v));approaches++;};
 const digest=createHash('sha256'),fastDigest=createHash('sha256'),contactDigest=createHash('sha256');let frames=0,fastFrames=0,contactFrames=0,contactStops=0,fastStops=0;
 const recordBikeTrace=v=>{const packed=JSON.stringify(v);digest.update(packed);frames++;if(typeof v[0]==='string'){if(v[1]==='sign'){contactDigest.update(packed);contactFrames++;if(!v[8])contactStops++;}else{fastDigest.update(packed);fastFrames++;if(!v[8])fastStops++;}}};
 runInNewContext(['(()=>{',JSON.parse(worker.slice(18,-1)),scenario,
  aircraft.slice(aircraft.indexOf('function clamp('),aircraft.indexOf('const EXP_KEY')),
  walk.slice(walk.indexOf('function brakingPath'),walk.indexOf('function tryPointerLock')),
  read('audio/music',base).split('\n')[0],...modules.map(n=>read(n,base)),runs,'})()'].join('\n'),{assert,console,Math,performance,recordBikeTrace,recordLandingTrace});
 return {approaches,landingSha:landingDigest.digest('hex'),frames,fastFrames,contactFrames,contactStops,fastStops,sha:digest.digest('hex'),fastSha:fastDigest.digest('hex'),contactSha:contactDigest.digest('hex')};
}
const actual=run();
assert.ok(actual.fastFrames>0&&actual.contactFrames>0&&actual.contactStops>0);
const base=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
if(base)assert.deepEqual(actual,run(base),'exact per-step bicycle dynamics against previous branch');
const terminalBase=process.argv.find(a=>a.startsWith('--compare-terminal-base='))?.split('=')[1];
if(terminalBase){
 const old=run(terminalBase);
 for(const k of ['fastFrames','contactFrames','contactStops','fastStops','fastSha','contactSha'])assert.equal(actual[k],old[k],'outside-terminal trace '+k);
 assert.notEqual(actual.sha,old.sha,'terminal grade correction should affect complete rides');
 console.log('Terminal-only intended traversal correction:',{before:old,after:actual});
}
console.log('Cycling state trace:',actual);
