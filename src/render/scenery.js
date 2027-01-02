// Maintain a bounded outer ring of cheap tree silhouettes. Extra full
// detail range follows the adaptive LOD headroom; collider reach is separate.
function forestDetailRadius(radius,quality,density,tail){
 return density<2||quality===0?radius:radius+Math.min(radius*.75,quality===2?3000:1800)*(1-tail);
}
// Use one radius rule for selection and completed-worker requests. A photo
// camera is independent of the parked/frozen player; don't cull its trees
// using the player's altitude, speed or location.
function flightSceneRadius(settings,kmh,scale){
 if(!settings.density||kmh>=settings.off)return 0;
 const fade=Math.max(0,Math.min(1,(kmh-settings.cutoff*.8)/(settings.cutoff*.2)));
 const tail=Math.max(0,Math.min(1,(kmh-settings.cutoff)/(settings.off-settings.cutoff)));
 return (settings.near*(1-fade)+settings.far*fade)*1000*(1-tail)*lodAreaMultiplier(settings.quality,scale);
}
// Conservative 3D AABB/frustum test. The worker supplies actual bounds
// including tree crowns outside their tile footprint, so steep/downward
// views don't lose scenery to a ground-plane-only angular test.
function detailFrustum(cf,cr,cu,aspect,focal){
 const planes=[[...cf,.08]],horizontal=aspect/focal,vertical=1/focal;
 for(const [axis,spread] of [[cr,horizontal],[cu,vertical]])for(const sign of [-1,1])
  planes.push([cf[0]*spread+axis[0]*sign,cf[1]*spread+axis[1]*sign,cf[2]*spread+axis[2]*sign,0]);
 return planes;
}
function detailBoundsVisible(bounds,camera,planes){
 if(!bounds)return true;
 const dx=(bounds[0]+bounds[3])*.5-camera[0],dy=(bounds[1]+bounds[4])*.5-camera[1],dz=(bounds[2]+bounds[5])*.5-camera[2];
 const rx=(bounds[3]-bounds[0])*.5+1,ry=(bounds[4]-bounds[1])*.5+1,rz=(bounds[5]-bounds[2])*.5+1;
 for(const [x,y,z,offset] of planes)
  if(dx*x+dy*y+dz*z+Math.abs(x)*rx+Math.abs(y)*ry+Math.abs(z)*rz<offset)return false;
 return true;
}
// Airborne close-ups use the existing terrain leaf meshes. Do not ask for
// detailed scatter while crossing the entire near ring in a few frames.
function closeSceneryWeight(agl,velocity){
 return (1-smooth(30,125,agl))*(1-smooth(95,180,velocity));
}
// Only the tiles touching the ship clearance disk need different geometry.
// Tile descriptors belong to the terrain cache and must stay immutable here.
function sceneryLeafKey(tile,site){
 const reach=tile.size*.5+22;
 if(!site||Math.abs(tile.cx-site.x)>reach||Math.abs(tile.cz-site.z)>reach)return tile.k;
 return tile.k+'@'+site.x+','+site.z;
}
// Each flight mesh covers 8 x 8 of the smallest terrain leaves. Record
// only replacements that survived the existing ground submission budget.
function markSceneryPatches(map,x,z,size,fraction){
 const i=Math.floor(x/DETAIL),j=Math.floor(z/DETAIL),key=i+','+j;
 let patch=map.get(key);
 if(!patch){patch=new Float32Array(64);map.set(key,patch)}
 const start=(z-j*DETAIL)/60*8+(x-i*DETAIL)/60;
 for(let n=0;n<size/60;n++)patch.fill(fraction,start+n*8,start+n*8+size/60);
}
// Merge adjacent runs. Most meshes still submit once. Negative reveal
// draws exactly the pixels left uncovered by the positive near mask.
function drawSceneryPatches(m,patch,reveal){
 if(!patch||!m.ends){
  if(reveal<1)gl.uniform1f(u.sceneryReveal,reveal);
  draw(m);
  if(reveal<1)gl.uniform1f(u.sceneryReveal,1);
  return;
 }
 let first=0,end=0,weight=0;
 function flush(){
  if(end>first&&weight<1){
   gl.uniform1f(u.sceneryReveal,weight>0?-weight:reveal);
   draw(m,first,end-first);
  }
  first=end;
 }
 for(let i=0;i<64;i++){
  if(m.ends[i]===end)continue;
  if(weight!==patch[i]){flush();weight=patch[i]}
  end=m.ends[i];
 }
 flush();gl.uniform1f(u.sceneryReveal,1);
}
// Prioritize a first representation over a second LOD of the same cell.
// Bias by at most one tile so a turn cannot starve the nearby surroundings.
function requestFlightCoverage(near,center,cf,radius,outer){
 if(!sceneWorkAvailable())return 0;
 const missing=[];
 for(const t of near){
  if(t.base||t.proxy)continue;
  const forward=((t.x+.5)*DETAIL-center[0])*cf[0]+((t.z+.5)*DETAIL-center[2])*cf[2];
  t.priority=t.d-Math.max(-DETAIL,Math.min(DETAIL,forward*.65));
  missing.push(t);
 }
 missing.sort((a,b)=>a.priority-b.priority);
 let made=0;
 for(const t of missing){
  if(!sceneWorkAvailable())break;
  const distant=outer>radius&&t.d>radius+DETAIL*.355;
  if(requestScene(distant?'distant':'flight',distant?'far:'+t.key:t.key,t,null)&&++made===2)break;
 }
 return made;
}
function drawDetails(camera,cf,cr,cu,aspect,frameSeconds=.016,nearCoverage=null){
 const center=photo?camera:pos,kmh=photo||onGround()?0:speed*3.6;
 if(!cfg.density||kmh>=cfg.off||center[1]>18000+cfg.alt||center[1]-ground(center[0],center[2])>cfg.alt)return;
 const radius=flightSceneRadius(cfg,kmh,currentLodScale()),tail=Math.max(0,Math.min(1,(kmh-cfg.cutoff)/(cfg.off-cfg.cutoff)));
 const outer=forestDetailRadius(radius,cfg.quality,cfg.density,tail),ix=Math.floor(center[0]/DETAIL),iz=Math.floor(center[2]/DETAIL),range=Math.ceil(outer/DETAIL)+1,near=[],far=[];
 const sceneClock=performance.now(),planes=detailFrustum(cf,cr,cu,aspect,viewFocal);
 for(let z=iz-range;z<=iz+range;z++)for(let x=ix-range;x<=ix+range;x++){
  const dx=(x+.5)*DETAIL-center[0],dz=(z+.5)*DETAIL-center[2],d=Math.hypot(dx,dz);
  if(d>outer+DETAIL*.71)continue;
  const key=x+','+z;
  const coverage=nearCoverage?.get(key);
  if(coverage&&coverage.every(v=>v>=1))continue;
  const base=detailCache.get(key),proxy=detailCache.get('far:'+key);
  // A camera aimed nearly straight down has a wide ground footprint. Use
  // exact bounds for loaded tiles below and don't reject pending tiles by
  // horizontal camera axes in steep views.
  if(!base&&!proxy&&d>DETAIL*2&&Math.abs(cf[1])<.45){
   const forward=dx*cf[0]+dz*cf[2],side=dx*cr[0]+dz*cr[2];
   if(forward<-DETAIL*2||Math.abs(side)>Math.max(0,forward)*aspect*.85+DETAIL*2)continue;
  }
  const baseVisible=!!base&&detailBoundsVisible(base.bounds,camera,planes),proxyVisible=!!proxy&&detailBoundsVisible(proxy.bounds,camera,planes);
  if((base||proxy)&&!baseVisible&&!proxyVisible)continue;
  (d<=radius+DETAIL*.71?near:far).push({x,z,d,coverage,key,base,proxy,baseVisible,proxyVisible});
 }
 near.sort((a,b)=>a.d-b.d);far.sort((a,b)=>a.d-b.d);
 let made=requestFlightCoverage(near,center,cf,radius,outer);
 function render(t,m,bound,mask=0){
  m.used=tick;
  if(!m.n||!(m===t.base?t.baseVisible:t.proxyVisible))return;
  if(m.visibleAt===undefined)m.visibleAt=sceneClock;
  const reveal=Math.min(1,(sceneClock-m.visibleAt)/720)*smooth(0,DETAIL*.82,bound+DETAIL*.71-t.d);
  if(mask!==0)gl.uniform1f(u.lodFade,mask);
  drawSceneryPatches(m,t.coverage,reveal);
  if(mask!==0)gl.uniform1f(u.lodFade,0);
 }
 for(let t of near){
  let key=t.key,m=t.base;
  if(m&&outer>radius&&t.d>radius-DETAIL*.35&&!t.proxy&&made<2&&sceneWorkAvailable()&&requestScene("distant","far:"+key,t,null))made++;
  if(t.proxy&&!m&&made<2&&sceneWorkAvailable()&&requestScene("flight",key,t,null))made++;
  renderPair(t);
 }
 // Blend in both directions across a distance band. Also limit the
 // per-frame change when either mesh first finishes streaming.
 function renderPair(t){
  const m=t.base,proxy=t.proxy;
  if(!m||!proxy){
   if(m||proxy)render(t,m||proxy,outer);
   if(m)m.treeMix=1;
   return;
  }
  // A late partner must not snap a still-fading cell to full opacity.
  const since=Math.min(m.visibleAt??sceneClock,proxy.visibleAt??sceneClock);
  m.visibleAt=proxy.visibleAt=since;
  const target=1-smooth(0,DETAIL*.71,t.d-radius);
  const old=m.treeMix??0,step=Math.min(.25,frameSeconds/.45);
  const mix=m.treeMix=old+Math.max(-step,Math.min(step,target-old));
  if(mix===1)render(t,m,outer);
  else if(mix===0)render(t,proxy,outer);
  else{render(t,m,outer,mix);render(t,proxy,outer,-mix)}
 }
 // Limit extra tiles and give near/ground work priority. Keep the far ring
 // subordinate to the existing quality settings, including adaptive low mode.
 if(outer>radius){
  const cap=cfg.quality===2?92:56;
  for(let t of far.slice(0,cap)){
   let key='far:'+t.key,proxy=t.proxy,m=proxy||t.base;
   if(!proxy&&made<2&&sceneWorkAvailable()&&requestScene("distant",key,t,null))made++;
   if(m)renderPair(t);
  }
 }
}
// Ground-only scenery is generated per rendered terrain leaf, so bases and collisions
// use precisely the same triangles as the visible ground.
let groundLeaves=new Map(),groundScenery=new Map(),groundColliders=[],gearMesh=null,gearKey="";
