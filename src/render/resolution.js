// Framebuffer resolution is independent of world geometry and gameplay. A
// tier-aware native-pixel budget prevents high-DPI/large displays from
// allocating an enormous default framebuffer before adaptation can react.
const resolutionLimits=(()=>{
 const viewport=gl.getParameter(gl.MAX_VIEWPORT_DIMS),buffer=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),texture=gl.getParameter(gl.MAX_TEXTURE_SIZE);
 return [Math.min(viewport[0],buffer,texture),Math.min(viewport[1],buffer,texture)];
})();
function renderDimensions(cssWidth,cssHeight,dpr,ground,settings,adaptiveScale,limits){
 const width=Math.max(1,cssWidth),height=Math.max(1,cssHeight),nativeDpr=Number.isFinite(dpr)&&dpr>0?dpr:1;
 const quality=ground?settings.groundDetail:settings.quality;
 const percentage=(ground?settings.groundResolution:settings.resolution)/100;
 // Ultra/custom settings retain their extra reach up to a conservative 5.2
 // megapixels; even that cap is lowered by the driver or adaptive controller.
 const nativeCap=[1,1.5,2][quality]??1;
 const pixelCap=(quality===2&&!settings.adaptive?5200000:[920000,2400000,3600000][quality])??920000;
 const requested=nativeDpr<=nativeCap?nativeDpr:nativeCap;
 const maxRatio=Math.min(requested*percentage,Math.sqrt(pixelCap/(width*height)),limits[0]/width,limits[1]/height);
 const factor=maxRatio*(settings.adaptive?Math.max(.1,Math.min(1,adaptiveScale)):1);
 const w=Math.max(1,Math.floor(width*factor)),h=Math.max(1,Math.floor(height*factor));
 return {w,h,scale:Math.min(w/(width*nativeDpr),h/(height*nativeDpr))};
}

// Optional extension-based anisotropy improves grazing-angle sampling for
// the three material banks without touching the UV atlas or adding draws.
// On Low/Balanced the current trilinear mip filtering is unchanged.
const materialAniso=gl.getExtension('EXT_texture_filter_anisotropic');
const materialMaxAniso=materialAniso?gl.getParameter(materialAniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT):1;
let materialAnisoLevel=1;
function materialFilteringLevel(quality,textures,max){
 return quality>=2&&textures>=2?Math.max(1,Math.min(2,max||1)):1;
}
function tuneMaterialFiltering(ground){
 if(!materialAniso)return;
 const level=materialFilteringLevel(ground?cfg.groundDetail:cfg.quality,cfg.groundTextures,materialMaxAniso);
 if(level===materialAnisoLevel)return;
 materialAnisoLevel=level;
 const previous=gl.getParameter(gl.ACTIVE_TEXTURE);
 for(const [unit,texture] of [[gl.TEXTURE3,terrainMaterialTexture],[gl.TEXTURE4,objectMaterialTexture],[gl.TEXTURE5,equipmentMaterialTexture]]){
  gl.activeTexture(unit);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameterf(gl.TEXTURE_2D,materialAniso.TEXTURE_MAX_ANISOTROPY_EXT,level);
 }
 gl.activeTexture(previous);
}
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
 // The high-DPI ceilings are applied before adaptation. Permit sustained
 // overload to reach a practical pixel budget without changing scenery LODs.
 const floor=ground?[.45,.60,.65][cfg.groundDetail]??.65:.45;
 const current=ground?groundRenderScale:renderScale;
 qualityFast=rate>high?qualityFast+1:0;
 let next=current;
 if(rate<low)next=Math.max(floor,current-(rate<low*.65?.12:.06));
 else if(qualityFast>=3){next=Math.min(1,current+.05);qualityFast=0}
 if(ground)groundRenderScale=next;else renderScale=next;
}
