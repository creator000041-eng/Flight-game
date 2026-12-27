let riding=false,bikeSpeed=0,bikeModel=null,bikeWheel=null,bikeSpin=0;
function workshop(t){return t&&t.id!=="lumen"&&(t.rare||hash(t.i+7183,t.j-1937)<.035);}
function bicycleSite(t){return t&&!progress.bicycle&&(progress.unlimited||workshop(t)||Object.keys(progress.legendary).length>0)?{x:t.x,z:t.z}:null;}
function lampKit(block,x,y,z){
 block(x,y,z,.57,.12,.28,artMaterial(32,[.82,.43,.12]));
 for(let d of [-1,1]){
  block(x+d*.28,y+.12,z,.26,.42,.22,artMaterial(30,[.16,.20,.24]));
  for(let side of [-1,1])block(x+d*.28,y+.18,z+side*.224,.20,.30,.012,[2.4,3.,3.3]);
 }
}
// The broken workshop roof deliberately has one missing sheet and one
// shortened sheet; use the same panels for geometry and rain coverage.
function shedRoofPanels(visit){
 for(let i=-4;i<=4;i++)if(i!==2)visit(i*.89,4.3,0,.43,.12,i===1?2.2:3.6,i);
}
function shedParts(put){
 const iron=artMaterial(30,[.18,.22,.23]),rust=artMaterial(32,[.62,.26,.12]),wood=artMaterial(18,[.40,.29,.20]);
 for(let d of [-1,1]){
  for(let z of [-3,3])put(d*3.6,-2,z,.19,6.6,.19,iron);
  put(d*3.6,3.95,0,.21,.32,3.7,rust);
 }
 put(0,-1,3,3.5,3.9,.14,wood);
 put(-2.8,-1,2,.65,2.05,.65,iron);
 put(-2.8,1.05,2,.7,.12,.7,rust);
 shedRoofPanels((x,y,z,w,h,d,i)=>put(x,y,z,w,h,d,i%2?rust:artMaterial(32,[.36,.23,.17])));
 put(0,3.8,-3,3.6,.5,.2,iron);
 for(let i=-2;i<=2;i++)put(i*.57,3.92,-3.22,.16,.23,.03,[.98,.71,.28]);
}
