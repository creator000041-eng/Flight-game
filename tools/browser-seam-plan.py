"""Native Chromium exact plan and actual Blob Worker comparison.
SUNWARD_CHROME=/path/to/chromium python tools/browser-seam-plan.py --compare-base=<pre-change>
CPU/worker latency only; no device FPS claim.
"""
import argparse, json, os, shutil, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--compare-base',required=True)
args=p.parse_args()
path='src/render/terrain-seams.js'
before=subprocess.check_output(['git','show',args.compare_base+':'+path],cwd=root,text=True)
after=(root/path).read_text()
worker=(root/'src/workers/seams.js').read_text()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),args=['--disable-dev-shm-usage'])
    page=b.new_page()
    report=page.evaluate(r"""async ({before,after,worker})=>{
      let serial=0;
      const make=(x,z,size,s,offset=0)=>{
        const n=s+1,vertices=new Float32Array(n*n*6),norms=new Int8Array(n*n*2);
        for(let j=0;j<n;j++)for(let i=0;i<n;i++){
          const q=j*n+i,X=x+i*size/s,Z=z+j*size/s;
          vertices.set([i*size/s,1200+250*Math.sin(X/1400)*Math.cos(Z/610)+offset,j*size/s,.3,.5,.7],q*6);
          norms[q*2]=Math.round(20*Math.sin(X/720));norms[q*2+1]=Math.round(20*Math.cos(Z/300));
        }
        return {serial:++serial,x0:x,z0:z,size,segments:s,baseVertices:vertices,baseNormals:norms};
      };
      const groups=[];
      for(let s=0;s<6;s++){
        const primary=[],overlays=[];
        for(let j=0;j<4;j++)for(let i=0;i<4;i++){
          const x=i*1920-3840+s*15360,z=j*1920-3840-s*15360;
          if((i+j+s)%2){primary.push(make(x,z,1920,15+s));continue;}
          if((i+j)%3===0)overlays.push(make(x,z,1920,13+s,5));
          for(let a=0;a<2;a++)for(let b=0;b<2;b++){
            const m=make(x+a*960,z+b*960,960,32+s*3+(a+b)%2,a+b+s);
            if(i===2&&j===2&&b===0)m.runwayProtected=true;
            if(i===1&&j===2&&b===1)m.water=true;
            primary.push(m);
          }
        }
        groups.push({primary,overlays});
      }
      const models=[before,after].map(src=>new Function(src+';return seamPlan;')());
      let plans=0;
      for(const {primary,overlays} of groups){
        const a=models[0](primary,overlays),c=models[1](primary,overlays);
        for(const [m,p] of a){if(JSON.stringify(p)!==JSON.stringify(c.get(m)))throw Error('different plan');plans++;}
      }
      const timed=m=>{let total=0;const start=performance.now();
        for(let r=0;r<30;r++)for(const {primary,overlays} of groups)for(const [,p] of m(primary,overlays))total+=p.width[0]+p.edges[0].length;
        return [performance.now()-start,total];
      };
      const results=[[],[]];for(const m of models){timed(m);timed(m);}
      let check;
      for(let i=0;i<9;i++)for(const k of i%2?[1,0]:[0,1]){
        const [ms,sum]=timed(models[k]);check??=sum;if(check!==sum)throw Error('plan checksum');results[k].push(ms);
      }
      const equal=(a,b)=>{if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true};
      const compare=(a,b)=>{if(a.id!==b.id||a.changes.length!==b.changes.length)throw Error('worker change count');
        let vertices=0;
        for(let i=0;i<a.changes.length;i++){
          const x=a.changes[i],y=b.changes[i];
          if(x.serial!==y.serial||JSON.stringify(x.plan)!==JSON.stringify(y.plan)||!!x.data!==!!y.data)throw Error('worker plan changed');
          if(x.data){vertices+=x.data.vertices.length/6;
            for(const k of ['vertices','styleNormals','indices'])if(!equal(new Uint8Array(x.data[k].buffer),new Uint8Array(y.data[k].buffer)))throw Error('worker geometry changed');
            if(JSON.stringify(x.data.drawBounds)!==JSON.stringify(y.data.drawBounds))throw Error('worker bounds changed');
          }
        }
        return vertices;
      };
      const starts=[[],[]],times=[[],[]];let exactVertices=0,changes=0,stableChanges=0;
      const makeWorker=src=>{const url=URL.createObjectURL(new Blob([src+'\n'+worker],{type:'text/javascript'}));return {w:new Worker(url),url}};
      const workers=[makeWorker(before),makeWorker(after)];
      async function send(k,job){
        const {w}=workers[k],t=performance.now();let submit=0;
        return await new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>reject(Error('seam worker timeout')),20000);
          w.onerror=e=>{clearTimeout(timer);reject(Error(e.message||'worker error'))};
          w.onmessage=e=>{clearTimeout(timer);if(e.data.error)reject(Error(e.data.error));else resolve({data:e.data,ms:performance.now()-t,submit});};
          w.postMessage(job);submit=performance.now()-t;
        });
      }
      try{
        let id=0;
        for(const group of groups){
          const all=[...group.primary.map(m=>({m,overlay:false})),...group.overlays.map(m=>({m,overlay:true}))];
          const tiles=all.map(({m,overlay})=>({serial:m.serial,version:0,overlay,source:{x0:m.x0,z0:m.z0,size:m.size,segments:m.segments,runwayProtected:m.runwayProtected,water:!!m.water,baseVertices:m.baseVertices,baseNormals:m.baseNormals}}));
          const first={id:++id,tiles};
          const order=id%2?[0,1]:[1,0],r=[];
          for(const k of order){r[k]=await send(k,first);starts[k].push(r[k].submit);times[k].push(r[k].ms);}
          exactVertices+=compare(r[0].data,r[1].data);changes+=r[0].data.changes.length;
          const repeat={id:++id,tiles:all.map(({m,overlay})=>({serial:m.serial,version:first.id,overlay}))};
          const a=await send(0,repeat),b=await send(1,repeat);
          compare(a.data,b.data);stableChanges+=a.data.changes.length;
        }
      }finally{for(const {w,url} of workers){w.terminate();URL.revokeObjectURL(url);}}
      if(stableChanges!==0||exactVertices===0)throw Error('unexpected stable or empty worker changes');
      const med=a=>a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)];
      return {plans,plansPerRound:plans*30,planMs:results.map(med),workerChanges:changes,exactVertices,stableChanges,workerSubmitMs:starts.map(med),workerRoundTripMs:times.map(med)};
    }""",{'before':before,'after':after,'worker':worker})
    print(json.dumps(report,indent=2))
    b.close()
