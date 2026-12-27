function headingText(s){let a=Math.atan2(s.x-pos[0],s.z-pos[2])-yaw;a=Math.atan2(Math.sin(a),Math.cos(a));let n=Math.round(a*180/Math.PI);return Math.abs(n)<6?'STRAIGHT AHEAD':Math.abs(n)>160?'BEHIND':(n>0?'RIGHT ':'LEFT ')+Math.abs(n)+'°';}
// Compose the cosmetic signal with the ordinary readout before updating the DOM.
function townHUDText(lines,includeRelic){
 let text=lines.join('\n');
 if(includeRelic){
  const relic=nearestRelic();
  if(relic&&relic.d<20000)text+='\nCOSMETIC SIGNAL · '+SKINS[relic.r.type].name.toUpperCase()+'\n'+headingText(relic.r)+' · '+(relic.d>=1000?(relic.d/1000).toFixed(1)+' KM':Math.round(relic.d)+' M')+(mode==='walk'&&!swim&&relic.d<=3.5?'\n'+keyLabel(bindings.loot.find(Boolean))+' · COLLECT FINISH':'');
 }
 setReadout('shipProgress',text);
}
function updateTownHUD(includeRelic=false){let lines=[];if(mode==='flight'&&!cockpit){lines.push('Engine '+progress.engine+'/5   ·   Turn '+progress.steer+'/5');if(campaignOn()||guideOn&&!progress.claimed.lumen&&townDist(LUMEN)<3600){if(!saveAvailable||locationFailed||atlasFailed)lines.push('Save unavailable · Session only');townHUDText(lines,includeRelic);return;}};let here=mode==='walk'?townAt(pos[0],pos[2]):null;if(here){const claimed=progress.claimed[here.id],spot=cacheSpot(here);lines.push((here.id==='lumen'?'Lumen':townStyles[here.buildings[0].district])+' · '+(claimed?'Cache salvaged':spot.upper?'Search upstairs':'Search for salvage'));if(!riding&&!claimed&&cacheDistance(here)<=2.6){const inside=houseAt(pos[0],pos[2]),target=houseAt(here.x+spot.x,here.z+spot.z);if((!spot.inside&&!inside)||(inside&&target&&inside.p.index===target.p.index))lines.push(keyLabel(bindings.loot.find(Boolean))+' · SALVAGE CACHE');}}else if(settlementTracking&&nearTown&&!campaignOn()){let d=townDist(nearTown);lines.push((nearTown.rare&&shipMaxed()&&!progress.unlimited&&!progress.claimed[nearTown.id]?'LEGENDARY SIGNAL':'SETTLEMENT SIGNAL')+' · '+(d/1000).toFixed(1)+' KM',headingText(nearTown));}let bike=bicycleSite(here);
if(bike&&!swim){let d=townDist(bike);lines.push(d<=3?keyLabel(bindings.bike.find(Boolean))+' · UNLOCK BICYCLE':(workshop(here)?'BIKE SHED':'VILLAGE BICYCLE')+' · '+Math.round(d)+' M · '+headingText(bike));}
if(!swim&&!tumble){
 const ld=shedLampDistance(here);
 if(ld<=12&&!riding)lines.push(ld<=2.7?keyLabel(bindings.loot.find(Boolean))+' · SALVAGE SHIP FLOODLIGHTS':'FLOODLIGHTS · SHED WORKBENCH');
 if(riding||progress.floodlights)lines.push(lightKey()+' · '+(riding?'HEADLIGHT':'FLOODLIGHTS')+(progress[riding?'bikeDark':'shipDark']?' OFF':' ON'));
}if(mode==='flight'&&!cockpit&&lines.length===1)lines.push('Max  '+(progress.unlimited?'UNLIMITED':Math.round(speedCap()*3.6).toLocaleString()+' KM/H').toLowerCase());
 if(!saveAvailable||locationFailed||atlasFailed)lines.push('Save unavailable · Session only');townHUDText(lines,includeRelic);}

