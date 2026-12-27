"""Production WebGL depth regression for dirt trails and both runways.
SUNWARD_CHROME=/path/to/chromium python tools/browser-trail-surface.py --compare-base=833ce6a
"""
import argparse, json, os, shutil, subprocess, threading
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--compare-base',default='833ce6a');args=parser.parse_args()
old=subprocess.check_output(['git','show',args.compare_base+':src/campaign/structures.js'],cwd=root,text=True)
old=old[old.index('function makeStation('):old.index('let personSite=')].replace('function makeStation(','function oldMakeStation(')
hook=r"""
__OLD__
window.trailSurfaceReady=()=>terrainMaterialsReady&&objectMaterialsReady&&equipmentMaterialsReady;
window.trailSurfaceTest=()=>{
 mode='walk';active=false;photo=null;swim=null;landing=null;worldLight=1;
 const cases=[],geometry=[];
 function filter(a,predicate){const yes=[],no=[];for(let i=0;i<a.length;i+=18)(predicate(a,i)?yes:no).push(...a.slice(i,i+18));return [yes,no]}
 for(const s of stationList.filter(s=>s.trail||s.strip))for(const detail of [false,true]){
  const before=oldMakeStation(s,detail),after=makeStation(s,detail);
  const col=s.trail?artMaterial(20,geologyColor(region(s.x,s.z),[.47,.35,.22],.32)):null;
  const isSurface=(a,i)=>s.trail?a[i+3]===col[0]&&a[i+4]===col[1]&&a[i+5]===col[2]:a[i+3]>=22&&a[i+3]<23;
  const [a,restA]=filter(before,isSurface),[b,restB]=filter(after,isSurface);
  if(restA.length!==restB.length||restA.some((v,i)=>v!==restB[i]))throw Error('non-path station geometry changed '+s.name);
  if(!a.length||!b.length)throw Error('missing surface '+s.name);
  if(!s.trail&&a.some((v,i)=>v!==b[i]))throw Error('runway geometry changed');
  geometry.push({site:s.name,detail,triangles:[before.length/18,after.length/18],surface:[a.length/18,b.length/18]});
  if(detail&&(s===stations.pine||s===stations.saddle||s.strip))cases.push({s,old:a,current:b});
 }
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
 c.width=240;c.height=135;gl.viewport(0,0,c.width,c.height);viewFocal=.90;
 const results=[],W=c.width,H=c.height,aspect=W/H;
 function local(a,s){return Object.assign(mesh(a),{local:true,x0:s.x,z0:s.z})}
 function capture(){const pixels=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);return pixels}
 function readView(q,tiles,oldPath,newPath,center,direction,overhead){
  const [x,y,z]=center,cam=overhead?[x,y+16,z]:[x-direction[0]*7,y+1.72,z-direction[1]*7];
  const f=overhead?[0,-1,0]:norm([direction[0],-.22,direction[1]]),r=overhead?[1,0,0]:norm(cross([0,1,0],f)),up=cross(f,r);
  currentCamera=cam;gl.uniform3fv(u.eye,cam);gl.uniform3fv(u.forward,f);gl.uniform3fv(u.right,r);gl.uniform3fv(u.up,up);
  gl.uniform3fv(u.fog,[.12,.25,.4]);gl.uniform3fv(u.sunDir,[.3,.8,.2]);
  gl.uniform1f(u.aspect,aspect);gl.uniform1f(u.focal,viewFocal);gl.uniform1f(u.groundPixels,H);
  for(const [k,v] of Object.entries({sceneryReveal:1,effectAlpha:1,lodFade:0,landPass:0,dayLight:1,solarPhase:.5,worldTime:5,cloudShade:0,weatherHaze:0,groundZoomFactor:1,groundTextures:q+1,groundMaterial:1,underSea:0,qualityFX:q,surfaceDetail:q===2?1:0,cloudVeil:0,shipMode:0}))gl.uniform1f(u[k],v);
  gl.uniform4f(u.planarInfo,0,0,1,1);
  const clear=()=>{gl.clearColor(.12,.25,.4,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);};
  const terrain=()=>{gl.uniform1f(u.landPass,1);for(const m of tiles){if(m.styleB&&terrainStyleAttribute>=0){gl.bindBuffer(gl.ARRAY_BUFFER,m.styleB);gl.enableVertexAttribArray(terrainStyleAttribute);gl.vertexAttribPointer(terrainStyleAttribute,2,gl.BYTE,true,0,0);}draw(m);if(terrainStyleAttribute>=0){gl.disableVertexAttribArray(terrainStyleAttribute);gl.vertexAttrib2f(terrainStyleAttribute,0,0);}}gl.uniform1f(u.landPass,0);};
  function visible(path){
   clear();draw(path);const only=capture();
   clear();terrain();draw(path);const combined=capture();
   let expected=0,seen=0;
   for(let i=0;i<only.length;i+=4){
    const marked=only[i]!==31||only[i+1]!==64||only[i+2]!==102;
    if(!marked)continue;
    expected++;if(only[i]===combined[i]&&only[i+1]===combined[i+1]&&only[i+2]===combined[i+2])seen++;
   }
   if(expected<100||gl.getError())throw Error('empty path or GL error');
   return {expected,seen,fraction:seen/expected};
  }
  return [visible(oldPath),visible(newPath)];
 }
 for(const {s,old,current} of cases){
  const a=local(old,s),b=local(current,s);
  const end=s.trail?.at(-1),prev=s.trail?.at(-2),L=end&&Math.hypot(end[0]-prev[0],end[2]-prev[2]);
  // Native terminal failure: approximately 14–25 m from the final pad.
  const x=s.trail?s.x+prev[0]+.70*(end[0]-prev[0]):s.x+128,z=s.trail?s.z+prev[2]+.70*(end[2]-prev[2]):s.z;
  const y=fieldSurface(s,x,z),direction=s.trail?[(end[0]-prev[0])/L,(end[2]-prev[2])/L]:[-1,0];
  for(let q=0;q<3;q++){
   cfg={...presets[['Low','Balanced','High'][q]],quality:q,groundDetail:q};
   for(const size of s.trail?[60]:[60,960]){
    const tx=Math.floor(x/size),tz=Math.floor(z/size),tiles=[];
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const X=tx+i,Z=tz+j;tiles.push(uploadTerrain(buildTerrain(X,Z,resolutionFor(X,Z,size),size)));}
    for(const overhead of s.trail?[true,false]:[true]){
     const [before,after]=readView(q,tiles,a,b,[x,y,z],direction,overhead);
     results.push({site:s.name,q,size,view:overhead?'overhead':'on-foot',before,after});
    }
    for(const m of tiles)freeMesh(m);
   }
  }
  gl.deleteBuffer(a.b);gl.deleteBuffer(b.b);
 }
 for(const r of results)if(r.site==='Sandstone Field'||r.site==='Cypress Airfield'){
  if(Math.abs(r.before.fraction-r.after.fraction)>1e-8||r.after.fraction<.98)throw Error('runway visibility '+JSON.stringify(r));
 }
 const trail=results.filter(r=>r.site==='Juniper Station'||r.site==='Windgap Saddle');
 const overhead=trail.filter(r=>r.view==='overhead');
 if(!overhead.every(r=>r.after.fraction>.96&&r.after.fraction>r.before.fraction+.1))throw Error('terminal depth regression '+JSON.stringify(overhead));
 if(!trail.filter(r=>r.view==='on-foot').every(r=>r.before.fraction<.1&&r.after.fraction>.98))throw Error('on-foot dirt visibility regression');
 // Paired warm CPU construction cost only, not rendering FPS.
 const trailSites=stationList.filter(s=>s.trail);
 function batch(fn){let n=0;const t=performance.now();for(let j=0;j<12;j++)for(const s of trailSites)for(const detail of [false,true])n+=fn(s,detail).length/18;return {ms:performance.now()-t,n};}
 batch(oldMakeStation);batch(makeStation);
 const before=[],after=[];let total=[];
 for(let i=0;i<7;i++){let a,b;if(i%2){b=batch(makeStation);a=batch(oldMakeStation)}else{a=batch(oldMakeStation);b=batch(makeStation)}before.push(a.ms);after.push(b.ms);total=[a.n,b.n];}
 const median=a=>a.sort((a,b)=>a-b)[3];
 return {geometry,results,construction:{buildsPerBatch:120,medianMs:[median(before),median(after)],triangles:total},glError:gl.getError()};
};
""".replace('__OLD__',old)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
        page=browser.new_page(viewport={'width':320,'height':180})
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        bundle=(root/'dist/game.js').read_text().rsplit('})();',1)[0]+hook+'})();'
        page.route('**/dist/game.js',lambda r:r.fulfill(status=200,body=bundle,content_type='application/javascript'))
        page.goto(f'http://127.0.0.1:{server.server_port}/index.html',wait_until='domcontentloaded')
        page.wait_for_function('window.trailSurfaceReady?.()',timeout=90000)
        result=page.evaluate('trailSurfaceTest()');assert not errors and not result['glError'],(errors,result['glError'])
        print(json.dumps(result,indent=2));browser.close()
finally:server.shutdown()
