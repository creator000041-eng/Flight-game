function audioNoiseBuffer(seconds,seed,decay){let n=Math.floor(ac.sampleRate*seconds),b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0),v=0,r=seed|0;for(let i=0;i<n;i++){r=(Math.imul(r,1664525)+1013904223)|0;let w=(r>>>0)/2147483648-1;v=decay*v+(1-decay)*w;d[i]=Math.max(-1,Math.min(1,v*2.1+w*.10));}let fade=Math.min(Math.floor(ac.sampleRate*.025),Math.floor(n/2));for(let i=0;i<fade;i++){let k=i/fade;d[i]*=k;d[n-1-i]*=k;}return b;}
function audioPanner(dest){if(!ac.createPanner)return null;let p=ac.createPanner();p.panningModel=spatialAudio?'HRTF':'equalpower';p.distanceModel='inverse';p.rolloffFactor=0;p.setPosition(0,0,-2);p.connect(dest);return p;}
function audioDirection(p,x,y,z){if(!p)return;let len=Math.max(1,Math.hypot(x,y,z)),now=ac.currentTime,px=x/len*3,py=y/len*3,pz=-z/len*3;if(p.positionX){p.positionX.setTargetAtTime(px,now,.20);p.positionY.setTargetAtTime(py,now,.20);p.positionZ.setTargetAtTime(pz,now,.20);}else p.setPosition(px,py,pz);}

// One decoded bank, 27 half-second slots followed by a 12-second forest loop.
// One voice per continuous layer, six short events, at most 20 music sources.
const sampleRows=['boots','grass','gravel','wood','water','hit','metal','spring','slam'];
const lastVariant=new Map();
let audioEventCount=0,fieldSamples=null,bankPending=true;
function audioBus(){
 const gain=ac.createGain(),filter=ac.createBiquadFilter();
 gain.gain.value=0;filter.frequency.value=11000;filter.Q.value=.4;
 gain.connect(filter);filter.connect(audioMaster);
 return {gain,filter};
}
function initEnvAudio(){
 if(!ac||expAudio)return;
 const env=audioBus(),game=audioBus();
 expAudio={env,game,loops:new Map(),noise:audioNoiseBuffer(2.6,251,.72)};
 // Decoding is optional. A blocked decoder leaves all synthesized layers usable.
 try{
  const bytes=Uint8Array.from(atob(fieldBank),c=>c.charCodeAt(0));
  ac.decodeAudioData(bytes.buffer,buffer=>{
   bankPending=false;
   if(buffer.duration>=25.49)fieldSamples=buffer;
  },()=>{bankPending=false});
 }catch{bankPending=false}
}
function targetAudio(param,value,time=.18){
 if(param._sunwardTarget===value)return;
 param._sunwardTarget=value;
 param.setTargetAtTime(value,ac.currentTime,time);
}
function loopVoice(id,bus,level,hz,rate,dir=null,wave=''){
 if(id==="forest"&&bankPending)return;
 const loops=expAudio.loops;
 let voice=loops.get(id);
 if(!voice&&level<.0001)return;
 if(!voice){
  const src=wave?ac.createOscillator():ac.createBufferSource();
  const filter=ac.createBiquadFilter(),gain=ac.createGain(),p=dir?audioPanner(bus.gain):null;
  const forest=id==='forest'&&fieldSamples;
  if(wave)src.type=wave;
  else{
   src.buffer=forest||expAudio.noise;src.loop=true;
   if(forest){src.loopStart=13.5;src.loopEnd=25.5}
  }
  gain.gain.value=0;filter.type=wave||forest?'lowpass':'bandpass';
  filter.Q.value=wave||forest?.45:.66;filter.frequency.value=hz;
  const pitch=wave?src.frequency:src.playbackRate;
  pitch.value=rate;
  src.connect(filter);filter.connect(gain);gain.connect(p||bus.gain);
  if(wave)src.start();else src.start(0,forest?13.5:Math.random()*2);
  voice={src,filter,gain,p,pitch,quiet:null};
  loops.set(id,voice);
 }
 if(level<.0001){
  voice.quiet??=ac.currentTime;
  if(ac.currentTime-voice.quiet>1.8){
   voice.src.stop();voice.src.disconnect();voice.filter.disconnect();
   voice.gain.disconnect();voice.p?.disconnect();loops.delete(id);return;
  }
 }else voice.quiet=null;
 targetAudio(voice.gain.gain,level,bus===expAudio.game?.095:.26);
 targetAudio(voice.filter.frequency,hz);
 targetAudio(voice.pitch,rate,.12);
 if(voice.p){
  const model=spatialAudio?'HRTF':'equalpower';
  if(voice.p.panningModel!==model)voice.p.panningModel=model;
  audioDirection(voice.p,...dir);
 }
}
function cue(row,volume,duration,hz,rate=1,dir=null,tone=0){
 if(!ac||!active||expUI||ac.state!=='running'||!expAudio||audioEventCount>=6)return;
 if(dir?!expSound||!ambienceLevel:!gameplayLevel)return;
 const bus=dir?expAudio.env:expAudio.game;
 const t=ac.currentTime,g=ac.createGain(),filter=ac.createBiquadFilter();
 const src=tone?ac.createOscillator():ac.createBufferSource();
 const pan=dir?audioPanner(bus.gain):null;
 const pitch=rate*(.94+Math.random()*.12);
 let offset=0;
 if(tone){
  src.frequency.value=tone*pitch;
  src.frequency.exponentialRampToValueAtTime(tone*1.32,t+duration*.32);
  src.frequency.exponentialRampToValueAtTime(tone*.68,t+duration);
 }else{
  const index=sampleRows.indexOf(row);
  if(index>=0&&fieldSamples){
   const variant=((lastVariant.get(row)??Math.floor(Math.random()*3))+1+Math.floor(Math.random()*2))%3;
   lastVariant.set(row,variant);
   src.buffer=fieldSamples;offset=(index*3+variant)*.5;
   duration=Math.min(duration,.475/pitch);
  }else{src.buffer=expAudio.noise;offset=Math.random()*.32}
  src.playbackRate.value=pitch;
 }
 filter.frequency.value=hz;filter.Q.value=.45;
 g.gain.setValueAtTime(0,t);
 g.gain.linearRampToValueAtTime(volume*(.84+.16*Math.random()),t+Math.min(.008,duration*.15));
 g.gain.exponentialRampToValueAtTime(.00001,t+duration);
 src.connect(filter);filter.connect(g);g.connect(pan||bus.gain);
 if(pan)audioDirection(pan,...dir);
 src.onended=()=>{
  audioEventCount--;src.disconnect();filter.disconnect();g.disconnect();pan?.disconnect();
 };
 audioEventCount++;
 if(tone)src.start(t);else src.start(t,offset);
 src.stop(t+duration);
}
