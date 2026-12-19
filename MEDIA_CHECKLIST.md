# Media Capture & Publishing Checklist

Use this checklist when preparing or upgrading promotional screenshots, GIFs, and trailers for **The World of Septalis**. Lightweight WebP/PNG/JPG starter captures are already generated under [`docs/assets/`](./docs/assets/) so the repository and landing page work out of the box; replace any file below (or upload `demo.mp4` directly in GitHub's README editor) when recording native 1080p desktop footage.

## 1. Asset Specifications & Status

| Checklist Filename | Recommended Target Size | Current Repo File (`docs/assets/`) | What It Shows |
|---|---|---|---|
| `assets/banner.png` | `1280×320` (`< 300 KB`) | `docs/assets/banner.png` (`1280×320`) | Stylized hero banner with sun medallion, world title, and Valoria backdrop |
| `assets/social-preview.png` | `1280×640` (`< 300 KB`) | `docs/assets/social-preview.png` (`1280×640`) + `og-image.jpg` (`1200×630`) | GitHub repository Social Preview & Open Graph sharing card |
| `assets/logo.png` | `512×512` (`< 150 KB`) | `docs/assets/logo.png` (`512×512`) + `favicon-32.png` / `192.png` | Transparent golden Septalis Sun crest ringed by the 9 island gems |
| `assets/hero.gif` | `800px` wide (`15–30 s`, `< 10 MB`) | Auto-recorded: [`docs/assets/hero.gif`](./docs/assets/hero.gif) (`800×450`, `15.5 s`, `9.21 MB`) | Looping 10 fps highlight from live Concordia market, Player Mode combat, Resonance & Wyvern Raid |
| `assets/demo.mp4` | `1920×1080` (`60–90 s`, `< 100 MB`) | Auto-recorded & narrated: [`docs/assets/demo.mp4`](./docs/assets/demo.mp4) (`1920×1080`, `70.0 s`, `22.77 MB`) + [`tools/record/out/demo.srt`](./tools/record/out/demo.srt) | Narrated 9-shot `1080p` trailer with WebAudio SFX, ambience & ambient pad (`docs/index.html` `<video>` + drag into GitHub README editor for inline playback) |
| `assets/trailer-thumb.jpg` | `1280×720` (`< 200 KB`) | Auto-recorded: [`docs/assets/trailer-thumb.jpg`](./docs/assets/trailer-thumb.jpg) (`1280×720`, `90.4 KB`) | Clickable `1280×720` trailer poster (`docs/index.html` `<video poster>`) &amp; YouTube card ([youtu.be/9bwfNzYWLqQ](https://youtu.be/9bwfNzYWLqQ)) |
| `assets/shot-01-overview.webp` | `1920×1080` → WebP (`< 200 KB`) | `docs/assets/shot-01-overview.webp` (`1280×720`) | Zoomed-out ocean view showing islands, sea routes, ships, clouds, and minimap |
| `assets/shot-02-concordia.webp` | `1920×1080` → WebP (`< 200 KB`) | `docs/assets/shot-02-concordia.webp` (`1280×720`) | 3D Concordia Sanctuary walls, plaza fountain, stalls, and Character Inspector |
| `assets/shot-03-valoria.webp` | `1920×1080` → WebP (`< 200 KB`) | `docs/assets/shot-03-valoria.webp` (`1280×720`) | Valoria stone keep, golden wheat farmland, and roaming citizens |
| `assets/shot-04-sylvanis.webp` | `1920×1080` → WebP (`< 200 KB`) | `docs/assets/shot-04-sylvanis.webp` (`1280×720`) | Sylvanis misty dawn shores, luminous glades, and cel-shaded elves |
| `assets/shot-05-follow.webp` | `1920×1080` → WebP (`< 200 KB`) | `docs/assets/shot-05-follow.webp` (`1280×720`) | 3rd-Person Follow camera & Auto-Adventure Hero running quests |
| `assets/shot-06-guild.webp` | `1920×1080` → WebP (`< 200 KB`) | `docs/assets/shot-06-guild.webp` (`1280×720`) | Guild Quest Board modal showing F→S world-state contracts and Rank Exams |
| `assets/shot-07-wyvern.webp` | `1920×1080` → WebP (`< 200 KB`) | `docs/assets/shot-07-wyvern.webp` (`1280×720`) | Wyvern Raid alert banner with slash arc combat, telegraphs, and damage numbers |
| `assets/shot-08-combat-3d.webp` | `1920×1080` → WebP (`< 200 KB`) | `docs/assets/shot-08-combat-3d.webp` (`1280×720`) | 3D Player Mode chase camera combat + `F2` Performance Profiler |
| `assets/shot-09-opening.webp` | `1920×1080` → WebP (`< 200 KB`) | `docs/assets/shot-09-opening.webp` (`1280×720`) | 13-beat Voiced Opening cinematic over dusk Concordia with subtitles |
| `assets/shot-10-abyssal-night.webp` | `1920×1080` → WebP (`< 200 KB`) | `docs/assets/shot-10-abyssal-night.webp` (`1280×720`) | Abyssal Reach night obsidian fortress & pulsing lava glow |
| `assets/daynight-strip.webp` | `1280×360` side-by-side (`< 200 KB`) | `docs/assets/daynight-strip.webp` (`1280×360`) | Concordia compared at Dawn (`06:26`), Noon (`11:49`), Dusk (`17:58`), and Night (`22:38`) |
| `assets/characters-lineup.webp` | `1280×720` (`< 200 KB`) | `docs/assets/characters-lineup.webp` (`1280×720`) | Eight species + tinkerer/raider proportions lineup |
| `assets/demon-king.webp` | `1280×720` (`< 200 KB`) | `docs/assets/demon-king.webp` (`1280×720`) | Demon King Malakor 512px Boss Cut-In & expression set |
| `assets/ui-inspector.webp` | `1280×720` (`< 200 KB`) | `docs/assets/ui-inspector.webp` (`1280×720`) | Live 256px bust portrait, needs bars, traits & inner monologue bubble |

---

## 2. Suggested 60-Second Trailer Shot List (`demo.mp4` / YouTube)

Record at `1920×1080` `60 FPS` on a desktop GPU (`Quality: High`) and keep the `F2` overlay closed except for an optional brief engine toggle flash:

1. **0:00–0:08 — Cold Open & Sunrise (`OpeningSequence`):** Click **Begin Journey**, hold through Beat 1 as the sun rises over the ocean with narrator subtitles and god rays.
2. **0:08–0:18 — Nine-Island Flyover (`God Mode`):** Jump quickly between **Valoria** (windmills + castle), **Sylvanis** (Great Tree), **Stonehammer** (snow peaks + forges), and **Feybloom** (glowing mushrooms), showing ships crossing sea routes.
3. **0:18–0:27 — Autonomous Souls (`Inspector` + `3rd-Person Follow`):** Click a non-human traveler in **Concordia**, show their `256px` portrait + thought bubble, toggle **Follow** as they socialize/shop.
4. **0:27–0:38 — The Summoning & Guild Contracts (`Tab` Player Mode):** Accept a quest from the **Guild Quest Board (`Q`)** and flash **2D ↔ 3D** top-bar switch seamlessly mid-world.
5. **0:38–0:49 — Action Combat & Resonance (`Test Fight` / `Wyvern Raid`):** Unleash a 3-hit melee combo (`LMB`), parry (`F`), trigger a **Wyvern Raid**, and ignite **Resonance (`R`)**.
6. **0:49–0:55 — Abyssal Reach & Demon King Malakor:** Scrub Sun slider to midnight (`0.94`) over **Abyssal Reach** lava rivers and cut briefly to **Demon King Malakor (`512px`)**.
7. **0:55–1:00 — End Card:** Return to sunlit **Concordia**, overlay **The World of Septalis** logo + `Play in Browser: https://TejasTechluxverse7.github.io/septalis-living-world/`.
