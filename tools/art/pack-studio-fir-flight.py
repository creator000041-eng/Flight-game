import math,base64,json,io,sys
from pathlib import Path
import numpy as np
from PIL import Image
src=Path(sys.argv[1])
out=Path(sys.argv[2]) if len(sys.argv)>2 else Path(__file__).resolve().parents[2]/'assets/models/tree-studio-fir-flight.gltf'
atlas=Image.new('RGBA',(512,512),(46,63,43,0));pos=[];uv=[]
def quad(points,rect):
 x,y,w,h=rect
 st=[((x+.5)/512,(y+.5)/512),((x+w-.5)/512,(y+.5)/512),((x+w-.5)/512,(y+h-.5)/512),((x+.5)/512,(y+h-.5)/512)]
 for ids in [(0,1,2),(0,2,3)]:
  pos.extend(points[i] for i in ids);uv.extend(st[i] for i in ids)
for i in range(4):
 im=Image.open(src/f'bake-{i}.png').convert('RGBA');W,H=im.size
 box=im.getchannel('A').getbbox();assert box and box[0]>0 and box[1]>0 and box[2]<W and box[3]<H
 # Crop only empty pixels, retain the projected real-tree dimensions.
 im=im.crop(box);im.thumbnail((154,300) if i<3 else (176,176),Image.Resampling.LANCZOS)
 x,y=(4+i*166,4) if i<3 else (4,320)
 w,h=im.size;assert x+w+3<=512 and y+h+3<=512
 pad=Image.fromarray(np.pad(np.asarray(im),((3,3),(3,3),(0,0)),mode='edge'));atlas.paste(pad,(x-3,y-3))
 l,t,r,b=box
 if i<3:
  a=i*math.pi/3;right=np.array([math.cos(a),0,-math.sin(a)])
  U=lambda px:(px/W-.5)*.56
  V=lambda py:.5+(.5-py/H)*1.12
  points=[right*U(l)+[0,V(t),0],right*U(r)+[0,V(t),0],right*U(r)+[0,V(b),0],right*U(l)+[0,V(b),0]]
 else:
  U=lambda px:(px/W-.5)*.60
  V=lambda py:(py/H-.5)*.60
  points=[(U(l),.63,V(t)),(U(r),.63,V(t)),(U(r),.63,V(b)),(U(l),.63,V(b))]
 quad(points,(x,y,w,h))
P=np.array(pos,dtype='<f4');U=np.array(uv,dtype='<f4');buf=P.tobytes()+U.tobytes();im=io.BytesIO();atlas.save(im,format='PNG',optimize=True)
d={"asset":{"version":"2.0","generator":"Sunward Fir Studio — bakes of near model"},"buffers":[{"byteLength":len(buf),"uri":"data:application/octet-stream;base64,"+base64.b64encode(buf).decode()}],
"bufferViews":[{"buffer":0,"byteOffset":0,"byteLength":P.nbytes},{"buffer":0,"byteOffset":P.nbytes,"byteLength":U.nbytes}],
"accessors":[{"bufferView":0,"componentType":5126,"count":len(P),"type":"VEC3","min":P.min(axis=0).tolist(),"max":P.max(axis=0).tolist()},{"bufferView":1,"componentType":5126,"count":len(P),"type":"VEC2"}],
"images":[{"uri":"data:image/png;base64,"+base64.b64encode(im.getvalue()).decode()}],"textures":[{"source":0,"sampler":0}],"samplers":[{"wrapS":33071,"wrapT":33071}],
"materials":[{"name":"Baked matching flight foliage","alphaMode":"MASK","alphaCutoff":.30,"doubleSided":True,"pbrMetallicRoughness":{"baseColorTexture":{"index":0},"metallicFactor":0,"roughnessFactor":1}}],
"meshes":[{"name":"Fir studio flight","primitives":[{"attributes":{"POSITION":0,"TEXCOORD_0":1},"material":0}]}],"nodes":[{"mesh":0}],"scenes":[{"nodes":[0]}],"scene":0}
out.write_text(json.dumps(d,separators=(',',':'))+'\n');print('Flight triangles',len(P)//3,'source bytes',out.stat().st_size)
