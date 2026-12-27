# Sunward — local reel recorder

Create one to five variable-length vertical Sunward videos at native **1080 × 1920, 60 fps**, using the game's real renderer and a directed, data-only creative plan with independently directed shots per reel. The recorder builds from your **current development checkout**, not a stale standalone copy. It builds in a temporary directory and never edits the normal game bundle, source, saves, or production page. It includes the three original instrumental tracks and caption styles; each plan chooses the music and writes its own captions.

## Windows setup

1. In GitHub Desktop, select the Flight-game repository and the `development` branch, then pull the latest changes. Use **Repository → Show in Explorer** to find the repository folder.
2. Install [Node.js 20 or newer](https://nodejs.org/) and Chrome or Edge if needed. Enable browser hardware acceleration. Keep the computer awake and unlocked. On Windows, the isolated recorder window is restored, moved onto your active display if necessary, and pinned above normal windows while capturing. The launcher attempts foreground activation and checks whether Windows actually grants focus. It closes before editing. If Windows denies focus or the computer is locked, switch to it manually. Other browser windows are not modified.
3. For finished MP4s, install [FFmpeg](https://ffmpeg.org/download.html) with the ASS subtitle filter and libx264 (NVENC is used when available). Add it to PATH, or put `ffmpeg.exe` and preferably `ffprobe.exe` in `tools/reels/bin/`. The recorder also checks the standard WinGet portable executable links directly, including when TRIGGERcmd has an older PATH. Restart TRIGGERcmd if you changed PATH. Without FFmpeg, the recorder saves raw WebM; you can edit it later.
4. Open Command Prompt and run `Check-Setup.cmd` from this directory. It validates the capture build and prints `RECORD_READY` and `MP4_READY`. Both should be true for a complete batch; the check cannot guarantee a hardware capture will succeed.
5. Double-click `Run-Reels.cmd`, or use the trigger below.

## Plan a reel batch remotely

The creative plan is [plans/next-batch.json](plans/next-batch.json). After installing this recorder update once, future **plan-only** edits on `development` do not require a new local Git pull. The existing **Sunward Record** trigger fetches the latest plan from the fixed public Flight-game GitHub URL, validates it, renders it against the local checkout, and stores the exact plan beside the raw footage. Failed or invalid online plans stop the job rather than silently recording an old plan. No remote scripts, arbitrary commands, external asset URLs, or uploaded files are accepted. The plan controls the gameplay mode (flight, walk, bike, swim, landed or scenic), locations, camera movements, shot order, actual solar time, weather, captions, music choice, reel count, length and filenames. The shots use directed paths in the real game renderer, not an autonomous quest-solving player. Version 3 plans can stage a ballistic bike jump and the real Keel Sound chart-case lifting animation without changing progress. The recorder uses its own High-quality capture preset and native resolution; the normal player graphics settings are untouched.

For a deliberately offline run of the checked-in plan, open a terminal in `tools/reels` and run `node record.mjs --local-plan`. For an offline setup/build test, use `node record.mjs --check --local-plan`. See [the plan schema and examples](plans/README.md). Updating the game source or the recorder itself still requires a local pull.

## TRIGGERcmd

Create a single fixed **foreground** trigger in the TRIGGERcmd GUI Editor.

| Setting | Value |
| --- | --- |
| Trigger | Sunward Record |
| Command | `cmd.exe /d /c call "C:\path\to\Flight-game\tools\reels\Run-Reels.cmd"` |
| Ground | foreground |
| Return Output | true |
| Allow Parameters | false |

Replace the example repository path with your actual folder path. Run as your normal Windows user, not Administrator. This launches only the fixed recorder; no general shell command, remote arguments, installation, or automatic upload is exposed. Save the trigger and then request a reel batch in ChatGPT. You can disable the trigger at any time.

## Files and results

Each run creates a readable dated batch folder in `tools/reels/output/` (ignored by Git), using your PC's local date. Example:

```text
output/
  2026-12-27 - Batch 01/
    01 - Sunward Before the World Wakes.mp4
    02 - Sunward Stay Above the Water.mp4
    03 - Sunward Three Different Worlds.mp4
    Source/
      Raw Gameplay.webm
      Recording Log.txt
      Reel Plan.json
      Review/
        Review 01.jpg
        Review 02.jpg
        Review 03.jpg
        Quality Review.json
  last-run.json
```

Each finished reel may be 6–45 seconds, with a batch cap of 100 seconds. Output is 60 separately rendered frames per second, original instrumental music extended using short crossfades, and captions timed independently per reel. The raw footage is the sum of the reel durations, silent. Earlier 8-second/30 fps raw batches retain their original format when finished. The recording log reports the renderer and progress. A new run on the same date takes the next available batch number; earlier batches are never overwritten. `last-run.json` identifies the latest job, status, and absolute file paths. Existing older batches keep their original filenames; `Finish-Reels.cmd` can still edit version 1 and 2 raw footage. Version 3 and 4 finishes use the saved per-job plan, never the currently published plan.

The recorder prefers NVIDIA NVENC for the MP4 export, with CPU libx264 as fallback. Native capture uses WebCodecs and frame-indexed camera positions: all 60 frames per output second are individually rendered, not duplicated or interpolated. The recorder may take longer than real time, and the larger batch requires more rendering and encoding work. It rejects known software WebGL renderers. MP4s are decoded for validation; with ffprobe, resolution, duration, frame rate, frame count, and audio are also checked. The browser uses a dedicated temporary profile, and the upload route is restricted to the local loopback interface with a random job token and fixed destination. The videos stay on your PC; the trigger only returns status text. After each MP4 export, the recorder creates a one-frame-per-second visual contact sheet per video, detects very dark/bright frames, near-black and stationary intervals, and records possible persistent path collisions reported by the actual streamed scene. Flags appear in the local Quality Review.json report and trigger output. A technical pass is not creative approval: inspect the contact sheets or full MP4s before publishing. Upload those images (small and fast) or the MP4s to ChatGPT for review and selective replanning. No automatic remote media transfer or public post is performed.

If FFmpeg was missing at capture time, install it and run `Finish-Reels.cmd` to edit the most recent completed raw capture. If a partial batch already contains finished MP4s, keep it and start a fresh batch rather than overwrite those files. Inspect the log if recording fails. Do not remove `capture.lock` until you are certain no recorder is running.

## Maintenance and limitations

The integration lives entirely inside this directory: `assemble.mjs` runs Sunward's normal standalone builder on a disposable copy of the source, then checks and injects the isolated capture harness. The assembler fails clearly if changes to game frame hooks break compatibility. No special URL or dev capture mode is added to the player game. The plan can change gameplay modes, world coordinates, camera moves, time and weather, durations and more independently of the recorder. Camera paths may need to be adjusted when the world changes. Run `node tools/reels/plan-test.mjs` from the game root to check the local plan's schema, current terrain clearance, frame offsets, captions, and standalone assembly. All normal game asset credits remain in the repository; the music in this folder is original generated instrumental audio (not a commercial soundtrack).

The owner successfully captured both the original 30 fps batch and the 3,600-frame 60 fps batch using the RTX 3060. The 60 fps export pipeline also passed synthetic-video duration, frame-count, frame-rate and full-audio checks. Batch 03 confirmed the complete remote capture and MP4 export workflow on the RTX 3060, with software H.264 encoding as the fallback. Windows reported that the initial window helper had pinned the recorder, but foreground activation was not confirmed by the owner; the revised helper now verifies activation, retries briefly, and positions the recorder on the active monitor. Batch 04 confirmed that the revised window appeared automatically and all three MP4s exported. Keyboard focus may still be denied by Windows; the recorder does not require keyboard focus. Batch 05 confirmed the original plan-driven workflow on the owner’s PC. The expanded multi-mode director uses newer capture format v4, supports earlier saved batches, and requires one local pull before testing on the owner’s GPU.
