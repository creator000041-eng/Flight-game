"""Actual WebGL cloud/sky submission and pixels vs previous renderer.
SUNWARD_CHROME=/path/to/chromium python tools/browser-cloud-cache.py --compare-base=<commit>
The old draw function and local test hook are intercepted, never shipped.
"""
import argparse, json, os, shutil, subprocess, threading
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
ap=argparse.ArgumentParser()
ap.add_argument('--compare-base',required=True)
args=ap.parse_args()
old=subprocess.check_output(['git','show',args.compare_base+':src/render/sky.js'],cwd=root,text=True)
old=old[old.index('function drawClouds('):].replace('function drawClouds(','function oldCloudDraw(').replace('cloudLastTime','oldCloudTime')
hook=r"""
let oldCloudTime=null;
__OLD_DRAW__
window.cloudCacheTest=()=>{
 c.width=240;c.height=135;gl.viewport(0,0,c.width,c.height);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
 gl.depthMask(true);gl.disable(gl.BLEND);gl.clearColor(.08,.16,.24,1);
 active=false;photo=null;swim=null;mode='flight';expWeather=true;expDay=true;expedition.clock=.47;
 worldLight=.95;worldTwilight=.02;worldAurora=0;worldWeather={...worldWeather,strength:.25};
 cfg={...presets.High,clouds:true,view:55,effects:2,quality:2};speed=900;viewFocal=1.15;
 const target=(()=>{for(let j=-3;j<4;j++)for(let i=-3;i<4;i++){
  const R=k=>cloudRandom(i,j,k);
  if(R(0)<.20&&R(3)<.46)return {x:(i+.12+.76*R(1))*22000,z:(j+.12+.76*R(2))*22000,base:950+R(4)*1900,thick:450+R(5)*1400,rx:2200+R(6)*4500,angle:R(8)*6.283};
 }})();
 const results=[],read=()=>{const pixels=new Uint8Array(c.width*c.height*4);gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);return pixels;};
 const orig=gl.drawArrays.bind(gl);let count=0;
 gl.drawArrays=(...a)=>{count++;return orig(...a)};
 let currentVeil=0,priorVeil=0;cloudLastTime=null;oldCloudTime=null;
 const fog=[.43,.56,.68];
 function one(fn,veil,camera,cf,cr,cu,time){
  cloudEntry=veil;gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  drawSky(camera,cf,cr,cu,fog,c.width/c.height,time);
  const sky=read();count=0;
  fn(camera,cf,cr,cu,fog,c.width/c.height,time);
  const pixels=read();
  let visible=0;for(let k=0;k<pixels.length;k+=4)if(sky[k]!==pixels[k]||sky[k+1]!==pixels[k+1]||sky[k+2]!==pixels[k+2])visible++;
  return {pixels,visible,draws:count,veil:cloudEntry,error:gl.getError()};
 }
 for(let i=0;i<21;i++){
  const time=16+i*.25,d=target.rx*(i/20*3-1.5);
  const camera=[target.x+time*7+d*Math.cos(target.angle),target.base+target.thick*.5,target.z+time*2.4+d*Math.sin(target.angle)];
  const yaw=target.angle+i*.19,pitch=(i%5-2)*.16,roll=i*.21;
  const cf=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
  const r=[Math.cos(yaw),0,-Math.sin(yaw)],u=[-Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch),-Math.cos(yaw)*Math.sin(pitch)];
  const cr=r.map((v,k)=>v*Math.cos(roll)+u[k]*Math.sin(roll)),cu=u.map((v,k)=>v*Math.cos(roll)-r[k]*Math.sin(roll));
  cfg.quality=i%3;expWeather=i%4!==0;expedition.clock=(i+4)/30;worldLight=Math.max(.1,Math.sin(expedition.clock*Math.PI));
  const a=one(oldCloudDraw,priorVeil,camera,cf,cr,cu,time),b=one(drawClouds,currentVeil,camera,cf,cr,cu,time);
  priorVeil=a.veil;currentVeil=b.veil;let changed=0;
  for(let k=0;k<a.pixels.length;k++)if(a.pixels[k]!==b.pixels[k])changed++;
  if(changed||a.draws!==b.draws||a.veil!==b.veil||a.error||b.error)throw Error(JSON.stringify({i,changed,a:a.draws,b:b.draws,veil:[a.veil,b.veil],errors:[a.error,b.error]}));
  results.push({draws:b.draws,visible:b.visible,veil:b.veil,changed,error:b.error});
 }
 gl.drawArrays=orig;
 return {results,target,slots:cloudCells.filter(Boolean).length};
};
""".replace('__OLD_DRAW__',old)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
        page=browser.new_page(viewport={'width':240,'height':135})
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        source=(root/'dist/game.js').read_text()
        page.route('**/dist/game.js',lambda route:route.fulfill(status=200,body=source.rsplit('})();',1)[0]+hook+'})();',content_type='application/javascript'))
        page.goto(f'http://127.0.0.1:{server.server_port}/index.html',wait_until='domcontentloaded')
        page.wait_for_function('typeof window.cloudCacheTest==="function"',timeout=60000)
        result=page.evaluate('cloudCacheTest()')
        assert not errors,errors
        r=result['results']
        assert sum(x['visible'] for x in r)>5000 and max(x['veil'] for x in r)>.5
        print(json.dumps({'views':len(r),'draws':sum(x['draws'] for x in r),'visibleCloudPixels':sum(x['visible'] for x in r),'maxVeil':max(x['veil'] for x in r),'changedChannels':sum(x['changed'] for x in r),'errors':sum(x['error'] for x in r),'slots':result['slots'],'target':result['target']},indent=2))
        browser.close()
finally:server.shutdown()
