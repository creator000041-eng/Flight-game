# Sunward development

Open the root `index.html` with the repository folders intact. The checked-in bundle also works on GitHub Pages under a project subpath.

## Editing

Use Node 20 or newer. No package install is needed.

- Run `node tools/build.mjs` after changing source and commit `dist/game.js` with those changes. Never edit the bundle directly.
- Run `node tools/test.mjs` before pushing. This checks for a stale bundle, validates scripts and resources, and exercises both workers. Check rendering, input and audio in a browser too.
- Run `node tools/build.mjs --standalone` for a portable `dist/Sunward.html` with all local assets included. Keep this copy local. Browser saves are origin-specific, so a local copy may have different progress from the hosted game.

## Source layout

The root page owns markup. The stylesheets, assets and HUD preferences script load directly. The game uses one private scope to preserve initialization order and function hoisting. Source files are ordered by `manifest.json` and share state. They are not independent ES modules.

- `platform.js` handles platform integration before the private game scope.
- `core/` handles input, settings, startup, location saves and frame scheduling.
- `flight/` and `bike/` contain vehicle simulation and handling.
- `world/` contains procedural geometry, water, settlements, animals and weather.
- `render/` handles WebGL, meshes, streaming and effects.
- `game/` handles exploration modes, equipment, progression and interactions.
- `quests/` contains warp navigation and optional field rewards.
- `ui/` handles in-game instruments, guidance, maps and notifications.
- `audio/` owns music, shared mixing and sample playback, movement effects and spatial ambience. See [audio credits](../assets/AUDIO.md).

The build replaces @terrain and @scenery with worker scripts assembled from the same world sources. Keep shared generation code deterministic and independent of the DOM. Worker-only context and message handlers live under `workers/`. Preserve the font license in the fonts stylesheet.

## Campaign

The Journal tracks campaign missions and optional expeditions. Mission data lives in `campaign/routes.js`, checkpoint logic in `campaign/operations.js`, rendering and collision in `campaign/structures.js` and journal controls in `campaign/panel.js`. The terrain and scenery workers both load `world/outposts.js`. Keep existing mission and step order stable for saved games. Update the campaign tests when adding chapters.

Run `node tools/test.mjs` to check the bundle, workers, route access and simulated campaign progression. Browser testing is still needed for live input and rendering.

Stage 2 adds timed gorge navigation, camera framing, underwater recovery and instrument alignment. The five chapters start at indices 0, 6, 14, 24 and 34. The gorge timer is transient. Both workers use the same coastal grading and trail profiles. Keep salvage positions consistent with the natural seafloor used in diving.js.

For an interactive step, set the touch prop in `campaign/routes.js`. Reuse a mesh from `campaign/actions.js` or add its local geometry and movement there. The object transforms and temporary focus use simulation progress. Keep `campaign/sites.js` collision and checkpoint visibility consistent. The browser harness holds the salvage key through completion. Setting `SUNWARD_SHOTS` captures intermediate actions.

## Stage 2 and 3 verification

The Node suite includes `tools/campaign-test.mjs` for checkpoint and persistence tests and `tools/traversal-test.mjs` for continuous scripted movement. The latter uses production terrain, flight, landing, cycling and swimming code with simplified streamed scenery and UI. Run the build before testing a source change.

Optional browser checks require Python Playwright and Chromium. They start a loopback server, load fresh browser contexts with ordinary checkpoint saves and close them after each scenario. They never use the player's browser profile. From the repository root, run the following commands.

```sh
python tools/browser-stage2.py
node tools/build.mjs --standalone
SUNWARD_PAGE=dist/Sunward.html SUNWARD_PRESET=Ultra python tools/browser-stage2.py 23 26 34
```

Omit mission numbers to check all 27 Stage 2 and 3 scenarios, including a walk-in arrival at Juniper Station. Set `SUNWARD_SHOTS` to a local directory to capture selected scenes. The harness checks saved interactions and journal behavior. A full playthrough and device profiling remain separate tasks.

## Lighting checks

Run `python tools/browser-lighting.py` from the root to capture day, dusk, night and flight views. The default output directory is `/tmp/lighting`. Set `SUNWARD_SHOTS`, `SUNWARD_PAGE`, `SUNWARD_PRESET` or `SUNWARD_VIEW` to choose the directory, entry page, preset or individual view.

The main shader uses camera-relative face normals for sun, sky fill and rim lighting when standard derivatives are available. Without them it uses a simpler tint. Distance fog uses radial range and a low-altitude layer. In `render/lights.js`, one depth-tested additive point batch draws halos before clouds. Its depth projection must match the scene. Window panes with green above 2 encode warm indoor light. Keep other materials below that threshold.

## Blender resource imports

Drop self-contained static GLB files in `assets/models/` and double-click
`Import-Models.cmd` on Windows (or run
`node tools/build.mjs --import-models --standalone --dev-tools`). Only the optional importer
requires Python, Pillow and NumPy. See [the model resource workflow](../assets/models/README.md)
for the limits, labeled Lumen test yard and asset credit. Open the separate
`dist/Sunward-Dev.html` and click **DEV MENU → Warp to test asset yard (on foot)**.
If you only want to open the developer game using already compiled models,
double-click `Open-Dev.cmd` (Windows). It requires Node, not Python.
The normal player bundle and saves do not contain the developer tools.

The developer yard shows all 56 gameplay tree variations across 14 families,
with selectable near, flight, distant and closest LODs. The listed
`tree-*.glb` names bind only the matching world family; optional `-near` and
`-flight` suffixes choose independent detail models. See the model README.

## Visual review

In the local developer build, select a scenic viewpoint under **DEV MENU → VISUAL REVIEW**, then click **Warp to review scene**. Six ground/flight starts cover Lumen, South Gorge, Sandstone, Salt House and Starwatch. Use Escape to pick another view. Let the scenery settle before comparing the rolling FPS, 95th-percentile frame interval, actual canvas resolution, effective render scale and ground frame cap. All measurements use actual active game frames. Do not compare software WebGL FPS to a hardware GPU. Developer saves remain separate.
