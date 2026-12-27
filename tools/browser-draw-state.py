"""Compare exact main-render tile uniform state and WebGL pixels before/after.
Also benchmark actual generated per-tile near-collider selection.
SUNWARD_CHROME=/path/to/chromium python tools/browser-draw-state.py --compare-base=a6b1d44
"""
import argparse, json, os, shutil, subprocess, threading
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compare-base',default='a6b1d44')
args=parser.parse_args()
old=subprocess.check_output(['git','show',args.compare_base+':src/core/vectors.js'],cwd=root,text=True)
old=old[old.index('function draw('):old.index('// Settlement surface materials:')].replace('function draw(','function oldDraw(')
hook=r"""
__OLD__
window.drawStateReady=()=>terrainMaterialsReady&&objectMaterialsReady&&equipmentMaterialsReady;
window.drawStateTest=()=>{
 active=false;photo=null;swim=null;landing=null;mode='walk';riding=false;
 cfg={...presets.High,quality:2,density:3,groundPlants:3,groundTextures:3,groundDetail:2,adaptive:0};worldLight=1;
 const groups=[];
 // Same native tile fixtures as the CPU index test, including dense
 // coarse tiles, a sparse biome and negative coordinates.
 for(const [x,z,S] of [[7200,8400,60],[7200,8400,120],[7200,8400,240],[7200,8400,480],[-133800,44500,120],[160000,80000,240],[3650,-19500,480]]){
  const tx=Math.floor(x/S),tz=Math.floor(z/S),fixtures=[];
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
   const tile={x:tx+i,z:tz+j,size:S,segments:12},raw=buildTerrain(tile.x,tile.z,12,S);
   const g=groundTile(tile,{x0:raw.x0,z0:raw.z0,size:S,segments:12,heights:Float32Array.from({length:169},(_,i)=>raw.vertices[i*6+1])});
   fixtures.push({raw,g,x0:raw.x0,z0:raw.z0,colliders:g.colliders});
  }
  groups.push({x,z,S,fixtures});
 }
 const queries=[];for(const g of groups)for(let i=0;i<240;i++){
  const x=g.x+Math.sin(i*.03)*g.S*.92,z=g.z+Math.cos(i*.047)*g.S*.92,r=[35,35,35,40,55,80][i%6];
  for(const t of g.fixtures)if(Math.hypot(t.x0+g.S*.5-x,t.z0+g.S*.5-z)<g.S*.5+r+5)queries.push([t.colliders,x,z,r]);
 }
 function oldNear(list,x,z,r,out){for(const p of list)if(Math.abs(p.x-x)<r&&Math.abs(p.z-z)<r)out.push(p)}
 let selected=0;
 for(const q of queries){const a=[],b=[];oldNear(...q,a);appendNearGroundColliders(...q,b);if(a.length!==b.length||a.some((p,i)=>p!==b[i]))throw Error('index changed collider order');selected+=b.length;}
 function scan(fn,reps){const out=[];let n=0,sum=0;const start=performance.now();for(let j=0;j<reps;j++)for(const q of queries){out.length=0;fn(...q,out);n+=out.length;if(out.length)sum+=out[0].x+out.at(-1).z;}return {ms:performance.now()-start,n,sum}}
 scan(oldNear,4);scan(appendNearGroundColliders,4);
 const a=[],b=[];
 for(let i=0;i<9;i++){let v,w;if(i%2){w=scan(appendNearGroundColliders,25);v=scan(oldNear,25)}else{v=scan(oldNear,25);w=scan(appendNearGroundColliders,25)}if(v.n!==w.n||v.sum!==w.sum)throw Error('paired index checksum');a.push(v.ms);b.push(w.ms);}
 const median=xs=>xs.sort((a,b)=>a-b)[4];
 const tiles=groups[0].fixtures.map(({raw,g})=>({land:uploadTerrain(raw),scenery:uploadScene(g)}));
 let origin=0,offset=0,modeWrites=0,drawCalls=0,lastOrigin=null,lastOffset=null,lastMode=null;
 const originals={uniform3f:gl.uniform3f.bind(gl),uniform1f:gl.uniform1f.bind(gl),drawArrays:gl.drawArrays.bind(gl),drawElements:gl.drawElements.bind(gl)};
 gl.uniform3f=function(loc,...v){if(loc===u.tileOrigin){origin++;lastOrigin=v;}if(loc===u.tileOffset){offset++;lastOffset=v;}return originals.uniform3f(loc,...v)};
 gl.uniform1f=function(loc,v){if(loc===u.tileMode){modeWrites++;lastMode=v;}return originals.uniform1f(loc,v)};
 for(const k of ['drawArrays','drawElements'])gl[k]=function(...v){drawCalls++;return originals[k](...v)};
 // Explicit nonlocal and local native meshes plus repeated rigid draw
 // ranges as used by wildlife, equipment and ship effects.
 const x=7200,z=8400,y=height(x,z);
 const global=mesh([x-2,y+1,z+9,1,.4,.2,x+2,y+1,z+9,1,.4,.2,x,y+5,z+9,1,.4,.2]);
 const local=mesh([-2,1,0,0,.7,.8,2,1,0,0,.7,.8,0,5,0,0,.7,.8]);local.x0=x;local.z0=z+15;local.local=true;
 // Note the local triangle's absolute Y is deliberately camera-relative
 // test data for rigid-transform mode; terrain and trees use world Y.
 const rigid=mesh(buildRelicShip('stock'));
 const cachedDraw=draw;
 const frames=[];
 for(let j=0;j<6;j++)frames.push({width:j%2?240:126,height:j%2?135:224,camera:[x+Math.sin(j*.6)*4,y+4+j*.7,z+Math.cos(j*.6)*4],yaw:j*.63,pitch:-.14});
 function run(fn,useCache){
  const exact=[];draw=function(m,first=0,count=m.n){fn(m,first,count);if(count)exact.push([lastOrigin,lastOffset,lastMode]);};
  if(useCache){drawOriginX=drawOriginZ=drawOffsetX=drawOffsetY=drawOffsetZ=NaN;drawTileMode=-1;}
  origin=offset=modeWrites=drawCalls=0;
  const outputs=[],records=[];
  for(const frame of frames){
   const {width:w,height:h,camera,yaw,pitch}=frame;
   c.width=w;c.height=h;gl.viewport(0,0,w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(program);
   gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.clearColor(.12,.25,.4,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   const f=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],r=[Math.cos(yaw),0,-Math.sin(yaw)],up=cross(f,r);
   viewFocal=1.25;currentCamera=camera;drawSky(camera,f,r,up,[.12,.25,.4],w/h,5);
   gl.uniform3fv(u.eye,camera);gl.uniform3fv(u.forward,f);gl.uniform3fv(u.right,r);gl.uniform3fv(u.up,up);gl.uniform3fv(u.fog,[.12,.25,.4]);gl.uniform3fv(u.sunDir,[.3,.8,.2]);
   gl.uniform1f(u.aspect,w/h);gl.uniform1f(u.focal,viewFocal);gl.uniform1f(u.groundPixels,h);
   for(const [k,v] of Object.entries({sceneryReveal:1,effectAlpha:1,lodFade:0,landPass:0,dayLight:1,solarPhase:.5,worldTime:5,cloudShade:0,weatherHaze:0,groundZoomFactor:1,groundTextures:3,groundMaterial:1,underSea:0,qualityFX:2,surfaceDetail:1,cloudVeil:0,shipMode:0}))gl.uniform1f(u[k],v);
   for(const t of tiles){gl.uniform1f(u.landPass,1);draw(t.land);gl.uniform1f(u.landPass,0);draw(t.scenery);}
   draw(global);draw(global);draw(local);
   // Different shader uses the same attributes, but not the main tile uniforms.
   const particle=new Float32Array([2,0,8,.16,1,1,1,1]);
   drawParticleBatch(particle,1,f,r,up,gl.POINTS,false);
   draw(local);draw(global);
   gl.uniform3fv(u.shipR,[1,0,0]);gl.uniform3fv(u.shipU,[0,1,0]);gl.uniform3fv(u.shipF,[0,0,1]);gl.uniform1f(u.shipMode,1);
   for(let i=0;i<18;i++){gl.uniform3fv(u.shipOffset,[i*2-17,3,35+i*.4]);draw(rigid);}
   gl.uniform1f(u.shipMode,0);draw(global,0,0);draw(global);
   const pixels=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   outputs.push(pixels);records.push([Array.from(gl.getUniform(program,u.tileOrigin)),Array.from(gl.getUniform(program,u.tileOffset)),gl.getUniform(program,u.tileMode),gl.getError()]);
  }
  return {outputs,records,exact,counts:[origin,offset,modeWrites,drawCalls]};
 }
 const before=run(oldDraw,false),after=run(cachedDraw,true);
 let pixels=0;
 for(let i=0;i<frames.length;i++){
  if(JSON.stringify(before.records[i])!==JSON.stringify(after.records[i])||after.records[i][3])throw Error('uniform/GL state differs');
  const a=before.outputs[i],b=after.outputs[i];for(let j=0;j<a.length;j++)if(a[j]!==b[j])pixels++;
 }
 if(JSON.stringify(before.exact)!==JSON.stringify(after.exact))throw Error("main per-draw tile uniforms differ");
 if(pixels||before.counts[3]!==after.counts[3]||after.counts[2]>=before.counts[2])throw Error(JSON.stringify({pixels,before:before.counts,after:after.counts}));
 for(const [k,v] of Object.entries(originals))gl[k]=v;
 return {colliderQueries:queries.length,selected,scanMedianMs:[median(a),median(b)],scanReps:25,frames:frames.length,uniformBefore:before.counts,uniformAfter:after.counts,comparedMainDraws:after.exact.length,changedPixelChannels:pixels,errors:after.records.map(r=>r[3])};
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
        page.wait_for_function('window.drawStateReady?.()',timeout=90000)
        result=page.evaluate('drawStateTest()');assert not errors,errors
        print(json.dumps(result,indent=2));browser.close()
finally:server.shutdown()
