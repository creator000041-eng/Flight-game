# Terrain material detail bank

Four photo-derived, seamless CC0 diffuse maps from Poly Haven are packed into
one 256 × 256 RGBA texture as independent luminance channels. Their published
[CC0 asset license](https://polyhaven.com/license) permits reuse, modification
and redistribution. The original project terrain colors supply the regional tint.

| Channel | Source | Original 1K diffuse asset |
|---|---|---|
| R (rock) | [Rock Face](https://polyhaven.com/a/rock_face) | [JPG](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rock_face/rock_face_diff_1k.jpg) |
| G (grass) | [Leafy Grass](https://polyhaven.com/a/leafy_grass) | [JPG](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/leafy_grass/leafy_grass_diff_1k.jpg) |
| B (sand) | [Aerial Beach 01](https://polyhaven.com/a/aerial_beach_01) | [JPG](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/aerial_beach_01/aerial_beach_01_diff_1k.jpg) |
| A (snow) | [Snow 02](https://polyhaven.com/a/snow_02) | [JPG](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/snow_02/snow_02_diff_1k.jpg) |

The packer converts to grayscale, centers each map at neutral luminosity,
limits contrast, and embeds a lossless PNG in the game's checked-in source.
The three world-space frequencies are 4, 32 and 256 metres, with footprint-based
crossfading, repeat mipmaps, continuously warped overlapping copies and slope-aware projection. The interpolated world-space style normals use the same fixed grid at every terrain mesh LOD. Biome-blended vertex
color and slope control the material mix without changing terrain or collision
geometry. The old procedural terrain remains a fallback if the data cannot
decode or standard derivatives are unavailable. Photo detail replaces rather
than adds to the expensive fine procedural octaves on higher presets.

Optional regeneration: download these four JPGs to a directory under their
asset names (e.g. `rock_face.jpg`), then run
`python tools/art/pack-terrain-materials.py <directory>` with Pillow and NumPy.
The packer verifies the exact source checksums. Ordinary builds need only Node
and the generated source; the game never makes a network request for these maps.
