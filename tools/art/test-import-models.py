"""Importer regression; run with Python + Pillow + NumPy."""
import base64
import copy
import importlib.util
import json
import struct
import tempfile
from pathlib import Path
import numpy as np
from PIL import Image

spec=importlib.util.spec_from_file_location("import_models",Path(__file__).with_name("import-models.py"))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
source=next(p for p in (m.FOLDER/"Sapling-LOD.glb",m.FOLDER/"Sapling-LOD.gltf") if p.exists())

def glb_bytes(doc, raw):
    d=copy.deepcopy(doc)
    d["buffers"][0].pop("uri",None)
    binary=raw+b"\0"*((-len(raw))%4)
    text=json.dumps(d,separators=(",",":")).encode();text+=b" "*((-len(text))%4)
    return struct.pack("<4sII",b"glTF",2,12+8+len(text)+8+len(binary))+struct.pack("<I4s",len(text),b"JSON")+text+struct.pack("<I4s",len(binary),b"BIN\0")+binary

with tempfile.TemporaryDirectory() as d:
    root=Path(d);m.FOLDER=root/"models";m.FOLDER.mkdir();m.MODELS=root/"models.js";m.ATLAS=root/"atlas.js"
    doc,buffers=m.read_document(source)
    parts,images,count=m.import_model(source)
    assert 0<count<=512 and len(images)==2
    xyz=np.concatenate([p[1] for p in parts]);assert abs(xyz[:,1].min())<1e-9 and abs(xyz[:,1].max()-1)<1e-9
    assert all(img.getchannel("A").getextrema()==(0,255) for img in images.values())
    # Make equivalent embedded JSON and binary versions even if the checked-in
    # source is updated by the owner from the old example to a newer GLB.
    embedded=copy.deepcopy(doc)
    embedded["buffers"][0]["uri"]="data:application/octet-stream;base64,"+base64.b64encode(buffers[0]).decode()
    (m.FOLDER/"Sapling-LOD.gltf").write_text(json.dumps(embedded))
    m.compile_models();first=(m.MODELS.read_bytes(),m.ATLAS.read_bytes())
    glb=glb_bytes(doc,buffers[0])
    (m.FOLDER/"Sapling-LOD.glb").write_bytes(glb)
    m.compile_models();assert first==(m.MODELS.read_bytes(),m.ATLAS.read_bytes())
    (m.FOLDER/"Another-Tree.glb").write_bytes(glb)
    m.compile_models()
    models=json.loads(m.MODELS.read_text().split("const importedModelMeshes=")[1].rstrip().rstrip(";"))
    assert set(models)=={"sapling-lod","another-tree"} and all(len(a)==count*15 for a in models.values())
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
    # End-to-end atlas build with a transformed GLB.
    (m.FOLDER/"Transformed.glb").write_bytes(transformed.read_bytes())
    m.compile_models()
    models=json.loads(m.MODELS.read_text().split("const importedModelMeshes=")[1].rstrip().rstrip(";"))
    assert len(models["transformed"])==count*15
    assert all(0<v<1024 for k,v in enumerate(models["transformed"]) if k%5 in (3,4))
    before=m.MODELS.read_bytes(),m.ATLAS.read_bytes()
    ext["extensionsRequired"]=["KHR_draco_mesh_compression"]
    (m.FOLDER/"Broken.glb").write_bytes(glb_bytes(ext,buffers[0]))
    try:m.compile_models()
    except ValueError as e: assert "KHR_draco_mesh_compression" in str(e)
    else:raise AssertionError("Unsupported input should fail")
    assert before==(m.MODELS.read_bytes(),m.ATLAS.read_bytes()),"Failed import replaced compiled output"
    (m.FOLDER/"Broken.glb").write_bytes(b"Not a GLB")
    try:m.compile_models()
    except ValueError:pass
    else:raise AssertionError("Invalid input should fail")
    assert before==(m.MODELS.read_bytes(),m.ATLAS.read_bytes()),"Failed import replaced compiled output"
print("GLB parity, required texture transforms, UV wrapping, multi-model atlas and atomic failure checks passed.")
