// Independent grayscale detail maps: bare metal, paint, rubber, woven fabric.
// A compact bank with repeat and mip filtering; no external runtime assets.
let equipmentMaterialsReady=false;
const equipmentMaterialTexture=gl.createTexture();
gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,equipmentMaterialTexture);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,128,128]));
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
gl.uniform1i(u.equipmentMaterials,5);gl.uniform1f(u.equipmentMaterialsReady,0);gl.activeTexture(gl.TEXTURE0);
const equipmentMaterialImage=new Image();
equipmentMaterialImage.onload=()=>{
 if(gl.isContextLost()||equipmentMaterialImage.width!==256||equipmentMaterialImage.height!==256)return;
 const activeTexture=gl.getParameter(gl.ACTIVE_TEXTURE),previousProgram=gl.getParameter(gl.CURRENT_PROGRAM),
  unpack=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL),colorSpace=gl.getParameter(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL);
 try{
  gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,equipmentMaterialTexture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,equipmentMaterialImage);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  equipmentMaterialsReady=gl.getError()===gl.NO_ERROR;
  gl.useProgram(program);gl.uniform1f(u.equipmentMaterialsReady,equipmentMaterialsReady?1:0);
 }finally{
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,unpack);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,colorSpace);
  gl.useProgram(previousProgram);gl.activeTexture(activeTexture);
 }
};
equipmentMaterialImage.src='data:image/png;base64,'+equipmentDetailPNG;
