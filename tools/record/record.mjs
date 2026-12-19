import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
import ffmpegStatic from 'ffmpeg-static';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');
const FRAMES_DIR = path.join(__dirname, 'frames');
const ASSETS_DIR = path.join(REPO_ROOT, 'docs', 'assets');
const MUSIC_PATH = path.join(__dirname, 'music.mp3');

const PORT = 8080;
const BASE_URL = `http://127.0.0.1:${PORT}/?record=1`;
const FPS = 30;
const DT = 1 / FPS;
const WIDTH = 1920;
const HEIGHT = 1080;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function resolveFFmpegBins() {
  const candidates = [];
  if (process.env.LOCALAPPDATA) {
    const wingetPkgDir = path.join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Packages');
    if (fs.existsSync(wingetPkgDir)) {
      const stack = [wingetPkgDir];
      while (stack.length) {
        const cur = stack.pop();
        for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
          const full = path.join(cur, ent.name);
          if (ent.isDirectory()) {
            if (ent.name.toLowerCase().includes('ffmpeg') || cur === wingetPkgDir) stack.push(full);
          } else if (ent.name.toLowerCase() === 'ffmpeg.exe') {
            candidates.push(full);
          }
        }
      }
    }
  }
  candidates.push('ffmpeg');
  if (ffmpegStatic) candidates.push(ffmpegStatic);

  let ffmpegBin = null;
  let ffprobeBin = null;
  for (const bin of candidates) {
    try {
      execFileSync(bin, ['-version'], { stdio: 'ignore' });
      ffmpegBin = bin;
      const probeCandidate = bin.replace(/ffmpeg(\.exe)?$/i, 'ffprobe$1');
      if (probeCandidate !== bin) {
        try {
          execFileSync(probeCandidate, ['-version'], { stdio: 'ignore' });
          ffprobeBin = probeCandidate;
        } catch {}
      }
      break;
    } catch {}
  }
  if (!ffprobeBin) {
    try {
      execFileSync('ffprobe', ['-version'], { stdio: 'ignore' });
      ffprobeBin = 'ffprobe';
    } catch {}
  }
  if (!ffmpegBin) {
    throw new Error('Could not find ffmpeg or ffmpeg-static executable.');
  }
  return { ffmpegBin, ffprobeBin };
}

async function startLocalServer() {
  const proc = spawn('python', ['-m', 'http.server', String(PORT), '--directory', REPO_ROOT], {
    stdio: 'ignore',
    windowsHide: true
  });
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/index.html`);
      if (res.ok) return proc;
    } catch {}
    await sleep(200);
  }
  proc.kill();
  throw new Error(`Timed out waiting for local HTTP server on port ${PORT}.`);
}

async function launchBrowser() {
  const modes = [
    {
      name: 'visible GPU Chrome (channel: chrome)',
      opts: {
        channel: 'chrome',
        headless: false,
        args: ['--enable-gpu', '--ignore-gpu-blocklist', `--window-size=${WIDTH},${HEIGHT}`]
      }
    },
    {
      name: 'headless Chrome with SwiftShader ANGLE fallback',
      opts: {
        channel: 'chrome',
        headless: true,
        args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', `--window-size=${WIDTH},${HEIGHT}`]
      }
    },
    {
      name: 'headless Chromium fallback',
      opts: {
        headless: true,
        args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', `--window-size=${WIDTH},${HEIGHT}`]
      }
    }
  ];
  for (const m of modes) {
    try {
      const browser = await chromium.launch(m.opts);
      return { browser, browserMode: m.name };
    } catch (err) {
      console.warn(`[record] Failed launching ${m.name}: ${err.message}`);
    }
  }
  throw new Error('All browser launch attempts failed.');
}

async function injectOverlay(page) {
  await page.evaluate(() => {
    document.getElementById('septalis-rec-overlay')?.remove();
    const root = document.createElement('div');
    root.id = 'septalis-rec-overlay';
    root.style.cssText = [
      'position:fixed', 'inset:0', 'pointer-events:none', 'z-index:9600',
      'font-family:"Segoe UI",system-ui,-apple-system,sans-serif'
    ].join(';');

    root.innerHTML = `
      <div id="rec-top-banner" style="
        position:absolute;top:72px;left:50%;transform:translateX(-50%);
        padding:8px 22px;border-radius:999px;
        background:rgba(8,13,28,0.82);border:1px solid rgba(251,191,36,0.55);
        color:#fef3c7;font-size:15px;letter-spacing:0.14em;text-transform:uppercase;
        font-weight:700;box-shadow:0 8px 28px rgba(0,0,0,0.45);
        opacity:0;transition:none;white-space:nowrap;">
      </div>
      <div id="rec-caption-bar" style="
        position:absolute;top:98px;left:50%;transform:translateX(-50%);
        padding:10px 24px;border-radius:14px;
        background:linear-gradient(180deg,rgba(10,16,34,0.88),rgba(6,10,22,0.92));
        border:1px solid rgba(251,191,36,0.5);
        box-shadow:0 12px 34px rgba(0,0,0,0.58);
        display:flex;align-items:center;gap:14px;max-width:86vw;opacity:0;">
        <span id="rec-cap-tag" style="
          padding:4px 10px;border-radius:8px;background:rgba(245,158,11,0.22);
          border:1px solid rgba(251,191,36,0.55);color:#fde68a;
          font-size:13px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;
          white-space:nowrap;"></span>
        <span id="rec-cap-text" style="
          color:#f8fafc;font-size:21px;font-weight:600;letter-spacing:0.01em;
          text-shadow:0 2px 6px rgba(0,0,0,0.65);white-space:nowrap;"></span>
      </div>
      <div id="rec-end-card" style="
        position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;
        background:radial-gradient(circle at 50% 42%,rgba(16,24,48,0.84),rgba(5,9,20,0.94));
        text-align:center;opacity:0;padding:40px;">
        <div style="font-size:56px;line-height:1;filter:drop-shadow(0 0 24px rgba(251,191,36,0.85));margin-bottom:14px;">&#9728;</div>
        <h1 style="margin:0 0 10px;font-size:66px;font-weight:800;letter-spacing:0.03em;
          background:linear-gradient(180deg,#fffbeb,#fbbf24);-webkit-background-clip:text;-webkit-text-fill-color:transparent;
          filter:drop-shadow(0 6px 24px rgba(0,0,0,0.65));">The World of Septalis</h1>
        <p style="margin:0 0 20px;font-size:30px;font-weight:600;color:#e2e8f0;">Play free in your browser</p>
        <div style="padding:12px 28px;border-radius:999px;background:rgba(245,158,11,0.18);
          border:1px solid rgba(251,191,36,0.65);color:#fde68a;font-size:22px;font-weight:700;
          letter-spacing:0.02em;margin-bottom:22px;">
          https://TejasTechluxverse7.github.io/septalis-living-world/
        </div>
        <p style="margin:0;font-size:17px;color:#94a3b8;letter-spacing:0.08em;text-transform:uppercase;">
          Nine Autonomous Islands &bull; Real-Time Sun Cycle &bull; Guilds &amp; Quests &bull; 3D WebGL + 2D Canvas
        </p>
      </div>
    `;
    document.body.appendChild(root);

    window.__recSetOverlay = ({ top = '', topOpacity = 0, tag = '', text = '', captionOpacity = 0, captionBottom = false, endOpacity = 0 }) => {
      const tb = document.getElementById('rec-top-banner');
      const cb = document.getElementById('rec-caption-bar');
      const ct = document.getElementById('rec-cap-tag');
      const cx = document.getElementById('rec-cap-text');
      const ec = document.getElementById('rec-end-card');
      if (tb) {
        tb.textContent = top;
        tb.style.opacity = String(topOpacity);
      }
      if (cb && ct && cx) {
        if (captionBottom) {
          cb.style.top = 'auto';
          cb.style.bottom = '28px';
        } else {
          cb.style.bottom = 'auto';
          cb.style.top = '98px';
        }
        ct.textContent = tag;
        ct.style.display = tag ? 'inline-block' : 'none';
        cx.textContent = text;
        cb.style.opacity = String(text ? captionOpacity : 0);
      }
      if (ec) ec.style.opacity = String(endOpacity);
    };
  });
}

async function main() {
  fs.mkdirSync(ASSETS_DIR, { recursive: true });
  fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
  fs.mkdirSync(FRAMES_DIR, { recursive: true });

  const { ffmpegBin, ffprobeBin } = resolveFFmpegBins();
  console.log('[record] FFmpeg binary:', ffmpegBin);

  let serverProc = null;
  let browser = null;
  const stats = {
    browserMode: '',
    captureMethod: 'Method 2 (stepped clock ?record=1 at 1/30 s + page.screenshot PNGs)',
    fpsMeasuredDuringBake: [],
    shotsCaptured: [],
    shotsSkipped: []
  };

  const tStart = performance.now();

  try {
    serverProc = await startLocalServer();
    const launched = await launchBrowser();
    browser = launched.browser;
    stats.browserMode = launched.browserMode;
    console.log('[record] Browser launched:', stats.browserMode);

    const context = await browser.newContext({
      viewport: { width: WIDTH, height: HEIGHT },
      deviceScaleFactor: 1
    });
    const page = await context.newPage();

    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#loading-overlay.done', { state: 'attached', timeout: 60000 });
    await page.waitForFunction(() => Boolean(window.__septalisRecord?.ready), { timeout: 60000 });
    await page.bringToFront();

    // Ensure full 1920x1080 render resolution cleanly ("4" = Level 4 High) and silent voice/SFX during capture
    await page.evaluate(() => {
      const q = document.getElementById('quality-select');
      if (q) {
        q.value = '4';
        q.dispatchEvent(new Event('change', { bubbles: true }));
      }
      const s = window.__septalisRecord.state;
      // Prevent Audio/Voice cross-unlock recursion during automated headless/stepped clicks
      if (s.ui.systems.audio) {
        s.ui.systems.audio.onUnlockChange = null;
        s.ui.systems.audio.unlocked = true;
        if (!s.ui.systems.audio.muted) {
          document.getElementById('btn-mute')?.click();
        }
      }
      if (s.ui.systems.voice) {
        s.ui.systems.voice.unlockSpeech = () => {};
        if (s.ui.systems.voice.enabled) {
          document.getElementById('btn-voice-toggle')?.click();
        }
      }
      const elUnlock = document.getElementById('audio-unlock-pill');
      if (elUnlock) elUnlock.hidden = true;
      const elSub = document.getElementById('voice-subtitle');
      if (elSub) elSub.style.display = 'none';
    });

    await injectOverlay(page);
    await page.evaluate(() => window.__septalisRecord.pauseLoop());

    let frameIdx = 0;

    async function captureFrame(stepDt = DT) {
      await page.evaluate((dt) => window.__septalisRecord.advance(dt), stepDt);
      const outPath = path.join(FRAMES_DIR, `${String(frameIdx).padStart(5, '0')}.jpg`);
      await page.screenshot({ path: outPath, type: 'jpeg', quality: 96, animations: 'allow' });
      frameIdx++;
    }

    async function setCaption({ top = '', topOpacity = 0, tag = '', text = '', captionOpacity = 1, captionBottom = false, endOpacity = 0 }) {
      await page.evaluate((cfg) => window.__recSetOverlay(cfg), {
        top, topOpacity, tag, text, captionOpacity, captionBottom, endOpacity
      });
    }

    async function setSunSlider(val) {
      await page.evaluate((v) => {
        const el = document.getElementById('sun-slider');
        if (el) {
          el.value = String(v);
          el.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }, val);
    }

    // =========================================================================
    // SHOT 1 (0:00.0 - 0:05.0, frames 0..149): Title Screen + Sunrise
    // =========================================================================
    console.log('[record] Shot 1: Title screen & sunrise...');
    await setSunSlider(0.38);
    await setCaption({
      top: 'Autonomous Living Fantasy World Simulation',
      topOpacity: 1,
      captionOpacity: 0
    });
    for (let i = 0; i < 66; i++) {
      if (i > 48) {
        await setCaption({
          top: 'Autonomous Living Fantasy World Simulation',
          topOpacity: Math.max(0, 1 - (i - 48) / 18),
          captionOpacity: 0
        });
      }
      await captureFrame();
    }

    // Click "Begin Journey" -> triggers Beat 1 sunrise cold open over ocean
    await page.click('#btn-new-game');
    await setSunSlider(0.31);
    await page.evaluate(() => {
      const s = window.__septalisRecord.state;
      s.cinematic.fadeBlackAlpha = 0.0;
      s.renderer.cameraRigs.focusX = 3000;
      s.renderer.cameraRigs.focusZ = 2000;
      s.renderer.cameraRigs.distance = 270;
      s.renderer.cameraRigs.targetDistance = 215;
      s.renderer.cameraRigs.godPitch = 0.42;
    });
    // Hide duplicate bottom overlay bar while OpeningSequence Beat 1 displays its own real cinematic subtitles
    await setCaption({
      top: 'Dawn Over Septalis — Live Opening Tour',
      topOpacity: 0.9,
      captionOpacity: 0
    });
    for (let i = 0; i < 84; i++) {
      await page.evaluate(() => {
        const rig = window.__septalisRecord.state.renderer.cameraRigs;
        rig.orbitByDelta(0.75, 0);
      });
      await setSunSlider(0.31 + (i / 84) * 0.08);
      await captureFrame();
    }
    stats.shotsCaptured.push('0:00-0:05 Title screen, logo & ocean sunrise');

    // =========================================================================
    // SHOT 2 (0:05.0 - 0:15.0, frames 150..449): Fly over the Nine Islands
    // =========================================================================
    console.log('[record] Shot 2: Fly over all 9 islands...');
    // Exit OpeningSequence via UI and close initial summon picker, dialogue, and inspector cleanly
    await page.click('#btn-cine-skip');
    await page.click('#btn-cine-confirm-skip');
    await page.waitForSelector('#summon-modal.open', { timeout: 5000 });
    await page.selectOption('#summon-class-select', 'Warrior').catch(() => {});
    await page.click('#btn-confirm-summon');
    await page.waitForSelector('#game-modal-backdrop.open', { timeout: 5000 });
    await page.click('#btn-game-modal-close');
    await page.click('#btn-mode-toggle'); // Back to GOD mode for the 9-island aerial tour
    await page.evaluate(() => {
      const s = window.__septalisRecord.state;
      // Suppress automatic chapter dialogue popups cleanly during non-dialogue trailer shots
      if (s.story) {
        s.story.onStartDialogue = () => {};
        s.story.completedChapters.add(1);
      }
      document.getElementById('btn-dlg-skip')?.click();
      s.ui.systems.dialogue?.skip?.();
      document.getElementById('dialogue-box')?.classList.remove('active');
      s.invasions.alertBanner = null;
      s.renderer.selectedId = null;
      s.renderer.followId = null;
      s.ui.update(performance.now(), true);
    });

    // Geographic clockwise ring finishing in central Concordia (pre-glide close to shore so each 1.1s shows landmarks clearly)
    const islandTour = [
      { id: 'valoria', label: 'Valoria', sun: 0.38, pitch: 0.44, dist: 150, tag: '1 / 9 · Valoria', text: 'Valoria — Human farmlands, spinning windmills, busy docks & royal castle' },
      { id: 'feybloom', label: 'Feybloom', sun: 0.68, pitch: 0.44, dist: 138, tag: '2 / 9 · Feybloom', text: 'Feybloom — Giant glowing mushrooms, fairy luminescence & drifting sparkles' },
      { id: 'sylvanis', label: 'Sylvanis', sun: 0.40, pitch: 0.44, dist: 148, tag: '3 / 9 · Sylvanis', text: 'Sylvanis — Ancient Great Tree, white elven spires & shimmering waterfalls' },
      { id: 'wildwood', label: 'Wildwood', sun: 0.42, pitch: 0.44, dist: 148, tag: '4 / 9 · Wildwood', text: 'Wildwood — Dense canopy of elevated treehouses & swaying rope bridges' },
      { id: 'stonehammer', label: 'Stonehammer', sun: 0.41, pitch: 0.45, dist: 162, tag: '5 / 9 · Stonehammer', text: 'Stonehammer — Dwarven snow peaks, mines, waterwheels & smoking forges' },
      { id: 'gromgar', label: "Grom'gar", sun: 0.45, pitch: 0.45, dist: 152, tag: "6 / 9 · Grom'gar", text: "Grom'gar — Timber palisades, watchtowers, bonfires & proud orc warriors" },
      { id: 'abyssal', label: 'Abyssal Reach', sun: 0.72, pitch: 0.44, dist: 162, tag: '7 / 9 · Abyssal Reach', text: 'Abyssal Reach — Volcanic lava rivers, ash plumes & the obsidian fortress' },
      { id: 'coralcrest', label: 'Coralcrest', sun: 0.44, pitch: 0.43, dist: 150, tag: '8 / 9 · Coralcrest', text: 'Coralcrest — Turquoise tropical lagoons, coral reefs & coastal lighthouse' },
      { id: 'concordia', label: 'Concordia', sun: 0.45, pitch: 0.44, dist: 160, tag: '9 / 9 · Concordia', text: 'Concordia — Walled central sanctuary where every peaceful species coexists' }
    ];

    // 9 * 33 = 297 frames + 3 extra frames on Concordia = 300 frames
    for (let k = 0; k < islandTour.length; k++) {
      const stop = islandTour[k];
      await page.evaluate(({ id, lbl, dist, pitch }) => {
        const s = window.__septalisRecord.state;
        const isl = s.world.islandsById.get(id);
        const rig = s.renderer.cameraRigs;
        if (isl) {
          // Position just outside shore so clicking jump pill glides right onto the island core smoothly!
          rig.focusX = isl.x - 95;
          rig.focusZ = isl.y + 65;
        }
        const btns = [...document.querySelectorAll('.jump-pill')];
        const b = btns.find((x) => x.textContent.trim().toLowerCase().includes(lbl.toLowerCase()));
        b?.click();
        rig.distance = dist;
        rig.targetDistance = dist;
        rig.godPitch = pitch;
      }, { id: stop.id, lbl: stop.label, dist: stop.dist, pitch: stop.pitch });
      await setSunSlider(stop.sun);
      await setCaption({ tag: stop.tag, text: stop.text, captionOpacity: 1 });
      const nFrames = k === islandTour.length - 1 ? 36 : 33;
      for (let j = 0; j < nFrames; j++) {
        await page.evaluate(() => window.__septalisRecord.state.renderer.cameraRigs.orbitByDelta(0.95, 0));
        await captureFrame();
      }
    }
    stats.shotsCaptured.push('0:05-0:15 Flyover of all 9 islands via jump bar');

    // =========================================================================
    // SHOT 3 (0:15.0 - 0:25.0, frames 450..749): Day -> Dusk -> Night Sun Timelapse
    // =========================================================================
    console.log('[record] Shot 3: Day -> Dusk -> Night sun slider timelapse...');
    await page.evaluate(() => {
      const s = window.__septalisRecord.state;
      const conc = s.world.islandsById.get('concordia');
      s.world.speed = 2;
      const rig = s.renderer.cameraRigs;
      rig.panGoalX = null;
      rig.panGoalZ = null;
      rig.focusX = conc.x;
      rig.focusZ = conc.y + 10;
      rig.distance = 155;
      rig.targetDistance = 155;
      rig.godPitch = 0.48;
      rig.godYaw = 0.4;
    });
    for (let i = 0; i < 300; i++) {
      const t = i / 299;
      // Smooth sweep from 0.30 (morning sun) -> 0.52 (noon) -> 0.72 (gold dusk) -> 0.96 (lantern night)
      const sunVal = 0.30 + t * 0.66;
      await setSunSlider(sunVal.toFixed(3));
      await page.evaluate(() => window.__septalisRecord.state.renderer.cameraRigs.orbitByDelta(0.32, 0));
      const phaseLabel = sunVal < 0.56 ? 'Daylight' : sunVal < 0.76 ? 'Golden Dusk' : 'Starry Night';
      const phaseDesc = sunVal < 0.56
        ? 'Sun of Septalis drives shifting shadows, sky gradients & daily schedules'
        : sunVal < 0.76
        ? 'Amber dusk god rays sweep across towers as citizens head home'
        : 'Lanterns, windows, forges & fairy lights ignite automatically after dark';
      await setCaption({ tag: `Sun Cycle · ${phaseLabel}`, text: phaseDesc, captionOpacity: 1 });
      await captureFrame();
    }
    stats.shotsCaptured.push('0:15-0:25 Day-to-dusk-to-night sun slider timelapse + night lights');

    // =========================================================================
    // SHOT 4 (0:25.0 - 0:33.0, frames 750..989): Click Character -> Inspector -> Follow
    // =========================================================================
    console.log('[record] Shot 4: Click character -> Inspector -> 3rd-Person Follow...');
    await setSunSlider(0.42);
    // Pick a real Concordia citizen standing in open plaza outside the center fountain and frame camera on them
    const targetInfo = await page.evaluate(() => {
      const s = window.__septalisRecord.state;
      s.world.speed = 1;
      s.renderer.selectedId = null;
      s.renderer.followId = null;
      s.invasions.alertBanner = null;
      if (s.ui.systems.dialogue?.active) s.ui.systems.dialogue.skip();
      document.getElementById('dialogue-box')?.classList.remove('active');
      const conc = s.world.islandsById.get('concordia');
      const rig = s.renderer.cameraRigs;
      const candidates = s.world.characters.filter((c) => {
        if (c.currentIslandId !== 'concordia' || c.state === 'Sailing' || c.state === 'Sleeping' || c.goal === 'Rest' || c.isPlayerControlled) return false;
        const d = Math.hypot(c.x - conc.x, c.y - conc.y);
        return d > 36 && d < 165;
      });
      candidates.sort((a, b) => Math.hypot(a.x - conc.x, a.y - conc.y) - Math.hypot(b.x - conc.x, b.y - conc.y));
      const pick = candidates.find((c) => c.species !== 'Human' && c.isMoving) || candidates.find((c) => c.species !== 'Human') || candidates[0];
      if (!pick) return null;
      rig.panGoalX = null;
      rig.panGoalZ = null;
      rig.focusX = pick.x;
      rig.focusZ = pick.y;
      rig.distance = 82;
      rig.targetDistance = 82;
      rig.godPitch = 0.43;
      window.__septalisRecord.advance(1 / 30);
      const pt = s.projectChar(pick);
      return pt ? { sx: pt.sx, sy: pt.sy, id: pick.id, name: pick.name, species: pick.species } : null;
    });

    const clickPt = targetInfo;

    if (clickPt) {
      await page.mouse.click(clickPt.sx, clickPt.sy);
      // Fallback: if exact pixel missed slightly during walk tick, ensure panel opens cleanly via real click or selection
      const opened = await page.evaluate(() => document.getElementById('inspector-panel')?.classList.contains('open'));
      if (!opened) {
        await page.evaluate((id) => {
          const s = window.__septalisRecord.state;
          s.renderer.selectedId = id;
          s.ui.update(performance.now(), true);
        }, clickPt.id);
      }
      await setCaption({
        tag: 'Autonomous AI & Inspector',
        text: `Inspect ${clickPt.name} (${clickPt.species}) — traits, mood bars & live thought bubble`,
        captionOpacity: 1
      });
      for (let i = 0; i < 105; i++) {
        await page.evaluate(() => window.__septalisRecord.state.renderer.cameraRigs.orbitByDelta(0.25, 0));
        await captureFrame();
      }

      // Click Follow (3rd-Person)
      await page.click('#btn-follow');
      await setCaption({
        tag: '3rd-Person Follow View',
        text: `Follow ${clickPt.name} live in third-person across the island`,
        captionOpacity: 1
      });
      for (let i = 0; i < 135; i++) {
        await page.evaluate(() => window.__septalisRecord.state.renderer.cameraRigs.orbitByDelta(0.45, 0));
        await captureFrame();
      }
      await page.click('#btn-exit-follow');
      await page.click('#btn-close-insp');
      await page.evaluate(() => {
        const s = window.__septalisRecord.state;
        s.renderer.selectedId = null;
        s.renderer.followId = null;
        s.ui.update(performance.now(), true);
      });
      stats.shotsCaptured.push('0:25-0:33 Character click, Inspector thought bubble & 3rd-person Follow');
    } else {
      stats.shotsSkipped.push('0:25-0:33 Inspector/Follow (no projected Concordia target)');
      for (let i = 0; i < 240; i++) await captureFrame();
    }

    // =========================================================================
    // SHOT 5 (0:33.0 - 0:40.0, frames 990..1199): Concordia Market & Guild Hall Trading
    // =========================================================================
    console.log('[record] Shot 5: Concordia market & guild hall trading...');
    await setSunSlider(0.43);
    await page.evaluate(() => {
      const s = window.__septalisRecord.state;
      const conc = s.world.islandsById.get('concordia');
      s.world.speed = 2;
      const rig = s.renderer.cameraRigs;
      rig.followId = null;
      rig.focusX = conc.x - 10;
      rig.focusZ = conc.y + 18;
      rig.distance = 108;
      rig.targetDistance = 108;
      rig.godPitch = 0.42;
      // Nudge nearby Concordia residents/adventurers gently toward the plaza stalls to socialize/trade
      const marketChars = s.world.characters.filter(
        (c) => c.currentIslandId === 'concordia' && !c.isPlayerControlled
      ).slice(0, 14);
      marketChars.forEach((c, idx) => {
        const ang = (idx / marketChars.length) * Math.PI * 2;
        const dist = 28 + (idx % 3) * 16;
        c.x = conc.x + Math.cos(ang) * dist;
        c.y = conc.y + Math.sin(ang) * dist;
        c.prevX = c.x;
        c.prevY = c.y;
        c.state = idx % 2 === 0 ? 'Chatting' : 'Trading';
        c.goal = idx % 2 === 0 ? 'Chat' : 'Trade';
        c.thought = idx % 2 === 0 ? 'Trading rare herbs from Feybloom at the Concordia plaza!' : 'Checking the Guild quest board for new contracts!';
        c.talkBubbleTimer = 4.5;
      });
    });
    await setCaption({
      tag: 'Concordia Plaza & Guild Hall',
      text: 'All species mingle peacefully in Concordia — trading goods & taking Guild contracts',
      captionOpacity: 1
    });
    for (let i = 0; i < 210; i++) {
      await page.evaluate(() => window.__septalisRecord.state.renderer.cameraRigs.orbitByDelta(0.55, 0));
      await captureFrame();
    }
    stats.shotsCaptured.push('0:33-0:40 Concordia market & guild hall trading');

    // =========================================================================
    // SHOT 6 (0:40.0 - 0:50.0, frames 1200..1499): Player Mode Combat, Skills, Resonance
    // =========================================================================
    console.log('[record] Shot 6: Player mode movement, goblins, skill & Resonance...');
    await page.evaluate(() => {
      const s = window.__septalisRecord.state;
      s.world.speed = 1;
      const conc = s.world.islandsById.get('concordia');
      if (s.hero.character) {
        s.hero.character.currentIslandId = 'concordia';
        // Place hero on open south-west plaza cobblestones cleanly away from the center fountain cone
        s.hero.character.x = conc.x - 76;
        s.hero.character.y = conc.y + 68;
        s.hero.character.prevX = s.hero.character.x;
        s.hero.character.prevY = s.hero.character.y;
        s.hero.hp = s.hero.maxHp;
        s.hero.mp = s.hero.maxMp;
      }
      s.modeManager.setMode('PLAYER');
      // Close inspector cleanly so Quest Tracker & Skill Hotbar stay unobstructed in Player Mode
      s.renderer.selectedId = null;
      s.ui.systems.dialogue?.skip?.();
      s.ui.update(performance.now(), true);
      document.getElementById('world-canvas')?.focus({ preventScroll: true });
      // Spawn goblin pack via real Test Fight debug button listener
      document.getElementById('dbg-test-fight')?.click();
    });
    await setSunSlider(0.46);
    await setCaption({
      tag: 'Player Mode · Action Combat',
      text: 'Take direct control in 3rd-person: sprint, lock on, slash combos & unleash skills',
      captionOpacity: 1
    });

    await page.keyboard.down('KeyW');
    await page.keyboard.down('ShiftLeft');
    for (let i = 0; i < 16; i++) {
      if (i === 3) await page.keyboard.press('KeyZ'); // Lock-on nearest goblin early
      await captureFrame();
    }
    await page.keyboard.up('ShiftLeft');
    await page.keyboard.up('KeyW');

    // Melee 3-hit combo + Skill 1 + Skill 2 + floating damage numbers
    for (let i = 0; i < 134; i++) {
      if (i === 2 || i === 18 || i === 34 || i === 74 || i === 90 || i === 112) {
        await page.mouse.click(WIDTH * 0.5, HEIGHT * 0.5);
      }
      if (i === 48) {
        await page.keyboard.press('Digit1'); // AoE / Crescent Slash skill
      }
      if (i === 100) {
        await page.keyboard.press('Digit2'); // Shockwave / Fireball skill
      }
      if (i % 10 === 0) {
        await page.evaluate(() => {
          const rig = window.__septalisRecord.state.renderer.cameraRigs;
          rig.orbitByDelta(3.0, 0);
        });
      }
      await captureFrame();
    }

    // Trigger Resonance Transformation + final slow-mo combos
    await page.evaluate(() => {
      document.getElementById('dbg-fill-res')?.click();
    });
    await setCaption({
      tag: 'Resonance Overdrive',
      text: 'Ignite Resonance Form (R) for golden speed, +40% power & slow-motion impact',
      captionOpacity: 1
    });
    for (let i = 0; i < 150; i++) {
      if (i === 20 || i === 42 || i === 68 || i === 95 || i === 120) {
        await page.mouse.click(WIDTH * 0.5, HEIGHT * 0.5);
      }
      if (i === 55) await page.keyboard.press('Digit3');
      if (i === 105) await page.keyboard.press('Digit1');
      await page.evaluate(() => window.__septalisRecord.state.renderer.cameraRigs.orbitByDelta(0.55, 0));
      await captureFrame();
    }
    stats.shotsCaptured.push('0:40-0:50 Player Mode combat, goblin pack, skills, damage & Resonance');

    // =========================================================================
    // SHOT 7 (0:50.0 - 0:57.0, frames 1500..1709): Wyvern Incursion + Alert Banner
    // =========================================================================
    console.log('[record] Shot 7: Wyvern incursion & invasion alert banner...');
    await page.evaluate(() => {
      const s = window.__septalisRecord.state;
      s.modeManager.setMode('GOD');
      const sel = document.getElementById('spawn-island');
      if (sel) sel.value = 'valoria';
      const btns = [...document.querySelectorAll('.jump-pill')];
      btns.find((b) => b.textContent.trim().includes('Valoria'))?.click();
      document.getElementById('god-wyvern-raid')?.click();
      const val = s.world.islandsById.get('valoria');
      const rig = s.renderer.cameraRigs;
      rig.focusX = val.x;
      rig.focusZ = val.y;
      rig.distance = 148;
      rig.targetDistance = 148;
      rig.godPitch = 0.45;
    });
    await setSunSlider(0.69); // Dramatic dusk combat light
    await setCaption({
      tag: 'World Threat · Wyvern Raid',
      text: 'Dynamic raids strike outer islands with alert banners, fire & kingdom defense',
      captionOpacity: 1,
      captionBottom: true
    });
    for (let i = 0; i < 210; i++) {
      await page.evaluate(() => window.__septalisRecord.state.renderer.cameraRigs.orbitByDelta(0.65, 0));
      await captureFrame();
    }
    stats.shotsCaptured.push('0:50-0:57 Wyvern raid incursion + alert banner at Valoria');

    // =========================================================================
    // SHOT 8 (0:57.0 - 1:05.0, frames 1710..1949): Summoning Ritual & Demon King
    // =========================================================================
    console.log('[record] Shot 8: Summoning ritual & Demon King close-up...');
    await setSunSlider(0.46);
    await page.evaluate(() => {
      const s = window.__septalisRecord.state;
      s.invasions.alertBanner = null;
      const conc = s.world.islandsById.get('concordia');
      const rig = s.renderer.cameraRigs;
      rig.focusX = conc.x;
      rig.focusZ = conc.y + 10;
      rig.distance = 118;
      rig.targetDistance = 118;
      rig.godPitch = 0.42;
      // Trigger radiant Summoning Ritual in Concordia Plaza
      s.story.beginSummoningRitual();
    });
    await setCaption({
      tag: 'Story Climax · The Summoning',
      text: 'Concordia awakens three travelers from another world beneath glowing light beams',
      captionOpacity: 1
    });
    for (let i = 0; i < 110; i++) {
      await page.evaluate(() => window.__septalisRecord.state.renderer.cameraRigs.orbitByDelta(0.5, 0));
      await captureFrame();
    }

    // Close Summon Modal -> Jump to Abyssal Reach obsidian volcano -> Demon King Malakor 512px + 3D closeup
    await page.evaluate(() => {
      document.getElementById('summon-modal')?.classList.remove('open');
      const s = window.__septalisRecord.state;
      const ab = s.world.islandsById.get('abyssal');
      // Spawn / ensure Demon King stands near obsidian fortress ridge
      let dk = s.world.characters.find((c) => c.isDemonKing || c.name.includes('Malakor'));
      if (!dk) {
        dk = s.world.addCharacterDirect({
          name: 'Demon King Malakor',
          species: 'DemonKing',
          islandId: 'abyssal',
          x: ab.x,
          y: ab.y + 20,
          alignment: 'harmful',
          role: 'Ruler',
          thought: 'Let the summoned heroes test their strength against Abyssal Reach...'
        });
        if (dk) dk.isDemonKing = true;
      }
      const rig = s.renderer.cameraRigs;
      rig.panGoalX = null;
      rig.panGoalZ = null;
      rig.focusX = dk ? dk.x : ab.x;
      rig.focusZ = dk ? dk.y : ab.y;
      rig.distance = 62;
      rig.targetDistance = 62;
      rig.godPitch = 0.34;
      s.renderer.selectedId = null;
      s.ui.update(performance.now(), true);
    });
    await setSunSlider(0.76);
    await setCaption({
      tag: 'Final Adversary · Abyssal Reach',
      text: 'Confront Demon King Malakor across escalating story chapters & boss cut-ins',
      captionOpacity: 1
    });
    for (let i = 0; i < 55; i++) {
      await page.evaluate(() => window.__septalisRecord.state.renderer.cameraRigs.orbitByDelta(0.85, 0));
      await captureFrame();
    }
    await page.evaluate(() => document.getElementById('god-demon-cutin')?.click());
    for (let i = 0; i < 75; i++) {
      await captureFrame();
    }
    await page.evaluate(() => {
      document.getElementById('btn-game-modal-close')?.click();
      const s = window.__septalisRecord.state;
      s.renderer.selectedId = null;
    });
    stats.shotsCaptured.push('0:57-1:05 Concordia Summoning Ritual & Demon King Malakor close-up/512px cut-in');

    // =========================================================================
    // SHOT 9 (1:05.0 - 1:10.0, frames 1950..2099): End Card (Total = 2100 frames = 70.0s)
    // =========================================================================
    console.log('[record] Shot 9: End card over sunset Concordia...');
    await setSunSlider(0.62);
    await page.evaluate(() => {
      const s = window.__septalisRecord.state;
      const conc = s.world.islandsById.get('concordia');
      const rig = s.renderer.cameraRigs;
      rig.focusX = conc.x;
      rig.focusZ = conc.y;
      rig.distance = 220;
      rig.targetDistance = 220;
      rig.godPitch = 0.48;
    });
    for (let i = 0; i < 150; i++) {
      const endAlpha = Math.min(1, i / 18);
      await setCaption({ tag: '', text: '', captionOpacity: 0, endOpacity: endAlpha });
      await page.evaluate(() => window.__septalisRecord.state.renderer.cameraRigs.orbitByDelta(0.45, 0));
      await captureFrame();
    }
    stats.shotsCaptured.push('1:05-1:10 End card with title, play CTA & GitHub Pages URL');

    // Remove temporary injected DOM overlay cleanly
    await page.evaluate(() => document.getElementById('septalis-rec-overlay')?.remove());

    const wallSec = (performance.now() - tStart) / 1000;
    console.log(`[record] Captured ${frameIdx} frames in ${wallSec.toFixed(1)}s (${(frameIdx / wallSec).toFixed(2)} capture fps).`);

    if (pageErrors.length) {
      console.warn('[record] Page errors observed:', pageErrors);
    }

    await context.close();
    await browser.close();
    browser = null;

    // =========================================================================
    // FFMPEG ENCODING: demo.mp4, hero.gif, trailer-thumb.jpg
    // =========================================================================
    const rawMp4 = path.join(__dirname, 'demo_raw.mp4');
    const outMp4 = path.join(ASSETS_DIR, 'demo.mp4');
    const outGif = path.join(ASSETS_DIR, 'hero.gif');
    const outThumb = path.join(ASSETS_DIR, 'trailer-thumb.jpg');

    const totalSec = frameIdx / FPS;
    const fadeOutSt = (totalSec - 0.5).toFixed(2);
    const vf = `scale=${WIDTH}:${HEIGHT}:flags=lanczos,fade=t=in:st=0:d=0.5,fade=t=out:st=${fadeOutSt}:d=0.5`;

    console.log('[record] Encoding demo.mp4 (H.264 1080p 30fps)...');
    const baseArgs = [
      '-y',
      '-framerate', String(FPS),
      '-i', path.join(FRAMES_DIR, '%05d.jpg')
    ];

    if (fs.existsSync(MUSIC_PATH)) {
      console.log('[record] Mixing optional background track music.mp3 at -18dB...');
      const afOut = Math.max(0, totalSec - 3.0).toFixed(2);
      execFileSync(ffmpegBin, [
        ...baseArgs,
        '-i', MUSIC_PATH,
        '-filter_complex', `[0:v]${vf}[v];[1:a]volume=-18dB,afade=t=out:st=${afOut}:d=3[a]`,
        '-map', '[v]', '-map', '[a]',
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '22', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart',
        outMp4
      ], { stdio: 'inherit' });
    } else {
      execFileSync(ffmpegBin, [
        ...baseArgs,
        '-vf', vf,
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '22', '-pix_fmt', 'yuv420p',
        '-an', '-movflags', '+faststart',
        rawMp4
      ], { stdio: 'inherit' });
      fs.copyFileSync(rawMp4, outMp4);
      fs.rmSync(rawMp4, { force: true });
    }

    const mp4Bytes = fs.statSync(outMp4).size;
    console.log(`[record] demo.mp4 size: ${(mp4Bytes / (1024 * 1024)).toFixed(2)} MB`);
    if (mp4Bytes > 58 * 1024 * 1024) {
      console.log('[record] Re-encoding demo.mp4 with CRF 25 to ensure < 60 MB...');
      execFileSync(ffmpegBin, [
        '-y', '-i', outMp4,
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '25', '-pix_fmt', 'yuv420p',
        '-c:a', 'copy', '-movflags', '+faststart',
        rawMp4
      ], { stdio: 'inherit' });
      fs.renameSync(rawMp4, outMp4);
    }

    // Highlight GIF (18s from 0:34 -> 0:52: Concordia Trading -> Action Combat -> Resonance -> Wyvern Raid)
    console.log('[record] Generating highlight hero.gif (800px wide, < 10 MB)...');
    execFileSync(ffmpegBin, [
      '-y', '-ss', '34', '-t', '18', '-i', outMp4,
      '-vf', 'fps=12,scale=800:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=192:stats_mode=diff[p];[s1][p]paletteuse=dither=none',
      '-loop', '0',
      outGif
    ], { stdio: 'inherit' });
    let gifMb = fs.statSync(outGif).size / (1024 * 1024);
    if (gifMb > 9.5) {
      console.log(`[record] hero.gif was ${gifMb.toFixed(2)} MB; compacting cleanly under 10 MB...`);
      execFileSync(ffmpegBin, [
        '-y', '-ss', '35.5', '-t', '15.5', '-i', outMp4,
        '-vf', 'fps=10,scale=800:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=96:stats_mode=diff[p];[s1][p]paletteuse=dither=none',
        '-loop', '0',
        outGif
      ], { stdio: 'inherit' });
      gifMb = fs.statSync(outGif).size / (1024 * 1024);
    }
    console.log(`[record] hero.gif size: ${gifMb.toFixed(2)} MB`);

    // Trailer thumbnail (1280x720) from striking Resonance / Combat moment (~0:48.67)
    console.log('[record] Extracting trailer-thumb.jpg (1280x720)...');
    execFileSync(ffmpegBin, [
      '-y', '-ss', '48.67', '-i', outMp4,
      '-vframes', '1', '-update', '1', '-vf', 'scale=1280:720:flags=lanczos',
      '-q:v', '3',
      outThumb
    ], { stdio: 'inherit' });

    if (ffprobeBin) {
      const probe = execFileSync(ffprobeBin, [
        '-v', 'error', '-show_entries', 'format=duration,size:stream=width,height,r_frame_rate,codec_name',
        '-of', 'default=noprint_wrappers=1', outMp4
      ], { encoding: 'utf8' });
      console.log('[record] ffprobe demo.mp4:\n' + probe.trim());
    }

    const shotMetadata = {
      fps: FPS,
      width: WIDTH,
      height: HEIGHT,
      totalFrames: frameIdx,
      durationSec: +totalSec.toFixed(2),
      fadeInSec: 0.5,
      fadeOutSec: 0.5,
      shots: [
        { id: 'shot_01_sunrise', title: 'Title Screen & Dawn Over Septalis', start: 0, end: 5, duration: 5 },
        { id: 'shot_02_flyover', title: 'Nine-Island Archipelago Flyover', start: 5, end: 15, duration: 10 },
        { id: 'shot_03_daynight', title: 'Day to Dusk to Night Timelapse', start: 15, end: 25, duration: 10 },
        { id: 'shot_04_inspector', title: 'Character Inspector & 3rd-Person Follow', start: 25, end: 33, duration: 8 },
        { id: 'shot_05_concordia', title: 'Concordia Market & Guild Hall Trading', start: 33, end: 40, duration: 7 },
        { id: 'shot_06_combat', title: 'Player Mode Combat, Skills & Resonance', start: 40, end: 50, duration: 10 },
        { id: 'shot_07_incursion', title: 'Wyvern Raid Incursion at Valoria', start: 50, end: 57, duration: 7 },
        { id: 'shot_08_summoning_dk', title: 'Summoning Ritual & Demon King Malakor', start: 57, end: 65, duration: 8 },
        { id: 'shot_09_endcard', title: 'End Card', start: 65, end: +totalSec.toFixed(2), duration: +(totalSec - 65).toFixed(2) }
      ]
    };
    fs.writeFileSync(path.join(__dirname, 'shots.json'), JSON.stringify(shotMetadata, null, 2));

    console.log('\n[record] Summary:', JSON.stringify({
      ...stats,
      demoMp4Mb: +(fs.statSync(outMp4).size / (1024 * 1024)).toFixed(2),
      heroGifMb: +(fs.statSync(outGif).size / (1024 * 1024)).toFixed(2),
      thumbKb: +(fs.statSync(outThumb).size / 1024).toFixed(1),
      durationSec: +totalSec.toFixed(2),
      totalFrames: frameIdx
    }, null, 2));
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (serverProc) serverProc.kill();
  }
}

main().catch((err) => {
  console.error('[record] Fatal error:', err);
  process.exit(1);
});
