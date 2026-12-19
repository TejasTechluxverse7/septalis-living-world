<div align="center">

<img src="./docs/assets/banner.png" alt="The World of Septalis autonomous anime fantasy living world simulation banner showing nine islands and sun crest" width="100%" />

# The World of Septalis

**Watch an autonomous anime-fantasy ocean world breathe in real time — or dive in as a summoned hero.**

[![License: MIT](https://img.shields.io/badge/License-MIT-fde047.svg)](./LICENSE)
[![Last Commit](https://img.shields.io/github/last-commit/TejasTechluxverse7/septalis-living-world?color=38bdf8)](https://github.com/TejasTechluxverse7/septalis-living-world/commits/main)
[![Repo Size](https://img.shields.io/github/repo-size/TejasTechluxverse7/septalis-living-world?color=34d399)](https://github.com/TejasTechluxverse7/septalis-living-world)
[![Open Issues](https://img.shields.io/github/issues/TejasTechluxverse7/septalis-living-world?color=fb7185)](https://github.com/TejasTechluxverse7/septalis-living-world/issues)
[![GitHub Stars](https://img.shields.io/github/stars/TejasTechluxverse7/septalis-living-world?style=social)](https://github.com/TejasTechluxverse7/septalis-living-world)
[![Play in Browser](https://img.shields.io/badge/Play_in_Browser-Quick_Start-f59e0b?logo=googlechrome&logoColor=white)](#-try-it-in-60-seconds)
[![JavaScript](https://img.shields.io/badge/JavaScript-ES_Modules-f7df1e?logo=javascript&logoColor=black)](./src/main.js)
[![Engines](https://img.shields.io/badge/3D_three.js_%2B_2D_Canvas-No_Build_Step-818cf8)](./CREDITS.md)

</div>

The World of Septalis is a free, open-source, browser-based living world simulation where AI-driven fantasy characters live, trade, fight and travel between nine islands, with a day/night cycle, guilds, quests and a playable isekai hero.

<div align="center">

### Live World Motion Preview & Trailer

<img src="./docs/assets/hero.gif" alt="Animated preview of The World of Septalis showing 3D islands, sun cycle shadows, and autonomous characters" width="680" />

<br />

[![Watch The World of Septalis preview trailer thumbnail](./docs/assets/trailer-thumb.jpg)](https://youtu.be/9bwfNzYWLqQ)

**[▶ Watch Full 1080p Trailer on YouTube](https://youtu.be/9bwfNzYWLqQ)** · **[🎬 Open Narrated MP4 (`demo.mp4`, `22.77 MB`)](./docs/assets/demo.mp4)**

*Click the preview above to watch the narrated `1080p` trailer (with voiceover, game `AudioManager` SFX, ambience, and subtitle track [`demo.srt`](./tools/record/out/demo.srt)). To embed an inline MP4 player inside this README on GitHub, drag and drop `docs/assets/demo.mp4` directly into the GitHub web editor below.*

<!-- Drag demo.mp4 here in the GitHub editor, then paste the generated link on its own line -->

---

**[▶ Play & Setup](#-try-it-in-60-seconds)** · **[🎬 Trailer](#live-world-motion-preview--trailer)** · **[📸 Screenshots](#-screenshot-gallery)** · **[✨ Features](#-features)** · **[🔧 How It Works](#-how-it-works)** · **[🎮 Controls](#-controls)** · **[🧭 Roadmap](#-roadmap)** · **[🤝 Contributing](#-contributing-conduct--faq)** · **[📄 License](#-license)** · **[📧 Contact](#-contact)**

</div>

---

## 🌍 What is Septalis?

Septalis is an unbroken `6000 × 4000` ocean realm governed by **a single sun that never lies**. Across nine distinct islands — from the bustling farms and castles of **Valoria** and the luminous Great Tree of **Sylvanis** to the dwarven forges of **Stonehammer**, the fairy mushroom glades of **Feybloom**, the merfolk reefs of **Coralcrest**, and the volcanic **Abyssal Reach** — nearly two hundred autonomous residents wake at dawn, farm, mine, forge, chat, sail between ports, and retire indoors when night lamps flicker on. At the heart of the sea stands **Concordia, the City of Harmony**, where non-harmful citizens from every species (even rare reformed Orcs and Demons) migrate to trade and live peacefully together.

But peace is fragile: hostile hordes gather in **Abyssal Reach** while the rulers of the eight peaceful realms sign alliances, fund guild contracts, and summon three otherworld heroes from modern Earth. Switch between **God Mode** (pan, scrub time, inspect any soul's inner thought bubble, or trigger festivals and invasions) and **Player Mode** (`Tab`) to take direct control of a summoned hero—or turn on **Auto-Adventure (`T`)** and watch your hero run guild quests autonomously. **No two days in Septalis play out the same way.**

---

## 📸 Screenshot Gallery

| | |
|---|---|
| <img src="./docs/assets/shot-01-overview.webp" alt="World overview of The World of Septalis showing nine islands, ocean waves, sailing ships, and minimap" width="480" /><br />**World Overview:** Nine procedural islands connected by sea lanes, animated wave-comma ocean, clouds, and interactive minimap. | <img src="./docs/assets/shot-02-concordia.webp" alt="Concordia City of Harmony in 3D WebGL with white-stone sanctuary walls, market stalls, and character inspector" width="480" /><br />**Concordia Sanctuary (3D WebGL):** White-stone sanctuary plazas, colorful market stalls, central fountain, and Character Inspector. |
| <img src="./docs/assets/daynight-strip.webp" alt="Four-panel Sun of Septalis comparison showing Dawn god rays, High Noon, Golden Dusk, and Night with glowing lamps" width="480" /><br />**Dawn · Noon · Dusk · Night:** Dynamic lighting grade, dawn/dusk god rays, and automatic street lamps and warm windows at night. | <img src="./docs/assets/ui-inspector.webp" alt="Septalis Character Inspector showing procedural 256px anime bust portrait, personality traits, needs, and thought bubble" width="480" /><br />**Character Inspector & Thought Bubble:** Live 256px bust portrait, species badge, 5 internal needs, and real-time inner monologue. |
| <img src="./docs/assets/shot-05-follow.webp" alt="Third-person follow camera mode in Concordia Plaza following summoned hero Ren Aoyama with active quest tracker" width="480" /><br />**Third-Person Follow & Auto-Adventure:** Follow any villager or guide your summoned hero through towns, taverns, and field work. | <img src="./docs/assets/shot-06-guild.webp" alt="Guild Quest Board interface displaying world-state contracts, rewards, and guild rank progression" width="480" /><br />**Guild Halls & Quest Board (`Q`):** World-state contracts shared between AI adventurers and the player, from Rank `F` to `S`. |
| <img src="./docs/assets/shot-07-wyvern.webp" alt="Combat encounter in Concordia Plaza during a Wyvern Raid showing crimson slash arc, goblin telegraphs, and floating damage" width="480" /><br />**Wyvern Raid & Real-Time Combat:** Crescent slash arcs, red telegraph rings (`!`), pooled projectiles, and floating combat numbers. | <img src="./docs/assets/demon-king.webp" alt="Demon King Malakor 512px boss cut-in illustration card with four dark fantasy facial expressions" width="480" /><br />**Demon King Malakor (`512px` Cut-In):** Procedural high-detail boss card with 8 dynamic expressions (`calm`, `smirk`, `enraged`, `tragic`, etc.). |
| <img src="./docs/assets/shot-09-opening.webp" alt="Voiced opening cinematic flying over dusk Concordia Plaza with lamp light and karaoke subtitles" width="480" /><br />**13-Beat Voiced Opening Tour:** Choreographed sky flyover introducing every realm and cast member with Web Speech + timed subtitles. | <img src="./docs/assets/shot-10-abyssal-night.webp" alt="Abyssal Reach at night in 3D WebGL showing glowing volcanic lava rivers and obsidian fortress towers" width="480" /><br />**Abyssal Reach at Night:** Moonlit sea foam, glowing magma veins, obsidian spires, and nocturnal demonic patrols. |

<details>
<summary>🎨 View Cast Lineup, Valoria Kingdom &amp; 3D Combat Screenshots</summary>

| | |
|---|---|
| <img src="./docs/assets/characters-lineup.webp" alt="Septalis eight fantasy species and hero lineup showing Goblin, Orc, Demihuman, Human, Elf, Fairy, Dwarf, and Merfolk proportions" width="460" /><br />**Species Lineup:** Distinct cel-shaded silhouettes from Fairy (`3.5` heads) to Orc (`7.5` heads). | <img src="./docs/assets/shot-03-valoria.webp" alt="Valoria human kingdom farmland, spinning windmills, stone keep, and citizens in Septalis" width="460" /><br />**Valoria Human Kingdom:** Windmills, golden wheat farmland, wooden docks, and royal stone keep. |
| <img src="./docs/assets/shot-08-combat-3d.webp" alt="3D WebGL Third-Person Player Mode fighting goblins with damage popups and F2 Performance Profiler overlay" width="460" /><br />**3D Player Mode & `F2` Profiler:** Chase camera combat beside the live WebGL performance diagnostic HUD. | <img src="./docs/assets/trailer-thumb.jpg" alt="Resonance Overdrive glow and Crimson Crescent attack wave in Concordia Plaza" width="460" /><br />**Resonance Overdrive Combat:** Crescent slash wave and golden Resonance transformation in Player Mode. |

</details>

---

## 🚀 Try it in 60 seconds

### Option A — Play Online (GitHub Pages)
Once **Settings → Pages → Source: GitHub Actions** is enabled on this repository ([`.github/workflows/pages.yml`](./.github/workflows/pages.yml)), launch directly in Chrome or Edge:
- **Main Landing Page:** [https://TejasTechluxverse7.github.io/septalis-living-world/](https://TejasTechluxverse7.github.io/septalis-living-world/)
- **Play Now (3D WebGL Default):** [https://TejasTechluxverse7.github.io/septalis-living-world/play/](https://TejasTechluxverse7.github.io/septalis-living-world/play/)
- **Play Canvas 2D Fallback:** [https://TejasTechluxverse7.github.io/septalis-living-world/play/?renderer=2d](https://TejasTechluxverse7.github.io/septalis-living-world/play/?renderer=2d)

### Option B — Windows One-Click Local Launch
1. Download the repository ZIP (or `git clone https://github.com/TejasTechluxverse7/septalis-living-world.git`) and unzip it.
2. Double-click **`start.bat`** inside the folder.
3. Open **[http://localhost:8080/](http://localhost:8080/)** in your browser.

### Option C — Any OS Terminal (macOS / Linux / Windows)
```bash
git clone https://github.com/TejasTechluxverse7/septalis-living-world.git
cd septalis-living-world
python -m http.server 8080
# Or with Node.js:
npx serve .
```
Then visit **`http://localhost:8080/`** (`?renderer=2d` for Canvas 2D, or `/art-test.html` for the portrait/expression QA suite).

> **Why is a local server required?** Browsers enforce CORS security policies on `file://` URLs that block standard JavaScript ES module imports (`import ... from ...`). Running any lightweight static HTTP server serves files cleanly over `http://localhost:8080/`.

### Troubleshooting

| Issue | Likely Cause | Fix |
|---|---|---|
| **Black screen / Module warning when double-clicking `index.html`** | Opened directly via `file://` | Use `start.bat`, `python -m http.server 8080`, or `npx serve .` and open `http://localhost:8080/`. |
| **No sound effects or music at launch** | Browser autoplay rules block `AudioContext` until first gesture | Click **Begin Journey**, click anywhere on the canvas, or click the blue **Enable Sound & Voice** pill at the bottom. |
| **No spoken voices in Opening Cinematic** | OS has no TTS voices installed or muted | Subtitles (`15 chars/sec` fallback timer) stay active automatically; adjust voices or volume under **Settings (`⚙`) → Voice**. |
| **Choppy FPS on integrated GPU / laptop** | High quality (`Auto L4`) with WebGL bloom & shadows active | Switch the top-bar toggle to **`🖼 2D Canvas`** (`?renderer=2d`), or pick **Level 1 / 2** in the **Quality** dropdown. |
| **Port `8080` already in use** | Another local server is bound to `8080` | Run `python -m http.server 8090` (or `npx serve -l 8090 .`) and open `http://localhost:8090/`. |

---

## ✨ Features

*(Every feature below is verified in the codebase.)*

### 🌍 Living World
- **Nine Distinct Islands:** `Valoria`, `Sylvanis`, `Grom'gar`, `Wildwood`, `Feybloom`, `Stonehammer`, `Coralcrest`, `Abyssal Reach`, and `Concordia` generated from seeded contours, biome themes, and landmarks (`src/Island.js`, `src/data.js`).
- **Ocean Routes & Sailing Ships:** Waypoint sea lanes carry merchant, passenger, and abyssal raid vessels across islands with pooled wakes (`src/Boat.js`).
- **Dynamic Sun of Septalis (`DAY_LEN = 240s`):** Full dawn/noon/dusk/night arc driving ambient tinting, directional shadows, dawn/dusk god rays, stars, crescent moon, and automatic night lights (`src/SunSystem.js`).
- **Real-Time World Chronicle:** Collapsible live event ring buffer (`100` entries) logging migrations, friendships, ruler decrees, quests, and raids (`src/World.js`, `src/UI.js`).

### 🧠 Characters & AI
- **~187 Autonomous Citizens at Boot (`MAX_POPULATION = 300` cap):** Each soul has a procedural name, species, alignment, traits, 5 internal needs (`Energy`, `Social`, `Curiosity`, `Purpose`, `Hunger`), and live thought bubbles (`src/CharacterAI.js`).
- **Kingdom Rulers & Daily Diplomacy:** Autonomous island rulers track treasury, security, morale, and inter-kingdom relations—posting quests, recruiting guards, sending aid, or declaring Concordia festivals (`src/Kingdom.js`).
- **Autonomous Guild Adventurers (`F → S` Ranks):** AI adventurers check Guild Boards, form balanced `2–4` member parties, hunt monsters, split loot, spar, and take Rank Exams (`src/Guild.js`, `src/data/skills.js`).
- **Migration & Encounters:** Non-harmful travelers—including rare reformed Orcs and Demons—sail to Concordia to trade, form friendships, or flee hostile incursions.

### 🛡️ Guilds & Quests
- **11 World-State Quest Types:** `HuntMonsters`, `ClearCamp`, `EscortCaravan`, `GatherHerbs`, `DeliverItem`, `ScoutRuins`, `DefendVillage`, `RescueVillager`, `DungeonRun`, `SlayBoss`, and `Investigate` (`src/QuestSystem.js`, `src/data/quests.js`).
- **Runnable Objectives (`QuestRunner`):** Accepted quests spawn camp targets, gather nodes, gold beacons, compass distance readouts, and toast notifications (`src/QuestRunner.js`).
- **Gathering & Town Work Loops:** Hold `E` at herb patches, ore veins, timber logs, fishing docks, blacksmith anvils, farms, or tavern stoves.
- **Procedural Dungeons & Cooking:** Explore 5–8 room dungeon encounters (`Dungeon`), brew buffing meals from recipes, and befriend a Dew Slime familiar (`src/HeroController.js`, `src/data/items.js`).

### ⚔️ Combat
- **Dual-Mode Action Combat:** Switch between God Mode and Player Mode (`Tab`) with 8-directional movement, `Space` dodge-roll i-frames, 3-hit melee combos (`LMB`), and `0.2s` guard parries (`F` / `RMB`).
- **6 Playable Classes & Skill Trees:** Play `Warrior`, `Mage`, `Archer`, `Healer`, `Rogue`, or `Knight` with 4 active skills (`1–4`) and 3 upgrade branches (`Valor`, `Bastion`, `Harmony`).
- **Resonance Transformation (`R`):** Combat damage, parries, and quest completions charge the Resonance meter for a timed speed/damage surge (`+30% SPD`, `+40% DMG`).
- **11 Monster Types & Escalating Invasions:** Fight Slimes, Goblins, Bowscouts, Dire Wolves, Marauder Orcs, Imps, Flying Storm Wyverns, Demon Knights, `General Malakor`, and `AbyssalDragon` across `Scouts → Raids → Siege → Assault` waves (`src/MonsterAI.js`, `src/InvasionDirector.js`, `src/Combat.js`).

### 📖 Story & Voice
- **Title Screen Autoplay Gate:** Safely unlocks WebAudio & Web Speech with persisted volume, rate, pitch, voice picker, and subtitle toggles (`src/ui/TitleScreen.js`).
- **13-Beat Voiced Opening Tour:** Choreographed camera flyover introducing Septalis and 16 spoken cast characters (`src/OpeningSequence.js`, `src/data/opening_script.js`).
- **Multi-Voice Speech & Timed Subtitles:** Queued Web Speech engine with neural-voice selection, sentence chunking, keep-alive timer, and automatic `15 chars/sec` fallback subtitles (`src/audio/VoiceDirector.js`, `src/audio/VoiceProfiles.js`).
- **10-Episode Main Campaign + Endless Arcs:** Choose one of three summoned heroes (`Ren Aoyama`, `Sora Takahashi`, `Kai Sato`), play story episodes with branching choices and ending paths, then unlock endless arcs (`src/StoryDirector.js`, `src/data/story.js`).
- **Zero-Asset WebAudio & Save Slots:** Synthesized spatial SFX, adaptive biome music, and versioned `localStorage` autosave/load (`src/AudioManager.js`, `src/MusicDirector.js`, `src/SaveSystem.js`).

### 🎨 Visuals
- **Live `3D WebGL ↔ 2D Canvas` Switcher:** Default stylized toon 3D engine powered by locally vendored `three r183` (`src/render3d/`) paired with a full-parity 2D Canvas renderer (`?renderer=2d`, `src/Renderer.js`).
- **Anime Paper-Doll Character System:** Species-accurate proportions (`3.5` to `7.5` heads), 14 eye/brow/mouth expressions, automatic eye blink, 256px inspector busts, and 512px Demon King cut-ins (`src/art/`).
- **Stylized Living Atmosphere:** Procedural terrain/water wave shaders, shore foam, floating petals/fireflies/embers, circling seagull boids, and cel-shaded rim lighting.

### ⚡ Performance
- **4-Tier Simulation LOD (`Tier 0–3`):** Near agents simulate at 20 Hz with spatial-hash neighbor queries; distant agents step cleanly with staggered 10 Hz / 6s abstract schedules (`src/World.js`, `src/SpatialHash.js`).
- **Bake Once, Draw Cheaply (`< 40 MB` 2D Budget):** Packed LRU sprite atlases (`31.83–37.83 MB` in 2D; `~24.13 MB` VRAM estimate in 3D), 64-entry cached 3D combat text textures, and pooled particles/projectiles (`src/art/PaperDoll.js`, `src/render3d/VFX3D.js`).
- **Explicit Level `1–4` Auto Quality Ladder:** Dynamically adjusts render scale (`0.75–1.0×`), ambient effects, and shadows based on rolling frame time (`F2` Profiler tracks all 8 render sections + GC hitches).

---

## 🔧 How it works

```mermaid
flowchart LR
  Sun[SunSystem 240s Arc] --> World[World 20 Hz Fixed Step]
  World --> Hash[SpatialHash Grid]
  World --> AI[CharacterAI & Kingdom/Guild Utility AI]
  AI -->|Decisions & Thoughts| World
  World -->|World Events| Chronicle[World Chronicle & Quests]
  World -->|Read-Only State Snapshot| Bridge[RendererBridge / Renderer 2D]
  Bridge -->|3D Toon WebGL| View3D[Renderer3D + PostFX]
  Bridge -->|Baked Atlases| View2D[Renderer 2D Canvas]
  World -->|State Changes| UI[UI & HUD Throttled DOM 4-5 Hz]
  World -->|Spatial Audio & Dialogue| Audio[AudioManager & VoiceDirector]
```

**Architecture highlights for curious developers:**
- **Strict Sim/View Boundary:** The 20 Hz fixed-timestep simulation (`World.js`, `CharacterAI.js`, `Combat.js`, `Kingdom.js`, etc.) never imports `three` or touches `<canvas>`/DOM nodes; renderers only read interpolated entity coordinates in one direction (`Renderer.js` for 2D, `RendererBridge.js` for 3D).
- **Utility AI Decisions:** Characters score actions (`Work`, `Forage`, `Socialize`, `SailToConcordia`, `Rest`, `TakeQuest`, `Flee`) against internal needs, personality traits, island safety, and time of day—turning each chosen action directly into their live thought bubble.
- **4-Tier Simulation LOD:** Distance from the camera assigns agents to `Tier 0` (20 Hz full AI + audio), `Tier 1` (visible 20 Hz move), `Tier 2` (10 Hz straight-line motion), or `Tier 3` (6s abstract schedule advancement with continuous position catch-up when re-entering view).
- **Baked Atlases & Pooled Buffers:** Rather than rebuilding complex character gradients or paths for 187 characters each frame, procedural paper dolls bake once per recipe bucket into bounded `768×512` / `384×512` LRU atlases (`< 40 MB` total), while projectiles, particles, damage popups, and WebGL matrices reuse fixed-size pools.

---

## 🎮 Controls

### God Mode (Observer & Sandbox)
| Input | Action | Input | Action |
|---|---|---|---|
| **Left Drag** | Pan ocean & islands | **Scroll Wheel** | Zoom in / out (`0.25×–4.0×` or camera distance) |
| **Right Drag / `Q` `E`** | Orbit 3D camera yaw & pitch | **Click Character** | Open Character Inspector + 256px Bust Portrait |
| **Double-Click Character** | Enter 3rd-Person Follow Cam (`Esc` exits) | **`Space`** | Pause / Resume simulation (or skip voice line in Opening) |
| **Speed Bar (`\|\|`, `1x`, `2x`, `5x`)** | Control simulation speed | **Sun Slider / God Drawer** | Scrub time, spawn souls, trigger Festivals or Wyvern/Demon raids |

### Player Mode (Action RPG Hero — `Tab` toggles anytime)
| Key | Action | Key | Action |
|---|---|---|---|
| **`W A S D`** | Move (8-way, camera-relative in 3D) | **`Shift`** | Sprint |
| **`Space`** | Dodge-roll (invulnerability frames) | **`Left Click`** | 3-hit melee combo (or optional Click-to-Move toggle) |
| **`Right Click` / `F`** | Guard (parry within `0.2s` window) | **`1` – `4`** | Active Class Skills |
| **`5` – `8`** | Hero Emotes (wave, cheer, bow, laugh) | **`R`** | Activate Resonance Form (when full) |
| **`E` (tap / hold)** | Talk, guild board, embark boat, gather, mine, fish, cook | **`T`** | Toggle Auto-Adventure AI |
| **`Q` / `I` / `C` / `P` / `M`** | Quests / Inventory & Cooking / Status / Party / World Map | **`Z`** | Lock-on nearest enemy |

### Diagnostics & Quality Controls
- **`F2`:** Performance Profiler Overlay (FPS, 120-frame avg/worst ms, `Sim/tick`, 8 render section timings, draw calls, baked memory MB, JS heap MB, GC hitches `> 40ms`, Quality Ladder `L4→L1`).
- **`F3`:** Gameplay & Combat Debug Overlay (`hero state`, active quest step, nearest enemy, `Quest Error`, `[Dev Assertion] No Silent States`, plus **Test Fight** button).
- **`F4`:** Voice Director Diagnostics (detected OS voices, cast pitch/rate profile map).
- **Quality Dropdown:** **`Auto (L4→L1)`** or manual locks (`L4 High`, `L3 Balanced`, `L2 Medium`, `L1 Low`), plus top-bar **`3D WebGL ↔ 2D Canvas`** toggle (`?renderer=2d`).

---

## 💻 Browser Support & System Requirements

| Environment | Status | Observed Details |
|---|---|---|
| **Chromium / Chrome (`?renderer=2d` & 3D WebGL)** | Verified in Headless Chrome (`1440×900`, `SwiftShader` CPU WebGL) | Zero uncaught exceptions; 2D baked memory `31.83–37.83 MB`, `69–283` draw calls, JS heap `7.5–8.3 MB`; 3D VRAM estimate `~24.13 MB`, `109–137` draw calls, JS heap `20.7–22.4 MB`. |
| **Desktop Chrome / Edge with Hardware GPU** | Recommended (60 FPS wall-clock presentation not benchmarked on CPU SwiftShader) | Expected `45–60 FPS` on integrated/discrete GPUs; supports hardware WebGL 2 and Edge/Chrome neural `SpeechSynthesis` voices. |
| **Firefox / Safari / Mobile Browsers** | **Untested** | Built strictly on standard Web APIs (`ES Modules`, `WebGL 2`, `Canvas 2D`, `WebAudio`); mobile touch virtual-stick controls are not dedicated UI yet (desktop mouse + keyboard recommended). |

### ⚡ Performance Tips
- **Laptops / Integrated GPUs:** Use **`Auto (L4→L1)`** or pick **`Level 1 / 2`** in the Quality selector to trim shadow maps, bloom, and ambient particles automatically.
- **Instant Lightweight Mode:** Click **`🖼 2D Canvas`** in the top bar (or bookmark `?renderer=2d`) to run on a pure 2D hardware/software surface (`~8 MB` JS heap).
- **Enable Hardware Acceleration:** In Chrome/Edge settings, make sure **Use graphics acceleration when available** is toggled ON and close heavy streaming tabs during long `5×` sessions.

---

## 📁 Project Structure

```text
septalis-living-world/
├── index.html                  # Main entry (3D default / ?renderer=2d), import map & SEO meta tags
├── art-test.html               # Procedural character bust, 14-expression & memory profiler QA page
├── styles.css                  # Responsive dark-fantasy HUD, scrims, F2/F3/F4 & dialogue styles
├── start.bat                   # Windows one-click Python HTTP server launcher (port 8080)
├── README.md, LICENSE, CREDITS.md, CONTRIBUTING.md, CODE_OF_CONDUCT.md, CHANGELOG.md, MEDIA_CHECKLIST.md
├── docs/                       # GitHub Pages SEO landing site (deploys to /)
│   ├── index.html, style.css, robots.txt, sitemap.xml
│   └── assets/                 # Compressed WebP screenshots (<100 KB), banner, logo, trailer thumb & hero GIF
├── .github/
│   ├── ISSUE_TEMPLATE/         # bug_report.md, feature_request.md
│   ├── pull_request_template.md
│   └── workflows/pages.yml     # Builds / (from docs/) + /play/ (playable simulator) to GitHub Pages
├── screenshots/                # Original full-res 3D & 2D QA captures
├── vendor/three/               # Locally vendored Three.js r183 + addons (MIT license, zero CDN/npm)
└── src/
    ├── main.js                 # Fixed 20 Hz loop, engine switcher, keyboard/pointer routing
    ├── World.js, SpatialHash.js, SunSystem.js, Island.js, Boat.js, CharacterAI.js, Particles.js
    ├── Kingdom.js, Guild.js, QuestSystem.js, QuestRunner.js, MonsterAI.js, InvasionDirector.js
    ├── Combat.js, HeroController.js, Dialogue.js, ModeManager.js, StoryDirector.js, SaveSystem.js
    ├── Renderer.js             # Full-parity 2D Canvas renderer (?renderer=2d)
    ├── UI.js, HUD.js, PerfMonitor.js, AudioManager.js, MusicDirector.js, OpeningSequence.js, CinematicCam.js, StateValidator.js
    ├── render3d/               # 15 decoupled 3D WebGL toon modules (Renderer3D, RendererBridge, TerrainBuilder, WaterSystem, etc.)
    ├── art/                    # Paper-doll proportions, FaceRig, GearLibrary, PortraitRenderer, SpriteSheetArt
    ├── audio/                  # Queued SpeechSynthesis VoiceDirector & VoiceProfiles
    ├── ui/                     # TitleScreen autoplay/voice configuration gate
    └── data/                   # Pure data tables (story, kingdoms, quests, monsters, items, skills, opening_script)
```

---

## 🌐 Deploy Your Own Copy

This repository includes [`.github/workflows/pages.yml`](./.github/workflows/pages.yml), which automatically publishes the SEO landing page from `docs/` at `/` and the playable game from the repo root at `/play/`.

### Enable GitHub Pages (on this repo or a fork)
1. Fork or clone this repository to `https://github.com/YOUR_USERNAME/septalis-living-world`.
2. Replace any repository URL references (`TejasTechluxverse7` → `YOUR_USERNAME`) in `README.md`, `docs/index.html`, `docs/robots.txt`, and `docs/sitemap.xml` if publishing your own fork.
3. Open your GitHub repository → **Settings → Pages**.
4. Under **Build and deployment → Source**, choose **GitHub Actions**.
5. Push to `main` (or trigger **Actions → Deploy Landing Page & Game to GitHub Pages → Run workflow**):
   - **Repo:** `https://github.com/YOUR_USERNAME/septalis-living-world`
   - **Website:** `https://YOUR_USERNAME.github.io/septalis-living-world/`
   - **Play:** `https://YOUR_USERNAME.github.io/septalis-living-world/play/`

### Other Free Places to Host
- **itch.io (HTML5 ZIP):** Zip the repo contents (or `_site/play/`) with `index.html` at the ZIP root, upload as an HTML5 project, and set viewport size to `1280×720`+ (with fullscreen enabled).
- **Netlify / Cloudflare Pages:** Connect your repository with **no build command** and publish either `/` directly for the game or assemble `_site/` cleanly via static deploy.

---

## 🧭 Roadmap

- [ ] **Optional Pre-Painted HD Sprite / glTF & Voice Packs:** Bundle optional community PNG sheets, `.glb` models, and `.ogg`/`.mp3` voice clips under `/assets/` (runtime loader hooks in `SpriteSheetArt.js`, `CharacterFactory.js`, and `VoiceDirector.js` are already implemented; no bundled assets exist yet).
- [ ] **Dynamic Weather & Seasonal Cycles:** Seasonal island palettes, rainstorms over Coralcrest/Valoria, blizzards on Stonehammer peaks, and harbor storms affecting sea routes.
- [ ] **More Story Chapters & Hero Origins:** Expand beyond Episode 10 with kingdom-specific campaign paths (Dwarven Runesmith, Elven Ranger, Demon Pact scenarios).
- [ ] **World Builder / Mod JSON Loader UI:** Import/export custom island graphs, species palettes, and quest packs directly inside the browser UI (`src/data/*.js` is already data-driven).
- [ ] **3D Parity Polish & Mobile Controls:** Higher-detail 3D cloth/weapon animations, interior tavern scenes, and responsive touch-joystick controls.
- [ ] **Multiplayer / Shared Chronicle Ideas:** Read-only shared Chronicle wall or lightweight WebSocket world-seed sync experiments.

### 🌱 Good First Issues
- Add new quest templates in `src/data/quests.js` or cooking recipes in `src/data/items.js`
- Contribute new character voice profiles & flavor lines in `src/audio/VoiceProfiles.js`
- Improve keyboard focus traps and ARIA labels across modals in `index.html` and `docs/index.html`
- Add procedural island landmarks (`src/Island.js` & `src/render3d/PropFactory.js`)

---

## 🤝 Contributing, Conduct & FAQ

- **Contributing:** Read [`CONTRIBUTING.md`](./CONTRIBUTING.md) before opening a PR (keep zero build dependencies and strict sim/view separation).
- **Code of Conduct:** Participation follows our [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md).
- **Changelog:** Release notes live in [`CHANGELOG.md`](./CHANGELOG.md).
- **Credits:** See [`CREDITS.md`](./CREDITS.md) for locally vendored **Three.js (`r183`)** attribution.

### Frequently Asked Questions (FAQ)

- **Is The World of Septalis free and open source?** Yes — completely free under the MIT license with zero accounts, ads, or microtransactions.
- **Can I just watch the world run without fighting?** Yes! Start in **God Mode** (or toggle `Tab` anytime) to scrub the sun, speed up time (`1×`–`5×`), inspect character thoughts, and watch kingdoms evolve autonomously.
- **Does it work offline?** Once loaded over a local HTTP server (`start.bat` or `python -m http.server 8080`), everything runs 100% locally in your browser with no external CDN calls or backend servers (`three.js` is vendored inside `vendor/three/`).
- **Why does voice narration sometimes use subtitles only?** Spoken audio depends on voices exposed by your browser/OS via `window.speechSynthesis`; whenever speech isn't unlocked or no voices exist, Septalis cleanly drives subtitles with a `15 chars/sec` reading timer.

### Acknowledgements
Built with vanilla JavaScript, HTML5 Canvas 2D, WebGL via [`three.js`](https://threejs.org/), Web Audio synthesis, and the Web Speech API—inspired by classic autonomous world simulations and Studio Ghibli / fantasy-anime storytelling.

---

## 📄 License

Distributed under the **MIT License** — see [`LICENSE`](./LICENSE) for the full text.

> Copyright (c) 2026 **TejasTechluxverse7** ([tejasvilas04@gmail.com](mailto:tejasvilas04@gmail.com)) and The World of Septalis Contributors.  
> Third-party notices and vendored **Three.js (`r183`, MIT)** details are documented in [`CREDITS.md`](./CREDITS.md).

---

## 📧 Contact

- **Maintainer Email:** [tejasvilas04@gmail.com](mailto:tejasvilas04@gmail.com)
- **Bug Reports & Feature Requests:** [GitHub Issues](https://github.com/TejasTechluxverse7/septalis-living-world/issues)
- **Private Security / Maintainer Reports:** [GitHub Security Tab](https://github.com/TejasTechluxverse7/septalis-living-world/security)

---

## 🌟 Share Your World!

If you enjoyed watching Septalis come alive, please **star the repository** and share your funniest hero rivalries, unlikely Orc/Demon friendships in Concordia, or most chaotic Wyvern raid moments on **[GitHub Issues](https://github.com/TejasTechluxverse7/septalis-living-world/issues)** or reach out directly at **[tejasvilas04@gmail.com](mailto:tejasvilas04@gmail.com)**!

<details>
<summary>🔍 Search keywords & project overview for discovery</summary>

The World of Septalis is an autonomous world simulation and browser-based AI sandbox where procedural fantasy characters think, travel, and act independently. Built as an HTML5 Canvas game with an optional Three.js WebGL renderer, it combines an agent-based simulation driven by Utility AI with an accessible JavaScript RPG and isekai game campaign, serving as both a dynamic fantasy world generator and a dual-engine educational example in vanilla ES modules.

</details>

<!-- Drag demo.mp4 here in the GitHub editor, then paste the generated link on its own line -->
