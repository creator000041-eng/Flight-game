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
   `Sapling-LOD.glb` (it takes precedence over `Sapling-LOD.gltf`).
3. Double-click **Import-Models.cmd** on Windows, or from the game repository root run:
   ```powershell
   node tools/build.mjs --import-models --standalone --dev-tools
   ```
4. Open **`dist/Sunward-Dev.html`**. On the title screen or pause menu,
   open **DEV MENU → Warp to test asset yard (on foot)**. The flat display
   yard is at the west edge of the starting settlement, centred at
   (7925, 8000). Every imported model appears on its own labeled bed with a
   triangle count. Use the page buttons for more than ten models. View from
   different angles on foot; page changes can also be made in the pause menu.
   Developer saves are separate from normal game saves. The warp and yard
   are not in `index.html`, `dist/game.js`, or `dist/Sunward.html`.
   The regular game also keeps the existing small Balanced+ trial grove
   (7410, 8370). These previews are not permanent world replacements.
5. Run `node tools/test.mjs` before committing. Commit the source resource,
   compiled data in `src/world/imported-models-data.js` and
   `src/render/imported-models-atlas-data.js`, and `dist/game.js`.
   The standalone HTML is a local build. Optional importer regression: `python tools/art/test-import-models.py`. Normal builds use checked-in
   compiled resources and need no Python or package installation.

## What is supported

Static triangle meshes; node translation/rotation/scale and hierarchy;
indexed or unindexed geometry; embedded base-color textures or solid colors;
UVs in 0–1; double-sided, depth-tested cutouts for transparent foliage.
The importer normalizes height and centers the planting pivot. It reduces
textures to 512 px or smaller, packs a 1024² lossless WebP atlas capped at
450 KB, and preserves the six-float scenery format. No external image fetches.
Automatic grove previews are limited to 512 triangles per model. The importer
accepts up to 20,000 triangles per asset for future explicit placement mappings.

This is not a general glTF engine: animation, skeletal rigs, morphs, repeated
UVs, unsupported required extensions, and full PBR material effects are not
supported. Transparent materials become cutouts (not glass). The current
regular runtime places imports only in the trial grove; the local developer
yard displays every imported model. Permanent replacement of an
aircraft, building or specific tree species needs an explicit placement
mapping to its game system. Low quality, existing firs and colliders are
unchanged. Keep editable .blend projects separately.

## Included example

`Sapling-LOD.gltf` is a compact self-contained derivative of the user's
Blender-exported 10-triangle pine sapling; geometry and transforms are retained
and the two original PNGs were reduced from 1920×1080 to 512×288.
Source imagery derived from [Poly Haven Pine Sapling Small](https://polyhaven.com/a/pine_sapling_small)
by Rico Cilliers (modeling) and Rob Tuytel (photography), [CC0](https://polyhaven.com/license).
The user's original .blend and GLB remain unmodified.
