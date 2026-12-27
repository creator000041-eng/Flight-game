"""Compare actual packed terrain texture contrast at ground and flight distances.
Run from repo root with optional SUNWARD_CHROME and --compare-base=<commit>.
The shader draws filtered photo detail only, so results measure mip/detail
retention, not overall game frame rate or visual quality.
"""
import os, re, shutil, json, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

base = next((a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--compare-base=")), None)
path = "src/render/webgl.js"
current = Path(path).read_text()
old = subprocess.check_output(["git","show",base+":"+path],text=True) if base else None
def helpers(source):
    return source[source.index("vec4 terrainPhotoWeights"):source.index("// Equipment material functions.")]
data = re.search(r'"([A-Za-z0-9+/=]+)"',Path("src/render/terrain-materials-data.js").read_text()).group(1)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("SUNWARD_CHROME") or shutil.which("chromium"),
        args=["--enable-unsafe-swiftshader","--use-angle=swiftshader","--disable-dev-shm-usage"])
    page = browser.new_page()
    result = page.evaluate("""async ({src,baseline,data})=>{
     const c=document.createElement('canvas');c.width=c.height=96;
     const gl=c.getContext('webgl',{alpha:false,preserveDrawingBuffer:true,premultipliedAlpha:false});
     if(!gl)throw Error('WebGL unavailable');
     const ext=gl.getExtension('OES_standard_derivatives')&&gl.getExtension('EXT_shader_texture_lod');
     const header=ext?'#extension GL_OES_standard_derivatives : enable\\n#extension GL_EXT_shader_texture_lod : enable\\n#define TERRAIN_EXPLICIT_GRAD 1\\n':'';
     function shader(type,code){
      const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;
     }
     const vert='attribute vec2 position;varying vec2 pixel;void main(){pixel=(position*.5+.5)*96.;gl_Position=vec4(position,0.,1.);}';
     function program(f){
      const p=gl.createProgram();
      gl.attachShader(p,shader(gl.VERTEX_SHADER,vert));
      gl.attachShader(p,shader(gl.FRAGMENT_SHADER,header+'precision highp float;uniform sampler2D terrainMaterials,objectMaterials;uniform float foot;uniform vec4 material;uniform vec3 origin;varying vec2 pixel;'+f+
       'void main(){vec3 q=origin+vec3(pixel.x*foot,0.,pixel.y*foot);float d=terrainPhotoDetail(q,vec3(0.,1.,0.),material,foot);gl_FragColor=vec4(vec3(.5+d),1.);}'));
      gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;
     }
     const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();
     const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
     gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
     gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
     const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
     gl.disable(gl.DITHER);
     function compare(f){
      const p=program(f);gl.useProgram(p);
      const a=gl.getAttribLocation(p,'position');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
      const u={};for(const k of ['foot','material','origin','terrainMaterials'])u[k]=gl.getUniformLocation(p,k);
      gl.uniform1i(u.terrainMaterials,0);
      const data={};
      for(const foot of [.02,.4,2,5,10,20,35,100]){
       gl.uniform1f(u.foot,foot);
       const sums=[];
       for(let ch=0;ch<4;ch++){
        const m=[0,0,0,0];m[ch]=1;gl.uniform4fv(u.material,m);
        let total=0,sum=0,square=0;
        for(const origin of [[1234.5,1240,6789.5],[-2830.25,400,231.5],[41390.8,2890,-28624.5]]){
         gl.uniform3fv(u.origin,origin);gl.drawArrays(gl.TRIANGLES,0,3);
         const a=new Uint8Array(96*96*4);gl.readPixels(0,0,96,96,gl.RGBA,gl.UNSIGNED_BYTE,a);
         for(let i=0;i<a.length;i+=4){total++;sum+=a[i];square+=a[i]*a[i];}
        }
        sums.push(Math.sqrt(Math.max(0,square/total-(sum/total)**2)));
       }
       data[foot]=sums.map(x=>Math.round(x*100)/100);
      }
      return data;
     }
     const now=compare(src),before=baseline?compare(baseline):null;
     if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error');
     if(now[100].some(x=>x>.01)||now[20].some(x=>x<.4))throw Error('Far filtering failed');
     if(before){
      for(const foot of [.02,.4,2,5])if(now[foot].some((x,i)=>Math.abs(x-before[foot][i])>.02))throw Error('Near-band texture changed');
      if(![20,35].every(foot=>now[foot].reduce((x,y)=>x+y,0)>before[foot].reduce((x,y)=>x+y,0)*1.1))throw Error('No far detail improvement');
     }
     return {explicitTextureLOD:!!ext,before,after:now};
    }""",dict(src=helpers(current),baseline=helpers(old) if old else None,data=data))
    print(json.dumps(result));browser.close()
