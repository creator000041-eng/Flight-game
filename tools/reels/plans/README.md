# Sunward creative director plans

Update `next-batch.json` on **development**, then invoke the existing Sunward Record trigger. No pull is required for plan-only edits after installing the recorder. A recorder/game-code change still needs a pull. This public JSON is fetched from a fixed HTTPS URL, never executed as code. Do not put secrets or personal data in it.

## Version 2

- `id`: unique lowercase slug up to 64 characters. `concept`: short description.
- `reels`: 1–5, with a total batch duration up to 100 seconds. Each has a readable `title`, `music` (cinematic, speed or exploration), 1–8 `shots` totaling **6–45 seconds**, and 0–12 `captions`. Every second is 60 individually rendered frames. No fixed 20-second length.
- Shot fields:
  - `label`, whole `seconds` (2–45), `mode` (flight, walk, bike, swim, landed, scenic).
  - `from` and `to`: world-coordinate tuples `[x, altitude, z]` (x/z in metres within ±5,000,000). `altitudeMode`: flight/scenic use absolute or clearance; walk/bike/landed use ground (altitude component must be zero); swim uses positive depth below sea level (0.8–40 m). Ground mode uses the actual terrain/trail support; dive routes must be in the shallow ocean, clear of the seabed. Landed holds the aircraft at one stationary dry coordinate. Scenic moves the camera through the world without an aircraft in frame.
  - `hour` and `endHour`: 24-hour game-world clock; **05.8 = pre-sunrise, 06.0 = sunrise, 12.0 = noon, 18.0 = sunset, 00.0 = midnight**. Use equal values for a locked time, or different values for an intentional time-lapse (endHour can exceed 24 for a forward crossing of midnight). The real solar phase, fog, lighting, and sky are updated from these values, not a color filter.
  - `heading`: degrees, for stationary shots (otherwise derived from the path). `roll`: -0.5 to 0.5 radians; `speed`: 0–500 for the aircraft animation. Walking/bike/swim motion speed is derived from distance/duration.
  - `weather`: Clear, Mist, Rain, Thunderstorm, Snow, Sandstorm; `weatherStrength`: 0–1, zero for Clear. Uses actual world weather and particles.
  - `cameraFrom` and `cameraTo`: each specifies `side`, `behind`, `above`, `ahead`, `lookSide`, `lookHeight` (metres relative to actor/path), and `focal` (0.55–1.4). Offsets ease between endpoints. Walking/swimming can use a zero offset for eye-level footage. Bicycle: use small offsets for first-person footage with the handlebars, or a wider side/tracking shot for the bicycle model. Aircraft cameras must remain at least 8 m from the aircraft. Ensure a distinct look target.
- Captions: `start`, `end` seconds within that particular reel, `style` (Hook, Brand, Sub or URL), and plain `text` up to two short lines, no markup/ASS commands. URL captions can only use playsunwardgame.com. Music is chosen from the included three original tracks, extended with crossfades to the precise reel duration.

The director stages the real game modes and game assets along authored routes, using the original renderer, vehicle models, terrain and weather. These are directed camera/actor paths, not a general autonomous player solving quests or simulating player inputs. Cuts can switch mode, location, and hour. Choose collision-safe routes; there is sampled terrain/water preflight and runtime surface following, not an exhaustive collision/visual audit against every tree, house or wreck.

## Version 3 — scoped actions

Version 3 uses all version 2 fields and additionally requires an `action` on every shot. Use `none` for ordinary shots, `bike-jump` for a bike shot at least four seconds long, or `wreck-salvage` for a swim shot at least three seconds long. The isolated capture harness applies the game's 5.65 m/s jump impulse and 9.81 m/s² gravity along the authored path. The preflight checks that the camera follows a visible arc and the bike lands before the shot ends. A salvage shot must remain within the real Keel Sound chart-case interaction distance and depth; it drives the real case-lift renderer without awarding loot or changing saves. This is a staged action, not a simulated complete quest.

Version 1 and 2 plans remain supported. [director-v2-example.json](director-v2-example.json) uses different reel lengths, true sunrise/sunset/night, walking, biking, diving and a parked aircraft. [director-v3-example.json](director-v3-example.json) demonstrates the jump and salvage action. The next batch is the currently published plan. The director can mix these modes in any order, choose different locations and camera angles, and create fresh captions/music selections. [flight-v1-example.json](flight-v1-example.json) preserves legacy format compatibility. Saved older plans retain their original timing.

Run `node tools/reels/plan-test.mjs` for schema, frame, clock, camera and scene-mode checks. Actual visual and GPU verification still requires the PC.
