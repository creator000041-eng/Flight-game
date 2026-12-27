# Equipment material detail bank

The four original photo diffuse maps are [Poly Haven CC0 assets](https://polyhaven.com/license).
They are packed as neutral 256 × 256 grayscale RGBA detail, preserving authored object colors.
The metal and rubber crops exclude manufactured tile joints; mirrored edges repeat continuously.

| Channel | Source | Original 1K map |
|---|---|---|
| R — exposed metal | [Metal Plate 02](https://polyhaven.com/a/metal_plate_02) | [JPG](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_plate_02/metal_plate_02_diff_1k.jpg) |
| G — painted equipment | [Green Metal Rust](https://polyhaven.com/a/green_metal_rust) | [JPG](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/green_metal_rust/green_metal_rust_diff_1k.jpg) |
| B — rubber | [Rubber Tiles](https://polyhaven.com/a/rubber_tiles) | [JPG](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rubber_tiles/rubber_tiles_diff_1k.jpg) |
| A — cloth | [Rough Linen](https://polyhaven.com/a/rough_linen) | [JPG](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rough_linen/rough_linen_diff_1k.jpg) |

Regenerate with `python tools/art/pack-equipment-materials.py <directory>` after downloading the named original JPGs.
The game embeds the result, with no runtime network requests. Wildlife grain is procedural, not adapted equipment imagery.

Fine fixtures reuse these banks with separate centimetre/decimetre scales: tag 42 molded rubber/plastic controls, 44 small metal hardware, 46 wood joinery (boards channel of the object bank), 48 painted framing. Preserve indicator lenses and printed markings as clean surfaces.
