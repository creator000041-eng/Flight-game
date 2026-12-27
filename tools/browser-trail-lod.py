"""Actual WebGL dirt-depth comparison and real Blob Worker terrain cost.
SUNWARD_CHROME=/path/to/chromium python tools/browser-trail-lod.py
"""
import json, math, os, shutil, threading
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
hook=r"""
window.trailLodReady=()=>terrainMaterialsReady&&objectMaterialsReady&&equipmentMaterialsReady;
window.trailLodTest=()=>{
 cfg={...presets.Low,quality:0,groundDetail:0};active=false;photo=null;swim=null;mode='walk';worldLight=1;
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
 c.width=240;c.height=135;const W=c.width,H=c.height;gl.viewport(0,0,W,H);viewFocal=.9;
 const results=[];
 for(const [s,x,z,dx,dz] of [[stations.pass,179783.1327406645,-289912.541012777,-.9990138064662089,-.04440061362072039],[stations.saddle,140357.50009997,-278838.5504898531,.9798040587804068,.19996001199600139],[stations.pine,110047.19647000884,-255906.6983558924,.5547001962252291,.8320502943378436]]){
  const full=makeStation(s,true),col=artMaterial(20,geologyColor(region(s.x,s.z),[.47,.35,.22],.32)),arr=[];
  for(let i=0;i<full.length;i+=18)if(full[i+3]===col[0]&&full[i+4]===col[1]&&full[i+5]===col[2])arr.push(...full.slice(i,i+18));
  const path=Object.assign(mesh(arr),{local:true,x0:s.x,z0:s.z}),tx=Math.floor(x/120),tz=Math.floor(z/120),old=[],now=[];let refined=0;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
   const X=tx+i,Z=tz+j,S=resolutionFor(X,Z,120);
   old.push(uploadTerrain(buildTerrain(X,Z,12,120)));now.push(uploadTerrain(buildTerrain(X,Z,S,120)));refined+=+(S>12);
  }
  for(const overhead of [true,false]){
   const X=overhead?x:x-dx*6,Z=overhead?z:z-dz*6,y=fieldSurface(s,X,Z)??ground(X,Z),cam=[X,y+(overhead?15:1.72),Z];
   const f=overhead?[0,-1,0]:norm([dx,-.22,dz]),r=overhead?[1,0,0]:norm(cross([0,1,0],f)),up=cross(f,r);
   currentCamera=cam;gl.uniform3fv(u.eye,cam);gl.uniform3fv(u.forward,f);gl.uniform3fv(u.right,r);gl.uniform3fv(u.up,up);gl.uniform3fv(u.fog,[.12,.25,.4]);gl.uniform3fv(u.sunDir,[.3,.8,.2]);
   gl.uniform1f(u.aspect,W/H);gl.uniform1f(u.focal,viewFocal);gl.uniform1f(u.groundPixels,H);
   for(const [k,v] of Object.entries({sceneryReveal:1,effectAlpha:1,lodFade:0,landPass:0,dayLight:1,solarPhase:.5,worldTime:5,cloudShade:0,weatherHaze:0,groundZoomFactor:1,groundTextures:1,groundMaterial:1,underSea:0,qualityFX:0,surfaceDetail:0,cloudVeil:0,shipMode:0}))gl.uniform1f(u[k],v);
   gl.uniform4f(u.planarInfo,0,0,1,1);
   function clear(){gl.clearColor(.12,.25,.4,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)}
   function capture(){const p=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,p);return p}
   function terrain(tiles){gl.uniform1f(u.landPass,1);for(const m of tiles){if(m.styleB&&terrainStyleAttribute>=0){gl.bindBuffer(gl.ARRAY_BUFFER,m.styleB);gl.enableVertexAttribArray(terrainStyleAttribute);gl.vertexAttribPointer(terrainStyleAttribute,2,gl.BYTE,true,0,0);}draw(m);if(terrainStyleAttribute>=0){gl.disableVertexAttribArray(terrainStyleAttribute);gl.vertexAttrib2f(terrainStyleAttribute,0,0);}}gl.uniform1f(u.landPass,0);}
   clear();draw(path);const only=capture();
   function visibility(tiles){clear();terrain(tiles);draw(path);const combined=capture();let expected=0,seen=0;
    for(let i=0;i<only.length;i+=4){if(only[i]===31&&only[i+1]===64&&only[i+2]===102)continue;expected++;if(only[i]===combined[i]&&only[i+1]===combined[i+1]&&only[i+2]===combined[i+2])seen++;}
    if(expected<100||gl.getError())throw Error('empty dirt mask or GL error');return {expected,seen,fraction:seen/expected};
   }
   results.push({site:s.name,view:overhead?'overhead':'oblique',refined,before:visibility(old),after:visibility(now)});
  }
  for(const m of [...old,...now])freeMesh(m);gl.deleteBuffer(path.b);
 }
 const overhead=results.filter(r=>r.view==='overhead');
 if(!overhead.every(r=>r.after.fraction>.98)||!overhead.some(r=>r.after.fraction-r.before.fraction>.1))throw Error('no measured coarse dirt improvement: '+JSON.stringify(results));
 return {supportTiles:[...trailSupport120].flatMap(([x,rows])=>[...rows].map(z=>x+','+z)),results,glError:gl.getError()};
};
"""
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
        page=browser.new_page(viewport={'width':320,'height':180})
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        source=(root/'dist/game.js').read_text();bundle=source.rsplit('})();',1)[0]+hook+'})();'
        page.route('**/dist/game.js',lambda r:r.fulfill(status=200,body=bundle,content_type='application/javascript'))
        page.goto(f'http://127.0.0.1:{server.server_port}/index.html',wait_until='domcontentloaded')
        page.wait_for_function('window.trailLodReady?.()',timeout=90000)
        result=page.evaluate('trailLodTest()');assert not errors and not result['glError'],errors
        print('Native WebGL coverage:',json.dumps(result),flush=True);page.close()
        # No concurrent game render loop during serial worker measurements.
        page=browser.new_page()
        prefix='const WORKER_CODE=';worker=json.loads(next(l for l in source.splitlines() if l.startswith(prefix))[len(prefix):-1])
        positions=[(-181274,-124480),(29314,-299324),(110047,-255907),(179783,-289913),(140357,-278839)]
        fixtures=[[math.floor(x/120),math.floor(z/120)] for x,z in positions]
        assert all(','.join(map(str,k)) in result['supportTiles'] for k in fixtures)
        cost=page.evaluate(r"""async ({worker,fixtures})=>{
 const times={before:[],after:[]};let childReference=null;
 async function run(S,label){
  const url=URL.createObjectURL(new Blob([worker],{type:'text/javascript'})),w=new Worker(url);
  function send(x,z,size,segments){return new Promise((resolve,reject)=>{
   const start=performance.now(),timeout=setTimeout(()=>reject(Error('terrain worker timeout')),30000);
   w.onerror=e=>{clearTimeout(timeout);reject(Error(e.message||'worker error'))};
   w.onmessage=e=>{clearTimeout(timeout);if(e.data.error)reject(Error(e.data.error));else resolve({r:e.data,ms:performance.now()-start});};
   w.postMessage({x,z,size,segments,k:[x,z,size,segments].join(','),epoch:1});
  });}
  let parent=0,child=0,bytes=0,parentVerts=0,childIndex=0;const children=[];
  try{
   for(const [x,z] of fixtures){
    const p=await send(x,z,120,S);parent+=p.ms;parentVerts+=p.r.vertices.length/6;bytes+=p.r.vertices.byteLength+p.r.indices.byteLength+p.r.styleNormals.byteLength+p.r.water.byteLength;
    if(p.r.indices.length/3!==2*S*S+8*S)throw Error('unexpected parent grid');
    for(let dz=0;dz<2;dz++)for(let dx=0;dx<2;dx++){
     const c=await send(x*2+dx,z*2+dz,60,12);child+=c.ms;
     const a=new Uint32Array(c.r.vertices.buffer);if(childReference){const b=childReference[childIndex];if(a.length!==b.length||a.some((v,i)=>v!==b[i]))throw Error('60m child differs');}else children.push(a);
     childIndex++;
    }
   }
   if(!childReference)childReference=children;
   times[label].push({parent,child,total:parent+child,bytes,parentVerts});
  }finally{w.terminate();URL.revokeObjectURL(url);}
 }
 for(let i=0;i<5;i++){if(i%2===0){await run(12,'before');await run(24,'after')}else{await run(24,'after');await run(12,'before')}}
 const med=(a,k)=>a.map(v=>v[k]).sort((a,b)=>a-b)[2],out={};
 for(const [k,v] of Object.entries(times))out[k]={parentMs:med(v,'parent'),childMs:med(v,'child'),totalMs:med(v,'total'),bytes:v[0].bytes,parentVerts:v[0].parentVerts};
 return {parents:fixtures.length,children:childReference.length,median:out};
 }""",{'worker':worker,'fixtures':fixtures})
        print('Actual Blob Worker:',json.dumps(cost),flush=True);browser.close()
finally:server.shutdown()
