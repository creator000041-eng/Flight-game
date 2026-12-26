# Real fir reference — developer yard

Source: [Poly Haven Fir Tree 01](https://polyhaven.com/a/fir_tree_01), variation B.
Original model: Rico Cilliers; photography: Rob Tuytel. [CC0](https://polyhaven.com/license).
The original 2,300,624-triangle source was used only for texture bakes. The
approved prototype assets (180 triangles nearby and 48 in flight) retain a 3D
trunk, five height bands of crossed textured cards with overhead foliage layers.
The texture atlas is shared, 1024×1024, lossless WebP with alpha padding and
mipmaps. Blade opacity is depth-tested rather than sorted or blended.

The former experimental grove was removed. The original and flight reference
meshes are kept in the developer test yard for comparison; the ordinary
landscape returns to its normal procedural trees. Tree positions, collision
records and saves are unchanged.

The editable and exportable models were supplied as
Sunward-Real-Fir-Assets.zip (SHA256
a86b1e0f1b7f05f997e88797097c94f4c60ddb587cc782af255605075bfe8d7b).
To regenerate the embedded meshes and texture from that approved package:

```sh
python tools/art/pack-real-fir.py /path/to/extracted/asset/package
node tools/build.mjs --standalone
node tools/test.mjs
```

The browser does not need a model loader, network request or separate texture file.
