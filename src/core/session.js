function updateQuickGuide(){
 if(menu.style.display==='none'||!begun)return;
 $('eyebrow').textContent='Paused   /   '+Math.round(fps)+' fps   /   '+(distance/1000).toFixed(1)+' km';
 const el=$('quickGuide');el.replaceChildren();
 const row=(ids,action)=>{
  const b=document.createElement('b'),s=document.createElement('span');
  b.textContent=ids.split(' ').map(id=>id==='mouse'?'Mouse':bindText(id)).join('  /  ');
  s.textContent=action;el.append(b,s);
 };
 if(riding){
  row('forward back','Pedal / brake');row('left right','Steer');row('jump','Jump');row('mouse','Pitch and steer in the air');row('bike','Dismount or bail out');row('lights','Headlight');
 }else if(mode==='walk'){
  row('forward left back right','Move');row('sprint jump','Sprint / jump');row('loot board','Salvage / board');row('bike dive','Bicycle / dive');
 }else if(mode==='landed'){
  row('board land','Step outside / take off');
 }else{
  row(invertPitch?'pitchDown pitchUp':'pitchUp pitchDown','Pitch up / down');row('turnLeft turnRight','Bank left / right');
  row('boost brake','Thrust / airbrake');row('land cockpit','Land / cockpit');
 }
 row('map journal','Map / journal');row('photo','Photo mode');
 if(mode==='flight'){
  const hint=document.createElement('em');hint.textContent='Stalling? Ease off pitch, level the wings and add thrust. Pull up gently as speed returns.';el.append(hint);
 }
}
function retryFlight(){
 if(!courseOn()){reset(guideOn&&!progress.claimed.lumen);return}
 const q=leg(),i=voyage.leg,k=voyage.gate,prev=surveys[i-1];
 const base=k?q[10][k-1]:prev?[prev[4],prev[6]+580,prev[5]]:[8000,900,8000];
 const next=k<4?q[10][k]:[q[9].x,q[9].y,q[9].z];
 reset(true);
 const heading=Math.atan2(next[0]-base[0],next[2]-base[2]);
 pos=base.slice();yaw=heading;
 for(let j=0;j<10;j++)pos[1]=Math.max(pos[1],flightSurface(pos[0]+Math.sin(yaw)*j*98,pos[2]+Math.cos(yaw)*j*98)+360);
 lastVoyageUI=-1;saveLocation();
}
function start(){
 if(crashed)retryFlight();
 keys={};last=0;lastPanel=-Infinity;active=true;begun=true;menu.style.display='none';
 syncSession();cgPlay(true);audio();
 if(mode==='walk'&&document.pointerLockElement!==c)tryPointerLock();
}document.querySelector('#start').onclick=start;document.querySelector('#retry').onclick=()=>{retryFlight();start()};
function reset(atValley=false){forgetLocation();airReset();elapsedTour=0;guideDepart=false;guidePanel('','',null);$('routeToast').style.opacity='0';ride.impact=0;messageUntil=0;tumble=null;riding=false;bikeSpeed=0;wildlifeKey="";wildlifeGroups=[];wildlifeQueue=[];wildlifePos.clear();wildlifeSeen.clear();birdFlocks.clear();fishGround.clear();wildlifeAltitude={x:Infinity,z:Infinity,t:-Infinity,y:0};wildlifeLast=0;if(photo)exitPhoto();swim=null;if(swimMesh){gl.deleteBuffer(swimMesh.b);swimMesh=null;swimMeshKey="";}expDistancePos=null;wasMach=false;keys={};walkVX=walkVZ=walkBob=walkSway=jumpHeight=jumpVelocity=landingBob=0;jumpQueued=false;if(document.pointerLockElement===c)document.exitPointerLock?.();mode="flight";windX=windY=windZ=0;park=null;landing=null;launch=null;clearGroundScenery();cameraLift=0;boostFX=0;speedFX=0;viewFocal=1.25;groundZoom=0;crashed=false;yawRate=pitchRate=0;document.querySelector('#crash').style.display='none';let spawn=atValley?valleySpawn():randomSpawn();pos=spawn.p;yaw=spawn.heading;pitch=roll=0;clearTerrain();for(let m of detailCache.values())gl.deleteBuffer(m.b);detailCache.clear();speed=target=85;distance=0}window.onkeydown=e=>{if(expUI){
  if(e.code==='Escape'){e.preventDefault();closeExp()}
  else if(e.target?.tagName!=='INPUT'&&!e.repeat&&(matches('journal',e.code)||matches('map',e.code))){
   e.preventDefault();const page=matches('map',e.code)?'map':'journal';
   if(page===expPage)closeExp();else{expPage=page;renderExp()}
  }
  return;
 }if($('settings').style.display==='grid'){keys={};if(!editing&&e.code==='Escape')cancelSettings();else captureBinding(e);return}keys[e.code]=true;if(active&&Object.values(bindings).some(a=>a.includes(e.code)))e.preventDefault();if(e.repeat)return;if(active&&!photo&&matches('dismiss',e.code)&&guideOn){changeGuide(false);return;}
 if(active&&matches('photo',e.code)){enterPhoto();return;}if(photo){if(e.code==='Escape')exitPhoto();else if(matches('capture',e.code))shot=true;return;}if(active&&matches('map',e.code)){openExp('map');return;}if(active&&matches('journal',e.code)){openExp('journal');return;}if(active&&matches('capture',e.code)){shot=true;return;}if(active&&matches('cockpit',e.code)){cockpit=!cockpit;return;}if(active&&matches('dive',e.code)){toggleSwim();return;}if(active&&mode==="walk"&&matches("zoomReset",e.code))groundZoom=0;if(e.code==='Escape'&&!crashed&&begun){if(document.pointerLockElement===c)document.exitPointerLock?.();active=!active;keys={};last=0;menu.style.display=active?'none':'grid';mouse=[0,0];syncSession();cgPlay(active);if(active)audio();else{updateQuickGuide();updateEnvAudio();}}if((active||crashed)&&matches("respawn",e.code)){reset();start();}if(active&&matches("land",e.code))landRequest();if(active&&matches("board",e.code)){board();return;}if(active&&riding&&matches('jump',e.code)){queueBikeJump();return;}if(active&&matches('lights',e.code)){toggleLights();return;}if(active&&matches("bike",e.code)){toggleBike();return;}if(active&&matches("loot",e.code))lootTown();if(active&&!tumble&&!swim&&mode==='walk'&&matches("jump",e.code))jumpQueued=true};window.onkeyup=e=>keys[e.code]=false;window.onblur=()=>{if(photo)exitPhoto();keys={};mouse=[0,0];active=false;syncSession();if(gain&&ac)gain.gain.setTargetAtTime(0,ac.currentTime,.12);cgPlay(false);updateEnvAudio();if(!crashed&&!expUI&&$('settings').style.display!=='grid'){menu.style.display='grid';updateQuickGuide();}};c.onmousemove=e=>{mouse=[(e.clientX/innerWidth-.5)*2,(e.clientY/innerHeight-.5)*2]};c.onmouseleave=()=>mouse=[0,0];const ship=[];
const detailCache=new Map(),DETAIL=480;
// The same botanical profile is used for airborne and walking meshes.
// Tiers add secondary limbs and sprays without changing the main trunk.
