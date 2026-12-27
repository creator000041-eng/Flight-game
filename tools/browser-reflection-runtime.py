"""Production WebGL reflection target sizing, selection and lifecycle test.

SUNWARD_CHROME=/path/to/chromium python tools/browser-reflection-runtime.py --compare-base=dea681f
Uses a temporary intercepted response, no shipped test mode.
"""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compare-base')
args=parser.parse_args()
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
server=ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**kw:Quiet(*a,directory=str(root),**kw))
threading.Thread(target=server.serve_forever,daemon=True).start()
bundle=(root/'dist/game.js').read_text()
base=subprocess.check_output(['git','show',args.compare_base+':dist/game.js'],cwd=root,text=True) if args.compare_base else None
hook=r"""
window.reflectionTestReady=()=>terrainMaterialsReady&&objectMaterialsReady&&equipmentMaterialsReady;
window.reflectionTest=()=>{
 const oldCfg=cfg,oldPhoto=photo,oldSwim=swim,oldFps=fps;
 const modern=typeof releasePlanarTarget==='function';
 let allocations=0,last=null,shapes=[];
 const original=gl.createFramebuffer.bind(gl);
 gl.createFramebuffer=()=>{allocations++;return original();};
 if(modern)releasePlanarTarget();
 for(let w=730;w<=830;w++){
  if(!ensurePlanarTarget(w,Math.round(w*9/16)))throw Error('FBO size sweep failed');
  if(planarTarget!==last){shapes.push([planarTarget.width,planarTarget.height]);last=planarTarget;}
 }
 const sweep={allocations,shapes,glError:gl.getError()};
 if(!ensurePlanarTarget(1920,1080))throw Error('HD FBO failed');
 const hd=[planarTarget.width,planarTarget.height];
 if(!ensurePlanarTarget(1080,1920))throw Error('portrait FBO failed');
 const portrait=[planarTarget.width,planarTarget.height];
 cfg={...presets.High,effects:2,quality:2,adaptive:0};photo=null;swim=false;fps=60;
 c.width=800;c.height=450;gl.viewport(0,0,800,450);gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
 gl.depthMask(true);gl.disable(gl.BLEND);
 const camera=[0,20,0],forward=[0,-.12,Math.sqrt(1-.12*.12)],right=[1,0,0],up=[0,forward[2],.12],fog=[.25,.35,.45];
 const m=mesh(new Float32Array([-15,2,70,.85,.2,.12,15,2,70,.85,.2,.12,0,36,70,.85,.2,.12]));
 m.x0=m.z0=0;m.size=120;m.maxY=36;m.reflectionSamples=[[0,0,65]];
 reflectionTerrain=[m];
 updatePlanarReflection(camera,forward,right,up,fog,800,450,10,.016);
 const info=Array.from(gl.getUniform(program,u.planarInfo)),obj=planarTarget;
 const draw={draws:planarView?.draws||0,info,error:gl.getError(),restored:gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&gl.getParameter(gl.CURRENT_PROGRAM)===program};
 if(!draw.draws||info[1]<=0||!draw.restored||draw.error)throw Error('reflection did not render '+JSON.stringify(draw));
 let lifecycle=null;
 if(modern){
  // A short dry view does not discard reusable allocation; switching the
  // graphics feature off must delete all three resources.
  reflectionTerrain=[];updatePlanarReflection(camera,forward,right,up,fog,800,450,10.1,.02);
  if(planarTarget!==obj||planarView!==null)throw Error('dry view changed FBO');
  cfg.effects=0;reflectionTerrain=[m];updatePlanarReflection(camera,forward,right,up,fog,800,450,10.2,.02);
  const released=!planarTarget&&!gl.isTexture(obj.texture)&&!gl.isFramebuffer(obj.frame)&&!gl.isRenderbuffer(obj.depth);
  cfg.effects=2;reflectionTerrain=[m];updatePlanarReflection(camera,forward,right,up,fog,800,450,10.3,.02);
  const resumed=!!planarView&&planarTarget!==obj&&planarView.draws===draw.draws;
  // Slow frames never render; expired cached reflection is cleared.
  reflectionTerrain=[m];updatePlanarReflection(camera,forward,right,up,fog,800,450,12,.2);
  const expired=!planarView&&Array.from(gl.getUniform(program,u.planarInfo))[1]===0;
  lifecycle={released,resumed,expired,error:gl.getError()};
  if(!released||!resumed||!expired||lifecycle.error)throw Error('lifecycle failed '+JSON.stringify(lifecycle));
  releasePlanarTarget();
 }
 gl.deleteBuffer(m.b);gl.createFramebuffer=original;
 cfg=oldCfg;photo=oldPhoto;swim=oldSwim;fps=oldFps;
 return {sweep,hd,portrait,draw,lifecycle};
};
"""
def run(browser,source):
    page=browser.new_page(viewport={'width':800,'height':450})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    script=source.rsplit('})();',1)[0]+hook+'})();'
    page.route('**/dist/game.js',lambda route:route.fulfill(status=200,body=script,content_type='application/javascript'))
    page.goto(f'http://127.0.0.1:{server.server_port}/index.html',wait_until='domcontentloaded')
    page.wait_for_function("typeof reflectionTestReady==='function'&&reflectionTestReady()",timeout=90000)
    report=page.evaluate('reflectionTest()')
    assert not errors,errors
    page.close()
    return report
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
        before=run(browser,base) if base else None
        after=run(browser,bundle)
        assert after['sweep']['allocations']==2 and after['hd']==[256,144] and after['portrait']==[144,256]
        assert after['lifecycle']['released'] and after['lifecycle']['resumed'] and after['lifecycle']['expired']
        if before: assert before['sweep']['allocations']>after['sweep']['allocations']*4 and before['draw']['draws']==after['draw']['draws']
        print(json.dumps({'before':before,'after':after},indent=2))
        browser.close()
finally:
    server.shutdown()
