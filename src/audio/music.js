function updateWind(dt){windClock+=dt;let x=pos[0],z=pos[2],h=pos[1],a=1.8*Math.sin(x/65000)+1.4*Math.cos(z/87000)+.35*Math.sin(windClock/75),v=8+12*(.5+.5*Math.sin(x/31000+z/47000+windClock/38))+Math.min(18,Math.max(0,h)*.0015),gust=1+.22*Math.sin(windClock*.31+x/1800)+.12*Math.sin(windClock*.91+z/2300),k=1-Math.exp(-dt*.9);windX+=(Math.sin(a)*v*gust+worldWeather.strength*3*Math.sin(windClock*.72+x/1400)-windX)*k;windZ+=(Math.cos(a)*v*gust-windZ)*k;windY+=((2.3+worldWeather.strength*4+cloudEntry*2)*Math.sin(windClock*.44+x/4200+z/5100)-windY)*k;}
let musicNext=0,musicBar=0,musicTimer=null,musicPan=[],musicVoice=0,recordingMode=false,gameplayLevel=70,musicSources=0,musicLevel=85,ambienceLevel=30,audioMaster=null,musicFilter=null;
try{let mix=JSON.parse(localStorage.getItem('flight.audio.mix'));if(mix){recordingMode=mix.recording===true;gameplayLevel=Number.isFinite(mix.gameplay)?Math.max(0,Math.min(100,mix.gameplay)):70;musicLevel=Number.isFinite(mix.music)?Math.max(0,Math.min(100,mix.music)):85;ambienceLevel=Number.isFinite(mix.ambience)?Math.max(0,Math.min(100,mix.ambience)):30;}}catch(e){}
const fieldScores=[
 {name:'Juniper in Rain',pace:8.6,chords:[[38,45,53,60],[41,48,57,64],[43,50,55,62],[45,52,60,64],[46,53,57,62],[43,50,58,65],[41,48,57,60],[38,45,52,57]]},
 {name:'Tide Tables',pace:9.7,chords:[[40,47,54,59],[43,50,57,62],[38,45,54,57],[45,52,59,64],[40,47,55,62],[36,43,52,59],[43,50,57,62],[38,45,52,57]]},
 {name:'Homeward Light',pace:9.2,chords:[[38,45,52,57],[42,49,57,62],[43,50,57,59],[45,52,59,64],[47,54,57,62],[43,50,59,64],[45,52,57,61],[38,45,54,62]]}
];
function scoreForBar(bar){
 // Alternate the chapter theme with the regular score every eight bars.
 if(campaignOn()&&routeState.index>=14&&Math.floor(bar/8)%2===0)
  return fieldScores[chapterOf(routeState.index)-2];
 return soundtracks[Math.floor(bar/16)%soundtracks.length];
}
const soundtracks=[
{name:'Still Horizon',pace:8.4,chords:[[48,55,59,64],[45,52,55,60],[41,48,52,57],[43,50,55,62],[48,55,62,64],[40,47,55,59],[41,48,55,60],[43,50,57,62]]},
{name:'Alpine Light',pace:7.6,chords:[[43,50,57,59],[45,52,55,60],[40,47,54,59],[48,55,59,64],[43,50,55,62],[47,54,57,62],[45,52,57,60],[43,50,57,59]]},
{name:'Quiet Water',pace:9.2,chords:[[41,48,55,57],[43,50,57,60],[45,52,55,60],[48,55,60,64],[41,48,52,57],[38,45,53,57],[43,50,55,59],[41,48,55,60]]},
{name:'Distant Stars',pace:10,chords:[[45,52,59,60],[41,48,55,60],[48,55,59,62],[43,50,57,62],[40,47,55,59],[41,48,55,57],[43,50,57,60],[45,52,55,60]]}];
function musicNote(midi,t,d,vol,pad){if(musicSources>=20)return;musicSources++;let o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=440*Math.pow(2,(midi-69)/12);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+(pad?3.2:2.4));g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);let dest=spatialAudio&&musicPan.length?musicPan[musicVoice++%musicPan.length]:gain;g.connect(dest);let overtone=null,harm=null;if(pad&&midi<=55&&musicSources<20){musicSources++;overtone=ac.createOscillator();harm=ac.createGain();overtone.type='sine';overtone.frequency.value=o.frequency.value*2.002;harm.gain.value=.17;overtone.connect(harm);harm.connect(g);overtone.start(t);overtone.stop(t+d+.03);}o.start(t);o.stop(t+d+.03);o.onended=()=>{musicSources-=overtone?2:1;o.disconnect();g.disconnect();if(overtone){overtone.disconnect();harm.disconnect();}};}
function musicSchedule(){if(!ac||ac.state!=='running'||!musicEnabled||!musicLevel||recordingMode||!active)return;let now=ac.currentTime;if(musicNext<now-.2)musicNext=now+.08;while(musicNext<now+.35){let track=scoreForBar(musicBar),chord=track.chords[musicBar%8],t=musicNext;for(let j=0;j<4;j++)musicNote(chord[j],t+j*.25,track.pace+3.5,.025,true);musicNote(chord[0]-12,t,track.pace+2,.014,true);if(musicBar%2===0)musicNote(chord[2],t+2,track.pace-1,.008,false);musicBar++;musicNext+=track.pace;}}
function createAudioGraph(){
 audioMaster=ac.createDynamicsCompressor();
 audioMaster.threshold.value=-10;
 audioMaster.knee.value=16;
 audioMaster.ratio.value=10;
 audioMaster.attack.value=.004;
 audioMaster.release.value=.3;
 const trim=ac.createGain();
 trim.gain.value=.8;
 audioMaster.connect(trim);
 trim.connect(ac.destination);
 gain=ac.createGain();
 gain.gain.value=0;
 musicFilter=ac.createBiquadFilter();
 musicFilter.type='lowpass';
 musicFilter.frequency.value=460;
 musicFilter.Q.value=.35;
 gain.connect(musicFilter);
 musicFilter.connect(audioMaster);
 if(ac.createPanner){for(let j=0;j<6;j++){let a=j*Math.PI/3+.35,p=ac.createPanner();
 p.panningModel='HRTF';
 p.distanceModel='inverse';
 p.rolloffFactor=0;
 p.setPosition(Math.sin(a)*3,j%2?.65:0,-Math.cos(a)*3);
 p.connect(gain);
 musicPan.push(p);
 }}
}
function audio(){if(!ac){try{ac=new(window.AudioContext||window.webkitAudioContext)();createAudioGraph();musicNext=ac.currentTime+.1;musicTimer=setInterval(musicSchedule,150);}catch(e){ac=null;gain=null;musicPan.length=0;return;}}if(ac)ac.resume().then(()=>{updateEnvAudio();musicSchedule()}).catch(()=>{});}
