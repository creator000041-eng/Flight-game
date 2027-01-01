"""Controlled production WebGL footing/landmark regression; no shipped test mode.
Run from the repo root with Playwright and SUNWARD_CHROME pointing to Chromium.
The synthetic selected height grids isolate the renderer from software GPU streaming.
"""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
import os, shutil, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

server=ThreadingHTTPServer(("127.0.0.1",0),Quiet)
threading.Thread(target=server.serve_forever,daemon=True).start()
source=Path("dist/game.js").read_text()
hook=r"""
window.footingReady=()=>terrainMaterialsReady&&objectMaterialsReady&&equipmentMaterialsReady;
window.footingProbe=()=>{
 const setup=(camera,forward,right,up)=>{
  c.width=240;c.height=160;gl.viewport(0,0,240,160);gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
  gl.clearColor(.25,.29,.32,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  for(const [k,v] of Object.entries({aspect:1.5,focal:1.25,dayLight:1,solarPhase:.5,groundTextures:2,groundPixels:160,landPass:0,groundMaterial:0,qualityFX:0,underSea:0,effectAlpha:1,sceneryReveal:1,worldTime:0,weatherHaze:0,cloudVeil:0,runwayLight:0,surfaceDetail:0,groundZoomFactor:1,lodFade:0,shipMode:0}))gl.uniform1f(u[k],v);
  currentCamera=camera;
  for(const [k,v] of Object.entries({right,up,forward,eye:camera,sunDir:[-.45,.82,.35],fog:[.55,.65,.7]}))gl.uniform3fv(u[k],v);
 };
 let patchBytes=0,patchCalls=0;
 const nativeSub=gl.bufferSubData.bind(gl);
 gl.bufferSubData=(target,offset,data)=>{patchBytes+=data.byteLength;patchCalls++;return nativeSub(target,offset,data);};
 const s=townSite(townCandidate(0,0));pos=[s.x,s.y+1.72,s.z];mode='walk';swim=false;
 townList=[s];lastTownBuild=-Infinity;groundLeaves=new Map();footMap=footTile=null;
 const center=Math.floor(s.x/60)+','+Math.floor(s.z/60)+',60';
 const fixture=(key,h,segments)=>{
  const [i,j,size]=key.split(',').map(Number);
  const next=new Map(groundLeaves);next.set(key,{x0:i*size,z0:j*size,size,segments,heights:new Float32Array((segments+1)**2).fill(h)});
  groundLeaves=next;
 };
 const camera=[s.x,s.y+16,s.z-88],forward=[0,-.12,.9928],right=[1,0,0],up=[0,.9928,.12];
 drawCascade=()=>{}; // isolate the native town draw
 const render=t=>{setup(camera,forward,right,up);drawTowns(t,true);return {entry:townMeshes.get(s.id),error:gl.getError()};};
 fixture(center,s.y,60);const first=render(200),firstSig=first.entry.footing;
 const outside=first.entry.mesh.footingCells.find(keys=>keys[0]!==center);
 fixture(outside[0],s.y-8,60);let second;for(let i=0;i<8;i++)second=render(400+i*20);
 fixture('0,0,60',20,2);const stable=render(600);
 const valid=first.entry===second.entry&&second.entry===stable.entry&&gl.isBuffer(stable.entry.mesh.b)&&stable.entry.footing!==firstSig&&stable.entry.footing===townGroundKey(stable.entry.mesh.footingCells);
 const town={valid,patchBytes,patchCalls,fullBytes:stable.entry.mesh.n*24,errors:[first.error,second.error,stable.error],cells:stable.entry.mesh.footingCells.length,vertices:stable.entry.mesh.n,drawn:!!c.toDataURL()};
 // Compare the identical patched buffer and shader state from street level.
 const m=stable.entry.mesh,street=[s.x,s.y+2,s.z];
 town.views=[];
 for(const angle of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
  const f=[Math.sin(angle),0,Math.cos(angle)],r=[f[2],0,-f[0]],vertical=[0,1,0];
  const planes=detailFrustum(f,r,vertical,1.5,1.25);
  setup(street,f,r,vertical);
  const blank=c.toDataURL();
  draw(m);
  const full=c.toDataURL();
  setup(street,f,r,vertical);
  submitTown(m,street,planes);
  const culled=c.toDataURL();
  const vertices=m.townRanges.reduce((n,v)=>n+(detailBoundsVisible(v.bounds,street,planes)?v.end-v.first:0),0);
  town.views.push({vertices,identical:full===culled,visible:full!==blank,error:gl.getError()});
 }
 const lm=lmSite(lmCandidate(19,-16)),landmark=lmGeometry(lm);
 setup([lm.x,lm.y+25,lm.z-60],forward,right,up);draw(landmark);
 const falls={kind:lm.kind,vertices:landmark.n,error:gl.getError(),drawn:!!c.toDataURL()};
 gl.deleteBuffer(landmark.b);
 return {town,falls};
};
"""
source=source.rsplit("})();",1)[0]+hook+"})();"
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv("SUNWARD_CHROME") or shutil.which("chromium"),args=["--enable-unsafe-swiftshader","--use-angle=swiftshader","--disable-dev-shm-usage"])
        page=browser.new_page(viewport={"width":240,"height":160})
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.route("**/dist/game.js",lambda route:route.fulfill(status=200,body=source,content_type="application/javascript"))
        page.goto(f"http://127.0.0.1:{server.server_port}/index.html",wait_until="domcontentloaded")
        page.wait_for_function("typeof footingReady==='function'&&footingReady()",timeout=90000)
        report=page.evaluate("footingProbe()")
        print(report,flush=True)
        assert 0<report["town"]["patchBytes"]<report["town"]["fullBytes"]*.15 and report["town"]["valid"] and report["town"]["errors"]==[0,0,0] and report["town"]["vertices"]>0
        views=report["town"]["views"]
        assert all(v["identical"] and not v["error"] for v in views)
        assert any(v["visible"] and 0<v["vertices"]<report["town"]["vertices"] for v in views)
        assert report["falls"]["kind"]=="falls" and report["falls"]["vertices"]>0 and report["falls"]["error"]==0
        assert not errors,errors
        browser.close()
finally:
    server.shutdown()
