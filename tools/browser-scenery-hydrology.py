"""Actual Blob Worker scenery protocol and paired generation diagnostic.

SUNWARD_CHROME=/path/to/chromium python tools/browser-scenery-hydrology.py --compare-base=7315f97
No production hooks. Timings are serial worker round trips, not GPU FPS.
"""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compare-base')
parser.add_argument('--compare-bounds',action='store_true')
args=parser.parse_args()
def extract(bundle,name):
    prefix=f'const {name}='
    return json.loads(next(l for l in bundle.splitlines() if l.startswith(prefix))[len(prefix):-1])
bundle=(root/'dist/game.js').read_text()
source=extract(bundle,'SCENERY_CODE')
terrain=extract(bundle,'WORKER_CODE').rsplit('onmessage=e=>',1)[0]
base=extract(subprocess.check_output(['git','show',args.compare_base+':dist/game.js'],cwd=root,text=True),'SCENERY_CODE') if args.compare_base else source
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),args=['--disable-dev-shm-usage'])
    page=browser.new_page()
    data=page.evaluate(r"""async ({source,terrain,base,paired,compareBounds})=>{
 const build=new Function(terrain+'\nreturn buildTerrain')();
 const fixtures=[];
 for(const [x,z] of [[8000,8550],[7200,7730],[3650,-19500],[-133800,44500],[-209800,89500],[-220000,-160000]]){
  for(const size of [60,120,480]){
   const tile={x:Math.floor(x/size),z:Math.floor(z/size),size,segments:12,epoch:1,k:'test'};
   const cfg={quality:2,density:3,groundDetail:2,groundTextures:3,groundPlants:3};
   if(size<480){
    const m=build(tile.x,tile.z,tile.segments,size);
    fixtures.push({kind:'ground',tile,m:{x0:m.x0,z0:m.z0,size,segments:12,heights:Float32Array.from({length:169},(_,i)=>m.vertices[i*6+1])},cfg,landing:null,key:tile.k,epoch:1});
   }else for(const kind of ['detail','distant'])fixtures.push({kind,tile,cfg,landing:null,key:tile.k,epoch:1});
  }
 }
 const same=(a,b)=>{if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true};
 const traces={before:[],after:[]};let expected=null,vertices=0,colliders=0;
 async function run(code,label){
  const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'})),worker=new Worker(url);
  const send=f=>new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>reject(Error('worker timeout')),20000),t=performance.now();
   worker.onerror=e=>{clearTimeout(timeout);reject(Error(e.message||'worker error'))};
   worker.onmessage=e=>{clearTimeout(timeout);if(e.data.error)reject(Error(e.data.error));else resolve({result:e.data,ms:performance.now()-t});};
   worker.postMessage(f);
  });
  const records=[],timing={ground:0,flight:0};let i=0,totalVertices=0,totalColliders=0;
  try{
   for(const f of fixtures){
    const {result:r,ms}=await send(f);
    timing[f.kind==='ground'?'ground':'flight']+=ms;
    if(r.epoch!==f.epoch||!(r.vertices instanceof Float32Array)||!r.vertices.every(Number.isFinite))throw Error('invalid scenery response');
    if((compareBounds||label==='after'&&f.kind==='ground')&&r.vertices.length&&!r.bounds)throw Error('missing ground bounds');
    if(r.bounds){const b=r.bounds;for(let k=0;k<r.vertices.length;k+=6){const x=r.x0+r.vertices[k],y=r.vertices[k+1],z=r.z0+r.vertices[k+2];if(x<b[0]||x>b[3]||y<b[1]||y>b[4]||z<b[2]||z>b[5])throw Error('invalid scenery bounds');}}
    const rec={bytes:new Uint32Array(r.vertices.buffer,r.vertices.byteOffset,r.vertices.length),metadata:JSON.stringify([r.colliders,r.heroTrees,(compareBounds||f.kind!=='ground')?r.bounds:null,r.x0,r.z0])};
    if(expected&&(!same(rec.bytes,expected[i].bytes)||rec.metadata!==expected[i].metadata))throw Error('worker result differs at '+i);
    if(!expected)records.push(rec);
    totalVertices+=r.vertices.length/6;totalColliders+=r.colliders.length;i++;
   }
   if(!expected){expected=records;vertices=totalVertices;colliders=totalColliders;}
   traces[label].push(timing);
  }finally{worker.terminate();URL.revokeObjectURL(url);}
 }
 for(let i=0;i<(paired?5:2);i++){
  if(paired&&i%2===0)await run(base,'before');
  await run(source,'after');
  if(paired&&i%2===1)await run(base,'before');
 }
 const median=xs=>xs.sort((a,b)=>a-b)[Math.floor(xs.length/2)];
 const results={};
 for(const [key,x] of Object.entries(traces))if(x.length)results[key]={ground:median(x.map(t=>t.ground)),flight:median(x.map(t=>t.flight)),total:median(x.map(t=>t.ground+t.flight))};
 if(vertices<10000||colliders<10)throw Error('empty fixtures');
 return {fixtures:fixtures.length,vertices,colliders,paired,medianRoundTripMs:results};
}""",{'source':source,'terrain':terrain,'base':base,'paired':bool(args.compare_base),'compareBounds':args.compare_bounds})
    browser.close()
    print(json.dumps(data,indent=2))
