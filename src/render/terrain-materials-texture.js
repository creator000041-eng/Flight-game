// RGBA channels are independent grayscale detail maps (rock, grass, sand,
// snow), not a transparent color image. Power-of-two repeat/mips avoid atlas
// seams and don't use separate texture fetches for each biome.
let terrainMaterialsReady=false;
const terrainMaterialTexture=gl.createTexture();
gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,terrainMaterialTexture);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,128,128]));
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
gl.uniform1i(u.terrainMaterials,3);gl.uniform1f(u.terrainMaterialsReady,0);gl.activeTexture(gl.TEXTURE0);
const terrainMaterialImage=new Image();
terrainMaterialImage.onload=()=>{
 if(gl.isContextLost()||terrainMaterialImage.width!==256||terrainMaterialImage.height!==256)return;
 const activeTexture=gl.getParameter(gl.ACTIVE_TEXTURE),previousProgram=gl.getParameter(gl.CURRENT_PROGRAM),
  unpack=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL),colorSpace=gl.getParameter(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL);
 try{
  gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,terrainMaterialTexture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,terrainMaterialImage);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  terrainMaterialsReady=gl.getError()===gl.NO_ERROR;
  gl.useProgram(program);gl.uniform1f(u.terrainMaterialsReady,terrainMaterialsReady?1:0);
 }finally{
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,unpack);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,colorSpace);
  gl.useProgram(previousProgram);gl.activeTexture(activeTexture);
 }
};
terrainMaterialImage.src='data:image/png;base64,'+terrainDetailPNG;
