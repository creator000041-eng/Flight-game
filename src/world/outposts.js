// World-fixed work sites shared by both mesh workers and the simulator.
// Local coordinates are east, elevation and north in metres.
const stations = {
  mesa:{name:'Sandstone Field',x:-38921,y:1127,z:21434,strip:true},
  marsh:{name:'Floodplain Ridge',x:-55660,y:773,z:-17726,rescue:true},
  aspen:{name:'Aspen Exchange',x:-180926,y:1918,z:-124604},
  delta:{name:'Cypress Airfield',x:-122060,y:9,z:-265092,strip:true},
  braid:{name:'River Post',x:28781,y:61,z:-299424}
};
Object.assign(stations,{
 pine:{name:'Juniper Station',x:110000,y:1010,z:-256000,trail:[[0,0,55],[36,2,72],[62,5,111],[99,9,136],[142,13,128],[175,16,92],[209,18,77],[252,20,95],[278,24,138]]},
 storm:{name:'Thunderhead',x:190000,y:2197,z:-234000,weather:'Thunderstorm',species:'eagle'},
 ice:{name:'Whitecap Refuge',x:170000,y:3048,z:-153000,rescue:true,weather:'Snow'},
 bluff:{name:'Red Bluff',x:150000,y:1175,z:-215000},
 meadow:{name:'Elk Meadow',x:130000,y:2517,z:-148000,species:'elk'},
 peak:{name:'High Ridge Observatory',x:90000,y:2469,z:-114000,lens:true},
 bay:{name:'Lantern Bay',x:60000,y:14,z:-276100,sea:true},
 reef:{name:'Salt House',x:60000,y:18,z:-268700,ruins:true},
 wreck:{name:'Keel Sound',x:60000,y:11,z:-254895,sea:true},
 archive:{name:'Stone Archive',x:210000,y:1102,z:-296000,ruins:true},
 pass:{name:'Survey Pass',x:180000,y:946,z:-290000,trail:[[0,0,55],[-42,-1,66],[-78,-4,88],[-98,-6,130],[-142,-9,151],[-182,-11,123],[-216,-13,90],[-261,-14,88],[-300,-16,121]]},
 cape:{name:'Starwatch Point',x:60000,y:15,z:-250705,lens:true,sea:true},
 saddle:{name:'Windgap Saddle',x:140000,y:1962,z:-279000,trail:[
  [0,0,55],[38,-4,78],[67,-10,121],[112,-15,147],[158,-15,122],[191,-11,79],
  [239,-6,69],[281,-1,99],[309,4,149],[358,10,159],[401,16,122],[451,21,105]]},
 summit:{name:'Sunrise Observatory',x:100000,y:3403,z:-135000,lens:true},
 vault:{name:'Vault of Tides',x:120000,y:864,z:-260000,ruins:true}
});
const stationList=Object.values(stations);
const diveShores=stationList.filter(s=>s.sea);
const runways=stationList.filter(s=>s.strip);
// Keep a full terrain cell of flat shoulder beyond the pavement. Otherwise
// a triangle interpolating from outside the grade can bury the threshold.
const runwayHalfLength=152,runwayCell=20,runwayGrade=runwayHalfLength+runwayCell;
function runwayTile(cx,cz,size){
 for(const s of runways){
  if(Math.abs(cx-s.x)<=size/2+runwayHalfLength&&Math.abs(cz-s.z)<=size/2+20)return true;
 }
 return false;
}
stations.aspen.trail=[[0,0,55],[-28,-3,92],[-67,-5,132],[-110,-6,138],[-147,-6,108],
 [-182,-6,73],[-222,-6,68],[-264,-4,97],[-294,-3,129],[-329,-5,130],[-362,-8,121]];
stations.braid.trail=[[0,0,55],[43,0,83],[88,0,120],[140,0,116],[191,0,75],
 [240,0,74],[291,0,109],[340,0,130],[395,0,106],[452,0,62],[498,0,68],[541,0,112],[600,0,116]];
// Terrain samples far outnumber stations. Bucket by east coordinate and
// include the entire blending margin on either side of each cell boundary.
const stationColumns=new Map();
for(const s of stationList){
 const reach=s.trail?690:280;
 for(let col=Math.floor((s.x-reach)/2048);col<=Math.floor((s.x+reach)/2048);col++){
  if(!stationColumns.has(col))stationColumns.set(col,[]);
  stationColumns.get(col).push(s);
 }
}
function outpostAt(x,z){
 const sites=stationColumns.get(Math.floor(x/2048));
 if(sites)for(const s of sites){
  if(Math.abs(s.x-x)<=(s.trail?690:280)&&Math.abs(s.z-z)<=235)return s;
 }
 return null;
}
// The trail control points are world-fixed. Reuse exact segment vectors
// and squared lengths across terrain generation and swept riding samples.
const trailSegments=new WeakMap();
function trailProfile(s,x,z){
 let cached=trailSegments.get(s);
 if(!cached||cached.trail!==s.trail){
  const legs=new Float64Array(Math.max(0,s.trail.length-1)*7);
  for(let i=1;i<s.trail.length;i++){
   const [ax,ay,az]=s.trail[i-1],[bx,by,bz]=s.trail[i],u=bx-ax,v=bz-az;
   legs.set([ax,ay,az,by,u,v,u*u+v*v],(i-1)*7);
  }
  cached={trail:s.trail,legs};trailSegments.set(s,cached);
 }
 let near=1e9,y=0,leg=0;
 const legs=cached.legs;
 for(let i=0;i<legs.length;i+=7){
  const ax=legs[i],ay=legs[i+1],az=legs[i+2],by=legs[i+3],u=legs[i+4],v=legs[i+5],length2=legs[i+6];
  const t=sat(((x-ax)*u+(z-az)*v)/length2);
  const d=(x-ax-u*t)**2+(z-az-v*t)**2;
  if(d<near){near=d;y=lerp(ay,by,t);leg=i/7+1}
 }
 return {distance:Math.sqrt(near),y:s.y+y,leg};
}
// The terminal yard is flat, with the existing continuous 13–31 m
// transition. Physics, dirt ribbon and sampled terrain must agree here.
function trailTerminalGrade(endY,value,distance){
 return lerp(endY,value,smooth(13,31,distance));
}
function stationGrade(s,wx,wz,h,paint){
 const x=wx-s.x,z=wz-s.z;
 const east=Math.abs(x)-(s.strip?runwayGrade:54),north=Math.abs(z)-58;
 const yard=Math.max(east,s.sea&&north>0&&z>0?north*65/40:north);
 let value=lerp(s.y,h,smooth(0,65,yard));
 if(s.trail&&z>20){
  const line=trailProfile(s,x,z),end=s.trail.at(-1);
  const d=Math.hypot(x-end[0],z-end[2]);
  value=lerp(line.y,value,smooth(6,28,line.distance));
  value=trailTerminalGrade(s.y+end[1],value,d);
  if(paint){
   const cover=1-smooth(2.5,4.6,line.distance);
   for(let i=0;i<3;i++)paint[i]=lerp(paint[i],[.47,.36,.23][i],cover);
  }
 }
 return value;
}
// Use the exact graded surface under structures and in the riding lane.
// Coarse terrain tiles during resume can be tens of metres off the pad.
function fieldSurface(s,x,z){
 const a=x-s.x,b=z-s.z;
 if(Math.abs(a)<=(s.strip?runwayGrade:54)&&Math.abs(b)<=58)return stationGrade(s,x,z,s.y);
 if(s.trail&&b>20){
  const end=s.trail.at(-1);
  const d=Math.hypot(a-end[0],b-end[2]);
  if(d<=13)return s.y+end[1];
  const line=trailProfile(s,a,b);
  if(line.distance<=6)return d>=31?line.y:trailTerminalGrade(s.y+end[1],line.y,d);
 }
 return null;
}
function stationClearing(x,z,pad=0){
 const s=outpostAt(x,z);
 if(!s)return false;
 const a=x-s.x,b=z-s.z;
 if(Math.abs(a)<(s.strip?172:63)+pad&&Math.abs(b)<65+pad)return true;
 if(s.sea&&Math.abs(a)<24+pad&&b>50&&b<105)return true;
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
