// World-fixed work sites shared by both mesh workers and the simulator.
// Local coordinates are east, elevation and north in metres.
const stations = {
  mesa:{name:'Sandstone Field',x:-38921,y:1127,z:21434,strip:true},
  marsh:{name:'Floodplain Ridge',x:-55660,y:773,z:-17726,rescue:true},
  aspen:{name:'Aspen Exchange',x:-180926,y:1918,z:-124604},
  delta:{name:'Cypress Airfield',x:-122060,y:9,z:-265092,strip:true},
  braid:{name:'River Post',x:28781,y:61,z:-299424}
};
const stationList=Object.values(stations);
stations.aspen.trail=[[0,0,55],[-28,-3,92],[-67,-5,132],[-110,-6,138],[-147,-6,108],
 [-182,-6,73],[-222,-6,68],[-264,-4,97],[-294,-3,129],[-329,-5,130],[-362,-8,121]];
stations.braid.trail=[[0,0,55],[43,0,83],[88,0,120],[140,0,116],[191,0,75],
 [240,0,74],[291,0,109],[340,0,130],[395,0,106],[452,0,62],[498,0,68],[541,0,112],[600,0,116]];
function outpostAt(x,z){
 for(const s of stationList){
  if(Math.abs(s.x-x)>(s.trail?690:280)||Math.abs(s.z-z)>235)continue;
  return s;
 }
 return null;
}
function trailProfile(s,x,z){
 let near=1e9,y=0,leg=0;
 for(let i=1;i<s.trail.length;i++){
  const [ax,ay,az]=s.trail[i-1],[bx,by,bz]=s.trail[i];
  const u=bx-ax,v=bz-az,t=sat(((x-ax)*u+(z-az)*v)/(u*u+v*v));
  const d=(x-ax-u*t)**2+(z-az-v*t)**2;
  if(d<near){near=d;y=lerp(ay,by,t);leg=i}
 }
 return {distance:Math.sqrt(near),y:s.y+y,leg};
}
function stationGrade(s,wx,wz,h,paint){
 const x=wx-s.x,z=wz-s.z;
 const yard=Math.max(Math.abs(x)-(s.strip?162:54),Math.abs(z)-58);
 let value=lerp(s.y,h,smooth(0,65,yard));
 if(s.trail&&z>20){
  const line=trailProfile(s,x,z),end=s.trail.at(-1);
  const d=Math.hypot(x-end[0],z-end[2]);
  value=lerp(line.y,value,smooth(6,28,line.distance));
  value=lerp(s.y+end[1],value,smooth(13,31,d));
  if(paint){
   const cover=1-smooth(2.5,4.6,line.distance);
   for(let i=0;i<3;i++)paint[i]=lerp(paint[i],[.47,.36,.23][i],cover);
  }
 }
 return value;
}
function stationClearing(x,z,pad=0){
 const s=outpostAt(x,z);
 if(!s)return false;
 const a=x-s.x,b=z-s.z;
 if(Math.abs(a)<(s.strip?172:63)+pad&&Math.abs(b)<65+pad)return true;
 if(!s.trail||b<20)return false;
 const end=s.trail.at(-1);
 return Math.hypot(a-end[0],b-end[2])<20+pad||trailProfile(s,a,b).distance<10+pad;
}
// Put signposts outside the turn. Cutting a corner should not hit the marker.
function trailSign(trail,i){
 const [x,h,z]=trail[i],a=trail[Math.max(0,i-1)],b=trail[Math.min(trail.length-1,i+1)];
 const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);
 const side=(x-a[0])*dz-(z-a[2])*dx>=0?1:-1;
 return [x+side*6*dz/length,h,z-side*6*dx/length];
}
for(const s of stationList)if(s.trail)s.signs=s.trail.map((_,i)=>trailSign(s.trail,i));
