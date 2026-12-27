function lmCandidate(i,j){let r=hash(i+27111,j-9287);if(r>.29)return null;return {id:'lm:'+i+','+j,i,j,x:(i+.22+.56*hash(i+1917,j+857))*LM_CELL,z:(j+.22+.56*hash(i-1239,j+738))*LM_CELL};}
function lmSite(c){if(lumenRange(c.x,c.z)<4000)return null;if(landmarkCache.has(c.id))return landmarkCache.get(c.id);let special=extremeSite(c.i,c.j);if(special){let x=special.x,z=special.z,y=ground(x,z);if(y>5&&dryFootprint(x,z,5)&&!townClearing(x,z,110))return cachePut(landmarkCache,c.id,{...c,x,z,y,kind:special.kind,name:LM_NAMES[special.kind],score:0,rare:true},512);}
let choice=hash(c.i+192,c.j-36);if(choice>.54&&choice<.71){let i=Math.floor(c.x/hydroGrid),j=Math.floor(c.z/hydroGrid);for(let q=0;q<25;q++){let dx=(q%5)-2,dz=Math.floor(q/5)-2,e=hydroEdge(i+dx,j+dz);if(!e||e.grade<.12||e.y-e.end<45)continue;for(let sign of [-1,1]){let x=e.x+e.dx*.45-e.dz/e.L*(riverBend(e,.45)+sign*(e.width*3+6)),z=e.z+e.dz*.45+e.dx/e.L*(riverBend(e,.45)+sign*(e.width*3+6)),h=ground(x,z);if(h>5&&dryFootprint(x,z,5)&&!townClearing(x,z,110)&&Math.abs(ground(x+4,z)-h)<3&&Math.abs(ground(x,z+4)-h)<3)return cachePut(landmarkCache,c.id,{...c,x,z,y:h,kind:'falls',name:LM_NAMES.falls,score:0,rare:true,edge:e},512);}}}
let best=null;for(let a=0;a<12;a++){let ang=a*2.39996,d=a===0?0:150+Math.sqrt(a)*240,x=c.x+Math.sin(ang)*d,z=c.z+Math.cos(ang)*d,h=naturalHeight(x,z);if(h<8||h>13000||townClearing(x,z,150)||!dryFootprint(x,z,9))continue;let H=[naturalHeight(x+35,z),naturalHeight(x-35,z),naturalHeight(x,z+35),naturalHeight(x,z-35)],range=Math.max(h,...H)-Math.min(h,...H);if(range>34)continue;let far=[naturalHeight(x+220,z),naturalHeight(x-220,z),naturalHeight(x,z+220),naturalHeight(x,z-220)],relief=Math.max(...far,h)-Math.min(...far,h),k=region(x,z),r=hash(c.i+192,c.j-36);let kind=r<.19?'wreck':r<.38?'temple':r<.54?'observatory':r<.69?'arch':'monolith';if(far.filter(v=>v<0).length>=3&&h<180)kind='island';else if(far.every(v=>v>h+45)&&r>.35)kind='crater';if((kind==='temple'||kind==='observatory'||kind==='wreck')&&range>13)continue;let score=range*.6+(a===0?0:a*2)-Math.min(250,relief)*.025;if(!best||score<best.score)best={...c,x,z,y:ground(x,z),kind,name:LM_NAMES[kind],score,rare:kind==='monolith'||kind==='island'||kind==='crater'};if(best&&score<6)break;}return cachePut(landmarkCache,c.id,best,512);}
function lmDist(s){return Math.hypot(pos[0]-s.x,pos[2]-s.z);}
function scanLandmarks(t){let i=Math.floor(pos[0]/LM_CELL),j=Math.floor(pos[2]/LM_CELL),key=i+','+j+','+0;if(key!==lmKey){lmKey=key;lmQueue=[];lmList=[];let r=2+Math.floor(0/2);for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++){let c=lmCandidate(i+a,j+b);if(!c)continue;if(landmarkCache.has(c.id)){let s=landmarkCache.get(c.id);if(s)lmList.push(s);}else lmQueue.push(c);}lmQueue.sort((a,b)=>lmDist(a)-lmDist(b));}if(lmQueue.length&&t-lmScan>(cfg.quality===0?650:cfg.quality===1?400:260)){lmScan=t;let s=lmSite(lmQueue.shift());if(s)lmList.push(s);}nearLM=null;let range=18000;for(let s of lmList){let d=lmDist(s);if(d<450&&Math.abs(pos[1]-s.y)<1000&&!expedition.sites[s.id]){expedition.sites[s.id]={name:s.name,x:s.x,z:s.z,kind:s.kind,looted:false};dirtyExp();msg('DISCOVERED · '+s.name.toUpperCase());}if(!expedition.sites[s.id]?.looted&&d<range&&(!nearLM||d<lmDist(nearLM)))nearLM=s;}}
function landmarkLoot(completed=false){if(mode!=='walk'||swim)return false;let s=lmList.find(s=>lmDist(s)<4);if(!s)return false;if(expedition.sites[s.id]?.looted)return false;
 if(!completed)return beginCacheMotion([s.x,s.y+.96,s.z],'battery');
 expReward(s);return true;}
function geometryBuilder(arr){const quad=(a,b,c,d,col)=>{tri(arr,a,b,c,col);tri(arr,a,c,d,col);};function block(x,y,z,sx,h,sz,col){let A=[x-sx,y,z-sz],B=[x+sx,y,z-sz],C=[x+sx,y,z+sz],D=[x-sx,y,z+sz],E=[x-sx,y+h,z-sz],F=[x+sx,y+h,z-sz],G=[x+sx,y+h,z+sz],H=[x-sx,y+h,z+sz];quad(A,B,F,E,artShade(col,.8));quad(B,C,G,F,artShade(col,.65));quad(C,D,H,G,artShade(col,.9));quad(D,A,E,H,artShade(col,.76));quad(E,F,G,H,col);}
function column(x,y,z,r,h,r2,col,n=8){for(let i=0;i<n;i++){let a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n,A=[x+r*Math.cos(a),y,z+r*Math.sin(a)],B=[x+r*Math.cos(b),y,z+r*Math.sin(b)],C=[x+r2*Math.cos(b),y+h,z+r2*Math.sin(b)],D=[x+r2*Math.cos(a),y+h,z+r2*Math.sin(a)],cc=artShade(col,.72+.28*(.5+.5*Math.sin(a+1)));quad(A,B,C,D,cc);tri(arr,D,C,[x,y+h,z],col);}}
return {quad,block,column};}
// Individual sites use regional stone plus a restrained deterministic
// weathering palette. Variations leave the landmark collision envelopes intact.
function landmarkArtStyle(s){
 const variant=Math.floor(hash(s.i+194,s.j-182)*4);
 return {variant,stoneTone:[.88,1,1.12,.96][variant],facets:[6,8,7,5][variant],
   metal:[[.44,.54,.54],[.58,.50,.36],[.46,.48,.59],[.58,.62,.54]][variant],
   patina:[[.31,.53,.47],[.68,.45,.24],[.43,.59,.66],[.57,.63,.48]][variant]};
}
function lmGeometry(s){let a=[],{quad,block,column}=geometryBuilder(a),biome=region(s.x,s.z),style=landmarkArtStyle(s),stone=artShade(artMaterial(26,geologyColor(biome,palettes[biome].map(v=>Math.max(.22,v*.55+.20)),.52)),style.stoneTone),dark=[.15,.19,.21],base=(x,z)=>ground(s.x+x,s.z+z);if(s.kind==='temple'){for(let z of [-17,17])for(let x of [-22,-11,11,22]){let y=base(x,z);column(x,y-.7,z,2.1,17,1.65,stone,style.facets);block(x,y+16,z,2.7,1.4,2.7,stone);}for(let x of [-22,22]){let y=base(x,0);for(let k=-1;k<=1;k++)block(x,y-2,k*10,2.5,4+hash(s.i+k,s.j)*7,4,stone);}for(let j=0;j<4;j++){let y=base(0,29);block(0,y-1+j*.5,29+j*2,9-j,1,2,stone);}}
else if(s.kind==='observatory'){let y=base(0,-17);column(0,y-2,-17,11,12,11,stone,16);for(let j=0;j<5;j++){let t=j*Math.PI/10,u=(j+1)*Math.PI/10;for(let i=0;i<16;i++){let a0=i*Math.PI/8,a1=(i+1)*Math.PI/8,P=(t,a)=>[11*Math.cos(t)*Math.cos(a),y+10+11*Math.sin(t),-17+11*Math.cos(t)*Math.sin(a)];quad(P(t,a0),P(t,a1),P(u,a1),P(u,a0),(i+style.variant*3)%16>=3&&(i+style.variant*3)%16<=5?artMaterial(24,dark):artMaterial(32,artShade(style.metal,i%2?1.10:.92)));}}for(let x of [-13,13])column(x,base(x,13),13,1,8,1.4,stone);}
else if(s.kind==='wreck'){let wreck=buildRelicShip(['stock','summit','cliff','water'][Math.floor(hash(s.i,s.j)*4)]),angle=hash(s.i+99,s.j)*6.28,cs=Math.cos(angle),sn=Math.sin(angle);let y=base(0,-14)+1;for(let i=0;i<wreck.length;i+=6){let x=wreck[i],z=wreck[i+2];a.push(x*cs+z*sn,y+wreck[i+1]+x*.15,-14+z*cs-x*sn,...artTint(wreck.slice(i+3,i+6),.58,.56,.50));}for(let j=0;j<8;j++){let x=12*Math.sin(j*2.4),z=12*Math.cos(j*2.4)-14;block(x,base(x,z)-.3,z,1+hash(j,s.i) ,.5,.7,artMaterial(30,dark));}}
else if(s.kind==='arch'){let y=Math.max(base(-19,-17),base(19,-17));let rings=[];for(let i=0;i<=12;i++){let t=i*Math.PI/12,x=-19*Math.cos(t),h=y+27*Math.sin(t),r=3.5+hash(i+s.i,s.j)*1.7;let pts=[];for(let j=0;j<8;j++){let q=j*Math.PI/4;pts.push([x+Math.cos(t)*Math.cos(q)*r,h-Math.sin(t)*Math.cos(q)*r,-17+Math.sin(q)*r*(.80+.08*style.variant)]);}rings.push(pts);}for(let i=0;i<12;i++)for(let j=0;j<8;j++)quad(rings[i][j],rings[i][(j+1)%8],rings[i+1][(j+1)%8],rings[i+1][j],artShade(stone,.78+.22*hash(i,j)));for(let x of [-19,19])column(x,base(x,-17)-1,-17,5,Math.max(2,y-base(x,-17)+2),4,stone);}
else if(s.kind==='monolith'){for(let j=0;j<5;j++){let q=j*Math.PI*2/5,x=17*Math.sin(q),z=17*Math.cos(q),y=base(x,z);column(x,y-1,z,2.8,13+j*3,.66,stone,style.facets);column(x,y+12+j*3,z,.66,3,0,style.patina,style.facets);}}
else if(s.kind==='crater'||s.kind==='island'||s.kind==='falls'){for(let j=0;j<3;j++){let x=8*Math.sin(j*2.1),z=8*Math.cos(j*2.1),y=base(x,z);column(x,y-.4,z,1.3,3,.6,stone,style.facets);column(x,y+1.85,z,.86,.18,.82,style.patina,style.facets);}}
if(s.kind==='falls'&&s.edge){let e=s.edge;for(let j=0;j<36;j++){let u=.12+j*.021,v=u+.017,nx=-e.dz/e.L,nz=e.dx/e.L,du=riverBend(e,u),dv=riverBend(e,v),px=e.x+e.dx*u+nx*du,pz=e.z+e.dz*u+nz*du,qx=e.x+e.dx*v+nx*dv,qz=e.z+e.dz*v+nz*dv;for(let l=-1;l<=1;l++){let off=l*e.width*.24,ww=e.width*.08,x=px+nx*off,z=pz+nz*off,X=qx+nx*off,Z=qz+nz*off;let a0=hydrology(x,z,naturalHeight(x,z),region(x,z)),b0=hydrology(X,Z,naturalHeight(X,Z),region(X,Z));if(!a0||!b0||a0.depth<.08||b0.depth<.08)continue;let p=[x-s.x+nx*ww,a0.level+.045,z-s.z+nz*ww],q=[x-s.x-nx*ww,a0.level+.045,z-s.z-nz*ww],r=[X-s.x-nx*ww,b0.level+.045,Z-s.z-nz*ww],t=[X-s.x+nx*ww,b0.level+.045,Z-s.z+nz*ww];quad(p,q,r,t,[.77,.87,.88]);}}}
// The survey terminal is accessible outside every structure, including the wreck.
const trim=artMaterial(s.kind==="observatory"||s.kind==="wreck"?30:26,style.patina),light=[.43,.82,.865];
 if(s.kind==='temple'){
  for(let x of [-22,-11,11,22])for(let z of [-17,17]){
   let y=base(x,z);
   column(x,y-.32,z,2.92,1.45,2.65,dark);
   for(let j=0;j<3;j++)column(x,y+13.1+j*.93,z,1.88,.29,1.84,trim);
   block(x,y+17.4,z,2.34,.49,2.31,dark);
  }
 }
 if(s.kind==='observatory'){
  const y=base(0,-17);
  column(0,y+9,-17,11.51,1.2,11.51,dark,24);
  column(0,y+8.47,-17,11.13,.48,11.13,trim,24);
  for(let i=0;i<20;i++){
   const a=i*Math.PI*.1;
   column(10.94*Math.cos(a),y,-17+10.94*Math.sin(a),.34,8.4,.23,artMaterial(30,style.metal),5);
  }
 }
 if(s.kind==='monolith'){
  for(let j=0;j<5;j++){
   let q=j*Math.PI*.4,x=17*Math.sin(q),z=17*Math.cos(q);
   for(let n=0;n<3;n++)column(x,base(x,z)+10+3*j+n*.69,z,1.26,.23,1.23,n%2?light:trim,5);
  }
 }
 let y=base(0,0);if(!expedition.sites[s.id]?.looted){for(let d of [-1,1])block(.71*d,y,0,.085,1.17,.64,trim);
 block(0,y+.275,0,.86,.084,.67,light);
 if(s.kind==='wreck'&&!progress.floodlights)lampKit(block,0,y+.94,0);block(0,y-.1,0,.85,.9,.65,artMaterial(32,dark));block(0,y+.8,0,.89,.14,.69,s.rare?[.78,.56,.94]:[.38,.82,.86]);}let m=mesh(a);m.x0=s.x;m.z0=s.z;m.local=true;return m;}
function landmarkRenderKey(id,tag){return siteMeshKey('landmark',id,tag);}
function drawLandmarks(t,grounded){
 const visible=lmList.filter(s=>lmDist(s)<(grounded?2400:10000)).sort((a,b)=>lmDist(a)-lmDist(b)).slice(0,4),keep=new Set();
 for(const s of visible){
  keep.add(s.id);const tag=!!expedition.sites[s.id]?.looted+':'+!!progress.floodlights;
  let entry=landmarkMeshes.get(s.id);
  if(!entry||entry.tag!==tag){
   const m=takeSiteMesh(landmarkRenderKey(s.id,tag))||lmGeometry(s);
   if(entry)parkSiteMesh(landmarkRenderKey(s.id,entry.tag),entry.mesh);
   entry={tag,mesh:m};landmarkMeshes.set(s.id,entry);
  }
  draw(entry.mesh);
 }
 for(const [id,entry] of landmarkMeshes)if(!keep.has(id)){
  parkSiteMesh(landmarkRenderKey(id,entry.tag),entry.mesh);landmarkMeshes.delete(id);
 }
}
function landmarkFlightObstacle(x,y,z){for(let s of lmList){let X=x-s.x,Z=z-s.z;if(Math.abs(X)>45||Math.abs(Z)>45||y>s.y+60)continue;if(s.kind==='observatory'&&Math.hypot(X,Z+17)<15&&y<ground(x,z)+27)return true;if(s.kind==='temple'&&y<ground(x,z)+22){for(let a of [-22,-11,11,22])for(let b of [-17,17])if(Math.hypot(X-a,Z-b)<6)return true;}if(s.kind==='wreck'&&Math.hypot(X,Z+14)<16&&y<ground(x,z)+7)return true;if(s.kind==='monolith')for(let j=0;j<5;j++){let q=j*Math.PI*2/5,xx=17*Math.sin(q),zz=17*Math.cos(q);if(Math.hypot(X-xx,Z-zz)<7&&y<ground(s.x+xx,s.z+zz)+18+j*3)return true;}if(s.kind==='arch'&&Math.abs(Z+17)<8&&Math.abs(X)<24){let archY=Math.max(ground(s.x-19,s.z-17),ground(s.x+19,s.z-17))+27*Math.sqrt(Math.max(0,1-(X/19)**2));if(Math.abs(y-archY)<8)return true;}}return false;}
function landmarkBlocked(x,z,bottom=-Infinity){for(let s of lmList){if(bottom>s.y+60)continue;let X=x-s.x,Z=z-s.z;if(Math.abs(X)>40||Math.abs(Z)>40)continue;const circle=(a,b,r)=>Math.hypot(X-a,Z-b)<r+.32,box=(a,b,rx,rz)=>Math.abs(X-a)<rx+.32&&Math.abs(Z-b)<rz+.32;if(s.kind==='observatory'&&(circle(0,-17,11)||circle(-13,13,1.4)||circle(13,13,1.4)))return true;if(s.kind==='temple'){for(let a of [-22,-11,11,22])for(let b of [-17,17])if(circle(a,b,2.1))return true;for(let a of [-22,22])for(let b of [-10,0,10])if(box(a,b,2.5,4))return true;}if(s.kind==='arch'&&(circle(-19,-17,5)||circle(19,-17,5)))return true;if(s.kind==='wreck'){let angle=hash(s.i+99,s.j)*6.28,cs=Math.cos(angle),sn=Math.sin(angle),u=X*cs-(Z+14)*sn,v=X*sn+(Z+14)*cs;if(Math.abs(u)<3.2&&Math.abs(v)<13||Math.abs(u)<10&&v<-1&&v>-8)return true;for(let j=0;j<8;j++)if(box(12*Math.sin(j*2.4),12*Math.cos(j*2.4)-14,1+hash(j,s.i),.7))return true;}if(s.kind==='monolith')for(let j=0;j<5;j++){let q=j*Math.PI*2/5;if(circle(17*Math.sin(q),17*Math.cos(q),2.8))return true;}if(['crater','island','falls'].includes(s.kind))for(let j=0;j<3;j++)if(circle(8*Math.sin(j*2.1),8*Math.cos(j*2.1),1.3))return true;if(bottom<s.y+1.5&&!expedition.sites[s.id]?.looted&&box(0,0,.89,.69))return true;}return false;}
// Dynamic celestial light and regional weather. World clock advances only while exploring.
let lastAtlasTrim=-Infinity;
