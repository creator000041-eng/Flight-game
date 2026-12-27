"""Paired production-browser station collision and trail query benchmark.
SUNWARD_CHROME=/path/to/chromium python tools/browser-station-collision.py --compare-base=012b48e
No production test mode. Measures isolated CPU query batches, not FPS.
"""
import argparse, hashlib, json, os, shutil, subprocess, threading
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser(description=__doc__);parser.add_argument("--compare-base");args=parser.parse_args()
hook=r"""
window.stationMotionTest=()=>{
 const points=[];
 for(const s of stationList)if(s.trail)for(let j=1;j<s.trail.length;j++){
  const a=s.trail[j-1],b=s.trail[j],dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz),n=Math.ceil(len/.18);
  for(let k=0;k<=n;k++){const t=k/n,x=a[0]+dx*t,z=a[2]+dz*t;points.push([s,x,z,dx/len,dz/len]);}
 }
 routeState.index=30;routeState.step=2;
 function run(output){
  let count=0;
  for(let i=0;i<points.length;i++){
   const [s,x,z,dx,dz]=points[i];
   const a=stationBlocked(s.x+x,s.z+z),b=stationBlocked(s.x+x+dx*.65,s.z+z+dz*.65),v=trailProfile(s,x,z);
   count+=Number(a)+Number(b)+v.leg+v.distance+v.y;
   if(output)output.push(+a,+b,v.distance,v.y,v.leg);
  }
  return count;
 }
 const trace=[];run(trace);run();run();
 const times=[];let checksum=0;
 for(let i=0;i<9;i++){const t=performance.now();checksum+=run();times.push(performance.now()-t);}
 times.sort((a,b)=>a-b);
 return {points:points.length,trace:JSON.stringify(trace),median:times[4],times,checksum};
};
"""
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv("SUNWARD_CHROME") or shutil.which("chromium"),args=["--enable-unsafe-swiftshader","--use-angle=swiftshader","--disable-dev-shm-usage"])
        def run(src):
            page=browser.new_page(viewport={"width":240,"height":135});errors=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            bundle=src.rsplit("})();",1)[0]+hook+"})();"
            page.route("**/dist/game.js",lambda route:route.fulfill(status=200,body=bundle,content_type="application/javascript"))
            page.goto(f"http://127.0.0.1:{server.server_port}/index.html",wait_until="domcontentloaded")
            page.wait_for_function("typeof stationMotionTest==='function'",timeout=90000)
            result=page.evaluate("stationMotionTest()")
            assert not errors,errors
            page.close();return result
        current=(root/"dist/game.js").read_text()
        a=run(current)
        if args.compare_base:
            b=run(subprocess.check_output(["git","show",args.compare_base+":dist/game.js"],cwd=root,text=True))
            assert a["points"]==b["points"] and a["trace"]==b["trace"] and a["checksum"]==b["checksum"]
            b["sha"]=hashlib.sha256(b.pop("trace").encode()).hexdigest()
            print("Before:",json.dumps(b))
        a["sha"]=hashlib.sha256(a.pop("trace").encode()).hexdigest()
        print("After:",json.dumps(a));browser.close()
finally:server.shutdown()
