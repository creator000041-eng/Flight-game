// Local developer standalone only. This file is never in dist/game.js.
const DEV_YARD={x:7925,z:8000,spawnZ:7975,parkZ:7956,pageSize:10};
function devYardLayout(modelMeshes,page){
 const names=Object.keys(modelMeshes).sort(),pages=Math.max(1,Math.ceil(names.length/DEV_YARD.pageSize));
 page=Math.max(0,Math.min(pages-1,page|0));
 const selected=names.slice(page*DEV_YARD.pageSize,(page+1)*DEV_YARD.pageSize);
 return {page,pages,slots:selected.map((id,i)=>{
  const model=modelMeshes[id];let span=0;
  for(let j=0;j<model.length;j+=5)span=Math.max(span,Math.abs(model[j])*.0002,Math.abs(model[j+2])*.0002);
  // Fit the true mesh inside a six-metre display bed; keep foliage readable.
  const h=Math.min(3.4,5.7/Math.max(.001,span));
  const x=DEV_YARD.x+(selected.length===1?0:(i%2?4.5:-4.5));
  return {id,x,z:7986+Math.floor(i/2)*8,height:h,triangles:model.length/15};
 })};
}
let devYardPage=0,devYardMesh=null,devYardLayoutState=null,devYardLabels=[];
const devYardCSS=document.createElement('style');
devYardCSS.textContent=`
#devYardMenu{margin-top:10px;padding:9px 12px;border:1px solid #87958b70;background:#111a1dce;border-radius:8px;color:#dce7e1;text-align:left}
#devYardMenu summary{cursor:pointer;font-size:12px;font-weight:700;letter-spacing:1px}
#menu #devYardMenu button{margin-top:7px;width:100%;min-height:34px;height:auto;font-size:12px;padding:7px;background:#283a38;border:1px solid #95aaa182;color:#e8eee9;border-radius:5px;cursor:pointer}
#devYardPager{display:flex;align-items:center;justify-content:space-between;gap:8px}
#menu #devYardPager button{width:auto;margin:5px 0;min-width:35px}
#devYardMenu small{display:block;margin-top:5px;font-size:10px;color:#aebbb5;line-height:1.3}
#devYardOverlay{position:fixed;inset:0;pointer-events:none;z-index:8;display:none}
#devYardOverlay .dev-yard-title{position:absolute;top:13%;left:50%;transform:translateX(-50%);padding:6px 12px;background:#172320df;color:#e3ebe7;border:1px solid #879b8b;font:700 11px sans-serif;letter-spacing:1.5px;border-radius:5px;white-space:nowrap}
#devYardOverlay .dev-yard-label{position:absolute;transform:translate(-50%,-100%);padding:4px 8px;background:#192725df;color:#f0f4ee;border:1px solid #97b5a066;border-radius:4px;white-space:nowrap;text-align:center;font:600 11px sans-serif;text-shadow:0 1px 2px #111}
#devYardOverlay .dev-yard-label small{display:block;font:10px sans-serif;color:#b8c9be;margin-top:2px}
`;
document.head.append(devYardCSS);
const devYardMenu=document.createElement('details');devYardMenu.id='devYardMenu';devYardMenu.open=true;
devYardMenu.innerHTML='<summary>DEV MENU · LOCAL ASSET REVIEW</summary><button type="button" id="devYardWarp">Warp to test asset yard (on foot)</button><div id="devYardPager"><button type="button" id="devYardPrev" aria-label="Previous model page">‹</button><span id="devYardPage">1 / 1</span><button type="button" id="devYardNext" aria-label="Next model page">›</button></div><small>Displays every imported model on a labeled bed. Separate developer saves.</small>';
menu.querySelector('.launchActions').append(devYardMenu);
const devYardOverlay=document.createElement('div');devYardOverlay.id='devYardOverlay';
const devYardTitle=document.createElement('div');devYardTitle.className='dev-yard-title';devYardOverlay.append(devYardTitle);document.body.append(devYardOverlay);
function devYardWarp(){
 // Reuse the game's transient reset, then establish a valid normal walking
 // state and parked ship on the already-flat town terrace. Dev storage is
 // namespaced by the standalone builder, so regular saves are untouched.
 const travelled=distance;
 reset(true);distance=travelled;
 if(expedition.campaign)expedition.campaign.active=false;
 guideOn=false;guideDepart=false;guidePanel('','',null);
 const x=DEV_YARD.x,z=DEV_YARD.spawnZ,px=DEV_YARD.x,pz=DEV_YARD.parkZ;
 const safe=ground(x,z),berth=ground(px,pz);
 pos=[x,safe+1.72,z];yaw=0;pitch=roll=0;speed=target=0;viewFocal=.90;groundZoom=groundReveal=0;
 mode='walk';park={p:[px,berth+3,pz],yaw:0};
 landing={x:px,y:berth+3,z:pz,exit:{x,z}};
 expDistancePos=null;wasMach=false;start();saveLocation();
 msg('TEST ASSET YARD · ON FOOT');
}
$('devYardWarp').onclick=devYardWarp;
function devYardChangePage(step){
 const state=devYardLayout(importedModelMeshes,devYardPage+step);
 devYardPage=state.page;
 $('devYardPage').textContent=(state.page+1)+' / '+state.pages;
 $('devYardPrev').disabled=state.page===0;$('devYardNext').disabled=state.page>=state.pages-1;
 if(devYardMesh){gl.deleteBuffer(devYardMesh.b);devYardMesh=null;}
 for(const label of devYardLabels)label.remove();devYardLabels=[];devYardLayoutState=null;
}
$('devYardPrev').onclick=()=>devYardChangePage(-1);
$('devYardNext').onclick=()=>devYardChangePage(1);
devYardChangePage(0);
function makeDevYard(){
 const state=devYardLayout(importedModelMeshes,devYardPage),arr=[];
 devYardLayoutState=state;
 const gx=DEV_YARD.x,gz=DEV_YARD.z;
 function rectangle(cx,cz,hx,hz,dy,col){
  // The Lumen terrace is flat at 202 m; use the actual terrain height.
  const P=(x,z)=>[x-gx,ground(x,z)+dy,z-gz];
  const a=P(cx-hx,cz-hz),b=P(cx+hx,cz-hz),d=P(cx+hx,cz+hz),e=P(cx-hx,cz+hz);
  tri(arr,a,b,d,col);tri(arr,a,d,e,col);
 }
 rectangle(gx,gz-2,9.5,27,.06,[.35,.36,.325]);
 rectangle(gx,gz-2,1.45,26.5,.075,[.47,.47,.42]);
 for(const s of state.slots){
  rectangle(s.x,s.z,3.4,3.4,.085,[.24,.31,.26]);
  rectangle(s.x,s.z,3.15,3.15,.105,[.49,.50,.43]);
  // Every imported resource is displayed from the actual shared atlas.
  // The sample's 5.7% transparent bottom margin is accounted for.
  emitImportedModel(arr,s.id,s.x-gx,ground(s.x,s.z)+.105,s.z-gz,s.height,0,.5,s.id==='sapling-lod'?.057:0);
  const label=document.createElement('div');label.className='dev-yard-label';
  label.append(document.createTextNode(s.id));const count=document.createElement('small');count.textContent=s.triangles.toLocaleString()+' triangles';label.append(count);
  devYardOverlay.append(label);devYardLabels.push(label);
 }
 devYardMesh=mesh(new Float32Array(arr));devYardMesh.x0=gx;devYardMesh.z0=gz;devYardMesh.local=true;
}
function drawDevAssetYard(camera,forward,right,up,aspect){
 const near=Math.hypot(camera[0]-DEV_YARD.x,camera[2]-DEV_YARD.z);
 if(near>180||swim){devYardOverlay.style.display='none';return;}
 if(!devYardMesh)makeDevYard();
 draw(devYardMesh);
 const show=active&&mode==='walk'&&near<65;
 devYardOverlay.style.display=show?'block':'none';
 if(!show)return;
 devYardTitle.textContent=importedModelAtlasReady?'LUMEN · TEST ASSET YARD  /  '+(devYardPage+1)+' OF '+devYardLayoutState.pages:'LUMEN · LOADING MODEL TEXTURES';
 for(let i=0;i<devYardLabels.length;i++){
  const s=devYardLayoutState.slots[i],label=devYardLabels[i],d=[s.x-camera[0],ground(s.x,s.z)+s.height+.45-camera[1],s.z-camera[2]],depth=dot(d,forward);
  const px=.5+.5*dot(d,right)*viewFocal/(Math.max(.1,depth)*aspect),py=.5-.5*dot(d,up)*viewFocal/Math.max(.1,depth);
  if(depth<.5||depth>55||px<.05||px>.95||py<.12||py>.94){label.style.display='none';continue;}
  label.style.display='block';label.style.left=(px*100)+'%';label.style.top=(py*100)+'%';
 }
}
