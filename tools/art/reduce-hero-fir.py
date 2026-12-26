import bpy,bmesh,numpy as np,sys
from pathlib import Path
root=Path(sys.argv[sys.argv.index("--")+1]).resolve();root.mkdir(parents=True,exist_ok=True)
obj=bpy.data.objects['fir_tree_01_b_LOD2'];source=obj.data.copy()
# Blender 4.4 stores the original UVMap as a generic CORNER-vector attribute.
# Copy those exact two components into a normal UV layer before simplifying.
a=source.attributes['UVMap'];raw=np.empty(len(a.data)*3,dtype='f4');a.data.foreach_get('vector',raw)
tex=source.uv_layers.new(name='GameUV');tex.data.foreach_set('uv',raw.reshape(-1,3)[:,:2].copy().ravel())
for i,target in [(0,650),(1,1050),(3,250)]:
    me=source.copy();bm=bmesh.new();bm.from_mesh(me)
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index!=i],context='FACES')
    bm.to_mesh(me);bm.free();me.update()
    ob=bpy.data.objects.new(f'Reduced-{i}',me);bpy.context.scene.collection.objects.link(ob);me.calc_loop_triangles()
    mod=ob.modifiers.new('Game-detail decimation','DECIMATE');mod.ratio=min(1,target/len(me.loop_triangles));mod.use_collapse_triangulate=True
    deps=bpy.context.evaluated_depsgraph_get();ev=ob.evaluated_get(deps);m=ev.to_mesh();m.calc_loop_triangles()
    p=np.empty(len(m.vertices)*3,dtype='f4');m.vertices.foreach_get('co',p);p=p.reshape(-1,3)
    u=np.empty(len(m.loops)*2,dtype='f4');m.uv_layers['GameUV'].data.foreach_get('uv',u);u=u.reshape(-1,2)
    ids=np.array([tuple(t.vertices) for t in m.loop_triangles]);loops=np.array([tuple(t.loops) for t in m.loop_triangles])
    print('REDUCED',i,len(ids),'uv bounds',u.min(axis=0),u.max(axis=0),flush=True)
    np.savez_compressed(root/f'reduced{i}.npz',p=p[ids],uv=u[loops])
    ev.to_mesh_clear();bpy.data.objects.remove(ob,do_unlink=True);bpy.data.meshes.remove(me)
