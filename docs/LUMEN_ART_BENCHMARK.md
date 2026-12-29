# Lumen Valley visual benchmark — December 29, 2026

## Art direction

Polish the first place the player sees instead of spreading effects across
104 biomes. The chosen reference language is a stylized alpine cirque: clear
blue-green glacial water, dark evergreen stands and lighter grassy clearings,
broad granite ridges with irregular drainage channels, mineral plaster,
weathered timber and slate/copper roofs. Readable large forms take priority
over micro-detail. No extra post-processing, global renderer, or new texture
bank.

- Shaped the upper Lumen terrain into connected asymmetric ridge backs and
  shoulders with six individually placed, tapered ravines. The lower valley,
  launch/town grades, water level and spillway remain protected; normal
  procedural terrain resumes through the existing outer blend.
- Shared a coherent broad woodland mask with the ground planting; woods thin
  above treeline and by water, with lighter meadow ground cover in clearings.
  Flight trees retain the tiered mesh budgets and use the same treeline.
- Revised the lake's shallow and deep colors, the meadow-to-rock palette and
  snow elevation transition. Existing terrain/material banks, waves,
  reflections and water geometry are retained.
- Coordinated the eight cottages into one alpine architectural palette and
  added shallow stone plinths/trim and a flush common lane linking the apron
  and cottages. Existing building footprints, entrances, floors, furniture,
  stairs, props, cache and collision logic remain intact. The additional
  geometry is in the existing settlement mesh, not a new render pass.
- Developer Visual Review adds a dedicated lake/cascade approach alongside
  the existing valley flight and settlement-on-foot views.

## Verification and limitations

Compared with development bbbd7d02768e68692c2fe61d71d6581f16540d77:

- 40,401 height samples; all 799 sampled water-bed points and 5,363 sampled
  points below 400 m remained exactly unchanged, with no wet/dry
  classification changes. Town layout and all eight cottage floors retained
  their exact values. Six wet terrain meshes have byte-identical water XYZ
  and indices, with intended water-color changes. Five unrelated terrain
  meshes are byte-identical, and the outside-Lumen scenery fixture digest
  is unchanged. All unrelated radial-route meshes and heights and all
  non-Lumen settlement/station/landmark output also compare exactly. Terrain and water optimization tests still verify their
  direct reference algorithms; refreshed fixture hashes are art-specific.
- Real scenery fixtures: 1,410,540 emitted vertices versus 1,408,614
  (~0.14% increase), 2,741 versus 2,760 colliders; all non-Lumen output is
  byte-identical. This is submitted geometry data, not FPS.
- Settlement meshes remain inside the original per-house budgets. Test
  matrix checks all seven review starts against actual terrain.
- Shaded maps of the sampled terrain and woodland mask were examined to
  avoid periodic ravines. These are top-down terrain data illustrations,
  not screenshots of the running game.

The cloud Chromium executable was unavailable and the cloud browser could
not open the local HTTP preview. Final native WebGL appearance and RTX 3060
frame times therefore **require a real-device review**. Do not claim that
this pass is visually finished merely because geometry tests pass. On the
development branch, pull and run Open-Dev.cmd. Use the developer Visual
Review for Lumen valley flight, lake/cascade approach and settlement on
foot; inspect at High and Balanced, then compare screenshots at the same
viewpoints and graphics settings. Look for clear silhouettes, coherent
palette, unobstructed paths, natural shorelines and stable frame pacing.
Only carry the style out to other biomes after the owner approves it.

Reproduce the explicit pre-art comparisons with:
```
node tools/lumen-art-test.mjs --compare-base=bbbd7d02768e68692c2fe61d71d6581f16540d77
node tools/scenery-hydrology-test.mjs --compare-base=bbbd7d02768e68692c2fe61d71d6581f16540d77 --counts-only --lumen-art-change
node tools/radial-neighborhood-test.mjs --compare-base=bbbd7d02768e68692c2fe61d71d6581f16540d77 --lumen-art-change
node tools/mesh-emission-benchmark.mjs --compare-base=bbbd7d02768e68692c2fe61d71d6581f16540d77 --lumen-art-change
node tools/test.mjs
node tools/build.mjs --standalone
node tools/build.mjs --dev-tools
```
