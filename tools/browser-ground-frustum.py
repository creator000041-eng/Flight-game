"""Actual WebGL1 ground tile submission/collision parity, no shipped test hooks.

SUNWARD_CHROME=/path/to/chromium python tools/browser-ground-frustum.py
"""
import os, shutil, json, threading
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent.parent
hook=r"""
window.groundFrustumReady=()=>objectMaterialsReady&&equipmentMaterialsReady&&terrainMaterialsReady;
window.groundFrustumTest=()=>{
 const results=[];let count=0,tris=0;
 const orig=gl.drawArrays.bind(gl);gl.drawArrays=function(mode,start,n){count++;tris+=n/3;return orig(mode,start,n)};
 photo=null;shot=false;active=false;swim=null;mode='walk';riding=false;landing=null;
 clearGroundScenery();cfg={...presets.High,groundDetail:2,groundPlants:2,groundTextures:3};
 groundReveal=1;sceneryZoom=1;tick=10;
 const x=7230,z=8430,S=60,segments=12,tiles=[];
 for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
  const tx=Math.floor(x/S)+i,tz=Math.floor(z/S)+j,tile={x:tx,z:tz,size:S,segments,k:'frustum:'+i+','+j,dist:Math.hypot(i*S,j*S)};
  const raw=buildTerrain(tx,tz,segments,S),m={x0:raw.x0,z0:raw.z0,size:S,segments,heights:Float32Array.from({length:169},(_,k)=>raw.vertices[k*6+1])};
  const g=groundTile(tile,m),uploaded=uploadScene(g);uploaded.revealStart=performance.now()-10000;groundScenery.set(tile.k,uploaded);tiles.push({tile,m});
 }
 const center=tiles[4].m,y=meshHeight(center,x,z)+1.72;pos=[x,y,z];
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.clearColor(.12,.25,.4,1);
 const knobs={sceneryReveal:1,effectAlpha:1,lodFade:0,landPass:0,dayLight:1,solarPhase:.5,worldTime:5,cloudShade:0,weatherHaze:0,groundZoomFactor:1,groundTextures:3,groundMaterial:1,underSea:0,qualityFX:2,surfaceDetail:1,cloudVeil:0};
 for(const [k,v] of Object.entries(knobs))gl.uniform1f(u[k],v);
 gl.uniform3fv(u.fog,[.12,.25,.4]);gl.uniform3fv(u.sunDir,[.3,.8,.2]);
 for(let j=0;j<8;j++){
  const width=j%3===0?128:224,height=j%3===0?224:126,aspect=width/height;
  c.width=width;c.height=height;gl.viewport(0,0,width,height);viewFocal=[.9,1.25,4][j%3];gl.uniform1f(u.aspect,aspect);gl.uniform1f(u.focal,viewFocal);gl.uniform1f(u.groundPixels,height);
  const yaw=j*.79,pitch=-.1-Math.abs(Math.sin(j*.55))*.8;
  const f=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],r=[Math.cos(yaw),0,-Math.sin(yaw)],up=cross(f,r);
  currentCamera=pos.slice();gl.uniform3fv(u.eye,currentCamera);gl.uniform3fv(u.forward,f);gl.uniform3fv(u.right,r);gl.uniform3fv(u.up,up);
  function render(cull){
   count=tris=0;gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   if(cull)drawGroundScenery(tiles.slice(),currentCamera,f,r,up,aspect);else drawGroundScenery(tiles.slice());
   const pixels=new Uint8Array(width*height*4);gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   return {pixels,draws:count,triangles:tris,colliders:JSON.stringify(groundColliders),error:gl.getError()};
  }
  const a=render(false),b=render(true);let changed=0,nonBackground=0;
  for(let i=0;i<a.pixels.length;i+=4){
   if(a.pixels[i]!==b.pixels[i]||a.pixels[i+1]!==b.pixels[i+1]||a.pixels[i+2]!==b.pixels[i+2]||a.pixels[i+3]!==b.pixels[i+3])changed++;
   if(a.pixels[i]!==31||a.pixels[i+1]!==64||a.pixels[i+2]!==102)nonBackground++;
  }
  if(changed||a.error||b.error||a.colliders!==b.colliders||b.draws>a.draws)throw Error(JSON.stringify({j,changed,nonBackground,before:a.draws,after:b.draws,errors:[a.error,b.error],colliders:a.colliders===b.colliders}));
  results.push({j,changed,nonBackground,draws:[a.draws,b.draws],triangles:[a.triangles,b.triangles],colliders:JSON.parse(a.colliders).length,errors:[a.error,b.error]});
 }
 gl.drawArrays=orig;return {tiles:tiles.length,vertices:[...groundScenery.values()].reduce((s,m)=>s+m.n,0),results};
};
"""
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv("SUNWARD_CHROME") or shutil.which("chromium"),args=["--enable-unsafe-swiftshader","--use-angle=swiftshader","--disable-dev-shm-usage"])
        page=browser.new_page(viewport={"width":320,"height":180})
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        src=(root/"dist/game.js").read_text()
        bundle=src.rsplit("})();",1)[0]+hook+"})();"
        page.route("**/dist/game.js",lambda route:route.fulfill(status=200,body=bundle,content_type="application/javascript"))
        page.goto(f"http://127.0.0.1:{server.server_port}/index.html",wait_until="domcontentloaded")
        page.wait_for_function("window.groundFrustumReady?.()",timeout=90000)
        result=page.evaluate("groundFrustumTest()")
        assert not errors,errors
        records=result["results"]
        result["draws"]=[sum(r["draws"][i] for r in records) for i in [0,1]]
        result["triangles"]=[sum(r["triangles"][i] for r in records) for i in [0,1]]
        assert result["draws"][1]<result["draws"][0]
        assert sum(r["nonBackground"] for r in records)>100 and all(r["colliders"] for r in records)
        print(json.dumps(result,indent=2));browser.close()
finally:server.shutdown()
