"""GPU-check the actual packed maps and terrain material functions."""
import base64, io, json, os, re, shutil
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

source = Path('src/render/webgl.js').read_text()
helpers = source[source.index('vec4 terrainPhotoWeights'):source.index('// Equipment material functions.')]
data = re.search(r'"([A-Za-z0-9+/=]+)"',Path('src/render/terrain-materials-data.js').read_text()).group(1)
image = Image.open(io.BytesIO(base64.b64decode(data)))
assert image.size == (256,256) and image.mode == 'RGBA'
samples = [[x,y,list(image.getpixel((x,y)))] for x,y in [(9,17),(51,90),(123,72),(222,193),(200,22)]]
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),
        args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
    page=br.new_page()
    result = page.evaluate("""async ({helpers,data,samples})=>{
      const c=document.createElement('canvas');c.width=c.height=1;
      const gl=c.getContext('webgl',{alpha:true,preserveDrawingBuffer:true,premultipliedAlpha:false});
      if(!gl)throw Error('No WebGL context');
      function shader(type,code){const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
      const p=gl.createProgram();
      gl.attachShader(p,shader(gl.VERTEX_SHADER,'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'));
      gl.attachShader(p,shader(gl.FRAGMENT_SHADER,'precision highp float;uniform sampler2D terrainMaterials,objectMaterials;uniform vec3 q,w,col,regional;uniform vec4 material;uniform float foot,steep,mode;uniform vec2 uv;'+helpers+
      'void main(){if(mode<.5)gl_FragColor=texture2D(terrainMaterials,uv);else if(mode<1.5)gl_FragColor=terrainPhotoWeights(col,steep);else if(mode<2.5)gl_FragColor=vec4(vec3(.5+terrainPhotoDetail(q,w,material,foot)),1.);else gl_FragColor=vec4(vec3(.5+terrainPhotoDetailGrad(q,w,material,foot,vec3(0.),vec3(0.),regional)),1.);}'));
      gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
      gl.useProgram(p);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
      const a=gl.getAttribLocation(p,'p');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
      const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
      const im=new Image();im.src='data:image/png;base64,'+data;await im.decode();
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
      const u={};for(const name of ['terrainMaterials','q','w','col','regional','material','foot','steep','mode','uv'])u[name]=gl.getUniformLocation(p,name);
      gl.uniform1i(u.terrainMaterials,0);gl.disable(gl.DITHER);
      function read(){gl.drawArrays(gl.TRIANGLES,0,3);const a=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,a);return [...a];}
      gl.uniform1f(u.mode,0);
      for(const [x,y,expected] of samples){gl.uniform2f(u.uv,(x+.5)/256,(y+.5)/256);const a=read();if(a.some((v,i)=>Math.abs(v-expected[i])>7))throw Error('Independent channel upload mismatch '+JSON.stringify({a,expected}));}
      gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.uniform1f(u.mode,1);
      for(const [col,steep,expected] of [[[.38,.4,.42],1,0],[[.21,.46,.18],0,1],[[.76,.55,.29],0,2],[[.85,.89,.92],0,3]]){
       gl.uniform3fv(u.col,col);gl.uniform1f(u.steep,steep);const a=read();if(a[expected]<190||Math.abs(a.reduce((x,y)=>x+y,0)-255)>3)throw Error('Incorrect material classification '+a);
      }
      gl.uniform1f(u.mode,2);let cases=0;
      for(const w of [[1,0,0],[0,1,0],[0,0,1],[.33,.34,.33]])for(const foot of [.02,.4,2,10,20,35])for(let ch=0;ch<4;ch++){
       const m=[0,0,0,0];m[ch]=1;gl.uniform4fv(u.material,m);gl.uniform3fv(u.w,w);gl.uniform1f(u.foot,foot);
       let values=new Set();
       for(let i=0;i<8;i++){
        const q=[i*5.73+3.21,i*9.193+2.4,i*6.37+.9];gl.uniform3fv(u.q,q);const a=read()[0];values.add(a);
        const period=foot<=5?8192:65536;gl.uniform3fv(u.q,[q[0]+period,q[1],q[2]-period]);if(Math.abs(read()[0]-a)>3)throw Error('World texture seam');cases++;
       }
       if(values.size<2)throw Error('Missing actual material detail');
      }
      gl.uniform1f(u.foot,100);if(Math.abs(read()[0]-128)>1)throw Error('Fine texture does not fade');
      // The local terrain coordinate and long regional coordinate are
      // independent at production tile borders. Check both wraps while
      // the two differently scaled photo bands are still crossfading.
      gl.uniform1f(u.mode,3);gl.uniform1f(u.foot,9);
      let splitWrapCases=0;
      for(const w of [[1,0,0],[0,1,0],[0,0,1],[.33,.34,.33]])for(let i=0;i<8;i++){
       const q=[i*27.7+.89,i*9.193+2.4,i*12.37+.9],regional=[q[0]+32768,q[1],q[2]-16384];
       gl.uniform3fv(u.w,w);gl.uniform3fv(u.q,q);gl.uniform3fv(u.regional,regional);const a=read()[0];
       gl.uniform3fv(u.q,[q[0]+8192,q[1],q[2]-8192]);
       if(Math.abs(read()[0]-a)>3)throw Error('Local wrap crosses flight detail');
       gl.uniform3fv(u.regional,[regional[0]+65536,regional[1],regional[2]-65536]);
       if(Math.abs(read()[0]-a)>3)throw Error('Long regional wrap mismatch');
       splitWrapCases+=2;
      }
      if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL texture error');
      return {packedTexture:'256x256 RGBA',independentChannels:samples.length,materialCases:4,worldSeamCases:cases,splitWrapCases,mipmaps:true};
    }""",dict(helpers=helpers,data=data,samples=samples))
    print(json.dumps(result));br.close()
