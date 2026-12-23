function bikeCandidates(dt){
 const speed=ride.air?ride.horizontal:bikeSpeed;
 const radius=2.5+(speed+7)*(dt+.085);
 bikeNearby.length=0;
 for(const p of groundColliders){
  if(Math.abs(p.x-pos[0])<=radius+p.r&&Math.abs(p.z-pos[2])<=radius+p.r)bikeNearby.push(p);
 }
}
function bailBike(){
 const direction=yaw-ride.slip,carry=Math.min(22,ride.horizontal*.48);
 const feet=ride.alt;
 tumble={bail:true,shore:[ride.shoreX,ride.shoreZ],x:pos[0],z:pos[2],yaw,grade:ride.grade,bank:ride.bank,
  vx:Math.sin(direction)*carry,vz:Math.cos(direction)*carry,
  vy:clamp(ride.vertical*.56,-8,3)+.8,feet,time:0,landed:0,
  eye:clamp(pos[1]-feet,1.45,3.8),view:ride.look};
 ride.air=ride.pop=ride.lift=ride.eye=0;
 riding=false;bikeSpeed=walkVX=walkVZ=jumpHeight=jumpVelocity=landingBob=0;jumpQueued=false;
 msg('BAILED OUT');
}
function wallNormal(x,z,bottom=-Infinity){
 const hit=(a,b)=>Number(groundBlocked(a,b,true,bottom));
 ride.nx=hit(x-.22,z)-hit(x+.22,z);
 ride.nz=hit(x,z-.22)-hit(x,z+.22);
}
function graze(dx,dz){
 const len=Math.hypot(ride.nx,ride.nz);
 if(len<1e-6){ride.hitFace=1;return false;}
 const nx=ride.nx/len,nz=ride.nz/len;
 const closing=-(dx*nx+dz*nz);
 ride.hitFace=clamp(closing,0,1);
 if(closing>.46||closing<-.01)return false;
 // Keep the tangential velocity and give the tyre a small outward kick.
 const kick=closing*1.15+.065;
 yaw=Math.atan2(dx+kick*nx,dz+kick*nz);
 ride.slip=ride.turn=0;
 if(ride.scrape<=0){
  const keep=.97*Math.sqrt(1-closing*closing);
  bikeSpeed*=keep;
  if(ride.air)ride.horizontal*=keep;
  audioImpact('hit',bikeSpeed*Math.abs(closing));
 }
 ride.scrape=.18;
 return true;
}
function airborneHit(x,z,dx,dz,alt){
 const pitch=ride.grade+ride.tilt,span=.65*Math.cos(pitch),height=.65*Math.sin(pitch);
 for(let side=-1;side<=1;side++){
  const reach=side*span;
  const wx=x+dx*reach,wz=z+dz*reach;
  const bottom=alt+side*height+(side===0?.22:0);
  if(groundBlocked(wx,wz,true,bottom)){wallNormal(wx,wz,bottom);return true;}
  for(const p of bikeNearby){
   if(p.rise<=.62)continue;
   const X=wx-p.x,Z=wz-p.z;
   if(Math.abs(X)>p.r+.2||Math.abs(Z)>p.r+.2)continue;
   const q=(X/((p.rock||p.trunk||p.r)+.14))**2+(Z/((p.rz||p.trunk||p.r)+.14))**2;
   if(q>=1)continue;
   const top=p.rise||p.treeHeight;
   if(top&&bottom>footGround(p.x,p.z)+top*(p.rock?Math.sqrt(1-q):1))continue;
   ride.nx=X/((p.rock||p.trunk||p.r)+.14)**2;
   ride.nz=Z/((p.rz||p.trunk||p.r)+.14)**2;
   if(dx*ride.nx+dz*ride.nz>=0&&ride.scrape>0)continue;
   return true;
  }
 }
 return false;
}
function bikeContact(x,z,dx,dz,speed,reach){
 let front=0,rear=0;
 const anticipation=.085*speed;
 for(const p of bikeNearby){
  const X=x-p.x,Z=z-p.z;
  const small=p.rise>0&&p.rise<=.62;
  const bound=p.r+1.2+(small?anticipation:0);
  if(Math.abs(X)>bound||Math.abs(Z)>bound)continue;
  const rx=(p.rock||p.trunk||p.r)+.14,rz=(p.rz||p.trunk||p.r)+.14;
  if(!small){
   
   const fx=X+dx*reach,fz=Z+dz*reach;
   const nx=fx/(rx*rx),nz=fz/(rz*rz);
   if(fx*nx+fz*nz<1&&dx*nx+dz*nz<0){
    ride.nx=nx;ride.nz=nz;ride.hitFace=clamp(-(dx*nx+dz*nz)/Math.max(1e-6,Math.hypot(nx,nz)),0,1);
    return false;
   }
   continue;
  }
  const along=X*dx+Z*dz,side=X*dz-Z*dx;
  const width=Math.hypot(rx*dz,rz*dx);
  if(Math.abs(side)>=width)continue;
  const amount=1-(side/width)**2;
  const rise=(p.rise+.025)*amount;
  const span=Math.hypot(rx*dx,rz*dz)*Math.sqrt(amount)+.35+anticipation;
  front=Math.max(front,rise*(1-smooth(0,span,Math.abs(along+reach))));
  rear=Math.max(rear,rise*(1-smooth(0,span,Math.abs(along-reach))));
 }
 ride.front=front;ride.rear=rear;
 return true;
}
// Estimate the energy needed to rotate the rider's centre of mass past the
// front axle. A sideways scrape transfers little forward angular momentum.
