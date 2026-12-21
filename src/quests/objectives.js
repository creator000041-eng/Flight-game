function merit(k){return Math.min(3,Math.floor((Math.floor(voyage.leg/3)+3-k)/4))}
function chapterNo(){return Math.floor(voyage.leg/3)}
function leg(){return surveys[voyage.leg]}
function courseOn(){return voyage.tracking&&!!leg()}
function radiusOfGate(){return 460-13*chapterNo()}
function groundSite(q){
 return q[0]==='v'?townSite(townCandidate(q[1],q[2])):lmSite(lmCandidate(q[1],q[2]));
}
function orderName(q){
 return q[3]==='cache'?'Collect survey notes':q[3]==='desk'?deskOrder(q):'Survey the '+siteNames[q[8]];
}
function taskPoint(q){
 if(voyage.gate<4)return q[10][voyage.gate].slice();
 if(mode!=='walk')return [q[9].x,q[9].y+8,q[9].z];
 if(q[3]==='walk')return q[11][voyage.field]||[q[4],q[6]+1,q[5]];
 const t=groundSite(q);if(!t)return [q[4],q[6],q[5]];
 if(q[3]==='cache'){
  const c=cacheSpot(t);
  return [t.x+c.x,cacheBase(t,c)+.75,t.z+c.z];
 }
 const h=t.buildings[0];
 return [t.x+h.x-h.sx+1.22,houseFloor(t,h)+deckRise+1.15,t.z+h.z];
}
const siteNames={arch:'stone arch',monolith:'monolith',island:'island',falls:'waterfall',temple:'temple',observatory:'observatory',wreck:'wreck',crater:'crater'};
function deskOrder(q){return q===surveys[10]?'Check the crash records':'File the chart upstairs'}
function fieldOrder(q){
 if(q[3]==='walk')return siteNames[q[8]]+' '+(voyage.field+1)+'/3 · '+groundOrders[q[8]][voyage.field];
 if(q[3]==='cache'){
  const t=groundSite(q),spot=cacheSpot(t);
  return (progress.claimed[t.id]?'Verify survey notes':'Collect notes')+' · '+(spot.upper?'upstairs cache':spot.inside?'indoor cache':'outdoor cache');
 }
 return deskOrder(q)+' · Map desk';
}
function gateRule(q){
 switch(voyage.leg%6){
  case 1:return 'Below 900 km/h';
  case 3:return bindText('cockpit')+' · Use cockpit view';
  case 4:return 'Above 720 km/h';
  case 5:return 'Glide · Release thrust';
  default:return 'Fly through the ring';
 }
}
function gateValid(airspeed=speed){
 switch(voyage.leg%6){
  case 1:return airspeed<250;
  case 3:return cockpit;
  case 4:return airspeed>200;
  case 5:return !held('boost')&&air.spool<.25;
  default:return true;
 }
}
function commitVoyage(line){
 expedition.voyage=voyage;
 voyageMark=null;lastVoyageUI=-1;
 saveExp();saveLocation();
 if(line)toast(line);
}
function nextStop(){
 const chapter=chapterNo(),done=leg();
 const result=done[3]==='desk'?(voyage.leg===10?'Crash site located':'Chart filed'):done[3]==='cache'?'Survey notes collected':done[8]==='wreck'?'Recorder recovered':'Survey logged';
 voyage.gate=voyage.field=0;voyage.leg++;
 if(!leg())voyage.tracking=false;
 commitVoyage(chapter!==chapterNo()?chapters[chapter][0]+' complete · '+instruments[chapter%4]:result+' · Next stop · '+leg()[7]);
}
function fieldReady(q,p){
 if(mode!=='walk'||swim||tumble||riding||voyage.gate<4)return false;
 if(Math.hypot(p[0]-pos[0],p[2]-pos[2])>(q[3]==='walk'?(voyage.field===2?4:6):2.6))return false;
 if(q[3]==='desk'){
  const h=houseAt(pos[0],pos[2]);
  return !!h&&h.p.index===0&&pos[1]-1.72-jumpHeight>=houseFloor(h.t,h.p)+deckRise-.1;
 }
 if(q[3]==='cache'){
  const s=groundSite(q),c=cacheSpot(s),h=houseAt(pos[0],pos[2]);
  return cacheDistance(s)<=2.6&&(c.inside?!!h&&h.p.index===houseAt(p[0],p[2])?.p.index:!h);
 }
 return Math.abs(pos[1]-p[1])<10;
}
function voyageAction(){
 if(!courseOn()||voyage.gate!==4||mode!=='walk')return false;
 const q=leg(),p=taskPoint(q);
 if(!fieldReady(q,p))return false;
 const s=groundSite(q);
 if(q[3]==='walk'){
  if(voyage.field<2){
   const a=q[11][0],b=q[11][1];
   voyage.field++;
   const reading=voyage.field===1?'First point · Elevation '+Math.round(a[1])+' m':'Points logged · '+Math.round(Math.hypot(a[0]-b[0],a[2]-b[2]))+' m apart';
   commitVoyage(reading);return true;
  }
  if(!expedition.sites[s.id]?.looted)expReward(s);
 }else if(q[3]==='cache'&&!progress.claimed[s.id]){
  if(!shipMaxed())return false;
  progress.claimed[s.id]=true;
  expedition.sites['town:'+s.id]={x:s.x,z:s.z,name:q[7],kind:'town',looted:true};saveProgress();
 }
 nextStop();return true;
}
// Use the same vertical plane for the mesh, the warp bearing and scoring.
// Precompute normals once so the flight loop only needs two dot products.
const ringAxes=surveys.map(q=>q[10].map((p,k,pts)=>{
 const other=pts[k===3?2:k+1],s=k===3?-1:1;
 const dx=(other[0]-p[0])*s,dz=(other[2]-p[2])*s,len=Math.hypot(dx,dz);
 return {x:dx/len,z:dz/len,bearing:Math.atan2(dx,dz)};
}));
