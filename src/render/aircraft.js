// The six relic airframes share an attachment envelope (gear, cargo and
// survey hardware), but are individually designed, not just recoloured.
// All geometry uses the existing position/colour format and one cached draw.
const relicAirframes={
 stock:{
  paint:[.82,.83,.78],trim:[.11,.15,.19],stripe:[.84,.29,.11],glass:[.09,.26,.34],
  body:[[12,0,.035,.035],[10.4,0,.50,.29],[7.4,0,1.13,.69],[4.2,-.02,1.88,.94],[.8,-.06,2.24,1.02],[-3.6,-.04,2.16,.96],[-6.3,.02,1.65,.80],[-8.8,.04,.65,.40]],
  canopy:[[6.3,.64,.06,.06],[4.9,.83,.63,.38],[2.2,1.02,1.00,.66],[-.5,1.02,1.04,.64],[-2.5,.82,.66,.38],[-3.9,.53,.08,.07]],
  wing:[[1.25,5.2,-7.9,.03,.75],[3.1,3.9,-8.3,.08,.64],[5.5,.4,-7.9,.20,.35],[7.7,-2.6,-7.3,.34,.18],[8.6,-4,-6.9,.48,.10],[9.0,-4.7,-6.25,.84,.065]],
  fins:[[2.8,-4.2,-8.9,.25],[3.32,-6.15,-8.7,1.45],[3.65,-6.9,-8.5,2.40]],eng:3.0,engineR:1.02,engineFront:-1.3
 },
 summit:{
  paint:[.72,.83,.88],trim:[.14,.25,.33],stripe:[.27,.65,.79],glass:[.07,.23,.37],
  body:[[14,0,.04,.04],[11.1,0,.49,.27],[7.4,0,.95,.55],[3.9,0,1.37,.84],[0,0,1.54,.98],[-3.5,0,1.42,.87],[-6.1,.08,1.18,.65],[-9,.1,.48,.28]],
  canopy:[[7,.47,.05,.05],[5.4,.67,.47,.36],[2.2,.94,.75,.60],[-.5,1,.81,.60],[-3.2,.70,.40,.25],[-4.2,.55,.05,.05]],
  wing:[[.95,4.5,-7.7,-.01,.69],[2.8,3.7,-8.25,.02,.54],[4.7,.6,-7.9,.62,.33],[7.4,-2.4,-8.3,1.28,.22],[9.8,-5.1,-8.4,1.65,.12],[11,-6.45,-7.8,1.92,.06]],
  fins:[[3.1,-4.8,-8.7,.42],[3.6,-6.5,-8.5,1.85],[4.0,-7.0,-8.25,2.78]],eng:3.1,engineR:.91,engineFront:-1.6
 },
 oasis:{
  paint:[.80,.64,.36],trim:[.23,.19,.15],stripe:[.95,.83,.50],glass:[.14,.27,.29],
  body:[[11.2,0,.08,.07],[9.6,0,.85,.48],[6.3,0,1.59,.78],[2.7,0,2.12,1.07],[-1.5,-.05,2.28,1.10],[-4.9,0,2.00,.88],[-7,.05,1.42,.68],[-9,.08,.65,.39]],
  canopy:[[6.8,.6,.12,.08],[5.35,.84,.91,.48],[2.9,1.13,1.23,.58],[-.3,1.12,1.18,.57],[-2.5,.9,.70,.32],[-3.4,.67,.11,.08]],
  wing:[[1.35,6.9,-8.1,-.05,.83],[3.5,5.8,-8.4,0,.69],[5.7,3.3,-8.5,.03,.45],[8.4,.6,-7.0,.11,.25],[10.5,-1.3,-4.8,.30,.13],[11,-2.35,-3.7,.5,.07]],
  fins:[[2.9,-3.9,-8.8,.28],[3.25,-5.1,-8.6,1.18],[3.4,-6.5,-8.25,1.75]],eng:3.5,engineR:1.14,engineFront:1.0,secondary:{span:6.1,y:.16,r:.72,front:2.15,back:-7.15}
 },
 cliff:{
  paint:[.24,.28,.32],trim:[.09,.12,.14],stripe:[.73,.31,.26],glass:[.10,.23,.30],
  body:[[10.5,0,.13,.12],[9.1,0,1.03,.63],[6.2,0,1.82,.84],[3.1,-.02,2.46,1.05],[-1.8,-.06,2.48,1.11],[-5.5,0,2.19,.91],[-7.3,.02,1.6,.66],[-9,.05,.71,.39]],
  canopy:[[6.1,.55,.09,.07],[4.65,.82,.80,.41],[2.6,1.08,1.09,.55],[-.8,1.08,1.08,.54],[-2.3,.82,.68,.35],[-3.3,.62,.09,.07]],
  wing:[[1.4,6.3,-7.9,-.04,.86],[3.2,4.6,-8.9,.02,.70],[5.0,2.7,-8.5,.1,.46],[7.3,-.1,-7.2,.12,.27],[9.1,-3.9,-6.6,.17,.16],[9.3,-4.5,-6.1,.22,.09]],
  fins:[[3.0,-4.0,-8.8,.35],[3.3,-5.3,-8.5,1.55],[3.35,-6.05,-8.1,2.65]],eng:3.1,engineR:1.13,engineFront:-.4
 },
 water:{
  paint:[.25,.52,.47],trim:[.09,.23,.24],stripe:[.63,.88,.74],glass:[.07,.25,.29],
  body:[[12.1,0,.04,.04],[10.5,0,.62,.30],[7.1,0,1.30,.61],[3.6,0,1.83,.86],[0,0,1.98,1.02],[-4.2,0,1.78,.89],[-6.6,0,1.35,.66],[-9,.05,.58,.36]],
  canopy:[[6.65,.56,.05,.05],[5.3,.8,.63,.42],[2.5,1.04,.96,.65],[-.3,1.05,.99,.65],[-2.4,.80,.64,.31],[-3.7,.54,.06,.05]],
  wing:[[1.2,3.9,-7.5,0,.69],[3.2,6.0,-7.9,.03,.53],[5.2,6.9,-5.8,.27,.38],[7.5,5.5,-4.8,.52,.24],[9.5,1.3,-4.9,.62,.13],[11,-3.9,-5.9,.75,.07]],
  fins:[[3.1,-4.9,-8.8,.29],[3.9,-6.5,-8.6,1.20],[4.45,-7.4,-8.35,1.85]],eng:3.2,engineR:.97,engineFront:-.5
 },
 mesa:{
  paint:[.49,.42,.64],trim:[.18,.16,.26],stripe:[.85,.72,.44],glass:[.12,.23,.36],
  body:[[13.2,0,.04,.04],[11.1,0,.50,.32],[7.6,0,1.07,.58],[3.8,0,1.57,.81],[0,0,1.77,.99],[-4.1,0,1.66,.83],[-6.7,.07,1.29,.67],[-9,.08,.58,.32]],
  canopy:[[6.7,.53,.05,.05],[5.25,.75,.57,.43],[2.7,1.02,.83,.66],[-.2,.98,.88,.61],[-2.8,.72,.46,.29],[-3.9,.53,.06,.05]],
  wing:[[1.0,4.1,-7.9,0,.65],[3.0,2.1,-8.9,.04,.54],[5.9,-.4,-9.0,.25,.35],[8.4,-1.2,-8.85,.48,.24],[10.6,-2.5,-8.1,.82,.13],[11,-3.3,-7.4,1.12,.07]],
  fins:[[3.2,-4.0,-8.7,.42],[4.25,-5.7,-8.75,1.72],[4.9,-7.1,-8.35,2.5]],eng:3.0,engineR:1.0,engineFront:-1.0,secondary:{span:7.35,y:.44,r:.66,front:-1.75,back:-8.10},
  canards:[[.9,8.7,4.5,.06,.27],[2.15,7.7,4.9,.14,.18],[3.65,6.05,5.1,.32,.07]]
 }
};

const relicExhaustLayout=Object.fromEntries(Object.entries(relicAirframes).map(([k,s])=>[k,
 [-1,1].flatMap(side=>[{x:side*s.eng,y:.05,r:s.engineR,front:s.engineFront,back:-9.48},
 ...(s.secondary?[{...s.secondary,x:side*s.secondary.span}]:[])])
]));
function relicShipExhausts(k){return Object.prototype.hasOwnProperty.call(relicExhaustLayout,k)?relicExhaustLayout[k]:relicExhaustLayout.stock;}
function selectedRelicAirframe(){
 let k=progress.skin;
 return Object.prototype.hasOwnProperty.call(SKINS,k)&&(k==='stock'||progress.unlimited&&progress.cosmetics[k])?k:'stock';
}

function buildRelicShip(k){
 const a=[],s=Object.prototype.hasOwnProperty.call(relicAirframes,k)?relicAirframes[k]:relicAirframes.stock;
 const {paint,trim,stripe,glass}=s;
 const titanium=[.40,.44,.47],cavity=[.038,.055,.065],light=norm([-.43,1,.32]),cool=[.13,.61,.81];
 const scale=(c,v)=>c.map(x=>x*v);
 const blend=(c,d,t)=>c.map((x,i)=>x+(d[i]-x)*t);
 const shade=(c,n)=>scale(c,.57+.43*Math.max(0,dot(n,light))+.085*Math.max(0,-n[1]));
 const finish=(c,tag)=>tag&&c[1]<=1&&c[2]<=1.35?artMaterial(tag,c):c;
 function face(p,q,r,c,normal,tag=32){
  const raw=cross(sub(q,p),sub(r,p));if(Math.hypot(...raw)<1e-7)return;
  const n=normal||norm(raw);
  tri(a,p,q,r,finish(shade(c,n),tag));
 }
 function quad(p,q,r,t,c,normal,tag=32){face(p,q,r,c,normal,tag);face(p,r,t,c,normal,tag);}
 function smoothQuad(p,q,r,t,colors){
  for(const i of [0,1,2,0,2,3])a.push(...[p,q,r,t][i],...colors[i]);
 }
 // Elliptical longitudinal lofts. Smooth colour gradients follow the radial
 // surface rather than diagonally shading each triangle as a separate panel.
 function loft(x,rings,n,material,cap=true,tag=32){
  const points=rings.map(([z,y,rx,ry])=>Array.from({length:n},(_,i)=>[x+rx*Math.cos(i*2*Math.PI/n),y+ry*Math.sin(i*2*Math.PI/n),z]));
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){
   const l=(i+1)%n,t=(i+.5)*2*Math.PI/n,c=material(j,t);
   const sw=(rings[j+1][0]-rings[j][0]),rx=(rings[j][2]+rings[j+1][2])*.5,ry=(rings[j][3]+rings[j+1][3])*.5;
   const nrm=i=>{const w=i*2*Math.PI/n;return norm([Math.cos(w)*ry,Math.sin(w)*rx,((rings[j][2]-rings[j+1][2])*ry*Math.cos(w)**2+(rings[j][3]-rings[j+1][3])*rx*Math.sin(w)**2)/sw]);};
   const emissive=c[1]>1&&c[2]>1.35;
   const id=typeof tag==="function"?tag(j,t):tag;
   const c0=emissive?c:finish(shade(c,nrm(i)),id),c1=emissive?c:finish(shade(c,nrm(l)),id);
   smoothQuad(points[j][i],points[j][l],points[j+1][l],points[j+1][i],[c0,c1,c1,c0]);
  }
  if(cap)for(const j of [0,rings.length-1])for(let i=0;i<n;i++){
   const row=j===0?0:j-1,t=(i+.5)*2*Math.PI/n,c=material(row,t);
   face(points[j][i],points[j][(i+1)%n],[x,rings[j][1],rings[j][0]],c,[0,0,j===0?1:-1],typeof tag==="function"?tag(row,t):tag);
  }
 }
 // Body: belly protection, a nose stripe and a dark rear service collar.
 loft(0,s.body,k==='cliff'?12:18,(j,t)=>{
  if(Math.sin(t)<-.42)return blend(trim,paint,.2);
  if(j===s.body.length-2)return blend(paint,trim,.55);
  if(j===1&&Math.sin(t)>.63)return blend(paint,stripe,.64);
  return paint;
 });
 // The canopy sits into the fuselage; separate dark seals and a narrow
 // framed divide create a recognisable cockpit, not an unrelated glass blob.
 const canopy=s.canopy.slice();const mid=canopy[2],aft=canopy[3];
 const at=t=>mid.map((v,i)=>v+(aft[i]-v)*t);
 canopy.splice(3,0,at(.45),at(.49));
 loft(0,canopy,18,(j,t)=>{
  if(j===0||j===3||j===canopy.length-2||Math.sin(t)<.10)return trim;
  const h=Math.max(0,Math.sin(t));
  return blend(glass,[.42,.58,.63],h*h*.57);
 },true,(j,t)=>j===0||j===3||j===canopy.length-2||Math.sin(t)<.10?30:24);
 // Sculpted wing sections with a curved leading edge and a tapered
 // trailing edge. Section colour breaks also define the control surfaces.
 const chord=[0,.065,.20,.48,.73,.76,.93,1];
 const foil=[0,.45,.86,1,.56,.50,.15,0];
 function wing(sections,side,canard=false){
  const p=(row,i,top)=>{const [x,lead,trail,y,thick]=row;return [side*x,y+foil[i]*thick*(top?.55:-.45),lead+(trail-lead)*chord[i]];};
  const panel=(j,i,top)=>{
   if(!top)return blend(trim,paint,.40);
   if(i===4)return blend(trim,paint,.17); // control surface hinge
   if(i>=5)return j===0?blend(paint,trim,.37):blend(paint,trim,.20);
   if(j===sections.length-2)return i<2?stripe:trim;
   if(j===sections.length-3&&i<3&&!canard)return blend(paint,stripe,.72);
   if(i===0)return blend(paint,titanium,.38);
   return paint;
  };
  for(let j=0;j<sections.length-1;j++)for(let i=0;i<chord.length-1;i++)for(const top of [true,false]){
   const A=p(sections[j],i,top),B=p(sections[j+1],i,top),C=p(sections[j+1],i+1,top),D=p(sections[j],i+1,top);
   let n=norm(cross(sub(B,A),sub(D,A)));if(n[1]*(top?1:-1)<0)n=n.map(v=>-v);
   quad(A,B,C,D,panel(j,i,top),n);
  }
  for(const row of [sections[0],sections.at(-1)])for(let i=0;i<chord.length-1;i++)quad(p(row,i,true),p(row,i+1,true),p(row,i+1,false),p(row,i,false),row===sections[0]?trim:stripe,[side*(row===sections[0]?-1:1),0,0]);
 }
 // Airfoil-section stabilizers; each variant has its own rake and height.
 function fin(side){
  const p=(row,i,face)=>{const [x,lead,trail,y]=row;return [side*(x+face*foil[i]*.20*(row===s.fins.at(-1)?.36:1)),y,lead+(trail-lead)*chord[i]];};
  for(let j=0;j<s.fins.length-1;j++)for(let i=0;i<chord.length-1;i++)for(const sideFace of [-1,1]){
   const A=p(s.fins[j],i,sideFace),B=p(s.fins[j+1],i,sideFace),C=p(s.fins[j+1],i+1,sideFace),D=p(s.fins[j],i+1,sideFace);
   const n=norm(cross(sub(B,A),sub(D,A))),out=n[0]*side*sideFace<0?n.map(v=>-v):n;
   quad(A,B,C,D,i>=4?trim:j===1?stripe:paint,out);
  }
  const top=s.fins.at(-1);
  for(let i=0;i<chord.length-1;i++)quad(p(top,i,-1),p(top,i,1),p(top,i+1,1),p(top,i+1,-1),stripe,[0,1,0]);
 }
 // Engine throats remain at the established halo coordinates. The external
 // shrouds have metallic lips, recessed intake/exit cavities, and hot cores.
 function engine({x,y,r:R,front,back}){
  const n=R<.8?12:18,ring=(z,rx,ry)=>[z,y,rx*R,ry*R],z=t=>front+(back-front)*t;
  const rings=[ring(front,.70,.58),ring(z(.025),.80,.69),ring(z(.14),.97,.82),ring(z(.43),1,.85),ring(z(.77),1.02,.86),ring(z(.88),.98,.82),ring(z(.96),.88,.7),ring(back,.80,.63)];
  loft(x,rings,n,(j,t)=>j===0||j===6?titanium:j>=4?trim:Math.sin(t)>.45?blend(paint,trim,.23):trim,false,30);
  // Front inset, dark center and bevel. No capped glowing front disks.
  loft(x,[ring(front,.70,.58),ring(z(.025),.54,.44),ring(z(.075),.42,.33)],n,j=>j===0?titanium:cavity,false,30);
  loft(x,[ring(z(.075),.42,.33),ring(z(.077),.02,.02)],n,()=>cavity,false,30);
  // A short stepped metallic exhaust rather than a solid cyan tube.
  loft(x,[ring(back,.80,.63),ring(back-.012,.64,.48),ring(z(.955),.51,.37),ring(z(.94),.38,.27)],n,j=>j===0?titanium:j===1?cavity:cool,false,30);
  loft(x,[ring(z(.94),.38,.27),ring(z(.938),.035,.035)],n,()=>[.68,1.28,1.60],false,30);
 }
 // Keep the shared landing struts connected under the sculpted wing roots,
 // and put small coloured navigation lamps on the actual wing tips.
 for(const side of [-1,1]){
  wing(s.wing,side);
  if(s.canards)wing(s.canards,side,true);
  fin(side);
  loft(side*2.3,[[-2.05,-.035,.10,.08],[-3.2,-.11,.45,.29],[-4.6,-.16,.46,.30],[-5.55,-.03,.15,.15]],10,j=>j===1?trim:blend(paint,trim,.4));
  const [x,lead,trail,y]=s.wing.at(-1),center=(lead+trail)*.5,lamp=side<0?[.86,.13,.085]:[.10,.78,.36];
  loft(side*(x-.09),[[center+.30,y,.025,.025],[center+.18,y,.135,.095],[center-.14,y,.135,.095],[center-.30,y,.02,.02]],8,j=>j===1?lamp:trim,true,0);
 }
 // Downward hover emitters match the landing plume origins on every skin.
 for(const x of [-.82,.82])for(const z of [-2.5,-5.1]){
  const ring=(radius,y,i)=>[x+radius*Math.cos(i*Math.PI/6),y,z+radius*Math.sin(i*Math.PI/6)];
  for(let i=0;i<12;i++){
   quad(ring(.38,-.76,i),ring(.38,-.76,i+1),ring(.34,-1.01,i+1),ring(.34,-1.01,i),trim,undefined,30);
   quad(ring(.34,-1.01,i),ring(.34,-1.01,i+1),ring(.25,-1.01,i+1),ring(.25,-1.01,i),titanium,[0,-1,0],30);
   face(ring(.25,-1.01,i),ring(.25,-1.01,i+1),[x,-.96,z],cavity,[0,-1,0],30);
  }
 }
 for(const outlet of relicShipExhausts(k))engine(outlet);
 return a;
}
function activeShipMesh(){let k=selectedRelicAirframe(),key=k;if(!skinMeshes.has(key)){if(skinMeshes.size>=12){let [id,m]=skinMeshes.entries().next().value;gl.deleteBuffer(m.b);skinMeshes.delete(id);}skinMeshes.set(key,mesh(buildRelicShip(k)));}return skinMeshes.get(key);}
const landingPlumes=new Map();function landingPlume(stage){let key=stage;if(landingPlumes.has(key))return landingPlumes.get(key);let a=[],L=1.3+stage*1.85;for(let x of [-.82,.82])for(let z of [-2.5,-5.1]){let rings=[[0,.34],[-L*.20,.48],[-L*.58,.31],[-L,.025]];for(let j=0;j<rings.length-1;j++){let [y,r]=rings[j],[y2,r2]=rings[j+1],col=j===0?[.90,.96,1]:j===1?[.60,.78,.95]:[.32,.55,.78];for(let k=0;k<8;k++){let A=k*Math.PI/4,B=(k+1)*Math.PI/4,p=[x+Math.cos(A)*r,-.92+y,z+Math.sin(A)*r],q=[x+Math.cos(B)*r,-.92+y,z+Math.sin(B)*r],v=[x+Math.cos(B)*r2,-.92+y2,z+Math.sin(B)*r2],w=[x+Math.cos(A)*r2,-.92+y2,z+Math.sin(A)*r2];tri(a,p,q,v,col);tri(a,p,v,w,col);}}}let m=mesh(a);landingPlumes.set(key,m);return m;}
function drawLandingThrusters(){if(mode!=="landing"||!landing)return;let l=landing,t=l.t,q=clamp(t/l.brakeTime,0,1),brake=t<l.brakeTime?l.profile.power*easeLanding(0,.23,q)*(1-easeLanding(.55,1,q)):0,hover=.24*easeLanding(.42,.95,q)*(1-easeLanding(l.alignEnd+(l.descent||5)*.70,l.alignEnd+(l.descent||5),t)),level=Math.max(brake,hover);if(level<.02)return;gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.depthMask(false);gl.uniform1f(u.effectAlpha,.07+.30*level);draw(landingPlume(Math.max(0,Math.min(5,Math.round(level*5)))));gl.uniform1f(u.effectAlpha,1);gl.depthMask(true);gl.disable(gl.BLEND);}
let shockMesh=null;
const condensationMeshes=new Map();
function drawWingCondensation(){
 if(mode!=='flight'||photo||cockpit)return;
 const moisture=Math.max(cloudEntry,worldWeather.strength);
 const vapor=moisture*(.09*smooth(215,300,speed)+.084*smooth(1.6,3.5,air.load));
 if(vapor<.015)return;
 const key=selectedRelicAirframe();
 if(!condensationMeshes.has(key)){
  const a=[],rows=relicAirframes[key].wing;
  const point=(side,row,t)=>[side*row[0],row[3]+row[4]*.55+.10,row[1]+(row[2]-row[1])*t];
  for(const side of [-1,1])for(let i=1;i<rows.length-2;i++){
   const A=point(side,rows[i],.28),B=point(side,rows[i+1],.28),C=point(side,rows[i+1],.72),D=point(side,rows[i],.72),co=[.74,.83,.89];
   tri(a,A,B,C,co);tri(a,A,C,D,co);
  }
  condensationMeshes.set(key,mesh(a));
 }
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
 gl.uniform1f(u.effectAlpha,vapor);draw(condensationMeshes.get(key));gl.uniform1f(u.effectAlpha,1);gl.depthMask(true);gl.disable(gl.BLEND);
}
function drawShockCone(){if(mode!=='flight'||shock<=0||photo||cockpit)return;if(!shockMesh){let a=[],n=28;for(let i=0;i<n;i++){let t=i*Math.PI*2/n,q=(i+1)*Math.PI*2/n,A=[Math.cos(t)*1.6,Math.sin(t)*1.6,6],B=[Math.cos(q)*1.6,Math.sin(q)*1.6,6],C=[Math.cos(q)*13,Math.sin(q)*7,-6],D=[Math.cos(t)*13,Math.sin(t)*7,-6],col=[.78,.88,.95];tri(a,A,B,C,col);tri(a,A,C,D,col);}shockMesh=mesh(a);}gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.uniform1f(u.effectAlpha,.085*Math.sin(Math.PI*shock/1.25));draw(shockMesh);gl.uniform1f(u.effectAlpha,1);gl.depthMask(true);gl.disable(gl.BLEND);}
function drawShip(r,vertical,f,camera){gl.uniform3fv(u.shipR,r);gl.uniform3fv(u.shipU,vertical);gl.uniform3fv(u.shipF,f);gl.uniform3fv(u.shipOffset,pos.map((v,i)=>v-camera[i]));gl.uniform1f(u.shipMode,1);draw(activeShipMesh());queueExhaust(r,vertical,f,camera);drawFreight();drawLandingThrusters();drawWingCondensation();drawShockCone();drawSurveyVanes(r,vertical,f);gl.uniform1f(u.shipMode,0)}function clamp(x,a,b){return Math.max(a,Math.min(b,x))}let groundReveal=0;function easeLanding(a,b,t){let q=clamp((t-a)/(b-a),0,1);return q*q*q*(10+q*(-15+6*q));}function brakeIntegral(u){return u-u*u*u+.5*u*u*u*u;}
// The full world-relative approach velocity includes wind. Keep a gentle low-speed
// approach and ramp up the maneuver smoothly rather than switching animations.
function landingProfile(vx,vy,vz){let v=Math.hypot(vx,vy,vz),down=Math.max(0,-vy),energy=clamp(Math.log1p(v/85)/Math.log1p(420/85),0,1),dive=clamp(down/100,0,1);return {time:clamp(.95+3.35*energy+.45*dive,1,4.75),tilt:.045+.39*energy+.06*dive,power:clamp(.16+.75*energy+.09*dive,.16,1),pull:1+4*energy,energy};}function onGround(){return mode==="landed"||mode==="walk";}function groundApproach(){return onGround()||mode==="landing";}// Expedition expansion. All generated content is deterministic; no external assets.
const EXP_KEY='flight.discovery.v2',EXP_CELL=16000;
