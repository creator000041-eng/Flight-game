"""Compare real Chromium shading work and terrain Blob Worker mesh bytes.
SUNWARD_CHROME=/path/to/chromium python tools/browser-terrain-style-lookup.py --compare-base=5d1a746
Timing is isolated worker/CPU work, not hardware FPS.
"""
import argparse,json,os,shutil,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--compare-base',required=True);a=p.parse_args()
def source(bundle):
    prefix='const WORKER_CODE='
    return json.loads(next(l for l in bundle.splitlines() if l.startswith(prefix))[len(prefix):-1])
current=source((root/'dist/game.js').read_text())
old=source(subprocess.check_output(['git','show',a.compare_base+':dist/game.js'],cwd=root,text=True))
fixtures=[[133,133,60,60],[132,133,60,60],[-200,-132,60,60],[-1302,714,60,60],[-1622,-396,60,60],[-2120,-4600,60,60],[66,66,24,120],[-100,-66,24,120],[8,8,20,960],[-21,11,10,1920],[75,-110,20,960],[-60,-8,20,960],[1,-1,20,15360],[0,0,20,3840],[154,-109,25,240],[645,-669,37,240]]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),args=['--disable-dev-shm-usage'])
    page=browser.new_page()
    result=page.evaluate(r"""async ({current,old,fixtures})=>{
 const programs={before:old,after:current},timing={before:[],after:[]},workers={before:[],after:[]},pure=code=>code.slice(0,code.lastIndexOf('onmessage=e=>'));
 const make=code=>new Function('fixtures',pure(code)+`
 return rounds=>{let total=0,checks=0;
 for(let r=0;r<rounds;r++)for(const [ix,iz,s,tile] of fixtures){
 const x0=ix*tile,z0=iz*tile,step=tile/s,node=typeof terrainStyleLookup==='function'?terrainStyleLookup(x0,z0,tile,step):terrainStyleNode;
 for(let j=0;j<=s;j++)for(let i=0;i<=s;i++){const a=terrainStyleAt(x0+i*step,z0+j*step,node);total+=a[0]+a[1]+a[2];checks++;}
 }return {total,checks};};
 `)(fixtures);
 const computations={before:make(old),after:make(current)};
 const warmed=computations.before(10),warmedAfter=computations.after(10);
 if(JSON.stringify(warmed)!==JSON.stringify(warmedAfter))throw Error('warm shading differs');
 const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 let expected,expectedTotals,bytes=0;
 async function runWorker(label){
  const url=URL.createObjectURL(new Blob([programs[label]],{type:'text/javascript'})),worker=new Worker(url),records=[];
  let cold=0,warm=0;
  try{
   for(let pass=0;pass<2;pass++)for(const [x,z,segments,size] of fixtures){
    const start=performance.now(),m=await new Promise((resolve,reject)=>{
     const timeout=setTimeout(()=>reject(Error('worker timeout')),30000);
     worker.onerror=e=>{clearTimeout(timeout);reject(Error(e.message));};
     worker.onmessage=e=>{clearTimeout(timeout);if(e.data.error)reject(Error(e.data.error));else resolve(e.data);};
     worker.postMessage({x,z,segments,size,k:'style',epoch:1});
    });
    if(pass)warm+=performance.now()-start;else cold+=performance.now()-start;
    if(m.epoch!==1||!m.vertices.every(Number.isFinite))throw Error('invalid mesh');
    const arrays=[m.vertices,m.indices,m.styleNormals,m.water].map(a=>new Uint8Array(a.buffer,a.byteOffset,a.byteLength));
    const rec={arrays,bounds:JSON.stringify([m.minY,m.maxY,m.waterMinY,m.waterMaxY,m.x0,m.z0])};
    const ref=expected?.[records.length%fixtures.length]||records[records.length%fixtures.length];
    if(ref&&(!arrays.every((a,i)=>equal(a,ref.arrays[i]))||ref.bounds!==rec.bounds))throw Error('mesh differs');
    records.push(rec);
   }
   if(!expected){expected=records.slice(0,fixtures.length);bytes=expected.reduce((s,r)=>s+r.arrays.reduce((t,b)=>t+b.length,0),0);}
   workers[label].push({cold,warm});
  }finally{worker.terminate();URL.revokeObjectURL(url);}
 }
 for(let i=0;i<7;i++)for(const lab of i%2?['after','before']:['before','after']){
  const t=performance.now(),value=computations[lab](30);timing[lab].push(performance.now()-t);
  if(expectedTotals&&JSON.stringify(value)!==JSON.stringify(expectedTotals))throw Error('shading differs');
  expectedTotals??=value;
 }
 for(let i=0;i<5;i++)for(const lab of i%2?['after','before']:['before','after'])await runWorker(lab);
 const median=xs=>xs.sort((a,b)=>a-b)[xs.length>>1];
 return {checksPerRound:expectedTotals.checks,fixtures:fixtures.length,meshBytes:bytes,
 shadingMs:Object.fromEntries(Object.entries(timing).map(([k,v])=>[k,median(v)])),
 workerMs:Object.fromEntries(Object.entries(workers).map(([k,v])=>[k,{cold:median(v.map(r=>r.cold)),warm:median(v.map(r=>r.warm))}])),
 workerTrials:workers};
}""",{'current':current,'old':old,'fixtures':fixtures})
    browser.close()
    print(json.dumps(result,indent=2))
