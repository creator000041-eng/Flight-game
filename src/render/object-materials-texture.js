// RGBA channels are independent grayscale detail maps (bark, timber, plaster,
// slate), not a transparent color image. Power-of-two repeat/mips avoid atlas
// seams and don't use separate texture fetches for each biome.
let objectMaterialsReady=false;
const objectMaterialTexture=gl.createTexture();
gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,objectMaterialTexture);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,128,128]));
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
gl.uniform1i(u.objectMaterials,4);gl.uniform1f(u.objectMaterialsReady,0);gl.activeTexture(gl.TEXTURE0);
const objectMaterialImage=new Image();
objectMaterialImage.onload=()=>{
 if(gl.isContextLost()||objectMaterialImage.width!==256||objectMaterialImage.height!==256)return;
 const activeTexture=gl.getParameter(gl.ACTIVE_TEXTURE),previousProgram=gl.getParameter(gl.CURRENT_PROGRAM),
  unpack=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL),colorSpace=gl.getParameter(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL);
 try{
  gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,objectMaterialTexture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,objectMaterialImage);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  objectMaterialsReady=gl.getError()===gl.NO_ERROR;
  gl.useProgram(program);gl.uniform1f(u.objectMaterialsReady,objectMaterialsReady?1:0);
 }finally{
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,unpack);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,colorSpace);
  gl.useProgram(previousProgram);gl.activeTexture(activeTexture);
 }
};
objectMaterialImage.src='data:image/png;base64,'+objectDetailPNG;
