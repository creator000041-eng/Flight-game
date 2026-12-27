"""Verify a parked aircraft outside a mission arrival radius, then real E/W input.
The test starts from a saved landed position on the actual Aspen trail.
No shipped test hooks or changes to gameplay.
"""
import json, math, os, shutil, threading
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
# Mission 7 / Glass freight, landing checkpoint. Put the ship on the
# native grade beyond the 110m arrival radius, with an ordinary planned
# exit 12m closer along the same clear trail segment.
sx,sy,sz=-180926,1918,-124604
a=(-28,-3,92);b=(-67,-5,132)
length=math.hypot(b[0]-a[0],b[2]-a[2])
def point(t,height):
    return [sx+a[0]+(b[0]-a[0])*t,sy+a[1]+(b[1]-a[1])*t+height,sz+a[2]+(b[2]-a[2])*t]
ship=point(.63,3);exit=point(.63-12/length,1.72)
yaw=math.atan2(a[0]-b[0],a[2]-b[2])
location=dict(p=ship,yaw=yaw,pitch=0,roll=0,speed=0,mode='landed',exit=dict(x=exit[0],z=exit[2]))
assert math.hypot(ship[0]-sx,ship[2]-sz)>110 and math.hypot(exit[0]-sx,exit[2]-sz)>110
hook=r"""
window.footArrivalWarm=()=>{cfg.resolution=cfg.groundResolution=12;};
window.footArrivalState=()=>({mode,active,ready:groundReady(),pos:pos.slice(),park:park?.p?.slice(),index:routeState.index,step:routeState.step,job:operation()?.type,loose:routeState.loose,range:Math.hypot(pos[0]-stations.aspen.x,pos[2]-stations.aspen.z),hud:document.querySelector('#missionText')?.textContent,crashed,glError:gl.getError()});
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
        bundle=(root/'dist/game.js').read_text().rsplit('})();',1)[0]+hook+'})();'
        page.route('**/dist/game.js',lambda r:r.fulfill(status=200,body=bundle,content_type='application/javascript'))
        saves={
         'flight.discovery.v2':{'campaign':{'index':6,'step':1,'active':True}},
         'sunward.location.v1':location,
         'flight.graphics.v2':{'preset':'Low','cfg':{'view':25,'quality':0,'density':1,'near':1,'far':.5,'cutoff':5000,'off':8500,'alt':1500,'resolution':65,'clouds':0,'adaptive':0,'groundDetail':0,'groundRange':350,'groundView':8,'groundPlants':1,'groundResolution':65,'groundClouds':0,'effects':0,'groundFps':60,'groundTextures':1}},
         'flight.sunward.guide':'off',
         'flight.exp.preferences':{'sound':False,'weather':False,'day':False}
        }
        page.add_init_script(f"for (const [k,v] of Object.entries({json.dumps(saves)}))localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v));")
        page.goto(f'http://127.0.0.1:{server.server_port}/index.html',wait_until='domcontentloaded')
        page.wait_for_function('!!window.footArrivalWarm',timeout=30000,polling=250)
        page.evaluate('footArrivalWarm()')
        print('Loaded',page.evaluate('footArrivalState()'),flush=True)
        page.locator('#start').click(force=True)
        print('Started',page.evaluate('window.footArrivalState?.()'),flush=True)
        try:page.wait_for_function('window.footArrivalState?.().active && footArrivalState().ready',timeout=150000,polling=250)
        except Exception:
            print('Readiness failure',page.evaluate('window.footArrivalState?.()'),errors,flush=True);raise
        landed=page.evaluate('footArrivalState()')
        assert landed['mode']=='landed' and landed['step']==1 and landed['range']>110,landed
        page.keyboard.press('e')
        page.wait_for_function("footArrivalState().mode==='walk'",timeout=90000,polling=250)
        exited=page.evaluate('footArrivalState()')
        print('Exited',exited,flush=True)
        assert exited['step']==1 and exited['range']>110 and exited['park']==landed['pos'],exited
        page.keyboard.down('w')
        try:
            page.wait_for_function("footArrivalState().index===6 && footArrivalState().step===2",timeout=150000,polling=250)
        except Exception:
            print('Walking failure',page.evaluate('window.footArrivalState?.()'),errors,flush=True);raise
        finally:page.keyboard.up('w')
        walked=page.evaluate('footArrivalState()')
        checkpoint=page.evaluate("JSON.parse(localStorage.getItem('flight.discovery.v2')).campaign")
        assert walked['range']<110 and walked['mode']=='walk' and walked['park']==landed['pos'] and checkpoint['step']==2 and checkpoint['index']==6,walked
        assert not errors and not any(v['crashed'] or v['glError'] for v in [landed,exited,walked]),(errors,landed,exited,walked)
        print(json.dumps({'landed':landed,'exited':exited,'walked':walked,'saved':checkpoint},indent=2))
        browser.close()
finally:server.shutdown()
