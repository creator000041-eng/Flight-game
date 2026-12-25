// One lossless, mipmapped atlas for the two authored fir meshes. Keep the
// existing procedural asset available if image decoding or WebGL upload fails.
let realFirAtlasReady=false;
const realFirAtlas=gl.createTexture();
gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,realFirAtlas);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,0]));
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
gl.uniform1i(u.realFirAtlas,1);gl.activeTexture(gl.TEXTURE0);
const realFirImage=new Image();
realFirImage.onload=()=>{
 if(gl.isContextLost()||realFirImage.width!==1024||realFirImage.height!==1024)return;
 const activeTexture=gl.getParameter(gl.ACTIVE_TEXTURE);
 try{
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,realFirAtlas);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,realFirImage);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  realFirAtlasReady=gl.getError()===gl.NO_ERROR;
 }finally{gl.activeTexture(activeTexture);}
 // The image normally finishes before scenery streaming begins. If it
 // arrives late, discard only the scenery caches built with the fallback.
 if(realFirAtlasReady&&(scenePending.size||sceneDone.length||detailCache.size||groundScenery.size)){
  for(const m of detailCache.values())gl.deleteBuffer(m.b);
  detailCache.clear();clearGroundScenery();
 }
};
realFirImage.src='data:image/webp;base64,'+realFirAtlasWebP;
