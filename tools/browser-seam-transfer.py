"""Production seam request transfer, actual Blob Worker + WebGL publication.
SUNWARD_CHROME=/path/to/chromium python tools/browser-seam-transfer.py --compare-base=<pre-change>
CPU submission timing, not GPU or full-game FPS.
"""
import argparse, json, os, shutil, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compare-base',required=True)
args=parser.parse_args()
read=lambda p:(root/p).read_text()
controller_path='src/render/seam-streaming.js'
before=subprocess.check_output(['git','show',args.compare_base+':'+controller_path],cwd=root,text=True)
after=read(controller_path)
seam=read('src/render/terrain-seams.js')
worker=seam+'\n'+read('src/workers/seams.js')
stream=read('src/render/streaming.js')
shared=stream[stream.index('function terrainUploadBudget'):stream.index('function flushTerrain')]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page=browser.new_page()
    result=page.evaluate(r"""async ({before,after,seam,worker,shared})=>{
      function setup(controller){
       const gl=document.createElement('canvas').getContext('webgl');
       if(!gl)throw Error('WebGL unavailable');
       return new Function('gl','SEAM_CODE',`
        let meshBytes=0,tick=0;
        const cfg={quality:1};
        `+seam+'\n'+controller+'\n'+shared+`
        let serial=0;const parents=[],wide=[];
        function tile(x,z,size,s,offset=0){
         const v=new Float32Array((s+1)**2*6),norm=new Int8Array((s+1)**2*2);
         for(let j=0;j<=s;j++)for(let i=0;i<=s;i++){
          const q=j*(s+1)+i,X=x+i*size/s,Z=z+j*size/s;
          v.set([i*size/s,1300+350*Math.sin(X/1400)*Math.cos(Z/610)+offset,j*size/s,.3,.5,.7],q*6);
          norm[q*2]=Math.round(20*Math.sin(X/720));norm[q*2+1]=Math.round(20*Math.cos(Z/300));
         }
         const b=seamBuffer(gl.ARRAY_BUFFER,v),styleB=seamBuffer(gl.ARRAY_BUFFER,norm),ib=seamBuffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array([0,1,s+1]));
         return {m:{serial:++serial,x0:x,z0:z,size,segments:s,baseVertices:v,baseNormals:norm,originalV:v.slice(),originalN:norm.slice(),b,baseB:b,styleB,baseStyleB:styleB,ib,baseIB:ib,baseN:3,n:3},mask:0};
        }
        for(let j=0;j<3;j++)for(let i=0;i<2;i++){
         const x=(i-1)*1920,z=(j-1)*1920;parents.push(tile(x,z,1920,20));
         for(let a=0;a<2;a++)for(let b=0;b<2;b++)wide.push(tile(x+a*960,z+b*960,960,90+(a+b)%2,a*4+b*3));
        }
        const bytes=wide.reduce((n,{m})=>n+m.baseVertices.byteLength+m.baseNormals.byteLength,0);
        const equal=(a,b)=>{if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true};
        function originals(){for(const {m} of wide)if(!equal(m.baseVertices,m.originalV)||!equal(m.baseNormals,m.originalN))throw Error('original arrays changed/detached');}
        function verify(changes){
         const plan=seamPlan(wide.map(e=>e.m));let vertices=0;
         if(changes.length!==wide.length)throw Error('incomplete change list');
         for(const c of changes){
          const m=wide.find(e=>e.m.serial===c.serial).m,p=plan.get(m),g=seamGeometry(m,p);
          if(JSON.stringify(c.plan)!==JSON.stringify(p)||!!c.data!==!!g)throw Error('plan differs');
          if(g){vertices+=g.vertices.length/6;for(const k of ['vertices','styleNormals','indices'])if(!equal(new Uint8Array(c.data[k].buffer),new Uint8Array(g[k].buffer)))throw Error('worker geometry differs');}
         }
         return vertices;
        }
        const wait=()=>new Promise(r=>setTimeout(r,5));
        async function once(publish=false){
         resetSeamStreaming();seamWorkerFailed=false;
         if(publish)selectTerrainSeams(parents,false);
         if(!ensureSeamWorker())throw Error('worker start failed');
         let beforeTransfers=seamStats.sourceTransfers||0,transferred=seamStats.sourceTransferBytes||0;
         const t=performance.now();
         if(!requestSeamJob(wide,terrainSeamKey(wide)))throw Error('request failed');
         const submit=performance.now()-t;
         while(seamJob?.waiting&&performance.now()-t<20000)await wait();
         const elapsed=performance.now()-t;
         if(!seamJob||seamJob.waiting||seamWorkerFailed)throw Error('no worker reply');
         let exact=verify(seamJob.changes);originals();
         let tx=(seamStats.sourceTransfers||0)-beforeTransfers,txBytes=(seamStats.sourceTransferBytes||0)-transferred;
         if(publish){
          let frames=0;while(!seamReady(seamJob)&&frames++<200){tick++;flushSeamStages(beginStreamBatch(16));}
          if(!seamReady(seamJob)||!seamCovers(seamCommitted,wide))throw Error('cannot publish');
          if(selectTerrainSeams(wide,false)!==wide)throw Error('exact partition not committed');
          selectTerrainSeams([...parents,...wide],true);
          if(meshBytes!==0||wide.some(e=>e.m.b!==e.m.baseB))throw Error('staged allocation/ground restore');
          originals();
         }
         resetSeamStreaming();
         if(gl.getError()!==0)throw Error('WebGL error');
         return {submit,elapsed,exact,tx,txBytes,bytes,publish};
        }
        function dispose(){resetSeamStreaming();for(const {m} of [...parents,...wide])for(const buf of [m.baseB,m.baseStyleB,m.baseIB])gl.deleteBuffer(buf);}
        return {once,dispose};
       `)(gl,worker);
      }
      const models=[setup(before),setup(after)],samples=[[],[]];
      const med=a=>a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)];
      try{
       await models[0].once();await models[1].once();
       for(let i=0;i<7;i++)for(const k of i%2?[1,0]:[0,1])samples[k].push(await models[k].once());
       const published=[await models[0].once(true),await models[1].once(true)];
       if(published[0].exact!==published[1].exact||published[1].tx!==1||published[1].txBytes!==published[1].bytes)throw Error('transfer verification failed');
       return {bytes:published[1].bytes,vertices:published[1].exact,mainSubmitMs:samples.map(a=>med(a.map(v=>v.submit))),roundTripMs:samples.map(a=>med(a.map(v=>v.elapsed))),published};
      }finally{for(const m of models)m.dispose();}
    }""",{'before':before,'after':after,'seam':seam,'worker':worker,'shared':shared})
    print(json.dumps(result,indent=2))
    browser.close()
