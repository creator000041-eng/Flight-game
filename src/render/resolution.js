function tuneResolution(ms,ground,target){
 if(!active||document.hidden||!cfg.adaptive||ms>5000||ground!==qualityGround){
  qualityMs=qualityFrames=qualityFast=0;qualityGround=ground;return;
 }
 // A single shader compilation should not lower quality. Repeated long
 // frames still have to engage the adaptive floor on software renderers.
 qualityMs+=Math.min(ms,250);qualityFrames++;
 if(qualityMs<1000)return;
 const rate=1000*qualityFrames/qualityMs;
 qualityFrames=qualityMs=0;
 const low=ground?Math.min(43,target*.85):38;
 const high=ground?Math.min(55,target*.96):55;
 const floor=ground?[.45,.70,.80][cfg.groundDetail]??.80:.45;
 const current=ground?groundRenderScale:renderScale;
 qualityFast=rate>high?qualityFast+1:0;
 let next=current;
 if(rate<low)next=Math.max(floor,current-(rate<low*.65?.12:.06));
 else if(qualityFast>=3){next=Math.min(1,current+.05);qualityFast=0}
 if(ground)groundRenderScale=next;else renderScale=next;
}
