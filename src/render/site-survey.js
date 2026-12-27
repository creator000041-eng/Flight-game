// Opportunistic world-site discovery uses the existing scenery worker.
// Ground/water/solid collision calculations remain authoritative on the
// renderer thread; urgent nearby candidates retain the synchronous path.
const siteSurveyWanted=new Map();
let siteSurveyPending=null,siteSurveySerial=0,siteSurveyFailed=false;
const siteSurveyStats={requested:0,completed:0,cached:0,urgent:0,fallback:0,failures:0};
function siteSurveyCache(kind){return kind==='town'?TOWN_CACHE:kind==='relic'?relicSites:landmarkCache;}
function buildSiteSurvey(kind,candidate){return kind==='town'?townSite(candidate):kind==='relic'?relicSite(candidate.i,candidate.j):lmSite(candidate);}
function cancelSiteSurveyWanted(kind){siteSurveyWanted.delete(kind);}
function siteSurveyUrgent(kind,candidate,position=pos,velocity=Math.max(0,speed||0,bikeSpeed||0)){
 // Allow for landmark/relic relocation during validation (waterfall grids,
 // local relief and basin shore searches; relic offset below 2.24 km).
 // Keep several seconds of forward travel plus a local collision/landing
 // margin; distant discovery can wait briefly.
 const radius=(kind==='town'?3000:6000)+Math.max(0,velocity)*2;
 return Math.hypot(candidate.x-position[0],candidate.z-position[2])<=radius;
}
function siteSurveyCandidateIndex(kind,queue){
 // The queue's original nearest-first order is refreshed per cell. Within
 // a cell the aircraft can approach a previously more distant candidate.
 // Prioritize anything now inside the urgent safety radius.
 let best=-1,nearest=Infinity;
 for(let i=0;i<queue.length;i++){
  const c=queue[i];
  if(!siteSurveyUrgent(kind,c))continue;
  const d=(c.x-pos[0])**2+(c.z-pos[2])**2;
  if(d<nearest){nearest=d;best=i;}
 }
 return best<0?0:best;
}
function scanSiteCandidate(kind,queue,t){
 if(!queue.length){cancelSiteSurveyWanted(kind);return null;}
 const index=siteSurveyCandidateIndex(kind,queue),c=queue[index],cache=siteSurveyCache(kind);
 const urgent=siteSurveyUrgent(kind,c),wanted=siteSurveyWanted.get(kind);
 function consume(site){
  queue.splice(index,1);
  if(siteSurveyWanted.get(kind)?.candidate.id===c.id)cancelSiteSurveyWanted(kind);
  return {site};
 }
 if(cache.has(c.id)){siteSurveyStats.cached++;return consume(cache.get(c.id));}
 if(urgent||!sceneWorker||siteSurveyFailed){
  if(urgent)siteSurveyStats.urgent++;else siteSurveyStats.fallback++;
  return consume(buildSiteSurvey(kind,c));
 }
 // Never remove a far candidate before a result is ready. A busy/failed
 // worker may defer it for one second (three seconds for a dispatched request), then use the exact fallback.
 if(wanted?.candidate.id!==c.id)siteSurveyWanted.set(kind,{kind,candidate:c,since:t});
 else if(t-wanted.since>(siteSurveyPending?.id===c.id&&siteSurveyPending.kind===kind?3000:1000)){siteSurveyStats.fallback++;return consume(buildSiteSurvey(kind,c));}
 return null;
}
function serviceSiteSurvey(t,reserveFlightSlot=false){
 // Site metadata is subordinate to local geometry; only one survey
 // may be outstanding. Normal dispatch follows scenery requests.
 if(siteSurveyPending){
  if(t-siteSurveyPending.started>5000){
   siteSurveyPending=null;siteSurveyFailed=true;siteSurveyStats.failures++;
  }
  return;
 }
 if(!sceneWorker||siteSurveyFailed||!siteSurveyWanted.size||scenePending.size+sceneDone.length>=3)return;
 // A perpetually full airborne queue would otherwise force every far
 // scan onto the main thread. On one scene-first frame in eight, reserve
 // a free slot for an aged candidate; never reserve ground collider work.
 if(reserveFlightSlot&&(groundApproach()||tick%8!==3))return;
 // Don't hold ground collider jobs behind site validation. In flight
 // allow one survey at the tail of the existing 3-job queue, after
 // geometry requests, rather than waiting for a perfectly idle worker.
 for(const key of scenePending.keys())if(key.startsWith('ground:'))return;
 if(groundApproach()&&(!groundReady()||riding&&bikeSpeed>8||scenePending.size>0))return;
 let next=null;
 for(const [kind,wanted] of siteSurveyWanted){
  if(siteSurveyCache(kind).has(wanted.candidate.id)){siteSurveyWanted.delete(kind);continue;}
  if(!next||wanted.since<next.since)next=wanted;
 }
 if(!next||reserveFlightSlot&&t-next.since<150)return;
 const token=++siteSurveySerial;
 try{
  sceneWorker.postMessage({kind:'site-survey',survey:next.kind,candidate:next.candidate,token});
  siteSurveyPending={kind:next.kind,id:next.candidate.id,token,started:t};
  siteSurveyStats.requested++;
 }catch(e){siteSurveyFailed=true;siteSurveyStats.failures++;}
}
function completeSiteSurvey(data){
 const pending=siteSurveyPending;
 if(!pending||data.token!==pending.token)return; // stale/cancelled reply
 siteSurveyPending=null;
 if(data.error||data.survey!==pending.kind||data.id!==pending.id||data.site!==null&&data.site?.id!==pending.id){
  siteSurveyFailed=true;siteSurveyStats.failures++;return;
 }
 // Pure deterministic metadata remains valid across a scenery epoch/warp.
 // Never overwrite an object already used by current collision/geometry.
 const cache=siteSurveyCache(pending.kind);
 if(!cache.has(pending.id))cachePut(cache,pending.id,data.site,pending.kind==='town'?768:512);
 siteSurveyStats.completed++;
}
function failSiteSurveyWorker(){
 if(siteSurveyPending){siteSurveyPending=null;siteSurveyStats.failures++;}
 siteSurveyFailed=true;
}
