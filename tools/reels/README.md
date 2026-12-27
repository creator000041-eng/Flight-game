# Sunward — local reel recorder

Create three 8-second vertical Sunward videos at native **1080 × 1920, 30 fps**, using the game's real renderer and six scripted camera shots. The recorder builds from your **current development checkout**, not a stale standalone copy. It builds in a temporary directory and never edits the normal game bundle, source, saves, or production page. It includes the three original instrumental tracks and caption templates from the earlier reel batch.

## Windows setup

1. In GitHub Desktop, select the Flight-game repository and the `development` branch, then pull the latest changes. Use **Repository → Show in Explorer** to find the repository folder.
2. Install [Node.js 20 or newer](https://nodejs.org/) and Chrome or Edge if needed. Enable browser hardware acceleration. Keep the computer awake, unlocked, and the recorder window visible.
3. For finished MP4s, install [FFmpeg](https://ffmpeg.org/download.html) with the ASS subtitle filter and libx264 (NVENC is used when available). Add it to PATH, or put `ffmpeg.exe` and preferably `ffprobe.exe` in `tools/reels/bin/`. Restart TRIGGERcmd if you changed PATH. Without FFmpeg, the recorder saves raw WebM; you can edit it later.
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

Each run creates a unique subfolder in `tools/reels/output/` (ignored by Git):

- `Sunward-Raw-1080p30.webm`: 24 seconds, 720 rendered frames, silent.
- `Sunward-01-Cinematic.mp4`, `Sunward-02-Speed.mp4`, `Sunward-03-Exploration.mp4`: 8 seconds each, with original music and captions.
- `capture.log`: renderer and capture progress.
- `output/last-run.json` identifies the latest job, status, and absolute file paths.

The recorder prefers NVIDIA NVENC for the MP4 export, with CPU libx264 as fallback. Native capture uses WebCodecs and frame-indexed camera positions, so slower rendering does not change video duration. It rejects known software WebGL renderers. MP4s are decoded for validation; with ffprobe, resolution, duration, frame count, and audio are also checked. The browser uses a dedicated temporary profile, and the upload route is restricted to the local loopback interface with a random job token and fixed destination. The videos stay on your PC; the trigger only returns status text. Upload an MP4 to ChatGPT if you want feedback.

If FFmpeg was missing at capture time, install it and run `Finish-Reels.cmd` to edit the most recent completed raw capture. If a partial batch already contains finished MP4s, keep it and start a fresh batch rather than overwrite those files. Inspect the log if recording fails. Do not remove `capture.lock` until you are certain no recorder is running.

## Maintenance and limitations

The integration lives entirely inside this directory: `assemble.mjs` runs Sunward's normal standalone builder on a disposable copy of the source, then checks and injects the isolated capture harness. The assembler fails clearly if changes to game frame hooks break compatibility. No special URL or dev capture mode is added to the player game. Camera paths may need to be adjusted when the world changes. All normal game asset credits remain in the repository; the music in this folder is original generated instrumental audio (not a commercial soundtrack).

The standalone assembly and local transport/editing pipeline have been checked in the cloud. The complete native capture is still awaiting its first run on the owner's RTX 3060; actual render speed and image quality on that device are not yet verified.
