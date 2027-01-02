const woodlandStyles=[
 {width:1,stretch:1,lean:1,foliage:null,bark:null},
 {width:.82,stretch:1.13,lean:.50,foliage:[.125,.30,.20],bark:[.37,.22,.14]}, // tall conifers
 {width:1.15,stretch:1.07,lean:1.15,foliage:[.155,.43,.20],bark:[.32,.25,.16]}, // rainforest
 {width:.79,stretch:1.11,lean:.66,foliage:[.42,.55,.22],bark:[.69,.64,.51]}, // aspen/birch
 {width:1.16,stretch:.87,lean:1.48,foliage:[.42,.44,.19],bark:[.42,.30,.18]}, // savanna scrub
 {width:.93,stretch:1.08,lean:1.10,foliage:[.23,.38,.205],bark:[.32,.25,.17]}, // floodplain canopy
 {width:.77,stretch:1.14,lean:.60,foliage:[.33,.53,.18],bark:[.43,.41,.21]}, // bamboo
 {width:.87,stretch:.91,lean:1.67,foliage:[.20,.38,.24],bark:[.39,.29,.22]}, // windswept coast
 {width:.87,stretch:1.16,lean:.58,foliage:[.81,.52,.13],bark:[.68,.62,.49]}, // golden aspen
 {width:.79,stretch:1.17,lean:.42,foliage:[.12,.31,.18],bark:[.40,.205,.132]}, // redwoods
 {width:1.03,stretch:1.05,lean:1.10,foliage:[.21,.47,.22],bark:[.44,.335,.235]} // palms
];
const woodlandStyleByBiome=new Uint8Array(104);
for(const [style,ids] of [
 [1,[11,30,71,84,98]],[2,[33,48,66,86,93,102]],[3,[67,90]],
 [4,[17,72]],[5,[13,32,60,64,69,91,97]],[6,[73]],
 [7,[24,59,81]],[8,[99]],[9,[82]],[10,[4,25,51,57]]
])for(const k of ids)woodlandStyleByBiome[k]=style;
function woodlandStyle(k){return woodlandStyles[woodlandStyleByBiome[k]||0]}
// One replacement slot per distinct procedural tree shape/material family.
 // Biome palette/shape variants which produce identical tree families share
 // a slot; mixed forest retains separate conifer and broadleaf choices.
const treeAssetSlots=[
 {id:'tree-fir',title:'Alpine fir',biome:11},
 {id:'tree-broadleaf',title:'Broadleaf',biome:18},
 {id:'tree-aspen',title:'Aspen / birch',biome:67},
 {id:'tree-golden-aspen',title:'Golden aspen',biome:99},
 {id:'tree-redwood',title:'Redwood',biome:82},
 {id:'tree-rainforest',title:'Rainforest canopy',biome:33},
 {id:'tree-rainforest-conifer',title:'Rainforest conifer',biome:48},
 {id:'tree-mixed-conifer',title:'Mixed-forest conifer',biome:1},
 {id:'tree-savanna',title:'Savanna scrub tree',biome:17},
 {id:'tree-floodplain',title:'Floodplain tree',biome:13},
 {id:'tree-swamp',title:'Swamp tree',biome:69},
 {id:'tree-bamboo',title:'Bamboo grove tree',biome:73},
 {id:'tree-coastal',title:'Windswept coastal tree',biome:24},
 {id:'tree-palm',title:'Palm',biome:25}
];
function woodlandIsFir(k,choice){return [11,30,71,82,84,98].includes(k)||([1,48,66,86,102].includes(k)&&choice<.61)}
function treeAssetSlot(k,fir){
 const style=woodlandStyleByBiome[k]||0;
 switch(style){
  case 1:return 'tree-fir';
  case 2:return fir?'tree-rainforest-conifer':'tree-rainforest';
  case 3:return 'tree-aspen';
  case 4:return 'tree-savanna';
  case 5:return k===69||k===97?'tree-swamp':'tree-floodplain';
  case 6:return 'tree-bamboo';
  case 7:return 'tree-coastal';
  case 8:return 'tree-golden-aspen';
  case 9:return 'tree-redwood';
  case 10:return 'tree-palm';
  default:return fir?'tree-mixed-conifer':'tree-broadleaf';
 }
}
// A bare slot name is a near model and can also be used for flight if it
// stays within the flight budget. Optional -near and -flight files allow
// distinct geometry. Distant silhouettes and Low remain procedural.
function treeAssetCandidates(slot,tier){
 return tier>=2?[slot+'-near',slot]:tier>=0?[slot+'-flight',slot]:[];
}
function treeReplacementModel(slot,tier,models=importedModelMeshes){
 const max=tier>=2?512:48;
 for(const id of treeAssetCandidates(slot,tier))if(Object.prototype.hasOwnProperty.call(models,id)&&models[id].length>0&&models[id].length/15<=max)return id;
 return null;
}
// A tree's age/exposure creates four recognizable growth forms within each
// family, not four unrelated procedural species. The same seed determines
// its dimensions, crown spacing and tint at every LOD; only tessellation changes.
// [width, height, lean, crown lift, crown depth, spread, fir taper, asymmetry,
//  foliage light, foliage warmth, bark light]
const woodlandGrowthForms=[
 {name:'slender',width:.84,height:1.06,lean:.68,lift:.035,depth:.91,spread:.91,taper:.74,asym:.065,light:.96,warm:-.07,bark:1.05},
 {name:'spreading',width:1.15,height:.95,lean:.93,lift:-.032,depth:1.04,spread:1.08,taper:.49,asym:.085,light:1.06,warm:.035,bark:.98},
 {name:'weathered',width:1.02,height:.98,lean:1.68,lift:.005,depth:.96,spread:1.01,taper:.61,asym:.20,light:.90,warm:.075,bark:.88},
 {name:'full-crowned',width:1.03,height:1.02,lean:1.12,lift:-.013,depth:1.15,spread:.97,taper:.59,asym:.13,light:1.02,warm:-.025,bark:1.04}
];
// Family-specific canopy character: distinct profiles remain recognizable
// even when the individual seed picks the same growth form.
const woodlandCrownFamilies={
 'tree-fir':{lift:0,depth:1,spread:1,taper:.05,bend:.81},
 'tree-broadleaf':{lift:0,depth:1,spread:1,taper:0,bend:1},
 'tree-aspen':{lift:.03,depth:1.12,spread:.86,taper:0,bend:.8},
 'tree-golden-aspen':{lift:.017,depth:1.03,spread:.98,taper:0,bend:.8},
 'tree-redwood':{lift:.027,depth:1.02,spread:.83,taper:.06,bend:.62},
 'tree-rainforest':{lift:.045,depth:.85,spread:1.04,taper:0,bend:.87},
 'tree-rainforest-conifer':{lift:.026,depth:1,spread:1.08,taper:-.10,bend:.96},
 'tree-mixed-conifer':{lift:.012,depth:1,spread:1,taper:-.035,bend:1},
 'tree-savanna':{lift:.005,depth:.80,spread:1.02,taper:0,bend:1.26},
 'tree-floodplain':{lift:-.025,depth:.95,spread:1.06,taper:0,bend:1.12},
 'tree-swamp':{lift:-.018,depth:1.03,spread:.94,taper:0,bend:1.32},
 'tree-bamboo':{lift:.035,depth:1.06,spread:.76,taper:0,bend:1.14},
 'tree-coastal':{lift:-.025,depth:.86,spread:1.04,taper:0,bend:1.50},
 'tree-palm':{lift:0,depth:1,spread:1,taper:0,bend:1.04}
};
const woodlandGrowthByFamily=Object.fromEntries(Object.entries(woodlandCrownFamilies).map(([id,family])=>[id,
 woodlandGrowthForms.map(form=>({...form,lift:form.lift+family.lift,depth:form.depth*family.depth,
  spread:form.spread*family.spread,taper:Math.min(.82,Math.max(.40,form.taper+family.taper)),
  lean:form.lean*family.bend}))]));
function woodlandGrowth(k,seed,fir){
 return woodlandGrowthByFamily[treeAssetSlot(k,fir)][Math.min(3,Math.floor(hash(seed,651)*4))];
}
function woodlandDimensions(style,rand,growth){
 return {width:style.width*(.88+.24*rand(310))*growth.width,
         height:style.stretch*(.92+.16*rand(311))*growth.height};
}
// High-detail meshes are never embedded in the scenery worker. Workers
// get only the small count map and retain the ordinary mesh as fallback.
function treeHeroModel(slot,counts=typeof importedHeroCounts==='undefined'?{}:importedHeroCounts){
 const id=slot+'-hero',n=counts[id];
 return Number.isInteger(n)&&n>0&&n<=20000?id:null;
}
function treeHeroDescriptor(x,y,z,h,k,seed,tier){
 if(tier<2)return null;
 const rand=i=>hash(seed,i+271),style=woodlandStyle(k),fir=woodlandIsFir(k,rand(2));
 const id=treeHeroModel(treeAssetSlot(k,fir));
 if(!id)return null;
 const growth=woodlandGrowth(k,seed,fir),{width,height}=woodlandDimensions(style,rand,growth);
 const sun=(.86+.23*rand(3))*(.5+.5*growth.light);
 return {id,x,y,z,height:h*height,phase:6.2831853*rand(1),shade:.5+(sun-1)*.65,width:width/height,triangles:importedHeroCounts[id]};
}
function woodlandTree(arr,x,y,z,h,k,seed,tier,imported=false){
 const rand=i=>hash(seed,i+271),pi2=6.2831853,phase=pi2*rand(1),style=woodlandStyle(k);
 const palm=[4,25,51,57].includes(k),pale=[67,90,99].includes(k);
 const fir=woodlandIsFir(k,rand(2));
 const flat=k===17||k===72,swamp=k===69||k===97;
 // Use the same growth variation for authored assets and their procedural
 // fallback; retain the root anchor, trunk thickness and material IDs.
 const growth=woodlandGrowth(k,seed,fir),dims=woodlandDimensions(style,rand,growth);
 const widthScale=dims.width,heightScale=dims.height;
 const rawBark=style.bark||(pale?[.69,.64,.51]:k===82?[.40,.205,.132]:palm?[.44,.335,.235]:[.325,.234,.169]);
 const bark=rawBark.map(v=>Math.min(.98,v*growth.bark));
 const foliage=style.foliage||(k===99?[.82,.53,.103]:pale?[.36,.54,.175]:palm?[.19,.48,.228]:
  fir?[.106,.302,.222]:flat?[.40,.46,.163]:swamp?[.21,.37,.205]:[.212,.427,.166]);
 const sun=.86+.23*rand(3),assetSun=sun*(.5+.5*growth.light),warm=rand(4)-.5+growth.warm;
 const leaf=[foliage[0]*(1+warm*.39)*growth.light,foliage[1]*(.88+.22*rand(319))*growth.light,foliage[2]*(1-warm*.31)*growth.light];
 // Atlas readiness is forwarded by the streaming worker. Replacing a
 // species changes only its visual mesh; deterministic positions, height
 // variation, ground support and the underlying colliders stay unchanged.
 if(imported&&tier>=0){
  const replacement=treeReplacementModel(treeAssetSlot(k,fir),tier);
  if(replacement&&emitImportedModel(arr,replacement,x,y,z,h*heightScale,phase,.5+(assetSun-1)*.65,.045,widthScale/heightScale))return;
 }
 // Red offsets are material IDs for bark, foliage and perforated leaf sprays.
 const paint=(c,f,tag)=>[tag+Math.min(.99,c[0]*f),Math.min(.99,c[1]*f),Math.min(.99,c[2]*f)];
 const green=(f,spray=false)=>paint(leaf,f*sun,spray?12:10);
 const pt=(a,r,t)=>[x+h*r*Math.cos(a),y+h*t*heightScale,z+h*r*Math.sin(a)];
 const ringPoint=(p,a,r,dy)=>[p[0]+h*r*Math.cos(a),p[1]+h*dy*heightScale,p[2]+h*r*Math.sin(a)];
 const emit=(a,b,c,col)=>tri(arr,a,b,c,col);
 // Bake sky exposure into the existing RGB channels. The third vertex
 // faces either open sky or the shaded interior. Keep tag 10 intact.
 function canopy(a,b,c,gain,exposure){
  const col=green(gain),r=col[0],g=col[1],blue=col[2];
  arr.push(a[0],a[1],a[2],r,g,blue,b[0],b[1],b[2],r,g,blue,
   c[0],c[1],c[2],10+Math.min(.99,(r-10)*(1+exposure*1.28)),
   Math.min(.99,g*(1+exposure)),Math.min(.99,blue*(1+exposure*.55)));
 }
 function wood(a,b,r,R,n,gain=1){
  let v=ringPoint(a,phase,r,0),w=ringPoint(b,phase,R,0);
  for(let i=1;i<=n;i++){
   const u=phase+i*pi2/n,A=ringPoint(a,u,r,0),B=ringPoint(b,u,R,0);
   const c=paint(bark,gain*(.79+.22*Math.cos(u-.74)+.12*rand(31+i)),8);
   emit(v,A,w,c);if(R)emit(w,A,B,c);v=A;w=B;
  }
 }
 // Leaves remain opaque depth-tested cutouts. Pack corner UVs into the
 // otherwise unused integer part of G/B for tag 12, so vertex stride and
 // worker mesh formats stay identical.
 function leafTri(a,b,c,gain,uvA,uvB,uvC){
  const col=green(gain,true);
  const tag=(uv)=>[col[0],col[1]+2+uv[0]*8,col[2]+2+uv[1]*8];
  arr.push(...a,...tag(uvA),...b,...tag(uvB),...c,...tag(uvC));
 }
 function spray(base,a,len,w,rise,gain){
  const tip=ringPoint(base,a,len,rise),mid=ringPoint(base,a,len*.5,rise*.55);
  const L=ringPoint(mid,a-1.570796,w,0),R=ringPoint(mid,a+1.570796,w,0);
  leafTri(base,L,tip,gain,[.5,0],[0,.5],[.5,1]);
  leafTri(base,tip,R,gain*.91,[.5,0],[.5,1],[1,.5]);
 }
 // Orient tapered limb rings perpendicular to the branch axis rather than
 // using horizontal trunk rings. Terminating limbs need only three faces.
 function limb(a,b,r,R,gain){
  const d=b.map((v,i)=>v-a[i]),n=Math.hypot(...d)||1,D=d.map(v=>v/n);
  const horiz=Math.hypot(D[0],D[2]);
  const U=horiz>.001?[-D[2]/horiz,0,D[0]/horiz]:[1,0,0];
  const V=[D[1]*U[2]-D[2]*U[1],D[2]*U[0]-D[0]*U[2],D[0]*U[1]-D[1]*U[0]];
  const point=(p,q,r)=>p.map((v,i)=>v+h*r*(U[i]*Math.cos(q)+V[i]*Math.sin(q)));
  for(let i=0;i<3;i++){
   const q=i*pi2/3,Q=(i+1)*pi2/3,A=point(a,q,r),B=point(a,Q,r);
   const C=R?point(b,q,R):b,E=R?point(b,Q,R):b;
   const col=paint(bark,gain*(.77+.12*i),8);
   emit(A,B,C,col);if(R)emit(B,E,C,col);
  }
 }
 // Deterministic binary branching, depth one on Balanced and a second
 // fork on some Ultra broadleaf limbs. Bounded by the nearby mesh tier.
 function growBranch(a,b,r,angle,len,depth,key,gain){
  limb(a,b,r,depth?r*.46:0,.88);
  if(!depth){
   const reach=len*(.90+.30*rand(key+1800));
   spray(b,angle,reach,reach*.36,.04+reach*.16,gain);
   return;
  }
  for(const side of [-1,1]){
   const q=angle+side*(.53+.34*rand(key+1900+side));
   const tip=ringPoint(b,q,len*(.78+.22*rand(key+2001+side)),.025+.045*rand(key+2010+side));
   growBranch(b,tip,r*.49,q,len*.61,depth-1,key*2+(side+1)/2+3,gain*(.90+.13*rand(key+2100+side)));
  }
 }
 const thickness=palm?.023:pale?.027:k===82?.046:.035;
 const lean=(palm?.116:.028*rand(8))*style.lean*growth.lean;
 const crownLevel=(flat?.695:swamp?.60:.605)+growth.lift;
 // Carry the trunk into the central crown even on shallow umbrella trees.
 const top=palm?.78+growth.lift*.45:fir?.91:crownLevel+.12*growth.depth;
 // The canopy leans toward a deterministic wind-facing sector. This is
 // applied only to the outer foliage and branches, never the rooted stem.
 const wind=phase+pi2*rand(620);
 const crownRadius=(angle,r)=>r*(1+growth.asym*(.74*Math.cos(angle-wind)+.26*Math.cos(2*(angle-wind))));
 const coniferHeight=u=>.225+.57*u+growth.lift*(1-u);
 const coniferWidth=u=>1-Math.min(.69,growth.taper)*u;
 // Keep the leader above the trunk and overlap whorls on sparse flight meshes.
 const leader=1.01+.035*rand(628);
 const whorlTip=(u,t)=>u===1?leader:Math.min(leader-.035,t+Math.max(.37,(.43-.115*u)*growth.depth));
 const stem=t=>pt(phase,lean*(t/top)**2,t);
 // Three crossed, opaque silhouette cards for far-away trees. No texture
 // lookups, alpha sorting or camera-dependent orientation. Use the same seed,
 // crown palette and dimensions as the nearby mesh.
 if(tier===-1){
  const crown=(palm?.37:fir?.24:flat?.45:swamp?.22:pale?.24:.32)*widthScale*growth.spread;
  for(let i=0;i<3;i++){
   const a=phase+i*pi2/6,at=(r,t)=>pt(a,r,t),cross=(r,t)=>pt(a+Math.PI,r,t);
   const base=at(.027,-.34),other=cross(.027,-.34),L=at(.019,top),R=cross(.019,top);
   emit(base,other,L,paint(bark,.79,8));emit(other,R,L,paint(bark,.79,8));
   if(fir){
    for(let j=0;j<3;j++){
     const u=j/2,b=coniferHeight(u),w=crown*coniferWidth(u),tip=stem(whorlTip(u,b));
     canopy(at(crownRadius(a,w),b),cross(crownRadius(a+Math.PI,w),b),tip,.87+.24*u,.19);
    }
   }else if(palm){
    const mid=stem(top);
    emit(at(crownRadius(a,crown),top-.13*growth.depth),cross(crownRadius(a+Math.PI,crown),top-.13*growth.depth),mid,green(.87));
    emit(at(crown*.67,top+.065*growth.depth),cross(crown*.67,top+.065*growth.depth),stem(top+.13*growth.depth),green(1.08));
   }else{
    const t=crownLevel+.035,bottom=stem(t-(flat?.12:.25)*growth.depth),peak=stem(t+(flat?.14:.30)*growth.depth),l=at(crownRadius(a,crown),t),r=cross(crownRadius(a+Math.PI,crown),t);
    canopy(l,r,bottom,.89,-.36);canopy(r,l,peak,1.02,.24);
   }
  }
  return;
 }
 const sides=[3,4,6,9][tier];
 if(tier>=2){
  wood(stem(-.055),stem(.09),thickness*1.65,thickness,sides,.80);
  wood(stem(.09),stem(.43),thickness,thickness*.78,sides);
  wood(stem(.43),stem(top),thickness*.78,thickness*(palm?.63:.25),sides,.88);
  if(tier===3)for(let i=0;i<5;i++){
   const a=phase+i*1.257,tip=pt(a,.085+.034*rand(14+i),-.027);
   const root=stem(.076+.051*rand(i+20)),l=pt(a-.64,.046,-.015),r=pt(a+.64,.046,-.015);
   emit(root,l,tip,paint(bark,.79,8));emit(root,tip,r,paint(bark,.58,8));
  }
 }else wood(stem(-.065),stem(top),thickness*1.25,thickness*.45,sides);
 if(palm){
  const base=stem(top),count=[6,8,10,13][tier];
  for(let i=0;i<count;i++){
   const a=phase+i*2.39996,len=crownRadius(a,(.29+.17*rand(50+i))*widthScale*growth.spread),up=(.075+.12*rand(67+i))*growth.depth;
   // New fronds stand upright. Older, longer fronds bend outward.
   const age=rand(50+i),curve=(.07+.19*age+.09*rand(81+i))*growth.depth;
   const ridge=ringPoint(base,a,len*.46,up+.055*(1-age));
   const end=ringPoint(base,a+.14*(rand(220+i)-.5),len,up-curve);
   for(let side of [-1,1]){
    const edge=ringPoint(ridge,a+side*1.571,.048*growth.depth,-.034);
    canopy(ridge,edge,base,1.08+.14*side,-.34);
    if(tier>=2)leafTri(edge,ridge,end,.93+.15*side,[0,.5],[.5,0],[.5,1]);
    else canopy(edge,ridge,end,1+.14*side,-.21);
    if(tier===3)for(let j=1;j<=4;j++){
     const mid=ridge.map((v,d)=>v+(end[d]-v)*j*.18);
     leafTri(mid,ringPoint(mid,a+side*.99,.093-j*.008,-.067),ringPoint(mid,a,.037,-.009),.95+.24*rand(i*6+j),[.5,0],[0,.5],[.5,1]);
    }
   }
  }
 }else if(fir){
  const bands=[3,3,5,6][tier],N=[5,7,9,12][tier],wide=(.208+.062*rand(53))*widthScale*growth.spread;
  for(let j=0;j<bands;j++){
   const u=j/(bands-1),t=coniferHeight(u),r=wide*coniferWidth(u);
   const tip=stem(whorlTip(u,t)),base=stem(t),core=stem(t+.039);
   let last;
   for(let i=0;i<=N;i++){
    const a=phase+j*.86+i*pi2/N,id=100+j*41+i%N;
    // Alternate drooping needle fans with recessed notches around the rim.
    const fringe=(i%N)%2===0,reach=fringe?1.07:.79;
    const drop=(fringe?-.057:.018)*(.98-.53*u);
    const b=ringPoint(base,a,crownRadius(a,r*(reach+.19*(rand(id)-.5))),
     (drop+.058*(rand(id+19)-.5))*growth.depth);
    if(last){
     const gain=.94+.20*u+.14*Math.cos(a)+.14*rand(id);
     canopy(last,b,tip,gain,u===1?.23:-.32);
     if(tier>=1)canopy(b,last,core,gain*.72,-.31);
     if(tier>=2&&((i===Math.floor(N*.4))||(tier===3&&i===Math.floor(N*.85)))){
      const dir=a-.31*pi2/N,tip=ringPoint(base,dir,crownRadius(dir,r*.73),-.055*growth.depth);
      growBranch(stem(t+.075),tip,.010*(1-.45*u),dir,r*.34*growth.spread,1,300+j*41+i,gain*1.02);
     }
    }
    last=b;
   }
  }
 }else{
  const count=[1,3,5,7][tier],N=[6,5,6,7][tier],width=(flat?.46:swamp?.20:pale?.235:.32)*widthScale*growth.spread;
  for(let j=0;j<count;j++){
   const a=phase+j*2.39996,t=crownLevel;
   const d=j?crownRadius(a,width*(.49+.18*rand(54+j))):0;
   const lift=j?(flat?.07:.16)*rand(90+j)-.025:.128;
   const base=ringPoint(stem(t),a,d,lift*growth.depth);
   const r=width*(count===1?1:j?.53+.149*rand(63+j):.76);
   const tall=(flat?.126:swamp?.315:.234)*(j?.74+.34*rand(70+j):1.12)*growth.depth;
   if(tier>=2&&j){
    // The lower branch forks outward just beneath its crown. The second
    // recursive level is confined to alternating Ultra boughs.
    const fork=ringPoint(base,a,r*.14,-tall*.51);
    growBranch(stem(.288+.15*rand(j+81)),fork,.017,a,r*.55,tier===3&&j%2===1?2:1,500+j*17,1.04);
   }
   const hull=tier>=2?r*.85:r;
   const peak=ringPoint(base,a,hull*(.10+.21*rand(231+j)),tall);
   const bottom=ringPoint(base,a+Math.PI,hull*.12,-tall*.61);
   let prev,upper;
   for(let i=0;i<=N;i++){
    const angle=a+pi2*i/N,id=120+j*31+i%N;
    const b=ringPoint(base,angle,crownRadius(angle,hull*(.82+.32*rand(id))),(.25*rand(id+9)-.13+(tier===0?(i%N%2?.27:-.14):0))*tall);
    const c=ringPoint(base,angle+.24,crownRadius(angle+.24,hull*.77),tall*(.45+.27*rand(id+17)));
    if(prev){
     const gain=.83+.18*Math.cos(angle-.47)+.19*rand(id)+(j===0?.13:0);
     canopy(prev,b,bottom,gain*.83,-.39);
     if(tier>=2){
      if(tier===3){
       emit(prev,b,upper,green(gain));emit(upper,b,c,green(gain*1.09));canopy(upper,c,peak,gain*1.13,.20);
      }else canopy(prev,b,peak,gain,.29);
      if(tier===3||tier===2){
       const edge=ringPoint(base,angle-.37,crownRadius(angle-.37,r*(1+.20*rand(id))),tall*(rand(id+11)-.36));
       // Cutout outer foliage, with an opaque inner crown for distant fullness.
       leafTri(prev,b,edge,gain*.94,[0,.5],[.5,0],[.5,1]);

      }
     }else canopy(prev,b,peak,gain,.29);
    }
    prev=b;upper=c;
   }
  }
 }
}
