"""Production WebGL lighting probe with a controlled flat panel and no game-state changes.
Usage: SUNWARD_CHROME=... python tools/browser-material-light.py [--compare-base=HEAD]
"""
import json
import os
import shutil
import subprocess
import sys
from playwright.sync_api import sync_playwright

base = next((a.split('=',1)[1] for a in sys.argv if a.startswith('--compare-base=')), None)
sources = subprocess.check_output(['node','--input-type=module','-e',"""
import fs from 'node:fs';import vm from 'node:vm';import {execFileSync} from 'node:child_process';
const path='src/render/webgl.js',base=process.argv[1];
function read(src){
 const code=src.slice(src.indexOf('const derivatives='),src.indexOf(';function shader('));
 let result=[];
 for(const ext of [false,true]){
  const ctx={gl:{getExtension:()=>ext}};
  vm.runInNewContext(code+';result=[vs,fs]',ctx);result.push(ctx.result);
 }
 return result;
}
console.log(JSON.stringify([read(fs.readFileSync(path,'utf8')),base?read(execFileSync('git',['show',base+':'+path],{encoding:'utf8'})):null]));
""",base or ''],text=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
    page=browser.new_page()
    result=page.evaluate("""([now,old])=>{
      const canvas=document.createElement('canvas');canvas.width=canvas.height=16;
      const gl=canvas.getContext('webgl',{preserveDrawingBuffer:true});
      if(!gl)throw Error('No WebGL context');
      gl.disable(gl.DITHER);
      const ext=gl.getExtension('OES_standard_derivatives')&&gl.getExtension('EXT_frag_depth');
      if(!ext)throw Error('Derivative/fragment depth required for numerical panel test');
      const textureGrad=gl.getExtension('EXT_shader_texture_lod');
      function compile(type,code){const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
      function link(v,f){const p=gl.createProgram();gl.attachShader(p,compile(gl.VERTEX_SHADER,v));gl.attachShader(p,compile(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;}
      const panelVertex=`
      attribute vec2 p;
      varying vec2 styleNormalXZ;varying vec3 v;varying float waterMask,waterEdge;
      varying float depth,altitude;varying vec2 worldXZ,detailXZ,foliageUV;varying vec3 eyeDelta,swell;
      uniform float tag;
      void main(){gl_Position=vec4(p,0.,1.);styleNormalXZ=vec2(0.);v=vec3(tag+.47,.43,.39);
      waterMask=waterEdge=0.;depth=2.;altitude=200.;worldXZ=p;detailXZ=p;
      foliageUV=vec2(0.);eyeDelta=vec3(p*.5,2.);swell=vec3(0.);}
      `;
      const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
      function setUp(src){
       // Check the shipped extension and no-extension shaders, including
       // the full original vertex shader. Then replace only the input pose.
       link(...src[0]);
       const f=textureGrad?src[1][1]:src[1][1].replace('#extension GL_EXT_shader_texture_lod : enable\\n#define TERRAIN_EXPLICIT_GRAD 1\\n','');
       link(src[1][0],f);return link(panelVertex,f);
      }
      function measure(p){
       gl.useProgram(p);const a=gl.getAttribLocation(p,'p');gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
       const u=n=>gl.getUniformLocation(p,n);
       for(const [k,v] of Object.entries({sceneryReveal:1,groundTextures:2,qualityFX:1,groundPixels:400,groundZoomFactor:1,effectAlpha:1,landPass:0,underSea:0,worldTime:0,objectMaterialsReady:0,equipmentMaterialsReady:0,terrainMaterialsReady:0}))gl.uniform1f(u(k),v);
       gl.uniform3fv(u('eye'),[0,200,0]);gl.uniform3fv(u('fog'),[.4,.5,.6]);
       // Neutral textures avoid incomplete-sampler driver behavior, though
       // maps are deliberately disabled to isolate the lighting response.
       const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,128,128]));
       gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
       for(const n of ['planarTexture','importedModelAtlas','terrainMaterials','objectMaterials','equipmentMaterials'])gl.uniform1i(u(n),0);
       function sample(tag,phase,day,sun){
        gl.uniform1f(u('tag'),tag);gl.uniform1f(u('solarPhase'),phase);gl.uniform1f(u('dayLight'),day);gl.uniform3fv(u('sunDir'),sun);
        gl.drawArrays(gl.TRIANGLES,0,3);const px=new Uint8Array(4);gl.readPixels(8,8,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
        return [...px.slice(0,3)];
       }
       const front=[0,.20,-.9797959],back=[0,.20,.9797959];
       const daylight=Object.fromEntries([18,24,30,32,42,44,48].map(tag=>[tag,sample(tag,.5,1,front)]));
       return {daylight,metalLit:sample(30,.5,1,front),metalAway:sample(30,.5,1,back),
        nightLit:sample(30,0,.2,front),nightAway:sample(30,0,.2,back)};
      }
      const after=measure(setUp(now)),before=old?measure(setUp(old)):null;
      const luma=a=>a[0]*.2126+a[1]*.7152+a[2]*.0722;
      const diff=(a,b)=>Math.abs(luma(a)-luma(b));
      if(diff(after.nightLit,after.nightAway)>1.5)throw Error('False sunlight at midnight');
      if(luma(after.metalLit)-luma(after.metalAway)<10)throw Error('Lost daytime directional contrast');
      if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error');
      return {before,after,nightDirectionalDifference:[before?diff(before.nightLit,before.nightAway):null,diff(after.nightLit,after.nightAway)]};
    }""",json.loads(sources))
    print(json.dumps(result,indent=2))
    browser.close()
