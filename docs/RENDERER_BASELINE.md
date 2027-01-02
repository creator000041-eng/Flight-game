# Shared scenery renderer baseline at 5ea7603

## Scope and reproduction

Run from the repository root with Python Playwright and Chromium installed.

```sh
node tools/build.mjs --standalone
node tools/test.mjs
python tools/browser-render-audit.py --output /tmp/check --profile-sections \
  --frames 21 --min-warm 90 --max-warm 180 --timeout 300 \
  --width 240 --height 135 --warm-resolution 24 \
  --scenes lumen-low lumen-fast lumen-foot sandstone-runway-foot
```

The measured run also logged warm-up progress from Playwright. Read per-frame samples in `render-audit.json`. Each fixture starts in a fresh page with a stationary photo camera, then resumes motion with a fixed 50 ms simulation step. Daylight, DPR 1, adaptive scaling off, flight/ground ranges 35/15 km. The presets differ between flight and walking. Compare work within each fixture across revisions.

Chromium 156 used ANGLE SwiftShader on a two-CPU quota. These are short streaming samples. Software rasterization, driver stalls, scheduling, profiling overhead and resolution changes affect them. Submission includes simulation and synchronous WebGL waits. Nested calls overlap section timings. No GPU timer or whole-process memory measurement was available. The initial 480×270 attempt timed out and a 128×72 warm-up stalled. Neither is included.

## Measurements

Medians over 21 frames, with median and nearest-rank p95 over 20 rendered intervals in ms. Memory is the renderer's terrain mesh accounting in MiB, including retained CPU data and shared indices. It excludes other scenery caches, textures, render targets and worker heaps.

| Scene | Ready frames | Canvas | Median / p95 ms | Submit ms | Draws | Triangles | Terrain MiB |
|---|---:|---|---:|---:|---:|---:|---:|
| lumen-low | 21/21 | 240x135 | 991.6 / 2016.6 | 13.4 | 65 | 78,163 | 3.75 |
| lumen-fast | 21/21 | 240x135 | 1408.3 / 2066.6 | 11.1 | 64 | 52,791 | 4.47 |
| lumen-foot | 21/21 | 156x87 | 1441.5 / 2499.8 | 7.7 | 69 | 92,959 | 2.36 |
| sandstone-runway-foot | 21/21 | 156x87 | 683.25 / 1249.9 | 8.3 | 63 | 37,043 | 1.19 |

Median draws / triangles per pass. The town function includes Lumen's cascade and foam (2 draws / 2,006 triangles from the geometry fixture). Independent medians and omitted passes such as the ship and sky mean columns need not sum to totals.

| Scene | Terrain + inland water | Coarse scenery | Close scenery | Town function |
|---|---:|---:|---:|---:|
| lumen-low | 20 / 22,674 | 21 / 24,784 | 0 / 0 | 3 / 28,092 |
| lumen-fast | 18 / 21,381 | 22 / 23,713 | 0 / 0 | 3 / 3,932 |
| lumen-foot | 48 / 52,906 | 11 / 3,539 | 4 / 5,869 | 3 / 28,092 |
| sandstone-runway-foot | 41 / 19,908 | 12 / 756 | 4 / 9,894 | 1 / 1,278 |

All four runs passed with WebGL error 0. Flight used Balanced and walking used Low. Both Lumen flight paths sampled temperate forest. Local readiness means the harness found nearby terrain in flight or the nine ground probes passed on foot. Streaming continued in every scene.

## What to change first

1. **Test the cost of pixels before changing geometry budgets.** Fast flight had fewer triangles and nearly the same draw count as the low pass, yet longer median intervals. Both flight submission medians were below 14 ms. One fast frame spent 1,600.5 ms inside submission, with only 13.3 ms accounted for through the clouds marker. That leaves motion, effects, bloom and possible driver waits. Split those timers and run a fixed-camera resolution sweep with loaded tiles. If GPU time tracks pixel count, test caching or downsampling the most expensive full-screen pass individually. Keep HUD resolution and the existing adaptive controller. SwiftShader cannot establish which pass limits a Chromebook.
2. **Cull settlement geometry before adding architectural detail.** In the forest approach, the detailed town alone cost 26,086 triangles in one draw versus 1,926 in fast flight. The 49.6 ms peak inside `drawTowns` came with no extra detailed build or footing patch. In `src/render/villages.js`, distance and an eight-site limit select meshes even behind the camera. Start with conservative bounds for the cascade and each town. Then test contiguous block ranges for nearby streets, retaining a single draw for fully visible towns. Include moving and footing-adjusted extents, both transition meshes and separate reflection visibility. Measure triangles saved against extra range draws. Batching a single town draw further offers little.
3. **Check close coverage and prioritize visible streaming work.** The Balanced low pass traveled east at 73–83 m above the forest. Ground meshes grew from 9 to 18, with 58,465 median virtual triangles and zero actual close draws. Six terrain requests remained pending at both ends. The flight readiness check only requires one nearby leaf. In `src/render/ground.js`, coverage is marked before `groundTileVisible`, contrary to the submitted-only wording in SHARED_SCENERY_LOD. A culled patch may legitimately be offscreen. Compare coarse and close bounds at patch edges during turns before changing masks. Log time to first visible close mesh and queue age. Prioritize visible forward leaves after mandatory collider work, keeping the shared upload budget and exact seam publication rules.
4. **Reduce ground terrain state changes if hardware shows submission pressure.** Terrain accounted for 48 of 69 draws in Lumen and 41 of 63 at Sandstone, with 57% and 54% of triangles respectively. Yet median terrain submission was only 0.3 and 0.2 ms. Test keeping the style attribute enabled across consecutive styled land draws in terrainDraw, restoring defaults before water or other meshes. Retain per-tile offsets, shared index buffers, frustum rejection, reflection recording and collision grids. Avoid merging entire terrain regions and losing culling granularity.
5. **Prototype finer coarse culling before instancing.** Coarse scenery supplied 45% of fast-flight triangles. `drawDetails` already distance-filters, checks worker bounds and blends paired meshes. Test bounds on groups of the existing 60 m ranges within each 480 m tile. Merge adjacent surviving ranges with identical masks. Preserve partially visible crowns and signed tile boundaries. If buffer duplication still dominates, measure repeated species/form bytes before trying optional WebGL 1 instancing with the current fallback. Varied terrain grids and unique footing geometry are poor first candidates.

The regression fixtures already reduce terrain submissions from 2,864,376 to 1,234,552 triangles, ground draws from 1,316 to 749 and wildlife draws from 10,035 to 4,161. These are cumulative comparisons with unculled work, independent of the browser samples. Preserve those checks and the distinction between virtual ground budgets and actual submission.

## Hardware decision gate

Repeat on the target Chromebook with `--hardware --native-range --width 1366 --height 768`, check the adapter, and record device, power mode and thermal state. Compare at least three matched runs per revision with 300+ intervals after warm-up. Separate cold traversal from stationary, fully streamed views. Repeat with adaptive resolution enabled and log actual dimensions. Capture p95 and p99, frames above 33.3 ms, uploaded bytes, pending age, cache peaks and disjoint-safe GPU timings where available. Include a turn back across the 520/620 m town band and descent below 30 m. Keep changes only when gains exceed run-to-run variation without additional gaps, transition spikes, memory growth or altered collision results.

## First optimization pass after 4a0ecdc

The main camera now tests building ranges in the detailed town buffer and merges consecutive visible ranges. Distant towns and the Lumen waterfall each use a single visibility decision. Terrain-dependent updates expand the affected bounds. Reflections still see the original intact meshes. The ground pass now marks coarse coverage after the close mesh passes the frustum test. The virtual budget, collision collection and reveal clocks still include culled candidates.

### Controlled tests

- `node tools/settlement-variety-test.mjs` rotates through 12 headings at each of ten town centers at both detail levels. Submitted town triangles fell from 3,148,464 to 1,471,674 (53.3% fewer) across 240 views. Draws increased from 240 to 462. This fixture emphasizes split visibility. Views with every range visible still use one call.
- `python tools/browser-town-footing.py` compares full and culled draws of one patched Lumen buffer in four directions. All four nonblank images matched exactly, with 40,290–46,068 of 78,738 vertices submitted and WebGL error 0.
- `node tools/ground-frustum-test.mjs` compares actual coverage with the submitted tile set across 192 frames. This tests the masking rule. It does not prove every placement or camera turn is free of popping.

### Streaming browser rerun

Use the command above with the three Lumen scenes. All 21 samples per scene passed the local readiness check, with WebGL error 0. The table compares median town-pass work against the original baseline, including cascade and foam. Total work also depends on asynchronous mesh arrivals.

| Scene | Town draws before → after | Town triangles before → after | Total draws after | Total triangles after | Median / p95 interval ms after |
|---|---:|---:|---:|---:|---:|
| lumen-low | 3 → 1 | 28,092 → 26,086 | 65 | 79,120 | 1,649.95 / 4,433.2 |
| lumen-fast | 3 → 3 | 3,932 → 3,932 | 65 | 51,480 | 1,358.25 / 3,199.9 |
| lumen-foot | 3 → 1 | 28,092 → 15,179 | 70 | 87,922 | 1,466.6 / 3,283.2 |

The low approach still submitted zero median close draws, and its total triangles rose from 78,163. The town savings alone do not establish a frame-time win. SwiftShader shared CPU time with tests during this run, and p95 intervals rose in all three scenes. Repeat under controlled hardware conditions before changing quality budgets.

With `--profile-sections`, inspect `profileCalls.drawMotion`, `drawExpFX` and `drawBloom`. Fast flight recorded one 1,637.9 ms drawMotion call at tick 100 around 437 m/s. Each subsequent call took at most 0.4 ms. Effects and bloom calls peaked at 0.1 ms in that scene. Next isolate the first canvas resize and first paint from waits on previous GPU work. The call timing alone cannot identify the source of the wait.

## Flight streaming and motion pass after 7fce3f7

### First motion stroke

The browser harness now splits out canvas size changes, clears and strokes with `--profile-sections`. In the baseline fast pass the first painted frame spent 1,501.5 ms in `drawMotion`, including 1,492 ms in the 18 stroke calls and 8.8 ms resizing. Subsequent calls took 0.1–0.3 ms. These wall times include any synchronous wait on earlier graphics work.

The game sizes the existing motion canvas and paints and clears a one-pixel stroke before gameplay. The same surface is allocated earlier, including for users who never boost. Resizing the window can still recreate it. The fast rerun measured 5.3 ms for startup preparation and 0.3 ms for the first in-flight call. The same 18 lines, timing, intensity and walk-mode behavior remain.

Run the harness from the newer checkout with `--root` pointing to either built checkout for comparison. Use the same Chromium adapter for each run.

```sh
python tools/browser-render-audit.py --output /tmp/flight --profile-sections \
  --frames 14 --min-warm 90 --max-warm 180 --timeout 300 \
  --width 240 --height 135 --warm-resolution 24 --scenes lumen-fast lumen-low
```

| SwiftShader scene | Ready | Median / p95 ms | Submit ms | Draws | Triangles | Terrain MiB |
|---|---|---:|---:|---:|---:|---:|
| Fast before | 14/14 | 1,349.9 / 3,266.6 | 12.1 | 66.5 | 54,965 | 4.62 |
| Fast after | 14/14 | 1,583.2 / 3,616.6 | 8.9 | 68.5 | 56,538.5 | 4.23 |
| Low after | 14/14 | 1,050 / 1,466.5 | 10.65 | 59 | 63,449 | 3.26 |

All three samples reported WebGL error 0. The fast runs warmed for 100 and 101 frames. The after run shared CPU with tests. Loaded tile counts differed and overall fast frame intervals worsened. This isolates one first-use wait and does not establish a sustained FPS gain. Short software-rendered samples cannot predict Chromebook performance.

### Streaming and fades

- Fast airborne traversal gives one missing visible root priority on alternate ticks before the ordinary nearest-first visit. It uses the same six pending slots. Ground, photo, landing and synchronous fallback paths retain their dispatch policy. Run `node tools/terrain-selection-test.mjs --compare-base=7fce3f7` for the deterministic leaf selection check (432 frames, 70,588 leaves). This checks selection under mock residency, independent of real queue timing.
- Aerial scenery prefers first coverage of nearby cells and biases distance by up to 480 m toward the camera direction. The outer half of the transition band can start with a silhouette. The second mesh inherits the earlier reveal start so pairing cannot abruptly finish a 720 ms fade. Ground collider requests retain priority.
- `node tools/flight-streaming-test.mjs --compare-base=7fce3f7` replays 12 cold starts at 420 m/s for 18 steps each. With one simulated job completing per step, 212 of 976 forward tile-center checks lacked both representations, down from 509. This measures availability within 1 km, not pixel coverage. The live low pass still submitted at most one close draw per frame. Further investigation should separate worker latency from frustum rejection before raising budgets.

### Vegetation batching

`node tools/flight-batching-audit.mjs` samples a 5×5 block of Lumen tiles at density 2. Each tier had 1,389 trees across 25 buffers. Trees accounted for 2,036,232 of 2,228,112 flight vertex bytes and all 1,436,184 distant bytes. Grouping by tree family and growth form within each tile would produce 157 groups per tier even before accounting for seed-specific shape variation. The current renderer normally submits one contiguous range per tile outside close coverage. Keep tile batching for now. A future instancing prototype should measure cross-tile grouping, per-instance variation and the cost of retaining patch visibility.
