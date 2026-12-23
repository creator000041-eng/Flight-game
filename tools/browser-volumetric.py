"""Verify the real atmospheric-scattering GLSL in WebGL, no dependencies besides Playwright.
Run from repository root; SUNWARD_CHROME can select an existing Chromium executable.
"""
import json
import os
import shutil
import subprocess
from playwright.sync_api import sync_playwright

source = subprocess.check_output(['node','--input-type=module','-e', """
import fs from 'node:fs';import vm from 'node:vm';
const sky=fs.readFileSync('src/render/sky.js','utf8'),world=fs.readFileSync('src/render/webgl.js','utf8');
let ctx={};vm.runInNewContext(sky.slice(0,sky.indexOf('let skyProgram='))+';result=[skyVS,skyFS]',ctx);
const helper=world.slice(world.indexOf('vec3 volumeInscatter('),world.indexOf('float lodThreshold('));
console.log(JSON.stringify({sky:ctx.result,helper}));
"""], text=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--in-process-gpu','--single-process','--disable-dev-shm-usage'])
    page=browser.new_page()
    result=page.evaluate("""s=>{
      const c=document.createElement('canvas');c.width=c.height=1;
      const gl=c.getContext('webgl',{antialias:false});
      function shader(type,source){const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh;}
      function program(v,f){const p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,v));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;}
      const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
      const sky=program(...s.sky);
      function draw(p,values){gl.useProgram(p);const a=gl.getAttribLocation(p,'screen');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
        for(const [name,v] of Object.entries(values)){const u=gl.getUniformLocation(p,name);if(Array.isArray(v))gl.uniform3fv(u,v);else gl.uniform1f(u,v);}
        gl.drawArrays(gl.TRIANGLES,0,3);const px=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return px[0]+px[1]+px[2];
      }
      const base={eye:[0,200,0],forward:[.92,.39,.06],right:[0,0,-1],up:[-.39,.92,0],fog:[.4,.5,.65],aspect:1,focal:1,clock:60,clouds:0,dayLight:1,dayPhase:.38,twilight:0,aurora:0,weatherHaze:.1,underSea:0,cloudVeil:0};
      const low=draw(sky,{...base,volumeFX:0}),balanced=draw(sky,{...base,volumeFX:1}),high=draw(sky,{...base,volumeFX:2});
      if(!(high>balanced&&balanced>low))throw Error('Sky scattering did not scale with quality');
      const night={...base,dayPhase:.04,dayLight:0},water={...base,underSea:1};
      if(draw(sky,{...night,volumeFX:0})!==draw(sky,{...night,volumeFX:2}))throw Error('Night scattering leak');
      if(draw(sky,{...water,volumeFX:0})!==draw(sky,{...water,volumeFX:2}))throw Error('Underwater scattering leak');
      const p=program(s.sky[0],'precision highp float; uniform float distance,fogAmount,alignment,sunlight,transmission;'+s.helper+'void main(){gl_FragColor=vec4(volumeInscatter(distance,fogAmount,alignment,.25,sunlight,.3,0.,.9,transmission),1.);}');
      const args={distance:3600,fogAmount:.55,alignment:.95,sunlight:1,transmission:1};
      const lit=draw(p,args),shade=draw(p,{...args,transmission:.15});
      if(!(lit>shade&&shade>0))throw Error('Cloud attenuation failed');
      if(draw(p,{...args,distance:20})!==0||draw(p,{...args,fogAmount:1})!==0||draw(p,{...args,sunlight:0})!==0)throw Error('Atmosphere range/daylight gating failed');
      if(draw(p,{...args,alignment:0})!==0||gl.getError()!==0)throw Error('Directional or WebGL error');
      return {sky:{low,balanced,high},volume:{lit,shade}};
    }""",json.loads(source))
    print('Volumetric lighting verified:', result)
    browser.close()
