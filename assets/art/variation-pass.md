# World asset variation pass

This pass emphasizes variety across the existing game, rather than replacing
every object with a high-poly model. It remains deterministic and uses the
existing procedural material and mesh formats.

- Four growth forms for all 14 gameplay tree families, with coherent near/flight/distant
  crowns, taper, lean, asymmetry and foliage/bark tones.
- Four seed/geology-specific rock profiles, biome-aware stone colors and
  airborne silhouettes, varied grass/reed blades, ferns and shrub canopies.
- Five settlement architecture profiles, varied roof orientations, shed and
  gable shapes, trims, facade and window rhythm. Existing lots and doorways
  remain authoritative.
- Five station palettes, more varied landmark shapes and observatory/trail
  details, preserving mission and interaction geometry.

Focused tests: 300 tree family/profile/LOD combinations including the now-removed reference model; 126 ground/flight
scenery cases across 14 biomes; 80 houses across 10 towns; station/landmark
profiles and campaign regression tests. The before/after worker comparison
sampled 51 ground, flight and distant tiles across 17 biomes: 47 changed
visually, total geometry was 114,215 triangles in each build, and 505 collider
records matched exactly. Closest-tree replacement support remains bounded; no experimental model
ships in the current game. Settlement flight
meshes gained approximately 30 triangles per house in the focused sample,
while grounded meshes were slightly smaller. Hardware FPS is not established.

Run node tools/test.mjs after editing the sources. The developer HTML is
generated locally by Open-Dev.cmd.
