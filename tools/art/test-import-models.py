"""Importer regression; run with Python + Pillow + NumPy."""
import importlib.util
import json
import shutil
import struct
import tempfile
from pathlib import Path
import numpy as np

spec=importlib.util.spec_from_file_location("import_models",Path(__file__).with_name("import-models.py"))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
source=m.FOLDER/"Sapling-LOD.gltf"
with tempfile.TemporaryDirectory() as d:
    root=Path(d);m.FOLDER=root/"models";m.FOLDER.mkdir();m.MODELS=root/"models.js";m.ATLAS=root/"atlas.js"
    shutil.copy(source,m.FOLDER/source.name)
    doc,buffers=m.read_document(source)
    parts,images,count=m.import_model(source)
    assert count==10 and len(images)==2
    xyz=np.concatenate([p[1] for p in parts]);assert abs(xyz[:,1].min())<1e-9 and abs(xyz[:,1].max()-1)<1e-9
    assert all(img.getchannel("A").getextrema()==(0,255) for img in images.values())
    m.compile_models();first=(m.MODELS.read_bytes(),m.ATLAS.read_bytes())
    # Equivalent binary GLB overrides the fallback glTF by stem and exercises
    # embedded image buffer views and node transform handling.
    doc["buffers"][0].pop("uri")
    raw=buffers[0];binary=raw+b"\0"*((-len(raw))%4)
    text=json.dumps(doc,separators=(",",":")).encode();text+=b" "*((-len(text))%4)
    glb=struct.pack("<4sII",b"glTF",2,12+8+len(text)+8+len(binary))+struct.pack("<I4s",len(text),b"JSON")+text+struct.pack("<I4s",len(binary),b"BIN\0")+binary
    (m.FOLDER/"Sapling-LOD.glb").write_bytes(glb)
    m.compile_models();assert first==(m.MODELS.read_bytes(),m.ATLAS.read_bytes())
    (m.FOLDER/"Another-Tree.glb").write_bytes(glb)
    m.compile_models()
    models=json.loads(m.MODELS.read_text().split("const importedModelMeshes=")[1].rstrip().rstrip(";"))
    assert set(models)=={"sapling-lod","another-tree"} and all(len(a)==10*15 for a in models.values())
    before=m.MODELS.read_bytes(),m.ATLAS.read_bytes()
    (m.FOLDER/"Broken.glb").write_bytes(b"Not a GLB")
    try:m.compile_models()
    except ValueError:pass
    else:raise AssertionError("Invalid input should fail")
    assert before==(m.MODELS.read_bytes(),m.ATLAS.read_bytes()),"Failed import replaced compiled output"
print("GLB parity, transforms, multi-model atlas and atomic failure checks passed.")
