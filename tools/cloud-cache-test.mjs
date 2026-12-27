// Compare exact cloud submission and veil, not just cloud counts.
// Optional: node tools/cloud-cache-test.mjs --compare-base=<commit>
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
const path='src/render/sky.js',sky=fs.readFileSync(path,'utf8');
const noise=fs.readFileSync('src/world/biomes.js','utf8').split('const names=')[0];
const base=process.argv.find(a=>a.startsWith('--compare-base='))?.split('=')[1];
const before=base?execFileSync('git',['show',base+':'+path],{encoding:'utf8'}):null;
function simulation(src){
 const body=src.slice(src.indexOf('function cloudRandom'));
 return new Function(noise+`
 let calls=[],capture=true,ground=false,swim=false,expWeather=true,expDay=true,expedition={clock:.5},cfg={},viewFocal=1.2,worldLight=1,speed=130,cloudEntry=0;
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),onGround=()=>ground;
 const cloudU=new Proxy({},{get:(_,key)=>key}),cloudProgram=1,program=2,cloudA=0,pa=0,ca=1,cloudBuffer=0;
 const put=(...a)=>{if(capture)calls.push(a)};
 const gl=new Proxy({uniform1f:put,uniform2f:put,uniform3fv:put,drawArrays:()=>put('draw')},{get:(o,k)=>o[k]??(()=>{})});
 `+body+`
 let random=0,weather=0;
 const r=cloudRandom,n=noise;
 cloudRandom=(...a)=>{random++;return r(...a)};noise=(...a)=>{weather++;return n(...a)};
 return {frame(f,record=true){capture=record;calls=[];ground=f.ground;swim=f.swim;expWeather=f.weather;expedition.clock=f.clock;seed=f.seed;
 cfg={clouds:f.clouds,quality:f.quality,view:f.view,groundView:f.view,groundClouds:f.groundClouds};
 speed=f.speed;viewFocal=f.focal;
 drawClouds(f.camera,f.forward,f.right,f.up,[.45,.58,.69],f.aspect,f.time);
 return record?[cloudEntry,calls]:cloudEntry;
 },reset(){cloudEntry=0;cloudLastTime=null;random=weather=0;},counts(){return {random,weather,slots:typeof cloudCells==='undefined'?null:cloudCells.filter(Boolean).length};},r};
 `)();
}
const modern=simulation(sky),old=before?simulation(before):null;
const fixtures=[];
function frame(camera,time,opts={}){
 const yaw=opts.yaw??time*.13,pitch=opts.pitch??.1*Math.sin(time*.7),roll=opts.roll??time*.27;
 const f=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
 const r=[Math.cos(yaw),0,-Math.sin(yaw)],u=[-Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch),-Math.cos(yaw)*Math.sin(pitch)];
 const right=r.map((v,i)=>v*Math.cos(roll)+u[i]*Math.sin(roll)),up=u.map((v,i)=>v*Math.cos(roll)-r[i]*Math.sin(roll));
 return {camera,time,forward:f,right,up,quality:2,view:100,aspect:16/9,clock:.5,seed:83,speed:420,clouds:true,ground:false,swim:false,weather:true,groundClouds:2,focal:1.2,...opts};
}
// Repeated high-speed tracks through varying altitude, weather, aspect, roll and quality.
for(let q=0;q<3;q++)for(let i=0;i<240;i++){
 const t=q*25+i*.09;
 fixtures.push(frame([52206+650*t,1100+4800*Math.sin(i/100),6500-430*t],t,{
 quality:q,view:[35,65,100][q],clock:(i%120)/120,seed:i%90<45?83:15,weather:i%50<40,
 aspect:[16/9,4/3,9/16][Math.floor(i/80)],focal:.75+(i%13)*.08,ground:i>=210,groundClouds:i%2+1,
 clouds:i!==225,swim:i===226,speed:200+i*28}));
}
// Refill/alias exactly at the direct-mapped cache wrap, including negative and long-range cells.
for(let i=0;i<180;i++){
 const x=(i%3===0?1:-1)*(i*16+3)*22000,z=(i%2===0?1:-1)*(i*32-2)*22000;
 fixtures.push(frame([x+i*100,1000+(i%10)*1000,z],80+i*.2,{weather:i%2===0,clock:i/180,quality:i%3}));
}
// A known always-present low cumulus formation: sweep through its actual
// ellipsoid at high speed, then leave and return while banked.
let target;
for(let j=-3;j<4&&!target;j++)for(let i=-3;i<4&&!target;i++){
 const R=k=>modern.r(i,j,k);
 if(R(0)<.20&&R(3)<.46)target={x:(i+.12+.76*R(1))*22000,z:(j+.12+.76*R(2))*22000,base:950+R(4)*1900,thick:450+R(5)*1400,rx:2200+R(6)*4500,angle:R(8)*6.283};
}
assert.ok(target);
let crossing=[];
for(let i=0;i<280;i++){
 const t=120+i*.07,d=target.rx*(i/279*3-1.5);
 const f=frame([target.x+t*7+d*Math.cos(target.angle),target.base+target.thick*.5,target.z+t*2.4+d*Math.sin(target.angle)],t,{weather:false,yaw:target.angle,view:50,quality:Math.floor(i/94),speed:900});
 fixtures.push(f);crossing.push(f);
}
let draws=0,insideMax=0,delta=0,previous=0,hash=createHash('sha256');
for(let i=0;i<fixtures.length;i++){
 const f=fixtures[i],a=modern.frame(f);
 if(old)assert.deepEqual(a,old.frame(f),`cloud draw/veil at fixture ${i}`);
 assert.ok(a[0]>=0&&a[0]<=.82);
 if(i>=fixtures.length-crossing.length){insideMax=Math.max(insideMax,a[0]);if(i>fixtures.length-crossing.length)delta=Math.max(delta,Math.abs(a[0]-previous));}
 previous=a[0];
 draws+=a[1].filter(c=>c[0]==='draw').length;hash.update(JSON.stringify(a));
}
const digest=hash.digest('hex');
assert.ok(draws>10000&&insideMax>.70&&delta<.08);
assert.ok(modern.counts().slots<=256);
const workload={before:old?.counts(),after:modern.counts(),draws,digest,insideMax,delta,fixtures:fixtures.length};
// Pair warm and cold motion workloads, with unchanged weather seed, not WebGL FPS.
if(old){
 const motion=fixtures.slice(480,690);
 function bench(model,frames){model.reset();const s=performance.now();for(let i=0;i<6;i++)for(const f of frames)model.frame(f,false);return performance.now()-s}
 const samples=[[],[]];for(let i=0;i<9;i++)for(const k of i%2?[1,0]:[0,1])samples[k].push(bench([old,modern][k],motion));
 const med=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)];
 workload.cpuMs=samples.map(med);
}
console.log('Cloud cache exact submission and veil:',JSON.stringify(workload));
