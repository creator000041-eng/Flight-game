"""Actual saved on-foot location, urgent relic discovery and F-key salvage.
SUNWARD_CHROME=/path/to/chromium python tools/browser-relic-loot.py
Uses only temporary browser storage and a non-shipped observation hook.
"""
import json, os, shutil, threading
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
x,z,h=-88463.84519697198,101638.6592447673,133.85791799081707
location=dict(p=[x,h+1.72,z],yaw=0,pitch=0,roll=0,speed=0,mode='walk',berth=dict(p=[x+25,h+3,z],yaw=0))
hook=r"""
let savedRelicResolution=null;
window.relicLootWarm=()=>{savedRelicResolution=cfg.groundResolution;cfg.groundResolution=12;};
window.relicLootRestore=()=>{cfg.groundResolution=savedRelicResolution;return tick;};
window.relicLootState=()=>({
 tick,mode,active,ready:groundReady(),pos:pos.slice(),park:park?.p?.slice(),nearest:nearestRelic(),urgent:siteSurveyStats.urgent,
 queue:relicQueue.length,pending:siteSurveyPending?.kind==='relic',owned:!!progress.cosmetics.oasis,skin:progress.skin,
 record:expedition.sites['relic:-8,8']||null,motion:cacheMotion?.t??null,canvas:[c.width,c.height],crashed,glError:gl.getError()
});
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
        script=(root/'dist/game.js').read_text().rsplit('})();',1)[0]+hook+'})();'
        page.route('**/dist/game.js',lambda r:r.fulfill(status=200,body=script,content_type='application/javascript'))
        saves={'flight.expedition.progress.v1':{'engine':5,'steer':5,'unlimited':True,'cosmetics':{},'skin':'stock'},
               'flight.discovery.v2':{'campaign':{'index':0,'step':0,'active':False}},'sunward.location.v1':location,
               'flight.graphics.v2':{'preset':'Low','cfg':{'view':20,'quality':0,'density':0,'near':1,'far':.5,'cutoff':5000,'off':8500,'alt':1500,'resolution':65,'clouds':0,'adaptive':0,'groundDetail':0,'groundRange':350,'groundView':5,'groundPlants':1,'groundResolution':65,'groundClouds':0,'effects':0,'groundFps':60,'groundTextures':1}},
               'flight.sunward.guide':'off','flight.exp.preferences':{'sound':False,'weather':False,'day':False}}
        page.add_init_script(f"for(const [k,v] of Object.entries({json.dumps(saves)}))localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v));")
        try:
            page.goto(f'http://127.0.0.1:{server.server_port}/index.html',wait_until='domcontentloaded')
            page.wait_for_function('!!window.relicLootWarm',timeout=30000,polling=250)
            page.evaluate('relicLootWarm()')
            page.locator('#start').click(force=True)
            page.wait_for_function("(()=>{const s=relicLootState();return s.active&&s.mode==='walk'&&s.ready&&s.nearest?.r.id==='-8,8'&&s.nearest.d<=3.5})()",timeout=150000,polling=250)
            start=page.evaluate('relicLootState()');print('ready',start,flush=True)
            assert not start['owned'] and start['urgent']>0 and start['nearest']['r']['type']=='oasis',start
            page.keyboard.press('f')
            page.wait_for_function("relicLootState().owned",timeout=90000,polling=250)
            t=page.evaluate('relicLootRestore()')
            page.wait_for_function("(t)=>relicLootState().tick>t&&relicLootState().canvas[0]>32",arg=t,timeout=60000,polling=250)
            end=page.evaluate('relicLootState()')
            saved=page.evaluate("JSON.parse(localStorage.getItem('flight.expedition.progress.v1'))")
            assert end['skin']=='oasis' and end['record']['looted'] and saved['cosmetics']['oasis'] and saved['skin']=='oasis' and end['park']==start['park'] and end['ready'] and not end['crashed'] and not end['glError'] and not errors,(start,end,saved,errors)
            print(json.dumps({'start':start,'end':end,'savedSkin':saved['skin']},indent=2))
        except Exception:
            print('failure',page.evaluate('window.relicLootState?.()'),errors,flush=True);raise
        finally:browser.close()
finally:server.shutdown()
