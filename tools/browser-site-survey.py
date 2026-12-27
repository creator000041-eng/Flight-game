"""Real Blob Worker protocol check for background site discovery.
SUNWARD_CHROME=/path/to/chromium python tools/browser-site-survey.py
This isolated check measures worker round trips, not rendering FPS.
"""
import json
import os
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent.parent
line=next(l for l in (root/"dist/game.js").read_text().splitlines() if l.startswith("const SCENERY_CODE="))
source=json.loads(line[len("const SCENERY_CODE="):-1])
terrain_line=next(l for l in (root/"dist/game.js").read_text().splitlines() if l.startswith("const WORKER_CODE="))
terrain=json.loads(terrain_line[len("const WORKER_CODE="):-1])
pure=terrain.rsplit("onmessage=e=>",1)[0]+(root/"src/world/landmark-sites.js").read_text()+ (root/"src/world/relic-sites.js").read_text()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("SUNWARD_CHROME") or shutil.which("chromium"),args=["--disable-dev-shm-usage"])
    page=browser.new_page()
    out=page.evaluate(r"""async ({source,pure})=>{
 const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'})),worker=new Worker(url);
 function send(msg){const start=performance.now();let submitMs=0;return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('worker timeout')),20000);
  worker.onerror=e=>{clearTimeout(timer);reject(Error(e.message||'worker error'))};
  worker.onmessage=e=>{clearTimeout(timer);if(e.data.error)reject(Error(e.data.error));else resolve({data:e.data,ms:performance.now()-start,submitMs});};
  worker.postMessage(msg);submitMs=performance.now()-start;
 });}
 try{
  const townCandidate={id:'lumen',i:0,j:0,x:8000,z:8000,rare:false,kind:'engine'};
 const fallsCandidate={id:'lm:19,-16',i:19,j:-16,x:464812.32712090015,z:-368046.848899126};
 const evaluateSite=new Function(pure+"\nreturn (kind,c)=>kind==='town'?townSite(c):kind==='relic'?relicSite(c.i,c.j):lmSite(c);")();
 let started=performance.now(),syncTown=evaluateSite('town',townCandidate),townMain=performance.now()-started;
 started=performance.now();const syncFalls=evaluateSite('landmark',fallsCandidate),fallsMain=performance.now()-started;
 const town=await send({kind:'site-survey',survey:'town',token:1,candidate:townCandidate});
  if(town.data.token!==1||town.data.site?.buildings.length!==8)throw Error('unexpected town result');
  const falls=await send({kind:'site-survey',survey:'landmark',token:2,candidate:fallsCandidate});
  if(falls.data.token!==2||falls.data.site?.kind!=='falls'||!falls.data.site.edge)throw Error('waterfall data was not cloned');
  if(JSON.stringify(town.data.site)!==JSON.stringify(syncTown)||JSON.stringify(falls.data.site)!==JSON.stringify(syncFalls))throw Error('worker and synchronous metadata differ');
  const relicCandidates=new Function(pure+"\nreturn ()=>[[-40,-40],[-22,-40],[14,-38],[-8,8],[-56,-99]].map(([i,j])=>relicCandidate(i,j));")()();
  const relics=[];
  for(const [i,candidate] of relicCandidates.entries()){
   const t=performance.now(),expected=evaluateSite('relic',candidate),mainMs=performance.now()-t;
   const reply=await send({kind:'site-survey',survey:'relic',token:3+i,candidate});
   if(reply.data.token!==i+3||reply.data.id!==candidate.id||JSON.stringify(reply.data.site)!==JSON.stringify(expected))throw Error('relic worker metadata differs');
   relics.push({type:expected?.type,mainMs,submitMs:reply.submitMs,roundTripMs:reply.ms});
  }
  if(new Set(relics.map(r=>r.type)).size!==5)throw Error('all five cosmetic types must match');
  const geometry=await send({kind:'flight',key:'12,16',tile:{x:12,z:16},epoch:3,
   cfg:{quality:1,density:2,groundTextures:2,importedAsset:false},landing:null});
  if(geometry.data.epoch!==3||!(geometry.data.vertices instanceof Float32Array)||!geometry.data.vertices.every(Number.isFinite))throw Error('ordinary scenery failed after survey');
  return {townBuildings:town.data.site.buildings.length,falls:falls.data.site.kind,clonedEdge:!!falls.data.site.edge,
   sceneryVertices:geometry.data.vertices.length/6,relics,mainSyncMs:{town:townMain,landmark:fallsMain},mainSubmitMs:{town:town.submitMs,landmark:falls.submitMs},roundTripMs:{town:town.ms,landmark:falls.ms,scenery:geometry.ms}};
 }finally{worker.terminate();URL.revokeObjectURL(url);}
}""",{"source":source,"pure":pure})
    browser.close()
    print(json.dumps(out,indent=2))
