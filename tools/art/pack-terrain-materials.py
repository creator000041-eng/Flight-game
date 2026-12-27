"""Regenerate the compact terrain detail bank from the four credited 1K CC0 diffuse maps.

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
SIZE = 256

def pack(root):
    bands = []
    for name, expected in SOURCES:
        raw = (root / (name + '.jpg')).read_bytes()
        if hashlib.md5(raw).hexdigest() != expected:
            raise ValueError('Source differs from the credited map: ' + name)
        source = Image.open(io.BytesIO(raw)).convert('L').resize((SIZE, SIZE), Image.Resampling.LANCZOS)
        a = np.asarray(source, dtype=np.float32)
        # Material tints already come from the world. Keep only the natural
        # luminance detail, centered at neutral 128, with a bounded contrast.
        detail = (a - a.mean()) * min(8.0 if name == 'aerial_beach_01' else 2.6, 35.0 / max(1.0, a.std()))
        band = np.clip(np.round(128 + detail), 35, 220).astype(np.uint8)
        bands.append(band)
        print(name, 'mean', round(float(band.mean()), 1), 'std', round(float(band.std()), 1))
    packed = Image.fromarray(np.stack(bands, axis=-1), 'RGBA')
    buffer = io.BytesIO()
    packed.save(buffer, format='PNG', optimize=True)
    encoded = base64.b64encode(buffer.getvalue()).decode('ascii')
    target = Path(__file__).resolve().parents[2] / 'src/render/terrain-materials-data.js'
    target.write_text('// Generated from the four CC0 sources in assets/art/terrain-materials.md.\nconst terrainDetailPNG = "' + encoded + '";\n', encoding='utf-8')
    print('Packed PNG:', len(buffer.getvalue()), 'bytes')

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('input', type=Path)
    pack(parser.parse_args().input)
