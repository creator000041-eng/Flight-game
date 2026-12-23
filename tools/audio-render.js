// Executed inside an isolated page with the production audio modules.
let seed=4812;
Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
function saveExp(){}
function saveProgress(){}
let ac,gain,active=true,expAudio=null,expUI=false,expSound=true,spatialAudio=false,
 musicEnabled=true,mode='flight',swim=false,riding=false,bikeSpeed=12,speed=350,
 cockpit=false,crashed=false,walkVX=2,walkVZ=1,windX=10,windZ=4,yaw=0,phase=0;
const pos=[7265,15,7470],ride={air:false,crank:0},air={spool:1,brake:.8},
 groundColliders=[{x:7255,z:7460,treeHeight:12}],lmList=[],stations={},
 worldWeather={kind:'Thunderstorm',strength:.8,storm:.9},
 clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=(a,b,v)=>clamp((v-a)/(b-a),0,1),
 onGround=()=>mode==='walk',outpostAt=()=>null,houseAt=()=>null,townAt=()=>null,
 naturalHeight=()=>1,region=()=>0,hydrology=()=>({depth:1,kind:0}),
 animalHabitat=()=>'forest',campaignOn=()=>false,
 held=k=>k===['boost','','','forward','','back','','',''][phase];
const check=(v,msg)=>{if(!v)throw Error(msg)};
const ctx=new OfflineAudioContext(2,24000*26,24000);
// Suspensions let the test drive the game clock without wall-clock sleeps.
window.AudioContext=function(){return new Proxy(ctx,{get(o,k){
 if(k==='state')return 'running';
 if(k==='resume')return async()=>{};
 const v=o[k];return typeof v==='function'?v.bind(o):v;
}})};
musicLevel=gameplayLevel=ambienceLevel=100;
audio();clearInterval(musicTimer);
for(let i=0;i<300&&!fieldSamples;i++)await new Promise(r=>setTimeout(r,10));
check(fieldSamples,'sample decode failed');
let previous=0;
for(speed of [0,85,350,1200]){
 updateEnvAudio();
 const level=expAudio.loops.get('wind').gain.gain._sunwardTarget;
 check(level>previous&&level<.11,'flight wind should rise gently with speed');
 previous=level;
}
speed=350;
check([...expAudio.loops.keys()].every(id=>['wind','weather'].includes(id)),'unexpected ship audio');
gain.gain.value=1.05*100/85;
let waiting=ctx.suspend(.125),start=performance.now(),render=ctx.startRendering();
const layers=new Set();
let maxSources=0,cpu=0;
for(let n=1;n<208;n++){
 await waiting;
 phase=Math.floor(n/6)%9;
 active=n<163;
 mode=['flight','landing','walk','walk','walk','walk','walk','walk','takeoff'][phase];
 spatialAudio=n>70;
 swim=phase===6;riding=phase>=3&&phase<=5;ride.crank+=1.8;
 pos[1]=phase===0?8000:15;
 musicEnabled=n<72;
 const t=performance.now();
 noteAudioAnimal('bird',7263,18,7470);
 updateEnvAudio();musicSchedule();
 if(active)check(expAudio.game.filter.frequency._sunwardTarget===(swim?440:11000),"underwater filter");
 cpu+=performance.now()-t;
 if(active&&phase===2)audioFootstep(n%6===0,6);
 if(active&&n%6===0)audioImpact(['crash','ship','foot','spring','bikeCrash'][phase%5],n);
 if(n===24){for(let i=0;i<50;i++)cue('slam',.31,.45,3000);check(audioEventCount===6,'burst limit')}
 for(const id of expAudio.loops.keys())layers.add(id);
 check(audioEventCount<=6&&musicSources<=20&&expAudio.loops.size<=8,'source limit');
 maxSources=Math.max(maxSources,audioEventCount+musicSources+expAudio.loops.size);
 if(n<207)waiting=ctx.suspend((n+1)*.125);
 await ctx.resume();
}
const data=await render,elapsed=performance.now()-start;
await new Promise(r=>setTimeout(r,50));
check(!musicSources&&!audioEventCount&&!expAudio.loops.size,'sources remain after idle');
check(layers.size===8,'missing layer '+[...layers]);
let peak=0,jump=0,tail=0;
for(let c=0;c<2;c++){
 const x=data.getChannelData(c);
 for(let i=1;i<x.length;i++){
  peak=Math.max(peak,Math.abs(x[i]));
  jump=Math.max(jump,Math.abs(x[i]-x[i-1]));
  if(i>25*24000)tail=Math.max(tail,Math.abs(x[i]));
 }
}
check(peak>.01&&peak<.99&&jump<.35&&tail<.0001,JSON.stringify({peak,jump,tail}));
check(elapsed<26000,'slower than real time');
return {peak,jump,tail,maxSources,elapsedMs:elapsed,updateMs:cpu/207};
