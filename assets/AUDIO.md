# Sunward audio credits

The game embeds field.mp3 in both builds. The settings panel includes credits so they travel with the standalone file.

- [Footsteps on different surfaces](https://opengameart.org/content/footsteps-on-different-surfaces) by congusbongus, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Recordings by swuing include [concrete](https://freesound.org/people/swuing/sounds/38873/), [grass](https://freesound.org/people/swuing/sounds/38874/) and [wood](https://freesound.org/people/swuing/sounds/38876/). Water combines [EminYILDIRIM](https://freesound.org/people/EminYILDIRIM/sounds/608663/) and swuing's concrete. [Gravel](https://freesound.org/people/Ali_6868/packs/21608/) by Ali_6868 is [CC0](https://creativecommons.org/publicdomain/zero/1.0/).
- [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) by rubberduck, CC0. The hit, metal, spring and slam sounds supply impacts and mechanical detail.
- [Forest Ambience](https://opengameart.org/content/forest-ambience) by TinyWorlds, CC0. The loop uses seconds 3–16 with a one-second crossfade.

Each of the first nine sound groups uses variants 1–3, trimmed, normalized and faded into half-second slots. The forest loop starts at 13.5 seconds. The bank is mono at 24 kHz and 64 kbps. The mixer also changes playback rate, level and filtering.

Normal builds use the committed bank. To regenerate it from the original OpenGameArt downloads, install NumPy and FFmpeg and run from the project root with the paths to the two ZIPs and the forest MP3.

```sh
python tools/pack-audio.py footsteps_0.zip 100-CC0-SFX_0.zip Forest_Ambience.mp3
node tools/build.mjs --standalone
```
