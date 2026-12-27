"""Actual Chromium main-thread terrain probes and Blob Worker mesh check.

SUNWARD_CHROME=/path/to/chromium python tools/browser-radial-neighborhood.py --compare-base=8329718
Isolated sampling/worker timing, not whole-game FPS.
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
args=parser.parse_args()
def worker(bundle):
    prefix='const WORKER_CODE='
    return json.loads(next(l for l in bundle.splitlines() if l.startswith(prefix))[len(prefix):-1])
source=worker((root/'dist/game.js').read_text())
base=worker(subprocess.check_output(['git','show',args.compare_base+':dist/game.js'],cwd=root,text=True)) if args.compare_base else source
coords=[[193000,-681000],[-566000,-750000],[-60000,-336000],[538000,78000],[-497000,492000],
 [-382000,-152000],[400000,-681000],[584000,-244000],[745000,-704000],[-750000,285000],[492000,-359000],
 [-681000,170000],[-451000,630000],[239000,-474000],[-635000,-589000],[446000,-612000],[-681000,653000],
 [-60000,-750000],[-681000,239000],[-612000,423000],[538000,-727000],[-727000,-428000],[8000,8000],[-39210,21434],[3500,-19500]]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),args=['--disable-dev-shm-usage'])
    page=browser.new_page()
    report=page.evaluate(r"""async ({source,base,coords,paired})=>{
 const same=(a,b)=>{if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true};
 const pure=code=>code.slice(0,code.lastIndexOf('onmessage=e=>'));
 let expected,meshExpected;
 const times={before:[],after:[]},workerTimes={before:[],after:[]};
 async function run(code,label){
  const sample=new Function('coords',pure(code)+'\nconst out=new Float64Array(coords.length*1800);let at=0;return ()=>{for(const [x,z] of coords)for(let i=0;i<1800;i++)out[at++]=naturalHeight(x+i*3.15,z+i*3.88);return out;}')(coords);
  const start=performance.now(),heights=sample(),elapsed=performance.now()-start;
  if(expected&&!same(heights,expected))throw Error('terrain probe differs');
  expected??=heights;times[label].push(elapsed);
  const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'})),w=new Worker(url),records=[];let total=0;
  try{
   for(const [x,z] of coords){
    const data={x:Math.floor(x/960),z:Math.floor(z/960),segments:20,size:960,k:'radial',epoch:1};
    const t=performance.now();
    const r=await new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>reject(Error('terrain worker timeout')),20000);
     w.onerror=e=>{clearTimeout(timer);reject(Error(e.message||'worker error'))};
     w.onmessage=e=>{clearTimeout(timer);if(e.data.error)reject(Error(e.data.error));else resolve(e.data)};
     w.postMessage(data);
    });
    total+=performance.now()-t;
    if(r.epoch!==1||!r.vertices.every(Number.isFinite))throw Error('invalid terrain mesh');
    const buf=[r.vertices,r.indices,r.styleNormals,r.water].map(a=>new Uint8Array(a.buffer,a.byteOffset,a.byteLength));
    const old=meshExpected?.[records.length];if(old)for(let i=0;i<buf.length;i++)if(!same(buf[i],old[i]))throw Error('terrain mesh differs');
    records.push(buf);
   }
   meshExpected??=records;workerTimes[label].push(total);
  }finally{w.terminate();URL.revokeObjectURL(url);}
 }
 for(let i=0;i<(paired?5:2);i++){
  if(paired&&i%2===0)await run(base,'before');
  await run(source,'after');
  if(paired&&i%2===1)await run(base,'before');
 }
 const med=xs=>xs.sort((a,b)=>a-b)[Math.floor(xs.length/2)];
 const summary=t=>Object.fromEntries(Object.entries(t).filter(([k,v])=>v.length).map(([k,v])=>[k,med(v)]));
 return {probes:expected.length,tiles:meshExpected.length,meshBytes:meshExpected.reduce((n,x)=>n+x.reduce((m,v)=>m+v.length,0),0),
 mainThreadProbeMs:summary(times),terrainWorkerRoundTripMs:summary(workerTimes),paired};
}""",{'source':source,'base':base,'coords':coords,'paired':bool(args.compare_base)})
    browser.close()
    print(json.dumps(report,indent=2))
