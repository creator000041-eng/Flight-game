function saveLocation(){
 if(!begun||crashed||tumble||!finitePoint(pos))return;
 if(riding&&ride.air&&waterAt(pos[0],pos[2]))return;
 const berth=mode==='walk'?park:null;
 const record={p:pos,yaw,pitch,roll,mode,speed,cockpit,distance,berth,riding,shore:swim?.shore,
  wing:mode==='flight'?[air.alpha,air.separation,air.incidence,Number(air.stalled),air.spool,air.brake]:null,
  depart:guideDepart,land:mode==='landing'?landing:null,
  takeoff:mode==='takeoff'?launch:null,exit:landing?.exit,wind:[windX,windY,windZ,windClock]};
 try{localStorage.setItem(LOCATION_KEY,JSON.stringify(record));locationFailed=false;}
 catch(_){saveBackoff=30;locationFailed=true}
}
function forgetLocation(){
 continued=false;positionTimer=0;
 try{localStorage.removeItem(LOCATION_KEY)}catch(_){}
}
function loadLocation(){
 let s;
 try{s=JSON.parse(localStorage.getItem(LOCATION_KEY))}catch(_){return false}
 if(!s||!finitePoint(s.p)||!finitePoint([s.yaw,s.pitch,s.roll])||Math.abs(s.pitch)>Math.PI/2||Math.abs(s.roll)>1.55||!Number.isFinite(s.speed)||s.speed<0||s.speed>1e10)return false;
 if(!['flight','landing','landed','walk','takeoff'].includes(s.mode))return false;
 const p=s.p.slice(),[x,y,z]=p,b=s.berth,l=s.land,u=s.takeoff;
 const isParked=q=>!!q&&finitePoint(q.p)&&Number.isFinite(q.yaw);
 const exitOK=e=>e&&Number.isFinite(e.x)&&Number.isFinite(e.z);
 if(s.mode==='walk'&&(!isParked(b)||(s.shore&&!finitePoint(s.shore,2))))return false;
 if(s.mode==='landing'&&(!l||!finitePoint(l.start)||!exitOK(l.exit)||!l.profile||
   !['initialSpeed','initialPitch','initialRoll','x','y','z','t','heading','brakeTime','vx','vy','vz','brakeLift','stopX','stopY','stopZ','clearance','liftTime','alignTime','alignEnd'].every(k=>Number.isFinite(l[k])&&Math.abs(l[k])<1e12)||
   !['tilt','energy','power','pull'].every(k=>Number.isFinite(l.profile[k]))||l.t<0||l.brakeTime<=0||l.alignTime<=0||l.liftTime<=0||
   (l.finalY!==null&&(!Number.isFinite(l.finalY)||!Number.isFinite(l.descent)||l.descent<=0))))return false;
 if(s.mode==='takeoff'&&(!u||!finitePoint(u.p)||!Number.isFinite(u.lift)||!Number.isFinite(u.t)||u.t<0||u.t>5))return false;
 if(s.mode==='flight'&&y<flightSurface(x,z)+3)return false;
 pos=p;mode=s.mode;yaw=s.yaw;pitch=s.pitch;roll=s.roll;distance=Number.isFinite(s.distance)?s.distance:0;cockpit=s.cockpit===true;
 speed=mode==='flight'?clamp(s.speed,0,speedCap()):s.speed;target=speed;
 if(mode==='flight'){
  airReset();
  if(finitePoint(s.wing,6)){
   const [alpha,sep,inc,stall,spool,brake]=s.wing;
   air.alpha=clamp(alpha,-.32,.35);air.separation=clamp(sep,0,1);air.incidence=clamp(inc,-.24,.28);
   air.stalled=stall===1;air.spool=clamp(spool,0,1);air.brake=clamp(brake,0,1);
  }
 }
 if(finitePoint(s.wind,4))[windX,windY,windZ,windClock]=s.wind;
 if(mode==='landing')landing=l;
 if(mode==='takeoff')launch=u;
 if(mode==='walk'||mode==='landed'){
  const ship=mode==='walk'?b.p:p;
  landing={x:ship[0],y:ship[1],z:ship[2],exit:exitOK(s.exit)?s.exit:null};
  speed=0;roll=0;
  if(mode==='walk'){
   park=b;
   if(s.shore&&seaDepth(x,z)>2){swim={shore:s.shore};}
   else{
    const f=footGround(x,z);
    if(waterAt(x,z)||groundBlocked(x,z,true,f,false)){
     pos=b.p.slice();yaw=b.yaw;pitch=0;mode='landed';park=null;
    }else{
     pos[1]=f+1.72;
     if(s.riding&&(progress.bicycle||trailLoan())&&!houseAt(x,z))toggleBike();
    }
   }
  }
 }
 if(!campaignOn()&&s.depart&&progress.claimed.lumen&&mode!=='flight'){guideDepart=guideOn=true}
 continued=true;expDistancePos=null;prepareValley();refreshRoute();return true;
}
window.addEventListener('pagehide',saveLocation);
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveLocation()});

let begun=false,guideOn=!progress.claimed.lumen&&!shipMaxed(),guideDepart=false,guideTarget=null,guideText='',elapsedTour=0,lastPanel=0;
let routeAlertEnd=0,alertTime=0,goalTick=0;
const LUMEN={x:8000,z:8000},fieldTasks=[
 {id:'survey',name:'Beyond the valley',goal:'Chart 4 biomes',max:4,count:()=>Object.keys(expedition.biomes).length,perk:'steer'},
 {id:'recovery',name:'Lost signals',goal:'Salvage a landmark',max:1,count:()=>Number(Object.values(expedition.sites).some(s=>s.looted&&s.kind!=='town'&&s.kind!=='relic')),perk:'engine'},
 {id:'nightRide',name:'Night rider',goal:'Ride 2 km by bicycle',max:2000,count:()=>Math.floor(progress.trailMetres||0),perk:'light'}
];
try{guideOn=guideOn&&localStorage.getItem('flight.sunward.guide')!=='off'}catch(_){}
const bindText=id=>keyLabel(bindings[id].find(Boolean));
