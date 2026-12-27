"""Regenerate either compact material bank from the credited 1K CC0 diffuse maps.

Normal builds use the checked-in data; only this optional art tool needs Pillow
and NumPy. Download the original JPGs into an input directory first.
"""
import argparse, base64, hashlib, io
from pathlib import Path
import numpy as np
from PIL import Image

SOURCES = [
    ('rock_face', '220c637db6056b45e7c0a17e6ed8514e'),
    ('leafy_grass', '0dbc071e91d6905edfcfbe8eb785a1ab'),
    ('aerial_beach_01', '0ec8483b18d960f2152dae2a64806b3d'),
    ('snow_02', 'fc54766c6b36ff298699115a619d440b'),
]
OBJECT_SOURCES = [
    ('tree_bark_03', '7f09750a7529c52977f79dae90f1d713'),
    ('wood_planks', '922505c35c2d0dc6a44da7ac77757134'),
    ('plastered_wall_04', '3a45e9e3ff0c6aa179371dff02bded1f'),
    ('roof_slates_03', 'b416c53d9720ff8b057631ccc6331bf3'),
]
SIZE = 256

def pack(root, objects=False):
    bands = []
    for name, expected in OBJECT_SOURCES if objects else SOURCES:
        raw = (root / (name + '.jpg')).read_bytes()
        if hashlib.md5(raw).hexdigest() != expected:
            raise ValueError('Source differs from the credited map: ' + name)
        source = Image.open(io.BytesIO(raw)).convert('L').resize((SIZE, SIZE), Image.Resampling.LANCZOS)
        a = np.asarray(source, dtype=np.float32)
        # Material tints already come from the world. Keep only the natural
        # luminance detail, centered at neutral 128, with a bounded contrast.
        detail = (a - a.mean()) * min(8.0 if name == 'aerial_beach_01' else 5.0 if name == 'plastered_wall_04' else 2.6, 35.0 / max(1.0, a.std()))
        band = np.clip(np.round(128 + detail), 35, 220).astype(np.uint8)
        bands.append(band)
        print(name, 'mean', round(float(band.mean()), 1), 'std', round(float(band.std()), 1))
    packed = Image.fromarray(np.stack(bands, axis=-1), 'RGBA')
    buffer = io.BytesIO()
    packed.save(buffer, format='PNG', optimize=True)
    encoded = base64.b64encode(buffer.getvalue()).decode('ascii')
    name = 'object' if objects else 'terrain'
    target = Path(__file__).resolve().parents[2] / f'src/render/{name}-materials-data.js'
    target.write_text(f'// Generated from the four CC0 sources in assets/art/{name}-materials.md.\nconst {name}DetailPNG = "' + encoded + '";\n', encoding='utf-8')
    print('Packed PNG:', len(buffer.getvalue()), 'bytes')

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('input', type=Path)
    parser.add_argument('--objects', action='store_true')
    args=parser.parse_args()
    pack(args.input,args.objects)
