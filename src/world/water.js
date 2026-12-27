// A regional site owns one course, independent of tile boundaries and visit order.
// Ocean, reef and salt landscapes keep their existing shorelines.
const lowlandSites=new Set([5,13,24,32,46,60,63,64,68,69,75,91,97]);
const courses=new Map(),riverStep=320;
function meander(c,s){
 return 490*Math.sin(s/1340+c.phase)+185*Math.sin(s/480+c.phase*3)+45*Math.sin(s/194+c.phase*7);
}
function coursePoint(c,s){
 const d=meander(c,s);
 return [c.x+c.u*s-c.v*d,c.z+c.v*s+c.u*d];
}
function lowlandCourse(site){
 const [a,b,k]=site,key=a+','+b;
 if(courses.has(key))return courses.get(key);
 const phase=hash(Math.floor(a),Math.floor(b))*Math.PI*2;
 let best=null,length=9;
 // Search both flow directions along three bearings. Reject dry gaps, ridges,
 // mixed biome margins and protected sites before committing a whole course.
 for(let axis=0;axis<3;axis++){
  const angle=phase+axis*Math.PI/3;
  const c={x:a*104000,z:b*82000,u:Math.cos(angle),v:Math.sin(angle),phase};
  const heights=[];
  for(let i=-125;i<=125;i++){
   const [x,z]=coursePoint(c,i*riverStep),mix=biomeMix(x,z);
   const town=townCandidate(Math.floor(x/TOWN_CELL),Math.floor(z/TOWN_CELL));
   let h=0;
   if(mix[0]===k&&mix[3]?.[0]===a&&mix[3][1]===b&&mix[1].length===1&&
      (!town||Math.hypot(x-town.x,z-town.z)>720)&&lumenRange(x,z)>4800&&
      !stationList.some(p=>Math.hypot(x-p.x,z-p.z)<(p.trail?1450:1000))){
    h=naturalHeight(x,z,mix);
   }
   heights.push(h);
  }
  for(const sign of [1,-1]){
   let levels=[],start=0;
   for(let j=0;j<heights.length;j++){
    const i=sign===1?j:heights.length-1-j,h=heights[i];
    if(h<10||h>500){levels=[];continue}
    const last=levels.at(-1);
    if(last===undefined||h-last>26||last-h>12){levels=[];start=(i-125)*riverStep}
    levels.push(Math.min(h-4,(levels.at(-1)??Infinity)-.08));
    if(levels.length>length){
     length=levels.length;
     best={...c,start,sign,levels};
    }
   }
  }
 }
 return cachePut(courses,key,best,128);
}
function lowlandStream(x,z,h,site){
 if(!site||!lowlandSites.has(site[2]))return null;
 const c=lowlandCourse(site);
 if(!c)return null;
 const dx=x-c.x,dz=z-c.z,s=dx*c.u+dz*c.v;
 const last=c.levels.length-1,t=(s-c.start)*c.sign/riverStep;
 if(t< -1||t>last+1)return null;
 const q=Math.max(0,Math.min(last,t)),along=c.start+q*c.sign*riverStep;
 const lateral=dz*c.u-dx*c.v-meander(c,along);
 if(Math.abs(lateral)>320)return null;
 const i=Math.min(last-1,Math.floor(q)),level=lerp(c.levels[i],c.levels[i+1],q-i);
 const width=(76+24*noise(x/550,z/550))*(.64+.36*smooth(0,3,q)+.25*smooth(last-3,last,q));
 const r=Math.hypot(lateral,s-along)/width;
 if(r>=2.5)return null;
 const bed=level-3.6*(1-r*r),bank=level+3*(r-1);
 const floor=r<=1?bed:lerp(bank,Math.max(level,h),smooth(1,2.5,r));
 const grade=(c.levels[i]-c.levels[i+1])/riverStep;
 // Curving lowland courses carry a tangent directed down the descending
 // segment, including reversed courses. No extra height/hydrology queries.
 const slope=490/1340*Math.cos(along/1340+c.phase)+185/480*Math.cos(along/480+c.phase*3)+45/194*Math.cos(along/194+c.phase*7);
 const current=(.30+.52*smooth(0,.045,grade))*c.sign/Math.hypot(1,slope);
 return {h:floor,level,depth:level-floor,r,grade,bank:1-smooth(1,2.3,r),kind:0,
  flowX:(c.u-c.v*slope)*current,flowZ:(c.v+c.u*slope)*current};
}
function cachePut(m,k,v,limit){if(m.size>=limit)m.delete(m.keys().next().value);m.set(k,v);return v;}
function hydroNode(i,j){let key=i+','+j,n=hydroNodes.get(key);if(n)return n;let x=(i+.27+.46*hash(i+513,j-12))*hydroGrid,z=(j+.27+.46*hash(i-71,j+923))*hydroGrid,m=biomeMix(x,z),h=naturalHeight(x,z,m);return cachePut(hydroNodes,key,{i,j,x,z,h,k:m[0]},24000);}
function downstream(n){if(n.out!==undefined)return n.out;let best=null,grade=.002;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;let b=hydroNode(n.i+dx,n.j+dz),d=Math.hypot(b.x-n.x,b.z-n.z),g=(n.h-b.h)/d;if(g>grade){grade=g;best=b;}}return n.out=best?{i:best.i,j:best.j,x:best.x,z:best.z,h:best.h}:null;}
function catchment(n){if(n.acc!==undefined)return n.acc;let a=1;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;let b=hydroNode(n.i+dx,n.j+dz),o=downstream(b);if(o&&o.i===n.i&&o.j===n.j){a++;for(let zz=-1;zz<=1;zz++)for(let xx=-1;xx<=1;xx++){if(!xx&&!zz)continue;let c=hydroNode(b.i+xx,b.j+zz),p=downstream(c);if(p&&p.i===b.i&&p.j===b.j)a++;}}}return n.acc=a;}
// Both ends stay on their drainage nodes. The same lateral offset drives
// terrain, water, the bicycle and whitewater geometry.
function riverBend(e,t){
 return e.bend*Math.sin(Math.PI*t)*(.72+.48*Math.sin(2*Math.PI*t+e.phase));
}
function riverOffset(e,x,z,t){
 const d=riverBend(e,t);
 return Math.hypot(x-e.x-e.dx*t+e.dz/e.L*d,z-e.z-e.dz*t-e.dx/e.L*d);
}
function crossesOutpost(n,dx,dz,L){
 for(const {x,z,trail} of stationList){
  const radius=trail?700:225;
  if(Math.abs(x-n.x)>L+radius+200||Math.abs(z-n.z)>L+radius+200)continue;
  const t=sat(((x-n.x)*dx+(z-n.z)*dz)/(L*L));
  if(Math.hypot(x-n.x-dx*t,z-n.z-dz*t)<radius+200)return true;
 }
 return false;
}
function candidateReach(i,j){
 const key=i+','+j;
 if(hydroEdges.has(key))return hydroEdges.get(key);
 const n=hydroNode(i,j);
 let e=null;
 if(!flatBiomes.has(n.k)&&riverFactor(n.k)&&n.h>9&&n.h<3700){
  const b=downstream(n);
  if(b&&b.h>9&&riverFactor(hydroNode(b.i,b.j).k)){
   const dx=b.x-n.x,dz=b.z-n.z,L=Math.hypot(dx,dz),grade=(n.h-b.h)/L;
   if(grade<.65&&!crossesOutpost(n,dx,dz,L)){
    const a=catchment(n);
    const width=26+Math.min(10,Math.sqrt(a)*2.6);
    const bend=(hash(i+149,j)<.5?-1:1)*Math.min(64,L*.105);
    e={x:n.x,z:n.z,dx,dz,L,width,depth:1.6+Math.min(2,a*.22),
       y:n.h-6.5,end:b.h-6.5,grade,bend,phase:hash(i,j-121)*6.283,to:b};
    // Reject the entire course if it crosses a ridge or cuts a hanging channel.
    for(let k=0;k<=16;k++){
     const t=k/16,d=riverBend(e,t),x=n.x+dx*t-dz/L*d,z=n.z+dz*t+dx/L*d;
     const level=lerp(e.y,e.end,t),mix=biomeMix(x,z),h=naturalHeight(x,z,mix),biome=mix[0];
     if(h<level-1||h>level+28||flatBiomes.has(biome)||!riverFactor(biome)||lumenRange(x,z)<4100){e=null;break;}
     if(k%4===0){
      const nx=-dz/L*width,nz=dx/L*width;
      if(Math.min(naturalHeight(x+nx,z+nz),naturalHeight(x-nx,z-nz))<level-4){e=null;break;}
     }
    }
   }
  }
 }
 return cachePut(hydroEdges,key,e,24000);
}
function hydroEdge(i,j){
 const e=candidateReach(i,j);
 if(!e)return null;
 if(e.source===undefined){
  // Check raw neighbours only, so visiting tiles in another order cannot
  // change the network or recursively chase an entire watershed.
  e.outlet=!candidateReach(e.to.i,e.to.j);
  e.source=true;
  for(let z=j-1;z<=j+1&&e.source;z++)for(let x=i-1;x<=i+1;x++){
   const b=downstream(hydroNode(x,z));
   if(b&&b.i===i&&b.j===j&&candidateReach(x,z)){e.source=false;break;}
  }
 }
 return e.source&&e.outlet?null:e;
}
function cellEdges(i,j){let key=i+','+j,es=hydroCells.get(key);if(es)return es;es=[];for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){let e=hydroEdge(i+dx,j+dz);if(e)es.push(e);}return cachePut(hydroCells,key,es,12000);}
function streamAt(x,z,h,k,site){
 if(flatBiomes.has(k))return lowlandSites.has(k)?lowlandStream(x,z,h,site||biomeMix(x,z,'site')):null;
 if(h<1||h>3800||!riverFactor(k))return null;
 const es=cellEdges(Math.floor(x/hydroGrid),Math.floor(z/hydroGrid));
 let best=null;
 for(const e of es){
  const t=sat(((x-e.x)*e.dx+(z-e.z)*e.dz)/(e.L*e.L));
  const dist=riverOffset(e,x,z,t);
  if(dist>185)continue;
  const width=e.width*(.92+.22*noise(x/95+14,z/95-22))*
    (e.source?.53+.47*smooth(0,.35,t):1);
  let r=dist/width,level=lerp(e.y,e.end,t),depth=e.depth,poolBlend=0;
  // A channel that runs into a depression spreads into a sheltered pool.
  // Limit the shoreline by local relief instead of carving a circular wall.
  if(e.outlet){
   const radius=74+39*noise(x/80,z/80)+16*noise(x/39,z/39);
   const pool=Math.hypot(x-e.to.x,z-e.to.z)/radius+
     .85*smooth(8,22,h-e.end)+smooth(0,5,e.end-h);
   if(pool<r){
    const blend=smooth(0,.65,r-pool);poolBlend=blend;
    r=pool;
    level=lerp(level,e.end,blend);
    depth+=blend*1.8;
   }
  }
  if(r>2.8||best&&r>=best.r)continue;
  if(r>1&&(h<level-5||h>level+Math.max(30,width*2.2)))continue;
  const bed=level-depth*(1-Math.min(1,r)**2);
  const bank=level+(r-1)*Math.min(3.8,depth*1.9);
  const target=r<=1?bed:lerp(bank,h,smooth(1,2.8,r));
  let H=lerp(h,Math.min(h,target),1-smooth(2.25,2.8,r));
  if(r>1)H=Math.max(level+.015,H);
  // Derivative of riverBend; the direction follows the bend instead of
  // cutting directly across it. Sheltered terminal pools slow the current.
  const wave=2*Math.PI*t+e.phase;
  const turn=e.bend*(Math.PI*Math.cos(Math.PI*t)*(.72+.48*Math.sin(wave))+.96*Math.PI*Math.sin(Math.PI*t)*Math.cos(wave))/e.L;
  const current=(.39+.61*smooth(.005,.48,e.grade))*(1-.88*poolBlend)/Math.hypot(1,turn);
  best={h:H,level,depth:level-H,r,grade:e.grade,bank:1-smooth(1,2.4,r),kind:0,
   flowX:(e.dx-e.dz*turn)/e.L*current,flowZ:(e.dz+e.dx*turn)/e.L*current};
 }
 return best;
}
// Pools form only in natural low points with an enclosing rim and a low spill elevation.
function localFeature(x,z,k,h){if(lowlandSites.has(k))return null;if(lumenRange(x,z)<4000)return null;let size=680,i=Math.floor(x/size),j=Math.floor(z/size),key=i+','+j+','+k,f=featureCache.get(key);if(f===undefined){let wet=wetBiomes.has(k)||[1,5,17,24,30,33,42,46,48,64,67,69,70,73].includes(k),dry=dryBiomes.has(k)||[6,25,26,35,61].includes(k),chance=hash(i+847,j-261);f=null;if((wet&&chance<.64)||(dry&&chance<.22)){let cx=(i+.32+.36*hash(i+82,j-71))*size,cz=(j+.32+.36*hash(i-21,j+93))*size,rad=50+hash(i+46,j+17)*83,kind=dry&&!wet?1:2;let best=naturalHeight(cx,cz),bx=cx,bz=cz;for(let a=0;a<8;a++){let ang=a*Math.PI/4,px=cx+Math.cos(ang)*rad*.5,pz=cz+Math.sin(ang)*rad*.5,y=naturalHeight(px,pz);if(y<best){best=y;bx=px;bz=pz;}}cx=bx;cz=bz;let rim=Infinity,hi=-Infinity,valid=true;for(let a=0;a<16;a++){let ang=a*Math.PI/8,px=cx+Math.cos(ang)*rad,pz=cz+Math.sin(ang)*rad,mix=biomeMix(px,pz),y=naturalHeight(px,pz,mix);rim=Math.min(rim,y);hi=Math.max(hi,y);if(mix[0]!==k)valid=false;}let level=Math.min(rim-1.1,best+(kind===1?3.8:6.0));if(valid&&best>4&&best<1800&&level>best+.65&&hi-best<rad*.30&&cx-rad>i*size&&cx+rad<(i+1)*size&&cz-rad>j*size&&cz+rad<(j+1)*size)f={cx,cz,rad,kind,level};}cachePut(featureCache,key,f,9000);}if(!f)return null;let d=Math.hypot(x-f.cx,z-f.cz)/f.rad;if(d>=1)return null;if(h===undefined)h=naturalHeight(x,z);let H=h; // Preserve the actual basin bed and irregular shoreline.
// Keep a dry outer rim even where tiny unsampled depressions could escape the basin.
if(d>.86)H=Math.max(h,lerp(h,Math.max(h,f.level+.4),smooth(.86,1,d)));let depth=f.level-H,water=depth>0?1:0,blend=(1-smooth(.68,1,d))*(1-smooth(1,5,Math.max(0,-depth)));return {...f,d,h:H,depth,water,blend,bank:1-smooth(.2,3,Math.abs(depth)),grade:0};}
function hydrology(x,z,h,k,site){if(lumenRange(x,z)<4000)return h<171?{h,level:171,depth:171-h,grade:.015,bank:0,kind:3}:null;let r=streamAt(x,z,h,k,site),f=localFeature(x,z,k,h);if(f&&(!r||f.depth>r.depth))return f;return r;}
function height(x,z,mix=biomeMix(x,z)){let h=naturalHeight(x,z,mix),w=hydrology(x,z,h,mix[0],mix[3]);return w&&w.depth>0?w.h:terraceHeight(x,z,w?w.h:h);}
function rawHeight(x,z,mix=biomeMix(x,z)){return naturalHeight(x,z,mix);}
function waterAt(x,z,k,mix=biomeMix(x,z)){if(k===undefined)k=mix[0];let h=naturalHeight(x,z,mix);if(h<=0)return 1;let w=hydrology(x,z,h,k);return w&&w.depth>.015?1:0;}
// A known dry center is valid only for the same binary waterAt query.
function dryFootprint(x,z,r,k,centerDry=false,mix){if(!centerDry&&waterAt(x,z,k,mix)>.06)return false;for(let [dx,dz] of [[r,0],[-r,0],[0,r],[0,-r],[r*.707,r*.707],[-r*.707,r*.707],[r*.707,-r*.707],[-r*.707,-r*.707]])if(waterAt(x+dx,z+dz)>.06)return false;return true;}

const TOWN_CELL=16000,TOWN_RADIUS=90,TOWN_CACHE=new Map();
