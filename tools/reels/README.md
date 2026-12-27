# Sunward — local reel recorder

Create three 20-second vertical Sunward videos at native **1080 × 1920, 60 fps**, using the game's real renderer and six scripted camera shots. The recorder builds from your **current development checkout**, not a stale standalone copy. It builds in a temporary directory and never edits the normal game bundle, source, saves, or production page. It includes the three original instrumental tracks and caption templates from the earlier reel batch.

## Windows setup

1. In GitHub Desktop, select the Flight-game repository and the `development` branch, then pull the latest changes. Use **Repository → Show in Explorer** to find the repository folder.
2. Install [Node.js 20 or newer](https://nodejs.org/) and Chrome or Edge if needed. Enable browser hardware acceleration. Keep the computer awake and unlocked. On Windows, the isolated recorder window is restored, moved onto your active display if necessary, and pinned above normal windows while capturing. The launcher attempts foreground activation and checks whether Windows actually grants focus. It closes before editing. If Windows denies focus or the computer is locked, switch to it manually. Other browser windows are not modified.
3. For finished MP4s, install [FFmpeg](https://ffmpeg.org/download.html) with the ASS subtitle filter and libx264 (NVENC is used when available). Add it to PATH, or put `ffmpeg.exe` and preferably `ffprobe.exe` in `tools/reels/bin/`. The recorder also checks the standard WinGet portable executable links directly, including when TRIGGERcmd has an older PATH. Restart TRIGGERcmd if you changed PATH. Without FFmpeg, the recorder saves raw WebM; you can edit it later.
4. Open Command Prompt and run `Check-Setup.cmd` from this directory. It validates the capture build and prints `RECORD_READY` and `MP4_READY`. Both should be true for a complete batch; the check cannot guarantee a hardware capture will succeed.
5. Double-click `Run-Reels.cmd`, or configure the optional trigger below.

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
    01 - Sunward Dawn Flight.mp4
    02 - Sunward Lake and Canyon Run.mp4
    03 - Sunward Hidden Landscapes.mp4
    Source/
      Raw Gameplay.webm
      Recording Log.txt
  last-run.json
```

The three finished reels are 20 seconds each (1,200 separately rendered frames per reel), with original instrumental music extended using short crossfades and retimed captions. The raw footage is 60 seconds, 3,600 frames, silent. Earlier 8-second/30 fps raw batches retain their original format when finished. The recording log reports the renderer and progress. A new run on the same date takes the next available batch number; earlier batches are never overwritten. `last-run.json` identifies the latest job, status, and absolute file paths. Existing older batches keep their original filenames; `Finish-Reels.cmd` can still edit their raw footage.

The recorder prefers NVIDIA NVENC for the MP4 export, with CPU libx264 as fallback. Native capture uses WebCodecs and frame-indexed camera positions: all 60 frames per output second are individually rendered, not duplicated or interpolated. The recorder may take longer than real time, and the larger batch requires more rendering and encoding work. It rejects known software WebGL renderers. MP4s are decoded for validation; with ffprobe, resolution, duration, frame rate, frame count, and audio are also checked. The browser uses a dedicated temporary profile, and the upload route is restricted to the local loopback interface with a random job token and fixed destination. The videos stay on your PC; the trigger only returns status text. Upload an MP4 to ChatGPT if you want feedback.

If FFmpeg was missing at capture time, install it and run `Finish-Reels.cmd` to edit the most recent completed raw capture. If a partial batch already contains finished MP4s, keep it and start a fresh batch rather than overwrite those files. Inspect the log if recording fails. Do not remove `capture.lock` until you are certain no recorder is running.

## Maintenance and limitations

The integration lives entirely inside this directory: `assemble.mjs` runs Sunward's normal standalone builder on a disposable copy of the source, then checks and injects the isolated capture harness. The assembler fails clearly if changes to game frame hooks break compatibility. No special URL or dev capture mode is added to the player game. Camera paths may need to be adjusted when the world changes. All normal game asset credits remain in the repository; the music in this folder is original generated instrumental audio (not a commercial soundtrack).

The owner successfully captured both the original 30 fps batch and the 3,600-frame 60 fps batch using the RTX 3060. The 60 fps export pipeline also passed synthetic-video duration, frame-count, frame-rate and full-audio checks. Batch 03 confirmed the complete remote capture and MP4 export workflow on the RTX 3060, with software H.264 encoding as the fallback. Windows reported that the initial window helper had pinned the recorder, but foreground activation was not confirmed by the owner; the revised helper now verifies activation, retries briefly, and positions the recorder on the active monitor. Its Windows behavior still requires a follow-up test.
