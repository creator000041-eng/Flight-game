// Data-only creative plans. Never download or execute code, accept shell
// arguments, external asset URLs, or use plan text as an FFmpeg filter/path.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CURRENT_CAPTURE as spec } from './capture-spec.mjs';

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
 num(x[0],-1000000,1000000,at+'.x');num(x[2],-1000000,1000000,at+'.z');
 num(x[1],mode==='clearance'?15:0,mode==='clearance'?5000:25000,at+'.altitude');
}
function camera(c,at){
 exact(c,['side','behind','above','ahead','lookSide','lookHeight','focal'],at);
 num(c.side,-150,150,at+'.side');num(c.behind,-150,200,at+'.behind');num(c.above,-20,120,at+'.above');
 num(c.ahead,-100,150,at+'.ahead');num(c.lookSide,-100,100,at+'.lookSide');num(c.lookHeight,-30,80,at+'.lookHeight');num(c.focal,.55,1.40,at+'.focal');
 if(Math.hypot(c.side,c.behind,c.above)<8)bad(at,'camera too close to the aircraft');
}
export function validatePlan(plan){
 exact(plan,['version','id','concept','reels'],'plan');
 if(plan.version!==1)bad('version','unsupported schema');
 text(plan.id,64,'id',/^[a-z0-9][a-z0-9-]*$/);
 text(plan.concept,100,'concept');if(!Array.isArray(plan.reels)||plan.reels.length!==spec.reels)bad('reels','exactly three reels required');
 const titles=new Set();
 for(let i=0;i<plan.reels.length;i++){
  const r=plan.reels[i],at='reels['+i+']';
  exact(r,['title','music','shots','captions'],at);
  text(r.title,55,at+'.title',/^[A-Za-z0-9][A-Za-z0-9 &'\-]*$/);
  const title=r.title.toLowerCase();if(titles.has(title))bad(at+'.title','duplicate title');titles.add(title);
  if(typeof r.music!=='string'||!Object.hasOwn(MUSIC,r.music))bad(at+'.music','choose cinematic, speed or exploration');
  if(!Array.isArray(r.shots)||r.shots.length<2||r.shots.length>4)bad(at+'.shots','two to four shots required');
  let duration=0;
  for(let j=0;j<r.shots.length;j++){
   const s=r.shots[j],a=at+'.shots['+j+']';
   exact(s,['label','seconds','from','to','altitudeMode','clock','roll','speed','cameraFrom','cameraTo'],a);
   text(s.label,60,a+'.label');num(s.seconds,4,12,a+'.seconds');if(!Number.isInteger(s.seconds))bad(a+'.seconds','whole seconds required');duration+=s.seconds;
   if(!['absolute','clearance'].includes(s.altitudeMode))bad(a+'.altitudeMode','use absolute or clearance');
   xyz(s.from,s.altitudeMode,a+'.from');xyz(s.to,s.altitudeMode,a+'.to');
   num(Math.hypot(s.to[0]-s.from[0],s.to[2]-s.from[2]),10,6000,a+'.path length');
   num(s.clock,0,1,a+'.clock');num(s.roll,-.5,.5,a+'.roll');num(s.speed,40,500,a+'.speed');
   camera(s.cameraFrom,a+'.cameraFrom');camera(s.cameraTo,a+'.cameraTo');
  }
  if(duration!==spec.secondsPerReel)bad(at+'.shots','shot durations must total '+spec.secondsPerReel+' seconds');
  if(!Array.isArray(r.captions)||r.captions.length<1||r.captions.length>8)bad(at+'.captions','one to eight caption events required');
  for(let j=0;j<r.captions.length;j++){
   const c=r.captions[j],a=at+'.captions['+j+']';
   exact(c,['start','end','style','text'],a);num(c.start,0,spec.secondsPerReel,a+'.start');num(c.end,0,spec.secondsPerReel,a+'.end');
   if(c.end-c.start<.5)bad(a,'caption must last at least half a second');
   if(!STYLES.has(c.style))bad(a+'.style','unknown caption style');
   text(c.text,92,a+'.text');
   if(c.text.split('\n').length>2||c.text.split('\n').some(x=>x.length>50))bad(a+'.text','use up to two short lines');
   if(c.style==='URL'&&c.text!=='playsunwardgame.com')bad(a+'.text','only the Sunward website is permitted');
  }
 }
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
