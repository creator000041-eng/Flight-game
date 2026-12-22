# AGENTS.md — Sunward / Flight-game

## Scope and branch safety

These are project-wide instructions for coding agents. Read [PROJECT_HANDOFF.md](PROJECT_HANDOFF.md) before changing anything. The repository is `creator000041-eng/Flight-game`; the game is now called **Sunward** (formerly Flight).

- Work on `development`. Check the current branch, working tree and recent commits before editing. Preserve user changes. Never push to, merge into, force-update, or deploy `main` without explicit authorization.
- The overhaul is deliberately staged. Stage 1 is implemented; retired Meridian code has been removed. The owner authorized Stage 3 on development. Release and main remain separate decisions.
- Keep the game original. Do not use copyrighted game assets or reproduce another game's specific maps, UI or designs.
- Do not add a secret testing key, URL test mode (including `?test=1`), production cheats, or a retry-ring system. Put regression harnesses in `tools/`.
- Do not create a CrazyGames ZIP unless requested. Keep GitHub Pages and offline HTML playable. Do not assume portal acceptance.
- The owner has explicitly authorized save resets for this overhaul, including all progress if needed. Prefer compatibility when straightforward, but do not retain dead legacy systems solely to preserve their saves. Scope migrations to this game's keys, version breaking changes, document effects, and never silently clear unrelated origin storage.

## Product direction

Sunward is a relaxing, visually rewarding procedural open-world exploration game with meaningful flight skill, physically believable vehicles, and a varied campaign. The campaign should provide reasons to travel and explore; free flight remains a first-class mode.

- Prioritize smooth, fun, readable gameplay over feature count. No combat, sprawling inventory, unnecessarily elaborate menus, or repetitive ring chains.
- Keep grey, translucent, legible HUD styling. Show contextual instructions near the center, fading ordinary prompts when no longer relevant. Keep mission navigation and active safety information accessible. Avoid obstructive text, random bubbles and excessive brightness. Settings open collapsed by default and offer customization/key remapping.
- Strong visual identity, varied biomes, interesting settlements and landmarks, purposeful 3D mission objects, believable doors, floors, stairs and collision. Avoid disconnected rivers, cliff texture stretching, camera-locked clouds and low-resolution ground detail.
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

## Verification requirements

1. Inspect existing implementation and call sites before changing it. Maintain one authoritative terrain, physics, mission and save state rather than patching parallel code.
2. Add focused regression coverage for defects and new systems. Run the full `node tools/test.mjs` suite, and build the standalone version for runtime/build changes.
3. For visual/physics/interaction changes, actually test the running game in a WebGL browser with keyboard/mouse (and check the local build as feasible). VM tests alone cannot establish good rendering, input, audio or enjoyable handling. Use deterministic scenarios and screenshots when useful. Do not call a bug fixed in live play if only a simulated test was exercised.
4. Cover both typical and edge scenarios: low/ultra presets, tile boundaries, steep slopes, rapid movement, re-entry/reload, save failures, pause/menu focus, mode transitions, collision, missing/locked audio, and high-speed motion. Measure real performance before claiming wins.
5. Keep improvements scoped, avoid speculative refactors, and remove demonstrably unused code after tracing references in every manifest/worker. Maintain small logical commits. Report changes, test results, limitations, outstanding bugs, and any unapproved design assumptions.
6. Never claim a successful release, exhaustive testing, or hours of campaign play without evidence. The owner previously received a generic CrazyGames quality rejection; prioritize first-run quality and meaningful play.

## Current milestone

Stage 1 covers First Flight and Beyond the Valley (14 missions, 37 checkpoints/steps, 48 bike posts exercised by the current test). Stage 2 is implemented on development with 34 missions, 101 steps and 84 posts across the full campaign. Stage 3 is in progress with 40 missions, 122 steps and 108 posts in total. The full recovered campaign outline, implementation inventory, future-stage boundaries and known risks are in PROJECT_HANDOFF.md. Use the actual checked-out source as the authority if this historical handoff and code disagree.
