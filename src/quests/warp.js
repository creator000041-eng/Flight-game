const warpRun=10000;
function warpApproach(){
 const w=campaignWarp();
 if(!w||w.close||crashed||photo||tumble||mode==='landing'||mode==='takeoff')return;
 const {p,heading,run}=w;
 let best=null;
 // Prefer a clear, straight glide. If a ridge blocks it, look for a
 // nearby bearing with more room under the projected descent.
 for(const offset of [0,.32,-.32,.63,-.63,1,-1,1.42,-1.42,Math.PI]){
  const bearing=heading+offset,dx=Math.sin(bearing),dz=Math.cos(bearing);
  const glideHeight=p[1]+run*.05;
  let y=glideHeight;
  for(let j=0;j<=125;j++){
   const along=run*j/125,back=run-along;
   y=Math.max(y,flightSurface(p[0]-dx*back,p[2]-dz*back)+165+along*.06);
  }
  const score=y+Math.abs(offset)*40;
  if(!best||score<best.score)best={score,bearing,start:[p[0]-dx*run,y,p[2]-dz*run]};
  if(y<=glideHeight+12)break;
 }
 const flown=distance;
 reset(true);
 distance=flown;pos=best.start;yaw=best.bearing;
 speed=target=160;
 worldWeather={kind:'Clear',strength:0,storm:0};cloudEntry=shock=0;weatherScan=-Infinity;
 townSearchKey=lmKey='';nearTown=nearLM=null;campaignMark=null;
 expUI=false;$('expPanel').style.display='none';
 start();
 saveRoute('Approach · '+(operation().type==='race'?'South Gorge':stations[operation().site].name));
}
