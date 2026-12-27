"""Isolated Chromium source-copy transport microbenchmark (not game FPS).
SUNWARD_CHROME=/path/to/chromium python tools/browser-seam-copy-probe.py
Compares structured clone vs immutable typed-array copy + transfer.
"""
import json,os,shutil
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),args=['--disable-dev-shm-usage'])
 page=b.new_page()
 r=page.evaluate(r"""async()=>{
 const url=URL.createObjectURL(new Blob(["onmessage=e=>{let n=0,s=0;for(const t of e.data.tiles){const v=t.source.baseVertices,b=t.source.baseNormals;n+=v.byteLength+b.byteLength;s+=v[0]+v[v.length-1]+b[0]+b[b.length-1]}postMessage({n,s})}"],{type:'text/javascript'})),w=new Worker(url);
 const sizes=[.5,2,3,4,6,8,16,24],results=[];
 for(const size of sizes){
  const count=32,verts=Math.floor(size*1048576/(26*count));
  const tiles=Array.from({length:count},(_,i)=>{const v=new Float32Array(verts*6),n=new Int8Array(verts*2);v.fill(i*.13);n.fill(i);return {serial:i,source:{baseVertices:v,baseNormals:n}}});
  let expected;
  async function sample(transfer){
   const t=performance.now(),list=transfer?[]:null;
   const payload=transfer?tiles.map(t=>{const v=t.source.baseVertices.slice(),n=t.source.baseNormals.slice();list.push(v.buffer,n.buffer);return {serial:t.serial,source:{baseVertices:v,baseNormals:n}}}):tiles;
   const r=new Promise((resolve,reject)=>{w.onmessage=e=>resolve(e.data);w.onerror=e=>reject(Error(e.message));});
   if(transfer)w.postMessage({tiles:payload},list);else w.postMessage({tiles:payload});
   const submit=performance.now()-t,d=await r,total=performance.now()-t;
   expected??=d;if(d.n!==expected.n||d.s!==expected.s)throw Error('payload differs');
   if(tiles.some(t=>t.source.baseVertices.byteLength===0))throw Error('original detached');
   return {submit,total};
  }
  for(let i=0;i<2;i++){await sample(false);await sample(true);}
  const times=[[],[]];for(let i=0;i<15;i++)for(const k of i%2?[1,0]:[0,1])times[k].push(await sample(!!k));
  const med=(arr,key)=>arr.map(x=>x[key]).sort((a,b)=>a-b)[Math.floor(arr.length/2)];
  results.push({size,bytes:expected.n,submit:times.map(a=>med(a,'submit')),total:times.map(a=>med(a,'total'))});
 }
 w.terminate();URL.revokeObjectURL(url);return results;
}""")
 print(json.dumps(r,indent=2));b.close()
