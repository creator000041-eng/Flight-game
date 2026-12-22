
function refreshExpSettings(){
 $('recordingMode').checked=recordingMode;
 $('gameplayLevel').value=gameplayLevel;
 $('settlementTracking').checked=settlementTracking;$('envSound').checked=expSound;$('envWeather').checked=expWeather;$('envDay').checked=expDay;$('musicLevel').value=musicLevel;$('ambienceLevel').value=ambienceLevel;}
function applyExpSettings(){
 recordingMode=$('recordingMode').checked;
 gameplayLevel=Number($('gameplayLevel').value);
 syncRecording();
 settlementTracking=$('settlementTracking').checked;musicLevel=Number($('musicLevel').value);ambienceLevel=Number($('ambienceLevel').value);try{localStorage.setItem('flight.audio.mix',JSON.stringify({music:musicLevel,ambience:ambienceLevel,gameplay:gameplayLevel,recording:recordingMode}));}catch(e){}expSound=$('envSound').checked;expWeather=$('envWeather').checked;expDay=$('envDay').checked;try{localStorage.setItem('flight.exp.preferences',JSON.stringify({sound:expSound,weather:expWeather,day:expDay,settlementTracking}));}catch(e){}saveExp();}
// A separate, bounded landmark cache; only one candidate is evaluated per scan interval.
const landmarkCache=new Map(),landmarkMeshes=new Map(),LM_CELL=24000;let lmKey='',lmQueue=[],lmList=[],lmScan=0,nearLM=null;
const LM_NAMES={temple:'Ancient Sanctuary',observatory:'Abandoned Observatory',wreck:'Lost Expedition',arch:'Stone Arch',crater:'Impact Basin',falls:'Great Cascades',island:'Lost Island',monolith:'Legendary Monolith'};
