# Static world object material detail bank

The following Poly Haven photo-based diffuse maps are [CC0](https://polyhaven.com/license).
The optional packer converts the four images to neutral grayscale material
detail and packs them into a single repeating 256 × 256 RGBA PNG. This
preserves every existing biome palette and shaded object color.

| Channel | Source | Original 1K map |
|---|---|---|
| R (bark) | [Tree Bark 03](https://polyhaven.com/a/tree_bark_03) | [JPG](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/tree_bark_03/tree_bark_03_diff_1k.jpg) |
| G (boards) | [Wood Planks](https://polyhaven.com/a/wood_planks) | [JPG](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/wood_planks/wood_planks_diff_1k.jpg) |
| B (plaster) | [Plastered Wall 04](https://polyhaven.com/a/plastered_wall_04) | [JPG](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/plastered_wall_04/plastered_wall_04_diff_1k.jpg) |
| A (roof) | [Roof Slates 03](https://polyhaven.com/a/roof_slates_03) | [JPG](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/roof_slates_03/roof_slates_03_diff_1k.jpg) |

Rocks and stone buildings reuse the existing terrain rock channel; gravel
and paved objects use restrained stone detail. All are slope-projected and
distance filtered without additional geometry or material draw calls.
Ground and flight scenery rocks share the existing stone material ID. The grass detail bank now also supplies subtle luminance variation to native foliage, shrubs, ferns, reeds and grass blades.
Rigid moving models use local-space material projection and the separate [equipment detail bank](equipment-materials.md). Imported UV-mapped meshes retain their own texture atlas. Larger static surfaces blend to broader photo detail at flight distances.

To regenerate, download the four maps as `tree_bark_03.jpg`,
`wood_planks.jpg`, `plastered_wall_04.jpg`, and `roof_slates_03.jpg`
into a folder, then run `python tools/art/pack-terrain-materials.py <folder> --objects`.
The ordinary build embeds the generated PNG; no runtime internet requests.
