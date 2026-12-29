function baseNaturalHeight(x,z,mix=biomeMix(x,z)){let g=geo(x,z),base=0,amp=0;for(let i=0;i<mix[1].length;i++){let k=mix[1][i],w=mix[2][i];base+=land(g,k)*w;amp+=(flatBiomes.has(k)?.08:1)*w}return base+micro(x,z)*amp;}
const extremeCache=new Map();
function extremeSite(i,j){let key=i+','+j;if(extremeCache.has(key))return extremeCache.get(key);let r=hash(i+27111,j-9287),choice=hash(i+192,j-36),f=null;if(r<=.29&&(choice>.82||choice<.12)){let x=(i+.22+.56*hash(i+1917,j+857))*24000,z=(j+.22+.56*hash(i-1239,j+738))*24000,h=baseNaturalHeight(x,z),rad=choice>.82?500+hash(i+42,j)*350:680+hash(i,j+71)*420;let rim=[];for(let q=0;q<8;q++){let a=q*Math.PI/4;rim.push(baseNaturalHeight(x+Math.cos(a)*rad,z+Math.sin(a)*rad));}if(choice>.82&&h>220&&h<6500&&Math.max(h,...rim)-Math.min(h,...rim)<180){f={x,z,rad,h,kind:'crater',depth:90+hash(i+88,j)*70};}else if(choice<.12&&h< -8&&h> -1600&&rim.every(v=>v< -4)){f={x,z,rad,h,kind:'island',peak:65+hash(i+18,j-12)*100};}}if(extremeCache.size>=512)extremeCache.delete(extremeCache.keys().next().value);extremeCache.set(key,f);return f;}
// East-facing valley. The plateau, cirque, lake bed and spillway share this
// elevation function in the terrain worker, scenery worker and game simulation.
function lumenRange(x,z){return Math.max(Math.abs(x-8000),Math.abs(z-8000))}
function lumenBed(x,z){
 const X=x-8000,Z=z-8000;
 if(X*X+Z*Z<=12544)return 202;
 const bend=Z-110*Math.sin(X*.0021);
 const ridge=noise(x/630,z/630),folds=noise(x/162,z/162);
 const shelf=1-smooth(460,1080,Math.abs(X+700));
 const arm=Math.abs(bend);
 const skirt=smooth(390,2120,arm+450*(ridge-.5));
 const crest=skirt*(540+720*ridge+185*folds+97*noise(x/64,z/64));
 const far=smooth(900,3950,X)*(155+490*ridge+230*folds);
 // Sculpt an asymmetric cirque: long ridge backs, connected shoulders
 // and short branching gullies, rather than four independent cone peaks.
 // The old field is retained below the highland blend and on the cascade.
 const oldPeak=(a,b,w,h)=>Math.max(0,1-Math.hypot(X-a,(Z-b)*.93)/w)*h;
 const oldSummits=oldPeak(2090,1740,1140,1320)+oldPeak(3100,-1590,1450,1350)+oldPeak(980,-1390,970,680)+oldPeak(-700,1450,1150,650);
 function ridgePeak(a,b,w,h,cos,sin,aspect){
  const dx=X-a,dz=Z-b,u=(dx*cos+dz*sin)/w,v=(-dx*sin+dz*cos)/(w*aspect);
  const crooked=v+.18*Math.sin(u*3.6)+(ridge-.5)*.22+(folds-.5)*.06;
  const r=Math.hypot(u,crooked);if(r>=1)return 0;
  const shoulder=1-smooth(.16,1,r);
  const spine=1-smooth(.025,.72,Math.abs(crooked));
  const end=1-smooth(.18,1,Math.abs(u));
  return h*shoulder*(.66+.34*spine)*(.81+.19*end)*( .93+.14*folds);
 }
 const south=ridgePeak(1840,1630,1690,1300,.84,.54,.54)+ridgePeak(2850,2320,970,420,.63,-.78,.48);
 const north=ridgePeak(2970,-1580,1740,1390,.76,-.65,.55)+ridgePeak(1810,-2070,1140,460,.91,.41,.52);
 const shoulders=ridgePeak(730,-1460,1320,620,.94,-.34,.62)+ridgePeak(-850,1520,1420,570,.73,.68,.62);
 const base=202+crest+oldSummits+far+21*folds+32*ridge+5*noise(x/34,z/34);
 const high=smooth(650,1140,base);
 const sculpted=202+crest+south+north+shoulders+far+21*folds+32*ridge;
 // Individually placed drainage cuts follow the fall line. Different
 // widths, headings and lengths avoid a periodic washboard across the hills.
 function ravine(origin,bearing,width,length){
  const along=Math.abs(bend);
  const center=origin+bearing*(along-900)+(ridge-.5)*160+(folds-.5)*44;
  return (1-smooth(.17,1,Math.abs(X-center)/width))*smooth(660,1150,along)*(1-smooth(length*.72,length,along));
 }
 const gully=(bend>0?Math.max(ravine(-860,-.24,155,2780),ravine(1060,.39,220,3210),ravine(2710,-.12,120,2380)):
 Math.max(ravine(-310,.36,185,2620),ravine(1620,-.32,245,3350),ravine(3320,.16,146,2900)))*smooth(830,1400,base);
 const shoulderCut=Math.min(160,Math.max(0,base-800)*.22)*gully;
 // Bounded displacement keeps the old valley road, water and opening
 // flight approach intact. Fade before the authored spillway face.
 const preserveSpill=(1-smooth(340,620,Math.abs(X+740)))*smooth(420,480,-Z)*(1-smooth(760,1200,-Z));
 const delta=Math.max(-420,Math.min(340,sculpted-base-shoulderCut));
 let bed=base+delta*high*(1-preserveSpill);
 const waterZ=-259+92*Math.sin(X/382);
 const lake=Math.hypot((X+970)/1020,(Z+242)/308);
 const river=Math.abs(Z-waterZ)/(84+60*ridge);
 const dist=Math.min(lake,river+.0009*Math.max(0,Math.abs(X+800)-1290));
 bed=lerp(138+25*dist,bed,smooth(.79,1.43,dist));
 const lip=smooth(514,563,-Z);
 const ledge=166+lip*(355+39*folds)+Math.max(0,-Z-610)*.28;
 bed=lerp(bed,ledge,shelf*smooth(425,493,-Z)*(1-smooth(720,1130,-Z)));
 bed=lerp(bed,140,shelf*(1-smooth(440,518,-Z))*smooth(305,400,-Z));
 return lerp(202,bed,smooth(112,243,Math.hypot(X,Z)));
}
// One visual language for the opening valley: deep evergreen stands,
// warm meadow clearings, cool granite and a muted alpine treeline. The
// forest signal matches the ground-scene scatter pattern.
function lumenForestCover(x,z){
 const X=x-8000,Z=z-8000;
 const broad=noise(x/610+71,z/610-19),stand=noise(x/182+117,z/182-71),edge=noise(x/75,z/75);
 // Big, connected woodland masses separated by several readable meadows.
 const meadow=(1-smooth(140,480,Math.hypot(X,Z+30)));
 const sweep=smooth(.23,.67,broad*.64+stand*.27+edge*.09);
 return sweep*(1-.82*meadow);
}
function lumenWoodland(x,z,h){
 return lumenForestCover(x,z)*(1-smooth(1080,1680,h))*smooth(178,215,h);
}
function lumenTreeSpecies(x,z,h){
 const grove=noise(x/270+16,z/270-37);
 return h<680&&grove>.66?67:11;
}
const lumenGeology={layer:.065,frequency:.044};
function lumenSample(x,z){
 const h=lumenBed(x,z),d=171-h;
 const detail=noise(x/220,z/220),woodland=lumenWoodland(x,z,h);
 const meadow=[.32+.055*detail,.465+.065*detail,.235+.042*detail];
 const pine=[.112+.042*detail,.255+.055*detail,.155+.040*detail];
 const scree=[.40,.414,.412],shore=[.51,.48,.365];
 const heath=smooth(940,1540,h);
 const col=meadow.map((v,i)=>lerp(lerp(v,pine[i],woodland*.92),scree[i],heath*.86));
 // Exposed wet granite around the spillway reads as a rock face even
 // before fine terrain tiles arrive, rather than grass beneath the water.
 const spill=(1-smooth(240,420,Math.abs(x-7260)))*smooth(7340,7400,z)*(1-smooth(7545,7655,z))*smooth(175,245,h);
 const granite=[.255+.06*detail,.292+.05*detail,.31+.05*detail];
 for(let j=0;j<3;j++)col[j]=lerp(col[j],granite[j],spill*.95);
 if(h<190){const t=smooth(171,190,h);for(let j=0;j<3;j++)col[j]=lerp(shore[j],col[j],t)}
 return {h,river:d>0?1:0,pool:0,waterDepth:d,hasWater:true,waterLevel:171,waterGrade:.015,waterKind:3,col,snow:.87,dry:0,wet:.18+spill*.55,ice:0,salt:0,rock:.46+heath*.30+spill*.22,k:1,b:detail,lumen:true};
}
function extremeHeight(x,z,h){
 const reach=lumenRange(x,z);
 if(reach<5600)return lerp(lumenBed(x,z),h,smooth(4000,5600,reach));
 let i=Math.floor(x/24000),j=Math.floor(z/24000);let r=hash(i+27111,j-9287),choice=hash(i+192,j-36);if(r>.29||choice<=.82&&choice>=.12)return h;let cx=(i+.22+.56*hash(i+1917,j+857))*24000,cz=(j+.22+.56*hash(i-1239,j+738))*24000;if(Math.abs(x-cx)>1200||Math.abs(z-cz)>1200)return h;let f=extremeSite(i,j);if(!f)return h;let d=Math.hypot(x-f.x,z-f.z)/f.rad;if(d>=1)return h;let irregular=(noise(x/70,z/70)-.5)*5;if(f.kind==='crater'){let bowl=-f.depth*(1-smooth(.15,.78,d)),rim=38*Math.exp(-Math.pow((d-.78)/.10,2)),w=1-smooth(.82,1,d);return lerp(h,f.h+bowl+rim+irregular,w);}let dome=f.peak*(1-smooth(.15,.72,d))-Math.max(12,Math.min(100,-f.h*.14))*smooth(.55,.85,d);return lerp(h,dome+irregular,1-smooth(.72,1,d));}
function naturalHeight(x,z,mix=biomeMix(x,z)){if(lumenRange(x,z)<4000)return lumenBed(x,z);return extremeHeight(x,z,baseNaturalHeight(x,z,mix));}
function micro(x,z){return (noise(x/75,z/75)-.5)*18+(noise(x/24,z/24)-.5)*4+(noise(x/310,z/310)-.5)*42+(noise(x/3.8,z/3.8)-.5)*.48+(noise(x/1.2,z/1.2)-.5)*.13;}
function riverFactor(k){return wetBiomes.has(k)||[0,1,5,8,17,24,30,33,34,42,46,48,64,65,67,70,71,79].includes(k)?1:0;}
const hydroGrid=480,hydroNodes=new Map(),hydroEdges=new Map(),hydroCells=new Map(),featureCache=new Map();
