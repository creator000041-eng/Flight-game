# Asset and material audit — development rendering pass

Scope: source at development 02151c4; worker geometry/material checks,
existing model tests, and inspection of generators, texture-bank loaders,
the GLB importer and renderer. This is a category-wide inventory, not a
claim that every procedural seed or all devices have received a visual
playtest. In Sunward the material ID and base tint are packed into vertex
colors. A smooth/emissive/glass material without a photo texture is often
intentional; a tagged mesh is not necessarily a convincing model.

## This pass

- Cacti/dry vegetation, ground flower petals, and planters now use the existing
  foliage treatment; giant mushrooms use fine organic grain and ice/crystal
  formations use the existing smooth glossy treatment. Ice/crystal still lack
  dedicated translucent/faceted materials, rather than being incorrectly
  assigned a rock photo. No geometry changes, extra draws or atlas slots.
- Removed seabed square color cells at the source. Shared seabed coordinates
  now receive continuous deterministic tint; terrain height and indices are
  unchanged.
- The empty optional imported-model atlas is no longer decoded/uploaded or
  used to invalidate scenery caches. The one-pixel complete texture remains
  bound; assigned near/hero imports still use the existing loading path.
- Added focused source/worker tests in `tools/asset-audit-test.mjs`, including
  default and assigned import paths. No Blender binary or experimental model
  is added to production.

Before/after (base 02151c4, deterministic level dry terrain, Balanced):
312 cases (all 104 biome IDs × ground, full flight and distant worker
scenery), 647,679 vertices/215,893 triangles per build; previously 15,888
vertices had raw color, now zero in this sample. All vertex positions,
G/B tint, red base tint within material quantization, and 1,455 colliders
match. Seabed: 2,592 triangles unchanged, 13,655 shared/repeated coordinate
color comparisons agree exactly. Coverage tests do not imply every effect,
every object or every terrain patch has texture detail visible at altitude.

## Inventory and bounded replacement priorities

P1 = worthwhile next art pass; P2 = after comparing in-game views;
P3 = leave existing inexpensive presentation unless demonstrably inadequate.
Proposed Blender triangle targets are provisional guidelines, not new
implemented limits. Preserve world scale, placement, collision and attachment
envelopes. Never replace a whole category with a single high-poly asset.

| Asset family | Current representation and gap | Next improvement / replacement |
|---|---|---|
| Fir, broadleaf, aspen, golden aspen, redwood, rainforest canopy/conifer, mixed conifer, savanna scrub, floodplain, swamp, bamboo, coastal, palm | All 14 actual gameplay families have four seeded growth profiles, bark/foliage material tags and five procedural detail tiers capped at 15/48/50/220/480 triangles. Default imported-model slots are empty. Geometric branches/card silhouettes remain stylized. | **P2** improve visible silhouette across families as a set, not a photo-real fir project. Use existing slot names in `assets/models/README.md`: near ≤512, flight ≤48, separate optional ≤20k closest hero (bounded and opt-in). Preserve four growth profiles and procedural low/distant fallback. |
| Ferns, grass/reeds, shrubs, ground flowers | Leaf/plant grain, low-poly cards, deterministic variants. Tiny petals now use foliage; vegetation bends consistently. Ground shrubs can use up to dozens of triangles; grass blades only 1–3. | **P2** silhouette/alpha cutout improvement for repeated fern and shrub cards; retain very cheap grass, wind, coverage caps and density. |
| Boulder, stone, scree, sandstone, coastal limestone, volcanic rock | Existing stone maps and biome/geology palettes; ground lump meshes ~20–32 triangles, flight rocks often six. Most inadequacy is faceting/shape, not absent diffuse maps. | **P1** rock kit with 3–5 distinctive profiles per shared geology type; aim ≤64 near, ≤12–24 flight where practical. Preserve stone footprint; use existing triplanar stone bank. |
| Hoodoos, giant mushrooms, ice and crystal spires, desert cacti/dry clusters | Simple cone and box primitives; a flight mushroom is 14 triangles, crystal cluster about 15, single ice spire five. Previously raw-color helpers, now appropriate existing finish tags. Ice/crystal have glossy color, not a dedicated physically transmissive shader. Some special flight ornaments lack matching ground representations. | **P1** build a small stylized landmark/biome-prop kit: segmented saguaro, tapered crystal/ice clusters, layered hoodoo, mushroom profile. Suggested ≤20–80 flight, ≤150–300 near. Coordinate ground placement/collision parity and LODs when integrating; don't simply add extra colliders or duplicate visible props. |
| Houses, roofs, porches, doors, window/door frames and structures | Five architecture styles; six roof variants; plaster, roofing, timber, stone, glass and fixture IDs. Building generator still box-based; visible interior walls/furniture and small trims differ in finish and shape. Focused sample: 80 houses/10 towns, avg 210 flight triangles and 3,287 grounded triangles per house. | **P1** modular roof/eave, porch, entrance, window recess and furniture kits, maintaining present envelope and per-house budget. Keep glass, markings and lamp lenses clean. Do not model an entire house for every lot. |
| Benches, fences, streetlights, planters | Four prop types (111 sampled), timber/metal/stone treatment; planter leaves now tagged. Repetitive profiles/rectangular joints. | **P2** two or three shared modules per prop; reuse existing material bank; no extra per-instance texture or collider. |
| Stations, towers, observatories, landmarks, bridges and ruins | Varied palettes/geometries and surface tags, ordinary landmarks bounded below 5,000 triangles by tests. Runway/trail surfaces generated in terrain-conforming geometry. Large structural profiles remain primitive; emissive rings, lettering-like markings and clear glass intentionally clean. | **P1** station wall and industrial structural kit, rock arch/bridge silhouettes; retain supports, path/landing surfaces, mission triggers and existing geometry caps. |
| Mission devices (radio, recorder, survey, freight, fixtures) | Existing metal/plastic/wood/glass treatments, fixture materials for controls and framing. Simple cubes and cylinders still dominate; bright indicators/flags intentionally readable. | **P2** modular industrial enclosure/handle/button set. Use selective painted detail and current material tags, retain interaction bounds and inexpensive emissive indicators. |
| All six ships | Distinct procedural hulls/cockpits; painted finish, metal detail and glass canopy; emissive engine/navigation details intentional. Fleet test caps each below 3,600 triangles. | **P2** pilot-view stock hull/landing silhouette and consistent panels first; other ships as a set if same issue appears. Preserve cargo/gear/exhaust attachment positions and hull bounds. No new large imported mesh pipeline in this pass. |
| Mountain bike | Existing body, wheel, crank/pedals cached; reused wheel geometry. Painted metal, alloy/rubber and cockpit finishes; spoke/saddle silhouette remains inexpensive. | **P2** wheel/fork silhouette and grips only if visibly inadequate in actual biking shots; preserve pivots, suspension/steer placement, collision and physics. |
| Wildlife incl deer/elk, grazing animals, birds, fish and rays | 22 species × four cached mesh poses; surface tags over most geometry (equipment+wildlife source test: 143,658/156,804 vertices tagged across 98 models). Eyes, beaks and markings can be clean vertex colors. Pose switching/primitive anatomy remain visible limitations. | **P1** cohesive wildlife silhouettes and better pose continuity; priority recognizable large animals/birds and underwater fish. Match current per-animal geometry and draw budget; rigging/animation importer is a separate feature, not justified by missing texture alone. |
| Seabed, wreckage, underwater features | Continuous tint now replaces hard grid cells; seabed remains procedural and inexpensive. Wrecks/objects use existing surface tags. Water and caustics are procedural effects. | **P2** sediment/rock detail only where actual underwater visibility merits it; do not add dense seabed geometry. Wreck modular silhouettes if needed. |
| Reward crystals/relics, pickup effects, cloud/fog/sky, weather particles, water, HUD | Deliberate flat, polished, emissive, translucent or procedural rendering. Their absence of conventional diffuse photos is not itself a defect. | **P3** preserve readout, glow, masking and transparency. Atmosphere/water audit is separate; no Blender replacement of particles, weather or water planes. |

The common root cause of still-primitive shapes is procedural asset geometry, not
the absence of a PBR engine. Current static GLB importer is for assigned tree
families, embedded color atlas and alpha cutout only; it cannot directly
replace settlement parts, moving bike pieces or animated wildlife. Validate the
procedural art pass and budget first. A generalized importer should be added
only for a concrete candidate asset and preserve its collision/attachment rules.

## Texture and geometry costs

- Three shared 256² color banks (terrain, object, equipment): encoded PNG
  bytes 199,246 / 167,554 / 190,508, total 557,308 bytes (approximately
  743 KB base64 source). Decoded RGBA mip chains are approximately 349,524
  bytes each, or 1,048,572 bytes total, before driver/CPU staging overhead.
  Existing procedural detail and projected material textures avoid per-model
  UV and roughness/normal bitmap duplication.
- Optional imported 1024² RGBA atlas: about 5,592,404 decoded mip bytes,
  or 5.33 MiB, when assigned imports are present. Before this change even a
  transparent empty atlas incurred that allocation; default placeholder is
  now 4 bytes of RGBA storage excluding driver overhead. The small generated
  empty atlas source stays for importer compatibility.
- Static scenery is combined into terrain/detail cells and settlement/landmark
  meshes; repeated triangles are not hardware-instanced. Standard non-indexed
  model layout is six 32-bit floats (XYZ plus RGB), or 72 bytes/triangle;
  batched optional imported geometry uses that same mesh path. Terrain itself
  uses indexed geometry and a shared index buffer. The closest-tree hero path
  has separate draws and hard limits. No new vertex streams, draw calls or
  asset download introduced here.
- Dynamic fauna reuses cached meshes per species/pose rather than rebuilding
  each animal each frame. Draws still scale with visible animals; water fish,
  flight flocks and ground wildlife are capped by the existing quality paths.
  The two bike wheels share a mesh. Global instancing is not yet justified
  without a profile separating draw overhead from shader and terrain costs.
- These estimates are decoded storage and deterministic triangle counts, not
  measured GPU memory or Chromebook FPS. Measure hardware before enlarging
  any atlas or replacing a large repeated mesh.

## Verification and follow-up

Run `node tools/asset-audit-test.mjs` and the standard `node tools/test.mjs`.
For a source comparison: `node tools/asset-audit-test.mjs --compare-base=02151c4`.
Existing tree variety, settlement, equipment and landmark test coverage is
retained. Use the developer asset yard for the actual 56 tree family/profile
samples and review actual gameplay for other assets; keep the test yard as
a real-game catalog, not a replacement slot showcase. Judge readability at
ground level, cycling distance and flight altitude before selecting Blender
candidates; compare screenshots with the intended stylized art direction.
Real-device performance and exhaustive seed-by-seed visual review remain
unverified.
