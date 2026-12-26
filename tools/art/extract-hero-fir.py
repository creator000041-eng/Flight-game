import bpy, numpy as np, collections,sys
from pathlib import Path
root=Path(sys.argv[sys.argv.index("--")+1]).resolve();root.mkdir(parents=True,exist_ok=True)
o=bpy.data.objects['fir_tree_01_b_LOD2'];m=o.data
p=np.empty(len(m.vertices)*3,dtype=np.float32);m.vertices.foreach_get('co',p);p=p.reshape(-1,3)
a=m.attributes['UVMap'];uv=np.empty(len(a.data)*3,dtype=np.float32);a.data.foreach_get('vector',uv);uv=uv.reshape(-1,3)[:,:2]
m.calc_loop_triangles()
for i in range(4):
 t=[t for t in m.loop_triangles if t.material_index==i];ids=np.array([tuple(t.vertices) for t in t]);loops=np.array([tuple(t.loops) for t in t]);u=uv[loops];xyz=p[ids];print('MAT',i,'tris',len(t),'uv',u.min(axis=(0,1)),u.max(axis=(0,1)),'pos',xyz.min(axis=(0,1)),xyz.max(axis=(0,1)),'base',xyz[xyz[:,:,2]<.3].min(axis=0) if np.any(xyz[:,:,2]<.3) else None,xyz[xyz[:,:,2]<.3].max(axis=0) if np.any(xyz[:,:,2]<.3) else None)
 np.savez_compressed(root/f'source{i}.npz',p=xyz,uv=u)
