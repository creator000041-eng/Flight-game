let lastAudioStep=-Infinity,lastImpact=-Infinity,nextClick=0,lastCrank=0;
const surfaces={
 road:['boots',3600,1,.042],wood:['wood',2900,.96,.066],
 gravel:['gravel',5100,1,.14],snow:['gravel',1350,.74,.081],
 sand:['grass',950,.83,.096],grass:['grass',2800,1,.078],
 mud:['water',1770,.84,.095],dirt:['gravel',2450,.93,.094]
};
function audioSurface(x,z,habitat){
 const s=outpostAt(x,z);
 if(s){
  const dx=x-s.x,dz=z-s.z;
  if(s.trail&&dz>20){
   const lane=trailProfile(s,dx,dz);
   if(lane.distance<2.7)return [5,6].includes(lane.leg)||s===stations.braid&&lane.leg===9?'wood':'dirt';
  }
  if(Math.abs(dx)<(s.strip?152:23)&&Math.abs(dz)<(s.strip?18:21))return s.strip?'road':'gravel';
 }
 if(houseAt(x,z))return 'wood';
 if(townAt(x,z))return 'dirt';
 return ({cold:'snow',mountain:'gravel',desert:'sand',coast:'sand',wetland:'mud'})[habitat]||'grass';
}
function audioFootstep(impact,force=0){
 if(!ac||swim||mode!=='walk'||ac.currentTime-lastAudioStep<.105)return;
 lastAudioStep=ac.currentTime;
 const [row,hz,pitch]=surfaces[audioSurface(pos[0],pos[2],stationHabitat(pos[0],pos[2])||audioHabitat)];
 cue(row,impact?.21:.145,.36,hz,pitch);
 if(impact)audioImpact('foot',force);
}
function audioImpact(kind,force){
 if(!ac||!active||!expAudio)return;
 const crash=kind==='crash'||kind==='bikeCrash';
 if(!crash&&ac.currentTime-lastImpact<.1)return;
 lastImpact=ac.currentTime;
 const strength=clamp(force/(kind==='crash'?175:kind==='ship'?24:12),0,1);
 const gain=.07+.24*strength;
 cue(crash?'slam':kind==='spring'?'spring':'hit',gain,.32+.26*strength,880+2300*strength,1.06-.43*strength);
 if(crash||kind==='ship'){
  cue('rumble',gain*.9,.45+.7*strength,170+130*strength,.63);
  if(crash)cue('metal',gain*.6,.48,2500,.7);
 }
}
function movementAudio(enabled,now,habitat){
 const bus=expAudio.game,flight=enabled&&['flight','landing','takeoff'].includes(mode);
 const launch=mode==='takeoff',landingNow=mode==='landing';
 const thrust=flight?(launch?.96:landingNow?.35+.54*air.brake:clamp(air.spool,0,1)):0;
 const velocity=clamp(speed/350,0,1);
 loopVoice('engine',bus,flight?.032+.055*thrust:0,300+550*thrust,49+42*thrust+27*velocity,null,'triangle');
 loopVoice('jet',bus,flight?.024+.14*thrust*thrust:0,245+thrust*960,1+thrust*.65);
 loopVoice('boost',bus,flight&&held('boost')?.056*thrust:0,1900,123+thrust*60,null,'sine');
 const bike=enabled&&riding&&!swim&&!ride.air&&bikeSpeed>.25;
 const v=bike?clamp(bikeSpeed/15,0,1):0;
 const [,hz,pitch,rough]=surfaces[bike?audioSurface(pos[0],pos[2],habitat):'road'];
 const braking=bike&&held('back');
 loopVoice('tyre',bus,rough*Math.sqrt(v),hz*(.2+.49*v),pitch*(.55+v));
 loopVoice('brake',bus,braking?.06+.1*v:0,2400+v*1100,.8+v);
 const stroke=Math.floor(ride.crank/Math.PI);
 if(bike&&braking&&now>=nextClick){
  cue('brake',.016*v,.17,1500,1,null,395+v*220);nextClick=now+.24;
 }else if(bike&&!braking&&held('forward')&&bikeSpeed<16){
  if(stroke!==lastCrank)cue('metal',.085,.16,1650,.69);
 }else if(bike&&!braking&&now>=nextClick){
  cue('metal',.047,.064,4300,1.8);nextClick=now+.21-.143*v;
 }
 lastCrank=stroke;
}
