import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read=p=>fs.readFileSync(p,'utf8');
const hashCode=read('src/world/biomes.js').split('function noise(')[0];
const layout=read('src/world/settlements.js').split('function townSite(')[0];
const tags=read('src/core/vectors.js').split('// Settlement surface materials:')[1];
const renderer=read('src/render/villages.js').split('function townGroundKey(')[0];
const ramp=read('src/game/settlements.js').split('// A doorway may overlap')[1].split('function houseAt(')[0];
const props=read('src/game/settlements.js').split('// Small, deterministic street furniture')[1].split('function townObstacle(')[0];
const context={};
vm.runInNewContext(hashCode+'\n'+layout+'\n// Settlement surface materials:'+tags+'\n// A doorway may overlap'+ramp+'\n// Small, deterministic street furniture'+props+'\n'+renderer,context);
Object.assign(context,{
  region:()=>11,palettes:Array.from({length:104},()=>[.40,.46,.39]),geologyColor:(_k,c)=>c,
  ground:()=>100,walkGround:()=>100,houseFloor:(_s,p)=>p.floor+.24,
  clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),lerp:(a,b,t)=>a+(b-a)*t,doorHalf:2.55,rampLength:2,deckRise:4.85,stairEnd:3.32,stairHalf:1.27,stairX:p=>p.sx-3.55,
  progress:{claimed:{},floodlights:false},workshop:()=>false,cacheSpot:()=>({x:-12,z:0,lift:0}),cacheBase:()=>100,
  tri:(arr,a,b,c,col)=>arr.push(...a,...col,...b,...col,...c,...col),mesh:arr=>({vertices:arr})
});
let maxGround=0,maxFlight=0,checked=0;const styles=new Set(),roofs=new Set(),propTypes=new Set();let propsChecked=0;
for(const [i,j] of [[0,0],[1,2],[-5,5],[7,-3],[-2,-7],[12,5],[3,3],[9,-8],[11,7],[-15,9]]){
 const town={id:i===0&&j===0?'lumen':i+','+j,i,j,x:8000+i*400,z:8000+j*400,y:100};
 town.buildings=context.townLayout(town).map(p=>({...p,floor:100}));
 const before=JSON.stringify(town);
 const furniture=context.townOutdoorProps(town);
 assert.deepEqual(furniture,context.townOutdoorProps(town));assert.ok(furniture.length<=town.buildings.length+Math.ceil(town.buildings.length/3));
 for(const q of furniture){
  propTypes.add(q.kind);propsChecked++;
  const p=town.buildings[q.lot];
  assert.ok(Math.abs(q.x-p.x)>2.55+q.sx+.7,'door path clear');
  assert.ok(Math.abs(q.z-p.z)+q.sz<=p.sz+3,'on flat terrace');
  assert.ok(context.townPropObstacle(town,q.x,q.z,null,.45,100));
  assert.ok(!context.townPropObstacle(town,q.x,q.z,null,.45,105));
  assert.ok(context.townPropObstacle(town,q.x,q.z,100,5,-Infinity));
  assert.ok(!context.townPropObstacle(town,q.x,q.z,120,5,-Infinity));
  for(const other of furniture)if(other!==q)assert.ok(Math.abs(q.x-other.x)>=q.sx+other.sx+.6||Math.abs(q.z-other.z)>=q.sz+other.sz+.6);
 }
 for(const p of town.buildings){
  const a=context.townArchitecture(town,p);styles.add(a.type);roofs.add(p.roofKind+':'+a.transverse);
  assert.deepEqual(a,context.townArchitecture(town,p));
  assert.ok(a.rise<=3.80&&Math.abs(a.skew)<=.3&&a.hip>=.28&&a.hip<=.67);
 }
 for(const grounded of [false,true]){
  const built=context.townGeometry(town,grounded),again=context.townGeometry(town,grounded);
  assert.ok(built.vertices.length>0&&built.vertices.length%18===0&&built.vertices.every(Number.isFinite));
  assert.deepEqual(built.vertices,again.vertices);
  assert.ok(built.vertices.some((r,i)=>i%6===3&&r>=30&&r<33),'textured mast / street furniture');
  assert.ok(built.vertices.some((r,i)=>i%6===3&&r>=46&&r<49),'close-scale timber / painted framing');
  if(grounded)assert.ok(built.vertices.some((r,i)=>i%6===3&&r>=36&&r<37),'woven rugs');
  assert.equal(built.x0,town.x);assert.equal(built.z0,town.z);
  const count=built.vertices.length/18/town.buildings.length;
  if(grounded)maxGround=Math.max(maxGround,count);else maxFlight=Math.max(maxFlight,count);
 }
 assert.equal(JSON.stringify(town),before,'renderer changed authoritative town footprint');
 checked+=town.buildings.length;
}
assert.equal(propTypes.size,4);assert.ok(propsChecked>=30);assert.equal(styles.size,5);assert.ok(roofs.size>=5);
assert.ok(maxFlight<245&&maxGround<3450,'settlement mesh budget');
console.log('Settlement variation:',{towns:10,buildings:checked,styles:styles.size,roofVariants:roofs.size,flightTrianglesPerHouse:Math.ceil(maxFlight),groundTrianglesPerHouse:Math.ceil(maxGround),props:propsChecked,propTypes:propTypes.size});
