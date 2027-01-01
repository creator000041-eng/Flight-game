# Shared scenery LOD experiment

The graphics-overhaul branch starts from development commit 36e85cc. This first pass shares tree identities and reuses the existing close scenery meshes during low, slow flight. It leaves the campaign, movement and tree assets unchanged.

## Placement and rendering

- Ground scatter owns the 6 m grid. Coarse trees use a nested subset of those cells, with the same jitter, height, species rules and seed. The near and distant flight representations share candidates. Mesh height, slope, shoreline checks and the ship clearance area can still exclude a tree at one level.
- With scenery and plants enabled, close scenery blends in below 125 m above terrain and 180 m/s. Full weight starts at 30 m and 95 m/s or lower. The photo camera supplies its own position. Existing detail budgets, density controls and view tests still apply.
- During flight the coarse layer fades per 480 m cell as detailed leaves become available. This is an approximation. Partial coverage within a cell can still produce visible changes. Ground and flight still have different non-tree decoration rules.
- Only tiles touching the landing clearance disk need a landing-specific cache key. Aerial detail never contributes to the walking collider list. The shared worker queue and existing mesh budgets still apply.

## Verification and limits

Run `node tools/test.mjs` and `node tools/scenery-lod-test.mjs`. The isolated flat-land test checks shared identities on signed coordinates across three densities. The real terrain worker fixtures separately exercise water exclusions and geometry. Comparing the ground fixtures against 36e85cc produced identical geometry and metadata for 2,741 colliders.

The Lumen reflection browser audit at 480 × 270 in software Chromium did not reach nearby terrain readiness within 60 warm-up frames on either build. Four measured intervals per build are insufficient for a performance conclusion. Repeat with hardware acceleration and fully loaded tiles before raising budgets. Check low passes across forest boundaries, especially while ascending and switching camera modes.
