"""WebGL fallback flight scenery culling and exact uploaded bounds scan.
SUNWARD_CHROME=/path/to/chromium python tools/browser-scenery-bounds.py --compare-base=d5c8fa7
"""
import argparse, os, shutil, json, threading, subprocess
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compare-base',default='d5c8fa7')
args=parser.parse_args()
source=subprocess.check_output(['git','show',args.compare_base+':src/world/ground.js'],cwd=root,text=True)
old=source[source.index('function sceneBounds('):source.index('const coverStyles=')].replace('function sceneBounds(','function oldSceneBounds(')
hook=r"""
__OLD__
window.sceneryBoundsReady=()=>objectMaterialsReady&&equipmentMaterialsReady&&terrainMaterialsReady;
window.sceneryBoundsTest=()=>{
 const saved=sceneWorker;sceneWorker=null;scenePending.clear();sceneDone.length=0;siteSurveyPending=null;
 for(const m of detailCache.values())gl.deleteBuffer(m.b);detailCache.clear();
 cfg={...presets.High,quality:2,density:3,groundTextures:3};photo=null;active=false;mode='flight';swim=null;landing=null;
 const x=7200,z=8400,ix=Math.floor(x/DETAIL),iz=Math.floor(z/DETAIL),data=[];
 // Use production requestScene's synchronous fallback with the original
 // fallback quality limits. Both near and distant result types are covered.
 for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
  const tile={x:ix+i,z:iz+j},kind=(i+j)%2===0?'flight':'distant',key=kind==='flight'?tile.x+','+tile.z:'far:'+tile.x+','+tile.z;
  tick+=8;tick-=tick%8;
  if(!requestScene(kind,key,tile,null))throw Error('fallback request failed');
  const m=detailCache.get(key);
  if(!m)throw Error('missing fallback upload');
  if(m.n&&!m.bounds)throw Error('fallback bounds missing');
  data.push(m);
 }
 const raw=[];for(const [X,Z,S] of [[7200,8400,60],[-133800,44500,120],[4500,8400,60]]){
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
   const tx=Math.floor(X/S)+i,tz=Math.floor(Z/S)+j,segments=12,tile={x:tx,z:tz,size:S,segments};
   const b=buildTerrain(tx,tz,segments,S),g=groundTile(tile,{x0:b.x0,z0:b.z0,size:S,segments,heights:Float32Array.from({length:169},(_,k)=>b.vertices[k*6+1])});
   raw.push(g);
  }
 }
 for(const g of raw)if(JSON.stringify(sceneBounds(g.vertices,g.x0,g.z0))!==JSON.stringify(oldSceneBounds(g.vertices,g.x0,g.z0)))throw Error('bounds mismatch');
 function batch(fn,reps){let sum=0;const start=performance.now();for(let k=0;k<reps;k++)for(const g of raw){const b=fn(g.vertices,g.x0,g.z0);if(b)sum+=b[0]+b[4];}return [performance.now()-start,sum]}
 batch(oldSceneBounds,3);batch(sceneBounds,3);
 let before=[],after=[];
 for(let i=0;i<9;i++){let a,b;if(i%2){b=batch(sceneBounds,12);a=batch(oldSceneBounds,12)}else{a=batch(oldSceneBounds,12);b=batch(sceneBounds,12)}if(a[1]!==b[1])throw Error('timed sum mismatch');before.push(a[0]);after.push(b[0]);}
 const median=v=>v.sort((a,b)=>a-b)[4];
 const results=[];let calls=0,triangles=0;
 const orig=gl.drawArrays.bind(gl);gl.drawArrays=function(mode,start,n){calls++;triangles+=n/3;orig(mode,start,n)};
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.clearColor(.12,.25,.4,1);
 for(const [k,v] of Object.entries({sceneryReveal:1,effectAlpha:1,lodFade:0,landPass:0,dayLight:1,solarPhase:.5,worldTime:5,cloudShade:0,weatherHaze:0,groundZoomFactor:1,groundTextures:3,groundMaterial:1,underSea:0,qualityFX:2,surfaceDetail:1,cloudVeil:0}))gl.uniform1f(u[k],v);
 const camera=[x,height(x,z)+220,z];currentCamera=camera;gl.uniform3fv(u.eye,camera);gl.uniform3fv(u.fog,[.12,.25,.4]);gl.uniform3fv(u.sunDir,[.3,.8,.2]);
 for(let j=0;j<8;j++){
  const w=j%2?240:126,h=j%2?135:224,aspect=w/h;viewFocal=j%3===0?3:1.25;
  c.width=w;c.height=h;gl.viewport(0,0,w,h);gl.uniform1f(u.aspect,aspect);gl.uniform1f(u.focal,viewFocal);gl.uniform1f(u.groundPixels,h);
  const yaw=j*.77,pitch=-.1-Math.abs(Math.sin(j*.55))*1.15,f=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],r=[Math.cos(yaw),0,-Math.sin(yaw)],up=cross(f,r);
  gl.uniform3fv(u.forward,f);gl.uniform3fv(u.right,r);gl.uniform3fv(u.up,up);
  const planes=detailFrustum(f,r,up,aspect,viewFocal);
  function render(cull){
   calls=triangles=0;gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   for(const m of data)if(!cull||detailBoundsVisible(m.bounds,camera,planes))draw(m);
   const pixels=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   return {pixels,calls,triangles,error:gl.getError()};
  }
  const a=render(false),b=render(true);let changed=0,nonBackground=0;
  for(let i=0;i<a.pixels.length;i+=4){if(a.pixels[i]!==b.pixels[i]||a.pixels[i+1]!==b.pixels[i+1]||a.pixels[i+2]!==b.pixels[i+2]||a.pixels[i+3]!==b.pixels[i+3])changed++;if(a.pixels[i]!==31||a.pixels[i+1]!==64||a.pixels[i+2]!==102)nonBackground++;}
  if(changed||a.error||b.error)throw Error(JSON.stringify({j,changed,errors:[a.error,b.error]}));
  results.push({changed,nonBackground,draws:[a.calls,b.calls],triangles:[a.triangles,b.triangles]});
 }
 gl.drawArrays=orig;sceneWorker=saved;
 return {fallbackTiles:data.length,fallbackVertices:data.reduce((s,m)=>s+m.n,0),scanTiles:raw.length,scanVertices:raw.reduce((s,g)=>s+g.vertices.length/6,0),scanRepeats:12,medianScanMs:[median(before),median(after)],results};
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
        page.route('**/dist/game.js',lambda route:route.fulfill(status=200,body=bundle,content_type='application/javascript'))
        page.goto(f'http://127.0.0.1:{server.server_port}/index.html',wait_until='domcontentloaded')
        page.wait_for_function('window.sceneryBoundsReady?.()',timeout=90000)
        result=page.evaluate('sceneryBoundsTest()')
        assert not errors,errors
        for key in ['draws','triangles']:
            result[key]=[sum(r[key][i] for r in result['results']) for i in [0,1]]
            assert result[key][1]<result[key][0]
        assert result['scanVertices']>100000 and result['fallbackVertices']>1000
        assert sum(r['nonBackground'] for r in result['results'])>100
        print(json.dumps(result,indent=2));browser.close()
finally:server.shutdown()
