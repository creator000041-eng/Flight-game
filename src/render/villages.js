// Visual-only architectural profiles. Identity is seeded by town and lot, so
// roof outline, paint and window rhythm agree between flight and walking.
function townArchitecture(s,p){
 const seed=n=>hash(s.i*173+p.index*97+n*17+11,s.j*137+p.index*53-n*29);
 const type=(p.index+p.district*2+Math.floor(seed(1)*3))%5;
 let colors=[
  {wall:[.67,.60,.45],roof:[.26,.18,.11],trim:[.74,.62,.41],timber:[.26,.17,.10]},
  {wall:[.69,.73,.68],roof:[.21,.37,.39],trim:[.84,.82,.70],timber:[.32,.39,.36]},
  {wall:[.70,.47,.35],roof:[.44,.19,.12],trim:[.83,.67,.44],timber:[.31,.18,.12]},
  {wall:[.51,.55,.58],roof:[.20,.25,.31],trim:[.68,.71,.72],timber:[.27,.30,.32]},
  {wall:[.76,.72,.57],roof:[.33,.39,.25],trim:[.80,.74,.58],timber:[.35,.25,.15]}
 ][type];
 // The opening settlement is a coordinated alpine hamlet: warm timber,
 // mineral plaster and slate/oxidised copper roofs, not random districts.
 if(s.id==='lumen')colors=[
  {wall:[.77,.71,.59],roof:[.16,.23,.25],trim:[.59,.46,.29],timber:[.29,.20,.14]},
  {wall:[.73,.69,.63],roof:[.18,.27,.27],trim:[.66,.57,.40],timber:[.28,.21,.15]},
  {wall:[.64,.52,.40],roof:[.34,.21,.14],trim:[.74,.62,.43],timber:[.28,.19,.12]},
  {wall:[.69,.69,.62],roof:[.16,.23,.27],trim:[.64,.59,.46],timber:[.28,.22,.17]},
  {wall:[.75,.70,.57],roof:[.24,.31,.29],trim:[.70,.59,.40],timber:[.32,.24,.15]}
 ][type];
 return {...colors,type,rise:2.75+seed(2)*1.04,skew:(seed(3)-.5)*.60,transverse:type===1||type===3,hip:.28+seed(4)*.39,wide:type===1||type===4};
}
// Town buffers use local X/Z and absolute Y. Keep the original triangle
// order so visible neighbors can share a draw and footing offsets stay valid.
function extendTownBounds(bounds,arr,x,z,start=0,end=arr.length){
 for(let i=start;i<end;i+=6){
  const a=x+Math.fround(arr[i]),b=Math.fround(arr[i+1]),c=z+Math.fround(arr[i+2]);
  if(a<bounds[0])bounds[0]=a;
  if(b<bounds[1])bounds[1]=b;
  if(c<bounds[2])bounds[2]=c;
  if(a>bounds[3])bounds[3]=a;
  if(b>bounds[4])bounds[4]=b;
  if(c>bounds[5])bounds[5]=c;
 }
 return bounds;
}
function townBounds(arr,x,z,start,end){
 return extendTownBounds([Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity],arr,x,z,start,end);
}
function townGeometry(s,grounded){let arr=[],X=s.x,Z=s.z,shade=artShade;
 // Record the actual footing cells sampled by this mesh, including paths,
 // props, exterior cache and foundations. 60 m cells align with all nine
 // terrain sizes; one selected leaf covers every point within a cell.
 const starts=[];
 const cells=grounded?new Map():null,patches=[];
 // Record the existing emitters only for height-dependent ranges. Keep
 // their original ordering and exact floating point computations. Static
 // walls above grade, roofs, stairs and furniture never need re-emitting.
 const footing=(emit)=>{
  const start=arr.length;emit();
  if(!grounded||arr.length===start)return;
  const count=arr.length-start;
  patches.push({start,count,values:new Float32Array(arr.slice(start)),
   rebuild:()=>{
    arr=[];
    try{emit();return new Float32Array(arr);}finally{arr=null;}
   }});
 };

 const surface=(x,z)=>{
  const i=Math.floor(x/60),j=Math.floor(z/60),key=i+','+j;
  if(!cells.has(key)){
   const keys=[];for(let size=60;size<=15360;size*=2)keys.push(Math.floor(i*60/size)+','+Math.floor(j*60/size)+','+size);
   cells.set(key,keys);
  }
  return walkGround(x,z);
 };
 const at=(x,z)=>grounded?surface(X+x,Z+z):ground(X+x,Z+z);
function quad(a,b,c,d,col){tri(arr,a,b,c,col);tri(arr,a,c,d,col)}function block(x,y,z,sx,h,sz,col){meshBlock(arr,x,y,z,sx,h,sz,col,.82,.68);}
let biome=region(X,Z),palette=palettes[biome],walls=[[.58,.55,.49],[.68,.65,.58],[.46,.47,.44],[.64,.51,.40]],roof=[.20,.25,.27];for(let p of s.buildings){
 if(grounded)starts.push(arr.length);
 let {x,z,sx,sz,h,side}=p,y=p.floor,base=y;const baseAt=()=>{let b=y;for(let dx of [-sx,sx])for(let dz of [-sz,sz])b=Math.min(b,at(x+dx,z+dz));return b;};if(!grounded)base=baseAt();let style=p.trimType;const architecture=townArchitecture(s,p);
 if(grounded){
  // Timber sill, copper drip cap and paired supports at each open doorway.
  const face=z-side*(sz+.15),beam=artMaterial(46,[.29,.195,.13]);
  for(const k of [-1,1]){
   block(x+k*2.88,y,face,.15,4.25,.22,beam);
   block(x+k*2.88,y+3.8,face-side*.32,.19,.22,.57,beam);
  }
  block(x,y+4.12,face-side*.37,3.28,.16,.76,artMaterial(16,architecture.roof));
  if(architecture.type===0||architecture.type===2){
    const a=[x-3.28,y+4.28,face-side*1.08],b=[x+3.28,y+4.28,face-side*1.08],c=[x,y+4.78,face-side*1.08];
    const r=[x,y+4.78,face];
    tri(arr,a,b,c,artMaterial(architecture.type===1||architecture.type===3?48:46,architecture.trim));
    quad([x-3.28,y+4.28,face],a,c,r,artMaterial(16,architecture.roof));
    quad(r,c,b,[x+3.28,y+4.28,face],artMaterial(16,architecture.roof));
  }
  block(x,y+4.05,face-side*1.1,3.31,.13,.055,artMaterial(46,[.56,.35,.17]));
 }
roof=[[.13,.245,.293],[.64,.228,.13],[.15,.345,.325]][style];
 const accent=[[.146,.29,.239],[.63,.255,.143],[.68,.55,.39],[.18,.24,.31],[.33,.48,.44]][p.district];
 roof=roof.map((a,i)=>a*.28+accent[i]*.72);
 if(s.id==='lumen')roof=p.index===0||p.index===4?[.32,.20,.13]:[.16,.24,.26];
 roof=artMaterial(16,roof.map((v,i)=>v*.57+architecture.roof[i]*.43));
let color=walls[Math.floor(hash(s.i+p.index*113,s.j+97)*walls.length)];const plaster=[[.46,.335,.235],[.85,.687,.51],[.82,.78,.67],[.51,.56,.59],[.56,.36,.235]][p.district];
 const localPlaster=geologyColor(biome,plaster,.23);
 const localWall=s.id==='lumen'?(p.index%3===0?[.78,.72,.61]:[.71,.64,.52]):color.map((v,i)=>v*.20+localPlaster[i]*.64+palette[i]*.16);color=artMaterial(14,localWall.map((v,i)=>v*.68+architecture.wall[i]*.32));if(!grounded){block(x,base-3,z,sx,h+y-base+3,sz,color);}else{let floor=houseFloor(s,p),top=y+h,front=z-side*(sz-.19),back=z+side*(sz-.19),opening=doorHalf+.31,half=(sx-.38-opening)/2;
 footing(()=>{const bottom=Math.min(baseAt(),p.floor)-3,wh=top-bottom;
  block(x-sx+.19,bottom,z,.19,wh,sz,color);block(x+sx-.19,bottom,z,.19,wh,sz,color);block(x,bottom,back,sx-.38,wh,.19,color);
  for(let d of [-1,1])block(x+d*(opening+half),bottom,front,half,wh,.19,color);
 });
 block(x,y+4.1,front,opening,top-y-4.1,.19,color);block(x,floor-.40,z,sx-.19,.40,sz-.19,artMaterial(18,[.32,.29,.25]));block(x-sx+1.1,floor,z,.55,1.15,1.8,artMaterial(18,[.33,.25,.17]));block(x+sx-1.2,floor,z,.65,.72,1.25,artMaterial(18,[.38,.31,.23]));}let top=y+h,A=[x-sx-.6,top,z-sz-.6],B=[x+sx+.6,top,z-sz-.6],C=[x+sx+.6,top,z+sz+.6],D=[x-sx-.6,top,z+sz+.6];const timber=artMaterial(46,architecture.timber),trim=artMaterial(architecture.type===1||architecture.type===3?48:46,architecture.trim),windowColor=artMaterial(24,p.index%2?[.91,4.,.36]:[.27,.44,.5]);
if(p.roofKind===0){
 // A mix of broad side gables, cross-facing gables and asymmetric
 // saltbox rooflines. Every apex remains under the original roof envelope.
 if(architecture.transverse){
  const xx=x+architecture.skew*sx,E=[xx,top+architecture.rise,z-sz-.6],F=[xx,top+architecture.rise,z+sz+.6];
  quad(A,E,F,D,roof);quad(E,B,C,F,shade(roof,.8));tri(arr,A,B,E,color);tri(arr,D,F,C,shade(color,.84));
  block(xx,top+architecture.rise-.07,z,.24,.20,sz+.66,timber);
 }else{
  const zz=z+architecture.skew*sz,E=[x-sx-.6,top+architecture.rise,zz],F=[x+sx+.6,top+architecture.rise,zz];
  quad(A,B,F,E,roof);quad(E,F,C,D,shade(roof,.8));tri(arr,A,E,D,shade(color,.76));tri(arr,B,C,F,shade(color,.84));
  block(x,top+architecture.rise-.07,zz,sx+.66,.20,.24,timber);
 }
}else if(p.roofKind===1){
 const rise=architecture.rise*.88;
 if(architecture.transverse){
  const i=[x,top+rise,z-sz*architecture.hip],j=[x,top+rise,z+sz*architecture.hip];
  quad(A,i,j,D,roof);quad(B,C,j,i,shade(roof,.75));tri(arr,A,B,i,shade(roof,.82));tri(arr,D,j,C,shade(roof,.93));
  block(x,top+rise-.06,z,.17,.17,sz*architecture.hip,trim);
 }else{
  const i=[x-sx*architecture.hip,top+rise,z],j=[x+sx*architecture.hip,top+rise,z];
  quad(A,B,j,i,roof);quad(i,j,C,D,shade(roof,.75));tri(arr,A,i,D,shade(roof,.68));tri(arr,B,C,j,shade(roof,.93));
  block(x,top+rise-.06,z,sx*architecture.hip,.17,.17,trim);
 }
}else if(architecture.type===1||architecture.type===3){
 // Low shed-roof variants make the flat-roof districts less repetitive.
 const slope=architecture.type===1?1.60:2.08;
 const P=[A[0],top+slope,A[2]],Q=[B[0],top+slope,B[2]];
 quad(P,Q,C,D,roof);quad(A,B,Q,P,shade(color,.87));tri(arr,A,P,D,color);tri(arr,B,C,Q,shade(color,.84));
 block(x,top+slope-.1,z-sz-.6,sx+.64,.14,.15,trim);
}else{
 block(x,top,z,sx+.4,.29,sz+.4,roof);
 for(let d of [-1,1]){
  block(x,top+.29,z+d*sz,sx+.17,.72,.17,color);
  block(x+d*sx,top+.29,z,.17,.72,sz,color);
  block(x+d*sx,top+.98,z,.24,.12,sz+.24,trim);
 }
}
// Painted bands and shallow panel reveals read well from above and on foot.
// They are attached to walls, not freestanding collision-free obstacles.
const facade= z-side*(sz+.028),panel=artMaterial(46,architecture.timber),facing=side;
function frontPanel(cx,cy,w,h,col,off=0){
 const q=facade-facing*off;quad([cx-w,cy,q],[cx+w,cy,q],[cx+w,cy+h,q],[cx-w,cy+h,q],col);
}
if(s.id==='lumen'){
 const baseStone=artMaterial(26,[.37,.38,.35]);
 for(const d of [-1,1]){
  const cx=x+d*(sx+doorHalf+.50)*.5,w=(sx-doorHalf-.75)*.5;
  frontPanel(cx,y+.08,w,.96,baseStone,.013);
  frontPanel(cx,y+1.02,w,.12,panel,.027);
 }
 // Window row sill and timber framing above the door, no solid obstacles.
 frontPanel(x,y+4.28,sx-.20,.15,panel,.024);
}
if(architecture.type===0||architecture.type===2){
 for(const d of [-1,1])frontPanel(x+d*(sx-.36),y+.5,.11,h-.75,panel);
 frontPanel(x,y+h-.65,sx-.2,.17,trim);
}else{
 frontPanel(x,y+h-.46,sx-.12,.19,trim);
 if(p.storeys===2)frontPanel(x,y+deckRise-.23,sx-.18,.16,panel);
}
if(!grounded){
 // A few broad glazing panels preserve a recognizable facade even for
 // cheap flight meshes; no individual interior furniture is built.
 for(let level=0;level<p.storeys;level++)for(const d of [-1,1]){
  const cx=x+d*(sx+doorHalf)*.5,cy=y+1.8+level*deckRise,w=architecture.wide?1.7:1.12;
  frontPanel(cx,cy,w+.14,2.03,panel,.028);
  frontPanel(cx,cy+.13,w,1.77,windowColor,.043);
  if(architecture.type!==3)frontPanel(cx,cy+.13,.045,1.77,trim,.055);
  const back=z+side*(sz+.035),bx=x+d*sx*.56;
  quad([bx-w,y+2+level*deckRise,back],[bx+w,y+2+level*deckRise,back],[bx+w,y+3.65+level*deckRise,back],[bx-w,y+3.65+level*deckRise,back],windowColor);
  const xx=x+d*(sx+.032),h=y+level*deckRise;
  quad([xx,h+2,z-w],[xx,h+2,z+w],[xx,h+3.65,z+w],[xx,h+3.65,z-w],windowColor);
 }
}else if(architecture.type===4||architecture.type===1){
 // Varied horizontal boards in the solid wall spans, well clear of doorway.
 for(const d of [-1,1])for(let j=0;j<3;j++){
  const cx=x+d*(sx+doorHalf+.45)*.5,w=(sx-doorHalf-.66)*.5;
  frontPanel(cx,y+.55+j*.34,w,.07,shade(trim,.83),.02);
 }
}
block(x,top-.12,z,sx+.62,.12,sz+.62,shade(roof,.74));
if(p.trimType!==2){
 const cap=p.roofKind===2?(architecture.type===1||architecture.type===3?2.6:1.68):4.12;
 block(x+sx*.65,top+.01,z+side*1.6,.59,cap,.54,artMaterial(26,[.38,.32,.28]));
 block(x+sx*.65,top+cap,z+side*1.6,.76,.3,.68,timber);
}
if(grounded&&p.storeys===2){
 const f=houseFloor(s,p),deck=f+deckRise,ax=x+stairX(p),lo=ax-stairHalf,hi=ax+stairHalf;
 const wood=shade(artMaterial(18,architecture.timber),1.6);
 // Closed slab sections leave a rectangular opening above the steps.
 function slab(a,b,c,d){
  block((a+b)/2,deck-.22,(c+d)/2,(b-a)/2,.22,(d-c)/2,wood);
  quad([a,deck-.22,c],[a,deck-.22,d],[b,deck-.22,d],[b,deck-.22,c],shade(wood,.63));
 }
 slab(x-sx+.21,lo,z-sz+.2,z+sz-.2);slab(hi,x+sx-.21,z-sz+.2,z+sz-.2);
 for(let d of [-1,1]){
  slab(lo,hi,Math.min(z+d*stairEnd,z+d*(sz-.2)),Math.max(z+d*stairEnd,z+d*(sz-.2)));
  const xx=ax+d*stairHalf;
  for(let j=0;j<=5;j++)block(xx,deck,z-stairEnd+2*stairEnd*j/5,.066,.97,.066,timber);
  block(xx,deck+.96,z,.094,.1,stairEnd+.08,trim);
  for(let k of [-1,1]){
   const tx=x+d*(sx+.033),tz=z+k*sz*.43;
   block(tx,deck+1.26,tz,.1,1.97,1.2,timber);
   block(tx+d*.115,deck+1.43,tz,.047,1.6,1,windowColor);
   block(tx+d*.18,deck+1.43,tz,.045,1.6,.061,trim);
   block(tx,deck+1.2,tz,.3,.14,1.28,timber);
  }
  block(x,deck-.16,z+d*sz,sx+.31,.23,.19,timber);
 }
 block(ax,deck+.94,z-side*stairEnd,stairHalf,.1,.08,trim);
 for(let j=0;j<22;j++){
  const v=-stairEnd+(j+.5)*2*stairEnd/22,rise=(j+1)*deckRise/22;
  block(ax,f,z+side*v,stairHalf,rise,stairEnd/22,shade(wood,j%2?.94:1));
  block(ax,f+rise-.05,z+side*(v-stairEnd/22),stairHalf,.06,.035,trim);
  if(j%3===0)block(ax-stairHalf,f+rise,z+side*v,.063,.86,.065,timber);
 }
 const rail=(v,dy)=>[lo,f+.91+deckRise*(.5+v/(2*stairEnd))+dy,z+v*side];
 quad(rail(-stairEnd,0),rail(stairEnd,0),rail(stairEnd,.1),rail(-stairEnd,.1),trim);
 // Upstairs writing desk, folded charts, reading lamp and wall tapestries.
 const desk=x-sx+1.22;
 block(desk,deck,z,.62,.86,1.81,timber);
 block(desk,deck+.86,z,.74,.12,1.9,wood);
 block(desk,deck+.99,z,.46,.018,.68,[.84,.763,.53]);
 for(let k=-3;k<=3;k++)block(desk,deck+1.011,z+k*.15,.3,.01,.013,accent);
 block(desk,deck+.98,z+1.36,.046,.6,.046,timber);
 block(desk,deck+1.56,z+1.36,.25,.33,.25,[1,.74,.39]);
 block(x-1,deck+.007,z,2.49,.014,2.08,artMaterial(36,[.75*(roof[0]-16),roof[1]*.8,roof[2]*.8]));
 for(let d of [-1,1]){
  block(x-1,deck+.022,z+d*1.87,2.42,.008,.052,trim);
  const back=z+side*(sz-.405);
  block(x+3*d,deck+1.24,back,1.47,2.24,.028,artMaterial(46,accent));
  block(x+3*d,deck+1.39,back-side*.04,1.23,1.94,.024,windowColor);
  block(x+3*d,deck+1.32,back-side*.082,.055,2.08,.025,timber);
 }
}
if(grounded&&p.trimType!==0){
 for(let d of [-1,1]){
  const zz=z-side*(sz+.03);
  block(x+d*sx*.68,y+4.61,zz,2.19,.16,p.trimType===1?.68:1.02,artMaterial(46,accent));
  if(p.trimType===2)for(let u=-2;u<=2;u++)block(x+d*sx*.68+u*.81,y+4.47,zz-side*.96,.4,.14,.049,u%2===0?trim:timber);
 }
}
// Local joinery, window recesses and wall furnishings stay inside the
// existing collision envelope. Long walls are divided into framed bays.
if(grounded){
 const glow=p.trimType===1?[.98,.705,.373]:[.45,.614,.66],edge=artMaterial(46,[.385,.28,.192]);
 const back=z+side*(sz+.049),inner=z+side*(sz-.414),frontIn=z-side*(sz-.418);
 const floor=houseFloor(s,p);
 for(let d of [-1,1]){
  block(x+d*(sx-.22),y,back,.23,h,.12,timber);
  block(x+d*(sx-.42),floor,z,.062,.28,sz-.35,timber);
 }
 for(let j=0;j<p.storeys;j++){
  const base=floor+j*deckRise;
  const ceil=j===0&&p.storeys===2?floor+deckRise-.22:top;
  const center=base+2.18;
  for(let d of [-1,1]){
   const xx=x+d*sx*.57;
   block(xx,center-1,back,1.46,2.19,.072,timber);
   block(xx,center-.85,back+side*.08,1.3,1.87,.044,windowColor);
   block(xx,center-1.09,back,1.65,.16,.38,trim);
   block(xx,center-1,back+side*.13,.055,2.1,.038,timber);
   block(xx,center+.1,back+side*.13,1.34,.088,.038,timber);
   if(p.trimType===2)for(let a of [-1,1])block(xx+a*1.81,center-.96,back,.34,2.11,.12,artMaterial(48,accent));
   const xx2=x+d*(sx+doorHalf)*.51;
   block(xx2,center-1,frontIn,1.23,2.2,.047,edge);
   block(xx2,center-.86,frontIn+side*.055,1.09,1.94,.046,glow);
   block(xx2,center-.86,frontIn+side*.115,.06,1.94,.04,timber);
   block(xx2,center+.27,frontIn+side*.115,1.09,.07,.04,timber);
   block(xx2,center-1,frontIn,1.4,.13,.27,trim);
   const end=x+d*(sx-.409);
   for(let r of [-1,1]){
    const zz=z+r*sz*.58;
    block(end,base+.25,zz,.084,ceil-base-.25,.087,edge);
    block(end,ceil-.28,zz,.34,.22,.21,timber);
   }
   block(end,ceil-.23,z,.16,.19,sz-.36,timber);
   block(x,ceil-.23,z+d*(sz-.41),sx-.39,.19,.15,timber);
   if(!j){
    block(xx,base+1.17,inner,1.32,1.93,.04,edge);
    block(xx,base+1.34,inner-side*.066,1.14,1.59,.05,glow);
    block(xx,base+1.25,inner-side*.13,.05,1.76,.03,trim);
   }
  }
  if(j===1){
   for(let m=1;m<2*sz-.7;m++)block(x+(stairX(p)-stairHalf-sx)/2,base+.002,z-sz+m,(sx+stairX(p)-stairHalf)/2-.02,.003,.017,edge);
   // A framed local relief map above the upstairs archive.
   const bx=x-sx+.43;
   block(bx,base+1.32,z,.058,1.94,1.78,edge);
   block(bx+.07,base+1.44,z,.044,1.68,1.65,[.72,.68,.51]);
   for(let j=0;j<13;j++){
    const a=z-1.52+j*.25;
    block(bx+.123,base+1.54,a,.013,.26+hash(s.i+j,s.j+p.index)*1.13,.126,accent);
   }
   for(let a of [-1,1])block(x,ceil-.3,z+a*sz*.5,sx-.25,.26,.12,timber);
   for(let a=0;a<4;a++)block(x-sx+1.06,base+.992+a*.074,z-1.22,.28,.072,.34,a%2?trim:roof);
  }
 }
 if(p.trimType===0){
  for(let j=0;j<3;j++)block(x,top-.8-j*.37,back,sx-.44,.085,.072,shade(color,.66));
 }
}
if(grounded){
 // Clad the gables and frame two side windows on each elevation.
 for(const d of [-1,1]){
  const wallX=x+d*(sx+.045);
  if(p.roofKind===0&&!architecture.transverse)for(let j=0;j<4;j++){
    const t=(j+.25)/4;
    block(wallX,top+t*architecture.rise,z+t*architecture.skew*sz,.056,.11,(sz+.35)*(1-t),timber);
  }
  for(const sign of [-1,1]){
    let wz=z+sign*sz*.43,ww=architecture.wide?1.57:architecture.type===3?1.12:1.37;
    block(wallX,y+2.15,wz,.13,2.64,ww+.17,timber);
    block(wallX+d*.14,y+2.31,wz,.04,2.29,ww,artMaterial(24,style===1?[.88,.575,.285]:[.29,.42,.475]));
    block(wallX+d*.19,y+2.2,wz,.038,2.49,.07,timber);
    if(architecture.type!==3)block(wallX+d*.19,y+3.5,wz,.038,.13,ww+.10,timber);
    block(wallX,y+2.11,wz,.32,.15,ww+.31,trim);
    block(wallX,y,z+sign*(sz-.19),.14,h,.24,timber);
  }
  block(wallX,y+.15,z,.19,.43,sz,timber);
 }
 const f=houseFloor(s,p),fz=z-side*sz,l=x-sx+1.1,r=x+sx-1.2;
 for(let d of [-1,1]){
  block(x+d*(sx-.21),y,z,.23,h,sz+.03,timber);
  block(x+d*(doorHalf+.16),y,fz+side*.19,.16,3.7,.34,timber);
  block(x,y+h-.42,z+d*sz,sx+.25,.42,.23,timber);
  block(x,f+.01,z+d*1.94,2.35,.014,.085,trim);
  block(l,f+1.17,z+d*1.63,.53,1.65,.08,timber);
 }
 // Full-depth lintel with a closed underside, inset into the wall.
 const beamZ=fz+side*.19,beamY=y+3.7,bw=doorHalf+.34;
 block(x,beamY,beamZ,bw,.42,.36,timber);
 quad([x-bw,beamY,beamZ-.36],[x+bw,beamY,beamZ-.36],
      [x+bw,beamY,beamZ+.36],[x-bw,beamY,beamZ+.36],shade(timber,.68));
 quad([x-doorHalf,f,fz+side*.19],[x+doorHalf,f,fz+side*.19],
      [x+doorHalf,f,fz],[x-doorHalf,f,fz],trim);
 // Exterior doorway ramp: exact same terrain-sampled surface as footGround.
 // Include its height-dependent vertices in the existing partial footing
 // patch, so streamed support changes never leave a floating old ramp.
 footing(()=>{
  const columns=[],grounds=[];
  for(let i=0;i<=townRampColumns;i++){
   const xx=x+townRampX(i),grade=[];
   for(let j=0;j<=townRampRows;j++)grade.push(townRampGround(s,p,i,j,surface));
   const nodes=[],lip=grade[townRampRows];
   for(let j=0;j<=townRampRows;j++)nodes.push([xx,townRampNode(s,p,i,j,lip,surface,grade[j]),fz-side*townRampOut(j)]);
   columns.push(nodes);grounds.push(grade);
  }
  for(let i=0;i<townRampColumns;i++)for(let j=0;j<townRampRows;j++)
   quad(columns[i][j],columns[i+1][j],columns[i+1][j+1],columns[i][j+1],timber);
  // Close the exposed sides down to local grade without lifting the path
  // or changing its footprint.
  for(const i of [0,townRampColumns])for(let j=0;j<townRampRows;j++){
   const a=columns[i][j],b=columns[i][j+1];
   const lower=(v,k)=>[v[0],Math.min(v[1],grounds[i][k]),v[2]];
   quad(a,b,lower(b,j+1),lower(a,j),timber);
  }
 });
 block(x,f+.002,z,2.35,.012,2.12,artMaterial(36,[.78*(roof[0]-16),roof[1]*.78,roof[2]*.78]));
 block(l,f+2.82,z,.55,.1,1.79,timber);
 for(let i=-3;i<=3;i++)block(l,f+2.92,z+i*.39,.32,.38+.12*(i&1),.145,i%2?trim:roof);
 block(r,f+.72,z+1,.5,.18,.19,trim);
 for(let i=-2;i<=2;i++)block(x+i*.6,f+2.1,z+side*(sz-.42),.28,.8+.32*(i===0),.05,i%2?trim:roof);
 for(let j=1;j<sz*2-1;j++)block(x,f+.001,z-sz+j,sx-.4,.002,.014,timber);
 // Recessed upper storey, shutters, copper eaves, lintel light.
 const depth=fz-side*.04,copper=artMaterial(44,[.79,.45,.215]),pane=[.97,.727,.385];
 block(x,y+4.45,depth,sx+.15,.24,.18,timber);
 block(x,y+4.26,depth,doorHalf+.79,.18,1.02,roof);
 block(x,y+3.92,depth-side*.4,.53,.21,.07,pane);
 for(let sign of [-1,1]){
  block(x+sign*(sx-.24),y,depth,.245,h,.17,timber);
  block(x+sign*(sx-.24),y+h-1.1,depth,.32,.13,.2,copper);
  block(x+sign*(doorHalf+.2),y+.18,fz,.23,.43,.42,shade(timber,1.14));
  for(let j=1;j<5;j++)block(x+sign*(sx+.015),y+j*.43,z,.069,.095,sz,artMaterial(46,[.41,.34,.28]));
 }
 if(p.storeys===2)for(let n=-1;n<=1;n++){
  const xx=x+n*sx*.55,yy=y+4.79+(h-5)*.23;
  block(xx,yy,depth,1.05,1.36,.08,roof);
  block(xx,yy+.12,depth-side*.08,.90,1.1,.03,p.index%2?pane:[.26,.47,.53]);
  block(xx,yy,depth-side*.108,.06,1.36,.027,timber);
  block(xx,yy-.05,depth,1.26,.12,.26,timber);
 }
 for(let n=0;n<(p.storeys===2?3:1);n++)block(x,y+h-.8-n*.53,depth,sx-.5,.042,.046,shade(color,.77));
 let face=z-side*(sz+.025),door=[.17,.20,.20],glass=[.20,.34,.39];for(let a of [-1,1]){let wx=x+a*(sx+doorHalf)*.5;
 for(let d of [-1,1]){
 block(wx+d*1.31,y+2.4,face,.075,2.04,.1,timber);
 block(wx,y+3.4+d*.98,face,1.47,.14,.18,trim);
 if(style===1)block(wx+d*1.74,y+2.5,face,.31,1.8,.07,roof);
 }
 block(wx,y+2.5,face, .055,1.8,.07,timber);
 block(wx,y+3.35,face,1.25,.085,.07,timber);
 if(style===2)glass=[.76,.56,.31];quad([wx-1.25,y+2.5,face],[wx+1.25,y+2.5,face],[wx+1.25,y+4.3,face],[wx-1.25,y+4.3,face],artMaterial(24,glass));}}}
if(grounded)starts.push(arr.length);
// Furniture shares the same placement and solid envelope as walking/bike
// collision. Far meshes preserve silhouettes with a bounded number of faces.
footing(()=>{for(const q of townOutdoorProps(s)){
 const {x,z,side,sx,sz}=q,y=at(x,z),a=townArchitecture(s,s.buildings[q.lot]);
 const wood=artMaterial(18,a.timber),cap=artMaterial(46,a.trim),metal=artMaterial(30,[.22,.27,.27]),stone=artMaterial(20,geologyColor(biome,[.45,.43,.37],.45));
 const put=(dx,b,dz,w,h,d,col)=>block(x+dx,y+b,z+dz,w,h,d,col);
 if(q.kind==='bench'){
  put(0,.46,0,sx,.13,sz,wood);
  put(0,.61,side*.36,sx,.38,.09,wood);
  for(let k of [-1,1])put(k*1.02,-.15,0,.13,.61,.32,metal);
  if(grounded){
   for(let k of [-1,1]){put(k*1.02,.57,side*.34,.07,.48,.07,artRetag(44,metal));put(k*1.02,.80,0,.07,.09,.37,cap);}
   for(let k of [-1,0,1])put(0,.592,k*.24,sx-.035,.012,.018,cap);
  }
 }else if(q.kind==='fence'){
  for(const k of [-1,1])put(k*1.77,-.17,0,.14,1.29,.13,stone);
  put(0,.41,0,sx-.13,.16,.085,wood);put(0,.88,0,sx-.13,.17,.085,wood);
  if(grounded){put(0,-.13,0,.095,1.23,.095,wood);for(const k of [-1,1])put(k*1.77,1.04,0,.15,.08,.14,cap);}
 }else if(q.kind==='lamp'){
  put(0,-.16,0,.22,.43,.22,stone);put(0,.25,0,.092,2.65,.092,metal);
  put(0,2.9,0,.26,.12,.26,metal);put(0,3.02,0,.23,.31,.23,artMaterial(24,[.95,.77,.45]));
  put(0,3.33,0,.28,.12,.28,metal);
  if(grounded)for(const k of [-1,1])for(const j of [-1,1])put(k*.213,3.02,j*.213,.026,.31,.026,artRetag(44,metal));
 }else{
  put(0,-.13,0,sx-.06,.63,sz-.05,stone);put(0,.49,0,sx,.11,sz,cap);
  // Compact foliage tufts at the rim, with the solid planter underneath.
  const leaf=geologyColor(biome,[.25,.43,.19],.28);
  for(let k of [-1,0,1]){
   const cx=x+k*.51;
   tri(arr,[cx-.25,y+.595,z],[cx+.25,y+.595,z],[cx,y+.95,z+.03],artMaterial(10,leaf));
   tri(arr,[cx,y+.595,z-.25],[cx,y+.595,z+.25],[cx+.02,y+.93,z],artMaterial(10,shade(leaf,.82)));
  }
 }
}});
// Landmark mast and sealed salvage cache in an open central square.
if(workshop(s)){
 if(!progress.floodlights)lampKit(block,-2.8,s.y+1.17,2);
 shedParts((x,b,z,w,h,d,c)=>block(x,s.y+b,z,w,h,d,c));
 for(let i=0;i<6;i++)block(0,s.y+.5+i*.42,2.82,3.45,.055,.06,[.27,.19,.15]);
}
if(s.id==='lumen'){
 // A legible village square connects the arrival apron to all eight
 // cottages. These are flush stone surface panels on the existing flat
 // shelf, not new collision objects or a second terrain system.
 const paving=artMaterial(20,[.46,.457,.412]),edgeStone=artMaterial(26,[.56,.54,.48]);
 const laneY=s.y+.037;
 function pave(x0,x1,z0,z1,col){
  quad([x0,laneY,z0],[x1,laneY,z0],[x1,laneY,z1],[x0,laneY,z1],col);
 }
 for(let x=-32;x<68;x+=4){
  const end=Math.min(68,x+4),tone=.94+.12*hash(x+290,81);
  pave(x,end,-2.65,2.65,shade(paving,tone));
  pave(x,end,-2.85,-2.65,edgeStone);pave(x,end,2.65,2.85,edgeStone);
 }
 // Connect every doorway to the common lane, stopping short of its
 // existing threshold/ramp. A continuous visual route survives flight LOD.
 for(const p of s.buildings){
  const near=p.side*2.85,far=p.z-p.side*(p.sz+7.0);
  if((far-near)*p.side<=0)continue;
  const z0=Math.min(near,far),z1=Math.max(near,far);
  pave(p.x-1.45,p.x+1.45,z0,z1,shade(paving,.92));
 }
 // Radial apron and stone footpath on the level part of the shelf.
 const slate=artMaterial(20,[.22,.30,.31]),rim=artMaterial(26,[.54,.60,.54]),paint=[.97,.68,.29];
 const pt=(r,a)=>[-50+r*Math.cos(a),202.058,r*Math.sin(a)];
 for(let n=0;n<40;n++){
  const a=n*Math.PI/20,b=(n+1)*Math.PI/20;
  tri(arr,[-50,202.058,0],pt(9.6,b),pt(9.6,a),shade(slate,.98+.036*(n%2)));
  for(const [r,R,col] of [[9.6,10.08,n%5===0?slate:rim],[10.08,11.85,shade(slate,.74)],[11.85,12.15,n%2?slate:paint],[12.15,13.88,slate]]){
   quad(pt(r,a),pt(r,b),pt(R,b),pt(R,a),col);
  }
 }
 if(grounded){
  for(let j=0;j<13;j++){
   const x=-35.05+j*2;
   block(x,201.89,0,.962,.17,2.08,artMaterial(20,j%2?[.46,.461,.392]:[.443,.452,.38]));
   for(let d of [-1,1]){
    block(x,201.92,2.28*d,.96,.17,.153,j%4===0?paint:slate);
    if(j===2||j===6||j===9){
     quad([x+.18,202.083,0],[x-.44,202.083,d*.96],[x-.08,202.083,d*.96],[x+.54,202.083,0],[1,.735,.368]);
    }
   }
  }
 }
}
const claimedState=!!progress.claimed[s.id];
 footing(()=>{let my=at(21,0);
 const ink=artMaterial(30,[.11,.21,.235]),sun=[1.,.51,.145],milk=artMaterial(32,[.91,.87,.76]);
 block(21,my-2,0,1.85,5,1.85,ink);
 block(21,my+3,0,1.22,16,1.22,milk);
 for(let i=0;i<4;i++)block(21,my+5+i*3.7,0,1.27,.53,1.27,ink);
 block(21,my+18,0,2.2,.65,2.2,ink);
 block(21,my+18.65,0,1.62,2.5,1.62,[1.32,.76,.25]);
 block(21,my+21.15,0,1.94,.56,1.94,ink);
 block(21,my+21.71,0,.14,3.16,.14,ink);
 for(let d of [-1,1])for(let j of [-1,1])block(21+d*1.52,my+18.62,j*1.52,.15,2.63,.15,ink);
 if(grounded){
  for(let i=0;i<5;i++)block(21,my+24.5-i*.33,1.9-i*.27,.11,.34,1.85-i*.27,sun);
  for(let p of s.buildings){
   const edge=p.z-p.side*(p.sz+2);
   for(let i=1;i<6;i++){
    const z=edge-p.side*(i*.995),y=at(p.x,z);
    block(p.x,y-.16,z,1.82,.192,.45,artMaterial(20,i%2?[.47,.403,.304]:[.53,.46,.353]));
   }
  }
 }
 let spot=cacheSpot(s),cx=spot.x,cz=spot.z,y=grounded?cacheBase(s,spot,surface):at(cx,cz),claimed=claimedState,color=claimed?[.27,.29,.29]:s.rare?[.88,.68,.23]:s.kind==='engine'?[.38,.70,.74]:[.44,.68,.40];if(grounded&&!claimed){
 if(s.id==='lumen'){
  color=[1.21,.57,.137];
  for(let d of [-1,1]){
   block(cx,y+.12,cz+d*.442,.32,.07,.018,color);
   block(cx+d*.598,y+.18,cz,.016,.29,.31,color);
   block(cx+d*.39,y+.76,cz,.06,.04,.46,color);
  }
 }
 
for(let d of [-1,1]){
 block(cx+d*.41,y+.02,cz,.045,.75,.49,artMaterial(30,[.47,.48,.44]));
 block(cx,y+.29,cz+d*.45,.19,.16,.025,color);
 block(cx+d*.24,y+.755,cz,.07,.105,.045,artMaterial(42,[.12,.15,.16]));
}
block(cx,y+.83,cz,.3,.055,.045,artMaterial(44,[.25,.27,.26]));
block(cx,y,cz,.60,.62,.43,artMaterial(32,[.19,.23,.24]));block(cx,y+.62,cz,.65,.13,.48,color);block(cx,y+.27,cz+.44,.13,.12,.025,color);}
});
let m=mesh(arr);m.x0=X;m.z0=Z;m.local=true;
// One range for distant towns. Detailed towns keep a range per building
// plus one for shared paths, furniture and equipment.
if(!starts.length)starts.push(0);
m.townRanges=starts.map((start,i)=>{
 const end=starts[i+1]??arr.length;
 return {first:start/6,end:end/6,bounds:townBounds(arr,X,Z,start,end)};
});
if(cells){m.footingCells=[...cells.values()];m.footingPatches=patches;m.footingPlanCurrent=()=>cells.size===m.footingCells.length;}
// Release the large JS array even though the small emitters remain live.
arr=null;return m;}
// Prepare every changed range before touching the GPU. If a future art
// change alters sampled cells or range topology, fall back to the normal complete rebuild.
function refreshTownFootingMesh(m){
 if(!m.footingPatches||typeof gl.bufferSubData!=='function')return false;
 const updates=[];
 for(const patch of m.footingPatches){
  const values=patch.rebuild();
  if(values.length!==patch.count)return false;
  const a=new Uint32Array(values.buffer),b=new Uint32Array(patch.values.buffer);
  if(a.some((v,i)=>v!==b[i]))updates.push({patch,values});
 }
 if(!m.footingPlanCurrent())return false;
 if(updates.length){
  gl.bindBuffer(gl.ARRAY_BUFFER,m.b);
  for(const {patch,values} of updates){gl.bufferSubData(gl.ARRAY_BUFFER,patch.start*4,values);patch.values=values;
   // A refreshed foundation can extend below its original bounds.
   for(const r of m.townRanges){
    if(patch.start>=r.first*6&&patch.start<r.end*6){
     extendTownBounds(r.bounds,values,m.x0,m.z0);
     break;
    }
   }
  }
 }
 return true;
}

// Compare only the sampled cells, not the whole terrain partition. Mesh
// heights are deterministic for each coordinate, size and segment count.
// No mesh handles, vertex copies or physical heights are retained here.
function townGroundKey(cells){
 let signature='';
 for(const keys of cells){
  let found=false;
  for(let i=0;i<keys.length;i++){
   const m=groundLeaves.get(keys[i]);
   if(m){signature+=i+','+m.segments+';';found=true;break;}
  }
  if(!found)signature+='-;';
 }
 return signature;
}
// A burst of independent tile refinements must not allocate a complete
// replacement town mesh every rendered frame. Coalesce nearby changes,
// with a bounded wait even on a continuously changing partition. The
// player's authoritative walking/obstacle surfaces update independently.
function townFootingChanged(entry,signature){
 if(entry.footing===signature){entry.footingPending=null;return false;}
 let p=entry.footingPending;
 if(!p)entry.footingPending=p={signature,stable:1,wait:1};
 else{p.wait++;p.stable=p.signature===signature?p.stable+1:1;p.signature=signature;}
 // Once every sampled cell has the finest selected grid, the cold
 // refinement is complete. Otherwise allow a short quiet period, with
 // an upper frame bound so a continuously moving player cannot starve.
 const fine=signature.split(';').every(v=>!v||v.startsWith('0,'));
 return fine||p.stable>=8||p.wait>=32;
}
// Broad continuous ribbons over the spillway, with shared vertices and a
// softly blended foam apron instead of gaps and repeated white stripes.
let cascadeMesh=null,cascadeFoamMesh=null;
function cascadeGeometry(){
 const verts=[],foam=[],{quad}=geometryBuilder(verts);
 const strips=[[-192,74],[-99,177],[94,31],[158,56]];
 for(const [start,width] of strips){
  const parts=Math.ceil(width/6),steps=14;
  // Precompute each common border once for seamless ribbons and a much
  // cheaper first appearance; neighbouring columns reuse exact coordinates.
  const columns=Array.from({length:parts+1},(_,i)=>{
   const d=start+i*width/parts,h=lumenBed(7260+d,7412),curl=noise((7260+d)/38,7412/38);
   return Array.from({length:steps+1},(_,j)=>{
    const t=j/steps,x=d*(1+.115*t*t),z=-58+137*smooth(0,.62,t)+6*t+3*(curl-.5)*t;
    const floor=lumenBed(7260+x,7470+z);
    return [x,Math.max(lerp(h+4,171.1,t*t),floor+lerp(8,.2,t)),z];
   });
  });
  const tint=d=>{const k=.88+.12*noise(d/30+30,15);return [.49*k,.68*k,-.70*k];};
  for(let i=0;i<parts;i++){
   const a=start+i*width/parts,b=start+(i+1)*width/parts,L=columns[i],R=columns[i+1],col=tint((a+b)*.5);
   for(let j=0;j<steps;j++)quad(L[j],R[j],R[j+1],L[j+1],col);
   const baseA=L[steps],baseB=R[steps];
   function apron(p,d,row){
    const plume=18+15*noise(d/52+18,25);
    return [p[0],171.095,p[2]-1+plume*row];
   }
   const color=(d,row)=>{
    const edge=1-smooth(.64,1,row);
    const strength=(.72+.24*noise(d/18+11,31))*edge;
    return [.61,2+Math.round(strength*8)+.77,-.79];
   };
   function ftri(A,B,C,ca,cb,cc){foam.push(...A,...ca,...B,...cb,...C,...cc);}
   for(let j=0;j<3;j++){
    const t=j/3,u=(j+1)/3,A=apron(baseA,a,t),B=apron(baseB,b,t),C=apron(baseB,b,u),D=apron(baseA,a,u);
    const ca=color(a,t),cb=color(b,t),cc=color(b,u),cd=color(a,u);
    ftri(A,B,C,ca,cb,cc);ftri(A,C,D,ca,cc,cd);
   }
  }
 }
 return {verts,foam};
}
function drawCascade(camera,planes){
 if(swim||Math.abs(pos[0]-7260)>6100||Math.abs(pos[2]-7470)>6100)return;
 if(!cascadeMesh){
  const {verts,foam}=cascadeGeometry();
  cascadeMesh=mesh(verts);cascadeFoamMesh=mesh(foam);
  cascadeMesh.bounds=extendTownBounds(townBounds(verts,7260,7470),foam,7260,7470);
  for(const m of [cascadeMesh,cascadeFoamMesh]){m.x0=7260;m.z0=7470;m.local=true;}
 }
 if(planes&&!detailBoundsVisible(cascadeMesh.bounds,camera,planes))return;
 draw(cascadeMesh);
 // The shallow foam is the only translucent piece of the cascade.
 gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 draw(cascadeFoamMesh);gl.disable(gl.BLEND);gl.depthMask(true);
}

function townRenderKey(s,tag){return siteMeshKey('town',s.id,tag);}
function releaseTownMesh(id,entry){
 if(entry.previous)releaseTownMesh(id,entry.previous);
 // Only the flight variant is independent of the ground leaf partition.
 if(entry.tag.startsWith('flight:'))parkSiteMesh(siteMeshKey('town',id,entry.tag),entry.mesh);
 else gl.deleteBuffer(entry.mesh.b);
}
// Hysteresis prevents rebuilds while circling at the detail boundary.
function townDetail(distance,wasDetailed){
 return distance<(wasDetailed?620:520);
}
function submitTown(m,camera,planes){
 if(!planes||!m.townRanges){draw(m);return;}
 let first=0,end=0;
 for(const r of m.townRanges){
  if(detailBoundsVisible(r.bounds,camera,planes)){
   if(end!==r.first){
    if(end>first)draw(m,first,end-first);
    first=r.first;
   }
   end=r.end;
  }
 }
 if(end>first)draw(m,first,end-first);
}
function drawTowns(t,grounded,camera=pos,planes=null){
 drawCascade(camera,planes);
 const range=Math.min(8000,(grounded?cfg.groundView:cfg.view||8)*1000);
 const distance=s=>Math.hypot(camera[0]-s.x,camera[1]-s.y,camera[2]-s.z);
 const visible=townList.filter(s=>distance(s)<range);
 const here=lumenRange(pos[0],pos[2])<3000?townSite(townCandidate(0,0)):townAt(pos[0],pos[2]);
 if(here&&!visible.some(s=>s.id===here.id))visible.push(here);
 visible.sort((a,b)=>distance(a)-distance(b));
 const keep=new Set();
 for(const s of visible.slice(0,8)){
  keep.add(s.id);
  let entry=townMeshes.get(s.id);
  const d=distance(s),detail=townDetail(d,entry?.tag.startsWith('ground:'));
  const state=':'+!!progress.claimed[s.id]+':'+!!progress.floodlights;
  const tag=(detail?'ground':'flight')+state;
  const footingChanged=detail&&entry?.mesh.footingCells&&townFootingChanged(entry,townGroundKey(entry.mesh.footingCells));
  if(!entry||entry.tag!==tag||footingChanged){
   // Reuse exact flight geometry immediately; no build throttle is
   // needed for a cached buffer. Terrain-dependent detailed geometry
   // retains the prior 100 ms construction throttle.
   let m=detail?null:takeSiteMesh(townRenderKey(s,tag));
   if(!m&&t-lastTownBuild>100){
    lastTownBuild=t;
    if(detail&&entry?.tag===tag&&footingChanged&&refreshTownFootingMesh(entry.mesh)){
     entry.footing=townGroundKey(entry.mesh.footingCells);entry.footingPending=null;
    }else m=townGeometry(s,detail);
   }
   if(m){
    // Never fade through stale rewards or keep chains of old GPU buffers.
    const previous=entry&&entry.tag!==tag&&entry.tag.endsWith(state)&&d>150?entry:null;
    if(previous?.previous){
     releaseTownMesh(s.id,previous.previous);previous.previous=null;
    }
    if(entry&&!previous)releaseTownMesh(s.id,entry);
    entry={mesh:m,tag,previous,since:t,footing:detail?townGroundKey(m.footingCells):null};
    townMeshes.set(s.id,entry);
   }
  }
  if(!entry)continue;
  if(entry.previous){
   const mix=smooth(0,420,t-entry.since);
   if(mix<1&&d>150){
    if(mix>0){gl.uniform1f(u.lodFade,mix);submitTown(entry.mesh,camera,planes)}
    gl.uniform1f(u.lodFade,-mix);submitTown(entry.previous.mesh,camera,planes);
    gl.uniform1f(u.lodFade,0);
    continue;
   }
   releaseTownMesh(s.id,entry.previous);entry.previous=null;
  }
  submitTown(entry.mesh,camera,planes);
 }
 for(const [id,entry] of townMeshes)if(!keep.has(id)){
  releaseTownMesh(id,entry);townMeshes.delete(id);
 }
}
