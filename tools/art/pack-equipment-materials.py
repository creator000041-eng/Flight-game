"""Pack four CC0 equipment detail channels from verified Poly Haven maps."""
import base64, hashlib, io, sys
from pathlib import Path
import numpy as np
from PIL import Image

SOURCES = [
    ('metal_plate_02', '531b7e067dc537e0b3c7962175e04ffd', (300, 180, 428, 308), 3.5),
    ('green_metal_rust', 'f69d8c507961f0629019652162090917', None, 8.0),
    ('rubber_tiles', '2a2cc9b5e06639c7fb6cc26c263c00ff', (45, 45, 205, 205), 24.0),
    ('rough_linen', '663db789fb075462b685c1f740e58930', (100, 100, 356, 356), 20.0),
]
bands=[]
for name,expected,crop,gain in SOURCES:
    raw=(Path(sys.argv[1])/(name+'.jpg')).read_bytes()
    assert hashlib.md5(raw).hexdigest()==expected, name
    im=Image.open(io.BytesIO(raw)).convert('L')
    if crop: im=im.crop(crop)
    # The metal and rubber originals contain manufactured tile seams.
    # Crop the actual material, not the tile joints; mirror opposing edges
    # into continuous periodic detail rather than adding a panel grid.
    im=im.resize((128,128),Image.Resampling.LANCZOS)
    a=np.asarray(im,dtype=np.float32)
    a=np.concatenate((a,a[:,::-1]),axis=1)
    a=np.concatenate((a,a[::-1,:]),axis=0)
    d=(a-a.mean())*min(gain,38.0/max(1.0,a.std()))
    band=np.clip(np.rint(128+d),32,224).astype(np.uint8)
    bands.append(band)
    print(name,'std',round(float(band.std()),1))
output=io.BytesIO()
Image.fromarray(np.stack(bands,axis=-1),'RGBA').save(output,format='PNG',optimize=True)
encoded=base64.b64encode(output.getvalue()).decode('ascii')
target=Path(__file__).resolve().parents[2]/'src/render/equipment-materials-data.js'
target.write_text('// Generated from the CC0 sources in assets/art/equipment-materials.md.\nconst equipmentDetailPNG = "'+encoded+'";\n',encoding='utf-8')
print('Packed PNG:',len(output.getvalue()),'bytes')
