"""Production WebGL1 terrain culling: exact pixels and reflection selection.
SUNWARD_CHROME=/path/to/chromium python tools/browser-terrain-frustum.py
Local intercepted hook only.
"""
import os, shutil, json, threading
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
frame=(root/"src/core/frame.js").read_text()
draw=frame[frame.index("function terrainDraw("):frame.index("function visit(")]
hook=r"""
window.terrainFrustumReady=()=>terrainMaterialsReady&&objectMaterialsReady&&equipmentMaterialsReady;
window.terrainFrustumTest=()=>{
 let camera=[0,0,0],count=0,tris=0;
 __DRAW__
 const results=[],original={drawArrays:gl.drawArrays.bind(gl),drawElements:gl.drawElements.bind(gl)};
 for(const k of Object.keys(original))gl[k]=function(mode,...args){count++;tris+=(k==='drawArrays'?args[1]:args[0])/3;return original[k](mode,...args)};
 photo=null;active=false;swim=null;cfg={...presets.High,effects:2,quality:2};worldLight=1;
 clearTerrain();gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.clearColor(.12,.25,.4,1);
 for(const [k,v] of Object.entries({sceneryReveal:1,effectAlpha:1,lodFade:0,landPass:1,dayLight:1,solarPhase:.5,weatherHaze:1,worldTime:17,cloudShade:0,groundZoomFactor:1,groundTextures:3,groundMaterial:1,underSea:0,qualityFX:2,surfaceDetail:1,cloudVeil:0}))gl.uniform1f(u[k],v);
 gl.uniform3fv(u.fog,[.12,.25,.4]);gl.uniform3fv(u.sunDir,[.3,.8,.2]);gl.uniform4f(u.planarInfo,0,0,1,1);
 gl.disableVertexAttribArray(terrainStyleAttribute);gl.vertexAttrib2f(terrainStyleAttribute,0,0);
 const groups=[];
 function around(x,y,z,size,name){
  let tiles=[];for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
   const d=buildTerrain(Math.floor(x/size)+i,Math.floor(z/size)+j,12,size),m=uploadTerrain(d);
   tiles.push({m,mask:0});
  }
  groups.push({name,tiles,camera:[x,y,z]});
 }
 around(6420,173,7700,960,'inland lake');
 around(-209800,6,89500,960,'ocean waves');
 const stitched=[[3,4,1920,17],[8,8,960,19],[8,9,960,13]].map(([ix,iz,size,segments])=>({m:uploadTerrain(buildTerrain(ix,iz,segments,size)),mask:0}));
 updateTerrainSeams(stitched,false);
 if(!stitched.some(({m})=>m.seamStage?.drawBounds))throw Error('no stitched extent');
 stitched[0].mask=-.35;stitched[1].mask=.35;
 groups.push({name:'stitched and dithered',tiles:stitched,camera:[7480,330,8500]});
 for(const group of groups){
  camera=group.camera;currentCamera=camera;
  for(let j=0;j<6;j++){
   const width=j%3===0?144:256,height=j%3===0?256:144,aspect=width/height;
   c.width=width;c.height=height;gl.viewport(0,0,width,height);viewFocal=[.9,1.25,4][j%3];gl.uniform1f(u.aspect,aspect);gl.uniform1f(u.focal,viewFocal);gl.uniform1f(u.groundPixels,height);
   const yaw=j*1.19,pitch=-.035-Math.abs(Math.sin(j*.71))*.56;
   const f=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],r=[Math.cos(yaw),0,-Math.sin(yaw)],up=cross(f,r);
   gl.uniform3fv(u.eye,camera);gl.uniform3fv(u.forward,f);gl.uniform3fv(u.right,r);gl.uniform3fv(u.up,up);
   const planes=detailFrustum(f,r,up,aspect,viewFocal);
   function render(cull){
    count=tris=0;reflectionTerrain=[];gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    for(const {m,mask} of group.tiles)terrainDraw(m,mask,cull?planes:null);
    const pixels=new Uint8Array(width*height*4);gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    return {pixels,draws:count,triangles:tris,refs:reflectionTerrain.map(m=>m.serial),error:gl.getError()};
   }
   const a=render(false),b=render(true);let changed=0,nonBackground=0;
   for(let i=0;i<a.pixels.length;i+=4){
    if(a.pixels[i]!==b.pixels[i]||a.pixels[i+1]!==b.pixels[i+1]||a.pixels[i+2]!==b.pixels[i+2]||a.pixels[i+3]!==b.pixels[i+3])changed++;
    if(a.pixels[i]!==31||a.pixels[i+1]!==64||a.pixels[i+2]!==102)nonBackground++;
   }
   if(changed||a.error||b.error||JSON.stringify(a.refs)!==JSON.stringify(b.refs)||b.draws>a.draws)throw Error(JSON.stringify({group:group.name,j,changed,nonBackground,before:a.draws,after:b.draws,errors:[a.error,b.error],refs:[a.refs,b.refs]}));
   results.push({group:group.name,j,changed,nonBackground,draws:[a.draws,b.draws],triangles:[a.triangles,b.triangles],refs:a.refs.length,errors:[a.error,b.error]});
  }
 }
 const restored=updateTerrainSeams(stitched,true).every(({m})=>!m.seamStage&&m.b===m.baseB&&m.baseDrawBounds);
 for(const k of Object.keys(original))gl[k]=original[k];
 for(const g of groups)for(const {m} of g.tiles)freeMesh(m);
 return {restored,results};
};
""".replace("__DRAW__",draw)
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
        script=src.rsplit("})();",1)[0]+hook+"})();"
        page.route("**/dist/game.js",lambda route:route.fulfill(status=200,body=script,content_type="application/javascript"))
        page.goto(f"http://127.0.0.1:{server.server_port}/index.html",wait_until="domcontentloaded")
        page.wait_for_function("window.terrainFrustumReady?.()",timeout=90000)
        result=page.evaluate("terrainFrustumTest()")
        assert not errors,errors
        r=result["results"]
        assert result["restored"] and sum(x["nonBackground"] for x in r)>100 and sum(x["refs"] for x in r)>0
        result["draws"]=[sum(x["draws"][i] for x in r) for i in [0,1]]
        result["triangles"]=[sum(x["triangles"][i] for x in r) for i in [0,1]]
        assert result["draws"][1]<result["draws"][0]
        print(json.dumps(result,indent=2));browser.close()
finally:server.shutdown()
