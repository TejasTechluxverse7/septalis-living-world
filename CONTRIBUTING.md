# Contributing to The World of Septalis

Thank you for helping improve **The World of Septalis**! Everything in this project runs directly in a modern browser with zero bundler or `npm install` step, so getting started takes less than a minute.

## 1. Local Setup

Browsers block ES module imports (`import ... from ...`) when opening HTML directly via `file://`, so always run a tiny static HTTP server in the project root:

- **Windows:** Double-click [`start.bat`](./start.bat) (launches `python -m http.server 8080`).
- **macOS / Linux / any terminal:**
  ```bash
  python -m http.server 8080
  # OR with Node.js:
  npx serve .
  ```
- Open **`http://localhost:8080/`** for the default 3D WebGL build, **`http://localhost:8080/?renderer=2d`** for the Canvas 2D fallback, or **`http://localhost:8080/art-test.html`** for the procedural character/expression test suite.

## 2. Core Architecture Rules

Before opening a pull request, please keep these invariants intact:

1. **Zero dependencies & no build step:** Keep vanilla JavaScript ES modules. Three.js (`r183`) is already vendored locally under `vendor/three/`; do not add CDN scripts or require npm builds for runtime execution.
2. **Strict Sim vs. View separation:** Modules under `src/` (`World.js`, `CharacterAI.js`, `Kingdom.js`, `Guild.js`, `QuestSystem.js`, `Combat.js`, `data/*.js`, etc.) **must never import `three` or read DOM/Canvas objects**. View code reads simulation state in one direction (`Renderer.js` for 2D, `src/render3d/RendererBridge.js` for 3D).
3. **Fixed 20 Hz simulation tick:** Keep `SIM_STEP = 1/20` intact and guard hot loops against per-frame object/array allocations so GC stays flat.
4. **"Bake once, draw cheaply":** Pre-bake static island layers, gradients, patterns, and sprites up front or in bounded LRU atlases rather than running `ctx.filter`, `shadowBlur`, or dynamic gradient creation every frame.
5. **No Silent States (`StateValidator.js`):** Every hero/NPC/monster state should register a visible animation, gameplay behavior, and audio trigger (synthesized via WebAudio in `AudioManager.js`, zero audio files required).
6. **Data-driven content:** Put new items, quests, monsters, story beats, kingdoms, and skills into `src/data/*.js` instead of hard-coding logic inside simulation loops.

## 3. Verification Checklist Before Submitting a PR

1. Test **both renderers** in Chrome or Edge:
   - Default 3D WebGL (`http://localhost:8080/`)
   - Canvas 2D fallback (`http://localhost:8080/?renderer=2d`)
2. Open the overlays to sanity-check your changes:
   - Press **`F2`** to inspect frame ms, draw calls, baked memory MB (`< 40 MB` target in 2D), and heap size.
   - Press **`F3`** to confirm `[Dev Assertion PASS] No Silent States` and `Quest Error: None`.
   - Press **`F4`** if touching voice narration, subtitles, or opening beats.
3. Confirm the browser console reports **zero uncaught errors**.
4. If updating `docs/` or metadata, keep landing images compressed under `200 KB` (WebP preferred) with `width`, `height`, and descriptive `alt` attributes.

## 4. Good First Issues

Looking for a clean place to jump in? Check out:
- Adding new side quests to `src/data/quests.js` or cooking recipes to `src/data/items.js`
- Adding new character voice profiles or dialogue lines in `src/audio/VoiceProfiles.js`
- Authoring optional sprite-sheet / PNG / `.glb` packs documented for `/assets/`
- Expanding `art-test.html` QA cards or adding keyboard accessibility shortcuts in `docs/`

## 5. Pull Request Process

Use [`.github/pull_request_template.md`](./.github/pull_request_template.md), keep changes focused, and attach a screenshot when modifying visuals or UI.
