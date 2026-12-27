"""Render actual model geometry through production WebGL and compare textures on/off.
Run from repo root with Python Playwright, Pillow and NumPy.
Set SUNWARD_CHROME for Chromium and SUNWARD_SHOTS for optional preview output.
Hooks exist only in this local intercepted test response, not the game.
"""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import base64,io,json,threading,os,shutil
from pathlib import Path
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),Quiet)
threading.Thread(target=server.serve_forever,daemon=True).start()
src=Path('dist/game.js').read_text()
hook="""
window.eqReady=()=>({equipmentMaterialsReady,objectMaterialsReady,terrainMaterialsReady,err:gl.getError()});
window.eqPreview=(kind,textured)=>{
 c.width=600;c.height=400;gl.viewport(0,0,600,400);gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);
 gl.clearColor(.25,.29,.32,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const u1=(k,v)=>gl.uniform1f(u[k],v),u3=(k,v)=>gl.uniform3fv(u[k],v);
 for(const [k,v] of Object.entries({aspect:1.5,focal:1.25,dayLight:1,solarPhase:.5,groundTextures:textured?2:0,groundPixels:400,landPass:0,groundMaterial:0,qualityFX:0,underSea:0,effectAlpha:1,sceneryReveal:1,worldTime:0,weatherHaze:0,cloudVeil:0,runwayLight:0,surfaceDetail:0,groundZoomFactor:1,lodFade:0,shipMode:1}))u1(k,v);
 u3('right',[1,0,0]);u3('up',[0,1,0]);u3('forward',[0,0,1]);u3('eye',[0,200,0]);u3('sunDir',[-.45,.82,.35]);u3('fog',[.55,.65,.7]);
 const th=.55,cs=Math.cos(th),sn=Math.sin(th);u3('shipR',[cs,0,-sn]);u3('shipU',[0,1,0]);u3('shipF',[sn,0,cs]);
 let m,offset;
 if(kind==='ship'){
  m=mesh(buildRelicShip('stock'));offset=[0,-1,28];u3('forward',[0,-.26,.966]);u3('up',[0,.966,.26]);offset[1]=-7.2;
 }else if(kind==='bike'){
  if(!bikeModel)buildBike();m=bikeWheel;offset=[0,0,1.5];u3('shipR',[.5,0,-.866]);u3('shipF',[.866,0,.5]);
 }else if(kind==='radio'){
  m=mesh(partGeometry('radio'));offset=[0,-.27,1.35];
 }else if(kind==='deer'){
  m=creatureMesh('deer',0);offset=[0,-.8,4.5];
 }else if(kind==='station'){
  const s=stations.mesa;m=mesh(makeStation(s,true));Object.assign(m,{local:true,x0:s.x,z0:s.z});u1('shipMode',0);
  currentCamera=[s.x+25,s.y+4,s.z+26];u3('eye',currentCamera);u3('forward',[0,0,1]);u3('up',[0,1,0]);
 }else throw Error(kind);
 if(offset)u3('shipOffset',offset);
 draw(m);const data=c.toDataURL();const err=gl.getError();
 if(['ship','radio','station'].includes(kind))gl.deleteBuffer(m.b);
 u1('shipMode',0);return {data,err};
};
"""
src=src.rsplit('})();',1)[0]+hook+'})();'
with sync_playwright() as p:
 br=p.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--no-sandbox'])
 page=br.new_page(viewport={'width':600,'height':400})
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.route('**/dist/game.js',lambda route:route.fulfill(status=200,body=src,content_type='application/javascript'))
 page.goto(f'http://127.0.0.1:{server.server_port}/index.html')
 page.wait_for_function('typeof eqReady==="function"&&eqReady().equipmentMaterialsReady&&eqReady().objectMaterialsReady&&eqReady().terrainMaterialsReady',timeout=120000)
 print('Production banks ready',page.evaluate('eqReady()'),flush=True)
 montage=Image.new('RGB',(1200,2000))
 for i,kind in enumerate(['ship','bike','radio','deer','station']):
  images=[]
  for j,enabled in enumerate([False,True]):
   r=page.evaluate('([k,e])=>eqPreview(k,e)',[kind,enabled])
   assert r['err']==0,(kind,r['err'])
   im=Image.open(io.BytesIO(base64.b64decode(r['data'].split(',',1)[1]))).convert('RGB')
   images.append(np.asarray(im,dtype=np.int16))
   montage.paste(im,(600*j,400*i))
  diff=np.abs(images[0]-images[1]).max(axis=2)
  changed=int((diff>=2).sum())
  print(kind,'changed pixels',changed,'max difference',int(diff.max()),flush=True)
  assert changed>=30,kind
 assert not errors,errors
 if os.getenv('SUNWARD_SHOTS'):
  destination=Path(os.environ['SUNWARD_SHOTS']);destination.mkdir(parents=True,exist_ok=True);montage.save(destination/'equipment-preview.png')
 # Normal entry point and keyboard movement, without any test mode in shipped code.
 page.locator('#start').click(force=True)
 page.keyboard.press('w')
 page.wait_for_timeout(1500)
 assert not errors,errors
 print('Normal launch / input: no page errors; WebGL',page.evaluate('eqReady()'),flush=True)
 br.close()
