# Import your own Blender models

These files are editable source resources, not individual browser downloads.
Sunward compiles static models into its existing packed scenery meshes and one
shared alpha-cutout atlas so they run offline as well as on GitHub Pages.

## Your workflow (Windows)

Already imported your models? Double-click **Open-Dev.cmd** in the root of
the development checkout. It builds and opens the developer game directly
using Node.js; no Python import step is needed. Click **DEV MENU → Warp to
test asset yard (on foot)**.

One-time setup: install Python 3 and Node.js 20+ if needed, then from the game folder:
```powershell
python -m pip install Pillow numpy
```

1. In Blender export **File → Export → glTF 2.0 → glTF Binary (.glb)**.
   Export selected mesh objects with UVs and embedded color textures.
2. Copy the GLB into this `assets/models/` folder. Use filenames like
   `Pine-Sapling.glb`. To update the included sample, name yours
   `Sapling-LOD.glb` (it takes precedence over an optional `Sapling-LOD.gltf`).
3. Double-click **Import-Models.cmd** on Windows, or from the game repository root run:
   ```powershell
   node tools/build.mjs --import-models --standalone --dev-tools
   ```
4. Open **`dist/Sunward-Dev.html`**. On the title screen or pause menu,
   open **DEV MENU → Warp to test asset yard (on foot)**. The flat display
   yard is at the west edge of the starting settlement, centred at
   (7925, 8000). **Tree catalog** is the default: all 15 distinct tree
   families have the original model on the left and a named replacement bed
   on the right, five families per page. Select near/ground or flight to
   compare those detail levels. **All imported models** shows the standalone
   sapling and other resources. Switch view/page from the Dev Menu, then
   warp or resume. Walk around each labeled model.
   Developer saves are separate from normal game saves. The warp and yard
   are not in `index.html`, `dist/game.js`, or `dist/Sunward.html`.
   The regular game also keeps the existing small Balanced+ trial grove
   (7410, 8370). Unassigned imports are previews; named tree replacements below change that family only.
5. Run `node tools/test.mjs` before committing. Commit the source resource,
   compiled data in `src/world/imported-models-data.js`,
   `src/render/imported-models-atlas-data.js`, `src/render/hero-models-data.js`, and `dist/game.js`.
   The standalone HTML is a local build. Optional importer regression: `python tools/art/test-import-models.py`. Normal builds use checked-in
   compiled resources and need no Python or package installation.

## Replace a tree family

Export your new Blender model to the filename printed on the right-hand test
bed, in this folder. Run **Import-Models.cmd** and open **Open-Dev.cmd** to
compare it with the original in the yard. The game automatically uses that
model for the matching family on Balanced and higher. The name has to match
the slot, not the biome. Unassigned filenames stay as preview resources. To compare a new model without changing the world, import it under an unassigned name first, then rename it to the chosen slot after you approve it.

| Filename | Existing tree family |
|---|---|
| `tree-fir.glb` | Alpine / tall conifer |
| `tree-real-fir.glb` | Realistic fir in the Lumen trial grove |
| `tree-broadleaf.glb` | Generic broadleaf |
| `tree-aspen.glb` | Aspen / birch |
| `tree-golden-aspen.glb` | Golden aspen |
| `tree-redwood.glb` | Redwood |
| `tree-rainforest.glb` | Rainforest canopy |
| `tree-rainforest-conifer.glb` | Rainforest conifer |
| `tree-mixed-conifer.glb` | Mixed-forest conifer |
| `tree-savanna.glb` | Savanna scrub |
| `tree-floodplain.glb` | Floodplain tree |
| `tree-swamp.glb` | Swamp tree |
| `tree-bamboo.glb` | Bamboo grove tree |
| `tree-coastal.glb` | Windswept coastal tree |
| `tree-palm.glb` | Palm |

A bare slot name supplies the close model (up to 512 triangles). When it
has at most 48 triangles, it is also eligible for flight. For independent
LODs, export e.g. `tree-fir-near.glb` (up to 512 triangles) and
`tree-fir-flight.glb` (up to 48 triangles); these take precedence for
their respective views. The flight selector in the yard shows the actual
matching model. If missing or over budget, the original procedural or
realistic fir model remains. The farthest silhouettes and Low stay original.
To undo a replacement, remove its named file and rebuild. No tree locations,
collision records or saves change. Make sure a replacement's trunk is
appropriately sized and rooted at the ground; the existing collider is
not regenerated from the model.

## What is supported

Static triangle meshes; node translation/rotation/scale and hierarchy;
indexed or unindexed geometry; embedded base-color textures or solid colors;
UV maps, including Blender Mapping-node scale/offset/rotation exported as
KHR_texture_transform; double-sided, depth-tested cutouts for transparent foliage.
Repeating, mirrored and clamped UVs are baked into a bounded atlas tile during
import; heavy tiling reduces detail within the fixed texture budget. Other
required extensions (such as Draco compression) are still rejected.
For Blender exports with no UV map (`texCoord=-1`), the importer generates
a cylindrical bark map on tall vertical meshes and prints a warning. It accepts
all-white vertex color multipliers, but non-white colors must be baked into the
base-color texture. For precise texture placement, UV-unwrap the mesh in Blender.
The importer normalizes height and centers the planting pivot. It reduces
textures to 512 px or smaller, packs a 1024² lossless WebP atlas capped at
450 KB, and preserves the six-float scenery format. No external image fetches.
Automatic unassigned grove previews and tree near replacements are limited to 512 triangles per model. Flight replacements are capped at 48 triangles. The imported-model yard can show models up to the importer’s 20,000-triangle per-asset cap. The shared atlas is size-limited; as you add models it automatically reduces textures, and rejects a build if the fixed budget cannot be met.

This is not a general glTF engine: animation, skeletal rigs, morphs, unsupported required extensions,
and full PBR material effects are not
supported. Transparent materials become cutouts (not glass). The current
regular runtime uses named tree replacement slots and the unassigned trial grove. The local developer yard displays every existing family and imported resource. Permanent replacement of an aircraft, building or other object still needs its own placement mapping. Low quality and colliders are unchanged. Keep editable .blend projects separately.

## Included example

`Sapling-LOD.glb` is the owner's Blender-exported pine sapling. The previous
compact `Sapling-LOD.gltf` sample is superseded by this updated model. The
importer reduces its embedded textures to the shared atlas budget.
Source imagery derived from [Poly Haven Pine Sapling Small](https://polyhaven.com/a/pine_sapling_small)
by Rico Cilliers (modeling) and Rob Tuytel (photography), [CC0](https://polyhaven.com/license).
Editable .blend source files remain separate from the compiled resources.

## Detailed fir — closest-tree LOD
The rejected studio branch-card prototypes have been removed from the working
repository; previous versions remain recoverable from Git history.
The full-scale studio test yard now compares the owner's hybrid fir with the
original professional fir mesh on the right. The new developer button **Warp
to detailed fir grove (on foot)** goes directly to the experimental Lumen grove.

A `tree-<family>-hero.glb` or embedded glTF supplies an independent closest
ground model, up to 20,000 triangles. For now `tree-real-fir-hero.gltf` is
assigned only to the fir trial grove. Balanced selects at most 2 within 32 m,
High 3 within 48 m, Ultra 4 within 62 m (4 m hysteresis for retained trees).
Low and flight keep the existing geometry. The selected hero mesh replaces
the fallback vertex range without modifying tree placement or colliders.
The shared atlas budget remains 1024² / 450 KB, and hero mesh data is packed
in the main renderer only, not duplicated in the scenery worker.

**Source**: [Poly Haven Fir Tree 01](https://polyhaven.com/a/fir_tree_01),
variation B LOD2, Rico Cilliers (modeling), Rob Tuytel (photography),
[CC0](https://polyhaven.com/license). All 17,920 original foliage triangles
and their UVs are retained. The trunk and main branches are selectively
simplified as complete parts, for 19,969 triangles in total.
The 1K source blend (~209 MB) is not shipped; the embedded glTF can be opened
in Blender. For optional regeneration (Blender and NumPy/Pillow/SciPy):

1. Download the [source blend](https://dl.polyhaven.org/file/ph-assets/Models/blend/1k/fir_tree_01/fir_tree_01_1k.blend).
2. Download the [twig diffuse](https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/fir_tree_01/fir_tree_01_twig_diff_1k.jpg),
   [twig alpha](https://dl.polyhaven.org/file/ph-assets/Models/png/1k/fir_tree_01/fir_tree_01_twig_alpha_1k.png),
   and [bark diffuse](https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/fir_tree_01/fir_tree_01_bark_diff_1k.jpg)
   to a working folder as twig_diff.jpg, twig_alpha.png, bark_diff.jpg.
3. `blender -b source.blend -t 4 --python tools/art/extract-hero-fir.py -- /path/to/work`
4. `blender -b source.blend -t 4 --python tools/art/reduce-hero-fir.py -- /path/to/work`
5. `python tools/art/pack-hero-fir.py /path/to/work`
6. Run Import-Models.cmd (or the equivalent Node command).

The source is static and offline. No new remote runtime dependency.
