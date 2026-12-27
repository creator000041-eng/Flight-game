"""Check the two packed banks and actual variation/object GLSL on WebGL."""
import base64, io, json, os, re, shutil
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
source=Path('src/render/webgl.js').read_text()
helpers=source[source.index('vec4 terrainPhotoWeights'):source.index('// Surface gradient in world space:')]
def bank(name):
 data=re.search(r'"([A-Za-z0-9+/=]+)"',Path(f'src/render/{name}-materials-data.js').read_text()).group(1)
 im=Image.open(io.BytesIO(base64.b64decode(data)))
 assert im.size==(256,256) and im.mode=='RGBA'
 samples=[[x,y,list(im.getpixel((x,y)))] for x,y in [(9,17),(51,90),(123,72),(222,193),(200,22)]]
 return dict(data=data,samples=samples)
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),
  args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 page=br.new_page()
 result=page.evaluate("""async ({helpers,banks})=>{
  const c=document.createElement('canvas');c.width=c.height=1;const gl=c.getContext('webgl',{alpha:true,preserveDrawingBuffer:true,premultipliedAlpha:false});
  if(!gl)throw Error('No WebGL context');
  const grad=!!gl.getExtension('OES_standard_derivatives')&&!!gl.getExtension('EXT_shader_texture_lod');
  function shader(type,code){const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
  const header=grad?'#extension GL_OES_standard_derivatives : enable\\n#extension GL_EXT_shader_texture_lod : enable\\n#define TERRAIN_EXPLICIT_GRAD 1\\n':'';
  const p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'));
  gl.attachShader(p,shader(gl.FRAGMENT_SHADER,header+'precision highp float;uniform sampler2D terrainMaterials,objectMaterials;uniform vec2 uv;uniform vec3 q,w;uniform float period,mode,tag;'+helpers+
    'void main(){if(mode<.5)gl_FragColor=texture2D(terrainMaterials,uv);else if(mode<1.5)gl_FragColor=texture2D(objectMaterials,uv);else if(mode<2.5)gl_FragColor=terrainVariedSample(uv,period);else gl_FragColor=vec4(vec3(.5+objectPhotoSignal(q,w,tag,.015)),1.);}'));
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.useProgram(p);
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const a=gl.getAttribLocation(p,'p');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
  gl.disable(gl.DITHER);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
  const u={};for(const n of ['uv','q','w','period','mode','tag','terrainMaterials','objectMaterials'])u[n]=gl.getUniformLocation(p,n);
  function read(){gl.drawArrays(gl.TRIANGLES,0,3);const a=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,a);return [...a];}
  for(let i=0;i<banks.length;i++){
   const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);
   const im=new Image();im.src='data:image/png;base64,'+banks[i].data;await im.decode();
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
   gl.uniform1i(i===0?u.terrainMaterials:u.objectMaterials,i);gl.uniform1f(u.mode,i);
   for(const [x,y,expected] of banks[i].samples){gl.uniform2f(u.uv,(x+.5)/256,(y+.5)/256);const actual=read();if(actual.some((v,i)=>Math.abs(v-expected[i])>7))throw Error('Packed channel corruption');}
   gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  }
  gl.uniform1f(u.mode,2);let borderChecks=0,changed=0;
  function tile(x,y,period){gl.uniform2f(u.uv,x,y);gl.uniform1f(u.period,period);return read();}
  for(const period of [32,256,2048])for(let i=0;i<16;i++){
   const x=i*.72+1.321,y=i*.37+3.173;
   const a=tile(x,y,period),b=tile(x+1,y,period),wrapped=tile(x+period,y-period,period);
   if(a.some((v,j)=>Math.abs(v-wrapped[j])>4))throw Error('World wrap mismatch');
   if(a.some((v,j)=>Math.abs(v-b[j])>7))changed++;
   const e=Math.floor(x)+1,left=tile(e-.00001,y,period),right=tile(e+.00001,y,period);
   if(left.some((v,j)=>Math.abs(v-right[j])>6))throw Error('Visible tile boundary');
   const cy=Math.floor(y)+1,l=tile(e-.00001,cy-.00001,period),r=tile(e+.00001,cy+.00001,period);
   if(l.some((v,j)=>Math.abs(v-r[j])>6))throw Error('Corner seam '+JSON.stringify({e,cy,l,r,period}));borderChecks+=2;
  }
  if(changed<20)throw Error('Neighbouring repeats are too similar');
  gl.uniform1f(u.mode,3);let objectSamples=0;
  for(const tag of [8,14,16,18,20,22,26])for(const w of [[1,0,0],[0,1,0],[0,0,1],[.33,.34,.33]]){
   gl.uniform1f(u.tag,tag);gl.uniform3fv(u.w,w);
   const values=new Set();
   for(let i=0;i<12;i++){gl.uniform3fv(u.q,[i*.237+2.32,i*.193+1.48,i*.367+4.34]);values.add(read()[0]);objectSamples++;}
   if(values.size<2)throw Error('Untextured material tag '+tag+' axis '+w);
  }
  if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error');
  return {explicitGradients:grad,borderChecks,adjacentCopiesChanged:changed,objectSamples,banks:2};
 }""",dict(helpers=helpers,banks=[bank('terrain'),bank('object')]))
 print(json.dumps(result));br.close()
