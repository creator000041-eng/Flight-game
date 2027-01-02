function drawLandingGear(camera){if(mode!=="landed"&&mode!=="walk"&&!(mode==="landing"&&landing.t>landing.alignEnd&&pos[1]-landing.y<18))return;let p=mode==="walk"&&park?park.p:pos,heading=mode==="walk"&&park?park.yaw:yaw,cs=Math.cos(heading),sn=Math.sin(heading),key=(mode==="landing"?p.map(v=>Math.round(v*4)/4).join(","):p.join(","))+":"+heading+":"+(groundLeaves.get(Math.floor(p[0]/60)+","+Math.floor(p[2]/60)+",60")?.segments||0);if(key!==gearKey){if(gearMesh)gl.deleteBuffer(gearMesh.b);let a=[],col=artMaterial(30,[.30,.34,.36]);function post(x,z,top,bottom,r){for(let i=0;i<8;i++){let t=i*Math.PI/4,u=(i+1)*Math.PI/4,A=[x+Math.cos(t)*r,top,z+Math.sin(t)*r],B=[x+Math.cos(u)*r,top,z+Math.sin(u)*r],C=[x+Math.cos(u)*r,bottom,z+Math.sin(u)*r],D=[x+Math.cos(t)*r,bottom,z+Math.sin(t)*r];tri(a,A,B,C,col);tri(a,A,C,D,col)}}for(let [lx,lz] of [[0,3],[-2.3,-4],[2.3,-4]]){let x=lx*cs+lz*sn,z=-lx*sn+lz*cs,y=mode==="landing"?Math.min(p[1]-1.2,Math.max(p[1]-3.8,walkGround(p[0]+x,p[2]+z))):walkGround(p[0]+x,p[2]+z);post(x,z,p[1]-.32,y+.14,.15);post(x,z,y+.18,y-.12,.64);for(let i=0;i<8;i++){let t=i*Math.PI/4,u=(i+1)*Math.PI/4;tri(a,[x,y+.18,z],[x+Math.cos(t)*.64,y+.18,z+Math.sin(t)*.64],[x+Math.cos(u)*.64,y+.18,z+Math.sin(u)*.64],col)}}gearMesh=mesh(a);gearMesh.local=true;gearMesh.x0=p[0];gearMesh.z0=p[2];gearKey=key;}draw(gearMesh)}
// Eight shared contact slots for trees, rocks and structure footprints.
// Size >=1024 packs structure height and half-width; no new uniforms.
const canopySlots=Array.from({length:8},(_,i)=>gl.getUniformLocation(program,'treeShade['+i+']'));
// Selection uses the minimum distance to the caster footprint OR the
// bounded sun-projected shadow. At low sun, a building outside the old
// 44 m caster cutoff can shade a visible path; no more than eight sources
// are uploaded, and missing streamed scenery never affects collisions.
function groundShadowSources(colliders,camera,solids=[],sun=null){
 const near=[];
 const px=sun?-sun[0]/Math.max(.16,sun[1]):0,pz=sun?-sun[2]/Math.max(.16,sun[1]):0,plen=Math.hypot(px,pz);
 for(const list of [colliders,solids])for(const p of list){
  if(!p.treeHeight&&!p.rock&&!p.sx)continue;
  const x=p.x-camera[0],z=p.z-camera[2];
  const dx=p.sx?Math.max(0,Math.abs(x)-p.sx):x,dz=p.sx?Math.max(0,Math.abs(z)-(p.sz||p.sx)):z;
  const contactD=p.sx&&!p.sz?Math.max(0,Math.hypot(x,z)-p.sx)**2:dx*dx+dz*dz;
  let d=contactD;
  if(plen>.001&&contactD<6400){
   const height=p.sx?Math.max(.5,Math.min(48,p.height||6)):p.treeHeight?p.treeHeight*.86:p.rock*.72;
   const scale=Math.min(height,36/plen),sx=px*scale,sz=pz*scale;
   const dotShift=sx*sx+sz*sz;
   const along=Math.max(p.treeHeight&&!p.sx?.42:0,Math.min(1,(-x*sx-z*sz)/Math.max(.0001,dotShift)));
   const qx=-x-sx*along,qz=-z-sz*along;
   const rx=p.sx|| (p.treeHeight?Math.max(.6,p.treeHeight*.19):p.rock*.85);
   const rz=p.sz||rx;
   let projected;
   if(p.sx&&p.sz)projected=Math.max(0,Math.abs(qx)-rx)**2+Math.max(0,Math.abs(qz)-rz)**2;
   else projected=Math.max(0,Math.hypot(qx,qz)-rx)**2;
   d=Math.min(d,projected);
  }
  if(d>1936)continue;
  let i=near.length;
  while(i>0&&near[i-1].d>d)i--;
  if(i>=8)continue;
  const size=p.sx?1024+32*Math.round(2*Math.max(.5,Math.min(48,p.height||6)))+p.sx:p.treeHeight||-p.rock;
  near.splice(i,0,{x,z,d,size,depth:p.sx?p.sz||0:0});
  if(near.length>8)near.pop();
 }
 return near;
}
function foundationSources(camera){
 const solids=[],x=camera[0],z=camera[2];
 const box=(s,a,b,sx,sz,height=6)=>solids.push({x:s.x+a,z:s.z+b,sx,sz,height});
 const round=(s,a,b,r,height)=>solids.push({x:s.x+a,z:s.z+b,sx:r,sz:0,height});
 const town=townAt(x,z,52);
 if(town)for(const p of town.buildings)box(town,p.x,p.z,p.sx,p.sz,(p.h||6)+1.5);
 if(town&&workshop(town))box(town,0,0,5,4,4);
 const site=outpostAt(x,z);
 if(site){
  if(site.rescue){box(site,-34,32,5,2.8,2.4);box(site,41,40,3,3,3);}
  else{
   box(site,-12,44,7,5);box(site,28,41,7,4);box(site,-54,34,2,1.5,3);box(site,-30,36,1.4,1.3,15);
   if(site.ruins){round(site,-20,-32,1.75,7.5);round(site,20,-32,1.75,7.5);if(site!==stations.vault)box(site,0,-33,4.2,1.65);}
   if(site.lens)box(site,0,-33,3,3.6,7);
   if(site.trail){const [a,,b]=site.trail.at(-1);box(site,a,b+10,5,4);}
  }
 }
 for(const s of lmList){
  if(Math.abs(s.x-x)>100||Math.abs(s.z-z)>100)continue;
  if(s.kind==='observatory'){round(s,0,-17,11,19);round(s,-13,13,1.4,8);round(s,13,13,1.4,8);}
  if(s.kind==='temple'){for(const a of [-22,-11,11,22])for(const b of [-17,17])round(s,a,b,2.9,17);for(const a of [-22,22])for(const b of [-10,0,10])box(s,a,b,2.5,4,7);}
  if(s.kind==='arch')for(const a of [-19,19])round(s,a,-17,5,19);
  if(s.kind==='monolith')for(let j=0;j<5;j++)round(s,17*Math.sin(j*Math.PI*2/5),17*Math.cos(j*Math.PI*2/5),2.8,13+j*3);
 }
 return solids;
}
function updateCanopy(camera,grounded){
 if(!grounded||cfg.groundTextures<2)return;
 const phase=expDay?expedition.clock:.5;
 const solarY=Math.sin((phase-.25)*Math.PI*2);
 const direct=smooth(.015,.19,solarY)*worldLight*(1-.84*worldWeather.strength);
 const near=groundShadowSources(groundColliders,camera,foundationSources(camera),direct>.005?boundedSunDirection(phase):null);
 for(let i=0;i<8;i++){
  const t=near[i];
  if(t){
   const weight=(1-smooth(26,44,Math.sqrt(t.d)))*(1-smooth(5,9,i));
   // Quarter-metre half-depth for boxes, zero for cylinders; fraction is fade.
   gl.uniform4f(canopySlots[i],t.x,t.z,t.size,t.size>=1024?Math.round(t.depth*4)+weight*.99:weight);
  }else gl.uniform4f(canopySlots[i],0,0,1,0);
 }
}
// Ground-only hero LOD. Pick actual nearby trees, not every tree in a tile.
function selectHeroTrees(pool,x,z,settings,previous=new Set()){
 if(settings.quality===0||settings.groundDetail<1||settings.groundTextures<2)return [];
 const level=settings.quality===1?0:settings.groundTextures===3?2:1;
 const radius=[32,48,62][level],limit=[2,3,4][level],budget=[40000,60000,80000][level];
 const choices=[];
 for(const t of pool){
  if(!Number.isInteger(t.triangles)||t.triangles<1||t.triangles>20000)continue;
  const d=Math.hypot(t.x-x,t.z-z),retained=previous.has(t.key);
  if(d<=radius+(retained?4:0))choices.push({...t,d,rank:d-(retained?4:0)});
 }
 choices.sort((a,b)=>a.rank-b.rank||a.d-b.d||a.key.localeCompare(b.key));
 const selected=[],used=new Set();let tris=0;
 for(const t of choices){
  if(selected.length>=limit)break;
  if(used.has(t.key)||tris+t.triangles>budget)continue;
  used.add(t.key);selected.push(t);tris+=t.triangles;
 }
 return selected;
}
function groundHeroPlan(leaves,nearRange,sceneTime){
 const byTile=new Map(),keep=new Set();
 const pool=[];
 if(mode==='walk'&&!swim&&importedModelAtlasReady&&cfg.groundDetail>0&&cfg.quality>0&&cfg.groundTextures>=2){
  for(const {tile} of leaves){
   if(tile.size>120||tile.dist>=tile.size*.5+nearRange+5)continue;
   const g=groundScenery.get(tile.k);
   if(!g||g.revealStart===undefined||sceneTime-g.revealStart<240)continue;
   for(const t of g.heroTrees){
    if(t.count<=0||t.first<0||t.first+t.count>g.n||!heroModelMeshes[t.id])continue;
    pool.push({...t,tileKey:tile.k,key:t.id+':'+t.x+':'+t.y+':'+t.z});
   }
  }
 }
 for(const t of selectHeroTrees(pool,pos[0],pos[2],cfg,new Set(groundHeroMeshes.keys()))){
  let m=groundHeroMeshes.get(t.key);
  if(!m){
   const a=[];
   if(!emitPackedTree(a,heroModelMeshes[t.id],0,t.y,0,t.height,t.phase,t.shade,.005,t.width))continue;
   const vertices=new Float32Array(a);m=mesh(vertices);m.x0=t.x;m.z0=t.z;m.local=true;m.bounds=sceneBounds(vertices,t.x,t.z);
   groundHeroMeshes.set(t.key,m);
  }
  keep.add(t.key);
  if(!byTile.has(t.tileKey))byTile.set(t.tileKey,[]);
  byTile.get(t.tileKey).push({...t,mesh:m});
 }
 for(const [key,m] of groundHeroMeshes)if(!keep.has(key)){gl.deleteBuffer(m.b);groundHeroMeshes.delete(key);}
 for(const list of byTile.values())list.sort((a,b)=>a.first-b.first);
 return byTile;
}
// Missing metadata is conservatively visible. A replacement hero may
// extend outside the original lower-detail tile, so consider both.
function groundTileVisible(g,heroes,camera,planes){
 if(!planes||detailBoundsVisible(g.bounds,camera,planes))return true;
 return !!heroes?.some(t=>detailBoundsVisible(t.mesh.bounds,camera,planes));
}
function drawHeroTile(g,heroes,submit=true){
 if(!heroes||!heroes.length){if(submit)draw(g);return {triangles:g.n/3,draws:1};}
 let first=0,triangles=0,draws=0;
 for(const t of heroes){
  if(t.first<first)continue;
  if(t.first>first){if(submit)draw(g,first,t.first-first);triangles+=(t.first-first)/3;draws++;}
  if(submit)draw(t.mesh);triangles+=t.mesh.n/3;draws++;
  first=t.first+t.count;
 }
 if(first<g.n){if(submit)draw(g,first,g.n-first);triangles+=(g.n-first)/3;draws++;}
 return {triangles,draws};
}
// Worker collider arrays are immutable for the lifetime of the uploaded
// ground tile. Cache small consecutive groups to preserve exact list order
// (including overlapping obstacles and the original narrow-phase tests).
const groundColliderGroups=new WeakMap();
function appendNearGroundColliders(list,x,z,radius,out){
 const n=list.length;
 if(n<24){for(const p of list)if(Math.abs(p.x-x)<radius&&Math.abs(p.z-z)<radius)out.push(p);return;}
 const group=4;
 let data=groundColliderGroups.get(list);
 if(!data||data.length!==n){
  const bounds=new Float64Array(Math.ceil(n/group)*4);
  for(let i=0,k=0;i<n;i+=group,k+=4){
   let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
   for(let j=i;j<Math.min(n,i+group);j++){
    const p=list[j];
    if(!Number.isFinite(p.x)||!Number.isFinite(p.z)){x0=z0=-Infinity;x1=z1=Infinity;break;}
    if(p.x<x0)x0=p.x;if(p.x>x1)x1=p.x;if(p.z<z0)z0=p.z;if(p.z>z1)z1=p.z;
   }
   bounds[k]=x0;bounds[k+1]=z0;bounds[k+2]=x1;bounds[k+3]=z1;
  }
  data={length:n,bounds};groundColliderGroups.set(list,data);
 }
 const bounds=data.bounds;
 for(let i=0,k=0;i<n;i+=group,k+=4){
  const a=bounds[k],b=bounds[k+1],c=bounds[k+2],d=bounds[k+3];
  // Use the original subtraction/strict radius, not rounded cell edges.
  if(a-x>=radius||x-c>=radius||b-z>=radius||z-d>=radius)continue;
  const end=i+group<n?i+group:n;
  if(x-a<radius&&c-x<radius&&z-b<radius&&d-z<radius){
   for(let j=i;j<end;j++)out.push(list[j]);
  }else for(let j=i;j<end;j++){
   const p=list[j];if(Math.abs(p.x-x)<radius&&Math.abs(p.z-z)<radius)out.push(p);
  }
 }
}
function drawGroundScenery(leaves,camera,cf,cr,cu,aspect,collect=true,coverage=null){const planes=cf?detailFrustum(cf,cr,cu,aspect,viewFocal):null,sceneTime=performance.now(),nearRange=Math.max(35,(riding?bikeSpeed:0)*.075+4),fade=easeLanding(0,1,groundReveal);let made=0,triangles=0,draws=0,cap=cfg.groundTextures===3&&cfg.groundDetail===2?390000:[32000,100000,270000][cfg.groundDetail],drawCap=[25,52,95][cfg.groundDetail],radius=groundSceneryReach()*sceneryZoom;groundColliders=[];leaves.sort((a,b)=>a.tile.dist-b.tile.dist);const heroPlan=groundHeroPlan(leaves,nearRange,sceneTime);for(let {tile,m} of leaves){if(tile.dist>radius||tile.size>480)continue;let key=tile.k,g=groundScenery.get(key);if(!g&&made<(cfg.groundDetail===0?1:2)&&draws<drawCap&&triangles<cap){if(sceneWorkAvailable()&&requestScene("ground",key,tile,m))made++}if(g){g.used=tick;if(collect&&tile.dist<tile.size*.5+nearRange+5){if(g.revealStart!==undefined&&sceneTime-g.revealStart>240)appendNearGroundColliders(g.colliders,pos[0],pos[2],nearRange,groundColliders);}if((tile.dist<tile.size*.5+nearRange+5)||(draws<drawCap&&(triangles+g.n/3<cap||draws===0))){if(g.revealStart===undefined)g.revealStart=sceneTime;
 const fraction=fade*Math.min(1,(sceneTime-g.revealStart)/650);
 const heroes=heroPlan.get(key),submit=groundTileVisible(g,heroes,camera,planes);
 // A culled close mesh cannot replace a visible coarse silhouette.
 if(submit&&coverage)markSceneryPatches(coverage,m.x0,m.z0,tile.size,fraction);
 // Keep the virtual budget and reveal/collider/streaming state exactly
 // as before. Looking away only suppresses GPU submissions.
 if(submit&&fraction<1)gl.uniform1f(u.sceneryReveal,fraction);
 const usage=drawHeroTile(g,heroes,submit);
 if(submit&&fraction<1)gl.uniform1f(u.sceneryReveal,1);triangles+=usage.triangles;draws+=usage.draws;}}}if(tick%5===2)pruneSceneryCache(groundScenery,tick,[12,32,80][cfg.groundDetail]*1048576,100,m=>gl.deleteBuffer(m.b),2,6);}

function nearbyFeatureText(){let k=region(pos[0],pos[2]),f=localFeature(pos[0],pos[2],k);if(f)return f.kind===1?" · OASIS":" · WETLAND POOL";if(waterAt(pos[0],pos[2],k)>.1)return " · RIVERBANK";return "";}
// Flight motion cues.
const motion=document.querySelector("#motion"),mc=motion.getContext("2d");let flowTime=0,motionHidden=false,motionPainted=false;
// Allocate the 2D stroke surface before the first WebGL frame queues work.
// Clear the small test stroke immediately, without changing the flow clock.
function prepareMotionSurface(){
 const W=Math.max(1,Math.round(innerWidth*.75)),H=Math.max(1,Math.round(innerHeight*.75));
 if(motion.width!==W)motion.width=W;
 if(motion.height!==H)motion.height=H;
 mc.beginPath();mc.moveTo(0,0);mc.lineTo(1,1);mc.stroke();
 mc.clearRect(0,0,3,3);
 mc.beginPath();
}
prepareMotionSurface();
function drawMotion(dt){if(mode==="walk"){if(!motionHidden){motion.style.display="none";motionHidden=true;}let z=clamp(Math.log(Math.max(1,viewFocal/.90))/Math.log(6),0,1);$("opticsShade").style.opacity=z.toFixed(3);return;}if(motionHidden){motion.style.display="block";motionHidden=false;$("opticsShade").style.opacity=0;}const power=active&&!photo?clamp(speedFX*.45+boostFX*.25-.22,0,1):0;
 if(power<.02){if(motionPainted)mc.clearRect(0,0,motion.width,motion.height);motionPainted=false;return}
 const W=Math.max(1,Math.round(innerWidth*.75)),H=Math.max(1,Math.round(innerHeight*.75));
 if(motion.width!==W||motion.height!==H){motion.width=W;motion.height=H}
 else if(motionPainted)mc.clearRect(0,0,W,H);
 motionPainted=true;flowTime+=dt*(.22+speedFX*.9+boostFX*.55);let cx=W*.5,cy=H*.43;mc.lineWidth=1;for(let i=0;i<18;i++){let angle=hash(i,881)*Math.PI*2,phase=(hash(i,937)+flowTime*(.65+hash(i,991)*.6))%1,rad=.55+phase*.63,dx=Math.cos(angle)*W*.65,dy=Math.sin(angle)*H*.75,len=.012+power*.035;let alpha=Math.sin(phase*Math.PI)*power*.075;mc.strokeStyle="rgba(235,244,249,"+alpha+")";mc.beginPath();mc.moveTo(cx+dx*rad,cy+dy*rad);mc.lineTo(cx+dx*(rad+len),cy+dy*(rad+len));mc.stroke()}}let cameraLift=0,boostFX=0,speedFX=0,viewFocal=1.25,groundZoom=0;let zoomLOD=1,sceneryZoom=1;const skinMeshes=new Map();
// Each collectible has an independent airframe and material palette.
