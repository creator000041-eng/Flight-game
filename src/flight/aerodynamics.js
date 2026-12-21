const G0=9.81, AIR_STEP=1/120;
function cleanAirState(){
 return {carry:0,bankRate:0,pullTime:0,stick:0,spool:0,brake:0,load:1,alpha:0,incidence:0,
  separation:0,stalled:false,recovery:0,warning:false,probe:0,terrain:0,buffet:0};
}
let air=cleanAirState();
function airReset(){
 air=cleanAirState();yawRate=pitchRate=flash=0;
}
function soundSpeed(){return Math.sqrt(401.8*Math.max(216.65,288.15-.0065*Math.max(0,pos[1])))}
function airVelocity(){
 const flat=speed*Math.cos(pitch);
 return [flat*Math.sin(yaw)+windX,speed*Math.sin(pitch)+windY,flat*Math.cos(yaw)+windZ];
}
function airForces(h,bank,elevator,power,braking,steering,engine,brakeUpgrade){
 const a=air,alt=Math.max(0,pos[1]);
 // A low-density floor represents the ship's attitude jets at altitude.
 const density=Math.exp(-alt/9300),q=(speed/85)**2*(.30+.70*density);
 const mach=speed/soundSpeed(),transonic=Math.exp(-(((mach-1.04)/.22)**2));
 const turbulence=clamp(worldWeather.strength+.53*cloudEntry,0,1);
 const gust=turbulence*(Math.sin(windClock*2.1+pos[0]/363)*.56+Math.sin(windClock*4.7+pos[2]/218)*.44);
 const k=clamp(Math.sqrt(q),.72,1),authority=(.82+.18*steering)*k/(1+.095*Math.min(mach,5));
 // A spring-damped roll servo has finite rate and inertia on reversal.
 const fast=smooth(95,355,speed),bankMax=lerp(1.085+.103*steering,1.344+.066*steering,fast);
 const bankTarget=-bank*bankMax+gust*.032;
 const rateLimit=(2.06+.79*steering)*authority*(1+.065*merit(3));
 const omega=(5.35+1.45*steering)*Math.sqrt(authority)*(bank?1:1.15);
 a.bankRate=clamp(a.bankRate+((bankTarget-roll)*omega*omega-1.96*omega*a.bankRate)*h,-rateLimit,rateLimit);
 roll=clamp(roll+a.bankRate*h,-1.44,1.44);
 // Short taps are for lining up a gate. Reversing a dive needs quick response.
 const pitchServo=elevator<0?7.8+1.7*steering:elevator>0?
  4.75+1.85*steering+3.3*smooth(115,300,speed):12;
 const response=elevator*a.stick<0?15:pitchServo;
 a.stick+=(elevator-a.stick)*(-Math.expm1(-h*response*Math.max(.83,authority)));
 a.spool+=((power?1:0)-a.spool)*(-Math.expm1(-h*(braking?7:power?2.2+engine:3.4)));
 a.brake+=((braking?1:0)-a.brake)*(-Math.expm1(-h*(braking?5.6:7.2)));
 const cosBank=Math.cos(roll),sinBank=-Math.sin(roll),cosPath=Math.cos(pitch);
 // The wing can only produce lift with airflow. A neutral stick trims
 // toward a shallow glide while coasting, without supplying energy.
 const level=(1-smooth(.06,.135,Math.abs(pitch)))*(1-smooth(.04,.4,Math.abs(a.stick)))*(1-smooth(.1,.58,Math.abs(roll)));
 const glide=-.056*(1-smooth(.015,.18,a.spool));
 const correction=clamp((pitch-glide)*speed*.48/G0,-.32,.32)*level;
 const trim=(cosPath-correction)/Math.max(lerp(.628,.275-.068*steering,fast),cosBank);
 const capacity=3.05*q*(1-.11*transonic)*(1-.14*a.brake);
 const liftLimit=3.7+steering*1.25+Math.min(5,mach*.92);
 a.pullTime=elevator>0?Math.min(2.2,a.pullTime+h):Math.max(0,a.pullTime-h*3.2);
 const pullLimit=Math.min(liftLimit,Math.max(trim,capacity*(.795+.45*smooth(.85,2.02,a.pullTime))));
 // Limit negative wing loading near stall so lowering the nose unloads the wing.
 const pushLimit=Math.min(1.68+.4*steering,.74*capacity);
 const demand=trim+a.stick*(a.stick>=0?pullLimit-trim:trim+pushLimit);
 // 15 degree critical angle. Keep the lift response bounded at very
 // small airspeeds and let separated flow take time to reattach.
 const requested=clamp((demand+gust*.107)/Math.max(.001,capacity),-1.17,1.3);
 a.alpha+=(requested*.265-a.alpha)*(-Math.expm1(-h*12));
 const attack=a.alpha/.265,stress=attack<0?-attack/.94:attack;
 if(stress>1)a.stalled=true;
 else if(stress<.78)a.stalled=false;
 a.warning=stress>.86;
 a.recovery=a.stalled?5:Math.max(0,a.recovery-h);
 a.separation+=((a.stalled?1:0)-a.separation)*(-Math.expm1(-h*(a.stalled?4.3:3.6)));
 const cleanLift=capacity*clamp(attack,-.94,1);
 a.load=clamp(cleanLift*(1-.84*a.separation),-2.3,liftLimit);
 a.buffet=Math.min(1,a.separation+.25*smooth(.82,1,stress)+.13*transonic+.12*turbulence);
 const incidence=clamp(a.alpha-Math.min(.085,.265*cosPath/Math.max(.001,capacity)),-.24,.28);
 a.incidence+=(incidence-a.incidence)*(-Math.expm1(-h*6.8));
 const turn=G0*a.load/Math.max(.01,speed);
 const vectorAssist=smooth(180,850,speed)*(.036+.038*steering);
 yawRate=sinBank*(turn/Math.max(.24,cosPath)+vectorAssist*(1-.8*a.separation));
 yaw+=h*yawRate;
 const parasitic=1.24*density*(speed/85)**2/(1+speed/436+(speed/1190)**2);
 const wave=transonic*7.5*density;
 const induced=.695*a.load*a.load/Math.max(.001,q);
 const drag=parasitic+wave+induced+9*a.separation*Math.min(q,2);
 const thrust=(.2+.8*engine)*(100+.22*Math.min(5000,speed));
 const airbrake=a.brake*brakeUpgrade*speed*(.19+.33*speed/(speed+410));
 const drive=a.spool*thrust*(1-a.brake);
 // Rotate air velocity with lift, integrate thrust/drag along it, then
 // apply gravity in world space. A stationary aircraft falls straight down.
 const axial=Math.max(0,speed+(drive-drag-airbrake)*h);
 // Attitude jets supply only the pitch rate the wings cannot deliver.
 // Turn the velocity vector without adding speed or cancelling gravity.
 const pull=a.stick>0;
 const wingRate=G0*Math.max(0,pull?pullLimit-trim:trim+pushLimit)/Math.max(.01,speed);
 const desired=(.205+.176/(1+speed/440)+.045*steering)*(pull?1.12:1);
 const assist=smooth(35,85,speed)*(pull?smooth(105,165,speed):1)*(1-a.separation);
 const jetRate=a.stick*assist*Math.max(0,desired-wingRate);
 const angle=clamp(pitch+h*(turn+jetRate)*cosBank,-Math.PI/2,1.48);
 const horizontal=axial*Math.cos(angle),vertical=axial*Math.sin(angle)-G0*h;
 const path=Math.atan2(vertical,horizontal);
 pitchRate=(path-pitch)/h;
 pitch=path;
 speed=Math.min(speedCap(),Math.hypot(horizontal,vertical));
}
