"""Actual keyboard flight controls, landing and boarding with temporary saves.
SUNWARD_CHROME=/path/to/chromium python tools/browser-flight-transitions.py --scenario descent|landing|takeoff
No production test mode, no user save changes.
"""
import argparse, json, math, os, shutil, threading
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--scenario',choices=['descent','landing','takeoff'],required=True)
args=p.parse_args()
landing=args.scenario=='landing'
takeoff=args.scenario=='takeoff'
location=dict(p=[7928,205,7967] if takeoff else [-39437.54883462758,1392,21434] if landing else [-95163.52337379009,5000,-12044.5910089463],
              yaw=math.pi/2 if landing or takeoff else 0,pitch=0,roll=0,speed=0 if takeoff else 280 if landing else 900,mode='landed' if takeoff else 'flight',wind=[0,0,0,0])
hook=r"""
let flightRes=null,launchSamples=0,launchHits=0,roofPasses=0,minRoofClearance=Infinity,launchObserved=false;
const observeLaunch=()=>{
 if(mode==='takeoff'){
  launchObserved=true;launchSamples++;
  if(airSolidObstacle(...pos))launchHits++;
  const t=townAt(pos[0],pos[2]);
  if(t)for(const p of t.buildings){
   if(Math.abs(pos[0]-t.x-p.x)<=p.sx&&Math.abs(pos[2]-t.z-p.z)<=p.sz){
    roofPasses++;minRoofClearance=Math.min(minRoofClearance,pos[1]-(p.floor+p.h+6));
   }
  }
 }
 requestAnimationFrame(observeLaunch);
};
requestAnimationFrame(observeLaunch);
window.launchProbe=()=>({launchSamples,launchHits,roofPasses,minRoofClearance,launchObserved});
window.launchStartLegal=()=>dryFootprint(pos[0],pos[2],9)&&!townObstacle(pos[0],pos[2],ground(pos[0],pos[2]),12)&&!stationBlocked(pos[0],pos[2],ground(pos[0],pos[2]),12);
window.flightTransitionWarm=()=>{flightRes=[cfg.resolution,cfg.groundResolution];cfg.resolution=cfg.groundResolution=12;};
window.flightTransitionRestore=()=>{[cfg.resolution,cfg.groundResolution]=flightRes;return tick;};
window.flightTransitionState=()=>({
 tick,mode,active,ready:groundReady(),pos:pos.slice(),park:park?.p?.slice(),speed,pitch,roll,stalled:air.stalled,
 notice:groundMessage,landing:landing?{t:landing.t,x:landing.x,z:landing.z,y:landing.y,initialSpeed:landing.initialSpeed,brakeTime:landing.brakeTime,clearance:landing.clearance}:null,
 canvas:[c.width,c.height],crashed,glError:gl.getError()
});
"""
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
        page=browser.new_page(viewport={'width':160,'height':90})
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        script=(root/'dist/game.js').read_text().rsplit('})();',1)[0]+hook+'})();'
        page.route('**/dist/game.js',lambda r:r.fulfill(status=200,body=script,content_type='application/javascript'))
        saves={'flight.expedition.progress.v1':{'engine':5,'steer':5,'unlimited':True},
               'flight.discovery.v2':{'campaign':{'index':0,'step':0,'active':False}},'sunward.location.v1':location,
               'flight.graphics.v2':{'preset':'Low','cfg':{'view':20,'quality':0,'density':0,'near':1,'far':.48,'cutoff':5000,'off':8500,'alt':1500,'resolution':65,'clouds':0,'adaptive':0,'groundDetail':0,'groundRange':350,'groundView':5,'groundPlants':1,'groundResolution':65,'groundClouds':0,'effects':0,'groundFps':60,'groundTextures':1}},
               'flight.sunward.guide':'off','flight.exp.preferences':{'sound':False,'weather':False,'day':False},
               'flight.controls.v1':{'invertPitch':0,'spatialAudio':0}}
        page.add_init_script(f"for(const [k,v] of Object.entries({json.dumps(saves)}))localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v));")
        state=lambda:page.evaluate('flightTransitionState()')
        def wait(expr,arg=None,timeout=120000):
            page.wait_for_function(expr,arg=arg,timeout=timeout,polling=100)
        try:
            page.goto(f'http://127.0.0.1:{server.server_port}/index.html',wait_until='domcontentloaded')
            wait('!!window.flightTransitionWarm',timeout=30000)
            page.evaluate('flightTransitionWarm()');loaded=state();print('loaded',loaded,flush=True)
            page.locator('#start').click(force=True)
            if landing:
                # At 280 m/s the legal landing is already aligned to the strip.
                page.keyboard.press('l')
                wait("flightTransitionState().mode==='landing'||flightTransitionState().mode==='landed'",timeout=60000)
                request=state();print('request',request,flush=True)
                assert request['landing'] and request['landing']['initialSpeed']<=300 and request['landing']['initialSpeed']>220,request
                wait("flightTransitionState().mode==='landed'&&flightTransitionState().ready",timeout=180000)
                landed=state();print('landed',landed,flush=True)
                assert landed['speed']==0 and math.hypot(landed['pos'][0]-request['landing']['x'],landed['pos'][2]-request['landing']['z'])<.001,landed
                page.keyboard.press('e');wait("flightTransitionState().mode==='walk'")
                exited=state();print('exited',exited,flush=True)
                assert exited['park']==landed['pos'] and 10<=math.dist(exited['pos'],landed['pos'])<29,exited
                page.keyboard.press('e');wait("flightTransitionState().mode==='landed'")
                boarded=state();assert boarded['pos']==landed['pos'],boarded
                page.keyboard.press('l');wait("flightTransitionState().mode==='takeoff'||flightTransitionState().mode==='flight'")
                wait("flightTransitionState().mode==='flight'",timeout=180000)
                t=page.evaluate('flightTransitionRestore()');wait("(t)=>flightTransitionState().tick>t&&flightTransitionState().canvas[0]>32",t)
                end=state();assert end['speed']>0 and end['pos'][1]>landed['pos'][1]+90,end
                results={'loaded':loaded,'requested':request,'landed':landed,'exited':exited,'boarded':boarded,'takeoff':end}
            elif takeoff:
                wait("flightTransitionState().mode==='landed'&&flightTransitionState().ready")
                start=state();assert page.evaluate('launchStartLegal()'),start
                page.keyboard.press('l')
                wait("flightTransitionState().mode==='takeoff'")
                wait("flightTransitionState().mode==='flight'",timeout=180000)
                t=page.evaluate('flightTransitionRestore()');wait("(t)=>flightTransitionState().tick>t&&flightTransitionState().canvas[0]>32",t)
                end=state();report=page.evaluate('launchProbe()');print('launch probe',report,flush=True)
                assert report['launchObserved'] and report['launchSamples']>30 and report['roofPasses']>0 and report['launchHits']==0 and report['minRoofClearance']>0,report
                assert end['speed']>0 and end['pos'][1]>start['pos'][1]+90,end
                results={'loaded':loaded,'start':start,'takeoff':end}
            else:
                # Reject an illegal high-speed landing, then verify real
                # bound S, W and Space controls at high altitude.
                page.keyboard.press('l');wait("flightTransitionState().notice.includes('1,080')",timeout=30000)
                start=state()
                page.keyboard.down('s')
                try:wait("(y)=>{let s=flightTransitionState();return s.pitch<-.30&&s.pos[1]<y-50}",start['pos'][1])
                finally:page.keyboard.up('s')
                down=state();print('descent',down,flush=True)
                page.keyboard.down('w')
                try:wait("flightTransitionState().pitch>-.05",timeout=120000)
                finally:page.keyboard.up('w')
                recover=state();print('recover',recover,flush=True)
                page.keyboard.down('Space')
                try:wait("flightTransitionState().speed<280",timeout=150000)
                finally:page.keyboard.up('Space')
                t=page.evaluate('flightTransitionRestore()');wait("(t)=>flightTransitionState().tick>t&&flightTransitionState().canvas[0]>32",t)
                end=state();assert end['mode']=='flight' and end['speed']<280 and not down['stalled'] and not recover['stalled'],end
                results={'loaded':loaded,'start':start,'down':down,'recover':recover,'braked':end}
            assert not errors and all(not v['crashed'] and not v['glError'] for v in results.values()),(results,errors)
            print(json.dumps(results,indent=2))
        except Exception:
            print('failure',page.evaluate('window.flightTransitionState?.()'),errors,flush=True);raise
        finally:browser.close()
finally:server.shutdown()
