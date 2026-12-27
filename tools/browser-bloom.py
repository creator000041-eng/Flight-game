"""Test the actual adaptive bloom framebuffer pipeline with a synthetic bright object.
Run from the repository root; optionally set SUNWARD_CHROME to Chromium's path.
"""
import os
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright

source = Path('src/render/bloom.js').read_text()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),
        args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width':320,'height':180})
    result = page.evaluate("""source=>{
      const c=document.createElement('canvas');c.width=320;c.height=180;document.body.appendChild(c);
      const gl=c.getContext('webgl',{antialias:false,preserveDrawingBuffer:true});
      if(!gl)throw Error('WebGL unavailable');
      function shader(type,s){let sh=gl.createShader(type);gl.shaderSource(sh,s);gl.compileShader(sh);
       if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh;}
      const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,'attribute vec3 p,color;varying vec3 tint;void main(){gl_Position=vec4(p,1.);tint=color;}'));
      gl.attachShader(program,shader(gl.FRAGMENT_SHADER,'precision mediump float;varying vec3 tint;void main(){gl_FragColor=vec4(tint,1.);}'));
      gl.linkProgram(program);gl.useProgram(program);
      const pa=gl.getAttribLocation(program,'p'),ca=gl.getAttribLocation(program,'color');
      gl.enableVertexAttribArray(pa);gl.enableVertexAttribArray(ca);
      const planarView=null,planarTarget=null,planarFallback=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,planarFallback);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));
      const cfg={quality:2,effects:2,adaptive:0},fps=60,photo=true,swim=false,worldLight=.8;
      const currentLodScale=()=>1;
      const run=new Function('gl','shader','program','pa','ca','planarView','planarTarget','planarFallback','cfg','fps','photo','swim','worldLight','currentLodScale',source+`
        function reset(){gl.clearColor(.15,.16,.18,1.);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
         gl.enable(gl.SCISSOR_TEST);gl.scissor(155,85,10,10);gl.clearColor(1.,1.,1.,1.);gl.clear(gl.COLOR_BUFFER_BIT);gl.disable(gl.SCISSOR_TEST);}
        function sample(x,y){const p=new Uint8Array(4);gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);return Array.from(p);}
        reset();const baseline=sample(169,90),corner=sample(10,10);
        for(let i=0;i<7;i++){reset();drawBloom(320,180,.016);}
        const halo=sample(169,90),cornerAfter=sample(10,10),center=sample(160,90);
        if(bloomFailed||gl.getError()!==gl.NO_ERROR)throw Error('Bloom render failed');
        if(halo[0]<=baseline[0]+1||Math.abs(cornerAfter[0]-corner[0])>1||center[0]<250)throw Error('Halo incorrect '+JSON.stringify({baseline,halo,corner,cornerAfter,center}));
        if(gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null||gl.getParameter(gl.CURRENT_PROGRAM)!==program||gl.isEnabled(gl.BLEND)||!gl.isEnabled(gl.DEPTH_TEST)||!gl.getParameter(gl.DEPTH_WRITEMASK))throw Error('WebGL state restoration failed');
        if(bloomBudget(1,2,1,.016,60,1,100,0,0)!==0||bloomBudget(2,2,1,.12,12,.5,100,0,0)!==0||bloomBudget(2,2,1,.016,60,1,100,0,1)!==0)throw Error('Quality/adaptive budget');
        const big=bloomDimensions(3840,2160);if(big[0]>384||big[1]>216)throw Error('Bloom buffer cap');
        const lowRes=[bloomTargets.bw,bloomTargets.bh],beforeDelete=bloomTargets;
        cfg.effects=0;drawBloom(320,180,.016);
        if(bloomTargets!==null||gl.isTexture(beforeDelete.scene)||gl.isTexture(beforeDelete.a.texture)||gl.isFramebuffer(beforeDelete.b.frame))throw Error('Idle bloom retained buffers');
        cfg.effects=2;reset();drawBloom(320,180,.016);
        if(!bloomTargets||gl.getError()!==gl.NO_ERROR||gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null)throw Error('Bloom failed to resume');
        return {baseline,halo,cornerAfter,center,lowRes,freedSceneBytes:320*180*4,freedBloomBytes:2*lowRes[0]*lowRes[1]*4};`);

      return run(gl,shader,program,pa,ca,planarView,planarTarget,planarFallback,cfg,fps,photo,swim,worldLight,currentLodScale);
    }""", source)
    print(result)
    browser.close()
