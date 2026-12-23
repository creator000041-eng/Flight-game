function townGeometry(s,grounded){let arr=[],X=s.x,Z=s.z,at=(x,z)=>grounded?walkGround(X+x,Z+z):ground(X+x,Z+z),shade=artShade;function quad(a,b,c,d,col){tri(arr,a,b,c,col);tri(arr,a,c,d,col)}function block(x,y,z,sx,h,sz,col){let a=[x-sx,y,z-sz],b=[x+sx,y,z-sz],c=[x+sx,y,z+sz],d=[x-sx,y,z+sz],e=[x-sx,y+h,z-sz],f=[x+sx,y+h,z-sz],g=[x+sx,y+h,z+sz],j=[x-sx,y+h,z+sz];quad(a,b,f,e,shade(col,.82));quad(b,c,g,f,shade(col,.68));quad(c,d,j,g,shade(col,.90));quad(d,a,e,j,shade(col,.76));quad(e,f,g,j,col);}
let biome=region(X,Z),palette=palettes[biome],walls=[[.58,.55,.49],[.68,.65,.58],[.46,.47,.44],[.64,.51,.40]],roof=[.20,.25,.27];for(let p of s.buildings){let {x,z,sx,sz,h,side}=p,y=grounded?p.floor:at(x,z),base=y;for(let dx of [-sx,sx])for(let dz of [-sz,sz])base=Math.min(base,at(x+dx,z+dz));let style=p.trimType;
 if(grounded){
  // Timber sill, copper drip cap and paired supports at each open doorway.
  const face=z-side*(sz+.15),beam=[.29,.195,.13];
  for(const k of [-1,1]){
   block(x+k*2.88,y,face,.15,4.25,.22,beam);
   block(x+k*2.88,y+3.8,face-side*.32,.19,.22,.57,beam);
  }
  block(x,y+4.12,face-side*.37,3.28,.16,.76,[.24,.38,.34]);
  block(x,y+4.05,face-side*1.1,3.31,.13,.055,[.56,.35,.17]);
 }
roof=[[.13,.245,.293],[.64,.228,.13],[.15,.345,.325]][style];
 const accent=[[.146,.29,.239],[.63,.255,.143],[.68,.55,.39],[.18,.24,.31],[.33,.48,.44]][p.district];
 roof=roof.map((a,i)=>a*.28+accent[i]*.72);
 if(s.id==='lumen')roof=p.index===0||p.index===4?[.31,.175,.105]:[.165,.213,.218];
 roof=artMaterial(16,roof);
let color=walls[Math.floor(hash(s.i+p.index*113,s.j+97)*walls.length)];const plaster=[[.46,.335,.235],[.85,.687,.51],[.82,.78,.67],[.51,.56,.59],[.56,.36,.235]][p.district];
 const localPlaster=geologyColor(biome,plaster,.23);
 color=artMaterial(14,s.id==='lumen'?(p.index%3===0?[.62,.56,.45]:[.55,.49,.39]):color.map((v,i)=>v*.20+localPlaster[i]*.64+palette[i]*.16));if(!grounded){block(x,base-3,z,sx,h+y-base+3,sz,color);}else{let floor=houseFloor(s,p),bottom=Math.min(base,p.floor)-3,top=y+h,wh=top-bottom,front=z-side*(sz-.19),back=z+side*(sz-.19);block(x-sx+.19,bottom,z,.19,wh,sz,color);block(x+sx-.19,bottom,z,.19,wh,sz,color);block(x,bottom,back,sx-.38,wh,.19,color);let opening=doorHalf+.31,half=(sx-.38-opening)/2;
 for(let d of [-1,1])block(x+d*(opening+half),bottom,front,half,wh,.19,color);
 block(x,y+4.1,front,opening,top-y-4.1,.19,color);block(x,floor-.40,z,sx-.19,.40,sz-.19,[.32,.29,.25]);block(x-sx+1.1,floor,z,.55,1.15,1.8,[.33,.25,.17]);block(x+sx-1.2,floor,z,.65,.72,1.25,[.38,.31,.23]);}let top=y+h,A=[x-sx-.6,top,z-sz-.6],B=[x+sx+.6,top,z-sz-.6],C=[x+sx+.6,top,z+sz+.6],D=[x-sx-.6,top,z+sz+.6],E=[x-sx-.6,top+3.8,z],F=[x+sx+.6,top+3.8,z];const timber=artMaterial(18,[.25,.178,.13]),trim=[.78,.68,.49],windowColor=artMaterial(24,p.index%2?[.91,4.,.36]:[.27,.44,.5]);
if(p.roofKind===0){
 quad(A,B,F,E,roof);quad(E,F,C,D,shade(roof,.8));tri(arr,A,E,D,shade(color,.76));tri(arr,B,C,F,shade(color,.84));
 block(x,top+3.73,z,sx+.72,.26,.24,timber);
}else if(p.roofKind===1){
 // Hip roof with a short ridge.
 const i=[x-sx*.47,top+3.15,z],j=[x+sx*.47,top+3.15,z];
 quad(A,B,j,i,roof);quad(i,j,C,D,shade(roof,.75));tri(arr,A,i,D,shade(roof,.68));tri(arr,B,C,j,shade(roof,.93));
 block(x,top+3.1,z,sx*.47,.21,.17,trim);
}else{
 block(x,top,z,sx+.4,.29,sz+.4,roof);
 for(let d of [-1,1]){
  block(x,top+.29,z+d*sz,sx+.17,.72,.17,color);
  block(x+d*sx,top+.29,z,.17,.72,sz,color);
  block(x+d*sx,top+.98,z,.24,.12,sz+.24,trim);
 }
}
block(x,top-.12,z,sx+.62,.12,sz+.62,shade(roof,.74));
if(p.trimType!==2){
 const cap=p.roofKind===2?1.68:4.12;
 block(x+sx*.65,top+.01,z+side*1.6,.59,cap,.54,[.38,.32,.28]);
 block(x+sx*.65,top+cap,z+side*1.6,.76,.3,.68,timber);
}
if(grounded&&p.storeys===2){
 const f=houseFloor(s,p),deck=f+deckRise,ax=x+stairX(p),lo=ax-stairHalf,hi=ax+stairHalf;
 const wood=shade(timber,1.6);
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
 block(x-1,deck+.007,z,2.49,.014,2.08,shade(roof,.8));
 for(let d of [-1,1]){
  block(x-1,deck+.022,z+d*1.87,2.42,.008,.052,trim);
  const back=z+side*(sz-.405);
  block(x+3*d,deck+1.24,back,1.47,2.24,.028,accent);
  block(x+3*d,deck+1.39,back-side*.04,1.23,1.94,.024,windowColor);
  block(x+3*d,deck+1.32,back-side*.082,.055,2.08,.025,timber);
 }
}
if(grounded&&p.trimType!==0){
 for(let d of [-1,1]){
  const zz=z-side*(sz+.03);
  block(x+d*sx*.68,y+4.61,zz,2.19,.16,p.trimType===1?.68:1.02,accent);
  if(p.trimType===2)for(let u=-2;u<=2;u++)block(x+d*sx*.68+u*.81,y+4.47,zz-side*.96,.4,.14,.049,u%2===0?trim:timber);
 }
}
// Local joinery, window recesses and wall furnishings stay inside the
// existing collision envelope. Long walls are divided into framed bays.
if(grounded){
 const glow=p.trimType===1?[.98,.705,.373]:[.45,.614,.66],edge=[.385,.28,.192];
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
   if(p.trimType===2)for(let a of [-1,1])block(xx+a*1.81,center-.96,back,.34,2.11,.12,accent);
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
  if(p.roofKind===0)for(let j=0;j<5;j++){
    block(wallX,top+.12+j*.67,z,.056,.13,(sz+.3)*(1-(j+.25)/5),timber);
  }
  for(const sign of [-1,1]){
    let wz=z+sign*sz*.43;
    block(wallX,y+2.15,wz,.13,2.64,1.47,timber);
    block(wallX+d*.14,y+2.31,wz,.04,2.29,1.28,artMaterial(24,style===1?[.88,.575,.285]:[.29,.42,.475]));
    block(wallX+d*.19,y+2.2,wz,.038,2.49,.07,timber);
    block(wallX+d*.19,y+3.5,wz,.038,.13,1.45,timber);
    block(wallX,y+2.11,wz,.32,.15,1.67,trim);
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
 const lip=fz-side*rampLength;
 quad([x-doorHalf,f,fz+side*.19],[x+doorHalf,f,fz+side*.19],
      [x+doorHalf,f,fz],[x-doorHalf,f,fz],trim);
 quad([x-doorHalf,f,fz],[x+doorHalf,f,fz],[x+doorHalf,y,lip],[x-doorHalf,y,lip],timber);
 for(let d of [-1,1]){
  let edge=x+d*doorHalf;
  tri(arr,[edge,f,fz],[edge,y,lip],[edge,y,fz],timber);
 }
 block(x,f+.002,z,2.35,.012,2.12,shade(roof,.78));
 block(l,f+2.82,z,.55,.1,1.79,timber);
 for(let i=-3;i<=3;i++)block(l,f+2.92,z+i*.39,.32,.38+.12*(i&1),.145,i%2?trim:roof);
 block(r,f+.72,z+1,.5,.18,.19,trim);
 for(let i=-2;i<=2;i++)block(x+i*.6,f+2.1,z+side*(sz-.42),.28,.8+.32*(i===0),.05,i%2?trim:roof);
 for(let j=1;j<sz*2-1;j++)block(x,f+.001,z-sz+j,sx-.4,.002,.014,timber);
 // Recessed upper storey, shutters, copper eaves, lintel light.
 const depth=fz-side*.04,copper=[.79,.45,.215],pane=[.97,.727,.385];
 block(x,y+4.45,depth,sx+.15,.24,.18,timber);
 block(x,y+4.26,depth,doorHalf+.79,.18,1.02,roof);
 block(x,y+3.92,depth-side*.4,.53,.21,.07,pane);
 for(let sign of [-1,1]){
  block(x+sign*(sx-.24),y,depth,.245,h,.17,timber);
  block(x+sign*(sx-.24),y+h-1.1,depth,.32,.13,.2,copper);
  block(x+sign*(doorHalf+.2),y+.18,fz,.23,.43,.42,shade(timber,1.14));
  for(let j=1;j<5;j++)block(x+sign*(sx+.015),y+j*.43,z,.069,.095,sz,[.41,.34,.28]);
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
// Landmark mast and sealed salvage cache in an open central square.
if(workshop(s)){
 if(!progress.floodlights)lampKit(block,-2.8,s.y+1.17,2);
 shedParts((x,b,z,w,h,d,c)=>block(x,s.y+b,z,w,h,d,c));
 for(let i=0;i<6;i++)block(0,s.y+.5+i*.42,2.82,3.45,.055,.06,[.27,.19,.15]);
}
if(s.id==='lumen'){
 // Radial apron and stone footpath on the level part of the shelf.
 const slate=artMaterial(20,[.22,.30,.31]),rim=[.54,.60,.54],paint=[.97,.68,.29];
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
let my=at(21,0);
 const ink=[.11,.21,.235],sun=[1.,.51,.145],milk=[.91,.87,.76];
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
 let spot=cacheSpot(s),cx=spot.x,cz=spot.z,y=grounded?cacheBase(s,spot):at(cx,cz),claimed=!!progress.claimed[s.id],color=claimed?[.27,.29,.29]:s.rare?[.88,.68,.23]:s.kind==='engine'?[.38,.70,.74]:[.44,.68,.40];if(grounded&&!claimed){
 if(s.id==='lumen'){
  color=[1.21,.57,.137];
  for(let d of [-1,1]){
   block(cx,y+.12,cz+d*.442,.32,.07,.018,color);
   block(cx+d*.598,y+.18,cz,.016,.29,.31,color);
   block(cx+d*.39,y+.76,cz,.06,.04,.46,color);
  }
 }
 
for(let d of [-1,1]){
 block(cx+d*.41,y+.02,cz,.045,.75,.49,[.47,.48,.44]);
 block(cx,y+.29,cz+d*.45,.19,.16,.025,color);
 block(cx+d*.24,y+.755,cz,.07,.105,.045,[.12,.15,.16]);
}
block(cx,y+.83,cz,.3,.055,.045,[.25,.27,.26]);
block(cx,y,cz,.60,.62,.43,[.19,.23,.24]);block(cx,y+.62,cz,.65,.13,.48,color);block(cx,y+.27,cz+.44,.13,.12,.025,color);}
let m=mesh(arr);m.x0=X;m.z0=Z;m.local=true;return m;}
function townGroundKey(s){let m=groundLeaves.get(Math.floor(s.x/60)+','+Math.floor(s.z/60)+',60');return m?'fine'+m.segments:'coarse';}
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
function drawCascade(){
 if(swim||Math.abs(pos[0]-7260)>6100||Math.abs(pos[2]-7470)>6100)return;
 if(!cascadeMesh){
  const {verts,foam}=cascadeGeometry();
  cascadeMesh=mesh(verts);cascadeFoamMesh=mesh(foam);
  for(const m of [cascadeMesh,cascadeFoamMesh]){m.x0=7260;m.z0=7470;m.local=true;}
 }
 draw(cascadeMesh);
 // The shallow foam is the only translucent piece of the cascade.
 gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 draw(cascadeFoamMesh);gl.disable(gl.BLEND);gl.depthMask(true);
}

function drawTowns(t,grounded){drawCascade();let range=grounded?Math.min(cfg.groundView*1000,Math.max(1800,cfg.groundRange*sceneryZoom*2)):8000;let visible=townList.filter(s=>townDist(s)<range);let here=lumenRange(pos[0],pos[2])<3000?townSite(townCandidate(0,0)):townAt(pos[0],pos[2]);if(here&&!visible.some(s=>s.id===here.id))visible.push(here);visible.sort((a,b)=>townDist(a)-townDist(b));let keep=new Set();for(let s of visible.slice(0,8)){keep.add(s.id);let detail=(grounded||s.id==="lumen")&&townDist(s)<550,tag=(detail?townGroundKey(s):'flight')+':'+!!progress.claimed[s.id]+':'+!!progress.floodlights,entry=townMeshes.get(s.id);if((!entry||entry.tag!==tag)&&t-lastTownBuild>100){lastTownBuild=t;let m=townGeometry(s,detail);if(entry)gl.deleteBuffer(entry.mesh.b);entry={mesh:m,tag};townMeshes.set(s.id,entry);}if(entry)draw(entry.mesh);}for(let [id,entry] of townMeshes)if(!keep.has(id)){gl.deleteBuffer(entry.mesh.b);townMeshes.delete(id);}}
