import bpy, math, sys
from mathutils import Vector
from pathlib import Path
# blender -b -t 6 --python tools/art/bake-studio-fir.py -- near.gltf /path/to/bakes
args=sys.argv[sys.argv.index('--')+1:]
model=Path(args[0]).resolve();output=Path(args[1]).resolve();output.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(model))
scene=bpy.context.scene
scene.render.engine='CYCLES';scene.cycles.samples=24;scene.cycles.use_denoising=False
scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
scene.world.use_nodes=True;scene.world.node_tree.nodes['Background'].inputs['Color'].default_value=(1,1,1,1);scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.85
scene.view_settings.view_transform='Standard'
bpy.ops.object.camera_add();cam=bpy.context.object;scene.camera=cam
cam.data.type='ORTHO'
for i in range(4):
    a=i*math.pi/3
    if i<3:
        scene.render.resolution_x=256;scene.render.resolution_y=512
        cam.location=(3*math.sin(a),-3*math.cos(a),.5)
        cam.rotation_euler=(Vector((0,0,.5))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=1.12
    else:
        scene.render.resolution_x=384;scene.render.resolution_y=384;cam.location=(0,0,3);cam.rotation_euler=(0,0,0);cam.data.ortho_scale=.60
    print('FRAME',i,[tuple(v) for v in cam.data.view_frame(scene=scene)],flush=True)
    scene.render.filepath=str(output/f'bake-{i}.png');bpy.ops.render.render(write_still=True)
