function frame(t){requestAnimationFrame(frame);if(document.hidden===true)return;if(gl.isContextLost&&gl.isContextLost())return;if(!begun&&!active&&worker&&!crashed){warmup();return;}
 if(chunks.size>0)cgTerrainReady();let frameGround=onGround();let targetFps=frameGround?cfg.groundFps:120;if(!active&&last&&t-last<(expUI?500:180))return;if(frameGround&&active){
 // Flight follows native vsync. A fixed 120 Hz cap on 144/165 Hz
 // displays skipped refreshes unevenly and made moving views judder.
 const interval=1000/targetFps;
 if(last&&t+.6<nextGroundFrame)return;
 // Preserve fractional frame time when refresh and target rates are not multiples.
 nextGroundFrame=(last&&nextGroundFrame&&t-nextGroundFrame<interval?nextGroundFrame:t)+interval;
}else nextGroundFrame=0;let realDt=last?Math.max(.001,(t-last)/1000):.016;let dt=Math.min(realDt,.075);last=t;fps=fps*.97+.03/realDt;flushWorldStreaming(realDt*1000);tick++;tuneResolution(realDt*1000,frameGround,targetFps);tuneMaterialFiltering(frameGround);const dimensions=renderDimensions(innerWidth,innerHeight,devicePixelRatio,frameGround,cfg,frameGround?groundRenderScale:renderScale,resolutionLimits);if(c.width!==dimensions.w||c.height!==dimensions.h){c.width=dimensions.w;c.height=dimensions.h;gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)}let w=Math.max(1,gl.drawingBufferWidth),h=Math.max(1,gl.drawingBufferHeight),scale=Math.min(dimensions.scale,w/Math.max(1,innerWidth*(devicePixelRatio||1)),h/Math.max(1,innerHeight*(devicePixelRatio||1)));if(active&&!photo&&mode==="flight"){
airAdvance(dt);}if(active&&mode==="landing"){let l=landing;l.t+=dt;let t=l.t,old=pos.slice();if(t<l.brakeTime){let q=clamp(t/l.brakeTime,0,1),travel=l.brakeTime*brakeIntegral(q);pos[0]=l.start[0]+l.vx*travel;pos[2]=l.start[2]+l.vz*travel;pos[1]=l.start[1]+l.vy*travel+l.brakeLift*easeLanding(0,1,q);pitch=lerp(l.initialPitch,l.profile.tilt,easeLanding(0,.38,q))*(1-easeLanding(.52,1,q));roll=lerp(l.initialRoll,0,easeLanding(0,.8,q));yaw=l.heading;}else if(t<l.alignEnd){let liftEnd=l.brakeTime+l.liftTime,u=easeLanding(liftEnd,l.alignEnd,t);pos[0]=lerp(l.stopX,l.x,u);pos[2]=lerp(l.stopZ,l.z,u);pos[1]=lerp(l.stopY,l.clearance,easeLanding(l.brakeTime,liftEnd,t));yaw=l.heading;pitch=0;roll=0;}else{if(l.finalY===null){let finalY=l.y;for(let dx of [-7,0,7])for(let dz of [-7,0,7])finalY=Math.max(finalY,ground(l.x+dx,l.z+dz)+3);l.finalY=finalY;l.descent=Math.max(3.8,Math.min(16,Math.sqrt(Math.max(0,l.clearance-finalY))*.28))/(1+(routeState.index>=14?.12:0));}let v=easeLanding(l.alignEnd,l.alignEnd+l.descent,t);pos[0]=l.x;pos[2]=l.z;pos[1]=lerp(l.clearance,l.finalY,v);pitch=roll=0;if(v>=1){pos[1]=l.finalY;audioImpact('ship',Math.hypot(l.vy,(l.clearance-l.finalY)/l.descent));mode="landed" ;if(!guideOn||townDist(LUMEN)>3600)msg("LANDED · READY TO EXPLORE")}}if(mode==="landing"&&t<l.alignEnd)pos[1]=Math.max(pos[1],flightSurface(pos[0],pos[2])+7);let moved=Math.hypot(pos[0]-old[0],pos[1]-old[1],pos[2]-old[2]);distance+=moved;speed=mode==="landed"?0:moved/Math.max(.001,dt);}if(active&&mode==="takeoff"){// Match the outgoing velocity at the end of the vertical launch.
 const old=pos.slice(),t=launch.t=launch.t+dt>5-1e-8?5:launch.t+dt,u=smooth(0,2.6,t),q=clamp((t-2.2)/2.8,0,1);
 const v=q*q*(3-2*q),tail=2.8*q*q*(q-1)*85;
 const horizontal=110*v+tail*Math.cos(.18);
 pos[1]=launch.p[1]+launch.lift*u+65*v+tail*Math.sin(.18);
 pitch=.18*v;pos[0]=launch.p[0]+Math.sin(yaw)*horizontal;pos[2]=launch.p[2]+Math.cos(yaw)*horizontal;
 const moved=Math.hypot(pos[0]-old[0],pos[1]-old[1],pos[2]-old[2]);
 distance+=moved;speed=t>=5?85:moved/dt;
 if(t>=5){airReset();windX=windY=windZ=0;mode="flight";launch=null;landing=null;clearGroundScenery();if(performance.now()>=routeAlertEnd)msg("FLIGHT CONTROL RESTORED")}}if(active&&mode==="walk"&&!photo&&tumble)riderStep(dt);else if(active&&mode==="walk"&&!photo&&!swim&&riding)bikeStep(dt);else if(active&&mode==="walk"&&!photo&&!swim&&!riding){let a=(held("forward")?1:0)-(held("back")?1:0),b=(held("right")?1:0)-(held("left")?1:0),sprint=held("sprint"),max=sprint?11:4.8,n=Math.max(1,Math.hypot(a,b)),alpha=1-Math.exp(-dt*(a||b?9:13));yaw+=((held("lookRight")?1:0)-(held("lookLeft")?1:0))*dt*1.5;pitch=clamp(pitch+((held("lookUp")?1:0)-(held("lookDown")?1:0))*dt,-1.35,1.35);walkVX+=((Math.sin(yaw)*a+Math.cos(yaw)*b)*max/n-walkVX)*alpha;walkVZ+=((Math.cos(yaw)*a-Math.sin(yaw)*b)*max/n-walkVZ)*alpha;if(jumpQueued&&jumpHeight<=.001){jumpVelocity=5.8;jumpHeight=.001;}jumpQueued=false;if(jumpHeight>0||jumpVelocity>0){jumpHeight+=(jumpVelocity-7.25*dt)*dt;jumpVelocity-=14.5*dt;if(jumpHeight<=0){landingBob=Math.min(.16,Math.abs(jumpVelocity)*.019);audioFootstep(true,Math.abs(jumpVelocity));jumpHeight=jumpVelocity=0;}}let ox=pos[0],oz=pos[2],steps=Math.max(1,Math.ceil(Math.hypot(walkVX,walkVZ)*dt/.18));let oldFoot=footGround(pos[0],pos[2]);function pass(x,z){if(groundBlocked(x,z,false,oldFoot+jumpHeight))return false;let h=footGround(x,z);if(h<=.1||h-oldFoot>=Math.max(.40,jumpHeight+.22)||oldFoot-h>=Math.max(.6,jumpHeight+.5)||waterAt(x,z)>=.65)return false;oldFoot=h;return true;}for(let i=0;i<steps&&(walkVX||walkVZ);i++){let x=pos[0]+walkVX*dt/steps,z=pos[2]+walkVZ*dt/steps;if(pass(x,z)){pos[0]=x;pos[2]=z;}else{if(pass(x,pos[2]))pos[0]=x;else walkVX=0;if(pass(pos[0],z))pos[2]=z;else walkVZ=0;}}let actual=Math.hypot(pos[0]-ox,pos[2]-oz)/Math.max(dt,.001),stride=sprint?2.6:1.8;let oldStep=Math.floor(walkPhase/Math.PI);walkPhase+=actual*dt*Math.PI*2/stride;if(jumpHeight<=.001&&actual>.7&&Math.floor(walkPhase/Math.PI)!==oldStep)audioFootstep(false);let amp=clamp(actual/max,0,1)*(jumpHeight>0?0:1),zoomFade=1/Math.max(1,viewFocal/.90);walkBob+=(Math.sin(walkPhase*2)*(sprint?.085:.043)*amp-walkBob)*(1-Math.exp(-dt*14));walkSway+=(Math.sin(walkPhase)*(sprint?.055:.027)*amp-walkSway)*(1-Math.exp(-dt*10));landingBob*=Math.exp(-dt*12);pos[1]=oldFoot+1.72+jumpHeight;}if(active&&swim&&!photo)swimStep(dt);if(photo)photoStep(dt);updateExp(t,dt);if(performance.now()-audioLastUpdate>(active?75:400))updateEnvAudio();watchGoals(dt);campaignTick(dt);if(campaignOn())campaignHud(t);boostFX+=((active&&mode==="flight"?air.spool*(1-air.brake):0)-boostFX)*(1-Math.exp(-dt*5));speedFX+=((active&&(mode==="flight"||mode==="landing")?clamp(Math.log1p(speed/150)/4,0,1):0)-speedFX)*(1-Math.exp(-dt*3));viewFocal+=((mode==="walk"?0.90*Math.pow(6,held("zoom")?Math.max(groundZoom,0.65):groundZoom):1.25-.065*speedFX-.045*boostFX)-viewFocal)*(1-Math.exp(-dt*8));if(gain){targetAudio(gain.gain,active&&musicEnabled&&!recordingMode?1.05*musicLevel/85:0,.35);if(musicFilter)targetAudio(musicFilter.frequency,swim?230:cockpit&&mode==='flight'?400:460,.55);if(musicPan.length&&tick%6===0){let l=ac.listener,fx=Math.sin(yaw),fz=-Math.cos(yaw);if(l.forwardX){l.forwardX.setTargetAtTime(fx,ac.currentTime,.35);l.forwardZ.setTargetAtTime(fz,ac.currentTime,.35);}else if(l.setOrientation)l.setOrientation(fx,0,fz,0,1,0);}}let f=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],r=[Math.cos(yaw),0,-Math.sin(yaw)],up=cross(f,r),rr=r.map((v,i)=>v*Math.cos(roll)+up[i]*Math.sin(roll)),uu=up.map((v,i)=>v*Math.cos(roll)-r[i]*Math.sin(roll));// Rotate visual airframe about its wing axis without rotating momentum.
if(mode==='flight'||mode==='landing'){
 const fade=mode==='flight'?1:1-smooth(0,.42,landing.t);
 const a=fade*clamp(air.incidence+air.buffet*.003*Math.sin(31*windClock),-1.505-pitch,1.505-pitch);
 const cf0=Math.cos(a),sf0=Math.sin(a),old=f;
 f=f.map((v,i)=>v*cf0+uu[i]*sf0);uu=uu.map((v,i)=>v*cf0-old[i]*sf0);
}
let fog=swim?[.045,.23,.28]:worldFog();gl.clearColor(...fog,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);let chaseF=f;
if(mode==='flight'||mode==='landing'){
 const angle=clamp(pitch,-1.235,1.365),flat=Math.cos(angle);
 const follow=.35*(1-smooth(1.05,1.29,Math.abs(pitch)));
 chaseF=norm([lerp(Math.sin(yaw)*flat,f[0],follow),lerp(Math.sin(angle),f[1],follow),lerp(Math.cos(yaw)*flat,f[2],follow)]);
}
let camera=pos.map((v,i)=>v-chaseF[i]*(34+2*boostFX+1.5*speedFX)+up[i]*12);if(mode==="landing"&&landing){let t=landing.t,end=landing.alignEnd+(landing.descent||5),blend=easeLanding(0,Math.min(1.0,landing.brakeTime*.5),t)*(1-easeLanding(landing.alignEnd,end,t)),pull=landing.profile.pull*blend;let heading=landing.heading;let steady=[pos[0]-Math.sin(heading)*(34+pull),pos[1]+12+pull*.35,pos[2]-Math.cos(heading)*(34+pull)];camera=camera.map((v,i)=>lerp(v,steady[i],blend));}let requiredLift=mode==="walk"?0:Math.max(0,Math.max(0,height(camera[0],camera[2]))+5-camera[1]);cameraLift=Math.max(requiredLift,cameraLift*Math.exp(-dt*3));camera[1]+=cameraLift;if(mode==="walk"){let fade=1/Math.max(1,viewFocal/.90);camera=[pos[0]+r[0]*walkSway*fade,pos[1]+(walkBob-landingBob)*fade,pos[2]+r[2]*walkSway*fade];}if((riding||tumble)&&!photo){if(riding)camera=bikeViewOrigin();let a=tumble?riderPitch():bikeViewPitch();f=[Math.sin(yaw)*Math.cos(a),Math.sin(a),Math.cos(yaw)*Math.cos(a)];}let cf=mode==="walk"?f:norm(pos.map((v,i)=>v+chaseF[i]*32-camera[i]));if(cockpit&&mode==='flight'&&!photo){camera=pos.map((v,i)=>v+f[i]*2.5+uu[i]*1.5);cf=f;}if(photo){camera=photo.p.slice();cf=[Math.sin(photo.yaw)*Math.cos(photo.pitch),Math.sin(photo.pitch),Math.cos(photo.yaw)*Math.cos(photo.pitch)];}cf=actionView(camera,cf);let cr=norm(cross([0,1,0],cf)),cu=cross(cf,cr);if(mode==='flight'&&!cockpit&&!photo){
 // Keep the horizon readable while giving the chase camera a fraction of bank.
 const lean=roll*.094+air.buffet*.004*Math.sin(windClock*24);
 cr=cr.map((v,i)=>v*Math.cos(lean)+cu[i]*Math.sin(lean));cu=cross(cf,cr);
}
if(tumble&&!tumble.bail&&!photo){
 let a=(tumble.bank<0?-1:1)*.19*smooth(0,.27,tumble.time)*(1-smooth(.06,.65,tumble.landed));
 cr=cr.map((v,i)=>v*Math.cos(a)+cu[i]*Math.sin(a));cu=cross(cf,cr);
}if(cockpit&&mode==='flight'&&!photo){cr=rr;cu=uu;}updatePlanarReflection(camera,cf,cr,cu,fog,w,h,t/1000,realDt);drawSky(camera,cf,cr,cu,fog,w/h,t/1000);currentCamera=camera;updateBeams(camera,f,uu);gl.uniform3fv(u.eye,camera);gl.uniform3fv(u.forward,cf);gl.uniform3fv(u.right,cr);gl.uniform3fv(u.up,cu);gl.uniform3fv(u.fog,fog);gl.uniform1f(u.aspect,w/h);gl.uniform1f(u.focal,viewFocal);gl.uniform1f(u.groundZoomFactor,mode==="walk"?Math.max(1,viewFocal/.90):1);gl.uniform1f(u.qualityFX,cfg.effects);gl.uniform1f(u.surfaceDetail,cfg.effects===2&&scale>.65?1:0);gl.uniform1f(u.worldTime,t/1000);gl.uniform1f(u.dayLight,worldLight);gl.uniform1f(u.solarPhase,expDay?expedition.clock:.5);gl.uniform1f(u.weatherHaze,swim?0:worldWeather.strength);gl.uniform1f(u.cloudVeil,!swim&&cfg.clouds&&(!onGround()||cfg.groundClouds)?cloudEntry:0);gl.uniform1f(u.underSea,swim?1:0);let ix=Math.floor(pos[0]/SIZE),iz=Math.floor(pos[2]/SIZE),origin=ix+','+iz;
const root=15360;let lodX=photo?camera[0]:pos[0],lodZ=photo?camera[2]:pos[2];zoomLOD=mode==="walk"?Math.min(2.6,Math.max(1,Math.sqrt(viewFocal/.90))):1;sceneryZoom=mode==="walk"?Math.min(3.2,Math.max(1,viewFocal/.90)):1;const contact=groundApproach();
const nearTarget=contact?1:!swim&&cfg.density&&cfg.groundPlants&&(photo||speed<180)?
 closeSceneryWeight((photo?camera:pos)[1]-ground(lodX,lodZ),photo?0:speed):0;
groundReveal+=clamp(nearTarget-groundReveal,-dt*1.6,dt/(contact?2.4:.8));
const grounded=contact||groundReveal>.01;
let reveal=easeLanding(0,1,groundReveal);gl.uniform1f(u.sceneryReveal,1);let nextGroundLeaves=new Map(),groundVisible=[],localVillage=grounded?townAt(pos[0],pos[2],650):null;
function node(x,z,size){return terrainNode(x,z,size,lodX,lodZ);}
let buildStart=performance.now(),made=0;
function ready(tile){let m=chunks.get(tile.k);if(m){m.used=tick;return true}if(pending.has(tile.k))return false;if(worker){if(pending.size>=6)return false;pending.set(tile.k,tick);worker.postMessage({...tile,epoch});}else{if(made>=1||(chunks.size&&performance.now()-buildStart>5))return false;chunks.set(tile.k,uploadTerrain(buildTerrain(tile.x,tile.z,tile.segments,tile.size)));made++;return true;}return false}
function visible(tile){
 // At 180 m underwater fog transmits less than one part in a thousand.
 if(swim&&tile.dist>tile.size*.5+180)return false;
 if(grounded&&tile.dist<Math.max(95,tile.size*.72))return true;let m=chunks.get(tile.k),lo=m?m.minY-200-Math.min(900,tile.size*.05):0,hi=m?m.maxY+Math.min(1400,tile.size*.08):16000,dy=(lo+hi)*.5-camera[1],dx=tile.cx-camera[0],dz=tile.cz-camera[2],rad=Math.hypot(tile.size*.71,(hi-lo)*.5),depth=dx*cf[0]+dy*cf[1]+dz*cf[2],side=dx*cr[0]+dy*cr[1]+dz*cr[2],vertical=dx*cu[0]+dy*cu[1]+dz*cu[2];return !(depth+rad<0||Math.abs(side)>Math.max(0,depth)*w/h/viewFocal+rad*(1+w/h)||Math.abs(vertical)>Math.max(0,depth)/viewFocal+rad*1.8)}
// Only a few airborne quadtree transitions may begin per frame. During
// landing and ground play the exact selected leaf remains the sole surface.
let terrainLeaves=[];
// groundReady() requires the 60 m leaves containing x/z +/-18 m.
// A low-detail 960 or 240 m parent can otherwise fall just outside
// the nominal center-distance threshold while covering an exit probe.
// Only those intersecting parents are mandatory once on the ground,
// not a wider LOD ring or extra high-speed landing approach work.
function requiredGroundTile(tile,x,z){
 const size=tile.size;
 return size>60&&tile.x*size<=x+18&&(tile.x+1)*size>x-18&&tile.z*size<=z+18&&(tile.z+1)*size>z-18;
}
let terrainTransitions=0;const transitionBudget=lodTransitionBudget(cfg.quality,realDt);
const selectionScale=swim?0:currentLodScale(),selectionReach=terrainDetailReach(cfg.quality,grounded,selectionScale),selectionArea=lodAreaMultiplier(cfg.quality,selectionScale);
function terrainDraw(m,mask=0,planes=null){
 // Reflections collect the original selected partition, even when a
 // main-view draw is skipped. Never alter seam, residency or ground leaves.
 if(mask>=0)recordReflectionTerrain(m,camera);
 const land=!planes||detailBoundsVisible(m.seamStage?m.seamStage.drawBounds:m.baseDrawBounds,camera,planes);
 const water=!!m.water&&(!planes||detailBoundsVisible(m.water.drawBounds,camera,planes));
 if(!land&&!water)return;
 if(mask!==0)gl.uniform1f(u.lodFade,mask);
 if(land&&m.styleB&&terrainStyleAttribute>=0){
  gl.bindBuffer(gl.ARRAY_BUFFER,m.styleB);gl.enableVertexAttribArray(terrainStyleAttribute);
  gl.vertexAttribPointer(terrainStyleAttribute,2,gl.BYTE,true,0,0);
 }
 if(land)draw(m);
 if(land&&m.styleB&&terrainStyleAttribute>=0){gl.disableVertexAttribArray(terrainStyleAttribute);gl.vertexAttrib2f(terrainStyleAttribute,0,0);}
 if(water)draw(m.water);
 if(mask!==0)gl.uniform1f(u.lodFade,0);
}
function visit(tile,checked=false){
 if(!checked&&!visible(tile))return;
 if(!ready(tile))return;
 const m=chunks.get(tile.k),runway=runwayApproachTile(tile);
 let split=runway||(tile.size>SIZE&&tile.dist<tile.size*(m.split?2.68:2.2)*selectionReach)||(grounded&&tile.size<=SIZE&&tile.size>60&&tile.dist<({1920:900,960:550,480:320,240:150,120:125}[tile.size]||0)*[.85,1.2,1.65][cfg.groundDetail]*(tile.dist<150?1:zoomLOD)*(m.split?1.12:1)*selectionArea);
 if(!split&&grounded&&tile.size>60&&tile.dist<=tile.size*.5+18&&onGround()&&!swim&&!photo&&requiredGroundTile(tile,lodX,lodZ))split=true;
 if(grounded&&tile.size>60&&tile.dist<650){
  let village=localVillage;if(village&&Math.abs(tile.cx-village.x)<tile.size*.5+110&&Math.abs(tile.cz-village.z)<tile.size*.5+110)split=true;
 }
 let mix=m.lodMix??(m.split?1:0),children=[],complete=false;
 if(split||mix>0){
  for(let j=0;j<2;j++)for(let i=0;i<2;i++)children.push(node(tile.x*2+i,tile.z*2+j,tile.size/2));
  children.sort((a,b)=>a.dist-b.dist);complete=true;
  for(let child of children)if(split?!ready(child):!chunks.has(child.k))complete=false;
 }
 if(!complete)split=false;
 const canBlend=complete&&!grounded&&!runway&&tile.size>SIZE&&transitionBudget>0&&active;
 const changed=split?mix<1:mix>0;
 // A slow frame used to disable blending and commit EVERY newly ready
 // quadtree split/merge immediately. That could rebuild/upload dozens of
 // seam meshes in that same already-slow frame. Preserve the current valid
 // coverage and allow only a bounded number of airborne topology changes.
 // Ground/landing and runway refinement stay immediate and collision-safe.
 if(complete&&!grounded&&!runway&&tile.size>SIZE&&active&&changed){
  const maxChanges=transitionBudget>=5?2:1;
  if(terrainTransitions<maxChanges){
   mix=canBlend?terrainLodMix(mix,split,realDt):split?1:0;
   terrainTransitions++;
  }
 }else if(!complete||grounded||runway||!active||tile.size<=SIZE)mix=split?1:0;
 m.lodMix=mix;m.split=split;
 if(complete&&mix>0&&mix<1){
  // Complementary pixel masks avoid double-depth surfaces and keep water
  // on the same LOD as its owning terrain throughout the transition.
  terrainLeaves.push({m,mask:-mix});
  for(const child of children){let c=chunks.get(child.k);c.used=tick;terrainLeaves.push({m:c,mask:mix});}
  return;
 }
 if(complete&&mix>=1){
  for(const child of children)visit(child);
  return;
 }
 terrainLeaves.push({m,mask:0});
 if(grounded){
  nextGroundLeaves.set(tile.x+","+tile.z+","+tile.size,m);
  if(tile.size<=480)groundVisible.push({tile,m});
 }
}

let roots=[],rx=Math.floor(lodX/root),rz=Math.floor(lodZ/root),viewDistance=(onGround()?cfg.groundView:cfg.view)*1000,rradius=Math.ceil(viewDistance/root);for(let z=rz-rradius;z<=rz+rradius;z++)for(let x=rx-rradius;x<=rx+rradius;x++){let n=node(x,z,root);if(n.dist<=viewDistance+root*.5&&visible(n))roots.push(n)}roots.sort((a,b)=>a.dist-b.dist);
// Alternate priority with the normal nearest-first traversal.
if(worker&&!grounded&&!photo&&mode==='flight'&&speed>=95&&tick%2===0)requestFlightRoot(roots,ready);
updateCanopy(camera,grounded);gl.uniform1f(u.cloudShade,contact?cfg.groundClouds:cfg.clouds);gl.uniform1f(u.groundTextures,cfg.groundTextures);gl.uniform1f(u.groundPixels,h);gl.uniform1f(u.groundMaterial,reveal);gl.uniform1f(u.landPass,1);for(let n of roots)visit(n,true);terrainLeaves=selectTerrainSeams(terrainLeaves,grounded);const terrainPlanes=detailFrustum(cf,cr,cu,w/h,viewFocal);for(const {m,mask} of terrainLeaves)terrainDraw(m,mask,terrainPlanes);gl.uniform1f(u.landPass,0);gl.uniform1f(u.groundMaterial,0);const nearCoverage=grounded&&!swim?new Map():null;
if(contact)groundLeaves=nextGroundLeaves;
if(grounded&&!swim){
 if(landing)for(const leaf of groundVisible){
  const k=sceneryLeafKey(leaf.tile,landing);
  if(k!==leaf.tile.k)leaf.tile={...leaf.tile,k};
 }
 drawGroundScenery(groundVisible,camera,cf,cr,cu,w/h,contact,nearCoverage);
}
// Reclaim a few old GPU buffers at a time, rather than deleting an
// entire cache in one frame. Keep the active leaf and reflection buffers.
if(tick%8===4||meshBytes>[48,96,160][cfg.quality]*1048576)
 pruneTerrainCache(tick,[48,96,160][cfg.quality]*1048576);
if(tick%4===1)scanTowns(t);if(tick%4===3)scanRelics(t);if(!swim){drawTowns(t,contact,camera,terrainPlanes);drawRelics(contact);drawLandmarks(t,contact);}
drawStations(camera);drawWildlife(t,cf,cr,cu,w/h);pruneSiteMeshCache();drawSeaFloor();drawBicycle();if(tick%8===1)updateTownHUD(true);serviceSiteSurvey(t,true);if(!swim&&(!onGround()||cfg.groundPlants>0))drawDetails(camera,cf,cr,cu,w/h,realDt,nearCoverage);pruneFlightScenery();serviceSiteSurvey(t);if(!swim){if(mode==="walk"&&park){let saved=pos;pos=park.p;drawShip([Math.cos(park.yaw),0,-Math.sin(park.yaw)],[0,1,0],[Math.sin(park.yaw),0,Math.cos(park.yaw)],camera);pos=saved}else if(!cockpit||mode!=="flight"||photo)drawShip(rr,uu,f,camera);drawLandingGear(camera);}drawHalos(cf,cr,cu,w,h);drawClouds(camera,cf,cr,cu,fog,w/h,t/1000);drawMotion(dt);drawExpFX(t,dt,cf,cr,cu);drawBloom(w,h,realDt);if(shot){shot=false;saveScreenshot();}if(tick%8===1){expHUD();if(mode==='walk'&&!swim&&!tumble&&!progress.bicycle){let b=bicycleSite(townAt(pos[0],pos[2]));if(b&&Math.hypot(b.x-pos[0],b.z-pos[2])<3)msg(keyLabel(bindings.bike.find(Boolean))+' · DISCOVER LOST BICYCLE');}}flightDisplay(t);aimAt(camera,cf,cr,cu,w/h);if(tick%8===1||mode==="flight"&&tick%3===1)updateNotice(flightError||flightWarning()||(performance.now()<messageUntil?groundMessage:!$('guide').hidden?'':riding||swim||tumble||campaignOn()&&mode==="walk"?'':mode==="walk"?`${progress.bicycle?"ON FOOT · "+keyLabel(bindings.bike.find(Boolean))+" SUMMON BIKE":"ON FOOT"} · SHIP ${Math.round(Math.hypot(pos[0]-park.p[0],pos[2]-park.p[2]))} M · ${keyLabel(bindings.board.find(Boolean))} BOARD${nearbyFeatureText()}`:mode==="landed"?(groundReady()?`LANDED · ${keyLabel(bindings.board.find(Boolean))} EXIT · ${keyLabel(bindings.land.find(Boolean))} TAKE OFF`:"LANDED · LOADING LOCAL TERRAIN"):mode==="landing"?(landing.t<landing.brakeTime?"LANDING · RETRO BRAKING":landing.t<landing.alignEnd?"LANDING · SITE ALIGNMENT":"LANDING · CONTROLLED DESCENT"):flash>0?'TERRAIN WARNING':''),t)}updateQuickGuide();loadLocation();requestAnimationFrame(frame);
