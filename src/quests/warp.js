const warpRun=10000;
function warpTarget(){
 if(!courseOn())return null;
 const q=leg(),k=voyage.gate,pad=q[9],rings=q[10];
 const p=k<4?rings[k]:[pad.x,pad.y+360,pad.z];
 const heading=k<4?ringAxes[voyage.leg][k].bearing:Math.atan2(p[0]-rings[3][0],p[2]-rings[3][2]);
 const range=Math.hypot(pos[0]-p[0],pos[2]-p[2]);
 return {p,heading,range,run:warpRun,close:range<=warpRun+1000};
}
function warpApproach(){
 const w=campaignOn()?campaignWarp():warpTarget();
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
 speed=target=w.story?160:voyage.gate===4?138:voyage.leg%6===4?236:174;
 worldWeather={kind:'Clear',strength:0,storm:0};cloudEntry=shock=0;weatherScan=-Infinity;
 townSearchKey=lmKey='';nearTown=nearLM=null;voyageMark=null;lastVoyageUI=-1;
 expUI=false;$('expPanel').style.display='none';
 start();
 if(w.story){saveRoute('Approach · '+stations[operation().site].name);return}
 commitVoyage(voyage.gate===4?'On approach · '+leg()[7]:'Ring '+(voyage.gate+1)+' ahead · '+gateRule(leg()));
}
