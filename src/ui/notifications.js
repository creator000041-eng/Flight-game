function updateNotice(label,now){
 notice.classList.toggle('bikeAlert',riding);
 if(!riding&&noticeWasBike){notice.textContent='';noticeKey='';}
 noticeWasBike=riding;
 // Movement changes the range every frame. Only a different prompt restarts the timer.
 const key=label.replace(/SHIP [0-9]+ M/,'SHIP');
 const pinned=!!flightError||!!flightWarning();
 if(key!==noticeKey){
  noticeKey=key;
  noticeExpires=now+3000;
  if(label){
   notice.style.transitionDuration='.14s';
   notice.style.opacity='1';
  }
 }
 if(!pinned&&(!label||now>=noticeExpires)&&notice.style.opacity==='1'){
  notice.style.transitionDuration='.85s';
  notice.style.opacity='0';
 }
 if(label&&notice.textContent!==label)notice.textContent=label;
}
// The first flight is optional. Follow-up expeditions use the existing journal
// and save with the same progression record as the upgrade they award.
// Location is a small independent record so continuous flight never rewrites the atlas.
const LOCATION_KEY='sunward.location.v1';
let continued=false,positionTimer=0,saveBackoff=0,locationFailed=false,atlasFailed=false;
const finitePoint=(v,n=3)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<1e12);
