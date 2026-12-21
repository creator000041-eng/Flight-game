function stallReference(){
 return 85/Math.sqrt(3.05*(.30+.70*Math.exp(-Math.max(0,pos[1])/9300)));
}
function approachIssue(){
 if(air.stalled||air.separation>.28)return 'Release pitch and add thrust to recover';
 if(speed<1.06*stallReference())return bindText('boost')+' · Gain airspeed to land';
 if(!Number.isFinite(speed)||speed>300)return bindText('brake')+' · Slow to 1,080 km/h, then '+bindText('land')+' to land';
 if(Math.abs(roll)>.47)return 'Level the wings to land';
 if(Math.abs(pitch)>.32||Math.abs(speed*Math.sin(pitch)+windY)>48)return 'Level your flight path to land';
 return '';
}
function flightWarning(){
 if(mode!=='flight'||photo||!active)return '';
 if(air.stalled||air.separation>.42)return 'Stall · Ease off pitch + hold '+bindText('boost')+' for thrust';
 if(air.terrain>0)return 'Terrain ahead · Pull up';
 if(air.warning)return 'Near stall · Ease off pitch + add thrust';
 if(air.recovery>0&&pitch<-.19){
  if(speed<stallReference()*1.24)return 'Recovering · Release brake and add thrust';
  return 'Lift restored · Gently pull up with '+bindText(invertPitch?'pitchDown':'pitchUp');
 }
 return '';
}



// Measure rendered frames after frame limiting. Ignore pauses and tab switches.
let qualityMs=0,qualityFrames=0,qualityGround=null,qualityFast=0;
