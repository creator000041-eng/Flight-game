function shipMaxed(){return progress.engine===SHIP_LEVEL_MAX&&progress.steer===SHIP_LEVEL_MAX;}
function speedCap(){return progress.unlimited?Infinity:(5000+1800*progress.engine+800*progress.steer)/3.6;}
function refreshResetPanel(){refreshSkins();$('resetSummary').textContent='Acceleration '+progress.engine+'/5 · Turning '+progress.steer+'/5 · Legendary drive '+(progress.unlimited?'unlocked':'locked');} $('playerReset').onclick=()=>{$('resetConfirm').hidden=false;};$('cancelReset').onclick=()=>{$('resetConfirm').hidden=true;};$('confirmReset').onclick=()=>{resetPlayerProgress();refreshResetPanel();$('resetConfirm').hidden=true;$('resetResult').textContent=saveAvailable?'Progress reset and saved.':'Progress reset for this session; browser storage unavailable.';};function resetPlayerProgress(){if(tumble||riding){
 const shore=tumble?.shore||(riding&&ride.air?[ride.shoreX,ride.shoreZ]:null);
 if(shore&&waterAt(pos[0],pos[2])){pos[0]=shore[0];pos[2]=shore[1];}
 pos[1]=footGround(pos[0],pos[2])+1.72;tumble=null;jumpQueued=false;
}riding=false;bikeSpeed=0;resetExp();progress={engine:0,steer:0,unlimited:false,claimed:{},legendary:{},cosmetics:{},skin:"stock",badges:{},announced:{},trailMetres:0};speed=Math.min(speed,speedCap());target=Math.min(target,speedCap());yawRate=0;pitchRate=0;nearTown=null;townSearchKey='';saveProgress();updateTownHUD();savedSkin='stock';reset(true);changeGuide(true);updateQuickGuide();msg('ALL UPGRADES AND SALVAGE RESET');}
function saveProgress(){try{localStorage.setItem(PROGRESS_KEY,JSON.stringify(progress));saveAvailable=true;}catch(e){saveAvailable=false;}}
const townMeshes=new Map();let townList=[],townQueue=[],townSearchKey='',lastTownScan=-Infinity,lastTownBuild=-Infinity,nearTown=null;

const SKINS={stock:{name:'Apex alloy',color:null},summit:{name:'Aurora prism',color:[.70,.86,.98]},oasis:{name:'Solar flare',color:[.97,.78,.36]},cliff:{name:'Void carbon',color:[.17,.18,.22]},water:{name:'Verdant pulse',color:[.18,.78,.54]},mesa:{name:'Royal iridium',color:[.68,.55,.94]}};
function refreshSkins(){let sel=$('skinSelect');sel.replaceChildren();for(let [k,v] of Object.entries(SKINS)){if(k!=='stock'&&(!progress.unlimited||!progress.cosmetics[k]))continue;let o=document.createElement('option');o.value=k;o.textContent=v.name;sel.appendChild(o);}if(!Object.prototype.hasOwnProperty.call(SKINS,progress.skin)||progress.skin!=='stock'&&(!progress.unlimited||!progress.cosmetics[progress.skin]))progress.skin='stock';sel.value=progress.skin;$('relicSummary').textContent=!progress.unlimited?'Unlock Unlimited Drive to discover rare finishes':Object.keys(SKINS).filter(k=>k!=='stock'&&progress.cosmetics[k]).length+'/5 rare finishes discovered';}
$('skinSelect').onchange=()=>{let k=$('skinSelect').value;if(k==='stock'||(progress.unlimited&&progress.cosmetics[k])){progress.skin=k;saveProgress();}};
let relicKey='',relicList=[],relicQueue=[],relicMesh=null,relicMeshKey='',relicLast=0;
function scanRelics(t){
 if(!progress.unlimited){relicKey="";relicList=[];relicQueue=[];cancelSiteSurveyWanted('relic');return;}
 let i=Math.floor(pos[0]/RELIC_CELL),j=Math.floor(pos[2]/RELIC_CELL),key=i+','+j+','+0;
 if(key!==relicKey){
  relicKey=key;relicQueue=[];cancelSiteSurveyWanted('relic');
  relicList=relicList.filter(r=>Math.abs(Math.floor(r.x/RELIC_CELL)-i)<=2&&Math.abs(Math.floor(r.z/RELIC_CELL)-j)<=2);
  for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){const c=relicCandidate(i+a,j+b);if(c)relicQueue.push(c);}
  // Retain the original nearest cell ordering for distant candidates.
  relicQueue.sort((a,b)=>Math.hypot(a.i-i,a.j-j)-Math.hypot(b.i-i,b.j-j));
 }
 if(relicQueue.length&&t-relicLast>350){
  relicLast=t;const result=scanSiteCandidate('relic',relicQueue,t);
  if(result?.site&&!relicList.some(v=>v.id===result.site.id))relicList.push(result.site);
 }
}
function nearestRelic(){if(!progress.unlimited)return null;let best=null,d=Infinity;for(let r of relicList){if(progress.cosmetics[r.type])continue;let n=Math.hypot(pos[0]-r.x,pos[2]-r.z);if(n<d){d=n;best=r;}}return best?{r:best,d}:null;}
function lootRelic(completed=false){let n=nearestRelic();if(!n||n.d>3.5)return false;
 if(!completed)return beginCacheMotion([n.r.x,walkGround(n.r.x,n.r.z)+1.3,n.r.z],'glass');
 progress.cosmetics[n.r.type]=true;progress.skin=n.r.type;expedition.sites['relic:'+n.r.id]={name:SKINS[n.r.type].name,kind:'relic',x:n.r.x,z:n.r.z,looted:true};saveExp();saveProgress();msg('RARE FINISH FOUND · '+SKINS[n.r.type].name.toUpperCase());return true;}
function drawRelics(grounded){let n=nearestRelic();if(!grounded||!n||n.d>450)return;let r=n.r,y=walkGround(r.x,r.z),key=r.id+':'+y.toFixed(2);if(key!==relicMeshKey){if(relicMesh)gl.deleteBuffer(relicMesh.b);let a=[],c=SKINS[r.type].color;for(let j=0;j<8;j++){let t=j*Math.PI/4,u=(j+1)*Math.PI/4,p=[.65*Math.cos(t),y+.6,.65*Math.sin(t)],q=[.65*Math.cos(u),y+.6,.65*Math.sin(u)];tri(a,p,q,[0,y+1.6,0],c);tri(a,q,p,[0,y+.08,0],c.map(v=>v*.65));}relicMesh=mesh(a);relicMesh.x0=r.x;relicMesh.z0=r.z;relicMesh.local=true;relicMeshKey=key;}draw(relicMesh);}

