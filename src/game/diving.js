function seaDepth(x,z){return Math.max(0,-naturalHeight(x,z));}
function toggleSwim(){if(tumble)return;if(riding){msg('DISMOUNT THE BICYCLE FIRST');return;}if(mode!=='walk'){msg('EXIT THE SHIP BEFORE DIVING');return;}if(swim){expDistancePos=null;pos=[swim.shore[0],footGround(...swim.shore)+1.72,swim.shore[1]];swim=null;walkVX=walkVZ=jumpHeight=jumpVelocity=0;groundZoom=0;msg('BACK ON SHORE');return;}let chosen=null;for(let d of [3,6,10,15,20,28]){for(let j=0;j<12;j++){let a=j*Math.PI/6,x=pos[0]+Math.sin(a)*d,z=pos[2]+Math.cos(a)*d,depth=seaDepth(x,z);if(depth>=2.5&&depth<=45){chosen=[x,z];break;}}if(chosen)break;}if(!chosen){msg('APPROACH A SHALLOW OCEAN SHORE TO DIVE');return;}expDistancePos=null;swim={shore:[pos[0],pos[2]]};pos=[chosen[0],-1.15,chosen[1]];walkVX=walkVZ=jumpHeight=jumpVelocity=0;msg('SWIM IN THE DIRECTION YOU LOOK · '+keyLabel(bindings.dive.find(Boolean))+' RETURN TO SHORE');}
function swimStep(dt){
 const a=Number(!!held('forward'))-Number(!!held('back'));
 const b=Number(!!held('right'))-Number(!!held('left'));
 const n=Math.max(1,Math.hypot(a,b));
 yaw+=(Number(!!held('lookRight'))-Number(!!held('lookLeft')))*dt*1.5;
 pitch=clamp(pitch+(Number(!!held('lookUp'))-Number(!!held('lookDown')))*dt,-1.35,1.35);
 const drive=3.8*dt/n;
 const dx=(Math.sin(yaw)*a+Math.cos(yaw)*b)*drive;
 const dz=(Math.cos(yaw)*a-Math.sin(yaw)*b)*drive;
 const dy=(a*Math.sin(pitch)*2.6/n+(Number(!!held('jump'))-Number(!!held('sprint')))*2.5)*dt;
 // Slide along the sides of the hull. Check the roof independently so a
 // diver touching a beam can still back out or descend.
 function move(x,z){
  const depth=seaDepth(x,z);
  if(depth<=2||depth>=55||Math.hypot(x-swim.shore[0],z-swim.shore[1])>=450)return false;
  const y=Math.max(pos[1],.65-depth);
  if(wreckBlocked(x,y,z))return false;
  pos[0]=x;pos[1]=y;pos[2]=z;return true;
 }
 if((dx||dz)&&!move(pos[0]+dx,pos[2]+dz)&&dx&&dz){
  move(pos[0]+dx,pos[2]);move(pos[0],pos[2]+dz);
 }
 const y=clamp(pos[1]+dy,Math.max(-45,.65-seaDepth(pos[0],pos[2])),-.55);
 if(!wreckBlocked(pos[0],y,pos[2]))pos[1]=y;
 jumpQueued=false;walkBob=walkSway=0;
}
// Sediment patches are continuous world-space values at shared vertices.
// The old per-cell random tint drew an 8 m checkerboard underwater.
function seaFloorTint(x,z){
 const f=.76+.24*(.65*noise(x/47,z/47)+.35*noise(x/15+71,z/15-19));
 return [.39*f,.47*f,.38*f];
}
function buildSeaFloor(x0,z0){
 const a=[],S=36,step=8,xs=x0-112,zs=z0-112,pts=[],colors=[];
 for(let j=0;j<=S;j++)for(let i=0;i<=S;i++){
  const x=xs+i*step,z=zs+j*step;
  pts.push([x-x0,Math.min(.02,naturalHeight(x,z)),z-z0]);
  colors.push(seaFloorTint(x,z));
 }
 // Interpolate through the actual shared vertices, including both sides of
 // each diagonal. Retain original mesh, footprint and ground collision.
 function emit(i,j,k){for(const q of [i,j,k])a.push(...pts[q],...colors[q]);}
 for(let j=0;j<S;j++)for(let i=0;i<S;i++){
  const q=j*(S+1)+i,r=q+1,s=q+S+1,v=q+S+2;
  if(Math.min(pts[q][1],pts[r][1],pts[s][1],pts[v][1])>=0)continue;
  emit(q,r,s);emit(r,v,s);
 }
 return a;
}
function drawSeaFloor(){
 if(!swim)return;const x0=Math.floor(pos[0]/64)*64,z0=Math.floor(pos[2]/64)*64,k=x0+','+z0;
 if(k!==swimMeshKey){
  swimMeshKey=k;if(swimMesh)gl.deleteBuffer(swimMesh.b);
  swimMesh=mesh(buildSeaFloor(x0,z0));swimMesh.local=true;swimMesh.x0=x0;swimMesh.z0=z0;
 }
 if(swimMesh){gl.uniform1f(u.groundMaterial,1);draw(swimMesh);gl.uniform1f(u.groundMaterial,0);}
}
// Journal and chart share the same persisted discovery records.
