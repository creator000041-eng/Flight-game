let seed=83;function hash(x,z){let n=Math.imul(x|0,374761393)+Math.imul(z|0,668265263)+seed|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296}function noise(x,z){let i=Math.floor(x),j=Math.floor(z),a=x-i,b=z-j;a=a*a*(3-2*a);b=b*b*(3-2*b);return (hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b}const names=['ALPINE GIANTS','TEMPERATE FOREST','SANDSTONE CANYONS','VOLCANIC BADLANDS','TROPICAL ARCHIPELAGO','GREAT PLAINS','DUNE SEA','FROZEN TUNDRA','KARST TOWERS','OCEAN ABYSS','RED MESAS','COASTAL FJORDS','SALT FLATS','EMERALD WETLANDS','BASALT PLATEAU','CRIMSON CRATERS','GLACIAL ICE SHEET','ROLLING SAVANNA','LAVENDER HIGHLANDS','CRYSTAL BARRENS','LAVA RIFTS','MUSHROOM BASIN','GOLDEN STEPPE','BLACK SAND COAST','MISTY MOORLANDS','OASIS BASIN','THORN SCRUB','MARBLE UPLANDS','CANYON LABYRINTH','STORM PEAKS','BOREAL TAIGA','BADLANDS','RIVER DELTA','TROPICAL RAINFOREST','LOESS HILLS','COASTAL DUNES','GLACIAL MORAINE','LIMESTONE PAVEMENT','HIGH DESERT','RIFT VALLEY','COASTAL CHALK CLIFFS','TABLE MOUNTAINS','LIMESTONE SINKHOLES','FLOODED KARST','FROST SHATTERED RIDGES','SANDSTONE DOMES','BRAIDED RIVER PLAINS','PAMPAS','CLOUD FOREST','BOULDER FIELDS','CALDERA LAKES','COASTAL LAGOONS','POLAR DESERT','RAIN SHADOW BASIN','SCORIA FIELDS','CUESTA RIDGES','SERRATED ALPINE RANGE','CORAL ATOLLS','LATERITE PLATEAU','HEATHER UPLANDS','MANGROVE COAST','WIND CARVED DESERT','GYPSUM DUNES','GLACIAL OUTWASH','MEANDERING FLOODPLAINS','RIVER GORGES','TEMPERATE RAINFOREST','ASPEN HIGHLANDS','COASTAL PRAIRIE','CYPRESS SWAMPS','GLACIAL LAKE DISTRICT','PINE BARRENS','KOPJE SAVANNA','BAMBOO HILLS','SANDSTONE ESCARPMENTS','ROCKY TIDAL FLATS','PERIGLACIAL STEPPE','VOLCANIC ISLANDS','DUNED GRASSLAND','LIMESTONE VALLEYS','HIMALAYAN MASSIFS','COASTAL SEA STACKS','REDWOOD VALLEYS','SALT CANYONS','ALPINE LAKE BASINS','BLACK BASALT COLUMNS','CLOUD-SWEPT TEPUI','MOSSY LAVA FIELDS','SANDSTONE SLOT CANYONS','SNOWY VOLCANIC RANGE','SILVER BIRCH HILLS','COASTAL MANGROVE ISLANDS','HIGH ANDES STEPPE','TROPICAL LIMESTONE RIDGES','PAINTED BADLANDS','INLAND SALT BASINS','WIND-SCULPTED GRANITE','FLOODED CYPRESS FOREST','GLACIAL CIRQUES','GOLDEN ASPEN CANYONS','CORAL SHELF','DESERT INSELBERGS','EMERALD ESCARPMENTS','ARCTIC FJORD WALLS'];
const palettes=[[.40,.43,.46],[.19,.34,.17],[.70,.36,.20],[.23,.21,.20],[.21,.48,.25],[.46,.58,.27],[.78,.57,.30],[.46,.48,.43],[.43,.48,.32],[.07,.23,.32],[.60,.29,.18],[.27,.38,.29],[.84,.82,.72],[.26,.43,.25],[.29,.30,.31],[.51,.26,.21],[.70,.82,.88],[.55,.51,.25],[.45,.40,.49],[.43,.57,.58],[.28,.20,.18],[.40,.34,.27],[.63,.53,.28],[.17,.18,.19],[.32,.39,.27],[.60,.48,.25],[.42,.45,.25],[.68,.68,.62],[.65,.30,.17],[.40,.44,.48],[.20,.32,.24],[.57,.40,.29],[.36,.48,.29],[.15,.35,.20],[.56,.52,.32],[.73,.66,.46],[.45,.48,.47],[.56,.59,.51],[.53,.43,.32],[.48,.43,.30],[0.72, 0.75, 0.68],[0.47, 0.37, 0.26],[0.43, 0.49, 0.34],[0.27, 0.47, 0.38],[0.48, 0.52, 0.55],[0.68, 0.37, 0.22],[0.48, 0.56, 0.4],[0.52, 0.59, 0.34],[0.18, 0.37, 0.24],[0.48, 0.46, 0.4],[0.32, 0.39, 0.32],[0.47, 0.6, 0.43],[0.66, 0.7, 0.7],[0.65, 0.49, 0.3],[0.29, 0.24, 0.21],[0.58, 0.43, 0.29],[0.48, 0.51, 0.54],[0.72, 0.72, 0.5],[0.58, 0.28, 0.17],[0.43, 0.38, 0.42],[0.22, 0.39, 0.24],[0.74, 0.56, 0.35],[0.85, 0.82, 0.72],[0.55, 0.58, 0.55],[0.32, 0.48, 0.27],[0.47, 0.39, 0.29],[0.15, 0.31, 0.2],[0.4, 0.49, 0.24],[0.46, 0.55, 0.3],[0.21, 0.35, 0.24],[0.35, 0.44, 0.4],[0.37, 0.43, 0.26],[0.55, 0.48, 0.28],[0.22, 0.43, 0.23],[0.65, 0.4, 0.26],[0.48, 0.49, 0.43],[0.51, 0.52, 0.43],[0.28, 0.34, 0.27],[0.59, 0.56, 0.34],[0.4, 0.48, 0.31],[0.43,0.47,0.5],[0.48,0.47,0.41],[0.22,0.32,0.19],[0.72,0.63,0.48],[0.36,0.47,0.44],[0.23,0.25,0.28],[0.32,0.39,0.27],[0.27,0.33,0.25],[0.76,0.39,0.25],[0.53,0.56,0.6],[0.43,0.52,0.34],[0.27,0.42,0.29],[0.52,0.48,0.34],[0.34,0.48,0.27],[0.68,0.41,0.35],[0.8,0.78,0.65],[0.53,0.53,0.5],[0.24,0.36,0.24],[0.54,0.62,0.68],[0.57,0.51,0.29],[0.46,0.65,0.55],[0.62,0.47,0.31],[0.29,0.43,0.24],[0.49,0.57,0.62]];
const flatBiomes=new Set([5,9,12,13,22,24,32,35,46,47,51,52,57,60,62,63,64,68,69,75,91,95,97,100]),wetBiomes=new Set([4,9,11,13,23,32,35,40,43,46,50,51,57,60,63,64,66,68,69,70,73,75,77,79,81,82,84,86,91,93,97,98,100,102,103]),snowBiomes=new Set([0,7,11,16,29,30,36,44,52,56,63,70,76,80,89,92,98,103]),dryBiomes=new Set([2,3,6,10,12,14,15,20,22,25,26,28,31,35,38,39,41,45,49,53,54,55,58,61,62,72,74,78,83,85,88,92,94,95,96,101]);
// Visual-only geology families. The indices refer to the fixed biome table.
// Shapes use the current terrain/scenery meshes and collision footprints.
const geologyStyles=[
 {stone:[.47,.48,.47],form:0,layer:.075,frequency:.21},
 {stone:[.65,.36,.20],form:1,layer:.18,frequency:.115}, // layered sandstone
 {stone:[.205,.225,.24],form:2,layer:.085,frequency:.29}, // fractured volcanic rock
 {stone:[.69,.69,.61],form:3,layer:.075,frequency:.18}, // pale limestone
 {stone:[.43,.49,.55],form:4,layer:.10,frequency:.28}, // granite and alpine scree
 {stone:[.82,.78,.67],form:1,layer:.085,frequency:.14}, // salt / gypsum
 {stone:[.57,.275,.205],form:1,layer:.15,frequency:.15} // iron-rich clay
];
const geologyByBiome=new Uint8Array(104);
for(const [family,biomes] of [
 [1,[2,10,28,31,41,45,55,74,88,94]],
 [2,[3,14,20,23,54,77,85,87,89]],
 [3,[8,27,37,40,42,43,57,79,93,100]],
 [4,[0,7,11,29,36,44,49,52,56,63,70,76,80,81,84,92,96,98,103]],
 [5,[12,62,83,95]],
 [6,[15,58,53,61,101]]
])for(const k of biomes)geologyByBiome[k]=family;
function geologyStyle(k){return geologyStyles[geologyByBiome[k]||0]}
function geologyColor(k,base,amount=.60){
 const stone=geologyStyle(k).stone;
 return base.map((v,i)=>v+(stone[i]-v)*amount);
}
function sat(v){return Math.max(0,Math.min(1,v))}function smooth(a,b,v){let t=sat((v-a)/(b-a));return t*t*(3-2*t)}function lerp(a,b,t){return a+(b-a)*t}function ridge(v){return 1-Math.abs(2*v-1)}
// Domain-warped regions. Narrow transitions keep large regional interiors intact.
// Cache the deterministic regional sites; only distances vary per sample.
const regionSites=new Map();
let lastRegionI,lastRegionJ,lastRegionSites=null;
function regionalSites(i,j){
 // Consecutive world samples usually occupy the same warped cell.
 // The last entry is owned by the existing bounded FIFO map; every lookup
 // of another cell updates it, so it cannot outlive a FIFO eviction.
 if(lastRegionSites&&i===lastRegionI&&j===lastRegionJ)return lastRegionSites;
 let key=i+','+j,site=regionSites.get(key);
 if(!site){
  site=[];for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++){let u=i+a,v=j+b,k=hash(u+5021,v-9173)<.24?80+Math.floor(hash(u+7191,v+4327)*24):Math.floor(hash(u+319,v-227)*80);site.push([u+.16+.68*hash(u+71,v-18),v+.16+.68*hash(u-22,v+91),k]);}
  if(regionSites.size>=192)regionSites.delete(regionSites.keys().next().value);regionSites.set(key,site);
 }
 lastRegionI=i;lastRegionJ=j;lastRegionSites=site;return site;
}
function biomeMix(x,z,onlyRegion=false){
 if(lumenRange(x,z)<4000)return onlyRegion?1:[1,[1],[1]];
 let X=x/104000+.8*(noise(x/125000+8,z/125000-19)-.5)+.48*(noise(x/34000,z/34000)-.5),Z=z/82000+.8*(noise(x/125000-41,z/125000+37)-.5)+.48*(noise(x/34000+37,z/34000-21)-.5),sites=regionalSites(Math.floor(X),Math.floor(Z)),best=Infinity,main=0,site;
 // Region/site-only requests don't need a runner-up.
 if(onlyRegion){
  for(let s of sites){let dx=X-s[0],dz=Z-s[1],d=dx*dx+dz*dz;if(d<best){best=d;main=s[2];site=s;}}
  return onlyRegion==='site'?site:main;
 }
 let second=Infinity;
 for(let s of sites){let dx=X-s[0],dz=Z-s[1],d=dx*dx+dz*dz;if(d<best){second=best;best=d;main=s[2];site=s;}else if(d<second)second=d;}
 let nd=Math.sqrt(best),cut=(nd+.16)**2;
 // Only the nearest site can contribute in a broad regional interior.
 // Preserve equal-distance ties and the original ordered boundary blend.
 if(second>cut)return [main,[main],[1],site];
 let ids=[],ws=[],sum=0;
 for(let s of sites){let dx=X-s[0],dz=Z-s[1],d=dx*dx+dz*dz;if(d>cut)continue;let w=1-smooth(0,.16,Math.sqrt(d)-nd);if(w<=0)continue;let idx=ids.indexOf(s[2]);if(idx<0){ids.push(s[2]);ws.push(w)}else ws[idx]+=w;sum+=w;}
 for(let q=0;q<ws.length;q++)ws[q]/=sum;
 return [main,ids,ws,site];
}
function region(x,z){return biomeMix(x,z,true);}
// Shared geological coordinates computed once even at biome boundaries.
function geo(x,z){let X=x+18000*(noise(x/44000+13,z/44000-7)-.5)+2900*(noise(x/9700-8,z/9700+21)-.5),Z=z+18000*(noise(x/44000-37,z/44000+19)-.5)+2900*(noise(x/9700+41,z/9700-14)-.5);let broad=noise(x/38000+71,z/38000-11),n=noise(X/12600,Z/12600),m=noise(X/2200+9,Z/2200-5),d=noise(X/360,Z/360);return {x,z,X,Z,broad,n,m,d}}
// Irregular, independently sized and offset circular geological features, without repeating sine grids.
// The feature center, radius and variant depend only on the integer
// geological cell, scale and tag. Reuse the latest 3x3 neighborhood per
// tag; the warped sample still evaluates every exact original distance.
const radialNeighborhoods=new Map();
function radial(X,Z,scale,tag){
 const i=Math.floor(X/scale),j=Math.floor(Z/scale);
 let neighborhood=radialNeighborhoods.get(tag);
 if(!neighborhood||neighborhood.i!==i||neighborhood.j!==j||neighborhood.scale!==scale){
  const sites=[];
  for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
   const a=i+dx,b=j+dz;
   sites.push([(a+.13+.74*hash(a+tag,b-71))*scale,(b+.13+.74*hash(a-34,b+tag))*scale,scale*(.25+.29*hash(a+tag+12,b+94)),hash(a+92,b-tag)]);
  }
  neighborhood={i,j,scale,sites};
  if(!radialNeighborhoods.has(tag)&&radialNeighborhoods.size>=64)radialNeighborhoods.delete(radialNeighborhoods.keys().next().value);
  radialNeighborhoods.set(tag,neighborhood);
 }
 let best=10,variant=.5;
 for(const s of neighborhood.sites){
  const r=Math.hypot(X-s[0],Z-s[1])/s[2];
  if(r<best){best=r;variant=s[3];}
 }
 return [best,variant];
}
function channel(X,Z,scale,tag){return Math.abs(noise(X/scale+tag,Z/scale-tag)-.5)*2}
const highRelief=new Set([0,2,3,8,10,11,14,20,27,28,29,36,38,39,41,44,45,50,53,55,56,65,74,79,80,83,85,86,88,89,92,93,96,98,99,101,102,103]);
const coastalRelief=new Set([4,11,23,40,43,51,57,75,77,81,91,100,103]);
function land(g,k){let h=landBase(g,k);if(h>0&&!flatBiomes.has(k)){let r=highRelief.has(k)?1.52:1.24;if(coastalRelief.has(k))r=1.14;let envelope=.82+.37*g.broad+.24*noise(g.x/62000+131,g.z/62000-191);h*=lerp(1,r*envelope,smooth(30,350,h));}h=Math.min(15000,h);if(h<30||![0,1,2,8,10,11,14,18,20,27,28,29,30,31,33,36,38,39,40,41,44,45,48,50,53,55,56,58,61,65,66,67,73,74,79].includes(k))return h;let {x,z,X,Z,broad:B}=g;let gate=smooth(.52,.72,noise(X/7200+103,Z/7200-31)),v=noise(X/1900+51,Z/1900-82)+.075*(noise(x/180,z/180)-.5),edge=smooth(.475,.505,v),relief=(55+240*B)*gate*smooth(30,160,h);return h+relief*edge;}
function landBase(g,k){let {x,z,X,Z,broad:B,n,m,d}=g;switch(k){
case 0:case 29:{let valley=channel(X,Z,10500,31),range=smooth(.045,.50,valley),r=ridge(noise(X/5100,Z/5100)),rr=ridge(noise(X/1400+19,Z/1400-13)),mass=1700+5400*B;return 110+range*(mass*(.36+.64*r**2)*(.74+.26*rr)+m*1050)+d*100+(k===29?450:0)}
case 1:return 55+300*n+230*m**1.4+45*d;
case 2:case 28:{let v=channel(X,Z,k===2?6800:3600,14),side=channel(X,Z,1750,82),wall=smooth(.018,.22,v)*(.72+.28*smooth(.03,.26,side)),h=wall*(900+3300*B);return 18+h*(.92+.08*noise(X/600,Z/600))+m*90;}
case 3:{let [r,v]=radial(X,Z,22000,77),cone=Math.max(0,1-r),crater=1-smooth(.10,.24,r),flanks=ridge(noise(X/2500,Z/2500));return 65+cone**1.4*(1800+4300*v)*(1-.55*crater)+flanks*160*cone+180*n+70*d;}
case 4:{let atoll=noise(X/7700,Z/7700),r=ridge(noise(X/2300,Z/2300));return (atoll-.57)*(650+2700*B)+Math.max(0,atoll-.6)*r*1300-28;}
case 5:return 18+65*n+35*m+3*d;
case 6:case 35:{let theta=6.28*noise(x/48000+25,z/48000),along=Math.cos(theta)*X+Math.sin(theta)*Z,phase=along/(k===6?410:280)+3*noise(X/5000,Z/5000),h=(.5+.5*Math.sin(phase))**2;return (k===6?60:2)+h*(k===6?35+340*B:18+80*B)+55*n;}
case 7:return 35+210*n+85*m+28*d-32*(1-smooth(.03,.19,channel(X,Z,2400,9)));
case 8:{let [r,v]=radial(X,Z,3200,52),tower=(1-smooth(.10,.65,r));return 22+tower**1.35*(450+2450*v)+95*m+40*d;}
case 9:return -1000-2700*B+900*n;
case 10:{let mesa=smooth(.39,.49,noise(X/6300,Z/6300)),edge=smooth(.1,.6,mesa);return 65+edge*(650+2200*B)+80*m+45*d;}
case 11:{let fjord=channel(X,Z,9300,45),wall=smooth(.075,.36,fjord),r=ridge(noise(X/4200,Z/4200));return -160+wall*(1100+4400*B)*(.45+.55*r)+70*d;}
case 12:return 7+3*n+1.3*m+.6*d;
case 13:return -15+32*n+21*m+4*d;
case 14:{let h=300+1800*n+550*m,step=160+180*B,a=h/step;return 70+step*(Math.floor(a)+smooth(.67,1,a%1))+55*d;}
case 15:{let [r,v]=radial(X,Z,15500,164),rim=Math.exp(-(((r-.67)/.16)**2));return 35+rim*(250+2300*v)+170*n-60*(1-smooth(.35,.6,r));}
case 16:return 250+1750*B+900*n+450*ridge(noise(X/3700,Z/3700));
case 17:return 55+240*n+155*m+25*d;
case 18:return 95+600*n+300*m**2+38*d;
case 19:{let [r,v]=radial(X,Z,2800,192);return 120+800*n+140*m+(1-smooth(.06,.65,r))**2*(350+1700*v);}
case 20:{let v=channel(X,Z,5200,92);return 55+smooth(.025,.34,v)*(800+3300*B)+180*m+70*d;}
case 21:return 70+420*n+230*m**2+25*d;
case 22:return 30+100*n+35*m+5*d;
case 23:{let shore=noise(X/11000,Z/11000);return (shore-.5)*850+80*m+35*d;}
case 24:return 35+200*n+100*m+16*d;
case 25:{let [r,v]=radial(X,Z,18000,229);return -20+smooth(.13,.8,r)*(280+650*v)+45*m;}
case 26:return 35+290*n+140*m+20*d;
case 27:return 140+700*n+400*m+900*smooth(.64,.83,noise(X/5500,Z/5500))+50*d;
case 30:return 80+450*n+260*m+35*d;
case 31:{let gully=channel(X,Z,1100,87),larger=channel(X,Z,6400,11);return 45+smooth(.015,.36,gully)*smooth(.04,.43,larger)*(450+1100*B)+55*d;}
case 32:return -9+25*n+18*m;
case 33:return 40+650*n+420*m**1.4+45*d;
case 34:return 45+580*n+240*m+22*d;
case 36:{let v=channel(X,Z,5800,15);return 40+smooth(.06,.55,v)*(450+1800*B)+220*m+55*d;}
case 37:return 80+450*n+150*m+35*d-30*(1-smooth(.01,.12,channel(X,Z,470,9)));
case 38:return 150+650*n+1000*smooth(.55,.85,noise(X/8300,Z/8300))+100*m+40*d;
case 39:{let rift=channel(X,Z,15000,95);return 50+smooth(.10,.28,rift)*(1200+2400*B)+120*m;}
case 40:{let coast=noise(X/17000,Z/17000);return -65+smooth(.43,.49,coast)*(130+420*B)+m*50;}
case 41:{let [r,v]=radial(X,Z,11500,340);return 80+(1-smooth(.42,.62,r))*(900+2900*v)+70*m;}
case 42:{let [r,v]=radial(X,Z,2400,341);return 350+700*n+170*m-(1-smooth(.12,.60,r))*(170+500*v);}
case 43:{let [r,v]=radial(X,Z,5100,342);return -85+(1-smooth(.10,.70,r))*(400+1800*v)+40*m;}
case 44:{let a=ridge(noise(X/4100,Z/4100)),b=ridge(noise(X/850,Z/850));return 240+a**2*(1300+2900*B)*(.55+.45*b)+120*m;}
case 45:{let [r,v]=radial(X,Z,6200,344);return 75+Math.max(0,1-r*r)**1.7*(450+2200*v)+65*m;}
case 46:{
 // Preserve the original submerged mission sites and their approach beaches.
 const plain=15+45*n+28*m;
 for(const s of diveShores){
  const r=Math.hypot(x-s.x,z-s.z-140);
  if(r>=660)continue;
  const a=channel(X,Z,6300,345),b=channel(X+900,Z,2700,37);
  return plain-(75*(1-smooth(.025,.17,a))+28*(1-smooth(.012,.09,b)))*(1-smooth(240,660,r));
 }
 return plain;
}
case 47:return 22+38*n+18*m+3*d;
case 48:{let r=ridge(noise(X/3900,Z/3900));return 300+1300*B+950*r*r+280*m;}
case 49:return 95+520*n+160*m+100*ridge(noise(X/650,Z/650))**3;
case 50:{let [r,v]=radial(X,Z,23000,350);return -140+smooth(.31,.62,r)*(600+1800*v)+Math.exp(-(((r-.70)/.14)**2))*1100*v+100*m;}
case 51:{let [r,v]=radial(X,Z,13000,351);return -45+smooth(.42,.53,r)*(100+250*v)+30*m;}
case 52:return 55+140*n+70*m+18*d;
case 53:{let [r,v]=radial(X,Z,33000,353);return 90+smooth(.25,.86,r)*(850+2400*v)+80*m;}
case 54:{let [r,v]=radial(X,Z,5500,354);return 100+Math.max(0,1-r)**1.55*(450+1200*v)-160*(1-smooth(.08,.23,r))+100*m;}
case 55:{let a=noise(X/6800,Z/6800)*5,frac=a%1;return 150+Math.floor(a)*220+smooth(.0,.85,frac)*210+80*m;}
case 56:{let a=ridge(noise(X/5400,Z/5400)),b=ridge(noise(X/1300,Z/1300)),v=channel(X,Z,12500,356);return 180+smooth(.03,.40,v)*a**2*(2500+4900*B)*(.5+.5*b)+120*m;}
case 57:{let [r,v]=radial(X,Z,11000,357);return -80+Math.exp(-(((r-.63)/.115)**2))*(105+85*v)+25*m;}
case 58:{let a=smooth(.40,.55,noise(X/9800,Z/9800));return 60+a*(600+1100*B)+100*m;}
case 59:return 130+650*n+220*m+35*d;
case 60:return -18+55*n+12*m;
case 61:{let a=channel(X,Z,2700,361),b=ridge(noise(X/730,Z/730));return 80+smooth(.04,.44,a)*(300+1700*B)*(.60+.4*b)+60*m;}
case 62:{let t=6.28*noise(x/41000+12,z/41000),a=(X*Math.cos(t)+Z*Math.sin(t))/260+4*noise(X/3000,Z/3000);return 25+(.5+.5*Math.sin(a))**2*(35+110*B)+15*n;}
case 63:return 40+190*n+75*m;
case 64:return 35+95*n+35*m;
case 65:return 180+smooth(.02,.40,channel(X,Z,4600,412))*(700+1800*B)+90*m;
case 66:return 180+1900*n*n+260*m;
case 67:return 350+1400*n+220*m;
case 68:return 24+95*n+35*m;
case 69:return 12+32*n+13*m;
case 70:return 65+380*n+110*m-220*(1-smooth(.35,1.1,radial(X,Z,6200,415)[0]));
case 71:return 60+220*n+70*m;
case 72:return 85+180*n+620*(1-smooth(.15,.85,radial(X,Z,3100,417)[0]));
case 73:return 160+1150*n*n+150*m;
case 74:return 150+(Math.floor((n+.13*m)*7)+smooth(.85,1,((n+.13*m)*7)%1))*180+80*m;
case 75:return -16+95*n+28*m;
case 76:return 80+350*n+90*m;
case 77:return -250+2300*(1-smooth(.15,1.2,radial(X,Z,14500,419)[0]))+90*m;
case 78:return 50+150*n+55*ridge(noise(X/490,Z/490));
case 79:return 130+smooth(.02,.65,channel(X,Z,3800,421))*(500+1000*n)+100*m;
case 80:{let r=ridge(noise(X/6700,Z/6700)),v=channel(X,Z,13500,480);return 550+smooth(.02,.48,v)*(3100+6500*B)*(.30+.70*r**2)+m*240;}
case 81:{let [r,v]=radial(X,Z,3600,481);return -120+(1-smooth(.25,.63,r))*(260+1300*v)+75*n;}
case 82:{let v=channel(X,Z,7500,482);return 75+smooth(.04,.42,v)*(400+1700*B)+300*m;}
case 83:{let v=channel(X,Z,4600,483);return 45+smooth(.01,.24,v)*(550+1800*B)+80*m;}
case 84:{let [r,v]=radial(X,Z,12500,484);return 120+smooth(.23,.86,r)*(850+3000*v)+240*m;}
case 85:{let a=noise(X/4600,Z/4600)*7;return 100+(Math.floor(a)+smooth(.77,1,a%1))*(140+120*B)+m*45;}
case 86:{let [r,v]=radial(X,Z,15500,486);return 90+(1-smooth(.47,.61,r))*(1300+3500*v)+120*m;}
case 87:{return 130+520*n+220*ridge(noise(X/750,Z/750))**3+65*d;}
case 88:{let v=channel(X,Z,3200,488),q=channel(X,Z,900,489);return 30+smooth(.012,.13,v)*smooth(.025,.23,q)*(900+2400*B)+70*m;}
case 89:{let [r,v]=radial(X,Z,17500,490);return 350+Math.max(0,1-r)**1.1*(2500+5200*v)*(1-.43*(1-smooth(.11,.24,r)))+180*m;}
case 90:{return 220+1050*n*n+440*m+45*d;}
case 91:return -19+58*smooth(.42,.67,n)+14*m;
case 92:{return 1100+2400*B+smooth(.04,.4,channel(X,Z,9000,492))*ridge(noise(X/3900,Z/3900))*(900+2100*n)+180*m;}
case 93:{let v=channel(X,Z,4200,493);return 70+smooth(.04,.38,v)*(450+2000*B)*(.45+.55*ridge(noise(X/1600,Z/1600)))+140*m;}
case 94:{return 100+smooth(.02,.37,channel(X,Z,1450,494))*(350+1250*B)+190*n+40*d;}
case 95:{let [r,v]=radial(X,Z,25000,495);return 12+smooth(.35,.9,r)*(220+800*v)+12*m;}
case 96:{let [r,v]=radial(X,Z,4500,496);return 180+500*n+Math.max(0,1-r*r)**2*(550+2200*v)+90*m;}
case 97:return -8+33*n+17*m;
case 98:{let [r,v]=radial(X,Z,7600,498);return 260+smooth(.24,.65,r)*(1300+3300*v)+250*ridge(noise(X/1300,Z/1300));}
case 99:{return 200+smooth(.03,.32,channel(X,Z,6100,499))*(500+2000*B)+130*m;}
case 100:{let [r,v]=radial(X,Z,14500,500);return -55+Math.exp(-(((r-.62)/.18)**2))*(65+45*v)+9*m;}
case 101:{let [r,v]=radial(X,Z,6400,501);return 50+Math.max(0,1-r)**1.35*(450+2500*v)+80*n;}
case 102:{let v=smooth(.44,.49,noise(X/8100,Z/8100));return 100+v*(700+2900*B)+220*m;}
case 103:{let v=channel(X,Z,11500,502),r=ridge(noise(X/4200,Z/4200));return -190+smooth(.045,.34,v)*(1800+5000*B)*(.40+.60*r)+95*m;}
default:return 0;
}}
// Deterministic, cached drainage graph. Each edge must descend and fit the natural landform.
