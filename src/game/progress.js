function emptyExp(){return {album:{},biomes:{},sites:{},cells:{},waypoints:[],stats:{distance:0,altitude:0,speed:0,gorgeBest:0},clock:.272};}
let expedition=emptyExp();try{let e=JSON.parse(localStorage.getItem(EXP_KEY));if(e&&typeof e==='object'){let d=emptyExp();for(let k of ['biomes','sites','cells'])if(e[k]&&typeof e[k]==='object'&&!Array.isArray(e[k]))d[k]=e[k];const validPoint=p=>p&&typeof p.name==='string'&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<1e16&&Math.abs(p.z)<1e16;
 if(e.album&&typeof e.album==='object'){
  for(const [name,entry] of Object.entries(e.album)){
   if(/^[a-z]{2,16}$/.test(name)&&Number.isFinite(entry?.range)&&entry.range>=8&&entry.range<=45&&
      Number.isInteger(entry.biome)&&names[entry.biome])d.album[name]=entry;
  }
 }
 d.campaign=e.campaign;for(let id in d.sites)if(!validPoint(d.sites[id]))delete d.sites[id];
 for(let id in d.cells){let b=d.cells[id];if(!Number.isInteger(b)||b<0||b>=names.length)delete d.cells[id];}
 for(let id in d.biomes)if(!Number.isInteger(+id)||+id<0||+id>=names.length)delete d.biomes[id];
 if(Array.isArray(e.waypoints))d.waypoints=e.waypoints.filter(w=>validPoint(w)&&typeof w.id==='string').slice(0,80);for(let k in d.stats)d.stats[k]=Number.isFinite(e.stats?.[k])?Math.max(0,e.stats[k]):0;if(Number.isFinite(e.clock))d.clock=((e.clock%1)+1)%1;expedition=d;}}catch(e){}
let expResume=true,expDirty=false,expSaveTime=0,expDistancePos=null,expCell='',expBiome=-1,expUI=false,expPage='map',mapScale=1,mapCenter=null,waypointID=null,cockpit=false,photo=null,shot=false,swim=null,swimMesh=null,swimMeshKey='',worldWeather={kind:'Clear',strength:0,storm:0},weatherScan=0,weatherClock=0,worldLight=1,worldTwilight=0,worldAurora=0,shock=0,wasMach=false,cloudEntry=0,expAudio=null,expSound=true,expWeather=true,expDay=true,settlementTracking=true;
try{let e=JSON.parse(localStorage.getItem('flight.exp.preferences'));if(e){expSound=e.sound!==false;expWeather=e.weather!==false;expDay=e.day!==false;settlementTracking=e.settlementTracking!==false;}}catch(e){}
function saveExp(){try{localStorage.setItem(EXP_KEY,JSON.stringify(expedition));expDirty=atlasFailed=false;}catch(e){expDirty=atlasFailed=true;}}
function dirtyExp(){expDirty=true;}window.addEventListener("pagehide",()=>{if(expDirty||active)saveExp();});
function resetExp(){expedition=emptyExp();resetCampaign();campaignMark=null;$('missionText').textContent='';expDistancePos=null;expCell='';expBiome=-1;waypointID=null;saveExp();}
function expReward(s){if(expedition.sites[s.id]?.looted)return false;let text='SITE SURVEYED';if(!shipMaxed()){let k=hash(s.i+998,s.j+57)<.5?'engine':'steer';if(progress[k]>=SHIP_LEVEL_MAX)k=k==='engine'?'steer':'engine';progress[k]++;text=(k==='engine'?'ACCELERATION':'TURNING')+' UPGRADE · '+progress[k]+'/5';saveProgress();townSearchKey='';}else if(!progress.unlimited&&s.kind==='wreck'&&hash(s.i+287,s.j+672)<.12){progress.unlimited=true;saveProgress();townSearchKey='';text='UNLIMITED DRIVE RECOVERED';}else if(!progress.unlimited){text='SITE SURVEYED · SEARCH FOR THE LEGENDARY DRIVE';}else if(s.kind==='wreck'||s.kind==='monolith'){let locked=Object.keys(SKINS).filter(k=>k!=='stock'&&!progress.cosmetics[k]);if(locked.length&&hash(s.i+87,s.j+59)<.35){let k=locked[Math.floor(hash(s.i+43,s.j+93)*locked.length)];progress.cosmetics[k]=true;progress.skin=k;saveProgress();text=SKINS[k].name.toUpperCase()+' RECOVERED';}}expedition.sites[s.id]={name:s.name,x:s.x,z:s.z,kind:s.kind,looted:true};saveExp();if(s.kind==='wreck'&&!progress.floodlights)text+=' · '+installLights();msg(text);return true;}
