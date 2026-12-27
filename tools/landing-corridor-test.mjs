// Exercise the actual landing planner and shared flight obstacle predicates
// with controlled collision fields. The browser test covers real Lumen houses.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {execFileSync} from 'node:child_process';
const read=(name,base)=>base?execFileSync('git',['show',base+':src/'+name+'.js'],{encoding:'utf8'}):readFileSync('src/'+name+'.js','utf8');
function setup(base){
 const walk=read('game/walking',base),air=read('render/aircraft',base),integration=read('flight/integration',base);
 const fixture=`
 let pos=[0,112,0],speed=155,yaw=Math.PI/2,pitch=0,roll=0,mode='flight',landing=null,groundReveal=1;
 let yawRate=2,pitchRate=3,messageUntil=10,notice='',lmList=[],velocity=[155,0,0];
 const lerp=(a,b,t)=>a+(b-a)*t,ground=()=>100,airVelocity=()=>velocity,approachIssue=()=>'';
 const dryFootprint=()=>true,waterAt=()=>0,landmarkBlocked=()=>false;
 let surface=()=>100,solid=()=>false,station=()=>false,landmark=()=>false,checks=0;
 const flightSurface=(x,z)=>surface(x,z),msg=t=>notice=t;
 const townObstacle=(x,z,y,pad)=>{if(pad===5)checks++;return solid(x,y,z,pad);};
 const stationBlocked=(x,z,y,pad)=>station(x,y,z,pad);
 const landmarkFlightObstacle=(x,y,z)=>landmark(x,y,z);
 const reset=()=>{mode='flight';pos=[0,112,0];landing=null;groundReveal=1;yawRate=2;pitchRate=3;notice='';surface=()=>100;solid=station=landmark=()=>false;checks=0;};
 `;
 return runInNewContext([fixture,air.slice(air.indexOf('function clamp('),air.indexOf('function onGround(')).replace('let groundReveal=0;',''),
 integration.includes('function airSolidObstacle')?integration.slice(integration.indexOf('function airSolidObstacle'),integration.indexOf('function airAdvance')):'',
 walk.slice(walk.indexOf('function brakingPath'),walk.indexOf('function tryPointerLock')),
 `globalThis.fixture={get plan(){return landing;},get notice(){return notice;},get mode(){return mode;},
 get state(){return [pos.slice(),speed,yawRate,pitchRate,groundReveal];},get checks(){return checks;},
 reset,request:()=>landRequest(),corridor:p=>landingCorridorBlocked(p),
 setSolid:f=>solid=f,setStation:f=>station=f,setLandmark:f=>landmark=f,setSurface:f=>surface=f,
 setPos:p=>pos=p.slice(),setVelocity:v=>velocity=v.slice()};`].join('\n'),{Math,performance});
}
const f=setup();
const copy=x=>JSON.parse(JSON.stringify(x));
f.request();assert.equal(f.mode,'landing');const safe=copy(f.plan);assert.ok(f.checks>0);
const base=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
if(base){const old=setup(base);old.request();assert.deepEqual(copy(old.plan),safe,'safe plan changed');}
function reject(set){
 f.reset();set();const before=copy(f.state);f.request();assert.equal(f.mode,'flight');assert.equal(f.plan,null);
 assert.match(f.notice,/OBSTACLE IN LANDING PATH/);assert.deepEqual(copy(f.state),before,'rejection changed motion');
}
// Low brake passes a house and a separate tower; both are safely beyond
// touchdown/exit checks. The same sites do not block a higher overflight.
reject(()=>f.setSolid((x,y,z,pad)=>Math.abs(x-40)<=1+pad&&Math.abs(z)<2+pad&&y<135));
reject(()=>f.setStation((x,y,z,pad)=>Math.abs(x-72)<1+pad&&Math.abs(z)<1+pad&&y<150));
reject(()=>f.setLandmark((x,y,z)=>Math.abs(x-60)<7&&Math.abs(z)<5&&y<140));
f.reset();f.setPos([0,270,0]);f.setSolid((x,y,z,pad)=>Math.abs(x-40)<=1+pad&&Math.abs(z)<2+pad&&y<135);
f.request();assert.equal(f.mode,'landing');
// Deliberate return and overhead fixtures isolate path stages. The
// non-monotone landmark stands either in a lift, alignment, or descent
// column, never at the touchdown itself.
const l={...safe,start:[0,180,0],vx:100,vy:0,vz:0,brakeTime:2,brakeLift:0,stopX:100,stopY:180,stopZ:0,clearance:220,x:112,z:0,y:103};
f.reset();assert.equal(f.corridor(l),false);
f.setLandmark((x,y)=>Math.abs(x-100)<.01&&Math.abs(y-200)<7);assert.equal(f.corridor(l),true,'vertical lift');
f.setLandmark((x,y)=>Math.abs(x-106)<3&&Math.abs(y-220)<2);assert.equal(f.corridor(l),true,'return alignment');
f.setLandmark((x,y)=>Math.abs(x-112)<.01&&Math.abs(y-160)<7);assert.equal(f.corridor(l),true,'vertical descent');
f.setLandmark((x,y)=>Math.abs(x-20)<3&&Math.abs(y-207)<2);f.setSurface(x=>x>15&&x<26?200:100);
assert.equal(f.corridor(l),true,'actual terrain clamp into overhead');
console.log('Landing corridor: exact clear stop, house/station/landmark brake rejection, safe high crossing, lift/return/descent/terrain-clamp obstacle checks.');
