function queueBikeJump(){ride.pop=.19;}
function bikeKick(grade){
 // Tilt the impulse away from steep terrain while preserving forward travel.
 const down=clamp(-grade,0,1.5);
 // Separate from the trail without adding a forward boost on each jump.
 const impulse=5.65;
 ride.horizontal+=impulse*Math.sin(down);
 ride.vertical+=impulse*Math.cos(down);
 ride.tilt=Math.max(ride.tilt,.28);
 ride.pop=0;ride.manual=1;ride.lock=0;
}
function landBike(h,slope){
 const normal=1/Math.hypot(1,slope);
 const impact=Math.max(0,(ride.horizontal*slope-ride.vertical)*normal);
 const along=(ride.horizontal+ride.vertical*slope)*normal;
 bikeSpeed=Math.max(0,along);
 ride.air=ride.lift=ride.eye=ride.eyeV=ride.tracked=ride.contact=ride.vY=ride.manual=0;
 ride.alt=h;ride.lock=.09;ride.grade=Math.atan(slope);
 ride.compression=Math.min(.14,impact*.014);
 landingBob=Math.min(.14,impact*.014);
 if(impact>1.4)audioImpact('spring',impact);
}
function bikeJumpStep(step,dx,dz,h,brake){
 const n=Math.max(1,Math.ceil(step*ride.horizontal/.15)),dtAir=step/n;
 for(let i=0;i<n;i++){
  const ds=ride.horizontal*dtAir,x=pos[0]+dx*ds,z=pos[2]+dz*ds,y=ds?footGround(x,z):h;
  const alt=ride.alt+ride.vertical*dtAir-4.905*dtAir*dtAir;
  ride.vertical-=9.81*dtAir;
  if(airborneHit(x,z,dx,dz,alt)){
   if(graze(dx,dz)){
    ride.alt=Math.max(h,alt);ride.lift=ride.alt-h;
    if(alt<=h)landBike(h,(h-footGround(pos[0]-dx*.45,pos[2]-dz*.45))/.45);
    break;
   }
   ride.lift=Math.max(0,ride.alt-h);
   bikeImpact(dx,dz,ride.hitFace,ride.grade,brake);
   ride.air=0;return h;
  }
  // Crossing a stream in midair is allowed. Only stop if we touch water.
  if(y<=0||bikeDeepWater(x,z,y)){
   let surface=0;
   if(y>0){
    const mix=biomeMix(x,z),bed=naturalHeight(x,z,mix);
    surface=hydrology(x,z,bed,mix[0])?.level??y;
   }
   if(alt<=surface+.05){
    pos[0]=ride.shoreX;pos[2]=ride.shoreZ;
    h=footGround(pos[0],pos[2]);ride.horizontal=0;
    landBike(h,0);msg('WATER LANDING · BACK ON SHORE');break;
   }
  }else if(!groundBlocked(x,z,true)){
   ride.shoreX=x;ride.shoreZ=z;
  }
  pos[0]=x;pos[2]=z;h=y;ride.alt=alt;
  ride.lift=Math.max(0,alt-h);
  bikeSpin=(bikeSpin+ride.spinSpeed*dtAir/.34)%(2*Math.PI);
  bikeSpeed=Math.hypot(ride.horizontal,ride.vertical);
  if(alt<=h+1e-6){
   landBike(h,(h-footGround(x-dx*.45,z-dz*.45))/.45);
   break;
  }
 }
 ride.eye=ride.lift;
 return h;
}
