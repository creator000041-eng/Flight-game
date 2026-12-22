let audioLastUpdate=-Infinity,audioAnimal=null,nextAnimal=0,nextThunder=0,nextBubble=0;
let audioHabitat='plains',audioHabitatKey='',audioMode='';
function noteAudioAnimal(kind,x,y,z){if(!active||!expSound||swim||!onGround()||kind==='fish'||kind==='ray')return;let d=Math.hypot(x-pos[0],y-pos[1],z-pos[2]);if(d>100||audioAnimal&&audioAnimal.d<=d)return;audioAnimal={kind,x,y,z,d};}
function stationHabitat(x,z){
 const s=outpostAt(x,z);
 if(!s)return '';
 if(s.sea||s===stations.cape||s===stations.reef)return 'coast';
 if(s===stations.pine||s===stations.meadow)return 'forest';
 if(s===stations.ice||s===stations.peak)return 'cold';
 return '';
}

// Stagger terrain probes. Keep a world position so direction follows the listener.
const waterProbes=[[0,0],[10,0],[-10,0],[0,10],[0,-10],[29,0],[-29,0],[0,29],[0,-29],[45,45],[-45,45],[45,-45],[-45,-45]];
let waterIndex=0,shore=null,probeX=Infinity,probeZ=Infinity,probesLeft=0;
function nearbyWater(x,z){
 if(shore&&Math.hypot(x-shore.x,z-shore.z)>82)shore=null;
 if(Math.hypot(x-probeX,z-probeZ)>3){
  probeX=x;probeZ=z;probesLeft=waterProbes.length;
 }
 for(let i=0;i<2&&probesLeft>0;i++){
  probesLeft--;
  const [dx,dz]=waterProbes[waterIndex++%waterProbes.length];
  const a=x+dx,b=z+dz;
  if(shore&&Math.hypot(dx,dz)>=Math.hypot(shore.x-x,shore.z-z))continue;
  const k=region(a,b),h=naturalHeight(a,b);
  const pool=h>0?hydrology(a,b,h,k):null;
  if(h<=0||pool?.depth>.03)shore={x:a,z:b,river:pool?.kind===0};
 }
 return shore;
}
function fallsVector(x,z){
 let dx=7260-x,dz=7470-z;
 for(const s of lmList){
  if(s.kind!=='falls'||!s.edge)continue;
  const e=s.edge;
  const t=clamp(((x-e.x)*e.dx+(z-e.z)*e.dz)/(e.L*e.L),.12,.87);
  const bend=riverBend(e,t)/e.L;
  const a=e.x+e.dx*t-e.dz*bend-x,b=e.z+e.dz*t+e.dx*bend-z;
  if(a*a+b*b<dx*dx+dz*dz){dx=a;dz=b}
 }
 return [dx,2,dz];
}
function forestVector(x,z){
 let nearest=6400,dir=[-12,5,8];
 for(const tree of groundColliders){
  if(!tree.treeHeight)continue;
  const dx=tree.x-x,dz=tree.z-z,d=dx*dx+dz*dz;
  if(d<nearest){nearest=d;dir=[dx,tree.treeHeight*.6,dz]}
 }
 return dir;
}
const climates={
 forest:[.056,1150],tropical:[.082,2600],wetland:[.068,1850],cold:[.054,410],
 mountain:[.042,710],desert:[.064,1420],coast:[.094,370],plains:[.035,850]
};
function updateEnvAudio(){
 if(!ac||ac.state!=='running')return;
 audioLastUpdate=performance.now();
 initEnvAudio();
 const {env,game}=expAudio,now=ac.currentTime;
 const playing=active&&!expUI,enabled=playing&&expSound&&ambienceLevel>0;
 const ground=onGround(),outdoors=enabled&&ground&&!swim,cock=cockpit&&mode==='flight';
 const [x,y,z]=pos,key=Math.floor(x/96)+','+Math.floor(z/96);
 if(playing&&key!==audioHabitatKey){audioHabitatKey=key;audioHabitat=animalHabitat(region(x,z))}
 const habitat=stationHabitat(x,z)||audioHabitat;
 targetAudio(env.gain.gain,enabled?ambienceLevel/100:0,.15);
 targetAudio(game.gain.gain,playing?gameplayLevel/100:0,crashed?.48:.12);
 for(const bus of [env,game])targetAudio(bus.filter.frequency,swim?440:cock?2200:11000,.3);
 movementAudio(playing&&gameplayLevel>0,now,habitat);
 const velocity=riding?bikeSpeed:ground?Math.hypot(walkVX,walkVZ):speed;
 const wx=windX-velocity*Math.sin(yaw),wz=windZ-velocity*Math.cos(yaw);
 const heightFactor=clamp(y/8500,0,1);
 // Flight speed is already air-relative. Keep the wind soft even at Mach speeds.
 const wind=ground?clamp(Math.log1p(Math.hypot(wx,wz)/24)/3.6,0,1)
                  :clamp(Math.log1p(Math.max(0,speed)/65)/3.6,0,1);
 const gust=.89+.08*Math.sin(now*.69)+.03*Math.sin(now*1.87);
 const airGain=(ground?.035+wind*.25:.018+wind*.085)*gust*(1-.42*heightFactor)*(cock?.38:1);
 loopVoice('wind',env,enabled&&!swim?airGain:0,ground?240+950*wind+350*heightFactor:220+520*wind+120*heightFactor,.7+wind,[wx,.4,wz]);
 const [level,freq]=climates[habitat]||climates.plains;
 const storm=worldWeather.strength;
 const wet=['Rain','Thunderstorm'].includes(worldWeather.kind);
 loopVoice('weather',env,enabled&&!swim?(outdoors?level:0)+storm*(wet?.12:.046):0,
  wet&&storm>.2?3200:freq,1+.04*Math.sin(now*.5));
 const wooded=['forest','wetland','tropical'].includes(habitat);
 loopVoice('forest',env,outdoors&&wooded?.23:0,habitat==='tropical'?8800:5700,.97,outdoors&&wooded?forestVector(x,z):[0,1,1]);
 const water=outdoors?nearbyWater(x,z):null;
 const bank=water?[water.x-x,-1,water.z-z]:[0,-1,0];
 const strength=water?1-smooth(2,82,Math.hypot(...bank)):0;
 loopVoice('river',env,strength*(water?.river?.17:.10)*(.86+.14*Math.sin(now*1.7)),water?.river?1820:650,1.32,bank);
 const falls=outdoors?fallsVector(x,z):[500,0,0];
 loopVoice('falls',env,.24*(1-smooth(12,280,Math.hypot(...falls))),620,.84,falls);
 loopVoice('depth',env,enabled&&swim?.21:0,165,.61);
 if(!playing)return;
 const state=swim?'swim':mode;
 if(audioMode!==state){
  if(swim||audioMode==='swim')cue('water',.21,.48,2900,.78);
  audioMode=state;
 }
 if(!enabled)return;
 if(swim&&now>=nextBubble){nextBubble=now+2+Math.random()*3;cue('water',.13,.38,950,.66,[0,1,1])}
 if(outdoors&&audioAnimal&&now>=nextAnimal){
  const a=audioAnimal;
  if(!['rabbit','turtle'].includes(a.kind)){
   const bird=['bird','eagle','gull'].includes(a.kind);
   const pitch=bird?900:({elephant:72,wolf:170,bear:95,seal:160})[a.kind]||230;
   cue('',.095*(1-a.d/110),bird?.46:1.05,2100,1,[a.x-x,a.y-y,a.z-z],pitch);
   nextAnimal=now+5+Math.random()*9;
  }
 }
 if(worldWeather.storm>.5&&now>=nextThunder){
  nextThunder=now+14+Math.random()*18;
  cue('rumble',.23,1.9,155,.48,[windX,2,windZ]);
 }
}
window.addEventListener('pagehide',saveExp);
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(active)window.onblur();saveProgress();saveExp();}});
