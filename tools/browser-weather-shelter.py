"""Actual native WebGL weather, workshop roof gaps and on-room exterior visibility.
Run with SUNWARD_CHROME=/path/to/chrome python tools/browser-weather-shelter.py.
The base option enables an explicit regression reproduction using prior code.
"""
import argparse, json, os, shutil, subprocess, threading
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compare-base')
args=parser.parse_args()
old=''
if args.compare_base:
    s=subprocess.check_output(['git','show',args.compare_base+':src/render/weather-particles.js'],cwd=root,text=True)
    old=s[s.index('function weatherShelters('):s.index('function weatherSheltered(')].replace('function weatherShelters(','function oldShelters(')
    old+=s[s.index('function advanceWeatherParticles('):s.index('// One brief,')].replace('function advanceWeatherParticles(','function oldAdvance(')
hook=r"""
__OLD__
window.weatherAuditReady=()=>objectMaterialsReady&&equipmentMaterialsReady&&terrainMaterialsReady;
window.weatherAudit=()=>{
 mode='walk';swim=null;photo=null;active=false;expWeather=true;worldLight=1;cfg={...presets.High,adaptive:0};
 windX=windZ=0;weatherClock=0;
 const workshopSite=townSite(townCandidate(3,-4)),lumen=townSite(townCandidate(0,0));
 if(!workshopSite||!workshop(workshopSite)||!lumen)throw Error('native fixture missing');
 const panels=[];
 // Independently inspect the actual emitted sheet boxes, not the weather definition.
 shedParts((x,y,z,w,h,d)=>{if(y===4.3)panels.push({x:workshopSite.x+x,z:workshopSite.z+z,w,d,top:workshopSite.y+y+h,bottom:workshopSite.y-2})});
 if(panels.length!==8)throw Error('shed geometry differs');
 const tall=lumen.buildings.find(p=>p.storeys===2),short=lumen.buildings.find(p=>p.storeys===1);
 const station=stations.pass;
 const fixtures=[
  {name:'workshop',camera:[workshopSite.x,workshopSite.y+2,workshopSite.z-3],roof:panels},
  {name:'house-ground',camera:[lumen.x+tall.x,tall.floor+1.72,lumen.z+tall.z],roof:[{x:lumen.x+tall.x,z:lumen.z+tall.z,w:tall.sx,d:tall.sz,top:tall.floor+tall.h,bottom:tall.floor-1}]},
  {name:'house-upper',camera:[lumen.x+tall.x,tall.floor+deckRise+1.72,lumen.z+tall.z],roof:[{x:lumen.x+tall.x,z:lumen.z+tall.z,w:tall.sx,d:tall.sz,top:tall.floor+tall.h,bottom:tall.floor-1}]},
  {name:'house-single',camera:[lumen.x+short.x,short.floor+1.72,lumen.z+short.z],roof:[{x:lumen.x+short.x,z:lumen.z+short.z,w:short.sx,d:short.sz,top:short.floor+short.h,bottom:short.floor-1}]},
  {name:'station-canopy',camera:[station.x+28,station.y+2,station.z+40],roof:[{x:station.x+28,z:station.z+41,w:7.6,d:4.6,top:station.y+5.28,bottom:station.y-1}]},
 ];
 const results=[];
 let calls=0,verts=0;
 const originalDraw=gl.drawArrays.bind(gl);
 gl.drawArrays=function(primitive,first,n){if(primitive===gl.LINES||primitive===gl.POINTS){calls++;verts+=n;}return originalDraw(primitive,first,n);};
 c.width=240;c.height=135;gl.viewport(0,0,c.width,c.height);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(program);
 gl.enableVertexAttribArray(pa);gl.enableVertexAttribArray(ca);
 gl.clearColor(.10,.18,.27,1);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);viewFocal=1.25;
 for(const q of fixtures){
  const camera=q.camera;pos=camera.slice();currentCamera=camera;
  const f=[0,0,1],r=[1,0,0],up=[0,1,0],roof=weatherShelters(camera,30);
  if(!weatherSheltered(roof,...(q.name==='workshop'?[workshopSite.x,workshopSite.y+2,workshopSite.z]:camera)))throw Error('missing native roof '+q.name);
  if(q.name==='workshop'){
   for(const [x,z] of [[1.78,0],[.89,3]])if(weatherSheltered(roof,workshopSite.x+x,workshopSite.y+2,workshopSite.z+z))throw Error('roof gap suppressed');
  }
  for(const kind of ['Rain','Snow','Sandstorm']){
   const rain=kind==='Rain';
   let leaks=0,visible=0,baseLeaks=0,baseVisible=0,rendered=0;
   function check(n,test){let inside=0;for(let i=0;i<n;i++){
     const a=i*8,p=[camera[0]+weatherVertices[a],camera[1]+weatherVertices[a+1],camera[2]+weatherVertices[a+2]];
     // Small floating-point conversion differences on exact panel edges do not count.
     if(test.some(s=>Math.abs(p[0]-s.x)<s.w-1e-5&&Math.abs(p[2]-s.z)<s.d-1e-5&&p[1]<s.top-1e-5&&p[1]>s.bottom+1e-5))inside++;
   }return inside;}
   if(typeof oldShelters==='function'){
    clearWeatherParticles();weatherParticleSeed=28719;
    const old=oldShelters(camera,30);
    for(let i=0;i<120;i++){let n=oldAdvance(camera,f,.05,512,24,kind,[0,0],old,1);baseLeaks+=check(n,q.roof);baseVisible+=n;}
   }
   clearWeatherParticles();weatherParticleSeed=28719;
   for(let i=0;i<120;i++){let n=advanceWeatherParticles(camera,f,.05,512,24,kind,[0,0],roof,1);leaks+=check(n,q.roof);visible+=n;}
   if(leaks||visible<1000)throw Error(JSON.stringify({q:q.name,kind,leaks,visible}));
   // The actual weather pass uploads and submits world particles to WebGL.
   worldWeather={kind,strength:1,storm:0};gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   calls=verts=0;drawWorldWeather(0,f,r,up);const error=gl.getError();
   const pixels=new Uint8Array(c.width*c.height*4);gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   for(let i=0;i<pixels.length;i+=4)if(pixels[i]!==26||pixels[i+1]!==46||pixels[i+2]!==69)rendered++;
   if(error||particleFailed||calls!==1||verts<=0||rendered===0)throw Error(JSON.stringify({q:q.name,kind,error,calls,verts,rendered}));
   results.push({fixture:q.name,kind,baseLeaks,baseVisible,leaks,visible,actualDraws:calls,actualVertices:verts,rendered});
  }
 }
 const benchmark=[];
 if(typeof oldShelters==='function'){
  for(const q of [fixtures[0],fixtures[1],fixtures[4],{name:'open',camera:[workshopSite.x,workshopSite.y+2,workshopSite.z+220]}]){
   const camera=q.camera,f=[0,0,1];
   function batch(old,frames){
    clearWeatherParticles();weatherParticleSeed=28719;
    const start=performance.now();
    let n=0;
    for(let i=0;i<frames;i++){
     const roofs=(old?oldShelters:weatherShelters)(camera,30);
     n+=(old?oldAdvance:advanceWeatherParticles)(camera,f,.05,512,24,'Rain',[0,0],roofs,1);
    }return [performance.now()-start,n];
   }
   batch(true,100);batch(false,100);
   const before=[],after=[];
   for(let j=0;j<7;j++){
    let a,b;if(j%2){b=batch(false,240);a=batch(true,240)}else{a=batch(true,240);b=batch(false,240)}
    before.push(a[0]);after.push(b[0]);
   }
   const median=a=>a.sort((a,b)=>a-b)[3];
   benchmark.push({fixture:q.name,frames:240,medianMs:[median(before),median(after)]});
  }
 }
 gl.drawArrays=originalDraw;
 return {workshop:workshopSite.id,panels:panels.length,results,benchmark};
};
""".replace('__OLD__',old)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
        page=browser.new_page(viewport={'width':320,'height':180})
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        bundle=(root/'dist/game.js').read_text().rsplit('})();',1)[0]+hook+'})();'
        page.route('**/dist/game.js',lambda r:r.fulfill(status=200,body=bundle,content_type='application/javascript'))
        page.goto(f'http://127.0.0.1:{server.server_port}/index.html',wait_until='domcontentloaded')
        page.wait_for_function('window.weatherAuditReady?.()',timeout=90000)
        result=page.evaluate('weatherAudit()')
        assert not errors,errors
        if args.compare_base:
            assert sum(r['baseLeaks'] for r in result['results'] if r['fixture']=='workshop')>0
        print(json.dumps(result,indent=2));browser.close()
finally:server.shutdown()
