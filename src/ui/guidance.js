function refreshRoute(){
 const available=!(progress.claimed.lumen||shipMaxed())||guideDepart;
 if(!available||campaignOn())guideOn=false;
 $('routeSwitch').hidden=!available;
 $('routeSwitch').setAttribute('aria-pressed',String(guideOn));
 $('switchText').textContent=guideOn?'On':'Off';
 $('returnRoute').hidden=!begun;
 $('eyebrow').textContent=begun?'Flight paused':'Open world flight';
 $('startLabel').textContent=begun?'Resume':'Take flight';
 if(!begun&&campaignOn())$('opening').textContent=mission().name+' · '+operation().text;
 if(!begun&&continued){
  $('startLabel').textContent='Continue';
  $('returnRoute').hidden=false;
  $('opening').textContent='Resume in '+(lumenRange(pos[0],pos[2])<4000?'Lumen Valley':names[region(pos[0],pos[2])].toLowerCase())+' · '+(riding?'Bicycle':swim?'Diving':mode==='walk'?'On foot':mode);
 }else if(!begun&&!campaignOn())$('opening').innerHTML=available?'Fly the valley. Find the outpost.<br>Go wherever the horizon takes you.':'Your ship is ready. Pick a new horizon.';
}
function changeGuide(enabled){
 if(enabled&&campaignOn())trackCampaign(false);
 guideOn=enabled;
 if(!enabled)guideDepart=false;
 try{localStorage.setItem('flight.sunward.guide',enabled?'on':'off')}catch(_){}
 refreshRoute();if(!enabled)guidePanel('', '', null);
}
$('skipIntro').onclick=()=>changeGuide(false);
$('routeSwitch').onclick=()=>changeGuide(!guideOn);
$('returnRoute').onclick=()=>{reset(true);if(!progress.claimed.lumen&&!shipMaxed())changeGuide(true);start()};
function syncRecording(){
 document.body.classList.toggle('recording',recordingMode);
 if(recordingMode&&gain&&ac)targetAudio(gain.gain,0,.055);
}
function syncSession(){syncRecording();if(!active)saveLocation();
 document.body.classList.toggle('playing',active);
 menu.classList.toggle('inSession',begun);
 refreshRoute();
}
function toast(s){
 $('routeToast').textContent=s;$('routeToast').style.opacity='1';routeAlertEnd=performance.now()+4000;
}
let guideBindings=null;
function guidePanel(title,hint,point){
 guideTarget=point;
 if(guideText===title+'|'+hint&&guideBindings===bindings)return;
 guideText=title+'|'+hint;guideBindings=bindings;
 $('guide').hidden=!title;
 $('hud').classList.toggle('guiding',!!title);
 $('stepLabel').textContent=title;
 // Key labels are rendered as text, even if a saved binding is malformed.
 const el=$('instruction');el.replaceChildren();
 for(const part of hint.split(/(\{\w+\})/g)){
  if(!part)continue;
  if(part[0]==='{'){const key=document.createElement('kbd');key.textContent=bindText(part.slice(1,-1));el.append(key)}
  else el.append(part);
 }
 $('skipIntro').textContent='Skip · '+bindText('dismiss');
}
function routeHint(){
 if(guideOn&&!guideDepart&&shipMaxed())refreshRoute();
 const d=townDist(LUMEN),slot=(n)=>'First flight  '+n+'/5';
 if(campaignOn()||!guideOn||riding||tumble||swim||photo||d>3600||(progress.claimed.lumen&&!guideDepart))return guidePanel('','',null);
 const outpost=[7988,211,8000];
 if(guideDepart){
  if(mode==='walk'&&park){
    const near=townDist({x:park.p[0],z:park.p[2]})<=30;
    return guidePanel(slot(5),near?'{board} Board your ship':'Return to your ship · '+headingText({x:park.p[0],z:park.p[2]}),park.p);
  }
  if(mode==='landed')return guidePanel(slot(5),'{land} Take off',null);
  if(mode==='takeoff'||mode==='flight'){
   guideDepart=false;changeGuide(false);toast('First flight complete  ·  '+bindText('journal')+'  Open the campaign');return;
  }
 }
 if(mode==='flight'){
  if(flightWarning())return guidePanel('','',outpost);
  const dist=d>1000?(d/1000).toFixed(1)+' km':Math.round(d)+' m';
  if(touchdownDistance(LUMEN)<=110&&pos[1]<2300){
    return guidePanel(slot(2)+'   ·   Lumen',approachIssue()||'{land} Land near the outpost',outpost);
  }
  const bearing=headingText(LUMEN);
  let hint=elapsedTour<5&&bearing==='STRAIGHT AHEAD'?'{turnLeft} {turnRight} Bank    {pitchUp} {pitchDown} Pitch':bearing==='STRAIGHT AHEAD'?'Stay on course for Lumen':bearing==='BEHIND'?'Turn back toward Lumen':('Turn '+bearing.toLowerCase()+' toward Lumen');
  if(speed<73&&!air.warning&&!air.stalled&&bearing==='STRAIGHT AHEAD')hint='{boost} Tap for thrust · Glide toward Lumen';
  if(pos[1]>=2300)hint='Descend toward Lumen, then {land} to land';
  return guidePanel(slot(1)+'   ·   '+dist,hint,outpost);
 }
 if(mode==='landing')return guidePanel(slot(2),'Landing…',null);
 if(mode==='landed')return guidePanel(slot(3),groundReady()?'{board} Step outside':'Preparing the landing site…',null);
 if(mode==='walk'){
  const cache={x:7988,z:8000},range=townDist(cache);
  if(range>380&&park)return guidePanel(slot(3),'Return to your ship to get closer',park.p);
  const hint=range<=2.6?(progress.engine<5?'{loot} Install engine upgrade':'{loot} Install steering upgrade'):range>11?'{forward} Walk to the amber case':'Move closer to the case';
  return guidePanel(slot(4)+'   ·   '+Math.ceil(range)+' m',hint,range<=2.6?null:[7988,203.35,8000]);
 }
 guidePanel('','',null);
}
function aimAt(camera,f,r,u0,aspect){
 const aim=guideTarget||campaignMark;
 const el=$('aim');
 if(!aim||!active||photo||(riding&&!campaignOn())||tumble){if(!el.hidden)el.hidden=true;return}
 const rel=sub(aim,camera),depth=dot(rel,f);
 if(depth<=0){if(!el.hidden)el.hidden=true;return}
 const x=50+50*viewFocal*dot(rel,r)/(depth*aspect),y=50-50*viewFocal*dot(rel,u0)/depth;
 const hidden=x<3||x>97||y<15||y>88;
 if(el.hidden!==hidden)el.hidden=hidden;
 if(!hidden){
  const left=x.toFixed(2),top=y.toFixed(2);
  if(!el.style.left.endsWith('%')||parseFloat(el.style.left)!==Number(left))el.style.left=left+'%';
  if(!el.style.top.endsWith('%')||parseFloat(el.style.top)!==Number(top))el.style.top=top+'%';
 }
}
function landingCue(){
 const el=$('landCue'),d=townDist(LUMEN);
 const guided=guideOn&&!progress.claimed.lumen&&d<=3600;
 const visible=!!(mode==='flight'&&!campaignOn()&&(guided||d<2100||(settlementTracking&&nearTown&&townDist(nearTown)<1800)));
 const approach=$('approach');
 const outside=visible&&guided&&touchdownDistance(LUMEN)>110;
 if(approach.hidden===outside)approach.hidden=!outside;
 if(outside)setReadout('approach','Approach Lumen · Allow room to brake');
 if(el.hidden===visible)el.hidden=!visible;
 if(!visible)return;
 const key=bindText('land');
 let line=key+'  ·  Land';
 let ready=true;
 if(outside){line='Approach Lumen · Allow room to brake';ready=false}
 else if(approachIssue()){line=approachIssue();ready=false}
 else if(guided?pos[1]>=2300:pos[1]-ground(pos[0],pos[2])>2500){line='Descend, then '+key+' to land';ready=false}
 else if(guided)line=key+'  ·  Land at Lumen';
 el.classList.toggle('ready',ready);
 if(el.textContent!==line)el.textContent=line;
}
