// A bounded world-space weather volume, independent of the camera heading.
// Positions stay in double precision; only the GPU upload is camera-relative.
const weatherParticleLimit=512,weatherParticleStride=8;
const weatherParticles=new Float64Array(weatherParticleLimit*weatherParticleStride);
const weatherVertices=new Float32Array((weatherParticleLimit*2+32)*8);
let weatherParticleKind='',weatherParticleSeed=28719,weatherBolt=null,weatherBoltKey=-1;
function weatherParticleBudget(quality,strength,scale){
 const base=[144,304,512][Math.max(0,Math.min(2,quality|0))];
 return Math.round(base*Math.pow(Math.max(0,Math.min(1,strength)),.72)*(.6+.4*Math.max(0,Math.min(1,scale))));
}
function weatherRandom(){
 weatherParticleSeed=(Math.imul(weatherParticleSeed,1664525)+1013904223)>>>0;
 return weatherParticleSeed/4294967296;
}
function clearWeatherParticles(){
 weatherParticles.fill(0);weatherParticleKind='';weatherBolt=null;weatherBoltKey=-1;
}
// Roof footprints come from the same lots, station houses and feature
// volumes as the rendered structures. A roof removes precipitation below it,
// not the weather outside the room, so open doors retain their exterior view.
function weatherShelters(camera,radius){
 const roofs=[],add=(x,z,w,d,top,bottom=-Infinity)=>{
  if(Math.abs(x-camera[0])<=w+radius&&Math.abs(z-camera[2])<=d+radius&&camera[1]-radius<=top)
   roofs.push({x,z,w,d,top,bottom});
 };
 const t=townAt(camera[0],camera[2],radius+20);
 if(t)for(const p of t.buildings){
  const rise=townArchitecture(t,p).rise,roof=p.floor+p.h+(p.roofKind===2?2.1:rise);
  add(t.x+p.x,t.z+p.z,p.sx+.6,p.sz+.6,roof,p.floor-1);
  // Doorway awning, clear of the walk-in opening itself.
  add(t.x+p.x,t.z+p.z-p.side*(p.sz+.85),3.31,1.02,p.floor+4.78,p.floor-1);
 }
 // Open-sided workshops still shelter the space under each actual sheet.
 // Do not cover the intentional missing/shortened roof panels.
 if(workshop(t))shedRoofPanels((x,y,z,w,h,d)=>add(t.x+x,t.z+z,w,d,t.y+y+h,t.y-2));
 const s=outpostAt(camera[0],camera[2]);
 if(s){
  const rise=stationArtStyle(s).rise;
  if(s.rescue)add(s.x+41,s.z+40,3,3,s.y+3,s.y-1);
  else{
   add(s.x-12,s.z+44,7.6,5.6,s.y+4+rise,s.y-1);
   add(s.x+28,s.z+41,7.6,4.6,s.y+5.28,s.y-1);
   if(s.trail){const [x,y,z]=s.trail.at(-1);add(s.x+x,s.z+z+10,5.6,4.6,s.y+y+4+rise,s.y+y-1);}
  }
  if(s.features)for(const b of s.features)
   if(b.overhead&&!b.wet&&!b.trim)add(s.x+b.x,s.z+b.z,b.w,b.d,s.y+b.y+b.h,s.y+b.y-15);
 }
 return roofs;
}
function weatherSheltered(roofs,x,y,z){
 for(const r of roofs)if(Math.abs(x-r.x)<=r.w&&Math.abs(z-r.z)<=r.d&&y<=r.top&&y>=r.bottom)return true;
 return false;
}
// Endpoints and midpoint can all miss a thin corner that the streak
// crosses. Clip the actual segment against each nearby shelter box.
function weatherStreakSheltered(roofs,x,y,z,tx,ty,tz){
 const dx=tx-x,dy=ty-y,dz=tz-z;
 const x0=Math.min(x,tx),x1=Math.max(x,tx),y0=Math.min(y,ty),y1=Math.max(y,ty),z0=Math.min(z,tz),z1=Math.max(z,tz);
 for(const r of roofs){
  const a=r.x-r.w,b=r.x+r.w,c=r.z-r.d,d=r.z+r.d;
  if(x1<a||x0>b||z1<c||z0>d||y1<r.bottom||y0>r.top)continue;
  let lo=0,hi=1;
  if(dx){const t0=(a-x)/dx,t1=(b-x)/dx;lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));}
  if(dz){const t0=(c-z)/dz,t1=(d-z)/dz;lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));}
  if(dy){const t0=(r.bottom-y)/dy,t1=(r.top-y)/dy;lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));}
  if(lo<=hi)return true;
 }
 return false;
}
function spawnWeatherParticle(i,camera,radius,kind,wind,roofs){
 const p=weatherParticles,R=weatherRandom,snow=kind==='Snow',sand=kind==='Sandstorm';
 for(let attempt=0;attempt<4;attempt++){
  const x=camera[0]+(R()*2-1)*radius,z=camera[2]+(R()*2-1)*radius;
  const y=camera[1]+(R()*1.35-.5)*radius;
  if(weatherSheltered(roofs,x,y,z))continue;
  p[i]=x;p[i+1]=y;p[i+2]=z;
  p[i+3]=wind[0]*.25+(R()-.5)*(snow?1.6:.65)+(sand?3:0);
  p[i+4]=sand?.15+(R()-.5)*.7:snow?-1.1-R()*.8:-11-R()*4;
  p[i+5]=wind[1]*.25+(R()-.5)*(snow?1.6:.65);
  p[i+6]=sand?.14+R()*.16:snow?.12+R()*.16:.07;
  p[i+7]=4+R()*7;return true;
 }
 p[i+7]=0;return false;
}
function packWeatherVertex(index,camera,x,y,z,size,r,g,b,alpha){
 const a=index*8,v=weatherVertices;
 v[a]=x-camera[0];v[a+1]=y-camera[1];v[a+2]=z-camera[2];v[a+3]=size;
 v[a+4]=r;v[a+5]=g;v[a+6]=b;v[a+7]=alpha;
}
// For rain, a line in the true velocity direction creates a projected streak.
// Snow and sand are depth-tested particles whose size changes with distance.
function advanceWeatherParticles(camera,forward,dt,budget,radius,kind,wind,roofs,light){
 if(kind!==weatherParticleKind){clearWeatherParticles();weatherParticleKind=kind;}
 const rain=kind==='Rain'||kind==='Thunderstorm',sand=kind==='Sandstorm',p=weatherParticles;
 const r=(sand?.78:.86)*light,g=(sand?.61:.92)*light,b=(sand?.39:1)*light,alpha=sand?.28:rain?.68:.78;
 let n=0;
 for(let i=0;i<weatherParticleLimit*weatherParticleStride;i+=weatherParticleStride){
  if(i/weatherParticleStride>=budget){p[i+7]=0;continue;}
  if(p[i+7]>0&&dt>0){
   p[i]+=p[i+3]*dt;p[i+1]+=p[i+4]*dt;p[i+2]+=p[i+5]*dt;p[i+7]-=dt;
  }
  if(p[i+7]<=0||Math.abs(p[i]-camera[0])>radius||Math.abs(p[i+2]-camera[2])>radius||
    Math.abs(p[i+1]-camera[1])>radius||weatherSheltered(roofs,p[i],p[i+1],p[i+2])){
   if(!spawnWeatherParticle(i,camera,radius,kind,wind,roofs))continue;
  }
  const x=p[i],y=p[i+1],z=p[i+2],dx=x-camera[0],dy=y-camera[1],dz=z-camera[2];
  const depth=dx*forward[0]+dy*forward[1]+dz*forward[2];
  if(depth<1.1)continue;
  const d=Math.hypot(dx,dy,dz),fade=Math.min(1,(depth-1.1)/2,Math.max(0,(radius*1.35-d)/Math.max(1,radius*.25)));
  if(fade<=0)continue;
  if(rain){
   const trail=radius>40?.13:.095,tx=x-p[i+3]*trail,ty=y-p[i+4]*trail,tz=z-p[i+5]*trail;
   if(roofs.length&&weatherStreakSheltered(roofs,x,y,z,tx,ty,tz))continue;
   packWeatherVertex(n++,camera,tx,ty,tz,1,r,g,b,alpha*fade*.26);
   packWeatherVertex(n++,camera,x,y,z,1,r,g,b,alpha*fade);
  }else packWeatherVertex(n++,camera,x,y,z,p[i+6],r,g,b,alpha*fade);
 }
 return n;
}
// One brief, world-anchored bolt rather than a screen flash or painted line.
function drawWeatherBolt(camera,forward,right,up){
 if(worldWeather.storm<=.5||!expWeather||swim)return;
 const phase=weatherClock%19;if(phase<18.80)return;
 const key=Math.floor(weatherClock/19);
 if(key!==weatherBoltKey||!weatherBolt){
  const angle=hash(key,737)*Math.PI*2,range=260+hash(key,818)*420;
  const x=camera[0]+Math.sin(angle)*range,z=camera[2]+Math.cos(angle)*range,h=ground(x,z);
  weatherBolt=Array.from({length:9},(_,j)=>[x+(j===8?0:(hash(j,key)-.5)*85),h+(8-j)*48,z+(j===8?0:(hash(key,j)-.5)*63)]);
  weatherBoltKey=key;
 }
 const fade=1-(phase-18.8)/.2;let n=0;
 for(let j=1;j<weatherBolt.length;j++)for(const p of [weatherBolt[j-1],weatherBolt[j]])
  packWeatherVertex(n++,camera,...p,1,.82,.91,1,fade*.9);
 drawParticleBatch(weatherVertices,n,forward,right,up,gl.LINES,true);
}
function drawWorldWeather(dt,forward,right,up){
 const kind=worldWeather.kind,strength=worldWeather.strength;
 if(!expWeather||swim||particleFailed||strength<=.03||!['Rain','Thunderstorm','Snow','Sandstorm'].includes(kind)){
  if(weatherParticleKind)clearWeatherParticles();return;
 }
 const camera=currentCamera,range=onGround()?24:Math.min(90,38+Math.max(0,speed)*.045);
 const scale=cfg.adaptive?currentLodScale():1,budget=weatherParticleBudget(cfg.quality,strength,scale);
 const roofs=weatherShelters(camera,range+6),step=active?Math.max(0,Math.min(.075,dt)):0;
 const count=advanceWeatherParticles(camera,forward,step,budget,range,kind,[windX,windZ],roofs,.45+.55*worldLight);
 const rain=kind==='Rain'||kind==='Thunderstorm';
 drawParticleBatch(weatherVertices,count,forward,right,up,rain?gl.LINES:gl.POINTS,rain);
 drawWeatherBolt(camera,forward,right,up);
}
