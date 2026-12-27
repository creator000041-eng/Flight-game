// Data-only creative plans. Never download or execute code, accept shell
// arguments, external asset URLs, or use plan text as an FFmpeg filter/path.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEGACY_PLAN_CAPTURE as spec } from './capture-spec.mjs';

export const PLAN_URL='https://raw.githubusercontent.com/creator000041-eng/Flight-game/development/tools/reels/plans/next-batch.json';
export const LOCAL_PLAN=path.join(path.dirname(fileURLToPath(import.meta.url)),'plans','next-batch.json');
const LIMIT=64*1024;
const MUSIC=Object.freeze({
 cinematic:{slug:'01-Cinematic',gain:4.8},
 speed:{slug:'02-Speed',gain:3.7},
 exploration:{slug:'03-Exploration',gain:4.1}
});
const STYLES=new Set(['Hook','Brand','Sub','URL']);
const bad=(at,message)=>{throw Error('Invalid reel plan at '+at+': '+message)};
function exact(x,keys,at){
 if(!x||typeof x!=='object'||Array.isArray(x)||Object.getPrototypeOf(x)!==Object.prototype)bad(at,'expected an object');
 if(Object.keys(x).length!==keys.length||keys.some(k=>!Object.hasOwn(x,k)))bad(at,'expected exactly '+keys.join(', '));
}
function num(x,min,max,at){if(typeof x!=='number'||!Number.isFinite(x)||x<min||x>max)bad(at,'number outside permitted range');return x}
function text(x,max,at,pattern=/^[\p{L}\p{N} .,!?':;()&%+–—\-\n]+$/u){
 if(typeof x!=='string'||x.length<1||x.length>max||!pattern.test(x)||x.trim()!==x)bad(at,'invalid text');
 return x;
}
function xyz(x,mode,at){
 if(!Array.isArray(x)||x.length!==3)bad(at,'expected [x, altitude, z]');
 num(x[0],-5000000,5000000,at+'.x');num(x[2],-5000000,5000000,at+'.z');
 const limits={clearance:[15,5000],absolute:[0,25000],ground:[0,0],depth:[.8,40]};
 num(x[1],...limits[mode],at+'.altitude');
}
function camera(c,at,legacy){
 exact(c,['side','behind','above','ahead','lookSide','lookHeight','focal'],at);
 num(c.side,-150,150,at+'.side');num(c.behind,-150,200,at+'.behind');num(c.above,-20,120,at+'.above');
 num(c.ahead,-100,150,at+'.ahead');num(c.lookSide,-100,100,at+'.lookSide');num(c.lookHeight,-30,80,at+'.lookHeight');num(c.focal,.55,1.40,at+'.focal');
 if(legacy&&Math.hypot(c.side,c.behind,c.above)<8)bad(at,'camera too close to the aircraft');
}
export function validatePlan(plan){
 exact(plan,['version','id','concept','reels'],'plan');
 if(![1,2,3].includes(plan.version))bad('version','unsupported schema');
 const legacy=plan.version===1,actions=plan.version===3;
 text(plan.id,64,'id',/^[a-z0-9][a-z0-9-]*$/);
 text(plan.concept,100,'concept');if(!Array.isArray(plan.reels)||(legacy?plan.reels.length!==spec.reels:plan.reels.length<1||plan.reels.length>5))bad('reels',legacy?'exactly three reels required':'one to five reels required');
 const titles=new Set();let batchDuration=0;
 for(let i=0;i<plan.reels.length;i++){
  const r=plan.reels[i],at='reels['+i+']';
  exact(r,['title','music','shots','captions'],at);
  text(r.title,55,at+'.title',/^[A-Za-z0-9][A-Za-z0-9 &'\-]*$/);
  const title=r.title.toLowerCase();if(titles.has(title))bad(at+'.title','duplicate title');titles.add(title);
  if(typeof r.music!=='string'||!Object.hasOwn(MUSIC,r.music))bad(at+'.music','choose cinematic, speed or exploration');
  if(!Array.isArray(r.shots)||r.shots.length<(legacy?2:1)||r.shots.length>(legacy?4:8))bad(at+'.shots','invalid number of shots');
  let duration=0;
  for(let j=0;j<r.shots.length;j++){
   const s=r.shots[j],a=at+'.shots['+j+']';
   exact(s,legacy?['label','seconds','from','to','altitudeMode','clock','roll','speed','cameraFrom','cameraTo']:['label','seconds','mode','from','to','altitudeMode','hour','endHour','heading','weather','weatherStrength','roll','speed','cameraFrom','cameraTo',...(actions?['action']:[])],a);
   text(s.label,60,a+'.label');num(s.seconds,legacy?4:2,legacy?12:45,a+'.seconds');if(!Number.isInteger(s.seconds))bad(a+'.seconds','whole seconds required');duration+=s.seconds;
   const mode=legacy?'flight':s.mode;
   if(!['flight','walk','bike','swim','landed','scenic'].includes(mode))bad(a+'.mode','unknown gameplay mode');
   if(actions){
    if(!['none','bike-jump','wreck-salvage'].includes(s.action))bad(a+'.action','unknown directed action');
    if(s.action==='bike-jump'&&(mode!=='bike'||s.seconds<4))bad(a+'.action','a bike jump needs a bike shot of at least four seconds');
    if(s.action==='wreck-salvage'&&(mode!=='swim'||s.seconds<3))bad(a+'.action','a salvage shot needs at least three seconds underwater');
   }
   const altModes=mode==='swim'?['depth']:['walk','bike','landed'].includes(mode)?['ground']:['absolute','clearance'];
   if(!altModes.includes(s.altitudeMode))bad(a+'.altitudeMode','altitude mode incompatible with gameplay mode');
   xyz(s.from,s.altitudeMode,a+'.from');xyz(s.to,s.altitudeMode,a+'.to');
   const distance=Math.hypot(s.to[0]-s.from[0],s.to[2]-s.from[2]);
   const maxDistance=mode==='walk'?11*s.seconds:mode==='bike'?36*s.seconds:mode==='swim'?5*s.seconds:6000;
   num(distance,legacy?10:0,mode==='landed'?0:maxDistance,a+'.path length');
   if(mode==='swim'&&Math.hypot(distance,s.to[1]-s.from[1])>5*s.seconds)bad(a+'.path length','swim path exceeds 5 m/s');
   if(legacy)num(s.clock,0,1,a+'.clock');
   else{
    num(s.hour,0,24,a+'.hour');num(s.endHour,0,48,a+'.endHour');num(s.heading,-360,360,a+'.heading');
    if(!['Clear','Mist','Rain','Thunderstorm','Snow','Sandstorm'].includes(s.weather))bad(a+'.weather','unknown weather');
    num(s.weatherStrength,0,1,a+'.weatherStrength');
    if(s.weather==='Clear'&&s.weatherStrength!==0)bad(a+'.weatherStrength','clear weather requires zero strength');
   }
   num(s.roll,-.5,.5,a+'.roll');num(s.speed,legacy?40:0,500,a+'.speed');
   camera(s.cameraFrom,a+'.cameraFrom',legacy||mode==='flight'||mode==='landed');camera(s.cameraTo,a+'.cameraTo',legacy||mode==='flight'||mode==='landed');
  }
  if(legacy?duration!==spec.secondsPerReel:duration<6||duration>45)bad(at+'.shots',legacy?'shot durations must total 20 seconds':'reel duration must be 6–45 seconds');
  batchDuration+=duration;
  if(!Array.isArray(r.captions)||r.captions.length<(legacy?1:0)||r.captions.length>(legacy?8:12))bad(at+'.captions','invalid number of caption events');
  for(let j=0;j<r.captions.length;j++){
   const c=r.captions[j],a=at+'.captions['+j+']';
   exact(c,['start','end','style','text'],a);num(c.start,0,duration,a+'.start');num(c.end,0,duration,a+'.end');
   if(c.end-c.start<.5)bad(a,'caption must last at least half a second');
   if(!STYLES.has(c.style))bad(a+'.style','unknown caption style');
   text(c.text,92,a+'.text');
   if(c.text.split('\n').length>2||c.text.split('\n').some(x=>x.length>50))bad(a+'.text','use up to two short lines');
   if(c.style==='URL'&&c.text!=='playsunwardgame.com')bad(a+'.text','only the Sunward website is permitted');
  }
 }
 if(batchDuration>100)bad('reels','batch duration may not exceed 100 seconds');
 return plan;
}
function parsePlan(input){
 if(Buffer.byteLength(input,'utf8')>LIMIT)throw Error('Reel plan exceeds 64 KB');
 return validatePlan(JSON.parse(input));
}
export async function readPlan(file=LOCAL_PLAN){
 return parsePlan(await fs.readFile(file,'utf8'));
}
export async function loadLatestPlan(){
 // The owner authorized fetching only this fixed public JSON resource. Reject
 // redirects, unknown fields, huge bodies and stale offline fallbacks.
 const response=await fetch(PLAN_URL+'?fresh='+Date.now(),{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000),headers:{accept:'text/plain, application/json'}});
 if(!response.ok||!response.body)throw Error('Could not fetch latest reel plan: HTTP '+response.status);
 const reader=response.body.getReader(),chunks=[];let size=0;
 try{
  for(;;){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>LIMIT)throw Error('Reel plan exceeds 64 KB');chunks.push(Buffer.from(value))}
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
 return parsePlan(Buffer.concat(chunks).toString('utf8'));
}
export function plannedEdits(plan){
 validatePlan(plan);
 return plan.reels.map((r,i)=>({...MUSIC[r.music],title:String(i+1).padStart(2,'0')+' - Sunward '+r.title,captions:r.captions}));
}
function assTime(seconds){
 const cs=Math.round(seconds*100),h=Math.floor(cs/360000),m=Math.floor(cs/6000)%60,s=Math.floor(cs/100)%60,f=cs%100,p=n=>String(n).padStart(2,'0');
 return h+':'+p(m)+':'+p(s)+'.'+p(f);
}
export function plannedAss(template,captions){
 const header=template.split('[Events]')[0];
 return header+'[Events]\nFormat: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text\n'+captions.map(c=>
  'Dialogue: 0,'+assTime(c.start)+','+assTime(c.end)+','+c.style+',,0,0,0,,{\\fad(150,180)}'+c.text.replace(/\n/g,'\\N')).join('\n')+'\n';
}
