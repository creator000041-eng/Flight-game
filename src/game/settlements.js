function townDist(t){return Math.hypot(t.x-pos[0],t.z-pos[2]);}
function scanTowns(t){let i=Math.floor(pos[0]/TOWN_CELL),j=Math.floor(pos[2]/TOWN_CELL),maxed=shipMaxed()&&!progress.unlimited,key=i+','+j+','+maxed+','+0;if(key!==townSearchKey){townSearchKey=key;townQueue=[];townList=[];cancelSiteSurveyWanted('town');let range=maxed?14:5+0;for(let a=-range;a<=range;a++)for(let b=-range;b<=range;b++){let c=townCandidate(i+a,j+b);if(!c||Math.max(Math.abs(a),Math.abs(b))>5+0&&!c.rare)continue;townQueue.push(c);}townQueue.sort((a,b)=>townDist(a)-townDist(b));for(let c of townQueue){if(TOWN_CACHE.has(c.id)){let site=TOWN_CACHE.get(c.id);if(site)townList.push(site);}}townQueue=townQueue.filter(c=>!TOWN_CACHE.has(c.id));}
if(t-lastTownScan>120&&townQueue.length){lastTownScan=t;const result=scanSiteCandidate('town',townQueue,t);if(result?.site&&!townList.some(v=>v.id===result.site.id))townList.push(result.site);}
// Track a rare cache discovered earlier, even if it is outside the current search region.
if(maxed)for(let id of Object.keys(progress.legendary)){if(progress.claimed[id]||townList.some(s=>s.id===id))continue;let [a,b]=id.split(',').map(Number);if(!Number.isInteger(a)||!Number.isInteger(b))continue;let c=townCandidate(a,b);if(c&&c.rare){let site=townSite(c);if(site)townList.push(site);}}
nearTown=null;let nearest=Infinity, fallback=null,fallbackDist=Infinity;for(let s of townList){let fd=townDist(s);if(fd<fallbackDist){fallbackDist=fd;fallback=s;}if(progress.claimed[s.id]||maxed&&!s.rare||!maxed&&s.rare&&progress.legendary[s.id]||progress.unlimited)continue;let d=townDist(s);if(d<nearest){nearest=d;nearTown=s;}}if(!nearTown)nearTown=fallback;}
const deckRise=4.85, stairEnd=3.32, stairHalf=1.27;
const townStyles=['Pine','Terracotta','Limestone','Slate','Copper'];
function stairX(p){return p.sx-3.55}
function deckHeight(t,p,dx,dz,feet){
 const floor=houseFloor(t,p);
 if(p.storeys!==2)return floor;
 if(Math.abs(dx-stairX(p))<=stairHalf&&Math.abs(dz)<=stairEnd)return floor+deckRise*clamp(.5+.5*dz/stairEnd,0,1);
 return floor+(feet>floor+deckRise*.5?deckRise:0);
}
function cacheSpot(t){if(t.id==='lumen')return {x:-12,z:0,lift:0,inside:false};
 if(t.cache)return t.cache;
 let p=t.buildings[Math.floor(hash(t.i-7123,t.j+3019)*t.buildings.length)],
 d=hash(t.i+819,t.j+29)<.5?-1:1,r=hash(t.i+90731,t.j-4421);
 if(p.storeys===2&&r<.29)return t.cache={x:p.x-1.9,z:p.z+p.side*(p.sz-2.1),lift:deckRise,upper:true,inside:true};
 // Furniture tops, rear corners, the inside of the front wall, and exterior terraces.
 let [dx,dz,lift]=r<.28?[d<0?-p.sx+1.1:p.sx-1.2,0,d<0?1.15:.72]:
 r<.53?[d*2.65,p.sz-1.88,0]:r<.73?[-p.sx+2,2-p.sz,0]:
 r<.88?[d*(p.sx+1.8),p.sz-1,0]:[d*(p.sx-2),p.sz+1.8,0];
 return t.cache={x:p.x+dx,z:p.z+p.side*dz,inside:r<.73,lift};
}
function cacheBase(t,c,surface=walkGround){
 const h=houseAt(t.x+c.x,t.z+c.z);
 return (h?houseFloor(t,h.p):surface(t.x+c.x,t.z+c.z))+c.lift;
}
function cacheDistance(t){
 const p=cacheSpot(t),d=Math.hypot(pos[0]-t.x-p.x,pos[2]-t.z-p.z);
 if(d>3)return d;
 return Math.abs(pos[1]-1.72-jumpHeight-cacheBase(t,p))>1.85?Infinity:d;
}
const doorHalf=2.55,rampLength=2;
function houseFloor(t,p){return p.floor+.24;}
// A doorway may overlap a station grade or an uneven streamed lot. The
// ramp must meet that actual surface, not assume the ideal house pad.
// Render and walking share the same fixed triangulated profile.
const townRampColumns=6,townRampRows=4;
function townRampX(i){return -doorHalf+2*doorHalf*i/townRampColumns;}
function townRampOut(j){return rampLength*j/townRampRows;}
function townRampGround(t,p,i,j,surface=walkGround){
 return surface(t.x+p.x+townRampX(i),t.z+p.z-p.side*(p.sz+townRampOut(j)));
}
function townRampNode(t,p,i,j,lip,surface=walkGround,ground){
 const floor=houseFloor(t,p),v=j/townRampRows;
 if(j===0)return floor;
 if(j===townRampRows)return lip;
 // A small interior clearance follows the ground where a sloping lot
 // would otherwise clip the ramp. Both ends retain their actual heights.
 return Math.max(lerp(floor,lip,v),(ground===undefined?townRampGround(t,p,i,j,surface):ground)+.04*Math.sin(Math.PI*v));
}
function townRampHeight(t,p,dx,out,surface=walkGround){
 let u=clamp((dx+doorHalf)/(2*doorHalf)*townRampColumns,0,townRampColumns),
     v=clamp(out/rampLength*townRampRows,0,townRampRows);
 const i=Math.min(townRampColumns-1,Math.floor(u)),j=Math.min(townRampRows-1,Math.floor(v));
 u-=i;v-=j;
 const left=townRampGround(t,p,i,townRampRows,surface),right=townRampGround(t,p,i+1,townRampRows,surface);
 const a=townRampNode(t,p,i,j,left,surface),c=townRampNode(t,p,i+1,j+1,right,surface);
 // Same A,B,C and A,C,D triangles as the visible ramp strips.
 if(u>=v){const b=townRampNode(t,p,i+1,j,right,surface);return a+(b-a)*u+(c-b)*v;}
 const d=townRampNode(t,p,i,j+1,left,surface);return a+(d-a)*v+(c-d)*u;
}
function houseAt(x,z){let t=townAt(x,z);if(!t)return null;for(let p of t.buildings)if(Math.abs(x-t.x-p.x)<p.sx-.28&&Math.abs(z-t.z-p.z)<p.sz-.28)return {t,p};return null;}
function footGround(x,z){let t=townAt(x,z);
 if(t)for(let p of t.buildings){
  let dx=Math.abs(x-t.x-p.x),dz=(z-t.z-p.z)*p.side;
  if(dx>p.sx||dz>p.sz)continue;
  if(dz>=-p.sz)return deckHeight(t,p,x-t.x-p.x,dz,mode==="walk"&&Math.abs(pos[0]-t.x-p.x)<p.sx&&Math.abs(pos[2]-t.z-p.z)<p.sz?pos[1]-1.72-jumpHeight:-Infinity);
  let out=-dz-p.sz;
  if(out<=rampLength&&dx<=doorHalf)return townRampHeight(t,p,x-t.x-p.x,out);
 }
 return walkGround(x,z);}
// Small, deterministic street furniture on the existing level house terraces.
const townPropsCache=new WeakMap();
function townOutdoorProps(t){
 let props=townPropsCache.get(t);if(props)return props;
 props=[];const cache=cacheSpot(t),overlap=(a,b,pad=0)=>Math.abs(a.x-b.x)<a.sx+b.sx+pad&&Math.abs(a.z-b.z)<a.sz+b.sz+pad;
 const specs=[
  {kind:'bench',sx:1.38,sz:.45,h:1.05},
  {kind:'fence',sx:1.92,sz:.13,h:1.12},
  {kind:'lamp',sx:.28,sz:.28,h:3.45},
  {kind:'planter',sx:.92,sz:.44,h:.68}
 ];
 for(const p of t.buildings){
  const seed=hash(t.i*177+p.index*19+51,t.j*83-p.index*71);
  const sign=seed<.5?-1:1;
  const add=(type,k)=>{
   const spec=specs[type],q={...spec,x:p.x+k*p.sx*.68,z:p.z-p.side*(p.sz+1.95),side:p.side,lot:p.index};
   // Keep the public road, ramps, caches, mast and workshop approaches clear.
   if(Math.abs(q.z)<7+q.sz||Math.abs(q.x-p.x)<doorHalf+q.sx+.7||
      overlap(q,{x:21,z:0,sx:3,sz:3},1)||overlap(q,{x:0,z:0,sx:12,sz:8},1)||
      overlap(q,{x:cache.x,z:cache.z,sx:.65,sz:.48},2.4)||
      props.some(a=>overlap(q,a,.6)))return;
   for(const other of t.buildings)if(other!==p){
    if(overlap(q,other,.8)||overlap(q,{x:other.x,z:other.z-other.side*(other.sz+3),sx:doorHalf,sz:4},.7))return;
   }
   props.push(q);
  };
  add((p.index+Math.floor(hash(t.i+7,t.j-13)*4))%4,sign);
  if(p.index%3===0)add(2,-sign);
 }
 townPropsCache.set(t,props);return props;
}
function townPropObstacle(t,X,Z,y,pad,bottom){
 for(const q of townOutdoorProps(t)){
  if(Math.abs(X-q.x)>q.sx+pad||Math.abs(Z-q.z)>q.sz+pad)continue;
  const base=y===null?walkGround(t.x+q.x,t.z+q.z):ground(t.x+q.x,t.z+q.z);
  if(bottom<base+q.h&&(y===null||y<base+q.h+pad))return true;
 }return false;
}
function townObstacle(x,z,y=null,pad=.45,bottom=-Infinity){let t=townAt(x,z);if(!t)return false;let X=x-t.x,Z=z-t.z;for(let p of t.buildings){if(Math.abs(X-p.x)<=p.sx+pad&&Math.abs(Z-p.z)<=p.sz+pad+.15){if(bottom>p.floor+p.h+4.6)continue;if(y!==null){if(y<p.floor+p.h+6+pad)return true;}else{let dx=X-p.x,dz=Z-p.z,front=-dz*p.side-p.sz;
 if(p.storeys===2){
   const u=Math.abs(dx-stairX(p)),v=dz*p.side;
   // The stair has closed sides, a solid back below the landing, and
   // an upstairs guard at its low end. Each entrance stays open.
   if(Math.abs(v)<stairEnd+.05&&Math.abs(u-stairHalf)<pad+.055)return true;
   if(u<stairHalf+pad){
    if(riding&&Math.abs(v)<stairEnd+pad)return true;
    if(bottom<p.floor+2.7&&Math.abs(v-stairEnd)<pad+.04)return true;
    if(bottom>p.floor+2.7&&Math.abs(v+stairEnd)<pad+.04)return true;
   }
   if(bottom>=p.floor+4&&Math.abs(dx+p.sx-1.22)<.74+pad&&Math.abs(dz)<1.9+pad)return true;
  }
 // Distance from the circular player footprint to the nearest jamb or wall.
 if(Math.abs(dx)>=p.sx-.38-pad||dz*p.side>=p.sz-.38-pad)return true;
 let gap=Math.max(0,doorHalf-Math.abs(dx)),depth=Math.max(0,front-.15,-front-.53);
 if(gap*gap+depth*depth<=pad*pad||(depth<pad&&bottom+1.72>=p.floor+3.7))return true;if(bottom<p.floor+3.85&&Math.abs(dx+p.sx-1.1)<.55+pad&&Math.abs(dz)<1.8+pad)return true;if(bottom<p.floor+1.2&&Math.abs(dx-p.sx+1.2)<.65+pad&&Math.abs(dz)<1.25+pad)return true;}}}// mast and depot crate
if(townPropObstacle(t,X,Z,y,pad,bottom))return true;
if(workshop(t)&&Math.abs(X)<5+pad&&Math.abs(Z)<4+pad){
 let hit=false;
 shedParts((x,b,z,w,h,d)=>{if(Math.abs(X-x)<w+pad&&Math.abs(Z-z)<d+pad&&(y===null?b<2&&bottom<t.y+b+h:y<t.y+b+h+pad))hit=true;});
 if(hit)return true;
}
if(bottom<t.y+25&&Math.abs(X-21)<2+pad&&Math.abs(Z)<2+pad&&(y===null||y<t.y+29+pad))return true;if(y===null&&!progress.claimed[t.id]){let c=cacheSpot(t);if(Math.abs(X-c.x)<.65+pad&&Math.abs(Z-c.z)<.48+pad&&(bottom===-Infinity||bottom<cacheBase(t,c)+.9&&bottom>cacheBase(t,c)-2))return true;}return false;}
function lightKey(){return keyLabel(bindings.lights.find(Boolean))}
function toggleLights(){
 if(swim||tumble)return;
 if(!riding&&!progress.floodlights){msg('SALVAGE FLOODLIGHTS AT A SHIPWRECK OR BIKE SHED');return;}
 let k=riding?'bikeDark':'shipDark';
 progress[k]=!progress[k];saveProgress();
 msg((riding?'HEADLIGHT':'SHIP FLOODLIGHTS')+(progress[k]?' OFF':' ON'));
}
function shedLampDistance(t){
 return t&&!progress.floodlights&&workshop(t)?Math.hypot(pos[0]-t.x+2.8,pos[2]-t.z-2):Infinity;
}
function installLights(){
 progress.floodlights=true;progress.shipDark=false;saveProgress();
 return 'SHIP FLOODLIGHTS FITTED · '+lightKey()+' TO SWITCH';
}
function lootTown(completed=false){
 if(tumble||cacheMotion)return;
 if(!completed&&campaignAction())return;
 if(riding)return;if(mode!=='walk'||swim)return;const town=townAt(pos[0],pos[2]);
 if(shedLampDistance(town)<=2.7){
  if(!completed)return beginCacheMotion([town.x-2.8,town.y+1,town.z+2],'glass');
  msg(installLights());return;
 }
 if(landmarkLoot(completed)||lootRelic(completed))return;
 let s=townAt(pos[0],pos[2]);if(!s||cacheDistance(s)>2.6){msg('SEARCH BUILDINGS AND THEIR SURROUNDINGS FOR A CACHE');return;}let spot=cacheSpot(s),inside=houseAt(pos[0],pos[2]),targetHouse=houseAt(s.x+spot.x,s.z+spot.z);if(!spot.inside&&inside){msg("SEARCH OUTSIDE");return;}if(spot.inside&&(!inside||!targetHouse||inside.p.index!==targetHouse.p.index)){msg('CACHE IS INSIDE · FIND THE DOORWAY');return;}if(progress.claimed[s.id]){msg('CACHE ALREADY SALVAGED');return;}if(s.rare&&!shipMaxed()){progress.legendary[s.id]=true;saveProgress();msg('LEGENDARY DRIVE · REQUIRES BOTH SYSTEMS AT LEVEL 5');return;}if(!completed)return beginCacheMotion([s.x+spot.x,cacheBase(s,spot)+.76,s.z+spot.z],s.kind==='engine'?'motor':'dial');
 if(s.rare){if(progress.unlimited){msg('UNLIMITED DRIVE ALREADY INSTALLED');return;}progress.unlimited=true;msg('LEGENDARY DRIVE INSTALLED · NO SPEED LIMIT');}else{let k=s.kind,other=k==='engine'?'steer':'engine';if(progress[k]>=SHIP_LEVEL_MAX)k=other;if(progress[k]>=SHIP_LEVEL_MAX){msg('SHIP MAXED · FIND A LEGENDARY DRIVE');return;}progress[k]++;msg((k==='engine'?'ACCELERATION':'TURNING')+' UPGRADE INSTALLED · LEVEL '+progress[k]+'/'+SHIP_LEVEL_MAX);}progress.claimed[s.id]=true;
 if(s.id==='lumen'){
  guideDepart=guideOn;toast('Lumen Valley   ·   '+groundMessage.toLowerCase());messageUntil=0;
 }
 expedition.sites['town:'+s.id]={x:s.x,z:s.z,name:s.id==='lumen'?'Lumen Outpost':'Settlement',kind:'town',looted:true};
 saveExp();saveProgress();townSearchKey='';
}
