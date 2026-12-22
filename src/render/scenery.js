function drawDetails(camera,cf,cr,cu,aspect){let kmh=onGround()?0:speed*3.6;if(!cfg.density||kmh>=cfg.off||pos[1]>18000+cfg.alt||pos[1]-ground(pos[0],pos[2])>cfg.alt)return;let fade=Math.max(0,Math.min(1,(kmh-cfg.cutoff*.8)/(cfg.cutoff*.2))),tail=Math.max(0,Math.min(1,(kmh-cfg.cutoff)/(cfg.off-cfg.cutoff))),radius=(cfg.near*(1-fade)+cfg.far*fade)*1000*(1-tail);let ix=Math.floor(pos[0]/DETAIL),iz=Math.floor(pos[2]/DETAIL),range=Math.ceil(radius/DETAIL),near=[];for(let z=iz-range;z<=iz+range;z++)for(let x=ix-range;x<=ix+range;x++){let dx=(x+.5)*DETAIL-pos[0],dz=(z+.5)*DETAIL-pos[2],d=Math.hypot(dx,dz);if(d>radius+DETAIL*.71)continue;
 if(groundApproach()&&d<Math.max(DETAIL,cfg.groundRange+DETAIL*.37))continue;let forward=dx*cf[0]+dz*cf[2],side=dx*cr[0]+dz*cr[2];if(d>DETAIL*2&&(forward<-DETAIL*2||Math.abs(side)>Math.max(0,forward)*aspect*.85+DETAIL*2))continue;near.push({x,z,d})}near.sort((a,b)=>a.d-b.d);let made=0,sceneClock=performance.now();for(let t of near){let key=t.x+','+t.z,m=detailCache.get(key);if(!m&&made<2){requestScene("flight",key,t,null);made++}if(m){
 m.used=tick;
 if(m.visibleAt===undefined)m.visibleAt=sceneClock;
 const fade=Math.min(1,(sceneClock-m.visibleAt)/720)*smooth(0,DETAIL*.82,radius+DETAIL*.71-t.d);
 if(fade<1)gl.uniform1f(u.sceneryReveal,fade);draw(m);
 if(fade<1)gl.uniform1f(u.sceneryReveal,1);
}}}
// Ground-only scenery is generated per rendered terrain leaf, so bases and collisions
// use precisely the same triangles as the visible ground.
let groundLeaves=new Map(),groundScenery=new Map(),groundColliders=[],gearMesh=null,gearKey="";
