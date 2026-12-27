function townCandidate(i,j){if(i===0&&j===0)return {id:'lumen',i,j,x:8000,z:8000,rare:false,kind:'engine'};if(hash(i+7139,j-2901)>.30)return null;let x=(i+.20+.60*hash(i+3347,j+8132))*TOWN_CELL,z=(j+.20+.60*hash(i-8123,j+3211))*TOWN_CELL,r=hash(i+6531,j-5483);return {id:i+','+j,i,j,x,z,rare:r<.025,kind:hash(i+1941,j-7251)<.5?'engine':'steer'};}
// All three terrain samplers use the same seed and footprints.
function townLayout(t){
 const rnd=n=>hash(t.i*151+53*n+83,t.j*113-29*n-301);
 const pattern=t.id==='lumen'?0:Math.floor(rnd(1)*5);
 const district=t.id==='lumen'?0:Math.floor(rnd(2)*5);
 const slots=[];
 if(t.id==='lumen'){
  for(const [x,z] of [[-49,-33],[-16,-39],[18,-31],[49,-39],[-52,34],[-19,36],[15,32],[46,37]])slots.push([x,z]);
 }else if(pattern===0){
  for(const d of [-1,1])for(let j=-2;j<=2;j++)slots.push([j*26,31*d]);
 }else if(pattern===1){
  const flip=rnd(3)<.5?-1:1;
  for(const [x,z] of [[-46,-31],[-15,-26],[15,-27],[46,-32],[-30,30],[3,35],[36,41]])slots.push([x*flip,z]);
 }else if(pattern===2){
  for(const d of [-1,1])for(const x of [-45,-15,15,45])slots.push([x,d*49]);
  for(const d of [-1,1])for(const z of [-20,20])slots.push([d*51,z]);
 }else if(pattern===3){
  for(const [x,z] of [[-33,-26],[0,-36],[36,26],[-23,30],[31,-34]])slots.push([x,z]);
 }else{
  for(let j=0;j<8;j++){
   let a=(j+.5)*Math.PI/4;slots.push([Math.round(Math.sin(a)*54),Math.round(Math.cos(a)*53)]);
  }
 }
 const count=t.id==='lumen'?8:slots.length-Math.floor(rnd(4)*3);
 // Remove lots in a seeded order while keeping at least one two-storey house.
 if(t.id!=='lumen')for(let i=slots.length-1;i>0;i--){const j=Math.floor(rnd(30+i)*(i+1));[slots[i],slots[j]]=[slots[j],slots[i]]}
 return slots.slice(0,count).map(([x,z],index)=>{
  const n=80+index*12,storeys=index===0||rnd(n)<.62?2:1,roofKind=rnd(n+1)<.67?district%3:Math.floor(rnd(n+2)*3);
  const jitter=t.id==='lumen'?0:1.6;
  return {x:x+(rnd(n+3)-.5)*2*jitter,z:z+(rnd(n+4)-.5)*2*jitter,sx:8.35+rnd(n+5)*1.65,sz:6.65+rnd(n+6)*1.45,
   side:Math.sign(z),index,h:(storeys===2?9.65:5.35)+1.3*rnd(n+7),district,pattern,storeys,roofKind,trimType:Math.floor(rnd(n+8)*3)};
 });
}
function townSite(t){if(!t)return null;if(TOWN_CACHE.has(t.id))return TOWN_CACHE.get(t.id);let result=null;const heights=new Map();
 const at=(x,z)=>{const key=x+','+z;if(!heights.has(key))heights.set(key,rawHeight(x,z));return heights.get(key);};
 const center=at(t.x,t.z);if(center>8&&center<12000){let lo=center,hi=center,valid=true;for(let dx of [-64,-32,0,32,64])for(let dz of [-48,0,48]){let h=at(t.x+dx,t.z+dz);lo=Math.min(lo,h);hi=Math.max(hi,h);}if(hi-lo>52)valid=false;let buildings=townLayout(t);if(valid){for(let p of [{x:0,z:0,sx:12,sz:12},...buildings]){let x=t.x+p.x,z=t.z+p.z,h=at(x,z);if(h<5||!dryFootprint(x,z,Math.max(p.sx,p.sz)+3)){valid=false;break;}for(let dx of [-p.sx,p.sx])for(let dz of [-p.sz,p.sz])if(Math.abs(at(x+dx,z+dz)-h)>11)valid=false;if(!valid)break;}}if(valid){for(let p of buildings){let x=t.x+p.x,z=t.z+p.z,hs=[];for(let dx of [-p.sx,0,p.sx])for(let dz of [-p.sz,0,p.sz])hs.push(at(x+dx,z+dz));hs.sort((a,b)=>a-b);p.floor=Math.max(5,hs[2]);}result={...t,buildings,y:center};}}TOWN_CACHE.set(t.id,result);if(TOWN_CACHE.size>768)TOWN_CACHE.delete(TOWN_CACHE.keys().next().value);return result;}
let townI=NaN,townJ=NaN,townLast=null;function townAt(x,z,pad=0){const i=Math.floor(x/TOWN_CELL),j=Math.floor(z/TOWN_CELL);if(i!==townI||j!==townJ){townI=i;townJ=j;townLast=townCandidate(i,j);}const t=townLast;if(!t||Math.abs(x-t.x)>TOWN_RADIUS+pad||Math.abs(z-t.z)>TOWN_RADIUS+pad)return null;return townSite(t);}
function townClearing(x,z,pad=0){return !!townAt(x,z,pad)||stationClearing(x,z,pad);}
// A neighbouring terrace can overlap a lot. Bound every supporting
// vertex, including those just outside the walls, by the lowest floor.
function foundationHeight(t,x,z,h,step){
 for(const p of t.buildings){
  if(Math.abs(x-t.x-p.x)<=p.sx+step&&Math.abs(z-t.z-p.z)<=p.sz+step)
   h=Math.min(h,p.floor);
 }
 return h;
}
function terraceHeight(x,z,h,paint){const site=outpostAt(x,z);if(site)return stationGrade(site,x,z,h,paint);let t=townAt(x,z);if(!t)return h;let X=x-t.x,Z=z-t.z,best=0,out=h;{let w=1-smooth(6,14,Math.hypot(X,Z));out=lerp(h,t.y,w);}for(let p of t.buildings){let dx=Math.max(0,Math.abs(X-p.x)-p.sx-3),dz=Math.max(0,Math.abs(Z-p.z)-p.sz-3),d=Math.hypot(dx,dz),w=1-smooth(0,10,d);if(w>best){best=w;out=lerp(h,p.floor,w);}}if(paint){
 // Worn earth at foundations and along the approaches to the square.
 const path=(1-smooth(1.6,4.4,Math.abs(Z)))*(1-smooth(55,76,Math.abs(X)));
 const dirt=Math.max(best*.48,path*.72);
 for(let i=0;i<3;i++)paint[i]=lerp(paint[i],[.47,.38,.27][i],dirt);
 }
 return out;}

