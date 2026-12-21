function perkFor(q){
 if(q.perk==='light')return 'Long-range bike light';
 const other=q.perk==='steer'?'engine':'steer',k=progress[q.perk]<5?q.perk:progress[other]<5?other:null;
 return k==='engine'?'+1 acceleration':k==='steer'?'+1 turning':'Advanced airbrake';
}
function claimField(q){
 if(!fieldTasks.includes(q)||progress.badges[q.id]||q.count()<q.max)return;
 const perk=perkFor(q);
 if(perk==='+1 acceleration')progress.engine++;
 if(perk==='+1 turning')progress.steer++;
 progress.badges[q.id]=perk;
 townSearchKey='';saveProgress();saveExp();renderExp();updateTownHUD();
}
function fieldJournal(){campaignJournal();voyageJournal();
 const host=$('objectives');host.replaceChildren();
 for(const q of fieldTasks){
  const card=document.createElement('section'),name=document.createElement('h4'),desc=document.createElement('p'),stamp=document.createElement('em'),btn=document.createElement('button');
  const n=Math.min(q.max,q.count()),owned=progress.badges[q.id];
  name.textContent=q.name;desc.textContent=q.goal;
  stamp.textContent=owned||perkFor(q);
  btn.textContent=owned?'Collected':n>=q.max?'Claim reward':q.max===2000?(n/1000).toFixed(2)+' / 2 km':n+' / '+q.max;
  btn.disabled=!!owned||n<q.max;btn.onclick=()=>claimField(q);
  card.append(name,desc,stamp,btn);host.append(card);
 }
}
function watchGoals(dt){
 if(!active||photo)return;
 elapsedTour+=dt;
 goalTick+=dt;if(goalTick<3||elapsedTour<4)return;goalTick=0;
 if(guideOn&&townDist(LUMEN)<3300&&!progress.claimed.lumen||riding||tumble||performance.now()<routeAlertEnd)return;
 for(const q of fieldTasks)if(!progress.badges[q.id]&&!progress.announced[q.id]&&q.count()>=q.max){
  progress.announced[q.id]=1;saveProgress();toast(q.name+'  ·  '+bindText('journal')+'  Claim reward');break;
 }
}
