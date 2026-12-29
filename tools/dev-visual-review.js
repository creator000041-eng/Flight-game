// Developer standalone only. Representative starting views, not mission warps.
// The flight starts are validated against the actual procedural terrain.
const DEV_REVIEW_STOPS=[
 {id:'lumen-ground',label:'Lumen · Settlement on foot',mode:'walk',x:7995,z:8014,yaw:0,pitch:0,park:[7984,8003]},
 {id:'lumen-flight',label:'Lumen · Forest valley flight',mode:'flight',x:6080,z:8000,y:519,yaw:Math.PI/2,pitch:-.12},
 {id:'lumen-lake',label:'Lumen · Lake and cascade approach',mode:'flight',x:6680,z:8190,y:530,yaw:Math.atan2(580,-720),pitch:-.22},
 {id:'gorge',label:'South Gorge · Mountain flight',mode:'flight',x:145400,z:-210300,y:545,yaw:.32,pitch:-.08},
 {id:'sandstone',label:'Sandstone · Desert flight',mode:'flight',x:-39210,z:21434,y:1380,yaw:Math.PI/2,pitch:-.12},
 {id:'salt-house',label:'Salt House · Ruins on foot',mode:'walk',x:60000,z:-268716,yaw:Math.PI,pitch:0,park:[60015,-268705]},
 {id:'starwatch',label:'Starwatch · Shore on foot',mode:'walk',x:60000,z:-250625,yaw:0,pitch:-.07,park:[60013,-250650]}
];
function devReviewPlacement(stop){
 const {x,z,yaw,mode}=stop;
 if(mode==='walk'){
  const [px,pz]=stop.park;
  return {p:[x,footGround(x,z)+1.72,z],park:{p:[px,ground(px,pz)+3,pz],yaw},speed:0};
 }
 // Keep the initial low-altitude approach safe for the first 700 m.
 let y=stop.y;for(let d=0;d<=700;d+=50)y=Math.max(y,flightSurface(x+Math.sin(yaw)*d,z+Math.cos(yaw)*d)+105);
 return {p:[x,y,z],park:null,speed:130};
}
function devReviewStats(intervals){
 if(!intervals.length)return null;
 const sorted=intervals.slice().sort((a,b)=>a-b),sum=intervals.reduce((a,b)=>a+b,0);
 return {fps:1000*intervals.length/sum,p95:sorted[Math.ceil(sorted.length*.95)-1],hitches:intervals.filter(ms=>ms>50).length,seconds:sum/1000};
}
let devReviewCurrent=null,devReviewIntervals=[],devReviewPrevious=0,devReviewWarm=0,devReviewUpdate=0,devReviewPoseFrames=0,devReviewAwaitLock=false,devReviewFrames=0;
const reviewControls=document.createElement('div');
reviewControls.innerHTML='<hr style="border:0;border-top:1px solid #87958b70;margin:10px 0"><small>VISUAL REVIEW · SCENIC TEST VIEWS</small><select id="devReviewScene" aria-label="Review scene"></select><button type="button" id="devReviewWarp">Warp to review scene</button><button type="button" id="devReviewHide">Hide review FPS display</button><small>Use Escape to choose another scene. Wait for scenery, then walk/fly normally. Compare the FPS and actual render size.</small>';
devYardMenu.append(reviewControls);
devYardCSS.textContent+='\n#menu article:has(#devYardMenu){max-height:100vh;overflow-y:auto;padding-right:8px}';
for(const stop of DEV_REVIEW_STOPS){
 const option=document.createElement('option');option.value=stop.id;option.textContent=stop.label;$('devReviewScene').append(option);
}
const devReviewOverlay=document.createElement('div');
devReviewOverlay.id='devReviewOverlay';
devReviewOverlay.style.cssText='position:fixed;right:12px;bottom:12px;z-index:9;pointer-events:none;text-align:left;background:#111a1ddd;color:#edf0ee;border:1px solid #87958b80;border-radius:6px;padding:8px 12px;font:12px/1.45 sans-serif;white-space:pre;display:none';
document.body.append(devReviewOverlay);
function devReviewStop(){
 devReviewCurrent=null;devReviewIntervals=[];devReviewPrevious=devReviewWarm=devReviewUpdate=devReviewPoseFrames=0;devReviewAwaitLock=false;devReviewFrames=0;
 devReviewOverlay.style.display='none';
}
function devReviewWarp(id){
 const stop=DEV_REVIEW_STOPS.find(s=>s.id===id);if(!stop)return;
 devReviewStop();const flown=distance;
 reset(true);distance=flown;
 guideOn=guideDepart=false;guidePanel('','',null);
 replayingGorge=false;routeState.active=false;
 if(expedition.campaign)expedition.campaign.active=false;
 fieldAction=cacheMotion=fallingCrate=null;
 expedition.clock=.5;worldWeather={kind:'Clear',strength:0,storm:0};cloudEntry=shock=0;weatherScan=-Infinity;
 townSearchKey=lmKey='';nearTown=nearLM=null;campaignMark=null;
 renderScale=groundRenderScale=1;qualityMs=qualityFrames=qualityFast=0;
 const placement=devReviewPlacement(stop);
 pos=placement.p;park=placement.park;mode=stop.mode;yaw=stop.yaw;pitch=stop.pitch;roll=0;
 speed=target=placement.speed;cockpit=false;viewFocal=mode==='walk'?.90:1.25;groundZoom=groundReveal=0;
 if(park)landing={x:park.p[0],y:park.p[1],z:park.p[2],exit:{x:stop.x,z:stop.z}};
 devReviewCurrent=stop;devReviewPoseFrames=2;devReviewAwaitLock=mode==='walk';mouse=[0,0];expDistancePos=null;refreshRoute();start();saveLocation();
 msg('VISUAL REVIEW · '+stop.label.toUpperCase());
}
$('devReviewWarp').onclick=()=>devReviewWarp($('devReviewScene').value);
$('devReviewHide').onclick=devReviewStop;
// Clear the menu-click/pointer-lock delta before the first rendered view.
function devReviewPose(){
 if(!active||!devReviewCurrent)return;
 if(devReviewAwaitLock&&document.pointerLockElement===c){devReviewAwaitLock=false;devReviewPoseFrames=2;}
 if(devReviewPoseFrames<=0)return;
 devReviewPoseFrames--;yaw=devReviewCurrent.yaw;pitch=devReviewCurrent.pitch;roll=0;mouse=[0,0];
}
function devReviewFrame(t,w,h,scale,frameGround,targetFps){
 if(!devReviewCurrent)return;
 if(!active||document.hidden||photo||crashed){
  devReviewPrevious=devReviewWarm=devReviewFrames=0;devReviewIntervals=[];devReviewOverlay.style.display='none';return;
 }
 const loading=frameGround&&!groundReady();
 const prev=devReviewPrevious;devReviewPrevious=t;
 if(loading){devReviewWarm=devReviewFrames=0;devReviewIntervals=[];}
 else{devReviewFrames++;if(!devReviewWarm)devReviewWarm=t;}
 // Samples are actual game frames, after the normal ground frame-cap gate,
 // not browser refresh callbacks. Discard the initial streaming period.
 if(!loading&&devReviewFrames>12&&prev&&prev-devReviewWarm>3000){
  const ms=t-prev;if(ms>0){devReviewIntervals.push({t,ms});}
 }
 while(devReviewIntervals.length&&devReviewIntervals[0].t<t-5000)devReviewIntervals.shift();
 if(t-devReviewUpdate<400&&devReviewOverlay.style.display==='block')return;
 devReviewUpdate=t;
 const stats=devReviewStats(devReviewIntervals.map(p=>p.ms));
 const result=loading?'Streaming nearby terrain…':stats&&stats.seconds>=2?stats.fps.toFixed(1)+' FPS · p95 '+stats.p95.toFixed(0)+' ms · '+stats.hitches+' slow frames':'Sampling… wait for scenery';
 devReviewOverlay.textContent=devReviewCurrent.label+'\n'+presetName+' · '+w+'×'+h+' px · '+Math.round(scale*100)+'% render scale'+
  (frameGround?' · cap '+targetFps+' FPS':'')+'\n'+result;
 devReviewOverlay.style.display='block';
}
