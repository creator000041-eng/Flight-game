// New resources are automatically sampled in the development grove, but
// cap each preview model so an artist cannot accidentally scatter a film mesh.
const importedPreviewModels=Object.keys(importedModelMeshes).filter(id=>!id.startsWith('tree-')&&importedModelMeshes[id].length<=512*15);
function importedPreviewInstance(arr,x,y,z,height,phase,shade,pick){
 if(!importedPreviewModels.length)return false;
 const id=importedPreviewModels[Math.min(importedPreviewModels.length-1,Math.floor(pick*importedPreviewModels.length))];
 return emitImportedModel(arr,id,x,y,z,height,phase,shade,id==='sapling-lod'?.057:0);
}
// Static imported meshes share the existing six-float scenery vertex stream.
// Generated coordinates have unit height, centred X/Z, and ground-level Y.
function emitImportedModel(arr,id,x,y,z,height,phase,shade=.5,groundOffset=0,widthFactor=1){
 const a=Object.prototype.hasOwnProperty.call(importedModelMeshes,id)?importedModelMeshes[id]:null;
 return emitPackedTree(arr,a,x,y,z,height,phase,shade,groundOffset,widthFactor);
}
function emitPackedTree(arr,a,x,y,z,height,phase,shade=.5,groundOffset=0,widthFactor=1){
 if(!a||!Number.isFinite(height)||height<=0)return false;
 const cs=Math.cos(phase),sn=Math.sin(phase),color=28+Math.max(.02,Math.min(.98,shade));
 for(let i=0;i<a.length;i+=5){
  const X=a[i]*.0001*height*widthFactor,Y=(a[i+1]*.0001-groundOffset)*height,Z=a[i+2]*.0001*height*widthFactor;
  arr.push(x+X*cs-Z*sn,y+Y,z+X*sn+Z*cs,color,2+a[i+3]+.125,2+a[i+4]+.125);
 }
 return true;
}
