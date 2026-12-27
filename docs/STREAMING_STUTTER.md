# Motion stutter follow-up — December 26, 2026
Baseline: development `e90e820885dfa394b9aeddea82b7b859f48b85cf`. The owner reported stuttering while moving, rather than continuously low FPS.

## Changes
- Native display cadence restored for flight. The fixed 120 FPS cap introduced in the visual audit could skip refreshes unevenly on 144/165 Hz displays. Ground keeps its existing configurable FPS cap. Resolution budgets, textures, shaders and adaptive rendering are unchanged.
- Terrain and scenery worker results share one per-frame upload budget (up to 4/2/1 meshes, 1.5/.75/.375 MiB and a 2.5/1.5/1 ms CPU submission allowance depending on the previous interval). The first oversized mesh always progresses; the queues alternate priority. An individual GL call can exceed the time/byte allowance; this is a scheduling safeguard, not a latency guarantee.
- Slow frames no longer cause every newly ready airborne terrain split/merge to commit simultaneously. Keep the valid parent or child coverage while waiting; permit one change per frame, two on stable top-quality flight. Preserve exact ground/landing/runway selection and matching seam geometry. No reduction of configured detail radius or triangle budgets; distant fine geometry may arrive more gradually.
- Bound terrain/cache reclamation to six old entries at a time per pool; stagger flight and ground scenery pruning and protect recent/visible meshes. Soft cache targets still apply, with temporary overshoot permitted rather than erasing visible geometry.

## Verification
Focused regressions exercise oversize uploads, duplicate/stale work, fair progress, expiration, pressure recovery, native display cadence and a simultaneous eight-branch refinement burst. In a mock 100 ms frame sequence the eight switches now spread across eight frames with 100% parent/child coverage, and are immediate in ground mode. The complete terrain seam checks still apply.

Two matched, 45-frame actual WebGL movement samples on cloud SwiftShader, 320×180 CSS, DPR1, 40 km flight / 15 km ground selection, Balanced flight and Low bike. Same native preset framebuffer after warmup, scripted 50 ms simulation steps, no adaptive scaling. All four runs had local terrain ready, no GL/page/local resource errors, identical before/after final coordinates. Detailed results: [stutter-measurements.json](stutter-measurements.json).

| Scene | Median CPU submission before/after | Maximum CPU submission before/after | Median displayed interval before/after | p95 displayed interval before/after |
|---|---:|---:|---:|---:|
| Lumen fast flight | 4.3 / 2.7 ms | 70.8 / 47.0 ms | 691.65 / 91.7 ms | 1649.9 / 1450 ms |
| Survey Pass bike | 5.6 / 2.9 ms | 72.2 / 26.2 ms | 108.35 / 116.6 ms | 1150 / 1400 ms |

These are diagnostics on a software GPU with changing streamed geometry, not physical-GPU FPS. CPU submission peaks improved in these samples but flight p95 CPU submission worsened and displayed intervals were mixed. A later flight frame still spent 28 ms on seam work alone. The user should test the same route and graphics preset on their PC; if it still hitches, collect frame timing and investigate asynchronous seam preparation, synchronous town/landmark geometry and GPU execution. No claim of eliminating all stutter.

Reproduce with `python tools/browser-render-audit.py --profile-sections --output /tmp/stutter-audit --scenes lumen-fast survey-pass-bike --width 320 --height 180 --view 40 --ground-view 15 --min-warm 22 --max-warm 120 --frames 45 --timeout 130`. The optional timed sections are inserted only in the temporary intercepted script, not production.
