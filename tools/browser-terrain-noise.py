"""Verify the terrain GLSL, periodic seams and procedural normal mapping.
Run from repo root; requires Playwright and a Chromium executable.
Set SUNWARD_CHROME to override the Chromium path.
"""
import json
import os
import shutil
import subprocess
from playwright.sync_api import sync_playwright

source = subprocess.check_output(['node','--input-type=module','-e', """
import fs from 'node:fs';import vm from 'node:vm';
const s=fs.readFileSync('src/render/webgl.js','utf8');
const code=s.slice(s.indexOf('const derivatives='),s.indexOf(';function shader('));
let result=[];
for(const ext of [false,true]){
 const ctx={gl:{getExtension:()=>ext}};
 vm.runInNewContext(code+';result=[vs,fs]',ctx);result.push(ctx.result);
}
const r=fs.readFileSync('src/render/reflections.js','utf8');
const refl=r.slice(r.indexOf('const reflectionVS='),r.indexOf('let planarProgram='));
for(const ext of [false,true]){
 const ctx={projection:'z*1.0000005-0.16',depthHeader:ext?'#extension GL_EXT_frag_depth : enable\\n':'',depthWrite:ext?'gl_FragDepthEXT=log2(1.0+max(0.0,depth))/log2(300001.0);':''};
 vm.runInNewContext(refl+';result=[reflectionVS,reflectionFS]',ctx);result.push(ctx.result);
}
console.log(JSON.stringify(result));
"""], text=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.getenv('SUNWARD_CHROME') or shutil.which('chromium'),
        args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
    page = browser.new_page()
    result = page.evaluate("""sources=>{
      const c=document.createElement('canvas');c.width=1;c.height=1;
      const gl=c.getContext('webgl',{preserveDrawingBuffer:true});
      if(!gl)throw Error('WebGL unavailable');
      const check=(t,s)=>{
        const sh=gl.createShader(t);gl.shaderSource(sh,s);gl.compileShader(sh);
        if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
        return sh;
      };
      const program=(v,f)=>{
        const p=gl.createProgram();gl.attachShader(p,check(gl.VERTEX_SHADER,v));
        gl.attachShader(p,check(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);
        if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
        return p;
      };
      program(...sources[0]);
      const ext=gl.getExtension('OES_standard_derivatives')&&gl.getExtension('EXT_frag_depth');
      if(ext){
       const textureGrad=gl.getExtension('EXT_shader_texture_lod');
       if(!textureGrad)sources[1][1]=sources[1][1].replace('#extension GL_EXT_shader_texture_lod : enable\\n#define TERRAIN_EXPLICIT_GRAD 1\\n','');
       program(...sources[1]);
      }
      const rp=program(...sources[2]);
      if(ext)program(...sources[3]);
      const fs=sources[0][1],fn='uniform sampler2D terrainMaterials,objectMaterials,equipmentMaterials;\\n'+fs.slice(fs.indexOf('float gh3'),fs.indexOf('float mist('));
      const p=program('attribute vec2 pos;void main(){gl_Position=vec4(pos,0.,1.);}',
       'precision highp float;uniform vec2 q;uniform float cell,span,foot;'+fn+
       'void main(){gl_FragColor=vec4(tn(q,cell,span),terrainBand(cell,foot),0.,1.);}');
      gl.useProgram(p);
      const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
      const a=gl.getAttribLocation(p,'pos');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
      gl.disable(gl.DITHER);
      const loc=Object.fromEntries(['q','cell','span','foot'].map(k=>[k,gl.getUniformLocation(p,k)]));
      function sample(x,y,cell,span,foot){
       gl.uniform2f(loc.q,x,y);gl.uniform1f(loc.cell,cell);gl.uniform1f(loc.span,span);gl.uniform1f(loc.foot,foot);
       gl.drawArrays(gl.TRIANGLES,0,3);const px=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return px;
      }
      let cases=0;
      for(const [cell,span] of [[512,65536],[128,8192],[64,8192],[16,8192],[4,8192],[1,8192],[.25,8192],[.0625,8192]]){
       const values=new Set();
       for(let i=0;i<5;i++){
        let x=cell*(i*2+.25),y=cell*(i*3+.5);
        let a=sample(x,y,cell,span,0);
        values.add(a[0]);
        for(const [dx,dy] of [[span,0],[-span,0],[0,span],[0,-span]]){
         let b=sample(x+dx,y+dy,cell,span,0);
         if(Math.abs(a[0]-b[0])>2)throw Error('Periodic mismatch '+cell);
         cases++;
        }
       }
       if(values.size<3)throw Error('Insufficient variation '+cell);
       const l=sample(span-cell/16,cell*.5,cell,span,0);
       const r=sample(-cell/16,cell*.5,cell,span,0);
       if(Math.abs(l[0]-r[0])>2)throw Error('Wrapped edge mismatch '+cell);
       const sharp=sample(0,0,cell,span,cell*.05)[1];
       const faded=sample(0,0,cell,span,cell*.23)[1];
       const gone=sample(0,0,cell,span,cell*.51)[1];
       if(sharp!==255||faded<=0||faded>=255||gone!==0)throw Error('Footprint fade '+cell);
      }
      // Test the actual triplanar material, including a no-derivatives
      // fallback, all three projection axes, and diagonal slopes.
      const tp=program('attribute vec2 pos;void main(){gl_Position=vec4(pos,0.,1.);}',
       'precision highp float;uniform vec3 point,normal;uniform float cell,span;'+fn+
       'void main(){vec3 w=terrainProjectionWeights(normal);gl_FragColor=vec4(terrainProjected(point,cell,span,w),w); }');
      gl.useProgram(tp);
      const ta=gl.getAttribLocation(tp,'pos');
      if(ta!==a){gl.disableVertexAttribArray(a);gl.enableVertexAttribArray(ta);gl.vertexAttribPointer(ta,2,gl.FLOAT,false,0,0);}
      const tl=Object.fromEntries(['point','normal','cell','span'].map(k=>[k,gl.getUniformLocation(tp,k)]));
      function projected(point,normal,cell,span){
       gl.uniform3fv(tl.point,point);gl.uniform3fv(tl.normal,normal);
       gl.uniform1f(tl.cell,cell);gl.uniform1f(tl.span,span);
       gl.drawArrays(gl.TRIANGLES,0,3);const px=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return px;
      }
      let projectedCases=0;
      for(const [cell,span] of [[512,65536],[128,8192],[64,8192],[16,8192],[4,8192],[1,8192],[.25,8192],[.0625,8192]]){
       for(const normal of [[0,1,0],[1,0,0],[0,0,1],[-1,0,0],[.577,.577,.577],[0,0,0]]){
        const axes=normal[1]===1?[0,2]:Math.abs(normal[0])===1?[1,2]:normal[2]===1?[0,1]:[0,1,2];
        for(const axis of axes){
         const values=new Set();
         for(let i=0;i<8;i++){
          const p=[cell*.37,cell*.63,cell*.21];p[axis]+=cell*i;
          const px=projected(p,normal,cell,span);values.add(px[0]);
          for(let a=0;a<3;a++){
           const q=p.slice();q[a]+=span;
           if(Math.abs(projected(q,normal,cell,span)[0]-px[0])>3)throw Error('Triplanar periodic seam '+cell+' '+normal);
           projectedCases++;
          }
         }
         if(values.size<3)throw Error('Stretched projection '+cell+' '+normal+' '+axis);
        }
       }
      }
      const axisWeights=projected([1,2,3],[1,0,0],4,8192);
      if(axisWeights[1]!==255||axisWeights[2]!==0||axisWeights[3]!==0)throw Error('Cliff axis weights');
      // Check the real gradient helper on horizontal, vertical and
      // reversed-winding surfaces, including a degenerate triangle.
      const bp=program('attribute vec2 pos;void main(){gl_Position=vec4(pos,0.,1.);}',
       'precision highp float;uniform vec3 dx,dy,norm;uniform vec2 dh;uniform float meters,foot;'+fn+
       'void main(){gl_FragColor=vec4(terrainBumpNormal(dx,dy,norm,dh)*.5+.5,terrainBumpFade(meters,foot));}');
      gl.useProgram(bp);
      const ba=gl.getAttribLocation(bp,'pos');
      if(ba!==ta){gl.disableVertexAttribArray(ta);gl.enableVertexAttribArray(ba);gl.vertexAttribPointer(ba,2,gl.FLOAT,false,0,0);}
      const bl=Object.fromEntries(['dx','dy','norm','dh','meters','foot'].map(k=>[k,gl.getUniformLocation(bp,k)]));
      function bump(dx,dy,norm,dh,meters=0,foot=0){
       gl.uniform3fv(bl.dx,dx);gl.uniform3fv(bl.dy,dy);gl.uniform3fv(bl.norm,norm);
       gl.uniform2fv(bl.dh,dh);gl.uniform1f(bl.meters,meters);gl.uniform1f(bl.foot,foot);
       gl.drawArrays(gl.TRIANGLES,0,3);
       const px=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
       return [...px.slice(0,3)].map(v=>v/255*2-1).concat(px[3]/255);
      }
      function near(actual,expected){
       if(actual.some((v,i)=>Math.abs(v-expected[i])>.018))throw Error('Normal mismatch '+JSON.stringify({actual,expected}));
      }
      const x=[1,0,0],z=[0,0,1],up=[0,1,0],y=[0,1,0];
      const normal=(x,y,z)=>{let k=Math.hypot(x,y,z);return [x/k,y/k,z/k,1];};
      near(bump(x,z,up,[0,0]),[0,1,0,1]);
      near(bump(x,z,up,[.25,0]),normal(-.25,1,0));
      near(bump(z,x,up,[0,.25]),normal(-.25,1,0));
      near(bump(y,z,x,[.25,0]),normal(1,-.25,0));
      near(bump(x,x,up,[.25,.25]),[0,1,0,1]);
      near(bump(x,z,up,[10,0]),normal(-.68,1,0));
      near(bump(x,z,up,[0,0],2000,0),[0,1,0,0]);
      near(bump(x,z,up,[0,0],0,6),[0,1,0,0]);
      const fade=bump(x,z,up,[0,0],1000,2)[3];
      if(!(fade>0&&fade<1))throw Error('Distance/footprint normal fade failed');
      const ao=program('attribute vec2 pos;void main(){gl_Position=vec4(pos,0.,1.);}',
       'precision highp float;uniform vec2 p,halfSize;uniform float val;'+fn+
       'void main(){gl_FragColor=vec4(foundationAO(p,halfSize),cavityAO(val),0.,1.);}');
      gl.useProgram(ao);
      const aa=gl.getAttribLocation(ao,'pos');
      if(aa!==ba){gl.disableVertexAttribArray(ba);gl.enableVertexAttribArray(aa);gl.vertexAttribPointer(aa,2,gl.FLOAT,false,0,0);}
      function aoSample(x,y,val){
       gl.uniform2f(gl.getUniformLocation(ao,'p'),x,y);
       gl.uniform2f(gl.getUniformLocation(ao,'halfSize'),8,6);
       gl.uniform1f(gl.getUniformLocation(ao,'val'),val);
       gl.drawArrays(gl.TRIANGLES,0,3);const px=new Uint8Array(4);
       gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return px;
      }
      const edge=aoSample(8,6,-.5),nearEdge=aoSample(9,6,-.2),far=aoSample(12,6,.25);
      if(edge[0]!==255||edge[1]!==255||nearEdge[0]<=0||nearEdge[0]>=255||nearEdge[1]<=0||nearEdge[1]>=255||far[0]!==0||far[1]!==0)throw Error('AO fade or cavity mismatch');
      const sp=program('attribute vec2 pos;void main(){gl_Position=vec4(pos,0.,1.);}',
       'precision highp float;uniform vec2 p;uniform vec3 sun;uniform float roundness,start,phase,haze;'+fn+
       'void main(){vec2 reach=shadowReach(sun,9.);gl_FragColor=vec4(sweptShadow(p,reach,vec2(1.5),roundness,start),length(reach)/36.,shadowSunAmount(phase,1.,haze),1.);}');
      gl.useProgram(sp);
      const sa=gl.getAttribLocation(sp,'pos');
      if(sa!==aa){gl.disableVertexAttribArray(aa);gl.enableVertexAttribArray(sa);gl.vertexAttribPointer(sa,2,gl.FLOAT,false,0,0);}
      function cast(x,z,sun,roundness=0,start=0,phase=.5,haze=0){
       gl.uniform2f(gl.getUniformLocation(sp,'p'),x,z);
       gl.uniform3fv(gl.getUniformLocation(sp,'sun'),sun);
       for(const [k,v] of Object.entries({roundness,start,phase,haze}))gl.uniform1f(gl.getUniformLocation(sp,k),v);
       gl.drawArrays(gl.TRIANGLES,0,3);const px=new Uint8Array(4);
       gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return px;
      }
      const high=[.2,.98,0],midSun=[.8,.6,0],low=[.98,.2,0];
      const highSample=cast(-10,0,high),midSample=cast(-10,0,midSun),lowSample=cast(-10,0,low);
      if(highSample[0]!==0||midSample[0]!==255||lowSample[1]!==255||!(highSample[1]<midSample[1]&&midSample[1]<lowSample[1]))throw Error('Shadow length');
      if(cast(10,0,midSun)[0]!==0||cast(10,0,[-.8,.6,0])[0]!==255)throw Error('Shadow direction');
      const soft=cast(-18,2,low)[0];
      if(soft<=0||soft>=255||cast(-18,5,low)[0]!==0)throw Error('Soft penumbra');
      if(cast(0,0,low,1,.42)[0]!==0||cast(-22,0,low,1,.42)[0]!==255)throw Error('Tree crown projection');
      if(cast(0,0,midSun,0,0,.0)[2]!==0||cast(0,0,midSun,0,0,.5)[2]!==255||cast(0,0,midSun,0,0,.5,1)[2]>=100)throw Error('Day/night/weather shadow fade');
      const lp=program('attribute vec2 pos;void main(){gl_Position=vec4(pos,0.,1.);}',
       'precision highp float;uniform vec2 uv;uniform float foot;'+fn+
       'void main(){gl_FragColor=vec4(leafCutout(uv,foot),0.,0.,1.);}');
      gl.useProgram(lp);
      const la=gl.getAttribLocation(lp,'pos');
      if(la!==sa){gl.disableVertexAttribArray(sa);gl.enableVertexAttribArray(la);gl.vertexAttribPointer(la,2,gl.FLOAT,false,0,0);}
      function leaf(u,v,foot){
       gl.uniform2f(gl.getUniformLocation(lp,'uv'),u,v);
       gl.uniform1f(gl.getUniformLocation(lp,'foot'),foot);
       gl.drawArrays(gl.TRIANGLES,0,3);const px=new Uint8Array(4);
       gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return px[0];
      }
      let gaps=0,filled=0,filtered=0;
      for(let j=1;j<19;j++)for(let i=1;i<19;i++){
       const u=i/20,v=j/20;
       if(Math.abs(u-.5)>Math.min(v,1-v)*.95)continue;
       let nearLeaf=leaf(u,v,0),farLeaf=leaf(u,v,.2);
       if(nearLeaf<115)gaps++;else filled++;
       if(farLeaf>nearLeaf+20)filtered++;
      }
      if(leaf(.5,.5,0)<200||gaps<8||filled<8||filtered<8)throw Error('Leaf alpha mask or distance filtering');
      gl.useProgram(rp);
      const rb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,rb);
      const pp=gl.getAttribLocation(rp,'p'),cc=gl.getAttribLocation(rp,'color');
      gl.disableVertexAttribArray(la);gl.enableVertexAttribArray(pp);gl.enableVertexAttribArray(cc);
      gl.vertexAttribPointer(pp,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(cc,3,gl.FLOAT,false,24,12);
      for(const [k,v] of Object.entries({viewEye:[0,0,0],viewForward:[0,0,1],viewRight:[1,0,0],viewUp:[0,1,0],origin:[0,0,0],fog:[0,0,0]}))gl.uniform3fv(gl.getUniformLocation(rp,k),v);
      for(const [k,v] of Object.entries({aspect:1,focal:1,dayLight:1}))gl.uniform1f(gl.getUniformLocation(rp,k),v);
      function reflectedPixel(plane,red){
       gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-6,-6,3,red,.5,.4,18,-6,3,red,.5,.4,-6,18,3,red,.5,.4]),gl.STATIC_DRAW);
       gl.uniform1f(gl.getUniformLocation(rp,'plane'),plane);
       gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
       gl.drawArrays(gl.TRIANGLES,0,3);const px=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return px[0];
      }
      if(reflectedPixel(-10,.6)<120||reflectedPixel(20,.6)!==0||reflectedPixel(-10,-.6)!==0)throw Error('Reflection plane/water clipping');
      // Read the actual ocean vertex displacement and normal through a 1px target.
      const oceanVS=sources[0][0].replace('depth=z;}', 'depth=z;gl_Position=vec4(0.,0.,0.,1.);gl_PointSize=1.;}');
      const ocean=program(oceanVS,'precision highp float;varying vec3 eyeDelta,swell;void main(){gl_FragColor=vec4(eyeDelta*.1+.5,length(swell.xy)*4.);}');
      gl.useProgram(ocean);
      for(let i=0;i<gl.getParameter(gl.MAX_VERTEX_ATTRIBS);i++)gl.disableVertexAttribArray(i);
      gl.uniform1f(gl.getUniformLocation(ocean,'tileMode'),1);
      function sea(t,red=-102.055,x=0){
       gl.vertexAttrib3f(gl.getAttribLocation(ocean,'p'),x,0,0);
       gl.vertexAttrib3f(gl.getAttribLocation(ocean,'color'),red,.2,.3);
       gl.uniform3f(gl.getUniformLocation(ocean,'tileOffset'),-x,0,0);
       gl.uniform3f(gl.getUniformLocation(ocean,'tileOrigin'),-x,0,0);
       gl.uniform1f(gl.getUniformLocation(ocean,'worldTime'),t);
       gl.drawArrays(gl.POINTS,0,1);
       const px=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
       return Array.from(px);
      }
      for(const red of [-.2,-2.19,.26]){
       if(sea(3,red).some((v,i)=>i===3?v!==0:Math.abs(v-128)>1))throw Error('Moving inland water, coast or land');
      }
      const motion=Array.from({length:20},(_,i)=>sea(i*.5));
      for(let i=0;i<4;i++){
       const values=motion.map(v=>v[i]);
       if(Math.max(...values)-Math.min(...values)<8)throw Error('Missing wave motion or normals '+i);
      }
      if(sea(4).some((v,i)=>Math.abs(v-sea(4,-102.055,960)[i])>1))throw Error('Ocean tile seam');
      return {swellFrames:motion.length,periodicCases:cases,projectedCases,scales:8,normalCases:9,aoCases:3,shadowCases:5,leafGaps:gaps,leafFilled:filled,filtered,reflectionCases:3,derivativesAndLogDepth:!!ext};
    }""", json.loads(source))
    print(json.dumps(result))
    browser.close()
