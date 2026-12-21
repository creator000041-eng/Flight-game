const chapters=[
 ['First bearings','Collect the village survey notes, measure the floodplain arch and file your first chart at the ridge village.'],
 ['Impact basin','Map the lagoon crater. File its measurements in the highlands, then locate the temple on the plains.'],
 ['River country','Use the forest cache to begin a new chart. Survey the crater in the barrens and file the chart by the river.'],
 ['Lost patrol','Survey the forest crater and check the ridge village records for a crash site. Recover the recorder in the desert.'],
 ['Star bearings','Pick up the observation notes in Bamboo Hills. Survey the observatory and file its position in Rift Valley.'],
 ['Above the falls','Map the canyon temple, file its location in Mushroom Basin and survey the waterfall at the escarpment.'],
 ['Fire and moss','Collect the rainforest notes and map the monolith in the lava fields. File both at the savanna village.'],
 ['Two shores','Survey the sea stack island. File the first chart in Loess Hills, then map the island below the chalk cliffs.'],
 ['Stone crossing','Collect the steppe notes, measure the mangrove arch and file the crossing chart in Cuesta Ridges.'],
 ['Twin signals','Survey the monolith in Flooded Karst, record its location in Silver Birch Hills and survey its counterpart on the reef.'],
 ['Ash and iron','Collect the search notes in Scoria Fields, recover the recorder at Caldera Lakes and file the crash location in River Gorges.'],
 ['The final meridian','Survey the oasis observatory and file its position in the badlands. Finish the atlas by measuring the desert arch.']
];
const legModes=['Survey','Precision','Slalom','Cockpit','Speed run','Glide'];
const instruments=['Longer landmark scans','Stronger airbrakes','Faster landing jets','Improved roll response'];
const groundOrders={
 temple:['Mark the first survey point','Mark the second point','Log the temple location'],
 arch:['Mark one side of the arch','Mark the opposite side','Log the crossing'],
 crater:['Mark the first rim point','Mark the opposite point','Log the impact site'],
 wreck:['Mark the first search point','Check the second point','Recover the recorder'],
 falls:['Mark the first viewpoint','Mark the second viewpoint','Log the waterfall'],
 island:['Mark the first coastal point','Mark the second point','Log the island location'],
 monolith:['Mark the first reference point','Mark the second point','Log the monolith location'],
 observatory:['Mark the first viewpoint','Mark the second viewpoint','Log the observatory location']
};
const makeVoyage=()=>({leg:0,gate:0,field:0,tracking:false});
let voyage=makeVoyage(),voyageMark=null,ringMesh=null,ringID=-1,lastVoyageUI=-1;
try{
 const v=expedition.voyage;
 if(v&&Number.isInteger(v.leg)&&v.leg>=0&&v.leg<=surveys.length&&Number.isInteger(v.gate)&&v.gate>=0&&v.gate<=4&&Number.isInteger(v.field)&&v.field>=0&&v.field<=2){
  voyage={leg:v.leg,gate:v.gate,field:v.field,tracking:v.tracking===true&&v.leg<surveys.length};
 }
}catch(_){}
