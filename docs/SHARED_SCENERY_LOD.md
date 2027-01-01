# Shared scenery and level of detail

Walking, cycling and low flight share close scenery. The renderer selects settlement detail by camera distance, including altitude. Movement mode still controls collision collection and view budgets.

## Placement

- Ground scatter owns the 6 m grid. Coarse scenery samples a subset of the same cells with shared seeds, offsets, species, sizes and prop choices. Trees, rocks, shrubs, small decorative cacti and special outcrops use this placement. The most distant layer keeps tree silhouettes only.
- Elevation samples, slope, shoreline checks and ship clearance can exclude a candidate at one level. Only tiles touching the landing clearance disk need a landing-specific cache key. Aerial detail never contributes to walking collisions.

## Transitions

- With scenery and plants enabled, close scenery blends in below 125 m above terrain and 180 m/s. Full weight starts at 30 m and 95 m/s or lower. The photo camera supplies its own position.
- Each 480 m coarse tile tracks 64 patches of 60 m. Only close meshes submitted for drawing cover their patches. Complementary pixel masks retain coarse scenery during loading. Adjacent patches with equal coverage share a draw call.
- The middle and distant layers blend in both directions across a distance band. The renderer limits the blend change to 25% per frame when a mesh arrives late.
- Towns switch to detailed geometry inside 520 m and keep it until 620 m. The two meshes blend over 420 ms. Changes to rewards and close-range replacements within 150 m bypass the fade. The renderer releases superseded meshes on completion, reversal or eviction.

## Verification

Run `node tools/build.mjs --standalone` and `node tools/test.mjs`. The focused `node tools/scenery-lod-test.mjs` checks shared placement, signed coordinates, partial coverage, draw ranges and settlement transitions. The terrain fixtures in `tools/scenery-hydrology-test.mjs` retained all 2,741 colliders from development commit 2d6d1a9.

Check low passes, landings and repeated approaches to a town with scenery enabled. Software Chromium can verify WebGL errors and input transitions. Measure frame times on Chromebook hardware with loaded tiles before raising budgets.
