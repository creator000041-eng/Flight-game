// Local developer standalone only. This file is never in dist/game.js.
const DEV_YARD={x:7925,z:8000,spawnZ:7975,parkZ:7956,pageSize:10};
// Each entry uses an actual deterministic seed from the production tree
// family/growth-form rules. All 14 families and all four profiles are shown.
function devTreeSeed(slot,form){
 for(let seed=0;seed<5000;seed++){
  const fir=woodlandIsFir(slot.biome,hash(seed,273));
  if(treeAssetSlot(slot.biome,fir)!==slot.id)continue;
  if(!form||woodlandGrowth(slot.biome,seed,fir).name===form)return seed;
 }
 throw Error('Tree family/profile missing: '+slot.id+' / '+form);
}
function devYardLayout(modelMeshes,page,tier=2){
 const all=treeAssetSlots.flatMap(slot=>woodlandGrowthForms.map(form=>({slot,form:form.name})));
 const pages=Math.max(1,Math.ceil(all.length/DEV_YARD.pageSize));
 page=Math.max(0,Math.min(pages-1,page|0));
 return {page,pages,slots:all.slice(page*DEV_YARD.pageSize,(page+1)*DEV_YARD.pageSize).map(({slot,form},i)=>({
  id:slot.id,kind:'spawn',slot,form,seed:devTreeSeed(slot,form),tier,height:3.4,
  x:DEV_YARD.x+(i%2?4.5:-4.5),z:7986+Math.floor(i/2)*8
 }))};
}
function devOriginalTree(s){
 const arr=[],slot=s.slot,seed=s.seed??devTreeSeed(slot);
 const tier=s.tier===4?3:s.tier;
 const id=s.tier===4?treeHeroModel(slot.id):null;
 if(id&&typeof heroModelMeshes!=='undefined'&&heroModelMeshes[id]){
  const hero=treeHeroDescriptor(0,0,0,1,slot.biome,seed,tier);
  if(hero)emitPackedTree(arr,heroModelMeshes[id],0,0,0,hero.height,hero.phase,hero.shade,.005,hero.width);
 }
 if(!arr.length)woodlandTree(arr,0,0,0,1,slot.biome,seed,tier,true);
 let lo=Infinity,hi=-Infinity,span=0;
 for(let i=0;i<arr.length;i+=6){lo=Math.min(lo,arr[i+1]);hi=Math.max(hi,arr[i+1]);span=Math.max(span,Math.abs(arr[i])*2,Math.abs(arr[i+2])*2);}
 const h=Math.max(.01,hi-lo),scale=Math.min(3.4/h,5.7/Math.max(.01,span));
 return {arr,lo,scale,height:h*scale,triangles:arr.length/18};
}
let devYardPage=0,devYardTier=2,devYardMesh=null,devYardLayoutState=null,devYardLabels=[];
const devYardCSS=document.createElement('style');
devYardCSS.textContent=`
#devYardMenu{margin-top:10px;padding:9px 12px;border:1px solid #87958b70;background:#111a1dce;border-radius:8px;color:#dce7e1;text-align:left}
#devYardMenu summary{cursor:pointer;font-size:12px;font-weight:700;letter-spacing:1px}
#menu #devYardMenu button{margin-top:7px;width:100%;min-height:34px;height:auto;font-size:12px;padding:7px;background:#283a38;border:1px solid #95aaa182;color:#e8eee9;border-radius:5px;cursor:pointer}
#devYardPager{display:flex;align-items:center;justify-content:space-between;gap:8px}
#devYardMenu select{display:block;width:100%;padding:6px;background:#203532;color:#e4ece9;border:1px solid #87958b;margin-top:6px;border-radius:4px;font-size:12px}
#menu #devYardPager button{width:auto;margin:5px 0;min-width:35px}
#devYardMenu small{display:block;margin-top:5px;font-size:10px;color:#aebbb5;line-height:1.3}
#devYardOverlay{position:fixed;inset:0;pointer-events:none;z-index:8;display:none}
#devYardOverlay .dev-yard-title{position:absolute;top:13%;left:50%;transform:translateX(-50%);padding:6px 12px;background:#172320df;color:#e3ebe7;border:1px solid #879b8b;font:700 11px sans-serif;letter-spacing:1.5px;border-radius:5px;white-space:nowrap}
#devYardOverlay .dev-yard-label{position:absolute;transform:translate(-50%,-100%);padding:4px 8px;background:#192725df;color:#f0f4ee;border:1px solid #97b5a066;border-radius:4px;white-space:nowrap;text-align:center;font:600 11px sans-serif;text-shadow:0 1px 2px #111}
#devYardOverlay .dev-yard-label small{display:block;font:10px sans-serif;color:#b8c9be;margin-top:2px}
`;
document.head.append(devYardCSS);
const devYardMenu=document.createElement('details');devYardMenu.id='devYardMenu';devYardMenu.open=true;
devYardMenu.innerHTML='<summary>DEV MENU · LOCAL ASSET REVIEW</summary><button type="button" id="devYardWarp">Warp to test asset yard (on foot)</button><select id="devYardTier" aria-label="Tree detail"><option value="2">Near / ground model</option><option value="1">Flight model</option><option value="-1">Distant silhouette</option><option value="4">Closest / hero mesh</option></select><div id="devYardPager"><button type="button" id="devYardPrev" aria-label="Previous model page">‹</button><span id="devYardPage">1 / 1</span><button type="button" id="devYardNext" aria-label="Next model page">›</button></div><small>All 56 actual gameplay tree variations, 10 per page. Separate developer saves.</small>';
menu.querySelector('.launchActions').append(devYardMenu);
const devYardOverlay=document.createElement('div');devYardOverlay.id='devYardOverlay';
const devYardTitle=document.createElement('div');devYardTitle.className='dev-yard-title';devYardOverlay.append(devYardTitle);document.body.append(devYardOverlay);
function devYardWarp(){
 // Reuse the game's transient reset, then establish a valid normal walking
 // state and parked ship on the already-flat town terrace. Dev storage is
 // namespaced by the standalone builder, so regular saves are untouched.
 if(typeof devReviewStop==='function')devReviewStop();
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


function devYardCurrentLayout(page){return devYardLayout({},page,devYardTier);}
function devYardChangePage(step){
 const state=devYardCurrentLayout(devYardPage+step);
 devYardPage=state.page;
 $('devYardPage').textContent=(state.page+1)+' / '+state.pages;
 $('devYardPrev').disabled=state.page===0;$('devYardNext').disabled=state.page>=state.pages-1;
 if(devYardMesh){gl.deleteBuffer(devYardMesh.b);devYardMesh=null;}
 for(const label of devYardLabels)label.remove();devYardLabels=[];devYardLayoutState=null;
}
$('devYardPrev').onclick=()=>devYardChangePage(-1);
$('devYardNext').onclick=()=>devYardChangePage(1);
$('devYardTier').onchange=e=>{devYardTier=Number(e.target.value);devYardChangePage(0)};
devYardChangePage(0);
function makeDevYard(){
 const state=devYardCurrentLayout(devYardPage),arr=[];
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
  const y=ground(s.x,s.z)+.105;
  const specimen=devOriginalTree(s);s.height=specimen.height;
  const a=specimen.arr;
  for(let j=0;j<a.length;j+=6)arr.push(s.x-gx+a[j]*specimen.scale,y+(a[j+1]-specimen.lo)*specimen.scale,s.z-gz+a[j+2]*specimen.scale,a[j+3],a[j+4],a[j+5]);
  const title=s.slot.title+' · '+s.form,description=s.slot.id+' / '+specimen.triangles+' tris';
  const label=document.createElement('div');label.className='dev-yard-label';
  label.append(document.createTextNode(title));const count=document.createElement('small');count.textContent=description;label.append(count);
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
 devYardTitle.textContent=(!importedModelAssetsAvailable||importedModelAtlasReady)?'LUMEN · ALL GAME TREES'+' · '+(devYardTier===4?'CLOSEST':devYardTier<0?'DISTANT':devYardTier>=2?'NEAR':'FLIGHT')+'  /  '+(devYardPage+1)+' OF '+devYardLayoutState.pages:'LUMEN · LOADING MODEL TEXTURES';
 // Show the nearest readable labels first. Farther labels in the same
 // screen rectangle are suppressed instead of obscuring the front models.
 const candidates=[],occupied=[];
 for(let i=0;i<devYardLabels.length;i++){
  const s=devYardLayoutState.slots[i],label=devYardLabels[i],d=[s.x-camera[0],ground(s.x,s.z)+(s.labelY||s.height)+.45-camera[1],s.z-camera[2]],depth=dot(d,forward);
  const px=.5+.5*dot(d,right)*viewFocal/(Math.max(.1,depth)*aspect),py=.5-.5*dot(d,up)*viewFocal/Math.max(.1,depth);
  label.style.display='none';
  if(depth<.5||depth>32||px<.05||px>.95||py<.12||py>.94)continue;
  const width=Math.max(label.firstChild?.textContent.length||0,label.lastChild?.textContent.length||0)*5.8+18;
  const X=px*innerWidth,Y=py*innerHeight;
  candidates.push({label,depth,px,py,rect:[X-width/2-2,Y-34,X+width/2+2,Y+2]});
 }
 for(const c of candidates.sort((a,b)=>a.depth-b.depth)){
  const [l,t,r,b]=c.rect;
  if(occupied.some(q=>l<q[2]&&r>q[0]&&t<q[3]&&b>q[1]))continue;
  occupied.push(c.rect);
  c.label.style.display='block';c.label.style.left=(c.px*100)+'%';c.label.style.top=(c.py*100)+'%';
 }
}
