"""Actual saved walking fixtures for two sloping settlement doorways.
SUNWARD_CHROME=/path/to/chromium python tools/browser-town-ramp.py [--expect-blocked]
No shipped test hooks; temporary browser storage only.
"""
import argparse,json,math,os,shutil,threading
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--expect-blocked',action='store_true')
parser.add_argument('--root',type=Path,default=root)
parser.add_argument('--lot',type=int,choices=[0,1],default=0)
parser.add_argument('--width',type=int,default=240)
parser.add_argument('--height',type=int,default=135)
args=parser.parse_args();root=args.root.resolve()
fixtures={
 0:(-180461.82694737613,-124630.17869244904,-1,1940.3009805567744),
 1:(-180385.4086836852,-124583.05116284268,1,1933.237010863167)}
x,front,side,h=fixtures[args.lot];z=front-side*3.6;yaw=0 if side==1 else math.pi
location=dict(p=[x,h+1.72,z],yaw=yaw,pitch=0,roll=0,speed=0,mode='walk',berth=dict(p=[x+21,h+3,z+22],yaw=0))
hook=r"""
let rampTestRes=null;
window.rampWarm=()=>{rampTestRes=cfg.groundResolution;cfg.groundResolution=12;};
window.rampRestore=()=>{cfg.groundResolution=rampTestRes;return tick;};
window.rampState=()=>{
 const s=townSite(townCandidate(-12,-8)),p=s.buildings[__LOT__],front=s.z+p.z-p.side*p.sz;
 return {tick,mode,active,ready:groundReady(),pos:pos.slice(),park:park?.p?.slice(),out:(front-pos[2])*p.side,floor:houseFloor(s,p),foot:footGround(pos[0],pos[2]),inside:houseAt(pos[0],pos[2])?.p.index??null,canvas:[c.width,c.height],crashed,glError:gl.getError()};
};
""".replace('__LOT__',str(args.lot))
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
        page=browser.new_page(viewport={'width':args.width,'height':args.height})
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        script=(root/'dist/game.js').read_text().rsplit('})();',1)[0]+hook+'})();'
        page.route('**/dist/game.js',lambda r:r.fulfill(status=200,body=script,content_type='application/javascript'))
        saves={'flight.expedition.progress.v1':{'claimed':{'-12,-8':True}},'flight.discovery.v2':{'campaign':{'index':0,'step':0,'active':False}},'sunward.location.v1':location,
               'flight.graphics.v2':{'preset':'Low','cfg':{'view':20,'quality':0,'density':0,'near':1,'far':.5,'cutoff':5000,'off':8500,'alt':1500,'resolution':65,'clouds':0,'adaptive':0,'groundDetail':0,'groundRange':350,'groundView':5,'groundPlants':1,'groundResolution':65,'groundClouds':0,'effects':0,'groundFps':60,'groundTextures':1}},
               'flight.sunward.guide':'off','flight.exp.preferences':{'sound':False,'weather':False,'day':False}}
        page.add_init_script(f"for(const [k,v] of Object.entries({json.dumps(saves)}))localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v));")
        try:
            page.goto(f'http://127.0.0.1:{server.server_port}/index.html',wait_until='domcontentloaded')
            page.wait_for_function('!!window.rampWarm',timeout=30000,polling=250)
            page.evaluate('rampWarm()');print('loaded',page.evaluate('rampState()'),flush=True);page.locator('#start').click(force=True)
            page.wait_for_function("rampState().active&&rampState().mode==='walk'&&rampState().ready",timeout=150000,polling=250)
            start=page.evaluate('rampState()');print('ready',start,flush=True)
            assert start['out']>3 and start['out']<4.5,start
            page.keyboard.down('w')
            try:page.wait_for_function("(t)=>rampState().out<-1||rampState().tick>t+90",arg=start['tick'],timeout=120000,polling=100)
            finally:page.keyboard.up('w')
            entered=page.evaluate('rampState()');print('entered',entered,flush=True)
            if args.expect_blocked:
                assert 1.9<entered['out']<2.25 and entered['inside'] is None,entered
                end=entered
            else:
                assert entered['out']<-1 and entered['inside']==args.lot and abs(entered['foot']-entered['floor'])<.01,entered
                page.keyboard.down('s')
                try:page.wait_for_function("(t)=>rampState().out>3||rampState().tick>t+90",arg=entered['tick'],timeout=120000,polling=100)
                finally:page.keyboard.up('s')
                t=page.evaluate('rampRestore()')
                page.wait_for_function("(t)=>rampState().tick>t&&rampState().canvas[0]>32",arg=t,timeout=60000,polling=250)
                end=page.evaluate('rampState()')
                assert end['out']>3 and end['inside'] is None,end
            assert start['park']==end['park'] and end['mode']=='walk' and end['ready'] and not end['crashed'] and not end['glError'] and not errors,(start,end,errors)
            print(json.dumps({'start':start,'entered':entered,'end':end},indent=2))
        except Exception:
            print('failure',page.evaluate('window.rampState?.()'),errors,flush=True);raise
        finally:browser.close()
finally:server.shutdown()
