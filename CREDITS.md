# Credits & Third-Party Notices

**The World of Septalis** is built primarily with zero-dependency vanilla JavaScript, HTML5 Canvas 2D, WebGL, Web Audio API, and the browser Web Speech API (`SpeechSynthesis`).

## Vendored Third-Party Library

| Library | Version | Purpose | License | Location |
|---|---|---|---|---|
| **Three.js** | `r183` | Stylized 3D WebGL world, terrain, water shader, instanced props, and cel-shaded rigs (optional 3D renderer alongside built-in Canvas 2D) | MIT License (`Copyright 2010-2026 Three.js Authors`) | [`vendor/three/`](./vendor/three/) |

## Procedural Art, World & Audio

- **Characters, Monsters, Bust Portraits & World Art:** Procedurally drawn with HTML5 Canvas 2D vector paths and Three.js procedural geometries (`src/art/`, `src/render3d/`) inspired by classic fantasy-anime & Studio Ghibli aesthetics—no copyrighted image sprites are distributed in this repository.
- **Sound Effects & Adaptive Music:** Real-time WebAudio synthesis using oscillators, noise buffers, filters, and stereo panning (`src/AudioManager.js`, `src/MusicDirector.js`)—no bundled copyrighted `.mp3`/`.wav` tracks.
- **Voice Narration:** Uses the host operating system and browser's native `window.speechSynthesis` voices (`src/audio/VoiceDirector.js`) with an automatic timed-subtitle fallback.

## Optional User Overrides

Users can supply custom `.png` sprite sheets, `.glb` models, or `.mp3`/`.ogg`/`.wav` audio clips in local `/assets/` subdirectories without modifying engine code; the simulation gracefully falls back to procedural generation whenever external files are absent.

## Trailer Narration, Sound & Music (`tools/record/`)

- **Narration Voice Engine:** Synthesized via **Microsoft Edge Neural TTS** (`edge-tts` Python client, MIT-licensed wrapper calling Microsoft's online speech synthesis service; voices: `en-US-GuyNeural` and `en-US-ChristopherNeural`), with optional **Piper TTS** (MIT) or offline Windows `System.Speech.Synthesis` fallbacks configured in [`tools/record/AUDIO.md`](./tools/record/AUDIO.md).
- **Trailer Sound Effects & Ambience:** Rendered directly from Septalis's own procedural WebAudio [`AudioManager`](./src/AudioManager.js) via `OfflineAudioContext` — zero external SFX libraries.
- **Trailer Background Music:** **No external/copyrighted music used.** Mixed over a basic procedural WebAudio ambient chord pad generated locally by [`tools/record/make_sfx.mjs`](./tools/record/make_sfx.mjs) (`music.mp3` absent by default).
