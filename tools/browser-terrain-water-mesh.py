"""Native Chromium water mesh emission and actual Blob Worker parity.
SUNWARD_CHROME=/path/to/chromium python tools/browser-terrain-water-mesh.py --compare-base=a436766
Isolated worker/CPU timing, not hardware FPS.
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
fixtures=[[117,129,60,60],[117,124,60,60],[99,129,60,60],[116,133,60,60],[131,129,60,60],[119,128,60,60],[58,-325,60,60],[-2224,736,60,60],[-139,46,40,960],[-140,46,40,960],[7,8,40,960],[7,7,40,960],[8,8,40,960],[-219,93,20,960],[133,133,60,60],[25,-84,30,240]]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),args=['--disable-dev-shm-usage'])
    page=browser.new_page()
    result=page.evaluate(r"""async ({current,old,fixtures})=>{
 const programs={before:old,after:current},timing={before:[],after:[]},workers={before:[],after:[]},pure=code=>code.slice(0,code.lastIndexOf('onmessage=e=>'));
 const start=old.indexOf('let water=[],waterMinY='),end=old.indexOf('return {vertices,indices,styleNormals,water:new Float32Array(water)',start);
 if(start<0||end<0)throw Error('baseline stage not found');
 const reference='function oldWater(samples,ys,N,step){const S=N-1;'+old.slice(start,end)+'return {water:new Float32Array(water),waterMinY,waterMaxY};}';
 const setup=new Function('fixtures',pure(current)+'\n'+reference+`
 const grids=[];
 for(const [ix,iz,S,tile] of fixtures){
  const N=S+1,step=tile/S,x0=ix*tile,z0=iz*tile,samples=[],ys=new Float32Array(N*N),village=step<=10&&townAt(x0+tile/2,z0+tile/2,tile/2);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
   const x=x0+i*step,z=z0+j*step;let p=terrainVertexSample(x,z,step,tile);
   if(village&&!p.river)p={...p,h:foundationHeight(village,x,z,p.h,step)};
   samples.push(p);ys[j*N+i]=Math.max(0,p.h);
  }
  grids.push([samples,ys,N,step]);
 }
 return {grids,before:oldWater,after:terrainWaterMesh};`)(fixtures);
 const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 let emittedVertices=0;
 for(const g of setup.grids){const a=setup.before(...g),b=setup.after(...g);
  if(!equal(new Uint8Array(a.water.buffer),new Uint8Array(b.water.buffer))||a.waterMinY!==b.waterMinY||a.waterMaxY!==b.waterMaxY)throw Error('stage differs');
  emittedVertices+=a.water.length/6;
 }
 function runStage(label,rounds){for(let i=0;i<rounds;i++)for(const g of setup.grids)setup[label](...g);}
 runStage('before',5);runStage('after',5);
 for(let i=0;i<7;i++)for(const lab of i%2?['after','before']:['before','after']){const t=performance.now();runStage(lab,20);timing[lab].push(performance.now()-t);}
 let expected,bytes=0;
 async function runWorker(label){
  const url=URL.createObjectURL(new Blob([programs[label]],{type:'text/javascript'})),worker=new Worker(url),records=[];
  let cold=0,warm=0;
  try{
   for(let pass=0;pass<2;pass++)for(const [x,z,segments,size] of fixtures){
    const start=performance.now(),m=await new Promise((resolve,reject)=>{
     const timeout=setTimeout(()=>reject(Error('worker timeout')),30000);
     worker.onerror=e=>{clearTimeout(timeout);reject(Error(e.message));};
     worker.onmessage=e=>{clearTimeout(timeout);if(e.data.error)reject(Error(e.data.error));else resolve(e.data);};
     worker.postMessage({x,z,segments,size,k:'water',epoch:1});
    });
    if(pass)warm+=performance.now()-start;else cold+=performance.now()-start;
    if(m.epoch!==1||!m.vertices.every(Number.isFinite)||!m.water.every(Number.isFinite))throw Error('invalid mesh');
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
 for(let i=0;i<5;i++)for(const lab of i%2?['after','before']:['before','after'])await runWorker(lab);
 const median=xs=>xs.sort((a,b)=>a-b)[xs.length>>1];
 return {emittedVerticesPerRound:emittedVertices*20,fixtures:fixtures.length,meshBytes:bytes,
 stageMs:Object.fromEntries(Object.entries(timing).map(([k,v])=>[k,median(v)])),
 workerMs:Object.fromEntries(Object.entries(workers).map(([k,v])=>[k,{cold:median(v.map(r=>r.cold)),warm:median(v.map(r=>r.warm))}])),workerTrials:workers};
}""",{'current':current,'old':old,'fixtures':fixtures})
    browser.close()
    print(json.dumps(result,indent=2))
