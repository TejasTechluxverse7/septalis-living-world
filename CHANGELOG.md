# Changelog

All notable changes to **The World of Septalis** are documented here.

## [1.4.0] - 2026-12-18 (Performance & Verification Pass)
### Optimized
- **2D Baked Memory `< 40 MB`:** Packed `closeAtlas` as exact `768x512` sheets (eliminating slot padding waste), limited close-tier atlas baking to top 3 nearest + selected characters (`maxCloseVariants = 3`), scaled island bakes cleanly (`368/416/464 px` + `192px` mipmaps), and downscaled volumetric cloud canvases (`0.7x`, 8 variants) — reducing 2D baked memory from `172.9–184.9 MB` down to `31.83–37.83 MB`.
- **3D Damage Text Cache (`VFX3D.js`):** Replaced per-frame mutable `CanvasTexture` redraws during multi-enemy fights with a 64-entry LRU texture map and fixed `qr.waypoint` quest beacon resolution.
- **Tiered Simulation LOD (`World.js`, `CharacterAI.js`, `MonsterAI.js`):** Added 4-tier distance simulation LOD (`Tier 0..3`), boat point abstraction offscreen, `MAX_MONSTERS = 40`, `MAX_PROJECTILES = 30`, `MAX_FLOAT_TEXTS = 20`, zero-allocation `SpatialHash.queryBox()`, and clamped `dt >= 0` frame delta.
- **DOM, CSS & Audio Budgets:** Removed costly `backdrop-filter: blur` over live canvases, pooled Player HUD skill buttons (`5 Hz` updates), added dirty-checking across HUD/Inspector/Minimap (`5 Hz`) and Chronicle (`100`-entry ring buffer), capped concurrent WebAudio voices (`16`) and ambient loops (`3`).
- **Telemetry & Quality Ladder:** Added unified `F2` Performance Profiler (FPS, avg/worst 120-frame ms, 8 per-section timings, baked memory breakdown, GC hitch counter, Quality Ladder Levels `1–4`).

## [1.3.0] - 2026-12-18 (Stylized 3D WebGL Renderer + Dual Engine Toggle)
### Added
- 15 decoupled 3D modules in `src/render3d/` built over locally vendored `three r183` (`TerrainBuilder`, `WaterSystem`, `SkySystem`, `LightingRig`, `CharacterFactory`, `FaceTexture`, `CrowdInstancer`, `PropFactory`, `MonsterFactory`, `VFX3D`, `CameraRigs`, `Picking`, `PostFX`, `RendererBridge`, `Renderer3D`).
- Top-bar `3D WebGL <-> 2D Canvas` toggle and `?renderer=2d` URL parameter while keeping the 20 Hz simulation completely independent of `three`.

## [1.2.0] - 2026-12-18 (Voiced Opening & Accessibility)
### Added
- `TitleScreen.js` audio/speech unlock gate with saved Voice, Rate, Pitch, Volume, and Subtitle settings.
- `VoiceDirector.js` & `VoiceProfiles.js` supporting neural voice selection, sentence chunking + 10s keep-alive, synthesized species accents, and timed `15 chars/sec` fallback subtitles.
- `OpeningSequence.js` & `data/opening_script.js`: 13 camera-choreographed beats introducing all 9 islands and 16 cast characters with karaoke subtitle highlighting.

## [1.1.0] - 2026-12-18 (Living Kingdoms, Guilds, Story & Paper-Doll Art)
### Added
- **Kingdoms & Guilds:** Autonomous island rulers (`Kingdom.js`), Guild Halls, `F -> S` adventurer ranks, rank-up exams, multi-member parties, and 11 world-state quest types (`QuestSystem.js`, `QuestRunner.js`).
- **Action RPG Player Mode:** Toggleable `Tab` Hero mode (`Warrior`, `Mage`, `Archer`, `Healer`, `Rogue`, `Knight`), 3-hit melee combos, `0.2s` guard parries, dodge i-frames, 4 class skills + 3-branch skill tree, Resonance transformation (`R`), tavern cooking, Dew Slime familiar, and procedural dungeons.
- **Anime Paper-Doll Art Pipeline (`src/art/`):** Semi-realistic proportions (`ArtBible.js`), 14 animated expressions (`FaceRig.js`), `256px` bust portraits (`PortraitRenderer.js`), and `art-test.html` QA inspector.
- **Synthesized Audio & Dev Assertions:** Zero-asset WebAudio SFX/music (`AudioManager.js`, `MusicDirector.js`), `StateValidator.js` silent-state checker, and `SaveSystem.js` (`localStorage`).

## [1.0.0] - 2026-12-18 (Initial Autonomous World Release)
### Added
- Nine distinct procedural island territories (`Valoria`, `Sylvanis`, `Grom'gar`, `Wildwood`, `Feybloom`, `Stonehammer`, `Coralcrest`, `Abyssal Reach`, and `Concordia`), sea route ships (`Boat.js`), `SunSystem` dynamic lighting, autonomous `CharacterAI` agents with Inspector thought bubbles, Chronicle log, and God Mode tools.
