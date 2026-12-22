function routePrompt(job){
 if(fieldAction)return 'Hold '+bindText('loot')+' · '+(fieldAction.kind==='strap'?'Tighten the straps':job.text)+' · '+Math.floor(100*fieldAction.t)+'%';
 const s=stations[job.site],key=bindText;
 if(job.type==='race'&&mode==='flight'){
  const clearance=Math.round(pos[1]-height(pos[0],pos[2]));
  return 'North · '+(gorgeLeg+1)+' / '+gorgeLine.length+' · '+Math.ceil(65-gorgeTime)+' s · '+clearance+' m AGL (35–380)';
 }
 if(mode==='walk'&&job.type==='picture'&&townDist(s)<150)return job.text+' south of camp · '+key('photo')+' then '+key('capture')+' · Centre from 8–45 m';
 if(mode==='walk'&&job.type==='dive'&&townDist(s)<900){
  const p=campaignTarget(job);
  if(!swim)return 'Walk between the shore posts · '+key('dive')+' to dive';
  const depth=p[1]-pos[1];
  if(readyToRecover(p))return 'Hold '+key('loot')+' · '+job.text;
  const hint=depth< -1?'Descend · '+key('sprint'):depth>1?'Rise · '+key('jump'):'Swim through the south opening';
  return hint+'\nDepth '+(-pos[1]).toFixed(1)+' / '+(-p[1]).toFixed(1)+' m';
 }
 if(mode==='landing')return 'Braking · '+(job.strip?'Aim for the centreline':'Approach in progress');
 if(mode==='takeoff')return 'Climbing away';
 if(mode==='landed'){
  if(!groundReady())return 'Loading local terrain';
  if(allowsFootArrival(job)&&townDist(s)<900)return key('board')+' · Walk to '+s.name+' or reposition';
  if(job.type==='land')return key('land')+' · Take off and reposition';
  return ['touch','ride','escort','picture','dive'].includes(job.type)?key('board')+' · Step outside':key('land')+' · Take off';
 }
 if(mode==='walk'){
  if((job.point==='tower'||job.bearing!==undefined)&&nearFieldPoint(job)){
   const bearing=radioError();
   return Math.abs(bearing)<=12?'Hold '+key('loot')+' · '+job.text:'Align · Turn '+(bearing>0?'right ':'left ')+Math.abs(bearing)+'°';
  }
  if(swim)return key('dive')+' · Return to shore';
  if(tumble)return 'Recover your footing';
  if(routeState.loose&&park)return localDistance(bucklePoint())<6?'Hold '+key('loot')+' · Tighten the straps':'Walk behind your ship to the cargo buckle';
  if(park&&allowsFootArrival(job))return riding?key('bike')+' · Dismount at the field':'Walk to '+s.name+' · Within '+job.radius+' m';
  if(s&&townDist(s)<900){
   if(job.type==='ride'){
    if(!riding)return key('bike')+' · Ride from open ground';
    return job.text+' · '+(routeState.post+1)+' / '+s.trail.length;
   }
   if(job.type==='touch'){
    if(riding)return key('bike')+' · Dismount';
    return (nearFieldPoint(job)?'Hold '+key('loot')+' · ':'')+job.text;
   }
  }
  if(riding)return key('bike')+' · Dismount beside your ship';
  return park&&localDistance(park.p)<=30?key('board')+' · Board your ship':'Return to your ship';
 }
 if(job.type==='drop'){
  if(mayDrop(s))return key('loot')+' · Release '+(job.load||'beacon')+' now';
  return 'Fly within 580 m · Level below 774 km/h\nAltitude '+(s.y+95)+'–'+(s.y+450)+' m';
 }
 if(['land','touch','ride','escort','picture','dive'].includes(job.type)){
  const path=brakingPath(),good=job.strip?Math.abs(path.stopX-s.x)<148&&Math.abs(path.stopZ-s.z)<19:touchdownDistance(s)<110;
  if(job.strip&&!good&&townDist(s)<1900){
   const offset=Math.round(path.stopZ-s.z);
   return (Math.abs(offset)>18?'Shift approach '+Math.abs(offset)+' m '+(offset>0?'south':'north'):'Centreline · '+Math.round(Math.abs(path.stopX-s.x))+' m to centre')+'\n'+(approachIssue()||'Fly east or west along the runway');
  }
  return (good?(approachIssue()||(pos[1]-s.y>2500?'Descend':key('land')+' · Land now')):
   job.strip?'Line up east or west · Stop on the strip':'Allow room to brake near the marker')+'\nField elevation '+s.y+' m';
 }
 let line=job.text;
 if(job.type==='scan')line+='\n'+(job.cockpit&&!cockpit?key('cockpit')+' · Cockpit required':
  'Alt '+(s.y+70)+'–'+(s.y+job.ceiling)+' m · Below '+job.limit+' km/h');
 if(job.type==='arrival')line+='\nBelow 756 km/h · Alt under '+(s.y+1450)+' m';
 if(job.type==='trim')line+=' · Above 234 km/h';
 if(job.type==='power')line+=' · '+key('boost')+' thrust';
 if(job.type==='glide')line+=' · Within 5.2 km';
 if(job.type==='scan'&&Math.abs(roll)>=.55)line+=' · Level wings';
 const progressText=holdSeconds>0?' · '+Math.floor(holdSeconds*100/holdTime(job))+'%':'';
 return line+progressText;
}
function campaignHud(t){
 if(photo||!active){campaignMark=null;return}
 if(t-routeHudTime<110&&routeHudTime>=0)return;
 routeHudTime=t;
 const job=operation(),p=jobPosition(job),d=p?localDistance(p):0;
 const betweenPulses=job.beacon&&mode==='flight'&&d<6400&&d>job.radius&&routeClock%4>1.6;
 const target=p&&d>4&&!betweenPulses,range=d>999?(d/1000).toFixed(1)+' km':Math.ceil(d)+' m';
 campaignMark=target?p:null;
 $('missionText').classList.toggle('loose',routeState.loose);
 const payload=routeState.loose?' · Straps loose':job.load?' · '+job.load:'';
 const destination=betweenPulses?' · Listening…':target?' · '+range+' · '+headingText({x:p[0],z:p[2]}):'';
 setReadout('missionText',mission().name+payload+destination+'\n'+routePrompt(job));
}
function campaignWarp(){
 if(!campaignOn())return null;
 const job=operation(),s=stations[job.site];
 if(!s)return null;
 if(job.type==='race'){
  const p=gorgeTarget(),range=localDistance(p);
  return {p,range,heading:0,run:warpRun,close:range<=warpRun+1000};
 }
 const range=townDist(s),heading=s.strip?(pos[0]<s.x?Math.PI/2:-Math.PI/2):Math.atan2(s.x-pos[0],s.z-pos[2]);
 return {p:[s.x,s.y+350,s.z],heading,range,run:warpRun,close:range<=warpRun+1000};
}
function campaignJournal(){
 const root=$('campaign');root.replaceChildren();
 const add=(tag,txt,parent=root)=>{const node=document.createElement(tag);node.textContent=txt;parent.append(node);return node};
 const {index}=routeState,step=replayingGorge?0:routeState.step,m=mission(),job=operation(),chapter=chapterOf(replayingGorge?gorgeIndex:index);

 add('small','CAMPAIGN   /   '+index+' OF '+operationsBook.length+' COMPLETE');
 if(!m){
  add('h3','The Last Expedition is complete');
  add('p','Sandstone has shared your atlas with every field station. Your improved airbrakes and landing jets stay with you in free flight.');
 }else{
  add('h3',fieldChapters[chapter]+'  /  '+m.name);
  add('p',m.brief);
  const clue=fieldClue(job);
  if(clue)add('p',clue);
  const next=add('div','');next.className='workOrder';
  add('b','Step '+(step+1)+' of '+m.steps.length+'   ·   '+job.text,next);
  if(job.site)add('span',(job.type==='race'?'South Gorge':stations[job.site].name)+'   ·   '+Math.round(localDistance(campaignTarget())/100)/10+' km',next);
  if(job.beacon)add('span','The beacon pulses every four seconds. Hold course during a gap.',next);
  if(job.type==='scan')add('span','Within '+job.radius+' m · Altitude '+(stations[job.site].y+70)+'–'+(stations[job.site].y+job.ceiling)+' m · Below '+job.limit+' km/h · Bank under 31° for '+job.seconds+' s',next);
  if(job.point==='tower'||job.bearing!==undefined)add('span','Stand beside the instrument and turn toward the indicated bearing.',next);
  if(job.type==='ride')add('span','Post '+(routeState.post+1)+' of '+stations[job.site].trail.length+' · '+bindText('bike')+' to mount or dismount',next);
  if(job.type==='dive')add('span','Between the two shore posts, dive and follow the marker north. Descend before the roof. '+bindText('sprint')+' down · '+bindText('jump')+' up · '+bindText('dive')+' return',next);
  if(job.type==='touch')add('span','On foot · Hold '+bindText('loot')+' at the marked object',next);
  const actions=add('div','');actions.className='tripActions';
  add('button',replayingGorge?'End time trial':campaignOn()?'Pause campaign':index||step?'Resume campaign':'Start campaign',actions).onclick=()=>{
   const startNow=!campaignOn();trackCampaign(startNow);
   if(startNow){closeExp();if(!active)start()}else renderExp();
  };
  if(campaignOn()){
   const w=campaignWarp();
   if(w&&!w.close){
    const button=add('button','Warp · 10 km out',actions);
    button.disabled=!!(crashed||photo||tumble||mode==='landing'||mode==='takeoff');
    button.onclick=warpApproach;
   }
   if(job.site)add('button','Show on map',actions).onclick=()=>{
    const p=campaignTarget(),s=stations[job.site],trail=job.type==='ride';
    const end=trail?s.trail.at(-1):null;
    mapCenter=job.type==='race'?[145825,-208000]:end?[s.x+end[0]*.5,s.z+90]:[p[0],p[2]];
    mapScale=job.type==='race'?.018:trail?.00165:job.type==='touch'?.001:.05;
    expPage='map';renderExp()
   };
  }
  if(chapter<2)add('p',chapter?'Chapter reward · Faster landing jets':'Chapter reward · Stronger airbrakes');
 }
 if(index>gorgeIndex){
  const best=expedition.stats.gorgeBest;
  add('p','South Gorge'+(best?' · Best '+best.toFixed(1)+' s':''));
  if(!campaignOn()){
   const row=add('div','');row.className='tripActions';
   add('button','Replay Canyon Run',row).onclick=()=>{
    if(guideOn)changeGuide(false);
    resetGorge();replayingGorge=true;routeHudTime=-1;
    renderExp();
   };
  }else if(!replayingGorge)add('small','Pause the campaign to replay the time trial.');
 }
 const known=chartedStations();
 if(known.size){
  const atlas=add('details','');
  add('summary','Field stations · '+known.size,atlas);
  const list=add('div','',atlas);list.className='tripActions';
  for(const site of known){
   add('button',site.name,list).onclick=()=>{
    mapCenter=[site.x,site.z];mapScale=.04;expPage='map';renderExp();
   };
  }
 }
 const album=add('details','');
 const entries=Object.entries(expedition.album);
 add('summary','Wildlife photographs · '+entries.length,album);
 add('p','Centre an animal from 8–45 m in photo mode. The journal keeps a field note for each species. Pictures download to your device.',album);
 for(const [species,entry] of entries){
  add('div',species.toUpperCase()+' · '+names[entry.biome]+' · '+entry.range+' m',album);
 }
 const log=add('details','');add('summary','Chapter log',log);
 operationsBook.forEach((it,i)=>{
  if(chapterStarts.includes(i))add('h4',fieldChapters[chapterOf(i)],log);
  add('div',(i<index?'✓ ':i===index?'› ':'')+(i+1)+'. '+it.name,log)
 });
}
