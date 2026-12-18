# Septalis Automated Trailer Recorder

Generates `docs/assets/demo.mp4` (`1920×1080`, `30 fps`, H.264), `docs/assets/hero.gif` (`800px` wide highlight loop, `12 fps`), and `docs/assets/trailer-thumb.jpg` (`1280×720`) by driving the live WebGL simulation in a real Chrome window.

## Prerequisites

- [Node.js](https://nodejs.org/) (v18+ / v20+)
- [Python 3](https://www.python.org/) (for `python -m http.server 8080`)
- Google Chrome installed (or Playwright Chromium fallback)
- `ffmpeg` on `PATH` (optional — `ffmpeg-static` is included in `devDependencies` as an automatic fallback)

## How to Run

From this folder (`tools/record/`):

```bash
npm install
node record.mjs
```

Wait for capture + encoding to finish. Final outputs are written directly to:

- `docs/assets/demo.mp4`
- `docs/assets/hero.gif`
- `docs/assets/trailer-thumb.jpg`

Intermediate frame PNGs are stored inside `tools/record/frames/` (ignored via `.gitignore`).

## Optional Background Music

If you place a royalty-free track at `tools/record/music.mp3`, `record.mjs` automatically mixes it at `-18 dB` with a `3 s` fade-out. When absent, the generated MP4 remains silent.

## Notes on Capture Method

`record.mjs` launches Chrome visibly (`channel: 'chrome'`, GPU enabled; falls back to headless SwiftShader ANGLE if display launch is unavailable) against `http://127.0.0.1:8080/?record=1` and steps the simulation cleanly at fixed `1/30 s` intervals via `window.__septalisRecord` (`pauseLoop()` / `advance(dt)`), capturing high-quality `1920×1080` JPEG frames (`quality: 96`) for smooth, zero-drop `30 fps` H.264 encoding. Normal gameplay without `?record=1` is completely unaffected.
