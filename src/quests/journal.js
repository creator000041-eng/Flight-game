function voyageJournal(){
 const root=$('meridian');root.replaceChildren();
 const add=(tag,txt,parent=root)=>{const e=document.createElement(tag);e.textContent=txt;parent.append(e);return e};
 const q=leg(),c=chapterNo();
 add('small','MERIDIAN SURVEY   /   '+(voyage.leg*2+Number(voyage.gate===4))+' of 72 objectives');
 if(!q){add('h3','Atlas complete');add('p','All twelve chapters charted. Your four flight systems are fully upgraded.');}
 else {
  add('h3',(c+1)+' / 12   ·   '+chapters[c][0]);
  add('p',chapters[c][1]);
  if(!voyage.leg)add('p','Your job is to chart a safe route between settlements. The four rings mark the flight path to each site. After the fourth ring, land and follow the marker on foot.');
  const row=add('div','');row.className='surveySteps';
  for(let i=0;i<3;i++){
   const stop=surveys[c*3+i],item=add('div','',row);
   if(i===voyage.leg%3)item.className='current';
   add('b',(i<voyage.leg%3?'✓  ':'')+stop[7],item);
   add('span',legModes[(c*3+i)%6]+' · '+orderName(stop),item);
  }
  const step=voyage.gate<4?'Ring '+(voyage.gate+1)+'/4 · '+gateRule(q)+' · Altitude '+q[10][voyage.gate][1]+' m':
   mode==='flight'?'Allow room to brake near the marker and press '+bindText('land'):
   mode==='landed'?bindText('board')+' · Leave your ship':mode==='walk'?fieldOrder(q)+' · Press '+bindText('loot')+' at the marker':'Approaching the site';
  add('p',q[7]+' · '+step);
  add('span','Chapter reward after all three stops · '+instruments[c%4]);
  const actions=add('div','');actions.className='tripActions';
  add('button',courseOn()?'Pause tracking':voyage.leg||voyage.gate?'Resume survey':'Start survey',actions).onclick=()=>{
   if(!voyage.tracking)trackCampaign(false);voyage.tracking=!voyage.tracking;if(voyage.tracking&&guideOn)changeGuide(false);
   $('missionText').textContent='';commitVoyage('');renderExp()
  };
  const w=warpTarget();
  if(w){
   const close=w.close,locked=crashed||photo||tumble||mode==='landing'||mode==='takeoff';
   const jump=add('button',close?'Already nearby':locked?'Warp unavailable':'Warp to approach',actions);
   jump.disabled=!!(close||locked);
   jump.onclick=warpApproach;
   if(!close&&!locked)add('span','Resume in flight '+(w.run/1000).toFixed(1)+' km from '+(voyage.gate<4?'the next ring.':'the landing zone.'));
  }
  add('button','Show on map',actions).onclick=()=>{
   const p=taskPoint(q);mapCenter=[p[0],p[2]];mapScale=.35;expPage='map';renderExp();
  };
 }
 const log=add('details','');add('summary','Route and rewards',log);
 add('p','Fly four rings in order on each route, then land at the marked site. Amber rings show an unmet flight condition. Use the map or warp to the next approach from this journal. You still fly the ring or land at the site. Progress saves at every ring. Pause tracking for free flight.',log);
 chapters.forEach(([s],j)=>add('div',(j<c?'✓  ':j+1+'.  ')+s+'   ·   '+instruments[j%4]+' '+(1+Math.floor(j/4)),log));
}

