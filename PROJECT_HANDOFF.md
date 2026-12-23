# Sunward — Codex project handoff

## Current development build

Stage 3 is authorized and in progress on `development`. **The Last Expedition** adds missions 35–40. The campaign now has 122 steps, 20 stations and five bicycle trails. Release and changes to `main` still require separate authorization.

A completed Stage 2 save opens paused at mission 35. Select Resume campaign in the journal. Tune the vault radio to Thunderhead, fly the weather survey and relay the forecast from Windgap Saddle. Ride the new trail both ways, recover a filter underwater at Starwatch Point and align the telescope at Sunrise Observatory. Return to Sandstone Field, stop on the strip and transmit the atlas from the radio cabinet. Homeward Light alternates with the regular score.

Runway approaches refine terrain before the strip enters draw range. Keep a full terrain cell of level ground beyond the threshold to prevent interpolated terrain clipping the pavement. Sunward v1.0.0 shows its version in Settings. The temporary recording controls have been removed. Existing saves are unchanged.

### Working with objective equipment

Hold the bound salvage control (default F) at a marked instrument, package or underwater case. The camera briefly frames the mechanism. Releasing the control reverses the movement. Leaving the interaction area cancels it. Bearing puzzles require alignment before starting. For a loose glass lens, walk behind the aircraft and hold the control within six metres of the buckle. Drops still use one press during the flight window. Optional settlement caches, landmark salvage and rare finishes use a single press followed by a short retrieval. Stay nearby until it finishes.

The moving instruments, cargo, trail pennants, survey vanes and case meshes use `src/campaign/actions.js`. Mission definitions specify the prop separately from the player-facing text. Completed installations use the saved route checkpoint. Partial interactions and camera focus are transient. No save reset is needed.

### Stage 3 field checks

- Settlement floors sit 24 cm above their lot grade. Terrain tiles of 60–480 m cap supporting vertices under each building while the detailed mesh streams. Recheck doorways and stairs on sloped lots after changing tile resolution.
- Use linear clip coordinates for terrain, buildings, trails, pavement and cloud sheets. Logarithmic depth belongs in the fragment shader. Applying the logarithm to vertices behind the camera clipped large triangles directly ahead of the player.
- For ordinary field arrivals, land nearby and walk within the marked radius on foot. Dismount first. A loose lens still needs securing at the aircraft. Runway drills and courier transport require the aircraft at the destination.
- Cloud sheets fade at grazing angles and near the eye. A 100-view scripted sample at 1,800 m with an 85 km view reduced submitted cloud draws from 1,400 to 1,335 on Low and 5,042 to 4,776 on Ultra. This measures submission counts only. Profile frame times on hardware separately.

### Playing the new chapters

A finished Stage 1 save remains paused at index 14. Select Resume campaign in the journal to fly to Juniper Station. The chapter log lists all five chapters. Field stations lists sites reached through completed operations and opens the map at each site.

- The Wilderness adds a drifting weather balloon, intermittent rescue guidance, two wildlife surveys, a medicine drop, a timed gorge run, a trail ride and a mountain rescue. Aim from 8–45 m in photo mode. The capture key downloads a screenshot. The journal records species, biome and range.
- South Gorge starts at the southern end and runs north. Stay between 35 and 380 m above terrain at each bend. The course has a 65-second limit with extra clearance tolerance between turns. After completion, pause the campaign to replay the run from the journal. The best time uses simulation seconds.
- Forgotten Worlds includes a submerged listening room, a cargo hold, two engraved locks and the vault reading room. Walk between the shore posts, dive and descend before reaching the south entrance. Swim close to the orange case and interact. Use the dive binding again to return to shore. The vault shutters open once both locks are aligned.
- Free flight remains available. The chapter themes Juniper in Rain and Tide Tables alternate with the existing soundtrack. Weather and environmental audio settings still apply.

### Saves and implementation

No save reset is needed. Existing mission order, checkpoint counts, loan bikes and rewards remain intact. The Stage 2 vault remains unlocked after completion. An unfinished final checkpoint now points inside the vault. `expedition.album` holds field notes and `expedition.stats.gorgeBest` holds the fastest run. Replay mode and partial race times are transient. An interrupted replay returns to the paused campaign checkpoint.

`src/campaign/sites.js` defines site-specific geometry and collision. A change to a lock or recovered case invalidates that station's mesh. The station lookup in `src/world/outposts.js` is shared with both workers. Keep the index margins and trail profiles consistent when moving or adding sites. On reload, exact pad and trail grades supply footing while coarse terrain tiles refine.

### Verification and limitations

Run `node tools/test.mjs` for the complete regression suite. The simulated checkpoint test covers all 40 missions, 122 steps and 108 bicycle posts. It also exercises saved progress, quota failures, retries, resets, photo framing, replay and mesh generation. The continuous traversal test checks 40 landing requests, every new survey pass, the gorge, both directions of the new bike trails and all four swims using production movement code. It uses scripted inputs and simplified surroundings. It cannot establish live handling or collisions with every streamed object.

The optional Chromium harness loads normal saved positions and exercises one scenario per new mission. It uses WebGL software rendering, keyboard and mouse input, and a temporary loopback server. The standalone page is served over HTTP in that test. Browser checks are separate from the Node suite. See `src/README.md` for commands.

On the Stage 2 build, all 20 Low scenarios passed. Ultra standalone checks covered the telescope, submerged recorder and final vault. The completed-save check opened the station map and entered and left a canyon replay without advancing the checkpoint. The scripted stock aircraft finished South Gorge in 25.1 simulation seconds.

An isolated Node 24.22.3 benchmark over two million station queries per run gave a seven-run median of 532 ms before indexing and 44 ms after indexing. It used the same world points and returned 50 hits per run in both versions. This measures the lookup alone. In Chromium with SwiftShader the median animation interval over nine intervals on Low was about 383 ms in the listening room and 817 ms in the vault in a single-browser check. Timing varied considerably under concurrent load.

Remaining validation includes uninterrupted human play from mission 1 through 40, perceived difficulty, the audio mix, long-session memory use and frame times on real low-end hardware. The original seven-hour target for these chapters has not been measured. The cloud software renderer was slow, particularly on Ultra. Do not extrapolate its timings to a Chromebook or claim a release benchmark.

## Original Stage 1 handoff

**Prepared:** 2026-12-21 (user local date)  
**Repository:** [creator000041-eng/Flight-game](https://github.com/creator000041-eng/Flight-game)  
**Target branch:** [development](https://github.com/creator000041-eng/Flight-game/tree/development)  
**Protected release branch:** main  
**Status:** Stage 1 implemented; legacy Meridian removed; Stage 2 not started or authorized.

This document transfers the project's design history, the recovered overhaul plan, the current implementation and practical engineering guidance to Codex. Follow AGENTS.md for ongoing work. All plans below are design context, not permission to begin the next stage.

## 1. What this game is

Sunward began as Flight, a single-file browser-based procedural 3D flying game. It evolved into an open-world aircraft and ground exploration sandbox with upgrades, settlements, rare discoveries, walking, wildlife, diving and bicycle riding. The user values exploration and impressive scenery more than combat or complex management systems. The game should run smoothly on ordinary hardware such as a Chromebook and look attractive at high settings. The user also uses GitHub Pages to share the game.

CrazyGames rejected Flight with generic feedback that the overall quality did not meet platform expectations. There was no specific technical or integration defect in the feedback. The response was to make the game more coherent and engaging, with intentional onboarding, polished motion and scenery, less intrusive UI, and a meaningful campaign. No acceptance or release has been established.

The user's creative direction is a relaxing flight/exploration experience with realistic-feeling handling, not an imitation of a proprietary game. Preserve the freedom to fly anywhere, switch off tracking, discover locations, and explore independently of mission progression.

## 2. Recovered original overhaul plan

The prior proposal replaced the old repetitive 12-chapter survey campaign with five genuinely distinct chapters and purposeful mission types, supported by custom 3D world structures, environmental storytelling and improved procedural scenery. The earlier proposal gave the following names, mission counts and approximate play lengths. These were design targets, **not measured durations or current content totals**.

| Chapter | Original mission goal | Original duration goal | Progress |
|---|---:|---:|---|
| 1 — First Flight | 6 | ~1 hour | Implemented in Stage 1 |
| 2 — Beyond the Valley | 8 | ~2 hours | Implemented in Stage 1 |
| 3 — The Wilderness | 10 | ~3 hours | Not implemented |
| 4 — Forgotten Worlds | 10 | ~4 hours | Not implemented |
| 5 — The Last Expedition | 6 | ~3 hours | Not implemented |
| Total | 40 | ~13 hours, plus optional exploration | 14 missions implemented; 26 planned |

Ten mission archetypes from the recovered proposal:

1. Search and rescue — locate people, wrecks or distress signals; reach and assist them.
2. Storm chasing — locate and investigate active weather; make decisions based on conditions.
3. Emergency landing — manage energy, approach and terrain with compromised thrust or other challenges.
4. Archaeology — identify physical ruins, inscriptions, relics and artifacts in explorable environments.
5. Mountain biking — traverse meaningful terrain routes and reach otherwise awkward destinations.
6. Wildlife photography — observe and photograph species in their habitats.
7. Cargo delivery — transport meaningful payloads with handling, loading/unloading and destination constraints.
8. Canyon racing — fly a readable terrain route; prioritize flying skill rather than arbitrary repeated rings.
9. Underwater recovery — locate and recover objects from explorable coastal or submerged sites.
10. Long-distance expeditions — link remote discoveries, weather, landing, navigation and exploration into substantial journeys.

Visual/world goals recovered from the proposal: purpose-built 3D landmarks and models for objectives; richer settlements and infrastructure; physically legible mission objects; landmarks that give meaningful navigational cues; terrain and environments that support landing, exploration and alternate approaches. Performance goals: procedural generation, instancing, LODs, proximity-loaded interiors, animation budgets, pooled effects, background generation and graphics choices from low-end through ultra, without removing gameplay-critical geometry.

### Stage boundaries and recovery confidence

The user asked to split the large overhaul into three stages, implement the first third, then wait for prompts for the remaining two. Stage 1 actually implemented chapters 1 and 2, 14 missions, then retired unused legacy code at the owner's request.

The exact original Stage 2/3 task-by-task split was not recoverable from the accessible prior conversation. Do not invent it as established fact. The following is a sensible **proposed** allocation consistent with the five-chapter outline, to be confirmed when the owner authorizes the next stage:

| Stage | Scope | Gate |
|---|---|---|
| 1 (done) | First Flight and Beyond the Valley; campaign foundations; core flight, cargo, rescue and bike operations; old campaign removal | Existing implementation and regression baseline |
| 2 (proposed) | The Wilderness and Forgotten Worlds, 20 new missions; new wilderness and archaeological/coastal sites; storm, wildlife, canyon, underwater and exploration mechanics, integrated with existing flight/bike/exploration | Await explicit Stage 2 request; play-test and revise duration estimates |
| 3 (proposed) | The Last Expedition, 6 new missions; connected multi-skill expedition finale; world/visual/audio/performance and progression polish; final QA and release readiness | Await explicit Stage 3 request |

No detailed mission names or chapter-specific scenarios for the remaining 26 missions are confirmed by the recovered outline. Design them coherently rather than padding play length with travel or repetition. More 3D shapes are worthwhile when they communicate story, help players navigate or enable interaction; decorative geometry alone is not a mission.

## 3. Repository and milestone history

Branch heads when reviewed (before the documentation-only commit):

| Branch | Commit |
|---|---|
| development | `d9026a43f45c34855fb9ae0f5f95e5f692469829` |
| main | `573f8562268608704532537a39ffa924485601dd` |

Key development milestones (commit abbreviations link to the repository):

| Commit | Purpose |
|---|---|
| [dd3bed7](https://github.com/creator000041-eng/Flight-game/commit/dd3bed79691103db7e1fe99c688f126313ee5844) | Split monolithic HTML into source, styles, assets and build tooling |
| [b08f35a](https://github.com/creator000041-eng/Flight-game/commit/b08f35a8dd9daf8777c0c41f4d06c698e1ecc18d) | Fix cloud roll behavior |
| [ca48398](https://github.com/creator000041-eng/Flight-game/commit/ca48398889e2cc1f662f03e64d0fed7e89fd090a) | Improve river continuity |
| [45a66f0](https://github.com/creator000041-eng/Flight-game/commit/45a66f07b4458a8a1989c7deb9394565da4469d1) | Velocity-aware landing and longer quest approach |
| [5394616](https://github.com/creator000041-eng/Flight-game/commit/53946160bcab6f2077e7efa7e0d8cb6ba5b27004) | Stage 1 campaign |
| [d9026a4](https://github.com/creator000041-eng/Flight-game/commit/d9026a43f45c34855fb9ae0f5f95e5f692469829) | Retire Meridian routes, simplify saves and remove unreachable parts code |

The pre-overhaul Sunward.html in the chat/library is historical, not the current source of truth. Its 12 chapters used survey legs, sequential flight rings and site objectives. That campaign is superseded by development's field operations. Never copy the old full HTML over the new branch to start Codex work.

## 4. Stage 1 content currently implemented

The new campaign consists of 14 missions and 37 sequential operations, with five fixed sites and two bike routes. The first six are First Flight; the next eight are Beyond the Valley.

| # | Chapter | Mission | Player activity |
|---:|---|---|---|
| 1 | First Flight | Trim check | Sustain powered flight above 430 km/h, then hold stable level flight |
| 2 | | The dark strip | Scan Sandstone's runway and land on the strip |
| 3 | | Ground power | Start the generator and switch on the runway lights at the tower |
| 4 | | Broken transmission | Triangulate a distress signal from flight, then land at Floodplain Ridge |
| 5 | | The missing courier | Inspect the wreck log, follow debris to the courier's tent, escort the courier back to the ship |
| 6 | | A seat home | Fly the courier to Sandstone, stabilize approach, land and check in at the dock |
| 7 | Beyond the Valley | Glass freight | Load a lens, fly to Aspen Exchange, re-secure straps at the ship if necessary, unload |
| 8 | | The exchange | Read trail dispatch and sign out a local loan bike |
| 9 | | Timber run | Follow trail posts to the northern cabin and recover the radio |
| 10 | | Return post | Ride the same trail in reverse to return the radio and connect it |
| 11 | | Special delivery | Load a beacon and release it above the Cypress drop zone under flight constraints |
| 12 | | Dead stick | Glide without thrust, land on the runway, reset the breaker |
| 13 | | The last manifest | Load river charts, scan markers from the cockpit, land at River Post and deliver |
| 14 | | Light the line | Take a relay battery, bike to the relay, power it, return along boardwalk and send all-clear |

Fixed sites in `src/world/outposts.js` (world-space metres, x/east, y/elevation, z/north):

| Key | Site | x | y | z | Distinct geometry/use |
|---|---|---:|---:|---:|---|
| mesa | Sandstone Field | -38921 | 1127 | 21434 | Graded runway, windsock, tower, freight/loading area |
| marsh | Floodplain Ridge | -55660 | 773 | -17726 | Wreck and debris trail, rescue tent |
| aspen | Aspen Exchange | -180926 | 1918 | -124604 | Trading post, bike rack, cabin, 11-post trail |
| delta | Cypress Airfield | -122060 | 9 | -265092 | Runway, drop zone, breaker and freight |
| braid | River Post | 28781 | 61 | -299424 | Relay cabin, boardwalk, 13-post route |

Trails are traversed in both directions in the campaign, totaling 48 posts. Loaned bikes are available locally for mission purposes and do not grant the permanent unlock.

Radio interactions require aiming while near the tower. Fragile cargo can loosen due to rough flight and must be resecured at the parked ship. The physical scene supplies the cues and the journal supplies current requirements. The ship is not supposed to be teleported onto mission targets during landings.

Chapter rewards are improved airbrakes after mission 6 and improved landing jets after mission 14. Campaign tracking can be toggled. Checkpoint completion is persisted; cargo is derived from the checkpoint to avoid losing or duplicating deliveries across reload. The journal currently ends with "The line is open" after all five Stage 1 sites are linked. It will need explicit chapter handling and updated completion behavior when more chapters are added.

The first-flight onboarding guide is a separate optional flow in Lumen Valley. Campaign activation can disable the guide; keep both coherent and do not reintroduce conflicting simultaneous instructions. Optional discoveries and expeditions remain available after the legacy campaign purge.

## 5. Design history and standing gameplay requirements

These requirements are distilled from repeated requests over the life of Flight/Sunward. They are design intent, not a claim that every behavior is fully implemented or bug-free. If current source differs, inspect and test it before proposing changes.

### Flight and landing

- Starting ship speed cap was set to 5,000 km/h. Upgrade acceleration and steering through salvage, with much slower base acceleration and turn response than early builds. Max upgrades restore strong performance. Legendary/Unlimited Drive removes the speed cap. Do not confuse this progression cap with a minimum speed.
- The later realistic-flight revisions explicitly remove the old 300 km/h minimum. Allow stall, gravity, drag, inertia, wind, slope/energy effects, and speed gain from descending. Maintain smooth and enjoyable controls, especially nose-down response at all speeds. Do not reintroduce a base speed or an artificial recovery clamp.
- Thrust, airbraking, stall warnings, smooth bank/roll, optional cockpit and pitch inversion should feel consistent. No involuntary spinning.
- Landing begins high-detail ground streaming when requested. It should continue momentum, tilt/brake and apply visible downward thrusters before settling. Adapt landing timing to velocity; do not visibly yank the player to a destination. The current controller forecasts stopping position and searches no farther than 12 m from it for a safe landing; rejects unsafe braking corridors. Quest guidance shares the wind-aware stopping calculation; keep this single-source behavior.
- Explicit quest warp can remain available to avoid unreasonable travel, but currently leaves a 10 km approach and is disabled within 11 km of the objective. No warp on ordinary landing. Check terrain clearance along the approach and keep runway bearings sensible.

### World, scenery and exploration

- Procedural biomes should have dramatic height variation and coherent transitions, including mountains, cliffs, valleys, forests, lakes, wetlands, rivers/floodplains, deserts, oases, snow/polar areas and coasts. Add new biomes only if they add meaningful content.
- Historical requested exploration features include ancient ruins and abandoned observatories, meteor craters, natural bridges, waterfalls, isolated islands, crashed spacecraft, legendary locations, dynamic weather (storms, snow, dust, local fog, lightning), day/night, stars and aurora. Use visual variety with restraint. Do not assume all requested landmarks are implemented.
- Clouds should be world-oriented, high quality, appropriately layered and not roll with the player. Rivers should form connected drainage paths and continuous channels across terrain tiles rather than disconnected thin lines; maintain consistent terrain/water elevation and mesh/physics.
- Ground should be detailed from landing initiation onward, with convincing soil, grass, rock, leaves and trunks; avoid stretched vertical cliff striping. Ground walking and sprinting use natural view bob; allow jump, zoom and diving as appropriate.
- Wildlife means birds, flocks, herds and biome-appropriate species. Historical defects included animals disappearing on contact and flock position jumps. Preserve continuous movement and appropriate collision/proximity behavior. Avoid overwhelming frame/audio budgets.
- Settlement tracking is a player-toggleable aid. Settlements should be relatively rare and placed in scenic varied locations. Flatten/terrace around structures on steep terrain. Vary village layout, scale, style and house design; support multi-floor buildings, accessible interiors, stable stairs, sound doorframe/floor geometry and collision, and hidden loot outside or inside houses. Historical defects include walking through objects, glitched doors/floors and foundations.
- Procedural worlds and mission sites must coexist: reserve site/trail footprints, coordinate hydrology/terrain/collision, ensure objectives remain accessible at all presets.

### Progression and replayability

- Salvage upgrades accelerate/steer the ship; legendary drive unlocks unlimited speed. Findable rare finishes and distinct ship designs should be rewarding; rare cosmetics surface only after unlimited speed. Previous wishes also included separate engine effects, canopy/material options, braking, landing thrusters and nav upgrades; avoid bloating menus.
- The map reveals explored areas, journal tracks biomes and landmarks, waypoints support return trips and lifetime exploration statistics. Keep optional free exploration available alongside missions.
- Permanent bikes should be guaranteed discoverable at every village once Legendary Drive is unlocked; early rare workshop discovery was also discussed. Current code allows a bike at a rare workshop even before legendary, as well as when unlimited or a legendary item is present. Verify the owner's preferred early-access policy before changing it; do not undermine the local loan-bike campaign mechanic.
- After permanent bicycle discovery, allow summoning. Keep findable powerful ship lights and bicycle light.

### Bicycle

- Default W pedal, S brake, A/D steer, Space jump/hop. Mouse forward/backward controls pitch while riding in air; horizontal mouse air-steering. V is contextual discover/mount/dismount/bail. Respect remapped bindings. Ground walking has separate handling despite shared keys.
- Pedal contribution has a reasonable limit; downhill gravitational acceleration may exceed pedal speed, not arbitrarily stop around 215 km/h. Resist motion through realistic friction and drag. Handle terrain smoothly using consistent contact probes, slope orientation and velocity; avoid random speed resets.
- Small obstacles can be traversed with suspension/bounce, jumps should clear objects when sufficient, and glancing impacts should deflect rather than abruptly zero velocity. Large frontal impacts may cause a crash, with an over-handlebars launch if physics warrants. Rider can bail in air, steer enough to avoid obstacles, rotate/pitch in air and ollie including downhill at speed.
- Improve high-speed turning responsiveness while retaining stable control, avoid camera clipping or excess low camera angle along steep downhills. Mature colors/model, readable bike speed and lights. No permanent irrelevant text covering the riding view.
- Keep collision behavior and checkpoint accessibility stable between ground mesh tiles, terrain generation and rendered obstacles.

### UI, accessibility and audio

- Grey translucent unobtrusive UI, readable typography, center contextual prompts that naturally fade, actionable instructions for landing and objectives. No random HUD bubble, harsh bright panels or permanent ride text. Player should customize HUD visibility, opacity, color and size; keybindings and inverted pitch options. Controls and music toggle in settings, not the flight screen; settings default minimized/collapsed.
- Onboarding must clearly explain actual key actions (e.g. default L lands and E exits/boards), with timing/context grounded in the live action. Avoid retry-ring controls and repeated prompts after completion.
- Music is calming instrumental with varied soundtracks, above environment by default. Spatial environmental ambience changes with cockpit, flight speed, ground, biomes, wildlife, underwater state, weather/rivers and waterfalls. Smooth mode transitions; no jarring beeps. Browser audio may need a user gesture.
- Photo mode should hide HUD and offer free camera/screenshot capture; cockpit should provide meaningful visual/instrument context. Atmospheric and supersonic effects should be subtle and performance-conscious.

### Saves, deployment and scope

- LocalStorage saves location and progress so a reload can resume in the same place. Settings reset gives players a way to clear progression. Saves are browser-origin specific (local file, Pages, portal differ); do not promise account/cloud sync.
- User authorized resetting any/all game saves during the overhaul. Avoid preserving obsolete code solely for compatibility. Prefer explicit reset/migration with scoped keys when architecture changes; keep player options independent where practical.
- Remove production test keys such as T-grants-upgrade, debug URL flags including ?test=1, and retry-ring UI. Automated testing belongs outside shipped client behavior.
- Do not generate extra CrazyGames ZIPs without a request. Keep offline one-file build and static hosted build usable. Do not modify main or GitHub Pages release settings without authorization.
- User does not want the game overcomplicated. Prioritize cohesive, beautiful, robust gameplay rather than maximizing system count.

## 6. Current architecture and navigation guide

The current repository is a static WebGL JavaScript project with no required npm installation. Node 20+ is the documented tooling baseline. Open index.html with repo folders intact, or build the portable single HTML. GitHub Pages can host the relative static paths.

| Location | Responsibility |
|---|---|
| index.html | Menus, HUD markup, entry scripts and styles |
| styles/base.css, interface.css, instruments.css, fonts.css | UI and typography; preserve font license |
| assets/ | Local fonts and title image |
| ui/preferences.js | HUD customization and persistence, outside game closure |
| src/manifest.json | Ordered game and worker source lists |
| src/platform.js | Platform lifecycle integration (CrazyGames Basic Launch, no ads/account system) |
| src/core/ | Controls/default bindings, vectors, startup, session, frame loop and location persistence |
| src/flight/ | Forces, drag, stall and flight integration; warnings |
| src/game/walking.js | Ground movement, landing/takeoff/boarding, safe stopping geometry |
| src/bike/ | Equipment, mount, collisions, crashes, handling, jumps, simulation, rendered model |
| src/game/ | Exploration, settlement interactions, upgrades, progress, diving and photo mode |
| src/world/ | Biomes, landforms, water, terrain, settlements, outposts, scenery, wildlife and weather |
| src/workers/ | Terrain and scenery generation worker entry points and context helpers |
| src/render/ | WebGL, sky, mesh streaming, ground, scenery, aircraft, villages, effects, lights, resolution |
| src/campaign/ | Field routes, operation validation, custom 3D structures and journal/HUD |
| src/quests/warp.js, rewards.js | Explicit approach warp and optional field rewards (not the old campaign) |
| src/ui/ | Guidance, instruments, map, notifications, settlement indicators |
| src/audio/ | Procedural music and environmental sound |
| tools/build.mjs | Assemble game and workers, validate syntax/resources, optionally create offline page |
| tools/test.mjs, campaign-test.mjs | Automated regression suite |
| dist/game.js | Checked-in generated runtime; rebuild from sources |
| dist/Sunward.html | Optional generated local standalone file; keep out of commits unless requested |

The split is by subsystem, not ES modules. Source is concatenated into one private closure by tools/build.mjs, alongside generated worker strings. Do not insert import/export into these files without intentionally redesigning the build. Game and worker manifest arrays must remain synchronized for shared generation. The restructure improves maintainability and testability; splitting files alone does not automatically increase FPS. Actual performance comes from reducing per-frame/streaming work, geometry/draw calls, memory churn and redundant calculations.

For campaign changes, inspect routes.js (`operationsBook`, `routeState`, `readCampaign`, `advanceRoute`), operations.js (`campaignTick`, `campaignAction`), structures.js (interaction geometry and collision) and panel.js (chapter labels, prompt, journal and `campaignWarp`), plus shared outposts.js. Current chapter transition/reward checks are index-based. Extend deliberately for new chapters and update tests; do not mutate existing mission order without save handling.

### Persistence and removed systems

Aircraft unlocks, expedition/journal data, settings/control bindings, HUD preferences and location use browser LocalStorage. `sunward.location.v1` stores the resumable position/mode; location saves on page hide/visibility changes as well as gameplay. `expedition.campaign` holds the new campaign checkpoint (index, step, post, active, loose); validate restored data. `flight.sunward.guide`, `flight.exp.preferences`, `flight.music.v1` are among the preference keys. Inspect constants and reset functions in current source before changing schema. Writes may fail due to blocked/quota-limited storage; maintain playable fallback.

The retired Meridian ring files `src/quests/chapters.js`, gates.js, journal.js, navigation.js, objectives.js and surveys.json were removed. Legacy routes, gate drawing, ring retry, and unreachable parts code are not future-stage foundations. Ordinary exploration, warp, procedural geometry, rewards and the separate onboarding guide remain. Do not resurrect old routes from the Library HTML. There is no need to carry old save fields forward if they no longer serve the game.

## 7. Controls reference (defaults; settings allow customization)

Read `src/core/controls.js` for the authoritative mapping. Flight W/S pitch, A/D bank/turn, Shift thrust, Space airbrake. On foot W/A/S/D movement, Shift sprint, Space jump; mouse look; F collect/interact; Z zoom, X reset zoom. On bike W pedal, S brake, A/D steer, Space hop, mouse pitch/air steer. General L land/take off, E exit/board, V bicycle, N lights, C cockpit, B map, J journal, P photo, H screenshot, G dive, R random respawn, K skip guide. Escape and actual interaction context are handled by the session layer. Do not hard-code displayed shortcuts when bindings are configurable.

## 8. Build, testing and current verification

From a local checkout of development:

```sh
node tools/build.mjs
node tools/test.mjs
node tools/build.mjs --standalone
```

Open index.html or dist/Sunward.html in a browser. For local served testing (optional), use a static server from the repo root, e.g. `python -m http.server 8000`, then open http://localhost:8000. Different origins have independent saves.

For this handoff, the current development branch was inspected. The local source snapshot's Git blob hashes for src/manifest.json, src/campaign/routes.js, dist/game.js, tools/test.mjs and index.html were matched against the remote commit. `node tools/test.mjs` was run successfully on the snapshot with Node 24.24.0. It checked the generated bundle, scripts, assets, terrain/water/ground/scenery workers, deterministic terrain, cloud roll at three detail levels, a known three-reach stream, and all Stage 1 campaign checkpoint transitions plus bike-trail clearance and 48 posts.

These automated checks use Node VM contexts, worker callbacks and simulated pilot positions. They do not demonstrate complete live gameplay, real keyboard/mouse control, actual WebGL performance, full collision/house coverage, audio mix or a 13-hour campaign. Prior Stage 1 work also used simulated traversal and offscreen graphics diagnostics; those diagnostics are not part of the committed automated suite. No live browser playtest was performed as part of this documentation-only handoff.

Next live QA should specifically cover:

| Area | Regression scenarios |
|---|---|
| Fresh start | Start/skip tutorial; key prompts, L landing, E walking, starter loot, transition to campaign/free flight |
| Aircraft | Stall/recovery at low/high altitude, dive/energy gain, turns across upgrades, cockpit, wind, brake and landing path at speeds/terrain slopes |
| Campaign | All 14 missions from ordinary play, including off-axis runway attempts, rejected approaches, tower aiming, reload mid-cargo, loose straps, airdrop limits, trails both ways, chapter rewards, save resume, track toggle |
| Bike | Uphill/downhill contact, accelerating beyond pedal limit, downhill hops at speed, air steering/pitch, obstacle clearance, glancing and large impacts, bail/overbars, terrain seams, camera, speed, text and local loan vs permanent ownership |
| World | Continuous rivers/waterfalls, cloud roll, steep cliff texture, detailed ground transitions, rare settlements, doors/windows/floors/stairs, loot reachable, wildlife continuity, water transitions |
| Presentation | HUD opacity/size/color, centered fade, key remap, title/settings/menu focus, input/pointer lock, photo/cockpit, audio modes and transitions, low/high presets |
| Persistence | First launch, reload flight/land/walk/ride safely, campaign checkpoint and unlocks, reset, blocked storage and offline vs hosted origin |
| Performance | Measure frame time, chunk generation and memory over long journeys and mode switches; check weaker GPUs, worker backlog and GPU resource cleanup |

Add deterministic regression cases in tools where possible, plus a repeatable browser testing protocol. Consider real browser automation and GPU profiling only with available tooling and explicit scope. Do not label the game bug-free based on VM checks alone.

## 9. Risks and unfinished work for later stages

- All remaining 26 missions and their new sites/models/mechanics must be designed and implemented upon authorization. The currently committed campaign is intentionally complete only through Stage 1.
- Campaign chapter/reporting/reward logic and several tests hard-code the 14-mission boundary and two chapters. Update when extending rather than creating duplicate state. Use stable IDs or documented save migration.
- The exact three-stage scope for stages 2 and 3 was not fully recovered. The allocation in Section 2 is a proposed interpretation, not a recovered verbatim instruction. Reconfirm before significant new implementation.
- The current Stage 1 checkpoint test teleports simulated players to targets. It does not measure live completion difficulty, fun, play duration or accessibility. Watch for travel becoming filler; measure actual chapter duration inclusively, including navigation and recovery.
- Existing historical defects may recur despite earlier fixes (especially landing, high-speed bicycle motion, terrain tile seams, door/floor/roof overlap, clouds and water). Investigate rather than assume a new system is needed.
- Actual current permanent bike conditions permit early workshops and any legendary item; confirm intended gate if user wants strictly after Legendary Drive. Local loan-bike behavior is intentionally separate.
- Performance targets recovered from discussion are aspirational. Use real profiling before claiming FPS improvements. No new dependencies or release package are required for this handoff.
- CrazyGames rejection rationale was generic. Improve quality first; do not automatically resubmit or claim integration compliance without separately checking requirements when release is requested.

## 10. How to continue in Codex

1. Open the GitHub repository in Codex and select/check out development. Confirm current branch and recent commits. Keep main intact.
2. Read AGENTS.md, this handoff and src/README.md. Run the baseline test and inspect actual game source before changes.
3. If the next prompt only concerns bug fixes or testing, stay in Stage 1 scope. Do not treat migration or this roadmap as Stage 2 approval.
4. When the owner explicitly requests Stage 2, present a coherent mission/site/mechanic design consistent with the recovered outline and simple exploratory gameplay. Confirm any important design changes or ambiguities. Extend existing systems and remove obsolete code rather than accumulating variants.
5. Keep documentation, source, generated bundle and tests synchronized. Commit on development only. Share tests performed, caveats and actual results. Wait again before Stage 3 and before any main merge or release.

The handoff intentionally documents both recovered prior intent and the real branch state. The source is authoritative for current behavior; the owner's future instructions govern design decisions.

### Development audio

The three volume sliders and recording mode live in Settings under Audio & input preferences. Recording mode persists in `flight.audio.mix`, hides the HUD and mutes music. It does not capture video. Older mixes default gameplay to 70%. Progress and controls are unchanged.

The mixer decodes one embedded bank after audio unlock. See [audio credits and repacking](assets/AUDIO.md). It uses at most eight continuous layers, six short effects and 20 scheduled music sources. Muted loops retire after a fade. Environment probes run at most twice per audio update, about 13 updates per second in play.

After building, run `python tools/browser-audio.py` with Python Playwright and Chromium. Repeat with `SUNWARD_PAGE=dist/Sunward.html` to check the standalone UI. The isolated second test renders a synthetic 26-second sequence through the production Web Audio modules. Check subjective levels, spatial direction and sustained frame rate on a physical Chromebook separately.
