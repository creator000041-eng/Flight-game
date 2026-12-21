// The next interaction is the checkpoint. Payloads are derived from that
// checkpoint, so a reload cannot duplicate a delivery or lose a passenger.
const fieldChapters=['First Flight','Beyond the Valley'];
const operationsBook=(()=>{
 const mission=(name,brief,...steps)=>({name,brief,steps});
 const touch=(site,point,text,load='')=>({type:'touch',site,point,text,load});
 const land=(site,load='',radius=110)=>({type:'land',site,load,radius,text:'Land at '+stations[site].name});
 const survey=(site,text,ceiling,radius,seconds,limit)=>({type:'scan',site,text,ceiling,radius,seconds,limit});
 const trail=(site,back=false)=>({site,type:'ride',back,text:back?'Return along the marked trail':'Follow the striped trail posts'});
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
   land('mesa','Courier'),touch('mesa','dock','Check in the courier','Courier')),
  mission('Glass freight','Move a replacement lens from the loading platform to Aspen Exchange. Hard banks can loosen its straps. If the indicator turns amber, secure it again by your parked ship.',
   touch('mesa','dock','Load the lens'),land('aspen','Glass lens'),touch('aspen','dock','Unload the lens','Glass lens')),
  mission('The exchange','The road to the north cabin is out. Check the freight board and borrow a bicycle from the rack. Loan bikes work locally without changing your permanent unlock.',
   touch('aspen','tower','Read the trail dispatch'),touch('aspen','rack','Sign out a trail bike')),
  mission('Timber run','Ride through the numbered trail sequence. Take the timber crossing and collect the cabin radio at the far end.',
   trail('aspen'),touch('aspen','cabin','Collect the radio')),
  mission('Return post','Bring the radio down the trail in reverse. Connect it at the trading post to reach Cypress.',
   trail('aspen',true),touch('aspen','tower','Connect the radio')),
  mission('Special delivery','Cypress needs a portable beacon. Load the crate, then release it above the striped drop zone at low altitude. The chute will guide it in.',
   touch('aspen','dock','Load the beacon'),
   {type:'drop',site:'delta',load:'Beacon',text:'Release the beacon'}),
  mission('Dead stick','Simulate an engine failure. Coast without thrust near Cypress for four seconds, land on the strip, then reset the breaker.',
   {type:'glide',site:'delta',text:'Glide without thrust'},
   {...land('delta'),strip:true},touch('delta','power','Reset the breaker')),
  mission('The last manifest','Take the river charts to the trading post. Confirm the route from the cockpit before descending.',
   touch('delta','dock','Load river charts'),
   {...survey('braid','Read the river markers',1200,2000,4,920),cockpit:true,load:'River charts'},
   land('braid','River charts'),touch('braid','dock','Deliver the charts','River charts')),
  mission('Light the line','Borrow the river bike and ride out to the relay. Start the transmitter, return across the boardwalk and send the all-clear.',
   touch('braid','rack','Take the relay battery'),trail('braid'),touch('braid','cabin','Power the relay'),
   trail('braid',true),touch('braid','tower','Send the all-clear'))
 ];
})();
function readCampaign(data){
 const index=Number.isInteger(data?.index)&&data.index>=0&&data.index<=operationsBook.length?data.index:0;
 const m=operationsBook[index];
 const step=Number.isInteger(data?.step)&&m?.steps[data.step]?data.step:0;
 const job=m?.steps[step],length=job?.type==='ride'?stations[job.site].trail.length:0;
 const post=Number.isInteger(data?.post)&&data.post>=0&&data.post<length?data.post:0;
 return {index,step,post,active:!!m&&data?.active===true&&!voyage.tracking,loose:job?.load==='Glass lens'&&!!data?.loose};
}
const courierPath=[];
let routeState=readCampaign(expedition.campaign);
let holdSeconds=0,routeClock=0,routeHudTime=-1,fallingCrate=null,roughTime=0;
function mission(){return operationsBook[routeState.index]}
function operation(){return mission()?.steps[routeState.step]}
function campaignOn(){return routeState.active&&!!operation()}
function resetCampaign(){
 $('missionText').classList.remove('loose');
 courierPath.length=0;routeState=readCampaign(null);holdSeconds=roughTime=0;fallingCrate=null;
}
function saveRoute(line){
 expedition.campaign=routeState;
 routeHudTime=lastVoyageUI=-1;voyageMark=null;
 saveExp();saveLocation();
 if(line)toast(line);
}
function trackCampaign(on){
 if(on){
  voyage.tracking=false;expedition.voyage=voyage;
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
  !mission()?'Beyond the Valley complete · Landing jets improved':
  previous.name+' complete · '+mission().name);
}
function trailLoan(){
 if(!campaignOn())return false;
 const job=operation(),s=stations[job.site];
 return !!s?.trail&&(job.type==='ride'||job.point==='cabin'||job.point==='tower'&&routeState.index!==7)&&
  Math.hypot(s.x-pos[0],s.z-pos[2])<850;
}
