import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('src/render/resolution.js','utf8');
const frame=fs.readFileSync('src/core/frame.js','utf8');
const ctx=vm.createContext({assert,console});
vm.runInContext(`
const gl={MAX_VIEWPORT_DIMS:1,MAX_RENDERBUFFER_SIZE:2,MAX_TEXTURE_SIZE:3,getParameter(k){return k===1?[4096,4096]:4096},getExtension(){return null}};
const active=true,document={hidden:false};let qualityMs=0,qualityFrames=0,qualityFast=0,qualityGround=null,groundRenderScale=1,renderScale=1;
const cfg={quality:1,groundDetail:1,adaptive:1,resolution:100,groundResolution:100,groundTextures:2};
`+source+`
const base={quality:1,groundDetail:1,resolution:100,groundResolution:100,adaptive:1};
const dims=(w,h,dpr,cfg,ground=false,s=1,limits=[8192,8192])=>renderDimensions(w,h,dpr,ground,{...base,...cfg},s,limits);
const compare=[];
for(const [name,quality,pct,adaptive] of [['Low',0,65,1],['Balanced',1,100,1],['High',2,100,1],['Ultra',2,125,0]]){
 for(const [width,height,dpr] of [[1366,768,1],[1280,720,2],[1920,1080,1.5],[3840,2160,1]]){
  for(const ground of [false,true]){
   const settings={quality,groundDetail:quality,resolution:pct,groundResolution:pct,adaptive};
   const a=dims(width,height,dpr,settings,ground),b=dims(width,height,dpr,settings,ground,.6);
   const oldDpr=Math.min(dpr,ground&&quality<2?1:1.25),oldW=Math.round(width*oldDpr*pct/100),oldH=Math.round(height*oldDpr*pct/100);
   const cap=quality===2&&!adaptive?5200000:[920000,2400000,3600000][quality];
   assert.ok(a.w*a.h<=cap);assert.ok(a.w>=1&&a.h>=1);assert.ok(Math.abs(a.w/a.h-width/height)<.02);
   if(adaptive){assert.ok(b.w<=a.w&&b.h<=a.h);assert.ok(Math.abs(b.w/a.w-.6)<.004);}
   else assert.deepEqual(a,b);
   if(!ground)compare.push({name,css:width+'×'+height,dpr,old:oldW+'×'+oldH,budget:a.w+'×'+a.h,mp:Math.round(a.w*a.h/10000)/100});
  }
 }
}
const constrained=dims(7680,4320,2,{quality:2,resolution:150,adaptive:0},false,1,[1536,1024]);
assert.ok(constrained.w<=1536&&constrained.h<=1024&&constrained.w*constrained.h<1600000);
assert.equal(materialFilteringLevel(0,3,16),1);
assert.equal(materialFilteringLevel(1,3,16),1);
assert.equal(materialFilteringLevel(2,1,16),1);
assert.equal(materialFilteringLevel(2,2,16),2);
for(let i=0;i<120;i++)tuneResolution(100,true,60);
assert.ok(groundRenderScale<=.61&&groundRenderScale>=.6);
for(let i=0;i<300;i++)tuneResolution(1000/60,true,60);
assert.ok(groundRenderScale>.6);
console.log('Resolution size and adaptive checks:',compare);
`,ctx);
const gate=frame.slice(frame.indexOf('if(frameGround&&active){\n'),frame.indexOf('let realDt='));
assert.ok(gate.includes('nextGroundFrame'));
const simulate=new Function('t','last','targetFps','nextGroundFrame','active','frameGround',gate.replace('return;','return null;')+'return nextGroundFrame;');
function pace(refresh,target,ground=true){
 let count=0,last=0,next=0;
 for(let i=1;i<=refresh*5;i++){
  const t=i*1000/refresh,n=simulate(t,last,target,next,true,ground);
  if(n!==null){count++;last=t;next=n;}
 }
 return count/5;
}
for(const [r,t] of [[60,30],[120,30],[144,60],[240,60]]){
 assert.ok(Math.abs(pace(r,t)-Math.min(r,t))<=1,`${r}/${t} ${pace(r,t)}`);
}
for(const r of [60,120,144,165,240])assert.equal(pace(r,120,false),r,'native flight cadence');
console.log('Refresh pacing checks:',[60,120,144,165,240].map(r=>({refresh:r,flight:pace(r,120,false),walk:pace(r,60)})));
