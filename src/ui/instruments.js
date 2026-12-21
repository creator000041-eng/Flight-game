function flightDisplay(t){
 if(!active||photo)return;
 if(routeAlertEnd&&performance.now()>routeAlertEnd){$('routeToast').style.opacity='0';routeAlertEnd=0}
 if(t-lastPanel<100)return;lastPanel=t;routeHint();landingCue();
 const loc=lumenRange(pos[0],pos[2])<4000?'Lumen Valley':names[region(pos[0],pos[2])].toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
 const compass=['N','NE','E','SE','S','SW','W','NW'],bearing=(yaw*180/Math.PI%360+360)%360;
 const dir=compass[Math.round(bearing/45)%8];
 const s=mode==='walk'&&!riding?Math.hypot(walkVX,walkVZ):riding?bikeSpeed:speed;
 const status=riding?'Bike':swim?'Depth':mode==='walk'?'On foot':mode==='landed'?'Parked':mode==='takeoff'?'Takeoff':mode==='landing'?'Landing':air.stalled?'Stall':held('brake')?'Brake':held('boost')?'Thrust':pitch<-.18?'Dive':pitch>.14?'Climb':'Glide';
 const left=swim?Math.round(-pos[1])+' m':(mode==='walk'&&!riding||mode==='landed')?Math.round(bearing)%360+'°':Math.round(s*3.6).toLocaleString();
 const label=swim||mode==='walk'&&!riding||mode==='landed'?status:status+' · km/h';
 const right=mode==='walk'&&park?Math.round(Math.hypot(pos[0]-park.p[0],pos[2]-park.p[2])).toLocaleString():Math.round(pos[1]).toLocaleString();
 const heading=Math.round(bearing)%360;
 setReadout('modeLabel',label);
 setReadout('speedValue',left);
 setReadout('heightLabel',mode==='walk'?'Ship · m':'Alt · m');
 setReadout('heightValue',right);
 const vertical=mode==='flight'?speed*Math.sin(pitch)+windY:0;
 setReadout('climb',vertical>6?'↗':vertical< -6?'↘':'');
 const compassEl=$('compass');
 setReadout('headingValue',dir+'  '+String(heading).padStart(3,'0')+'°');
 setReadout('regionName',loc);
 if(lastHeading!==heading){compassEl.style.setProperty?.('--bearing',(2-heading%10)+'px');lastHeading=heading}
 $('hud').classList.toggle('cabin',cockpit&&mode==='flight');
}
let lastHeading=-1;
function setReadout(id,value){
 const el=$(id);
 if(el&&el.textContent!==value)el.textContent=value;
}
