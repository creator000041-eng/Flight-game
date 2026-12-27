"""Actual Lumen low-altitude landing obstacle observation.
SUNWARD_CHROME=/path/to/chromium python tools/browser-landing-obstacle.py --expect unsafe
Use --expect safe after fixing the known approach defect. Default observes.
Temporary test storage and an intercepted observation hook only.
"""
import argparse,json,math,os,shutil,threading
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--expect',choices=['observe','unsafe','safe'],default='observe')
args=parser.parse_args()
location=dict(p=[7909,212,7967],yaw=math.pi/2,pitch=0,roll=0,speed=155,mode='flight',wind=[0,0,0,0])
hook=r"""
let observed=[],requestResult=null;
window.obstacleWarm=()=>{cfg.resolution=cfg.groundResolution=12;};
window.obstacleState=()=>({tick,mode,active,pos:pos.slice(),speed,pitch,notice:groundMessage,crashed,landing:landing?{x:landing.x,z:landing.z,brakeLift:landing.brakeLift,t:landing.t}:null,observed,requestResult,glError:gl.getError()});
// The baseline fixture is less than a quarter second from a house.
// Capture the actual keyboard request synchronously and stop the *test*
// after a refusal, before ordinary flight continues into the house.
const requestLanding=landRequest;
landRequest=()=>{
 const before={pos:pos.slice(),speed,pitch,roll,yaw,mode,active,crashed};
 const start=performance.now();requestLanding();
 requestResult={before,after:{pos:pos.slice(),speed,pitch,roll,yaw,mode,active,crashed},notice:groundMessage,ms:performance.now()-start};
 if(mode==='flight'&&groundMessage.includes('OBSTACLE IN LANDING PATH'))active=false;
};
const probe=()=>{
 if(mode==='landing'&&townObstacle(pos[0],pos[2],pos[1],5)&&observed.length<50)observed.push({tick,pos:pos.slice(),brake:landing.t,solid:townObstacle(pos[0],pos[2],pos[1],0)});
 requestAnimationFrame(probe);
};
requestAnimationFrame(probe);
"""
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
  page=b.new_page(viewport={'width':160,'height':90})
  source=(root/'dist/game.js').read_text().rsplit('})();',1)[0]+hook+'})();'
  page.route('**/dist/game.js',lambda r:r.fulfill(status=200,body=source,content_type='application/javascript'))
  saves={'flight.expedition.progress.v1':{'engine':5,'steer':5,'unlimited':True},'flight.discovery.v2':{'campaign':{'index':0,'step':0,'active':False}},'sunward.location.v1':location,
  'flight.graphics.v2':{'preset':'Low','cfg':{'view':20,'quality':0,'density':0,'near':1,'far':.48,'cutoff':5000,'off':8500,'alt':1500,'resolution':65,'clouds':0,'adaptive':0,'groundDetail':0,'groundRange':350,'groundView':5,'groundPlants':1,'groundResolution':65,'groundClouds':0,'effects':0,'groundFps':60,'groundTextures':1}},'flight.sunward.guide':'off','flight.exp.preferences':{'sound':False,'weather':False,'day':False}}
  page.add_init_script(f"for(const [k,v] of Object.entries({json.dumps(saves)}))localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v));")
  page.goto(f'http://127.0.0.1:{server.server_port}/index.html',wait_until='domcontentloaded')
  page.wait_for_function('!!window.obstacleWarm',timeout=30000)
  page.evaluate('obstacleWarm()');print('loaded',page.evaluate('obstacleState()'),flush=True)
  page.locator('#start').click(force=True); page.keyboard.press('l')
  page.wait_for_function("(()=>{const s=obstacleState();return s.observed.some(h=>h.solid)||s.mode==='landed'||s.crashed||s.notice.includes('PULL UP')||s.notice.includes('OBSTACLE')})()",timeout=90000,polling=100)
  result=page.evaluate('obstacleState()')
  print(json.dumps(result,indent=2))
  unsafe=any(hit['solid'] for hit in result['observed'])
  rejected=result['mode']=='flight' and ('PULL UP' in result['notice'] or 'OBSTACLE' in result['notice'])
  if args.expect=='unsafe':assert unsafe and result['mode']=='landing' and not result['crashed'],result
  if args.expect=='safe':
   assert not result['observed'] and not result['crashed'] and (rejected or result['mode']=='landed'),result
   if rejected:
    request=result['requestResult']
    assert request and request['before']==request['after'] and 'OBSTACLE IN LANDING PATH' in request['notice'],result
  assert not result['glError'],result
  b.close()
finally:server.shutdown()
