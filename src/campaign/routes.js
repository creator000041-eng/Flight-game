// The next interaction is the checkpoint. Payloads are derived from that
// checkpoint, so a reload cannot duplicate a delivery or lose a passenger.
const fieldChapters=['First Flight','Beyond the Valley','The Wilderness','Forgotten Worlds','The Last Expedition'];
const chapterStarts=[0,6,14,24,34];
function chapterOf(i){return chapterStarts.findLastIndex(start=>i>=start)}
const operationsBook=(()=>{
 const mission=(name,brief,...steps)=>({name,brief,steps});
 const touch=(site,point,text,load='',prop=point)=>({type:'touch',site,point,text,load,prop});
 const land=(site,load='',radius=110)=>({type:'land',site,load,radius,text:'Land at '+stations[site].name});
 const survey=(site,text,ceiling,radius,seconds,limit)=>({type:'scan',site,text,ceiling,radius,seconds,limit});
 const trail=(site,back=false)=>({site,type:'ride',back,text:back?'Return along the marked trail':'Follow the striped trail posts'});
 const align=(site,point,to,text)=>{
  const a=stations[site],b=stations[to];
  return {...touch(site,point,text),bearing:Math.atan2(b.x-a.x,b.z-a.z)};
 };
 const picture=(site,species)=>({type:'picture',site,text:'Photograph the '+species});
 const dive=(site,text,offset=0)=>({type:'dive',site,text,offset});
 return [
  mission('Trim check','The old mail route has gone quiet. Test the aircraft before taking it over. You can start anywhere.',
   {type:'power',text:'Fly above 430 km/h for 3 seconds'},
   {type:'trim',text:'Hold level flight for 5 seconds'}),
  mission('The dark strip','Sandstone has lost its approach lights. Find the striped runway, inspect it from the air and set down on the strip.',
   survey('mesa','Inspect the runway',720,1300,3,850),
   {...land('mesa'),strip:true}),
  mission('Ground power','Restore the runway circuit. The striped generator feeds the control cabinet beside the windsock.',
   touch('mesa','power','Start the generator'),touch('mesa','tower','Switch on runway lights')),
  mission('Broken transmission','The tower has picked up a distress signal by the floodplain. Keep a steady bank over the ridge while the receiver locks on.',
   survey('marsh','Triangulate the signal',950,1550,6,760),
   land('marsh')),
  mission('The missing courier','Read the flight log at the wreck. Follow the debris to the orange tent to the stranded pilot and walk back to your ship.',
   touch('marsh','wreck','Open the flight log'),touch('marsh','pilot','Help the courier'),
   {type:'escort',site:'marsh',text:'Board your ship with the courier'}),
  mission('A seat home','Fly the courier back to Sandstone. Keep the wings level for the last few seconds of the approach.',
   {type:'arrival',site:'mesa',load:'Courier',text:'Stabilise on approach'},
   land('mesa','Courier'),touch('mesa','dock','Check in the courier','Courier','book')),
  mission('Glass freight','Move a replacement lens from the loading platform to Aspen Exchange. Hard banks can loosen its straps. If the indicator turns amber, secure it again by your parked ship.',
   touch('mesa','dock','Load the lens','','glass'),land('aspen','Glass lens'),touch('aspen','dock','Unload the lens','Glass lens','deliverGlass')),
  mission('The exchange','The road to the north cabin is out. Check the freight board and borrow a bicycle from the rack. Loan bikes work locally without changing your permanent unlock.',
   touch('aspen','tower','Read the trail dispatch','','book'),touch('aspen','rack','Sign out a trail bike')),
  mission('Timber run','Ride through the numbered trail sequence. Take the timber crossing and collect the cabin radio at the far end.',
   trail('aspen'),touch('aspen','cabin','Collect the radio','','radio')),
  mission('Return post','Bring the radio down the trail in reverse. Connect it at the trading post to reach Cypress.',
   trail('aspen',true),touch('aspen','tower','Connect the radio','','deliverRadio')),
  mission('Special delivery','Cypress needs a portable beacon. Load the crate, then release it above the striped drop zone at low altitude. The chute will guide it in.',
   touch('aspen','dock','Load the beacon','','beacon'),
   {type:'drop',site:'delta',load:'Beacon',text:'Release the beacon'}),
  mission('Dead stick','Simulate an engine failure. Coast without thrust near Cypress for four seconds, land on the strip, then reset the breaker.',
   {type:'glide',site:'delta',text:'Glide without thrust'},
   {...land('delta'),strip:true},touch('delta','power','Reset the breaker')),
  mission('The last manifest','Take the river charts to the trading post. Confirm the route from the cockpit before descending.',
   touch('delta','dock','Load river charts','','chart'),
   {...survey('braid','Read the river markers',1200,2000,4,920),cockpit:true,load:'River charts'},
   land('braid','River charts'),touch('braid','dock','Deliver the charts','River charts','deliverChart')),
  mission('Light the line','Borrow the river bike and ride out to the relay. Start the transmitter, return across the boardwalk and send the all-clear.',
   touch('braid','rack','Take the relay battery','','battery'),trail('braid'),touch('braid','cabin','Power the relay','','relay'),
   trail('braid',true),touch('braid','tower','Send the all-clear')),
  mission('Into the Wild','River Post picked up a weak broadcast from Juniper. Inspect the ridge and collect the ranger’s forecast.',
   survey('pine','Locate the ranger mast',1100,1600,4,900),land('pine'),touch('pine','dock','Read the storm bulletin','','book')),
  mission('Eye of the Storm','The weather balloon is drifting above Thunderhead. Sample the outer band before taking a lower cockpit reading.',
   {...survey('storm','Track the drifting balloon',1400,1050,5,1000),balloon:true},
   {...survey('storm','Record pressure at the mast',580,1250,4,720),cockpit:true},land('storm'),touch('storm','power','Isolate the lightning rod')),
  mission('Wings of the Valley','An eagle circles south of the mast. Leave space between the lens and the bird.',
   picture('storm','eagle')),
  mission('The Broken Bridge','A washed-out crossing has cut off the upper road. Ride the timber trail to the bridge crew and bring the bike back.',
   land('pine'),touch('pine','rack','Collect the repair kit','','kit'),trail('pine'),touch('pine','cabin','Hand over the repair kit','','deliverKit'),trail('pine',true)),
  mission('White Silence','A team went silent on the snow ridge. Follow the intermittent signal in the cockpit, then look for orange pennants by the wreck.',
   {...survey('ice','Trace the emergency beacon',850,1400,5,820),cockpit:true,beacon:true},land('ice'),touch('ice','wreck','Recover the flight log','','chart'),touch('ice','pilot','Check the shelter roster','','book')),
  mission('Against the Wind','Red Bluff has one dry clearing and no time for a landing. Carry medicine down from the shelter and release it above the two flags.',
   touch('ice','pilot','Pack the medical case','','kit'),{type:'drop',site:'bluff',text:'Release the medical case',load:'Medicine'}),
  mission('Canyon Run','Scout the evacuation route north through the gorge. Enter at the southern marker and follow the valley in under 65 seconds. A timeout returns guidance to the start.',
   {site:'bluff',type:'race',text:'Fly north · 35–380 m above terrain · 65 s'}),
  mission('The Herd','Look for elk south of the grass strip. The rangers need a clear photograph before opening the pass.',
   land('meadow'),picture('meadow','elk')),
  mission('Above the Treeline','The ridge observatory lost its drive. Bring back the tracking motor and calibrate the lens.',
   touch('meadow','dock','Load the tracking motor','','motor'),land('peak','Motor'),touch('peak','power','Restore the drive','','deliverMotor'),{...touch('peak','lens','Align the brass telescope'),bearing:Math.PI}),
  mission('After the Storm','The lens caught a flare on the snow ridge. Collect the last climber and take them to Juniper.',
   land('ice'),touch('ice','pilot','Meet the climber'),{site:'ice',type:'escort',text:'Board with the climber'},land('pine','Courier'),touch('pine','dock','Sign the climber in','','book')),
  mission('A Forgotten Signal','A coastal transmitter is repeating the observatory pulse. Trace it to Lantern Bay.',
   {...survey('bay','Decode the coastal pulse',680,1550,5,800),cockpit:true},land('bay'),touch('bay','power','Start the hydrophone')),
  mission('Beneath the Surface','Walk north to the shore. Dive beside the marker and follow the orange recorder down. Return to shore with the dive control.',
   dive('bay','Retrieve the submerged recorder'),touch('bay','dock','Play the recording','','recorder')),
  mission('The Stone Archive','The recording names an abandoned archive. Read the two pillars from sunset to sunrise.',
   land('archive'),touch('archive','west','Trace the setting sun'),touch('archive','east','Copy the tide marks')),
  mission('Island Hopping','Follow the tide chart along the coast. Identify the two anchorages from the air.',
   survey('reef','Locate the old anchorage',530,1250,4,760),survey('wreck','Identify the salvage pier',470,1100,4,670),land('wreck')),
  mission('The Sunken Cargo','A survey vessel broke apart north of the pier. Dive to the wreck and salvage its cargo.',
   dive('wreck','Release the orange chart case'),touch('wreck','dock','Dry the charts','','book')),
  mission('Echoes of the Past','The ship’s crew took refuge at Salt House. Match their last ration entry to the inscription on the western pillar.',
   land('reef'),touch('reef','dock','Open the ration ledger','','book'),touch('reef','west','Read the departure date')),
  mission('The Hidden Passage','The surveyors carried their instruments inland. Borrow a bike to reach the pass and collect the missing eyepiece.',
   land('pass'),touch('pass','rack','Sign out a trail bike'),trail('pass'),touch('pass','cabin','Recover the eyepiece','','glass'),trail('pass',true)),
  mission('Celestial Alignment','Bring the eyepiece to the coastal telescope. Use the engraved bearing to find the expedition.',
   land('cape','Eyepiece'),touch('cape','lens','Fit the eyepiece'),touch('cape','power','Engage the star tracker')),
  mission('The Lost Expedition','A torn sail is visible off Lantern Bay. Search underwater for the expedition seal and compare it with the archive.',
   survey('bay','Find the torn sail',520,1200,3,650),land('bay'),dive('bay','Recover the seal from the stern',16),land('archive','Seal'),touch('archive','east','Match the expedition seal')),
  mission('The Vault','The tide vault has two locks. Face sunrise at the eastern pillar and sunset at the western one. When the shutters open, walk inside.',
   land('vault'),{...touch('vault','east','Set the dawn lock'),bearing:Math.PI/2},{...touch('vault','west','Set the dusk lock'),bearing:-Math.PI/2},touch('vault','vault','Enter the vault and recover the tide atlas')),
  mission('The Final Coordinates','The atlas has a second chart sewn into its spine. Take it outside and tune the vault radio to the weather crew at Thunderhead.',
   align('vault','tower','storm','Lock onto Thunderhead'),survey('storm','Trace the weather signal',690,1600,5,720),land('storm'),touch('storm','dock','Collect the weather log','','chart')),
  mission('Beyond the Storm','A break in the cloud leads south. Read the instruments from the cockpit, then carry the forecast to Windgap Saddle.',
   {...survey('storm','Record the cloud base',780,1500,5,720),cockpit:true},land('saddle','Weather log'),touch('saddle','tower','Relay the forecast to Sandstone')),
  mission('The Lost Passage','The keeper hid a chart in the trail shelter. Ride out from the rack and bring it back before leaving the pass.',
   touch('saddle','rack','Borrow a trail bike'),trail('saddle'),touch('saddle','cabin','Read the keeper’s chart','','book'),trail('saddle',true)),
  mission('Into the Abyss','The chart marks a submerged instrument room north of Starwatch Point. Swim between the shore lights and enter from the south.',
   land('cape','Keeper’s chart'),dive('cape','Recover the solar filter'),touch('cape','lens','Read the summit bearing through the filter')),
  mission('The Summit','Follow the bearing inland. Survey the ridge before landing at Sunrise Observatory and aim its telescope at Sandstone Field.',
   survey('summit','Survey the summit shelf',850,1500,5,720),land('summit','Solar filter'),touch('summit','power','Power the observatory'),align('summit','lens','mesa','Sight Sandstone Field')),
  mission('Sunward','Bring the finished atlas home. Fly a steady survey over the runway, land on the strip and send the route back to the summit.',
   survey('mesa','Chart the home strip',520,1200,4,650),{...land('mesa','Completed atlas'),strip:true},align('mesa','tower','summit','Transmit the expedition atlas'))

 ];
})();
// Derive chart history from completed operations, including old saves.
function chartedStations(){
 const known=new Set();
 for(let i=0;i<=routeState.index&&i<operationsBook.length;i++){
  const steps=operationsBook[i].steps;
  const count=i===routeState.index?routeState.step:steps.length;
  for(let j=0;j<count;j++)if(steps[j].site)known.add(stations[steps[j].site]);
 }
 return known;
}
function fieldClue(job){
 if(job.site==='ice'&&job.point==='pilot')return 'The last name on the roster is circled. One climber stayed behind to keep the rescue lamp lit.';
 if(job.site==='bay'&&job.point==='dock')return 'The hydrophone caught a repeating sequence. Three low knocks, then five high ones. The same pattern appears on the inland pillars.';
 if(job.site==='archive'&&job.point==='east')return 'Three notches face sunset. Five face dawn. Together they mark the safe tide for a coastal crossing.';
 if(job.site==='reef'&&job.point==='west')return 'The final ledger entry is a bicycle loan. The crew took the pass with the telescope eyepiece.';
 if(job.site==='cape'&&job.point==='power')return 'The last engraved bearing points back to Lantern Bay. Search east of the listening room.';
 if(job.point==='vault')return 'Beyond the shutters, the brass table holds the crew’s tide atlas. Its shallows and anchorages are still legible.';
 return '';
}
function readCampaign(data){
 const index=Number.isInteger(data?.index)&&data.index>=0&&data.index<=operationsBook.length?data.index:0;
 const m=operationsBook[index];
 const step=Number.isInteger(data?.step)&&m?.steps[data.step]?data.step:0;
 const job=m?.steps[step],length=job?.type==='ride'?stations[job.site].trail.length:0;
 const post=Number.isInteger(data?.post)&&data.post>=0&&data.post<length?data.post:0;
 return {index,step,post,active:!!m&&data?.active===true,loose:job?.load==='Glass lens'&&!!data?.loose};
}
const courierPath=[];
let campaignMark=null;
let routeState=readCampaign(expedition.campaign);
let holdSeconds=0,routeClock=0,routeHudTime=-1,fallingCrate=null,roughTime=0;
// A replay borrows the original mission without changing the saved checkpoint.
const gorgeIndex=operationsBook.findIndex(m=>m.steps[0].type==='race');
let replayingGorge=false;
function mission(){return operationsBook[replayingGorge?gorgeIndex:routeState.index]}
function operation(){return mission()?.steps[replayingGorge?0:routeState.step]}
function campaignOn(){return replayingGorge||routeState.active&&!!operation()}
function resetCampaign(){
 fieldAction=cacheMotion=null;
 replayingGorge=false;
 resetGorge();
 $('missionText').classList.remove('loose');
 courierPath.length=0;routeState=readCampaign(null);holdSeconds=roughTime=0;fallingCrate=null;
}
function saveRoute(line){
 expedition.campaign=routeState;
 routeHudTime=-1;campaignMark=null;
 saveExp();saveLocation();
 if(line)toast(line);
}
function trackCampaign(on){
 fieldAction=null;
 replayingGorge=false;
 resetGorge();
 if(on){

  if(guideOn)changeGuide(false);
 }
 routeState.active=on&&!!operation();
 holdSeconds=roughTime=0;$('missionText').classList.remove('loose');$('missionText').textContent='';
 saveRoute('');
}
function advanceRoute(){
 const previous=mission();
 holdSeconds=roughTime=routeState.post=0;routeState.loose=false;
 if(++routeState.step<previous.steps.length){saveRoute(operation().text);return}
 routeState.index++;routeState.step=0;
 if(!mission())routeState.active=false;
 $('missionText').textContent='';
 saveRoute(routeState.index===6?'First Flight complete · Airbrakes improved':
  routeState.index===14?'Beyond the Valley complete · Landing jets improved':
  routeState.index===24?'The Wilderness complete':routeState.index===34?'Forgotten Worlds complete · The Last Expedition':
  !mission()?'The Last Expedition complete · Atlas transmitted':
  previous.name+' complete · '+mission().name);
}
function trailLoan(){
 if(!campaignOn())return false;
 const job=operation(),s=stations[job.site];
 return !!s?.trail&&(job.type==='ride'||job.point==='cabin'||job.point==='tower'&&routeState.index!==7)&&
  Math.hypot(s.x-pos[0],s.z-pos[2])<850;
}
