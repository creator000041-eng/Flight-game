"""Compare actual WebGL1 wildlife draws with and without conservative culling.
SUNWARD_CHROME=/path/to/chromium python tools/browser-wildlife-frustum.py
The test hook exists only in the intercepted local response.
"""
import os, shutil, json, threading
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
hook=r"""
window.wildlifeTestReady=()=>objectMaterialsReady&&equipmentMaterialsReady&&terrainMaterialsReady;
window.wildlifeTest=()=>{
 const kinds=[...Object.keys(animalSpecs),'bird','gull','eagle','fish','ray'];
 const result=[];let count=0,tris=0;
 const orig=gl.drawArrays.bind(gl);gl.drawArrays=function(mode,start,n){count++;tris+=n/3;return orig(mode,start,n)};
 photo=null;shot=false;active=false;swim=null;
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(program);
 gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.clearColor(.12,.25,.4,1);
 for(const [key,value] of Object.entries({sceneryReveal:1,effectAlpha:1,lodFade:0,landPass:0,dayLight:1,solarPhase:.5,worldTime:5,cloudShade:0,weatherHaze:0,groundZoomFactor:1,groundTextures:0,groundMaterial:0,underSea:0,qualityFX:2,surfaceDetail:1,cloudVeil:0}))gl.uniform1f(u[key],value);
 gl.uniform3fv(u.fog,[.12,.25,.4]);gl.uniform3fv(u.sunDir,[.3,.8,.2]);
 for(let j=0;j<12;j++){
  const width=j%3===0?180:320,height=j%3===0?320:180,aspect=width/height,focal=[.9,1.25,5.4][j%3];
  c.width=width;c.height=height;gl.viewport(0,0,width,height);gl.uniform1f(u.aspect,aspect);gl.uniform1f(u.focal,focal);gl.uniform1f(u.groundPixels,height);
  const yaw=j*.65,pitch=Math.sin(j*.63)*1.28;
  const f=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],r=[Math.cos(yaw),0,-Math.sin(yaw)],up=cross(f,r);
  currentCamera=[-987654.5+j*.125,200+j,456789.25];
  gl.uniform3fv(u.eye,currentCamera);gl.uniform3fv(u.forward,f);gl.uniform3fv(u.right,r);gl.uniform3fv(u.up,up);
  const planes=wildlifeFrustum(f,r,up,aspect,focal);
  const specimens=[];
  for(let k=0;k<kinds.length;k++)for(let q=0;q<4;q++){
   const d=q===0?12+k*.4:q===1?-15:q===2?25:8;
   const x=q===0?((k%5)-2)*d*aspect/focal*.31:q===1?0:q===2?d*aspect/focal*2.2:((k%2)*2-1)*d*aspect/focal*.99;
   const y=q===0?((Math.floor(k/5)%3)-1)*d/focal*.31:q===3?.1:0;
   const p=currentCamera.map((v,i)=>v+d*f[i]+x*r[i]+y*up[i]);
   specimens.push([kinds[k],q,...p,j*.41+k*.71]);
  }
  function render(cull){
   count=tris=0;gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   for(const s of specimens)drawCreature(...s,cull?planes:null);
   const pixels=new Uint8Array(width*height*4);gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   return {pixels,draws:count,triangles:tris,error:gl.getError()};
  }
  const a=render(false),b=render(true);
  let changed=0,nonBackground=0;
  for(let i=0;i<a.pixels.length;i+=4){
   if(a.pixels[i]!==b.pixels[i]||a.pixels[i+1]!==b.pixels[i+1]||a.pixels[i+2]!==b.pixels[i+2]||a.pixels[i+3]!==b.pixels[i+3])changed++;
   if(a.pixels[i]!==31||a.pixels[i+1]!==64||a.pixels[i+2]!==102)nonBackground++;
  }
  if(changed||a.error||b.error||!nonBackground||b.draws>=a.draws)throw Error(JSON.stringify({j,changed,nonBackground,before:a.draws,after:b.draws,errors:[a.error,b.error]}));
  result.push({j,changed,nonBackground,draws:[a.draws,b.draws],triangles:[a.triangles,b.triangles],errors:[a.error,b.error]});
 }
 gl.drawArrays=orig;return result;
};
"""
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv("SUNWARD_CHROME") or shutil.which("chromium"),args=["--enable-unsafe-swiftshader","--use-angle=swiftshader","--disable-dev-shm-usage"])
        page=browser.new_page(viewport={"width":640,"height":360})
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        source=(root/"dist/game.js").read_text()
        bundle=source.rsplit("})();",1)[0]+hook+"})();"
        page.route("**/dist/game.js",lambda route:route.fulfill(status=200,body=bundle,content_type="application/javascript"))
        page.goto(f"http://127.0.0.1:{server.server_port}/index.html",wait_until="domcontentloaded")
        page.wait_for_function("window.wildlifeTestReady?.()",timeout=90000)
        results=page.evaluate("wildlifeTest()")
        assert not errors,errors
        print(json.dumps({"views":results,"draws":[sum(r["draws"][i] for r in results) for i in [0,1]],"triangles":[sum(r["triangles"][i] for r in results) for i in [0,1]]},indent=2))
        browser.close()
finally:server.shutdown()
