"""Actual game DOM mutation regression; optional paired previous bundle.
SUNWARD_CHROME=/path/to/chromium python tools/browser-hud-refresh.py --compare-base=a3a5659
No hooks are included in the shipped game.
"""
import argparse, json, os, shutil, subprocess, threading
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("--compare-base")
args=parser.parse_args()
hook=r"""
window.hudRefreshTest=()=>{
 const ids=['quickGuide','eyebrow','aim','landCue','approach','shipProgress'];
 const obs=Object.fromEntries(ids.map(id=>{const o=new MutationObserver(()=>{});o.observe($(id),{attributes:true,childList:true,subtree:true,characterData:true});return [id,o];}));
 const clear=()=>Object.values(obs).forEach(o=>o.takeRecords());
 const counts=()=>Object.fromEntries(ids.map(id=>[id,obs[id].takeRecords().length]));
 const read=()=>Object.fromEntries(ids.map(id=>[id,id==='aim'?[$(id).hidden,$(id).style.left,$(id).style.top]:[$(id).hidden,$(id).textContent]]));
 begun=true;active=false;menu.style.display='grid';mode='flight';photo=null;swim=null;tumble=null;riding=false;invertPitch=0;fps=60;distance=1100;
 updateQuickGuide();const initial=read();clear();
 for(let i=0;i<120;i++)updateQuickGuide();
 const idleMenu=counts(),sameMenu=read();
 invertPitch=1;updateQuickGuide();const inverted=read();
 bindings={...bindings,pitchDown:['KeyQ','']};updateQuickGuide();const rebound=read();
 mode='walk';riding=true;updateQuickGuide();const bike=read();
 mode='flight';active=true;menu.style.display='none';riding=false;guideOn=true;guideDepart=false;routeState.active=false;
 progress.claimed={};progress.unlimited=true;progress.engine=progress.steer=5;progress.cosmetics={};
 pos=[6000,700,8000];yaw=0;pitch=roll=0;speed=150;cockpit=false;airReset();
 guidePanel('Test','{forward}',[0,0,4]);const beforeBinding=$('instruction').textContent;
 bindings={...bindings,forward:['KeyY','']};guidePanel('Test','{forward}',[0,0,4]);const afterBinding=$('instruction').textContent;
 const aim=()=>aimAt([0,0,0],[0,0,1],[1,0,0],[0,1,0],1);
 relicList=[{type:'summit',x:6000,z:8010}];
 const town=()=>{__TOWN_UPDATE__};
 aim();landingCue();town();const initialFlight=read();clear();
 for(let i=0;i<120;i++){aim();landingCue();town();}
 const idleFlight=counts(),sameFlight=read();
 guideTarget=[1,0,4];aim();const movedAim=read();
 guideTarget=[0,0,-1];aim();const hiddenAim=read();
 guideTarget=[0,0,4];aim();const shownAim=read();
 relicList=[];town();const noRelic=read();
 for(const o of Object.values(obs))o.disconnect();
 return {idleMenu,idleFlight,initial,sameMenu,inverted,rebound,bike,beforeBinding,afterBinding,initialFlight,sameFlight,movedAim,hiddenAim,shownAim,noRelic,error:gl.getError()};
};
"""
def run(browser,source,base=False):
    marker="loadLocation();requestAnimationFrame(frame);"
    assert source.count(marker)==1
    if base:
        start=source.index('if(tick%8===1){updateTownHUD();')
        end=source.index('serviceSiteSurvey(t,true);',start)
        call=source[start:end].replace('if(tick%8===1)','if(true)',1)
    else: call="updateTownHUD(true);"
    bundle=source.replace(marker,hook.replace("__TOWN_UPDATE__",call)+marker)
    page=browser.new_page(viewport={"width":1280,"height":720})
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.route("**/dist/game.js",lambda route:route.fulfill(status=200,body=bundle,content_type="application/javascript"))
    page.goto(f"http://127.0.0.1:{server.server_port}/index.html",wait_until="domcontentloaded")
    page.wait_for_function("!!window.hudRefreshTest")
    result=page.evaluate("hudRefreshTest()")
    assert not errors, errors
    assert result["error"]==0
    page.close()
    return result

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv("SUNWARD_CHROME") or shutil.which("chromium"),args=["--disable-dev-shm-usage","--enable-unsafe-swiftshader","--use-angle=swiftshader"])
        new=run(browser,(root/"dist/game.js").read_text())
        assert new["initial"]==new["sameMenu"]
        assert new["initialFlight"]==new["sameFlight"]
        assert sum(new["idleMenu"].values())==0,new["idleMenu"]
        # Class toggles may be no-ops already in Chromium; no repeated text or aim/visibility writes.
        assert sum(new["idleFlight"].values())==0,new["idleFlight"]
        assert "Q" in new["rebound"]["quickGuide"][1] and "Pedal / brake" in new["bike"]["quickGuide"][1]
        assert new["afterBinding"]=="Y" and new["afterBinding"]!=new["beforeBinding"]
        assert new["movedAim"]["aim"][1]!=new["initialFlight"]["aim"][1]
        assert new["hiddenAim"]["aim"][0] and not new["shownAim"]["aim"][0]
        assert "COSMETIC SIGNAL" in new["initialFlight"]["shipProgress"][1] and "COSMETIC SIGNAL" not in new["noRelic"]["shipProgress"][1]
        print("Current:",json.dumps(new),flush=True)
        if args.compare_base:
            old=run(browser,subprocess.check_output(["git","show",f"{args.compare_base}:dist/game.js"],cwd=root,text=True),True)
            for k in ["initial","sameMenu","initialFlight","sameFlight","inverted","rebound","bike","movedAim","hiddenAim","shownAim","noRelic"]:
                assert new[k]==old[k],(k,new[k],old[k])
            print("Previous stable menu/flight mutation records:",json.dumps([old["idleMenu"],old["idleFlight"]]))
            print("Previous guide binding:",old["beforeBinding"],old["afterBinding"])
        browser.close()
finally:server.shutdown()
