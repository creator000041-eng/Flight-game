function toggleBike(){
 if(tumble)return;
 if(mode!=='walk'||swim){msg('BICYCLE AVAILABLE ON DRY LAND ONLY');return;}
 if(riding){
  if(ride.air){bailBike();return;}
  // Find a place for both feet, including when stopped on a small rock.
  let spot=clearDismount(pos[0],pos[2]);
  if(!spot){msg('MOVE TO CLEAR GROUND TO DISMOUNT');return;}
  riding=false;bikeSpeed=walkVX=walkVZ=walkBob=walkSway=landingBob=jumpHeight=jumpVelocity=0;
  jumpQueued=false;pos=spot;
  msg('BICYCLE STOWED');return;
 }
 if(!progress.bicycle&&!trailLoan()){
  const b=bicycleSite(townAt(pos[0],pos[2]));
  if(!b||Math.hypot(pos[0]-b.x,pos[2]-b.z)>3){
   msg(progress.unlimited||Object.keys(progress.legendary).length?'LOOK IN THE CENTER OF ANY VILLAGE':'CHECK THE REPAIR SHED AT A LEGENDARY DRIVE SITE');return;
  }
  progress.bicycle=true;saveProgress();
  msg('BICYCLE UNLOCKED · '+keyLabel(bindings.bike.find(Boolean))+' TO RIDE');return;
 }
 const x=pos[0],z=pos[2],dx=Math.sin(yaw),dz=Math.cos(yaw);
 if(jumpHeight>.01||jumpVelocity>0||houseAt(x,z)||waterAt(x,z)>.35||groundBlocked(x,z)){
  msg('FIND CLEAR, DRY GROUND TO SUMMON');return;
 }
 // Check the space occupied by both wheels before the first physics step.
 for(const d of [-.65,.65]){
  const a=x+d*dx,b=z+d*dz;
  if(groundBlocked(a,b,false,-Infinity,false)||bikeDeepWater(a,b)){msg('TURN TO FACE CLEAR GROUND');return;}
 }
 for(const k in ride)ride[k]=0;
 riding=true;bikeSpeed=bikeSpin=walkVX=walkVZ=walkBob=walkSway=landingBob=jumpHeight=jumpVelocity=0;
 jumpQueued=false;pitch=0;ride.grade=Math.atan2(footGround(x+dx*.65,z+dz*.65)-footGround(x-dx*.65,z-dz*.65),1.3);
 ride.base=footGround(x,z);pos[1]=ride.base+1.86;
 messageUntil=0;notice.textContent='';notice.style.opacity='0';noticeKey='';
}
function clearDismount(x,z){
 const base=footGround(x,z);
 if(!groundBlocked(x,z)&&!waterAt(x,z))return [x,base+1.72,z];
 for(const r of [.55,1.1,1.8,2.5])for(let i=0;i<12;i++){
  const a=yaw+i*Math.PI/6,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;
  if(groundBlocked(px,pz,false,-Infinity,false)||waterAt(px,pz))continue;
  const y=footGround(px,pz);
  if(Math.abs(y-base)>1.75)continue;
  let clear=true;
  for(let d=.16;d<r;d+=.16)if(groundBlocked(x+Math.cos(a)*d,z+Math.sin(a)*d,true)){clear=false;break;}
  if(clear)return [px,y+1.72,pz];
 }
 return null;
}
// Use the loaded ground height where no pool or river can reach the sample.
// The exact procedural calculation still runs at shorelines and stream beds.
function bikeDeepWater(x,z,y){
 if(lumenRange(x,z)<4000)return (y!==undefined&&y>175)?false:lumenBed(x,z)<170.76;
 if(y>3){
  const k=region(x,z);
  let possible=lowlandSites.has(k)||!!localFeature(x,z,k,0);
  if(!possible&&riverFactor(k)){
   for(const e of cellEdges(Math.floor(x/hydroGrid),Math.floor(z/hydroGrid))){
    const a=x-e.x,b=z-e.z,t=sat((a*e.dx+b*e.dz)/(e.L*e.L));
    if((e.outlet&&Math.hypot(x-e.to.x,z-e.to.z)<130)||riverOffset(e,x,z,t)<=1.16*e.width){possible=true;break;}
   }
  }
  if(!possible)return false;
 }
 const mix=biomeMix(x,z),h=naturalHeight(x,z,mix);
 if(h<=0)return true;
 const w=hydrology(x,z,h,mix[0]);
 return !!w&&w.depth>.24;
}
// Build a conservative list for this frame, then test the individual wheel paths.
const bikeNearby=[];
