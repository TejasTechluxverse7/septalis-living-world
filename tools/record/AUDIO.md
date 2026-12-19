# Septalis Trailer Audio Pipeline (Narration, SFX, Ambience & Music)

Builds synchronized voice narration, game-authentic WebAudio sound effects, crossfaded island ambience, and subtle background music, then mixes, normalizes, and muxes the final audio track into `docs/assets/demo.mp4` without re-encoding video.

## 1. Quick Rerun Commands

From `tools/record/`:

```bash
npm run audio
```

This runs the four stages sequentially:

1. `node make_voice.mjs` — Synthesizes 12 lines from `narration.json` to `audio/voice/<id>.wav` (`48 kHz` mono) and places them cleanly onto `audio/voice_track.wav`.
2. `node make_sfx.mjs` — Opens `src/AudioManager.js` in Chromium `OfflineAudioContext` to render game SFX & ambience clips, generates `audio/sfx_track.wav`, `audio/ambience_track.wav`, and `audio/music_bed.wav` aligned to `shots.json`.
3. `node mix_audio.mjs` — Mixes all stems (`narration: 0 dB`, `SFX: -12 dB`, `ambience: -22 dB`, `music: -20 dB`) with `sidechaincompress` ducking under voice, runs two-pass `loudnorm` (`I=-16`, `TP=-1.5`) + `alimiter`, archives the silent master to `out/demo_silent.mp4`, muxes `docs/assets/demo.mp4` (`-c:v copy -c:a aac -b:a 192k`), and writes `out/demo.srt` + `out/demo_subs.mp4`.
4. `node verify_audio.mjs` — Verifies audio/video stream sync (`<= 0.1 s`), `volumedetect` & `ebur128` (`0` clipping), line bounds (`<= 2.7 words/sec`, `0` overlap), and extracts 3 verification clips for non-silence checks.

## 2. Changing the Voice Engine or Narrator Voice

Set environment variables before running `npm run audio` (or `npm run voice`):

```powershell
# PowerShell example:
$env:VOICE_ENGINE = "edge"            # auto | edge | piper | windows
$env:NARRATOR_VOICE = "en-GB-RyanNeural"
npm run audio
```

```bash
# bash/zsh example:
VOICE_ENGINE=windows NARRATOR_VOICE="Microsoft David Desktop" npm run audio
```

Engine detection order in `auto` mode:
- **`edge`** (`python -m edge_tts`): Microsoft Edge online Neural TTS (highest quality; requires internet). Defaults to `en-US-GuyNeural` (Narrator) and `en-US-ChristopherNeural` (Demon King, shifted down `-3` semitones + echo).
- **`piper`** (offline): Used if `piper` is on `PATH` and an `.onnx` voice model exists in `tools/record/voices/` or `PIPER_MODEL`.
- **`windows`** (offline fallback): Windows PowerShell `System.Speech.Synthesis` (`Microsoft David Desktop`, `Microsoft Hazel Desktop`, `Microsoft Zira Desktop`).

## 3. Editing Narration & Shot Timings

- Edit **`tools/record/shots.json`** only if you re-record `docs/assets/demo.mp4` with different shot timestamps (running `node record.mjs` regenerates `shots.json` automatically).
- Edit **`tools/record/narration.json`** to adjust text, start offsets, speakers (`"narrator"` or `"demon_king"`), or `maxDuration`. Keep lines concise (`<= 2.7` words/sec) ending at least `0.3 s` before the next shot. If a line overflows its slot, `make_voice.mjs` speeds it up cleanly (up to `1.15×`) and trims excess clauses only if still over budget.

## 4. Swapping Background Music

- Place your own licensed or royalty-free track at **`tools/record/music.mp3`** and run `npm run audio`.
- `make_sfx.mjs` loops/trims `music.mp3` to the video duration with a `1.5 s` fade-in and `2.5 s` fade-out, mixed at `-20 dB` and sidechain-ducked beneath narration.
- When `tools/record/music.mp3` is absent, `make_sfx.mjs` synthesizes a basic procedural WebAudio ambient chord pad (`Dsus2 → Cmaj7 → G6 → Am7`, sine/triangle voices).
