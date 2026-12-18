# ☀ The World of Septalis

**A real-time autonomous living ocean simulation & anime-inspired action RPG — built cleanly in Vanilla JavaScript (ES Modules), HTML5 Canvas 2D, WebAudio Synthesis, and Web Speech API with zero external libraries and zero required image/audio files.**

🔗 **Repository:** [https://github.com/TejasTechluxverse7/septalis-living-world](https://github.com/TejasTechluxverse7/septalis-living-world)

---

## ✨ Screenshots

### 1. Title Screen Gate Over the Living World (Concordia Sanctuary)
Clicking **Begin Journey** unlocks WebAudio and SpeechSynthesis cleanly per browser autoplay rules before launching the voiced 13-beat tour across all nine islands.

![The World of Septalis Title Screen](./screenshots/septalis-title-screen.png)

### 2. 14-Expression `128×128` Face Rig, True-Size Sprites (`96×128` · `192×256` · `256×256` Bust) & Memory Profiler
Features a live-blinking 14-expression strip (`neutral`, `smile`, `grin`, `laugh`, `smirk`, `sad`, `worried`, `scared`, `angry`, `surprised`, `sleeping`, `talking`, `determined`, `embarrassed`) with a live species switcher, head-centered bust framing, and real-time `< 40 MB` memory breakdown.

![14-Expression Head Row, Human Busts, and Memory Breakdown](./screenshots/art-test-expressions-and-species.png)

### 3. Species Cast & Custom Proportions (`3.5` to `7.5` Head Ratios)
Each species has its own semi-realistic anime silhouette, cel-shaded palette (`base + cool shadow + warm highlight + darkened outline`), role-driven outfit, and species-specific framing.

![Species Cast Showcase](./screenshots/art-species-cast.png)

### 4. Demon King Malakor (`512px` Cut-In & `8` Expressions), Party Vista Group Shot, World Art & Monsters
Includes **Demon King Malakor** (`calm`, `smirk`, `amused`, `cold`, `enraged`, `wounded`, `thoughtful`, `tragic`), scenic coastal group shots, ornate filigree sun rays & volumetric clouds, Mediterranean coastal villas, and 11 cel-shaded monster species.

![Demon King Cut-In, Party Group Shot, World Art and Monsters](./screenshots/art-demonking-and-world.png)

<details>
<summary>📸 View Complete Uncropped Art QA Reference Sheet (All 13 Cast Variants + Cut-In + World + Monsters)</summary>

![Complete Septalis Art QA Reference](./screenshots/art-test-full.png)

</details>

---

## 🌍 World Geography & The Sun of Septalis

A scrollable, zoomable oceanic world (`6000 × 4000` units) containing **nine distinct islands** linked by sea routes and sailing vessels, driven by **SunSystem** (`DAY_LEN = 240s` at `1×` speed):

| Island | Theme & Landmarks | Primary Species | Day / Night Behavior |
|---|---|---|---|
| **Concordia** | White-stone sanctuary city in the center, striped market stalls, fountains, grand Guild Plaza | Cosmopolitan (all peaceful species + reformed Orcs/Demons) | Bustling markets by day; glowing amber lamp posts at night |
| **Valoria** | Farmland, rotating windmills, cottages, harbor docks, royal stone castle | Human (`King Aldric Sol`) | Harvesting, milling, castle defense |
| **Sylvanis** | Ancient luminous Great Tree, cascading waterfalls, white ivory spires, silverleaf glades | Elf (`Lyra Silverleaf`) | Herbalism & grove tending; blue-green luminescence at night |
| **Grom'gar** | Rocky highlands, timber palisade fortress, watchtowers, roaring bonfires | Orc (`Krag Ironjaw`) | Training & coastal guard; warm flickering firelight at dusk/night |
| **Wildwood** | Dense canopy forest with elevated treehouses and swaying rope bridges | Demihuman (`Rina Kitsune`) | Canopy scouting & berry foraging; firefly lanterns at dusk |
| **Feybloom** | Giant spotted luminous mushrooms and whimsical fairy cottages | Fairy (`Lumi Dewpetal`) | Mixing moon-dew pollen; glowing bioluminescent flora at night |
| **Stonehammer** | Snow-capped mountain island, mines, rotating waterwheels, smoking forges | Dwarf (`Bram Forgeheart`) | Mining ore & hammering steel beside glowing orange forges |
| **Coralcrest** | Turquoise lagoon, coral reefs, coastal lighthouse with rotating beam, sandy shores | Merfolk (`Nerida Pearlshell`) | Reef tending & sea trade; lighthouse beacon sweeps through night |
| **Abyssal Reach** | Dark volcanic island in the southeast with lava rivers, obsidian fortress, and smoke | Demons, Storm Wyverns & Goblin/Orc Raiders (`Demon King Malakor`, `Vexil Abyssborne`) | Lurks by day; surges outward on coastal raids under night skies |

---

## 📖 Story Campaign & Voiced Opening

### Prologue: 13-Beat Voiced World Tour (`src/OpeningSequence.js`, `src/data/opening_script.js`)
Every game begins with the **Title Screen Gate** over the live sunlit simulation. Pressing **Begin Journey** unlocks WebAudio and the Web Speech API, guiding the camera through `13` sequenced beats and `28` lines spoken by `16` distinct voice profiles:
- **Cold Open & World Overview:** Sunrise over Septalis; explains how nearly two hundred independent characters walk, eat, work, sail, and think by free will.
- **Nine-Island Cast Spotlight:** Camera visits each island's live simulation agents while regional characters speak in character (`Aldric Sol`, `Lyra Silverleaf`, `Krag Ironjaw`, `Rina Kitsune`, `Lumi Dewpetal`, `Bram Forgeheart`, `Nerida Pearlshell`, `Pip Crankbolt`, and everyday townsfolk montage).
- **The Threat & Prophecy:** Shifts to crimson dusk over **Abyssal Reach** as `Snarl Fangtooth`, `Ruk Bloodaxe`, `Vexil Abyssborne`, and `Demon King Malakor` speak before returning to Concordia Plaza where the `Guildmaster` and `Court Mage` activate the Astral Summoning circle.

### The Summoning & Main Campaign (`10` Episodes + Endless Generated Arcs)
Three outsiders appear in Concordia Plaza in modern outfits—choose one playable hero while the other two become autonomous allies/rivals (`src/data/story.js`):
- **Ren Aoyama** (*Cobalt Street Hoodie* · Warrior)
- **Sora Takahashi** (*Academy Blazer* · Mage)
- **Kai Sato** (*Track Windbreaker* · Archer)

1. **Episode 1 — Blue Sky, Strange World:** Awaken the translucent Status Window (`Hero's Blessing`), meet `Guildmaster Vance`, and choose your opening oath.
2. **Episode 2 — Slimes & Silverleaf:** Complete your first guild perimeter hunt near Concordia Harbor.
3. **Episode 3 — The Goblins Who Came at Dusk:** Defend Valoria's wheat fields beside King Aldric.
4. **Episode 4 — Forged Under Wyvern Skies:** Repel Storm Wyverns attacking Stonehammer Peaks and forge runic gear.
5. **Episode 5 — Allies of the Nine Seas:** Meet reformed demon rogue `Vespera` and unite Sylvanis, Wildwood, Feybloom, and Coralcrest.
6. **Episode 6 — Clash of Banners in Concordia:** Compete in the Concordia Grand Tournament against your summoned rival.
7. **Episode 7 — Gates of the Abyss:** Breach the Rift Dungeon guarding the Obsidian Gate in Abyssal Reach.
8. **Episode 8 — Where Resonance Awakens:** Unlock **Resonance Form** against `General Malakor`.
9. **Episode 9 — The Truth of the Summoning:** Uncover the fractured Sun Core corrupting Abyssal Reach—choose to **purify the Sun Core** (redeeming Abyssal Reach) or **conquer the Obsidian Throne**.
10. **Episode 10 — Endless Horizons of Septalis:** Unlocks procedural **Endless Story Arcs** (`Mystery of the Sunken Star`, `Forge-Master's Rivalry`, `Shadows in the Enchanted Glade`, `The Harmony Cup`).

---

## 🎮 Dual Play Modes & Controls

Switch seamlessly at any time with **`Tab`** without losing simulation continuity:

### 👁 God Mode (Observer & Sandbox)
- **Free Camera:** Drag to pan, scroll wheel to zoom (`0.25×`–`4.0×`) with damped inertia, double-click any character (or click **Follow**) for **3rd-Person Follow Cam** with a live vector-animated character (`drawLiveHeroPaperDoll`).
- **Character Inspector:** Live bust portrait (`256×256`), species, alignment badge, traits, mood, active goal, 5 need bars (`Energy`, `Social`, `Curiosity`, `Purpose`, `Hunger`), friends list, RPG rank/kingdom stats, and inner-monologue thought bubble explaining *why* they chose their current action.
- **Simulation Controls:** Pause, `1×`, `2×`, `5×` speed, interactive Sun time-of-day slider, Reverse Sun, 5 Scenic Vista presets, Party Group Shot viewer, World Narrator button, Quality Auto-Scaler (`Auto` / `High` / `Low`), and God Tools (spawn souls, monster camps, wyvern raids, Concordia festivals, Demon Incursions, bless/curse kingdoms, advance story, inspect 512px Boss Cut-Ins).

### ⚔ Player Mode (Action RPG Hero)
| Key / Input | Action | Key / Input | Action |
|---|---|---|---|
| `W A S D` | Move (8-directional + island shoreline collision) | `Shift` | Sprint |
| `Space` | Dodge-roll (i-frames) / Skip voice line (in opening) | `Left Click` | 3-hit melee combo / Click-to-Move toggle |
| `Right Click` / `F` | Guard (parries enemy strikes within `0.2s` window) | `1` – `4` | Class Skills (`Classes`: Warrior, Mage, Archer, Healer, Rogue, Knight) |
| `5` – `8` | Character Emotes (wave, cheer, bow, laugh) | `R` | Activate **Resonance Form** (filled by combat, parries & quests) |
| `E` (hold/tap) | Talk / Board Boat / Guild Board / Gather / Mine / Fish / Cook | `T` | Toggle **Auto-Adventure AI** (watch your hero autonomously run quests) |
| `Q` / `I` / `C` / `P` / `M` | Quest Log / Inventory & Cooking / Status / Party / World Map | `Z` | Lock-on to nearest enemy |
| `Tab` | Toggle God Mode ↔ Player Mode | `F3` / `F4` | Hero/Combat Debug Overlay (`F3`) & Voice Director Debug (`F4`) |

---

## 🤖 Autonomous Systems & Game Simulation

- **20 Hz Fixed-Timestep Simulation + 60 FPS Decoupled Canvas 2D Renderer:** `World.update(SIM_STEP)` never touches Canvas state; `Renderer.draw()` handles viewport culling, spatial hashing (`60u` cells), staggered Utility AI (`1/10` population decision updates per tick), pooled particles (`450` cap), capped DPR (`<= 1.5`), and an automatic FPS quality scaler.
- **Kingdoms & Utility-Driven Rulers (`src/Kingdom.js`):** Each island tracks `treasury`, `security`, `morale`, `army`, and inter-kingdom diplomacy. Rulers autonomously post quests, recruit guards, send aid, sign pacts, or declare festivals.
- **Guilds, Adventurers & Parties (`src/Guild.js`, `src/QuestSystem.js`, `src/QuestRunner.js`):** Rank progression (`F` → `S`) with Guild Rank Exams, shared parties (`2–4` members), objective tracking (`GoTo`, `Kill`, `Gather`, `Talk`, `Escort`, `Defend`, `Deliver`, `Investigate`, `SlayBoss`), and gold waypoints.
- **Monsters, Invasions & Action Combat (`src/MonsterAI.js`, `src/InvasionDirector.js`, `src/Combat.js`):** Threat-escalating raid waves (`Scouts → Raids → Siege → General Assault`), telegraphed enemy attacks, hit-stop/flash/floating numbers, full combat detail near camera (`< 900u`), and statistical resolution off-screen to preserve 60 FPS in large fights.

---

## 🎨 Anime Paper-Doll Pipeline & Zero-Dependency Audio

### Art Architecture & Verified Memory Budget (`< 40 MB` Target)
- **Strict Species Proportions (`src/art/ArtBible.js`):**
  - `Human`, `Elf`, `Demihuman`, `Demon`, `Merfolk`: **`6.5` heads** tall (`~45%` legs)
  - `DemonKing`: **`7.0` heads** | `Orc`: **`7.5` heads** & **`3.0×` head-width shoulders**
  - `Dwarf`: **`4.5` heads** | `Goblin`: **`4.0` heads** | `Fairy`: **`3.5` heads**
- **Sprite Memory Breakdown (Verified in Node + Headless Chrome):**
  - `art-test.html` initial QA load: **`18.82 MB`** (`Portraits: 0 MB`, `Close: 6.75 MB`, `Mid: 7.5 MB`, `Atlas: 4.57 MB`)
  - Full `187`-character simulation + `3` active close variants + `5` cached portraits: **`36.71 MB`** (`< 40 MB`)
  - After `60 s` LRU idle cleanup (`pruneUnused`): shrinks down to **`4.69 MB`**
- **Optional PNG Asset Route (`src/art/SpriteSheetArt.js`):** Drop sprite sheets into `/assets/characters/<id>/sheet.png` + `sheet.json`, portraits into `/assets/characters/<species>_<role>_<variant>/portrait_<expression>.png`, or monster sheets into `/assets/monsters/<name>/`, and the engine loads them cleanly with zero errors on fallback to `ProceduralArt`.

### Voice & WebAudio Engine (`src/audio/VoiceDirector.js`, `src/AudioManager.js`, `src/MusicDirector.js`)
- **Queued SpeechSynthesis Engine:** Sentence-aware chunking (`<= 190` chars) with cumulative karaoke word-offset tracking, `10 s` `speechSynthesis.resume()` keep-alive for Chrome/Edge long lines, system neural voice priority (`Natural` / `Online` → `Google`/`Microsoft` → `en-*`), and timed `15 chars/sec` fallback subtitles when speech is off or unsupported.
- **Optional Audio File Overrides:** Place `.mp3`, `.ogg`, or `.wav` files in `/assets/audio/voice/<speaker>/<lineId>.<ext>` (for voiced lines) or `/assets/audio/<sfx>.<ext>` (for sound effects) to seamlessly override procedural synthesis.
- **State Parity Guarantee:** `StateValidator.js` runs an automated dev assertion at boot (`[Dev Assertion PASS] No Silent States: verified 47 hero/NPC/monster states have animation + effect + sound`).

---

## 📁 Project Architecture

```text
septalis-living-world/
├── index.html                  # Main simulation & RPG viewport + overlays + Title Gate
├── art-test.html               # Side-by-side 96/192/256 Art QA + 14-expression 128px crop + Memory profiler
├── styles.css                  # Responsive glassmorphism HUD, letterbox, visual novel dialogue, debug panels
├── start.bat                   # Windows one-click Python HTTP launcher
├── screenshots/                # Verified Chrome screenshots featured in this README
└── src/
    ├── main.js                 # Fixed 20 Hz simulation loop, input routing, lifecycle
    ├── World.js                # Islands, characters, boats, SpatialHash, Sun, Chronicle
    ├── SunSystem.js            # 240s solar arc, daylight/night curves, shadow vector
    ├── Island.js               # Procedural coastlines, landmarks, Poisson props, pre-baked canvases
    ├── Boat.js                 # Sea routes, passengers, trade & migration vessels
    ├── CharacterAI.js          # Utility AI scoring, commitments, friendships, thought generation
    ├── Renderer.js             # Camera, LOD culling, anime sky/ocean/clouds, bloom, quality scaler
    ├── SpriteFactory.js        # ArtProvider coordinator (SpriteSheetArt <-> ProceduralArt)
    ├── FaceRig.js              # High-level FaceRig & live hero vector bridge
    ├── Particles.js            # Pooled particle allocator (embers, petals, sparkles, wakes)
    ├── SpatialHash.js          # Fast O(1) cell neighbor queries
    ├── UI.js & HUD.js          # Inspector, Chronicle, Minimap, Inventory, Guilds, F3/F4 overlays
    ├── OpeningSequence.js      # Synced camera + voice + live cast spotlight + karaoke subtitles
    ├── Kingdom.js              # Kingdom state, rulers, daily diplomatic Utility AI
    ├── Guild.js                # Guild Halls, Quest Boards, Adventurer parties, Rank Exams
    ├── QuestSystem.js          # World-state quest generator & lifecycle
    ├── QuestRunner.js          # Objective tracker, waypoints, gather/work interactions, Auto-Adventure
    ├── MonsterAI.js            # Camps, time-of-day AI, telegraphed attacks
    ├── InvasionDirector.js     # Escalating threat meter, coastal/wyvern raids, building damage
    ├── Combat.js               # Pooled projectiles, combos, parries, status effects, far-fight abstraction
    ├── HeroController.js       # Player WASD/dodge/skills/combos, Resonance, bonds, cooking, save state
    ├── Dialogue.js             # Visual novel dialogue box, choices, log, bust portrait
    ├── ModeManager.js          # God Mode <-> Player Mode state switcher
    ├── SaveSystem.js           # Versioned localStorage save/load + 2-minute autosave
    ├── AudioManager.js         # 24-voice pooled WebAudio SFX, DynamicsCompressor & spatial panning
    ├── MusicDirector.js        # Procedural biome & combat adaptive score
    ├── VoiceNarrator.js        # Compatibility narrator facade
    ├── StateValidator.js       # Boot assertion ensuring zero silent states
    ├── data.js                 # Core world constants, species definitions, traits, island layouts
    ├── art/
    │   ├── ArtBible.js         # Species proportions, cel palettes, paper grain & ArtProvider base
    │   ├── CharacterRecipe.js  # Seeded paper-doll generator (normalized roles & bucketing)
    │   ├── FaceRig.js          # 14 anime expressions + 8 Demon King expressions + blink
    │   ├── GearLibrary.js      # Weapons, armor pauldrons, belts, headgear & props
    │   ├── PaperDoll.js        # Multi-layer cel-shaded sprites, 60s LRU atlas pools & drawUpperBodyBust
    │   ├── PortraitRenderer.js # Head-centered busts, 128px face crops, 512px Cut-Ins & Party Group Shot
    │   ├── SpriteSheetArt.js   # Optional external PNG sprite-sheet loader & palette swapper
    │   └── WorldArt.js         # Ornate Sun filigree, volumetric clouds, Mediterranean villas & Vistas
    ├── audio/
    │   ├── VoiceDirector.js    # Queued TTS chunker, voice selector, keep-alive, file override & subtitles
    │   └── VoiceProfiles.js    # Pitch/rate/accent profiles for Narrator & cast
    ├── ui/
    │   └── TitleScreen.js      # Autoplay unlock gate & persistent Voice/Audio settings panel
    └── data/
        ├── items.js            # Gear, potions, cooking recipes & companion familiars
        ├── kingdoms.js         # Kingdom definitions, ruler traits & procedural emblems
        ├── monsters.js         # 11 monster templates & camp blueprints
        ├── opening_script.js   # 13 beats & 28 scripted lines for the Voiced Opening
        ├── quests.js           # Data-driven quest templates
        ├── skills.js           # 6 classes × 4 skills & 3-branch skill trees
        └── story.js            # Summoned heroes, 10 story episodes & Endless Arc templates
```

---

## 🚀 Quick Start (Local Browser)

Browsers require an HTTP server for ES Modules (`file://` blocks module imports cleanly with a helpful notice):

1. Clone this repository:
   ```bash
   git clone https://github.com/TejasTechluxverse7/septalis-living-world.git
   cd septalis-living-world
   ```
2. Start a local static server (choose one):
   - Double-click **`start.bat`** on Windows, **or** run:
     ```bash
     python -m http.server 8080
     ```
3. Open in Chrome or Edge:
   - **Play / Observe Septalis:** [http://localhost:8080/](http://localhost:8080/)
   - **Inspect Art Pipeline, Busts & Memory QA:** [http://localhost:8080/art-test.html](http://localhost:8080/art-test.html)
