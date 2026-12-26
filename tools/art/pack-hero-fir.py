import numpy as np,math,base64,json,io,sys
from PIL import Image
from pathlib import Path
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
root=Path(sys.argv[1])
out=Path(sys.argv[2]) if len(sys.argv)>2 else Path(__file__).resolve().parents[2]/'assets/models/tree-real-fir-hero.gltf'
# Keep every one of the original twig LOD2 triangles. Simplify opaque wood
# separately, retaining whole connected large woody branches, not random faces.
wood=np.load(root/'reduced0.npz');P=wood['p'];V=wood['uv']
verts,inv=np.unique(np.round(P.reshape(-1,3),5),axis=0,return_inverse=True);inv=inv.reshape(-1,3)
x=inv.ravel();y=inv[:,[1,2,0]].ravel();nc,labs=connected_components(coo_matrix((np.ones(len(x)),(x,y)),shape=(len(verts),len(verts))),directed=False)
labels=labs[inv[:,0]];area=np.linalg.norm(np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]),axis=1)*.5
value=np.bincount(labels,weights=area,minlength=nc);counts=np.bincount(labels,minlength=nc)
chosen=[];n=0
for i in np.argsort(-value):
 if n+counts[i]<=750:chosen.append(i);n+=counts[i]
keep=np.isin(labels,chosen)
wood=(P[keep],V[keep])
trunk=np.load(root/'reduced1.npz');dead=np.load(root/'reduced3.npz');foliage=np.load(root/'source2.npz')
# A full photographed twig atlas is retained at 768 px. Two-by-four bark
# repeats get a dedicated opaque 240 x 960 strip with gutters.
S=1024;atlas=Image.new('RGBA',(S,S),(35,44,29,0))
twig=Image.open(root/'twig_diff.jpg').convert('RGBA');twig.putalpha(Image.open(root/'twig_alpha.png').convert('L'))
twig=twig.resize((760,760),Image.Resampling.LANCZOS)
atlas.paste(Image.fromarray(np.pad(np.asarray(twig),((4,4),(4,4),(0,0)),mode='edge')),(0,0))
bark=Image.open(root/'bark_diff.jpg').convert('RGBA').resize((120,240),Image.Resampling.LANCZOS)
img=Image.fromarray(np.tile(np.asarray(bark),(4,2,1)))
atlas.paste(Image.fromarray(np.pad(np.asarray(img),((4,4),(4,4),(0,0)),mode='edge')),(768,0))
def twiguv(uv):
 return np.stack([(4.5+uv[...,0]*759)/S,(4.5+(1-uv[...,1])*759)/S],axis=-1)
def barkuv(uv):
 return np.stack([(772.5+uv[...,0]*239)/S,(4.5+uv[...,1]*959)/S],axis=-1)
def trunkuv(pos):
 flat=pos.reshape(-1,3)
 # UV cylinder follows the slightly curved original trunk centreline.
 z=flat[:,2];levels=[];centers=[]
 for k in range(20):
  m=(z>=z.min()+k/20*(z.max()-z.min()))&(z<=z.min()+(k+1)/20*(z.max()-z.min()))
  if np.sum(m)>4:
   a=flat[m];levels.append(a[:,2].mean());centers.append((a[:,:2].min(axis=0)+a[:,:2].max(axis=0))/2)
 C=np.asarray(centers);cx,cy=[np.interp(z,levels,C[:,i]) for i in range(2)]
 u=(np.arctan2(flat[:,1]-cy,flat[:,0]-cx)/(2*np.pi)+.5).reshape(-1,3)
 seam=np.ptp(u,axis=1)>.5;u[seam]=np.where(u[seam]<.5,u[seam]+1,u[seam])
 # Single turn is repeated in second column to avoid seams.
 v=(1-(z-z.min())/(z.max()-z.min())).reshape(-1,3)
 return barkuv(np.stack([u*.5,v],axis=-1))
def twigwood(uv):
 # Keep UV interpolation within one of the repeated bark strips.
 return barkuv(np.stack([np.clip(uv[...,0],0,1)*.5,np.clip(1-uv[...,1],0,1)*.25+.25],axis=-1))
P=[];U=[]
for p,u,name in [(foliage['p'],twiguv(foliage['uv']),'foliage'),(trunk['p'],trunkuv(trunk['p']),'trunk'),(wood[0],twigwood(wood[1]),'main branches'),(dead['p'],twigwood(dead['uv']),'dead branches')]:
 print(name,len(p));p=p.reshape(-1,3);p=p[:,[0,2,1]];p[:,2]*=-1;P.append(p);U.append(u.reshape(-1,2))
P=np.concatenate(P).astype('<f4');U=np.concatenate(U).astype('<f4')
assert len(P)//3<=20000
# Indexed positions and per-corner UVs preserve the original shape and map.
comb=np.c_[P,U];v,indices=np.unique(np.round(comb,6),axis=0,return_inverse=True)
P=v[:,:3].astype('<f4');U=v[:,3:].astype('<f4');I=indices.astype('<u2' if len(v)<65536 else '<u4');raw=P.tobytes()+U.tobytes()+I.tobytes()
atlas.thumbnail((512,512),Image.Resampling.LANCZOS)
im=io.BytesIO();atlas.save(im,format='PNG',optimize=True)
d={"asset":{"version":"2.0","generator":"Poly Haven Fir Tree 01 variation B LOD2, CC0; original foliage, selectively simplified wood"},"buffers":[{"byteLength":len(raw),"uri":"data:application/octet-stream;base64,"+base64.b64encode(raw).decode()}],"bufferViews":[{"buffer":0,"byteOffset":0,"byteLength":P.nbytes},{"buffer":0,"byteOffset":P.nbytes,"byteLength":U.nbytes},{"buffer":0,"byteOffset":P.nbytes+U.nbytes,"byteLength":I.nbytes}],
"accessors":[{"bufferView":0,"componentType":5126,"count":len(P),"type":"VEC3","min":P.min(axis=0).tolist(),"max":P.max(axis=0).tolist()},{"bufferView":1,"componentType":5126,"count":len(U),"type":"VEC2"},{"bufferView":2,"componentType":5123 if I.dtype.itemsize==2 else 5125,"count":len(I),"type":"SCALAR"}],
"images":[{"uri":"data:image/png;base64,"+base64.b64encode(im.getvalue()).decode()}],"textures":[{"source":0,"sampler":0}],"samplers":[{"wrapS":33071,"wrapT":33071}],
"materials":[{"name":"Original fir foliage and bark","alphaMode":"MASK","alphaCutoff":.25,"doubleSided":True,"pbrMetallicRoughness":{"baseColorTexture":{"index":0},"metallicFactor":0,"roughnessFactor":1}}],
"meshes":[{"name":"Poly Haven fir B — close detail","primitives":[{"attributes":{"POSITION":0,"TEXCOORD_0":1},"indices":2,"material":0}]}],"nodes":[{"mesh":0}],"scenes":[{"nodes":[0]}],"scene":0}
out.write_text(json.dumps(d,separators=(',',':'))+'\n')
print('Total triangles',len(I)//3,'unique vertices',len(v),'source bytes',out.stat().st_size)
