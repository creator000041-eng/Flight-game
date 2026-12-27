"""Importer regression; run with Python + Pillow + NumPy."""
import base64
import copy
import importlib.util
import io
import json
import struct
import tempfile
from pathlib import Path
import numpy as np
from PIL import Image

spec=importlib.util.spec_from_file_location("import_models",Path(__file__).with_name("import-models.py"))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)

def glb_bytes(doc, raw):
    d=copy.deepcopy(doc)
    d["buffers"][0].pop("uri",None)
    binary=raw+b"\0"*((-len(raw))%4)
    text=json.dumps(d,separators=(",",":")).encode();text+=b" "*((-len(text))%4)
    return struct.pack("<4sII",b"glTF",2,12+8+len(text)+8+len(binary))+struct.pack("<I4s",len(text),b"JSON")+text+struct.pack("<I4s",len(binary),b"BIN\0")+binary

with tempfile.TemporaryDirectory() as d:
    root=Path(d);m.FOLDER=root/"models";m.FOLDER.mkdir();m.MODELS=root/"models.js";m.ATLAS=root/"atlas.js";m.HERO_MODELS=root/"hero.js"
    # Empty model folders are valid; a tiny generated fixture keeps import
    # coverage independent of any production/test-yard model file.
    m.compile_models()
    assert "const importedModelMeshes={};" in m.MODELS.read_text()
    assert "const importedHeroCounts={};" in m.MODELS.read_text()
    pos=np.array([[-.5,0,0],[.5,0,0],[.5,1,0],[-.5,1,0]],dtype="<f4")
    uv=np.array([[0,1],[1,1],[1,0],[0,0]],dtype="<f4")
    ix=np.array([0,1,2,0,2,3],dtype="<u2")
    arr=[pos,uv,ix];raw=b"".join(a.tobytes() for a in arr)
    imgs=[]
    for col in [(90,145,62),(140,172,74)]:
        px=np.full((4,4,4),255,dtype="u1");px[:,:,:3]=col;px[0,0,3]=0
        png=io.BytesIO();Image.fromarray(px).save(png,format="PNG")
        imgs.append({"uri":"data:image/png;base64,"+base64.b64encode(png.getvalue()).decode()})
    doc={"asset":{"version":"2.0"},"buffers":[{"byteLength":len(raw)}],
         "bufferViews":[{"buffer":0,"byteOffset":sum(a.nbytes for a in arr[:i]),"byteLength":a.nbytes} for i,a in enumerate(arr)],
         "accessors":[{"bufferView":0,"componentType":5126,"count":4,"type":"VEC3"},{"bufferView":1,"componentType":5126,"count":4,"type":"VEC2"},{"bufferView":2,"componentType":5123,"count":6,"type":"SCALAR"}],
         "images":imgs,"textures":[{"source":0},{"source":1}],
         "materials":[{"pbrMetallicRoughness":{"baseColorTexture":{"index":i}},"alphaMode":"MASK","alphaCutoff":.5} for i in (0,1)],
         "meshes":[{"primitives":[{"attributes":{"POSITION":0,"TEXCOORD_0":1},"indices":2,"material":i}]} for i in (0,1)],
         "nodes":[{"mesh":0},{"mesh":1,"translation":[0,0,.15],"rotation":[0,.70710678,0,.70710678]}],
         "scenes":[{"nodes":[0,1]}],"scene":0}
    source=root/"Fixture.glb";source.write_bytes(glb_bytes(doc,raw))
    doc,buffers=m.read_document(source)
    parts,images,count=m.import_model(source)
    assert 0<count<=512 and len(images)==2
    xyz=np.concatenate([p[1] for p in parts]);assert abs(xyz[:,1].min())<1e-9 and abs(xyz[:,1].max()-1)<1e-9
    assert all(img.getchannel("A").getextrema()==(0,255) for img in images.values())
    # Make equivalent embedded JSON and binary versions even if the checked-in
    # source is updated by the owner from the old example to a newer GLB.
    embedded=copy.deepcopy(doc)
    embedded["buffers"][0]["uri"]="data:application/octet-stream;base64,"+base64.b64encode(buffers[0]).decode()
    (m.FOLDER/"Fixture-Tree.gltf").write_text(json.dumps(embedded))
    m.compile_models();first=(m.MODELS.read_bytes(),m.ATLAS.read_bytes())
    glb=glb_bytes(doc,buffers[0])
    (m.FOLDER/"Fixture-Tree.glb").write_bytes(glb)
    m.compile_models();assert first==(m.MODELS.read_bytes(),m.ATLAS.read_bytes())
    (m.FOLDER/"Another-Tree.glb").write_bytes(glb)
    m.compile_models()
    models=json.loads(m.MODELS.read_text().split("const importedModelMeshes=")[1].split(";\n",1)[0])
    assert set(models)=={"fixture-tree","another-tree"} and all(len(a)==count*15 for a in models.values())
    assert models["fixture-tree"]==models["another-tree"],"Identical textures share atlas locations"
    # Required texture transform (including a secondary UV set), tiling and
    # sampler wrapping must not change geometry or the other material.
    ext=copy.deepcopy(doc);ext["extensionsRequired"]=["KHR_texture_transform"]
    ext["extensionsUsed"]=list(set(ext.get("extensionsUsed",[]))|{"KHR_texture_transform"})
    material_index=next(i for i in images if i is not None)
    info=ext["materials"][material_index]["pbrMetallicRoughness"]["baseColorTexture"]
    info["extensions"]={"KHR_texture_transform":{"offset":[-.25,.2],"scale":[2,3],"texCoord":1}}
    for mesh in ext["meshes"]:
        for primitive in mesh["primitives"]:
            if primitive.get("material")==material_index:
                primitive["attributes"]["TEXCOORD_1"]=primitive["attributes"]["TEXCOORD_0"]
    transformed=root/"Transformed.glb";transformed.write_bytes(glb_bytes(ext,buffers[0]))
    transformed_parts,transformed_images,n=m.import_model(transformed)
    assert n==count
    target=np.concatenate([uv*[2,3]+[-.25,.2] for i,_,uv in parts if i==material_index])
    lo=np.floor(target.min(axis=0));span=np.maximum(lo+1,np.ceil(target.max(axis=0)))-lo
    for (i,pos,uv),(j,p,u) in zip(parts,transformed_parts):
        assert i==j and np.array_equal(pos,p)
        if i==material_index: assert np.allclose(u,(uv*[2,3]+[-.25,.2]-lo)/span)
        else: assert np.array_equal(uv,u) and images[i].tobytes()==transformed_images[i].tobytes()
    assert max(transformed_images[material_index].size)<=m.MAX_SIDE
    # Test a distinctive texture, negative/tiled UVs, repeat/mirror/clamp
    # and a rotated transform independently of the atlas's image compression.
    tile=np.array([[[255,0,0,255],[0,255,0,255]],[[0,0,255,255],[255,255,0,255]]],dtype=np.uint8)
    uv=np.array([[-1,0],[2,1]])
    for mode,expected in [(10497,[0,1,0,1,0,1]),(33648,[1,0,0,1,1,0]),(33071,[0,0,0,1,1,1])]:
        baked,lo,span=m.bake_uv_range(Image.fromarray(tile),uv,{"wrapS":mode})
        assert np.array_equal(np.asarray(baked),tile[:,expected])
        assert np.array_equal(lo,[-1,0]) and np.array_equal(span,[3,1])
    assert np.allclose(m.texture_transform(np.array([[1.,.5]]),{"extensions":{"KHR_texture_transform":{"scale":[2,3],"rotation":np.pi/2,"offset":[.25,.5]}}}),[[-1.25,2.5]])
    # Blender can emit an all-white COLOR_0 and texCoord=-1 when the
    # bark uses generated coordinates rather than an actual UV map.
    ring=np.array([[1,0,0],[0,0,1],[-1,0,0],[0,0,-1]],dtype="<f4")
    tube=np.concatenate([ring,ring+[0,12,0]]).astype("<f4")
    ids=np.array([j for i in range(4) for j in (i,(i+1)%4,i+4,(i+1)%4,(i+1)%4+4,i+4)],dtype="<u2")
    white=np.full((8,4),255,dtype="u1")
    arrays=[tube,ids,white];raw=b"".join(a.tobytes() for a in arrays)
    png=io.BytesIO();Image.fromarray(tile).save(png,format="PNG")
    tube_doc={
        "asset":{"version":"2.0"},"buffers":[{"byteLength":len(raw)}],
        "bufferViews":[{"buffer":0,"byteOffset":sum(a.nbytes for a in arrays[:i]),"byteLength":a.nbytes} for i,a in enumerate(arrays)],
        "accessors":[{"bufferView":0,"componentType":5126,"count":8,"type":"VEC3"},
                     {"bufferView":1,"componentType":5123,"count":len(ids),"type":"SCALAR"},
                     {"bufferView":2,"componentType":5121,"count":8,"type":"VEC4","normalized":True}],
        "images":[{"uri":"data:image/png;base64,"+base64.b64encode(png.getvalue()).decode()}],
        "textures":[{"source":0}],
        "materials":[{"pbrMetallicRoughness":{"baseColorTexture":{"index":0,"texCoord":-1,"extensions":{"KHR_texture_transform":{"scale":[1.4,1.4],"offset":[0,-.4]}}}}}],
        "extensionsUsed":["KHR_texture_transform"],"extensionsRequired":["KHR_texture_transform"],
        "meshes":[{"primitives":[{"attributes":{"POSITION":0,"COLOR_0":2},"indices":1,"material":0}]}],
        "nodes":[{"mesh":0,"name":"Test-Trunk"}],"scenes":[{"nodes":[0]}]
    }
    tube_file=root/"Bark.glb";tube_file.write_bytes(glb_bytes(tube_doc,raw))
    bark_parts,bark_images,bark_count=m.import_model(tube_file)
    assert bark_count==8 and len(bark_images)==1
    assert np.isfinite(bark_parts[0][2]).all() and np.ptp(bark_parts[0][2],axis=0).min()>.2
    assert (bark_parts[0][2]>=0).all() and (bark_parts[0][2]<=1).all()
    # Don't silently discard actual color data or an ordinary missing UV map.
    nonwhite=bytearray(raw);nonwhite[-1]=128
    tube_file.write_bytes(glb_bytes(tube_doc,nonwhite))
    try:m.import_model(tube_file)
    except ValueError as e: assert "non-white vertex colors" in str(e)
    else:raise AssertionError("Non-white vertex colors must not be ignored")
    tube_doc["materials"][0]["pbrMetallicRoughness"]["baseColorTexture"]["texCoord"]=0
    tube_file.write_bytes(glb_bytes(tube_doc,raw))
    try:m.import_model(tube_file)
    except ValueError as e: assert "missing TEXCOORD_0" in str(e)
    else:raise AssertionError("Ordinary missing UV map must be reported")
    # A nearly horizontal mesh doesn't safely admit an automatic trunk map.
    try:m.cylindrical_uv(ring,np.array([0,1,2]),{})
    except ValueError as e: assert "Smart UV Project" in str(e)
    else:raise AssertionError("Invalid cylindrical projection must fail")
    # End-to-end atlas build with a transformed GLB.
    (m.FOLDER/"Transformed.glb").write_bytes(transformed.read_bytes())
    m.compile_models()
    models=json.loads(m.MODELS.read_text().split("const importedModelMeshes=")[1].split(";\n",1)[0])
    assert len(models["transformed"])==count*15
    assert all(0<v<1024 for k,v in enumerate(models["transformed"]) if k%5 in (3,4))
    (m.FOLDER/"tree-test-hero.glb").write_bytes(glb)
    m.compile_models()
    counts=json.loads(m.MODELS.read_text().split("const importedHeroCounts=")[1].rstrip().rstrip(";"))
    assert counts=={"tree-test-hero":count}
    assert "tree-test-hero" not in json.loads(m.MODELS.read_text().split("const importedModelMeshes=")[1].split(";\n",1)[0])
    hero=json.loads(m.HERO_MODELS.read_text().split("const heroModelData=")[1].split(";\n",1)[0])
    assert len(np.frombuffer(base64.b64decode(hero["tree-test-hero"]),dtype="<i2"))==count*15
    before=m.MODELS.read_bytes(),m.ATLAS.read_bytes(),m.HERO_MODELS.read_bytes()
    ext["extensionsRequired"]=["KHR_draco_mesh_compression"]
    (m.FOLDER/"Broken.glb").write_bytes(glb_bytes(ext,buffers[0]))
    try:m.compile_models()
    except ValueError as e: assert "KHR_draco_mesh_compression" in str(e)
    else:raise AssertionError("Unsupported input should fail")
    assert before==(m.MODELS.read_bytes(),m.ATLAS.read_bytes(),m.HERO_MODELS.read_bytes()),"Failed import replaced compiled output"
    (m.FOLDER/"Broken.glb").write_bytes(b"Not a GLB")
    try:m.compile_models()
    except ValueError:pass
    else:raise AssertionError("Invalid input should fail")
    assert before==(m.MODELS.read_bytes(),m.ATLAS.read_bytes(),m.HERO_MODELS.read_bytes()),"Failed import replaced compiled output"
print("GLB parity, required texture transforms, UV wrapping, generated bark UVs, white vertex colors, multi-model atlas and atomic failure checks passed.")
