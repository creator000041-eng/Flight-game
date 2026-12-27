// Run from test.mjs. Use actual checkpoint transitions and the terrain worker
// with a simulated pilot. No debug keys or developer mode in the client.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const read = file => readFileSync(file,'utf8')
const worker = read('dist/game.js').split('\n').find(line=>line.startsWith('const WORKER_CODE='))
const context = {
  expedition:{album:{},stats:{gorgeBest:0}}, active:true, photo:null, tumble:null, swim:null,
  air:{stalled:false,spool:0,load:1}, mode:'flight', park:null, yaw:0, roll:0, pitch:0, jumpHeight:0,
  cockpit:true, riding:false, speed:150, pos:[0,1000,0], held:id=>id==='loot'&&context.working, working:true,
  bindings:{dive:["KeyG"]},keyLabel:x=>x,bindText:x=>x,campaignMark:null, saveExp(){}, saveLocation(){}, toast(){}, msg(){},
  $:()=>({classList:{remove(){}}}), assert
}
const modules = ['routes','operations','sites','structures','actions'].map(name=>read('src/campaign/'+name+'.js'))
runInNewContext([
  JSON.parse(worker.slice('const WORKER_CODE='.length,-1)),
  'function townDist(s){return Math.hypot(pos[0]-s.x,pos[2]-s.z)}',
  read('src/game/diving.js'),
  read('src/core/vectors.js'),
  read('src/world/landmarks.js'),
  ...modules,
  `
  assert.deepEqual([0,5,6,13,14,23,24,33,34,39].map(chapterOf),[0,0,1,1,2,2,3,3,4,4])
  assert.equal(readCampaign({index:40,active:true}).active,false)
  routeState=readCampaign({index:34,active:false})
  assert.equal(mission().name,'The Final Coordinates')
  assert.equal(campaignOn(),false)
  assert.equal(siteState(stations.vault),1)
  // An ordinary field arrival can finish on foot, but runway drills,
  // courier transport and loose glass freight retain their constraints.
  let expDistancePos,walkVX,walkVZ,jumpVelocity,groundZoom
  routeState=readCampaign({index:6,step:1,active:true});
  const arrival=stations.aspen,arrivalJob=operation();
  assert.equal(arrivalJob.type,'land');assert.ok(allowsFootArrival(arrivalJob));
  mode='walk';park={p:[arrival.x-53,arrival.y+3,arrival.z+117],yaw:0};
  pos=[arrival.x-47,arrival.y-2,arrival.z+107];campaignTick(.05);assert.equal(operation(),arrivalJob);
  pos=[arrival.x,arrival.y+13,arrival.z];campaignTick(.05);assert.equal(operation(),arrivalJob);
  pos=[arrival.x,arrival.y+1.72,arrival.z];routeState.loose=true;campaignTick(.05);assert.equal(operation(),arrivalJob);
  routeState.loose=false;riding=true;campaignTick(.05);assert.equal(operation(),arrivalJob);
  riding=false;campaignTick(.05);assert.equal(operation().type,'touch');assert.equal(routeState.step,2);
  for(const [index,step] of [[1,1],[5,1]]){
   routeState=readCampaign({index,step,active:true});const job=operation(),s=stations[job.site];
   assert.ok(!allowsFootArrival(job));pos=[s.x,s.y+1.72,s.z];campaignTick(.05);assert.equal(operation(),job);
  }
  mode='flight';park=null;pos=[0,1000,0];routeState=readCampaign(null)
  const footGround=height
  routeState.active=true
  let steps=0,posts=0
  for(const s of stationList){
    for(const detail of [false,true]){
      const vertices=makeStation(s,detail)
      assert.ok(vertices.length>0&&vertices.length%18===0&&vertices.every(Number.isFinite),s.name)
    }
    assert.equal(height(s.x,s.z),s.y)
    assert.equal(waterAt(s.x,s.z),0)
    if(!s.trail)continue
    for(let i=1;i<s.trail.length;i++){
      const a=s.trail[i-1],b=s.trail[i]
      for(let j=0;j<=20;j++){
        const x=s.x+lerp(a[0],b[0],j/20),z=s.z+lerp(a[2],b[2],j/20)
        assert.ok(!stationBlocked(x,z)&&!waterAt(x,z),s.name+' blocked at leg '+i)
      }
    }
  }
  // Check the new art independently of checkpoint progression and path physics.
  const ruinPalettes=new Set(),bridgePalettes=new Set();
  let bridgeLegs=0,maxStationTris=0;
  for(const s of stationList){
    if(s.ruins)ruinPalettes.add(JSON.stringify(ruinArt(s)));
    for(const detail of [false,true]){
      const a=makeStation(s,detail),b=makeStation(s,detail);
      assert.deepEqual(a,b,'deterministic station art: '+s.name);
      if(detail&&!s.rescue)assert.ok(a.some((v,i)=>i%6===3&&v>=46&&v<49),s.name+' material-specific framing');
      maxStationTris=Math.max(maxStationTris,a.length/18);
      if(s.trail){
        const style=bridgeArt(s),tag=style.tag;
        let tagged=0;for(let i=3;i<a.length;i+=6)if(Math.floor(a[i])===tag)tagged++;
        assert.ok(tagged>0,'bridge boards retained at both LODs');
      }
    }
    if(s.trail){
      bridgePalettes.add(JSON.stringify(bridgeArt(s)));
      for(let i=1;i<s.trail.length;i++)if(timberCrossing(s,i)){
        bridgeLegs++;
        const [x,y,z]=s.trail[i-1],q=s.trail[i];
        for(let j=0;j<=10;j++){
          const t=j/10,X=lerp(x,q[0],t),Z=lerp(z,q[2],t);
          assert.ok(Math.abs(fieldSurface(s,s.x+X,s.z+Z)-(s.y+lerp(y,q[1],t)))<1e-6);
          assert.ok(!stationBlocked(s.x+X,s.z+Z,s.y+lerp(y,q[1],t)));
        }
      }
    }
  }
  assert.equal(ruinPalettes.size,3);assert.equal(bridgePalettes.size,4);assert.equal(bridgeLegs,11);
  const partIds=['lever','needle','needleBase','dial','page','tray','glass','motor','radio','battery','kit','flag','dish','beacon','recorder','spool','vane','mast','scope','shutter','salvage'];
  for(const id of partIds){
    const a=partGeometry(id),b=partGeometry(id);
    assert.ok(a.length>0&&a.length%18===0&&a.every(Number.isFinite),id);
    assert.deepEqual(a,b,id);assert.ok(a.length/18<2500,id+' triangle budget');
    if(['radio','battery','kit','recorder','lever','dial','salvage'].includes(id)){
      assert.ok(a.some((v,i)=>i%6===3&&v>=42&&v<43),id+' close-scale physical control material');
    }
    if(['radio','battery','kit','recorder','lever','dial','salvage'].includes(id)){
      assert.ok(a.some((v,i)=>i%6===3&&v>=44&&v<45),id+' close-scale metal fittings');
    }
    if(['radio','battery','kit','motor','recorder','scope','shutter','flag','salvage'].includes(id))assert.ok(a.some((v,i)=>i%6===3&&v>=30&&v<38),id+' equipment materials');
  }
  for(const load of ['Medicine','Beacon','River charts','Motor']){
    const a=freightGeometry(load);
    assert.ok(a.length>0&&a.length%18===0&&a.every(Number.isFinite)&&a.length/18<400,load);
    assert.deepEqual(a,freightGeometry(load));
    assert.ok(a.some((v,i)=>i%6===3&&v>=32&&v<33),load+' painted equipment material');
  }
  assert.notDeepEqual(freightGeometry('Medicine'),freightGeometry('Beacon'));
  assert.notDeepEqual(partGeometry('radio'),partGeometry('battery'));
  console.log('Landmark finishing pass',{ruinStyles:ruinPalettes.size,bridgeStyles:bridgePalettes.size,bridgeLegs,parts:partIds.length,maxStationTris});
  // Record actual rigid transforms without needing WebGL in this VM.
  const transforms=[],u={},gl={
    uniform1f(){},uniform3fv(_,v){assert.ok(v.every(Number.isFinite));transforms.push(...v)}
  }
  const windX=5,windZ=3
  function draw(){}
  function mesh(v){
    assert.ok(v.length>0&&v.length%18===0&&v.every(Number.isFinite))
    return v
  }
  function captureParts(){
    transforms.length=0
    drawFieldActions(pos)
    return transforms.slice()
  }
  function finishInteraction(op){
    const before=captureParts()
    assert.ok(before.length)
    const saved=JSON.stringify(routeState)
    const p=pos.slice()
    pos[0]+=50;campaignTick(.05)
    assert.equal(fieldAction,null)
    assert.equal(JSON.stringify(routeState),saved)
    pos=p;assert.ok(campaignAction())
    assert.equal(operation(),op)
    assert.equal(fieldAction.job,op)
    campaignTick(.71)
    const partial=fieldAction.t
    assert.notDeepEqual(captureParts(),before,op.text)
    assert.equal(JSON.stringify(routeState),saved)
    active=false;campaignTick(2);active=true
    assert.equal(fieldAction.t,partial)
    assert.ok(partial>0&&partial<1)
    working=false;campaignTick(.07)
    assert.ok(fieldAction.t<partial)
    working=true
    const resumed=fieldAction.t
    campaignAction()
    assert.equal(fieldAction.t,resumed)
    for(let i=0;i<35&&fieldAction;i++)campaignTick(.05)
    assert.equal(fieldAction,null)
    assert.notEqual(operation(),op)
  }
  const vault=stations.vault
  assert.ok(stationBlocked(vault.x,vault.z-33,vault.y))
  for(const s of stationList){
    const margin=s.trail?690:280
    for(const dx of [-margin,0,margin])for(const dz of [-235,0,235])assert.equal(outpostAt(s.x+dx,s.z+dz),s)
    assert.equal(outpostAt(s.x+margin+1,s.z),null)
    assert.equal(outpostAt(s.x,s.z+236),null)
    if(s.sea){
      const below=makeStation(s,true,false,true)
      assert.ok(below.length>0&&below.every(Number.isFinite))
      const p=salvagePoint(s,0)
      assert.ok(wreckBlocked(...p))
      assert.ok(wreckBlocked(p[0]+3,p[1],p[2]))
      assert.ok(!wreckBlocked(p[0],p[1],p[2]-5))
      for(let i=60;i<=99;i++){
        assert.ok(height(s.x,s.z+i)>.1&&!waterAt(s.x,s.z+i))
        assert.ok(!stationBlocked(s.x,s.z+i))
      }
    }
  }
  while(campaignOn()){
    assert.ok(++steps<=122)
    const op=operation(),s=stations[op.site],target=campaignTarget()
    assert.deepEqual(readCampaign(JSON.parse(JSON.stringify(routeState))),routeState)
    if(steps===38){
      assert.equal(posts,48)
      assert.equal(routeState.index,14)
      assert.equal(readCampaign({index:14,active:false}).active,false)
    }
    if(['land','ride','race','scan'].includes(op.type)&&target){
      pos=target.slice()
      captureParts()
    }
    if(op.load==='Glass lens'&&op.type==='land'){
      mode='walk';park={p:[s.x+5,s.y+3,s.z],yaw:0}
      pos=[s.x+5,s.y+1.72,s.z-6]
      routeState.loose=true
      assert.ok(campaignAction())
      campaignTick(.3);assert.equal(routeState.loose,true)
      captureParts()
      campaignTick(1);assert.equal(routeState.loose,false)
      assert.equal(operation(),op)
      park=null
    }
    if(op.type==='picture'){
      mode='walk';pos=[s.x,s.y+2,s.z]
      photo={p:[target[0],target[1],target[2]+25],pitch:0,yaw:0}
      framedAnimal=null;frameAnimal(s.species,target[0],target[1]-(s.species==='elk'?1:0),target[2])
      recordSpecimen();assert.equal(operation(),op)
      photo.yaw=Math.PI;frameAnimal(s.species,target[0],target[1]-(s.species==='elk'?1:0),target[2])
      recordSpecimen();assert.equal(expedition.album[s.species].range,25);photo=null
    }else if(op.type==='dive'){
      mode='walk';pos=[s.x,height(s.x,s.z+99)+1.72,s.z+99]
      assert.equal(waterAt(pos[0],pos[2]),0)
      toggleSwim()
      assert.ok(swim,'Dive entry at '+s.name)
      for(let j=0;j<=50;j++){
        const depth=seaDepth(lerp(pos[0],target[0],j/50),lerp(pos[2],target[2],j/50))
        assert.ok(depth>2&&depth<55,'Swim path at '+s.name)
      }
      pos=target.slice()
      assert.ok(pos[1]<-2&&pos[1]>-44)
      pos[1]=0;campaignAction();assert.equal(operation(),op)
      pos=[target[0],target[1],target[2]-2]
      assert.equal(wreckBlocked(...pos),false)
      campaignAction();finishInteraction(op);toggleSwim();assert.equal(swim,null)
    }else if(op.type==='race'){
      mode='flight';yaw=0;pos=target;campaignTick(.1);campaignTick(66)
      assert.equal(gorgeLeg,0)
      for(const point of gorgeLine){pos=gorgeTarget();campaignTick(5)}
    }else if(op.type==='touch'){
      mode='walk';riding=false;pos=[s.x,s.y,s.z]
      assert.equal(campaignAction(),false)
      pos=target.slice();pos[2]+=target[2]<s.z?2.5:-2.5
      assert.ok(!stationBlocked(pos[0],pos[2]),op.text)
      if(op.bearing!==undefined){yaw=op.bearing+Math.PI;campaignAction();assert.equal(operation(),op)}
      if(op.point==='tower'||op.bearing!==undefined)yaw+=radioError()*Math.PI/180
      assert.ok(campaignAction(),op.text)
      finishInteraction(op)
    }else if(op.type==='ride'){
      mode='walk';riding=true
      for(let i=0;i<s.trail.length;i++){
        pos=trailPoint(op);posts++
        assert.ok(trailLoan())
        campaignTick(.05)
      }
      riding=false
    }else if(op.type==='land'||op.type==='escort'){
      mode='walk';park={p:[s.x+320,s.y+3,s.z]}
      pos=[s.x+5,s.y+1.72,s.z]
      riding=true;campaignTick(.05);assert.equal(operation(),op)
      riding=false
      if(op.type==='escort'||op.strip||op.load==='Courier'){
        campaignTick(.05);assert.equal(operation(),op)
      }else{
        assert.equal(jobPosition(op)[0],s.x)
        const checkpoint={...routeState}
        campaignTick(.05);assert.notEqual(operation(),op)
        routeState=checkpoint
      }
      park=null;mode='landed'
      if(op.strip){
        pos=[s.x,s.y+3,s.z+25];campaignTick(.05)
        assert.equal(operation(),op,'A stop beside the strip must not count')
      }
      pos=[s.x,s.y+3,s.z];campaignTick(.05)
    }else{
      mode='flight';if(target)pos=target
      if(holdTime(op)){
        cockpit=false
        drawSurveyVanes([1,0,0],[0,1,0],[0,0,1])
        cockpit=true
        assert.ok(fieldParts.has('vane'))
      }
      if(op.type==='drop'){
        speed=300;campaignAction();assert.equal(operation(),op)
        speed=150;campaignAction()
      }else{
        for(let i=0;i<150&&operation()===op;i++)campaignTick(.05)
      }
    }
    assert.notEqual(operation(),op,op.text)
  }
  assert.equal(routeState.index,40)
  assert.equal(steps,122)
  assert.equal(chartedStations().size,stationList.length)
  assert.equal(posts,108)
  assert.equal(siteState(stations.cape),1)
  assert.equal(readCampaign(routeState).active,false)
  assert.equal(mission(),undefined)
  for(let z=-28;z>=-46;z--)assert.equal(stationBlocked(vault.x,vault.z+z,vault.y),false)
  assert.ok(stationBlocked(vault.x+6,vault.z-42,vault.y))
  assert.equal(expedition.stats.gorgeBest,30)
  const checkpoint=JSON.stringify(routeState)
  replayingGorge=true;mode='flight';yaw=Math.PI;pos=gorgeTarget();campaignTick(.1)
  assert.equal(gorgeLeg,0)
  yaw=0;campaignTick(.1);assert.equal(gorgeLeg,1)
  pos[1]+=500;campaignTick(.1);assert.equal(gorgeLeg,0)
  for(const point of gorgeLine){pos=gorgeTarget();campaignTick(4)}
  assert.equal(expedition.stats.gorgeBest,24)
  assert.equal(JSON.stringify(routeState),checkpoint)
  assert.ok(!campaignOn())
  for(const s of [stations.bay,stations.wreck])assert.equal(wreckBlocked(...salvagePoint(s,0)),false)
  `
].join('\n'),context)
console.log('Campaign progression, save checkpoints and all trail routes passed.')

// Load the actual discovery store in a fresh global scope on each restart.
// A failed browser write should leave progress available for the next retry.
const key='flight.discovery.v2'
let saved=JSON.stringify({campaign:{index:14,active:false}})
let blocked=false
const storage={
  getItem(k){return k===key?saved:null},
  setItem(k,value){
    assert.equal(k,key)
    if(blocked)throw new Error('quota')
    saved=value
  }
}
function resume(){
  const sandbox={
    EXP_KEY:key,localStorage:storage,window:{addEventListener(){}},
    active:true,guideOn:false,atlasFailed:false,saveLocation(){},toast(){},
    $:()=>({classList:{remove(){}}}),assert
  }
  const source=[
    JSON.parse(worker.slice('const WORKER_CODE='.length,-1)),
    read('src/game/progress.js'),read('src/audio/music.js'),...modules
  ]
  runInNewContext(source.join('\n'),sandbox)
  return code=>runInNewContext(code,sandbox)
}
let play=resume()
play(`
  assert.equal(mission().name,'Into the Wild')
  assert.equal(campaignOn(),false)
  assert.equal(chartedStations().size,5)
  trackCampaign(true)
  assert.equal(scoreForBar(0).name,'Juniper in Rain')
  expedition.stats.gorgeBest=29.4
  expedition.album.eagle={range:22,biome:1}
  expedition.album.invalid={range:-1,biome:-1}
  routeState=readCampaign({index:30,step:2,post:4,active:true})
  saveRoute('')
`)
play=resume()
blocked=true
play(`
  assert.equal(scoreForBar(0).name,'Tide Tables')
  const savedRoute=routeState
  routeState=readCampaign({index:34,active:true})
  assert.equal(scoreForBar(0).name,'Homeward Light')
  routeState=savedRoute
  assert.equal(expedition.stats.gorgeBest,29.4)
  assert.equal(expedition.album.eagle.range,22)
  assert.ok(!expedition.album.invalid)
  assert.equal(operation().site,'pass')
  assert.equal(routeState.post,4)
  routeState.post++
  saveRoute('')
  assert.ok(atlasFailed&&expDirty)
  assert.equal(routeState.post,5)
`)
assert.equal(JSON.parse(saved).campaign.post,4)
blocked=false
play('saveExp();assert.ok(!atlasFailed&&!expDirty)')
play=resume()
play(`
  assert.equal(routeState.post,5)
  resetExp()
  assert.equal(routeState.index,0)
  assert.equal(expedition.stats.gorgeBest,0)
  assert.equal(Object.keys(expedition.album).length,0)
`)
console.log('Stage 1 resume, chapter music, album, time trial records, quota retry and reset passed.')
