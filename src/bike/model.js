const rimUnit=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)]);
function bikeTube(a,p,q,r,c){
 const v=norm(sub(q,p)),u=norm(cross(v,Math.abs(v[1])>.9?[1,0,0]:[0,1,0])),w=cross(v,u);
 let A,D,start,end;
 for(let i=0;i<=8;i+=r<=.007?2:1){
  let B=start,C=end;
  if(i<8){
   const [co,si]=rimUnit[i],x=r*(u[0]*co+w[0]*si),y=r*(u[1]*co+w[1]*si),z=r*(u[2]*co+w[2]*si);
   B=[p[0]+x,p[1]+y,p[2]+z];C=[q[0]+x,q[1]+y,q[2]+z];
  }
  if(i){tri(a,A,B,C,c);tri(a,A,C,D,c);}else{start=B;end=C;}
  A=B;D=C;
 }
}
let bikeFork,bikeCrank;
function buildBike(){
 let a=[];
 const paint=artMaterial(32,[.21,.235,.245]),bronze=artMaterial(30,[.49,.395,.295]),ink=artMaterial(32,[.065,.085,.105]),rubber=artMaterial(34,[.034,.041,.052]),alloy=artMaterial(30,[.64,.71,.75]),ivory=artMaterial(32,[.49,.52,.51]);
 const tube=(p,q,r,c)=>bikeTube(a,p,q,r,c);
 const box=(x,y,z,w,h,d,c)=>geometryBuilder(a).block(x,y-h,z,w,h*2,d,c);
 function ring(x,r,width,col,n=40){
  const stride=width<.01?2:1, sides=8/stride;
  const band=Array.from({length:sides},(_,j)=>artShade(col,.88+.12*rimUnit[j*stride][0]));
  let first,prev;
  for(let i=0;i<=n;i++){
   let next=first;
   if(i<n){
    const t=i*2*Math.PI/n,cy=Math.cos(t),sz=Math.sin(t);
    next=Array.from({length:sides},(_,j)=>{
     const [radial,side]=rimUnit[j*stride],R=r+radial*width;
     return [x+side*width,R*cy,R*sz];
    });
   }
   if(i===0)first=next;
   else for(let j=0;j<sides;j++){
    const k=(j+1)%sides;
    tri(a,prev[j],prev[k],next[k],band[j]);
    tri(a,prev[j],next[k],next[j],band[j]);
   }
   prev=next;
  }
 }
 const crank=[0,.36,-.12],seat=[0,.84,-.24],head=[0,.87,.45],low=[0,.735,.48];
 tube(crank,seat,.029,paint);tube(seat,head,.032,paint);tube(crank,low,.048,paint);
 tube(low,head,.049,ink);tube([0,.769,.472],[0,.82,.461],.051,bronze);
 tube([0,.585,.24],[0,.65,.344],.049,ivory);
 tube(seat,[0,1.02,-.285],.019,alloy);tube([0,.84,-.24],[0,.875,-.249],.033,ink);
 for(let d of [-1,1]){
  let hub=[d*.065,.34,-.65];
  tube(hub,[d*.045,.36,-.12],.017,ink);
  tube(hub,[d*.047,.69,-.325],.016,paint);
  tube([d*.047,.69,-.325],seat,.017,paint);
  tube([d*.054,1.02,-.385],[d*.009,1.015,-.14],.039,rubber);
  tube([d*.056,1,-.37],[d*.016,.987,-.22],.009,bronze);
  tube([.089,.36+d*.086,-.12],[.089,.34+d*.047,-.65],.006,alloy);
 }
 box(0,.966,-.369,.042,.018,.014,[.94,.09,.035]);
 tube([0,.472,-.085],[0,.635,-.128],.041,ivory);
 tube([0,.635,-.128],[0,.674,-.139],.024,bronze);
 tube([0,.54,-.103],[0,.578,-.113],.043,ink);
 bikeModel=mesh(a);a=[];
 // Fork and controls rotate about the steering axis at the head tube.
 for(let d of [-1,1]){
  const leg=y=>[d*.066,y,.17-y*.4];
  tube(leg(0),leg(.236),.032,ink);tube(leg(.23),leg(.39),.023,bronze);
  tube(leg(.07),leg(.128),.033,paint);
  tube(leg(.39),[0,.39,.014],.031,ink);
  tube([0,.726,.052],[d*.25,.76,.002],.014,alloy);
  tube([d*.23,.758,.006],[d*.367,.766,-.018],.022,rubber);
  tube([d*.342,.765,-.014],[d*.354,.766,-.016],.023,bronze);
  tube([d*.219,.757,.008],[d*.234,.758,.005],.019,ink);
  tube([d*.224,.751,.01],[d*.25,.728,.064],.009,ink);
  tube([d*.25,.728,.064],[d*.327,.735,.05],.007,alloy);
  const cable=[[d*.237,.736,.055],[d*.176,.667,.17],[d*.06,.56,.185],[0,.465,.044]];
  for(let i=1;i<cable.length;i++)tube(cable[i-1],cable[i],.004,rubber);
 }
 tube([0,.39,.014],[0,.697,-.089],.023,ink);
 tube([0,.697,-.089],[0,.726,.052],.027,ink);
 box(0,.73,.05,.041,.031,.024,paint);box(0,.734,.077,.029,.018,.005,ivory);
 bikeFork=mesh(a);a=[];
 ring(.089,.086,.009,alloy,24);
 for(let d of [-1,1]){
  tube([d*.11,0,0],[d*.11,.17*d,0],.014,ink);
  tube([d*.11,.17*d,0],[d*.182,.17*d,0],.011,alloy);
  box(.17*d,.17*d,0,.05,.014,.046,bronze);
  for(let i=-1;i<=1;i++)tube([.089,0,0],[.089,.08*d*Math.cos(i),.08*d*Math.sin(i)],.009,ink);
 }
 tube([-.11,0,0],[.11,0,0],.022,ink);
 bikeCrank=mesh(a);a=[];
 ring(0,.304,.036,rubber,56);ring(0,.273,.018,rubber,48);
 for(let d of [-1,1]){
  ring(.028*d,.289,.005,artMaterial(34,[.15,.155,.16]),48);
  ring(.016*d,.267,.003,alloy);
  for(let i=0;i<14;i++){
   let t=(i*2+(d>0?1:0))*Math.PI/14;
   tube([d*.047,.025*Math.cos(t+.55),.025*Math.sin(t+.55)],[0,.264*Math.cos(t),.264*Math.sin(t)],.0022,alloy);
  }
 }
 tube([-.079,0,0],[.079,0,0],.027,bronze);
 ring(-.052,.08,.007,alloy,24);
 for(let i=0;i<6;i++){
  let t=i*Math.PI/3;
  tube([-.052,0,0],[-.052,.08*Math.cos(t),.08*Math.sin(t)],.005,alloy);
 }
 for(let i=0;i<48;i++){
  let t=i*Math.PI/24,y=.338*Math.cos(t),z=.338*Math.sin(t);
  tube([-.014,y,z],[.014,y,z],.004,artMaterial(34,[.08,.09,.10]));
 }
 box(0,.236,0,.009,.013,.038,bronze);
 bikeWheel=mesh(a);
}
function stationBicycle(){
 const s=outpostAt(pos[0],pos[2]);
 if(!s?.trail)return null;
 const released=campaignOn()&&stations[operation().site]===s&&operation().type==='ride';
 const release=released?1:fieldAction?.kind==='rack'?smooth(.25,1,fieldAction.t):0;
 return {x:s.x+10,z:s.z+39.25-release*.54,rack:true,release};
}
function drawBicycle(){
 if(!onGround()||swim)return;
 if(tumble?.bail)return;
 const b=tumble||(riding?{x:pos[0],z:pos[2]}:stationBicycle()||bicycleSite(townAt(pos[0],pos[2],100)));
 if(!b||Math.hypot(b.x-pos[0],b.z-pos[2])>160)return;
 if(!bikeModel)buildBike();
 const angle=tumble?tumble.yaw:riding?yaw:b.rack?Math.PI/2:.7,grade=tumble?tumble.grade:riding?ride.grade+ride.bobAngle+ride.tilt:0;
 const bank=tumble?lerp(tumble.bank,tumble.bank<0?-1.48:1.48,smooth(0,.43,tumble.time)):riding?ride.bank:0;
 const mix=(a,b,t)=>{if(!t)return a;const c=Math.cos(t),s=Math.sin(t);return [a[0]*c+b[0]*s,a[1]*c+b[1]*s,a[2]*c+b[2]*s];};
 const move=(p,d,k)=>p.map((v,i)=>v+d[i]*k);
 const right=[Math.cos(angle),0,-Math.sin(angle)],flat=[Math.sin(angle),0,Math.cos(angle)];
 const F=mix(flat,[0,1,0],grade),up=cross(F,right),U=mix(up,right,bank),R=cross(U,F);
 const origin=[b.x-currentCamera[0],(riding?ride.base:footGround(b.x,b.z))+(tumble?.27*Math.abs(Math.sin(bank)):riding?ride.lift+(ride.air?0:.65*Math.abs(Math.sin(ride.tilt))):0)-currentCamera[1],b.z-currentCamera[2]];
 const place=(m,p,r,u0,f,t=0)=>{
  gl.uniform3fv(u.shipR,r);gl.uniform3fv(u.shipU,mix(u0,f,t));gl.uniform3fv(u.shipF,mix(f,u0,-t));
  gl.uniform3fv(u.shipOffset,p);draw(m);
 };
 gl.uniform1f(u.shipMode,1);
 place(bikeModel,origin,R,U,F);
 const axle=move(origin,U,.34),spin=riding?bikeSpin:(b.release||0)*1.6;
 place(bikeWheel,move(axle,F,-.65),R,U,F,spin);
 place(bikeCrank,move(move(origin,U,.36),F,-.12),R,U,F,riding?ride.crank:.63);
 const steer=riding?ride.steer:0,fr=mix(R,F,-steer),ff=mix(F,R,steer);
 const pivot=move(axle,F,.48);
 place(bikeFork,pivot,fr,U,ff);
 place(bikeWheel,move(pivot,ff,.17),fr,U,ff,spin);
 gl.uniform1f(u.shipMode,0);
}


