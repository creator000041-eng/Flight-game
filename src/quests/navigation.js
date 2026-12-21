function ringNumber(){return voyage.leg*4+voyage.gate}
function ringAdvice(){
 switch(voyage.leg%6){
  case 1:return bindText('brake')+' · Slow below 900 km/h';
  case 3:return bindText('cockpit')+' · Switch to cockpit';
  case 4:return bindText('boost')+' · Accelerate above 720 km/h';
  case 5:return 'Release '+bindText('boost')+' and glide';
  default:return '';
 }
}
function markGate(from,initialSpeed=speed){
 const q=leg(),k=voyage.gate;
 if(!courseOn()||k>=4||mode!=='flight')return;
 const p=q[10][k],n=ringAxes[voyage.leg][k],r=radiusOfGate();
 const x=pos[0]-p[0],y=pos[1]-p[1],z=pos[2]-p[2];
 const end=x*n.x+z*n.z;
 let side=x*n.z-z*n.x,height=y,passSpeed=speed;
 if(from){
  const start=(from[0]-p[0])*n.x+(from[2]-p[2])*n.z;
  if(!((start<0&&end>=0)||(start>0&&end<=0)))return;
  const t=start/(start-end);
  side=lerp((from[0]-p[0])*n.z-(from[2]-p[2])*n.x,side,t);
  height=lerp(from[1]-p[1],height,t);
  passSpeed=lerp(initialSpeed,speed,t);
 }else if(Math.abs(end)>.001)return;
 const off=Math.hypot(side,height);
 if(off>r*2)return;
 if(off>r||!gateValid(passSpeed)){
  lastVoyageUI=-1;
  const why=off>r?'Outside the ring':voyage.leg%6===1?'Too fast · Stay below 900 km/h':ringAdvice();
  toast(why+' · Turn back and fly through again');
  return;
 }
 voyage.gate++;commitVoyage(voyage.gate===4?'Air survey complete · Land at '+q[7]:'Ring '+voyage.gate+' of 4');
}
function guidedPad(){
 if(!courseOn()||voyage.gate!==4)return null;
 const q=leg(),p=q[9];
 return townDist(p)<=680&&pos[1]-p.y<=2500?{...p}:null;
}
function plotTrip(){
 const q=leg();if(!courseOn()||!q||photo||!active)return '';
 const hasGate=voyage.gate<4;
 const target=taskPoint(q);
 let sub='',line='',show=true;
 if(hasGate&&mode!=='flight'){
  if(mode==='walk'&&park){
   target.splice(0,3,...park.p);line='Return to your ship';
   if(Math.hypot(pos[0]-park.p[0],pos[2]-park.p[2])<=30)line=riding?bindText('bike')+' · Dismount':bindText('board')+' · Board';
  }else line=mode==='landed'?bindText('land')+' · Take off':'Departing';
 }else if(hasGate){
  line=legModes[voyage.leg%6]+' · Ring '+(voyage.gate+1)+'/4 · Alt '+target[1].toLocaleString()+' m';
  sub=gateValid()?gateRule(q):ringAdvice();
 }else if(mode==='flight'){
  const near=townDist(q[9])<=680;
  line=near?(approachIssue()||(pos[1]-q[9].y>2500?'Descend to approach':bindText('land')+' · Land')):'Approach the landing zone';
  sub='Elevation '+Math.round(q[9].y)+' m';
 }else if(mode==='walk'){
  if(riding)line=bindText('bike')+' · Dismount to interact';
  else if(fieldReady(q,target)){line=bindText('loot')+' · '+fieldOrder(q);show=false}
  else line=fieldOrder(q);
 }else line=mode==='landed'?bindText('board')+' · Step outside':'Approaching';
 const m={x:target[0],z:target[2]};
 voyageMark=show?target:null;
 if(!hasGate&&show&&mode==='walk'&&!riding&&q[0]==='v'){
  const room=houseAt(target[0],target[2]),player=houseAt(pos[0],pos[2]);
  if(room){
   const {t,p}=room,base=houseFloor(t,p);
   if(!player||player.t.id!==t.id||player.p.index!==p.index){
    voyageMark=[t.x+p.x,base+1.45,t.z+p.z-p.side*(p.sz+.34)];
    sub='Enter the marked house';
   }else if(target[1]>base+deckRise&&pos[1]-1.72-jumpHeight<base+deckRise-.16){
    const low=pos[1]-1.72-jumpHeight<base+.18;
    voyageMark=[t.x+p.x+stairX(p),base+(low?1:deckRise+.9),t.z+p.z+(low?-4.3:4.2)*p.side];
    sub='Take the stairs';
   }
  }
 }
 if(voyageMark){m.x=voyageMark[0];m.z=voyageMark[2]}const d=townDist(m);
 return (hasGate&&mode==='walk'?'Your ship':q[7])+'  ·  '+(d>=1000?(d/1000).toFixed(1)+' km':Math.ceil(d)+' m')+'\n'+line+(sub?'\n'+sub:'')+(d>4?'\n'+headingText(m):'');
}
function updateTrip(t){
 if(!courseOn()||photo||!active){
  if(!courseOn()&&lastVoyageUI===-1){$('missionText').textContent='';lastVoyageUI=-2}
  voyageMark=null;return;
 }
 if(lastVoyageUI>=0&&t-lastVoyageUI<135)return;
 lastVoyageUI=t;
 const line=plotTrip();
 if($('missionText').textContent!==line)$('missionText').textContent=line;
}
