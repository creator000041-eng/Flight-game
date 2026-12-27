// One shared atlas for all opt-in static imported meshes; no per-object
// textures or draw calls. Keep procedural scenery if image decoding fails.
// Empty model resources are the normal bundled build. A full RGBA atlas
// plus mipmaps costs 5.33 MiB; leave just the 1×1 sampler-completeness
// placeholder when there is no model that can sample it.
const importedModelAssetsAvailable=Object.keys(importedModelMeshes).length>0||Object.keys(heroModelMeshes).length>0;
let importedModelAtlasReady=false;
const importedModelAtlas=gl.createTexture();
gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,importedModelAtlas);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,0]));
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
gl.uniform1i(u.importedModelAtlas,2);gl.activeTexture(gl.TEXTURE0);
if(importedModelAssetsAvailable){
const importedModelImage=new Image();
importedModelImage.onload=()=>{
 if(gl.isContextLost()||importedModelImage.width!==1024||importedModelImage.height!==1024)return;
 const activeTexture=gl.getParameter(gl.ACTIVE_TEXTURE);
 try{
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,importedModelAtlas);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,importedModelImage);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  importedModelAtlasReady=gl.getError()===gl.NO_ERROR;
 }finally{gl.activeTexture(activeTexture);}
 if(importedModelAtlasReady&&(scenePending.size||sceneDone.length||detailCache.size||groundScenery.size)){
  for(const m of detailCache.values())gl.deleteBuffer(m.b);
  detailCache.clear();clearGroundScenery();
 }
};
importedModelImage.src='data:image/webp;base64,'+importedModelAtlasWebP;
}
