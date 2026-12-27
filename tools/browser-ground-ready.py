"""Actual Low-detail saved landing exit at a 960 m grid corner.
SUNWARD_CHROME=/path/to/chromium python tools/browser-ground-ready.py --compare-base=2e3f8d1
"""
import argparse, json, math, os, shutil, subprocess, threading
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--compare-base');args=parser.parse_args()
# Real procedural grassland: dry, below 0.15m height variation in +/-18m.
x,z,h=-194892,-198732,72.82480286871204
location=dict(p=[x,h+3,z],yaw=0,pitch=0,roll=0,speed=0,mode='landed',exit=dict(x=x+12,z=z))
hook=r"""
let exitSavedResolution=null;
window.exitWarm=()=>{exitSavedResolution=[cfg.resolution,cfg.groundResolution];cfg.resolution=cfg.groundResolution=12;};
window.exitRestore=()=>{[cfg.resolution,cfg.groundResolution]=exitSavedResolution;return tick;};
window.exitState=()=>{
 const coverage=[];
 for(const dx of [-18,0,18])for(const dz of [-18,0,18]){
  let size=0;
  for(const S of [60,120,240,480,960,1920,3840,7680,15360])if(groundLeaves.has(Math.floor((pos[0]+dx)/S)+','+Math.floor((pos[2]+dz)/S)+','+S)){size=S;break;}
  coverage.push(size);
 }
 return {tick,mode,active,ready:groundReady(),coverage,pos:pos.slice(),park:park?.p?.slice(),notice:groundMessage,pending:pending.size,canvas:[c.width,c.height],crashed,glError:gl.getError()};
};
"""
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
        def run(label,source,expected):
            page=browser.new_page(viewport={'width':240,'height':135})
            errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            bundle=source.rsplit('})();',1)[0]+hook+'})();'
            page.route('**/dist/game.js',lambda r:r.fulfill(status=200,body=bundle,content_type='application/javascript'))
            saves={
             'flight.discovery.v2':{'campaign':{'index':0,'step':0,'active':False}},
             'sunward.location.v1':location,
             'flight.graphics.v2':{'preset':'Low','cfg':{'view':25,'quality':0,'density':1,'near':1,'far':.5,'cutoff':5000,'off':8500,'alt':1500,'resolution':65,'clouds':0,'adaptive':0,'groundDetail':0,'groundRange':350,'groundView':5,'groundPlants':1,'groundResolution':65,'groundClouds':0,'effects':0,'groundFps':60,'groundTextures':1}},
             'flight.sunward.guide':'off','flight.exp.preferences':{'sound':False,'weather':False,'day':False}
            }
            page.add_init_script(f"for(const [k,v] of Object.entries({json.dumps(saves)}))localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v));")
            try:
                page.goto(f'http://127.0.0.1:{server.server_port}/index.html',wait_until='domcontentloaded')
                page.wait_for_function('!!window.exitWarm',timeout=30000,polling=250)
                page.evaluate('exitWarm()')
                print(label,'loaded',page.evaluate('exitState()'),flush=True)
                page.locator('#start').click(force=True)
                if expected:
                    page.wait_for_function('exitState().active && exitState().ready',timeout=150000,polling=250)
                else:
                    page.wait_for_function('exitState().active && exitState().tick>=100 && exitState().coverage.every(v=>v>0)',timeout=150000,polling=250)
                before=page.evaluate('exitState()')
                assert before['mode']=='landed' and before['ready']==expected,before
                page.keyboard.press('e')
                if expected:
                    page.wait_for_function("exitState().mode==='walk'",timeout=60000,polling=250)
                    exited=page.evaluate('exitState()')
                    assert exited['park']==before['pos'],exited
                    page.keyboard.down('w')
                    try:page.wait_for_function("(p)=>{const s=exitState();return Math.hypot(s.pos[0]-p[0],s.pos[2]-p[2])>.6}",arg=exited['pos'],timeout=60000,polling=250)
                    finally:page.keyboard.up('w')
                    result=page.evaluate('exitState()')
                    warm_end=page.evaluate('exitRestore()')
                    page.wait_for_function('(t)=>exitState().tick>t && exitState().canvas[0]>32',arg=warm_end,timeout=60000,polling=250)
                    result=page.evaluate('exitState()')
                else:
                    page.wait_for_function("exitState().notice.includes('PREPARING HIGH DETAIL TERRAIN')",timeout=60000,polling=250)
                    exited=result=page.evaluate('exitState()')
                    assert result['mode']=='landed' and not result['ready'] and max(result['coverage'])>=240,result
                assert not errors and not any(s['crashed'] or s['glError'] for s in [before,exited,result]),(errors,before,exited,result)
                data={'before':before,'exit':exited,'result':result}
                print(label,json.dumps(data),flush=True);return data
            except Exception:
                print(label,'failure',page.evaluate('window.exitState?.()'),errors,flush=True);raise
            finally:page.close()
        report={}
        if args.compare_base:
            report['baseline']=run('baseline',subprocess.check_output(['git','show',args.compare_base+':dist/game.js'],cwd=root,text=True),False)
        report['current']=run('current',(root/'dist/game.js').read_text(),True)
        print(json.dumps(report,indent=2));browser.close()
finally:server.shutdown()
