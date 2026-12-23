// Maintain a bounded outer ring of cheap tree silhouettes. Extra full
// detail range follows the adaptive LOD headroom; collider reach is separate.
function forestDetailRadius(radius,quality,density,tail){
 return density<2||quality===0?radius:radius+Math.min(radius*.75,quality===2?3000:1800)*(1-tail);
}
function drawDetails(camera,cf,cr,cu,aspect,frameSeconds=.016){
 let kmh=onGround()?0:speed*3.6;
 if(!cfg.density||kmh>=cfg.off||pos[1]>18000+cfg.alt||pos[1]-ground(pos[0],pos[2])>cfg.alt)return;
 let fade=Math.max(0,Math.min(1,(kmh-cfg.cutoff*.8)/(cfg.cutoff*.2))),tail=Math.max(0,Math.min(1,(kmh-cfg.cutoff)/(cfg.off-cfg.cutoff))),radius=(cfg.near*(1-fade)+cfg.far*fade)*1000*(1-tail)*lodAreaMultiplier(cfg.quality,currentLodScale());
 let outer=forestDetailRadius(radius,cfg.quality,cfg.density,tail),ix=Math.floor(pos[0]/DETAIL),iz=Math.floor(pos[2]/DETAIL),range=Math.ceil(outer/DETAIL)+1,near=[],far=[];
 const grounded=groundApproach(),sceneClock=performance.now();
 for(let z=iz-range;z<=iz+range;z++)for(let x=ix-range;x<=ix+range;x++){
  let dx=(x+.5)*DETAIL-pos[0],dz=(z+.5)*DETAIL-pos[2],d=Math.hypot(dx,dz);
  if(d>outer+DETAIL*.71)continue;
  if(grounded&&d<Math.max(DETAIL,groundSceneryReach()+DETAIL*.37))continue;
  let forward=dx*cf[0]+dz*cf[2],side=dx*cr[0]+dz*cr[2];
  if(d>DETAIL*2&&(forward<-DETAIL*2||Math.abs(side)>Math.max(0,forward)*aspect*.85+DETAIL*2))continue;
  (d<=radius+DETAIL*.71?near:far).push({x,z,d});
 }
 near.sort((a,b)=>a.d-b.d);far.sort((a,b)=>a.d-b.d);
 let made=0;
 function render(t,m,bound,mask=0,paired=false){
  m.used=tick;
  if(m.visibleAt===undefined)m.visibleAt=sceneClock;
  const reveal=(paired?1:Math.min(1,(sceneClock-m.visibleAt)/720))*smooth(0,DETAIL*.82,bound+DETAIL*.71-t.d);
  if(reveal<1)gl.uniform1f(u.sceneryReveal,reveal);
  if(mask!==0)gl.uniform1f(u.lodFade,mask);
  draw(m);
  if(mask!==0)gl.uniform1f(u.lodFade,0);
  if(reveal<1)gl.uniform1f(u.sceneryReveal,1);
 }
 for(let t of near){
  let key=t.x+','+t.z,m=detailCache.get(key);
  if(!m&&made<2){requestScene("flight",key,t,null);made++}
  // Keep the proxy while the full detail mesh streams, then crossfade
  // between the two silhouettes with complementary pixel coverage.
  let proxy=detailCache.get('far:'+key);
  if(proxy&&m&&fps>=20&&frameSeconds<=.075){
   if(m.proxyBlendAt===undefined)m.proxyBlendAt=sceneClock;
   let mix=smooth(0,450,sceneClock-m.proxyBlendAt);
   if(mix<1){if(mix>0)render(t,m,outer,mix,true);else m.used=tick;render(t,proxy,outer,mix>0?-mix:0,true);}
   else {m.visibleAt=Math.min(m.visibleAt??sceneClock,sceneClock-720);render(t,m,outer);}
  }else if(m)render(t,m,outer);
  else if(proxy)render(t,proxy,outer);
 }
 // Limit extra tiles and give near/ground work priority. Keep the far ring
 // subordinate to the existing quality settings, including adaptive low mode.
 if(outer>radius){
  const cap=cfg.quality===2?92:56;
  for(let t of far.slice(0,cap)){
   let base=t.x+','+t.z,key='far:'+base,proxy=detailCache.get(key),m=proxy||detailCache.get(base);
   if(!proxy&&made<2){requestScene("distant",key,t,null);made++}
   if(m)render(t,m,outer);
  }
 }
}
// Ground-only scenery is generated per rendered terrain leaf, so bases and collisions
// use precisely the same triangles as the visible ground.
let groundLeaves=new Map(),groundScenery=new Map(),groundColliders=[],gearMesh=null,gearKey="";
