// Main renderer only. Packed little-endian signed 16-bit hero scenery coordinates.
const heroModelData={};
const heroModelMeshes=Object.fromEntries(Object.entries(heroModelData).map(([id,s])=>{const a=atob(s),out=new Int16Array(a.length/2);for(let i=0;i<out.length;i++)out[i]=a.charCodeAt(i*2)|(a.charCodeAt(i*2+1)<<8);return [id,out];}));
