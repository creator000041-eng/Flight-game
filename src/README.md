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
- `quests/` contains survey data, chapters, objectives, gates and rewards.
- `ui/` handles in-game instruments, guidance, maps and notifications.
- `audio/` handles music and environmental sound.

The build replaces @surveys with the JSON route data and @terrain and @scenery with worker scripts assembled from the same world sources. Keep shared generation code deterministic and independent of the DOM. Worker-only context and message handlers live under `workers/`. Preserve the font license in the fonts stylesheet.
