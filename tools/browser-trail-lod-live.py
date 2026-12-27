"""Live Low-detail walking with actual selected intermediate trail mesh.
SUNWARD_CHROME=/path/to/chromium python tools/browser-trail-lod-live.py
"""
import json, math, os, shutil, threading
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
# A real flat graded segment on River Post's trail, with intermediate
# supported tiles ahead and behind in the all-ready selection fixture.
x,z,y=29028.65,-299344.75,62.72
yaw=math.atan2(51,35)
location=dict(p=[x,y,z],yaw=yaw,pitch=0,roll=0,speed=0,mode='walk',berth=dict(p=[28781,64,-299424],yaw=0))
hook=r"""
let savedTrailResolution=null;
window.trailLiveWarm=()=>{savedTrailResolution=cfg.groundResolution;cfg.groundResolution=12;};
window.trailLiveRestore=()=>{cfg.groundResolution=savedTrailResolution;return tick;};
window.trailLiveState=()=>({tick,mode,active,ready:groundReady(),pos:pos.slice(),park:park?.p?.slice(),supported:[...groundLeaves].filter(([key,m])=>m.size===120&&m.segments===24&&trailSupport120.get(m.x0/120)?.has(m.z0/120)).map(([k,m])=>({key:k,segments:m.segments})),canvas:[c.width,c.height],pending:pending.size,crashed,glError:gl.getError()});
"""
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
        page=browser.new_page(viewport={'width':240,'height':135})
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        source=(root/'dist/game.js').read_text().rsplit('})();',1)[0]+hook+'})();'
        page.route('**/dist/game.js',lambda r:r.fulfill(status=200,body=source,content_type='application/javascript'))
        saves={'flight.discovery.v2':{'campaign':{'index':0,'step':0,'active':False}},'sunward.location.v1':location,
               'flight.graphics.v2':{'preset':'Low','cfg':{'view':25,'quality':0,'density':1,'near':1,'far':.5,'cutoff':5000,'off':8500,'alt':1500,'resolution':65,'clouds':0,'adaptive':0,'groundDetail':0,'groundRange':350,'groundView':5,'groundPlants':1,'groundResolution':65,'groundClouds':0,'effects':0,'groundFps':60,'groundTextures':1}},
               'flight.sunward.guide':'off','flight.exp.preferences':{'sound':False,'weather':False,'day':False}}
        page.add_init_script(f"for(const [k,v] of Object.entries({json.dumps(saves)}))localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v));")
        try:
            page.goto(f'http://127.0.0.1:{server.server_port}/index.html',wait_until='domcontentloaded')
            page.wait_for_function('!!window.trailLiveWarm',timeout=30000,polling=250)
            page.evaluate('trailLiveWarm()');print('loaded',page.evaluate('trailLiveState()'),flush=True)
            page.locator('#start').click(force=True)
            page.wait_for_function("trailLiveState().active && trailLiveState().mode==='walk' && trailLiveState().ready && trailLiveState().supported.length>0",timeout=120000,polling=250)
            start=page.evaluate('trailLiveState()');print('ready',start,flush=True)
            page.keyboard.down('w')
            try:page.wait_for_function("(p)=>{const s=trailLiveState();return Math.hypot(s.pos[0]-p[0],s.pos[2]-p[2])>.6}",arg=start['pos'],timeout=60000,polling=250)
            finally:page.keyboard.up('w')
            t=page.evaluate('trailLiveRestore()')
            page.wait_for_function('(t)=>trailLiveState().tick>t && trailLiveState().canvas[0]>32',arg=t,timeout=60000,polling=250)
            end=page.evaluate('trailLiveState()')
            assert end['mode']=='walk' and end['park']==start['park'] and end['supported'] and end['ready'] and not end['glError'] and not end['crashed'] and not errors,(start,end,errors)
            print(json.dumps({'start':start,'end':end},indent=2))
        except Exception:
            print('failure',page.evaluate('window.trailLiveState?.()'),errors,flush=True);raise
        finally:browser.close()
finally:server.shutdown()
