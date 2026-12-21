// Run from test.mjs. Use actual checkpoint transitions and the terrain worker
// with a simulated pilot. No debug keys or developer mode in the client.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const read = file => readFileSync(file,'utf8')
const worker = read('dist/game.js').split('\n').find(line=>line.startsWith('const WORKER_CODE='))
const context = {
  expedition:{}, active:true, photo:null, tumble:null, swim:null,
  air:{stalled:false,spool:0,load:1}, mode:'flight', park:null, yaw:0, roll:0, pitch:0, jumpHeight:0,
  cockpit:true, riding:false, speed:150, pos:[0,1000,0], held:()=>false,
  bindings:{dive:["KeyG"]},keyLabel:x=>x,bindText:x=>x,campaignMark:null, saveExp(){}, saveLocation(){}, toast(){}, msg(){},
  $:()=>({classList:{remove(){}}}), assert
}
const modules = ['routes','operations','structures'].map(name=>read('src/campaign/'+name+'.js'))
runInNewContext([
  JSON.parse(worker.slice('const WORKER_CODE='.length,-1)),
  'function townDist(s){return Math.hypot(pos[0]-s.x,pos[2]-s.z)}',
  read('src/game/diving.js'),
  ...modules,
  `
  assert.deepEqual([0,5,6,13,14,23,24,33].map(chapterOf),[0,0,1,1,2,2,3,3])
  assert.equal(readCampaign({index:34,active:true}).active,false)
  let expDistancePos,walkVX,walkVZ,jumpVelocity,groundZoom
  const footGround=height
  routeState.active=true
  let steps=0,posts=0
  for(const s of stationList){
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
  while(campaignOn()){
    assert.ok(++steps<=101)
    const op=operation(),s=stations[op.site],target=campaignTarget()
    assert.deepEqual(readCampaign(JSON.parse(JSON.stringify(routeState))),routeState)
    if(steps===38){
      assert.equal(posts,48)
      assert.equal(routeState.index,14)
      assert.equal(readCampaign({index:14,active:false}).active,false)
    }
    if(op.type==='picture'){
      mode='walk';pos=[s.x,s.y+2,s.z]
      photo={p:[target[0],target[1],target[2]+25],pitch:0,yaw:0}
      recordSpecimen();assert.equal(operation(),op)
      photo.yaw=Math.PI;recordSpecimen();photo=null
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
      pos=target;campaignAction();toggleSwim();assert.equal(swim,null)
    }else if(op.type==='race'){
      mode='flight';pos=target;campaignTick(.1);campaignTick(66)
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
    }else if(op.type==='ride'){
      mode='walk';riding=true
      for(let i=0;i<s.trail.length;i++){
        pos=trailPoint(op);posts++
        assert.ok(trailLoan())
        campaignTick(.05)
      }
      riding=false
    }else if(op.type==='land'||op.type==='escort'){
      mode='landed';pos=[s.x,s.y+3,s.z];campaignTick(.05)
    }else{
      mode='flight';if(target)pos=target
      if(op.type==='drop'){
        speed=300;campaignAction();assert.equal(operation(),op)
        speed=150;campaignAction()
      }else{
        for(let i=0;i<150&&operation()===op;i++)campaignTick(.05)
      }
    }
    assert.notEqual(operation(),op,op.text)
  }
  assert.equal(routeState.index,34)
  assert.equal(steps,101)
  assert.equal(posts,84)
  `
].join('\n'),context)
console.log('Campaign progression, save checkpoints and all trail routes passed.')
