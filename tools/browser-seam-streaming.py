"""Optional isolated WebGL1 + real Worker seam latency comparison.

Uses the production geometry, staging, and publication code with a fixed
quadtree. This measures CPU-side submission, not actual game/GPU FPS.
SUNWARD_CHROME=/path/to/chromium python tools/browser-seam-streaming.py
"""
import json
import os
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent.parent
read=lambda p:(root/p).read_text()
seam=read("src/render/terrain-seams.js")
worker=seam+read("src/workers/seams.js")
stream=read("src/render/streaming.js")
shared=stream[stream.index("function terrainUploadBudget"):stream.index("function flushTerrain")]
script="""
const gl=document.createElement('canvas').getContext('webgl');
if(!gl)throw Error('WebGL1 unavailable');
let meshBytes=0,tick=0;
const cfg={quality:1};
const SEAM_CODE="""+json.dumps(worker)+""";
"""+seam+read("src/render/seam-streaming.js")+shared+"""
let serial=0;
function tile(x,z,size,s,offset=0){
 const v=new Float32Array((s+1)**2*6),norm=new Int8Array((s+1)**2*2);
 for(let j=0;j<=s;j++)for(let i=0;i<=s;i++){
  const q=j*(s+1)+i,X=x+i*size/s,Z=z+j*size/s;
  v.set([i*size/s,1300+350*Math.sin(X/1400)*Math.cos(Z/610)+offset,j*size/s,.3,.5,.7],q*6);
  norm[q*2]=Math.round(20*Math.sin(X/720));norm[q*2+1]=Math.round(20*Math.cos(Z/300));
 }
 const b=seamBuffer(gl.ARRAY_BUFFER,v),styleB=seamBuffer(gl.ARRAY_BUFFER,norm),baseIB=seamBuffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array([0,1,s+1]));
 return {serial:++serial,x0:x,z0:z,size,segments:s,baseVertices:v,baseNormals:norm,
  b,baseB:b,styleB,baseStyleB:styleB,ib:baseIB,baseIB,baseN:3,n:3};
}
const primary=[],fine=[];
for(let z=0;z<3;z++)for(let x=0;x<3;x++){
 const a=(x-1)*1920,b=(z-1)*1920,m=tile(a,b,1920,20,3);
 primary.push({m,mask:0});
 if((x+z)%2){
  for(let j=0;j<2;j++)for(let i=0;i<2;i++)fine.push({m:tile(a+i*960,b+j*960,960,60+(i+j)%2,i*4+j*3),mask:0});
 }else fine.push({m,mask:0});
}
const fineOnly=fine.filter(e=>!primary.some(p=>p.m===e.m));
function resetInactiveFine(){for(const {m} of fineOnly)restoreTerrainSeam(m);}
function frame(){return new Promise(r=>requestAnimationFrame(r))}
async function run(){
 // Warm up the same algorithm and compare an identical full layout switch.
 updateTerrainSeams(primary,false);updateTerrainSeams(fine,false);updateTerrainSeams(primary,false);
 const sync=[],asyncFrames=[],asyncWall=[];
 for(let i=0;i<5;i++){
  resetInactiveFine();let t=performance.now();updateTerrainSeams(fine,false);sync.push(performance.now()-t);updateTerrainSeams(primary,false);
 }
 // Start from the same valid seam layout with exact parent coverage.
 seamCommitted=primary;
 for(let i=0;i<3;i++){
  for(const want of [fine,primary]){
   if(want===fine)resetInactiveFine();
   const key=terrainSeamKey(want),start=performance.now();let n=0;
   while(terrainSeamLayout!==key&&n<200){
    await frame();tick++;const t=performance.now();
    const b=beginStreamBatch(16);flushSeamStages(b);
    const shown=selectTerrainSeams(want,false);
    if(!seamCovers(shown,want))throw Error('Coverage lost');
    asyncFrames.push(performance.now()-t);n++;
   }
   if(terrainSeamLayout!==key||seamWorkerFailed)throw Error('Worker did not commit: '+JSON.stringify(seamStats));
   asyncWall.push({frames:n,ms:performance.now()-start});
  }
 }
 if(seamStats.committed!==6||seamStats.staged<3)throw Error('Unexpected transaction count '+JSON.stringify(seamStats));
 const glError=gl.getError();
 resetSeamStreaming();
 for(const m of new Set([...primary,...fine].map(e=>e.m)))restoreTerrainSeam(m);
 if(meshBytes!==0)throw Error('Staged buffer leak');
 const med=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
 return {syncMs:sync,medianSyncMs:med(sync),maxSyncMs:Math.max(...sync),asyncFrameCount:asyncFrames.length,
  medianAsyncFrameMs:med(asyncFrames),maxAsyncFrameMs:Math.max(...asyncFrames),
  asyncTransitions:asyncWall,stats:{...seamStats},glError};
}
"""
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("SUNWARD_CHROME") or shutil.which("chromium"),
        args=["--disable-dev-shm-usage","--enable-unsafe-swiftshader","--use-angle=swiftshader"])
    page=browser.new_page()
    page.add_script_tag(content=script)
    result=page.evaluate("run()")
    browser.close()
    assert result["glError"]==0
    print(json.dumps(result,indent=2))
