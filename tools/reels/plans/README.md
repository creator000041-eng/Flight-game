# Creative flight plans

Update `next-batch.json` on **development**, then invoke the existing Sunward Record trigger. No pull is required for plan-only updates once the updated recorder is installed. The public JSON plan is fetched from a fixed HTTPS URL; it never executes code from the network. New game or recorder changes still require a local pull. The latest plan file is public: never include secrets or personal data.

## Plan format (version 1)

- `id`: unique lowercase slug, up to 64 characters. `concept`: short description of the batch.
- `reels`: exactly 3. Each has a readable `title`, `music` (one of `cinematic`, `speed`, `exploration`), 2–4 `shots` totaling exactly 20 seconds, and 1–8 `captions`.
- A shot has a `label`, whole `seconds` between 4 and 12, `from` and `to` game-coordinate arrays `[x, altitude, z]`, `altitudeMode` (`absolute` or `clearance` above sampled terrain), `clock` (0–1 world time), `roll` (−0.5 to 0.5 radians), and `speed` (40–500, for aircraft animation). Flight moves continuously along the path; the camera and aircraft have minimum ground clearance.
- `cameraFrom` and `cameraTo`: each has `side`, `behind`, `above`, `ahead` (look target offset forward of the ship), `lookSide`, `lookHeight` (relative look target offsets) and `focal` (0.55–1.4). Units other than focal are world meters. Camera offsets ease smoothly over each shot. A negative `behind` position places the camera in front of the ship.
- A caption has numeric `start` and `end` times in its own reel, `style` (Hook, Brand, Sub, or URL), and plain `text` (up to two short lines, no markup or ASS control codes). URL captions may contain only `playsunwardgame.com`. The editor uses the existing original licensed-in-project music assets; it cannot fetch music from third-party URLs.
- Numeric ranges, paths, caption text, and exact field names are validated in `reel-plan.mjs`. Every recorded job saves its precise plan as `Source/Reel Plan.json`.

The example plan directs three distinct flight stories with nine shots total. For a new batch, set a new id and write new titles, routes, framing, and caption ideas rather than repeating an old plan. Prefer verified world coordinates and inspect the resulting footage: analytic terrain clearance checks do not guarantee aesthetic framing, stable scenery LOD, or avoidance of every built structure. This planner deliberately controls cinematic flight, not arbitrary gameplay commands.

Run `node tools/reels/plan-test.mjs` to validate the checked-in plan against the current analytic terrain and stand-alone build. Final visual and GPU verification requires the actual PC.
