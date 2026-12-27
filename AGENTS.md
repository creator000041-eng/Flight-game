# AGENTS.md — Sunward / Flight-game

## Scope and branch safety

These are project-wide instructions for coding agents. Read [PROJECT_HANDOFF.md](PROJECT_HANDOFF.md) before changing anything. The repository is `creator000041-eng/Flight-game`; the game is now called **Sunward** (formerly Flight).

- Work on `development`. Check the current branch, working tree and recent commits before editing. Preserve user changes. Never push to, merge into, force-update, or deploy `main` without explicit authorization.
- The staged campaign overhaul has reached the 40-mission Stage 3 implementation on development. Retired Meridian code is removed. Current work focuses on visual quality, gameplay polish and optimization. Release and main remain separate decisions.
- Deliver project changes through Git on development, not build attachments in chat. The owner uses GitHub Desktop on Windows; preserve local source, model files and Blender projects. Do not stash, discard or resolve conflicting source changes destructively without explicit approval. Inspect generated-file conflicts separately.
- Keep the game original. Do not use copyrighted game assets or reproduce another game's specific maps, UI or designs.
- Do not add a secret testing key, URL test mode (including `?test=1`), production cheats, or a retry-ring system. Put regression harnesses in `tools/`.
- Do not create a CrazyGames ZIP unless requested. Keep GitHub Pages and offline HTML playable. Do not assume portal acceptance.
- The owner has explicitly authorized save resets for this overhaul, including all progress if needed. Prefer compatibility when straightforward, but do not retain dead legacy systems solely to preserve their saves. Scope migrations to this game's keys, version breaking changes, document effects, and never silently clear unrelated origin storage.

## Product direction

Sunward is a relaxing, visually rewarding procedural open-world exploration game with meaningful flight skill, physically believable vehicles, and a varied campaign. The campaign should provide reasons to travel and explore; free flight remains a first-class mode.

- Prioritize smooth, fun, readable gameplay over feature count. No combat, sprawling inventory, unnecessarily elaborate menus, or repetitive ring chains.
- Keep grey, translucent, legible HUD styling. Show contextual instructions near the center, fading ordinary prompts when no longer relevant. Keep mission navigation and active safety information accessible. Avoid obstructive text, random bubbles and excessive brightness. Settings open collapsed by default and offer customization/key remapping.
- Strong visual identity, varied biomes, interesting settlements and landmarks, purposeful 3D mission objects, believable doors, floors, stairs and collision. Avoid disconnected rivers, cliff texture stretching, hard material borders, repeating square patterns, camera-locked clouds and low-resolution ground detail.
- **Breadth before perfection.** Improve existing assets across the world in coherent, practical passes. The goal is more variation and detail, not hyper-realistic individual fir trees. Prioritize visible improvements to gameplay views over adding effects or obsessing over a single model. Review assets in context, fix obvious failures, then move on.
- Physics must be consistent: gravity, stall, energy tradeoffs and smooth descent; no artificial minimum flight speed; velocity-aware braking and landing without quest snapping. Explicit warp may shorten a journey but must leave a meaningful flight approach.
- Preserve bicycle skill and exploration: W pedal, S brake, A/D steer, Space jump, mouse pitch and airborne steering by default. Pedal power has a limit; gravity-driven downhill velocity must not be arbitrarily capped. Use rolling resistance, collision normals, suspension/hops, and believable crashes or glancing impacts. Do not reset momentum at invisible terrain seams. Permanent bike discovery and local mission loans are separate.
- Calming instrumental music should generally lead over environmental audio. Mode/biome-specific ambience, wildlife and effects should be spatial where practical, smoothly transitioned and free of harsh beeps.
- Aim for Chromebook-class hardware as well as stronger machines. Preserve quality presets and adaptive resolution; never remove a gameplay-critical object/surface simply because graphics quality is low.

## Architecture and build

Use Node 20+ from repository root. No dependency installation or bundler migration is required.

```sh
node tools/build.mjs
node tools/test.mjs
node tools/build.mjs --standalone
```

- `index.html` is the static entry point. Styles are in `styles/`, assets in `assets/`, and independent HUD preferences in `ui/preferences.js`.
- Edit `src/`, not generated `dist/game.js`. Regenerate and commit the bundle whenever runtime source changes. For documentation-only changes, do not rebuild/commit gameplay files unnecessarily. The standalone build produces `dist/Sunward.html`; keep that local unless requested.
- `src/manifest.json` determines concatenation order for game and worker code. Source files share one private lexical scope; they are not independently imported ES modules. Preserve initialization ordering, function hoisting, shared units and state ownership. Add files to the correct manifest arrays if splitting a subsystem.
- Terrain/scenery workers assemble shared deterministic generation code. Keep shared terrain, water, station geometry and collision independent of browser-only APIs. Keep mesh/accounting agreement across physics, renderer and workers.
- `src/campaign/` owns the new campaign: mission definitions/checkpoints (`routes.js`), execution conditions (`operations.js`), visible structures and collision (`structures.js` and `sites.js`), HUD/journal/warp targets (`panel.js`). Shared station terrain is `src/world/outposts.js`. Do not resurrect the retired ring routes or create competing quest state.
- Preserve stable mission IDs/order and checkpoint semantics, or explicitly migrate/reset campaign progress when changing them. Update the campaign panel's chapter/completion handling and tests when adding chapters; they currently cover five chapters.
- Other ownership: `core/` for input/session/frame/save location; `flight/` for flight dynamics; `bike/` for bicycle simulation; `game/` for walking, diving, upgrades, settlements, progression; `world/` for deterministic generation; `render/` for WebGL/streaming; `audio/` for music/ambience; `ui/` under src for instruments, guide and notifications; `quests/` only for warp and optional rewards.
- Retain asset licenses and relative paths suitable for GitHub project Pages and file-based offline play. Avoid new remote dependencies where possible.

## Windows development and asset workflow

- Pull `development` in GitHub Desktop and run `Open-Dev.cmd` from the repository root (Node.js 20+). This builds and opens the local developer version, `dist/Sunward-Dev.html`, without rewriting tracked `dist/game.js`. Do not reintroduce platform-dependent line endings or generated-file changes on a normal developer launch.
- The **DEV MENU** has **Warp to test asset yard (on foot)** at the starting settlement. The yard shows the 14 actual spawnable tree families × four seeded growth forms (56 combinations, six pages), with near, flight, distant and closest detail. No separate test grove or unused replacement display slots. Keep the yard synchronized with production spawning.
- The optional Blender/GLB import workflow is documented in [assets/models/README.md](assets/models/README.md). Only run `Import-Models.cmd` when importing or changing assigned models; static GLBs go in `assets/models/`. Preserve the existing triangle limits, alpha cutouts, texture transforms and model licenses. Commit the assigned files and regenerated model/atlas/bundle data together. Editable Blender projects remain separate. Python 3 with Pillow and NumPy is required for model importing, not ordinary game builds.
- The developer-only **Visual Review** selector provides six repeatable viewpoints (Lumen on foot/flight, South Gorge, Sandstone, Salt House and Starwatch). Use it with the actual FPS/frame-time and render-resolution overlay. Keep developer scripts out of production `dist/game.js`.

## Graphics architecture and current state (December 26, 2026)

The broad graphics pass covers all six ships, 14 tree families with four forms each, ground plants, biome-specific rocks, five settlement styles, outdoor props, stations, bridges, ruins and mission props. Terrain and native scenery use compact licensed photo material banks plus procedural detail; imported assets retain their own textures. Not every object has a dedicated photo texture. Review the remaining untextured categories as a group, rather than adding arbitrary material tags.

- **Terrain:** `src/world/terrain.js` uses a fixed world-space shading gradient grid; neighboring terrain resolutions share material shading and normals. `src/render/webgl.js` blends slope/biome materials and uses continuous domain-warped texture sampling instead of per-square rotations. Preserve smooth material transitions, mip filtering and the no-texture fallback. Material sources/licenses are in `assets/art/`.
- **Airborne geometry seams:** `src/render/terrain-seams.js` stitches the actual selected quadtree leaves, including non-divisible grids, T-junctions, river-refined grids and dithered parent/child transitions. It uses common piecewise-linear edge profiles, a tapered height correction and runway protection. `src/core/frame.js` collects the selected leaves before drawing; `src/render/streaming.js` manages original and stitched buffers. The original ground mesh/height samples are kept for landing/walking/biking; separate inland water meshes are not regenerated by stitching. Do not revert to skirts alone or change collision heights to mask a visual seam.
- **Equipment and overlooked objects:** The third compact material bank (`equipment-materials-data.js`) supplies CC0 metal, paint, rubber and cloth detail. Native equipment tags 30–36 use local XYZ on rigid moving objects (ships, bicycles, cargo and instruments); tags 38–40 provide procedural organic wildlife detail. Tags 42–48 distinguish molded buttons, small metal fittings, timber joinery and painted framing at appropriate close-up texture scales. Station hardware, settlement furniture, workshop/salvage parts and underwater structures use appropriate materials. Large static materials now retain broader mip-filtered detail farther into flight view. Preserve untextured emissive lamps, signage and glass where intentional; do not assign textures by arbitrary RGB guesses.
- **Weather and environment:** World-space rain, snow, sand and lightning replace screen-locked weather; roof coverage keeps particles out of buildings. Preserve the ability to see weather outside doors, the quality-scaled particle budgets, water flow, planar reflection safeguards, soft clouds and atmospheric effects.
- **Current verification:** The terrain stitch regression (`tools/terrain-seams-test.mjs`) checked 315,168 shared edge positions with negligible numerical mismatch, unchanged source buffers and no repeated uploads on stable layouts. Full regression and cloud WebGL aerial checks in Sandstone and South Gorge passed. Real hardware FPS, streaming hitches and complete visual coverage remain unverified. Software-rendered performance is not a Chromebook or RTX 3060 benchmark; profile topology changes, memory use and terrain streaming on target hardware before claiming performance improvements.

## Verification requirements

1. Inspect existing implementation and call sites before changing it. Maintain one authoritative terrain, physics, mission and save state rather than patching parallel code.
2. Add focused regression coverage for defects and new systems. Run the full `node tools/test.mjs` suite, and build the standalone version for runtime/build changes.
3. For visual/physics/interaction changes, actually test the running game in a WebGL browser with keyboard/mouse (and check the local build as feasible). VM tests alone cannot establish good rendering, input, audio or enjoyable handling. Use deterministic scenarios and screenshots when useful. Do not call a bug fixed in live play if only a simulated test was exercised.
4. Cover both typical and edge scenarios: low/ultra presets, tile boundaries, steep slopes, rapid movement, re-entry/reload, save failures, pause/menu focus, mode transitions, collision, missing/locked audio, and high-speed motion. Measure real performance before claiming wins.
5. Keep improvements scoped, avoid speculative refactors, and remove demonstrably unused code after tracing references in every manifest/worker. Maintain small logical commits. Report changes, test results, limitations, outstanding bugs, and any unapproved design assumptions.
6. Never claim a successful release, exhaustive testing, or hours of campaign play without evidence. The owner previously received a generic CrazyGames quality rejection; prioritize first-run quality and meaningful play.

## Comprehensive rendering audit

See [docs/RENDERING_AUDIT.md](docs/RENDERING_AUDIT.md) for the December 26 rendering audit, exact baseline, measured workload comparisons, fixes, test results and remaining limitations; see [assets/art/asset-audit.md](assets/art/asset-audit.md) for category-wide material coverage, Blender replacement priorities, triangle/texture budgets and intentional clean surfaces.

- Preserve the existing custom WebGL renderer, not a duplicated PBR pipeline. Resolution dimensions obey tier/native-pixel and driver limits; optional native edge smoothing needs a reload and is off by default. Adaptive scaling operates below the budget; High has bounded anisotropic filtering when supported. Unused bloom targets are released.
- Terrain photo detail crossfades to a broad distant band only at larger footprints; geology tint/stratum blend with biome weights. Airborne seam processing uses the same geometry with bounded cached interior topology. Do not change walking/landing collision heights or reintroduce square texture cells.
- Worker-calculated scenery bounds must conservatively enclose all geometry including canopy extents. Photo-mode detail follows the viewing camera. Cache eviction has soft byte targets and protects visible/recent tiles; stale airborne results may be discarded but ground collider data must remain authoritative. Empty optional imported atlases allocate only a sampler-complete placeholder.
- Direct sunlight uses actual solar horizon phase, including terrain normal lighting and water glints. Retain material-dependent inexpensive highlights, eight local shadow slots, quality-based reflections and smooth weather-cloud presence. Full real-time shadow maps, HDR/refraction and volume raymarch are not assumed necessary or performant.
- Reproduce the optional live audit with `tools/browser-render-audit.py` (Python Playwright, Chromium, explicit scene/preset/viewport options). Report scene readiness, draw/triangle counts, median and p95 intervals, and graphics errors. Software renderer timing is diagnostic only; never call it a real-device FPS improvement.

## Current milestone

Stage 1 covers First Flight and Beyond the Valley (14 missions, 37 checkpoints/steps, 48 bike posts exercised by the current test). Stage 2 is implemented on development with 34 missions, 101 steps and 84 posts across the full campaign. Stage 3 content is implemented on development with 40 missions, 122 steps and 108 posts in total; full campaign playthrough, difficulty balancing and release validation are still outstanding. The full recovered campaign outline, implementation inventory, future-stage boundaries and known risks are in PROJECT_HANDOFF.md. Use the actual checked-out source as the authority if this historical handoff and code disagree.

## Motion-stutter follow-up
See [docs/STREAMING_STUTTER.md](docs/STREAMING_STUTTER.md) for the post-audit performance fix and measurements. Flight uses native display cadence (avoid a non-divisor hard FPS cap on high-refresh displays); preserve the configured ground frame cap. Use the shared worker-upload budget, gradual airborne topology switches and bounded cache reclamation. Do not silently reduce configured geometry or weaken ground/runway collision refinement to fix stutter. Actual device performance and residual synchronous seam/settlement peaks still need validation.

## Background terrain seam preparation
See [docs/ASYNC_TERRAIN.md](docs/ASYNC_TERRAIN.md). Airborne LOD geometry can now be prepared by the lazy seam worker and staged under the shared streaming upload budget. The draw list changes only when a full compatible partition is ready; preserve coverage checks, cancellation, cache ownership, source/GPU byte accounting, immediate runway/ground transitions and exact synchronous fallback. Never lower collision detail or publish mismatched adjacent seam versions to hide latency. Worker source-copy caps are separate from the soft GPU cache budgets; verify actual hardware frame times.

## Overnight site-cache performance pass
See [docs/OVERNIGHT_OPTIMIZATION.md](docs/OVERNIGHT_OPTIMIZATION.md). Static flight town, landmark, station and runway-light meshes may be retained only in the bounded inactive GPU cache; active draw maps remain the only reflection/visibility authority. Keep grounded town meshes uncached because their details sample streamed footings. Cache exact identity and gameplay/state variants, preserve buffer ownership and pressure limits, and stagger expensive independent surveys. First-time site construction and target-device timing still need profiling.

Background site discovery reuses the scenery worker, never a fourth worker. Keep the single outstanding metadata request inside the three-job queue cap, protect urgent nearby site/collision evaluation and ground-collider requests, and bound far-site waiting with the exact synchronous fallback. Only deterministic metadata enters existing bounded caches; never insert stale reply objects directly into active navigation/collision lists. See the latest pass in docs/OVERNIGHT_OPTIMIZATION.md.

The native triangle encoders in core/vectors.js and workers/context.js keep the same fixed XYZ/RGB layout and generic-width fallback. The shared meshBlock/quadXYZ path for settlement and station/landmark boxes preserves the original winding, five faces, two shade profiles and material tags. Use byte-identical fixture/worker comparisons for changes to these hot geometry paths; CPU construction timing is not GPU FPS.

The quadtree node metadata cache in core/startup.js is bounded at 4,096 entries and invalidated on quality/ground-detail changes. Only deterministic coordinates, resolution, identity and runway presence are reused; distance is recomputed per access, and visibility, readiness, seams and ground collision still use current frame state. Keep the cache separate from GPU/worker ownership and exercise the exact selected-leaf sequence with tools/terrain-selection-test.mjs when changing selection rules.

Detailed settlement meshes must refresh against every actual sampled footing cell, not just the central tile. Preserve the 100 ms rebuild throttle and bounded eight-stable/32-changing-frame coalescing and immediate fully refined refresh, exact terrain selection identity (size/segments), shared cache-floor sampler and release of old buffers on full variant changes. For a footing-only refresh, reuse the live GPU buffer and only re-emit the original height-dependent spans. Retain only their small packed reference ranges and emitters, never the original full vertex array or terrain handles. Verify every span length before any GPU writes and preserve the full rebuild fallback. Footing metadata stores keys only; the active ground mesh and collision sampler remain authoritative. Landmark construction may reuse exact analytic heights and biome mixes only without changing the hydrology semantics. The native geometry regression covers this dependency correction and unchanged material/vertex streams.

Ground scenery scatter must test its existing deterministic probability before expensive surrounding dry-footprint probes; reuse a known dry center only after the exact same binary waterAt query. Reuse a biome blend only for that exact coordinate and preserve explicit biome overrides and independently sampled neighbors. The paired real-world worker regression in `tools/scenery-hydrology-test.mjs` protects geometry, colliders and shoreline exclusions; see pass 7 in docs/OVERNIGHT_OPTIMIZATION.md for workload measurements.

The actual planar-reflection target allocator must use `planarTargetSize` (not just test that helper), preserve aspect-aware bounded sizing, and release disabled/failed resources while keeping brief dry-view reuse. Exact reflected-plane selection and stable mesh ranking are covered by `tools/reflection-runtime-test.mjs`; the paired browser probe exercises actual production WebGL ownership and draw state.

Radial geology may reuse only deterministic center/radius/variant records for the exact scale/tag and integer neighborhood; preserve the original nine distances, traversal order and height result. The cache is bounded at 64 geology tags, shared by physics and terrain/scenery workers. See `tools/radial-neighborhood-test.mjs` for the exact procedural route and mesh comparison.
