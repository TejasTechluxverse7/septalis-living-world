// Studio-Ghibli / Anime Canvas 2D Renderer:
// Progressive Bake, Anime Ocean + Foam + Sparkles, Parallax Tinted Clouds, God Rays,
// 3-Step Lighting Mood + Night Bloom, 4-Tier Character LODs + Live 3rd-Person Vector Hero

import { ISLAND_PALETTES, SEA_ROUTES, SPECIES, WORLD_H, WORLD_W } from './data.js';
import { FAMILIARS } from './data/items.js';
import { celPalette } from './FaceRig.js';
import { SpriteFactory } from './SpriteFactory.js';
import { generateCharacterRecipe } from './art/CharacterRecipe.js';
import { drawLiveHeroPaperDoll } from './art/PaperDoll.js';
import { WORLD_VISTAS, bakeOrnateSunFiligree, bakeVolumetricCloud } from './art/WorldArt.js';

function createOffscreen(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(w, h);
  }
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

const SHADOW_ALPHA_LUT = Array.from({ length: 16 }, (_, i) => +(0.14 + (i / 15) * 0.24).toFixed(2));
const HAZE_STYLES = Array.from({ length: 10 }, (_, i) => `rgba(88, 158, 214, ${(0.04 + (i / 9) * 0.22).toFixed(2)})`);
const LAVA_STYLES = Array.from({ length: 8 }, (_, i) => `rgba(251, 146, 60, ${(0.12 + (i / 7) * 0.26).toFixed(2)})`);
const OCEAN_COLORS_32 = Array.from({ length: 32 }, (_, i) => {
  const t = i / 31;
  const r = Math.round(14 + (29 - 14) * t);
  const g = Math.round(28 + (108 - 28) * t);
  const b = Math.round(66 + (153 - 66) * t);
  return `rgb(${r},${g},${b})`;
});
const SORT_BUCKET_COUNT = 64;

export class Renderer {
  constructor(canvas, world, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.world = world;

    this.cam = {
      x: 3000,
      y: 2000,
      zoom: 0.72,
      targetZoom: 0.72,
      vx: 0,
      vy: 0,
      panGoalX: null,
      panGoalY: null,
      panGoalZoom: null
    };

    this.selectedId = null;
    this.followId = null;
    this.animTime = 0;

    // Performance & Quality Auto-Scaler (Ladder Level 4 -> 3 -> 2 -> 1)
    this.qualityMode = 'auto'; // 'auto' | 'low' | 'medium' | 'high'
    this.effectiveQuality = 'high'; // 'high' | 'medium' | 'low'
    this.qualityLevel = 4;
    this.renderScale = 1.0;
    this.fps = 60;
    this._frameSamples = new Float32Array(60);
    this._frameCursor = 0;
    this._frameSum = 0;
    this._framesMeasured = 0;
    this._overBudgetSec = 0;
    this._underBudgetSec = 0;
    this._scaleOverSec = 0;
    this._scaleUnderSec = 0;
    this._unfocusedAccum = 0;
    this._lastQualityCheck = 0;

    this.width = 1280;
    this.height = 720;
    this.dpr = 1;

    // Baked caches (capped shared atlas < 40 MB with 60s LRU expiry)
    this.spriteFactory = new SpriteFactory(64);
    this._lastPruneAt = 0;
    this.wavePattern = null;
    this.glowSprites = new Map();
    this.boatSprites = {};
    this.cloudVariants = []; // { day, dusk, night, x, y, speed, scale, layer }
    this.sunFiligreeSprite = null;
    this.currentVistaId = null;
    this.stars = [];
    this.waterGlints = []; // 80 pooled ocean highlight sparkles
    this.ambientLife = []; // 54 pooled seagulls, butterflies, petals, dandelion seeds

    this.oceanShadeGrad = null;
    this._oceanCache = null;
    this._oceanCacheCtx = null;
    this._oceanCacheW = 0;
    this._oceanCacheH = 0;
    this._oceanCacheBucket = -1;
    this.sunReflSprite = null;
    this.sunCoronaSprite = null;
    this.vignetteCanvas = null;

    // Zero-allocation sort & spatial scratch buffers
    this._sortBuckets = Array.from({ length: SORT_BUCKET_COUNT }, () => []);
    this._visPool = Array.from({ length: 460 }, () => ({ kind: 0, y: 0, ref: null }));
    this._visPoolCount = 0;
    this._charQueryBuf = [];
    this._topClosePool = Array.from({ length: 10 }, () => ({ id: -1, d2: Infinity }));
    this._topCloseIds = new Set();
    this._topNamePool = Array.from({ length: 15 }, () => ({ id: -1, d2: Infinity }));
    this._topNameIds = new Set();
    this._closeShadowQueue = [];
    this._labelCache = new Map();
    this._dmgCache = new Map();
    this._islandLabelCache = new Map();

    // Progressive bake queue: 9 islands + 1 world/ocean/cloud step + 1 initial sprite batch
    this._bakeStepIdx = 0;
    this._totalBakeSteps = this.world.islands.length + 2;
    this.bakeReady = false;

    this._initPools();
    this.resize();

    if (options.syncBake) {
      this.bakeAllSync();
    }
  }

  _initPools() {
    // 80 pooled ocean highlight stars
    for (let i = 0; i < 80; i++) {
      this.waterGlints.push({
        nx: ((i * 2311 + 17) % 1000) / 1000,
        ny: ((i * 4129 + 83) % 1000) / 1000,
        phase: i * 0.63,
        speed: 1.6 + (i % 5) * 0.45
      });
    }

    // 90 night sky/ocean stars
    for (let i = 0; i < 90; i++) {
      this.stars.push({
        nx: ((i * 1973 + 53) % 1000) / 1000,
        ny: ((i * 3571 + 19) % 1000) / 1000,
        size: i % 4 === 0 ? 3.2 : 1.8,
        phase: i * 0.7
      });
    }

    // 54 pooled ambient life entities (seagulls over ocean + petals/butterflies/seeds on islands)
    for (let i = 0; i < 14; i++) {
      this.ambientLife.push({
        kind: 'seagull',
        x: (i * 430 + 200) % WORLD_W,
        y: (i * 290 + 180) % WORLD_H,
        vx: (i % 2 === 0 ? 1 : -1) * (18 + (i % 4) * 5),
        vy: ((i % 3) - 1) * 6,
        phase: i * 0.9,
        islandId: null
      });
    }

    const petalIsles = ['sylvanis', 'feybloom', 'valoria', 'concordia', 'wildwood'];
    for (let i = 0; i < 40; i++) {
      const islId = petalIsles[i % petalIsles.length];
      const isl = this.world.islandsById.get(islId);
      const kind =
        islId === 'valoria'
          ? i % 2 === 0 ? 'seed' : 'butterfly'
          : islId === 'sylvanis' || islId === 'feybloom'
          ? 'petal'
          : 'butterfly';
      this.ambientLife.push({
        kind,
        islandId: islId,
        x: isl.x + (((i * 97) % 300) - 150),
        y: isl.y + (((i * 131) % 240) - 120),
        vx: ((i % 5) - 2) * 5,
        vy: kind === 'petal' || kind === 'seed' ? 4 + (i % 3) * 2 : ((i % 3) - 1) * 6,
        phase: i * 0.77,
        color:
          islId === 'feybloom'
            ? '#f9a8d4'
            : islId === 'sylvanis'
            ? '#fbcfe8'
            : kind === 'seed'
            ? '#fef9c3'
            : i % 2 === 0 ? '#fde047' : '#7dd3fc'
      });
    }
  }

  get bakeProgress() {
    return this._bakeStepIdx / this._totalBakeSteps;
  }

  // Spread bake work cleanly across frames (one island or asset batch per step)
  stepBake() {
    if (this.bakeReady) return true;
    const step = this._bakeStepIdx;

    if (step < this.world.islands.length) {
      const isl = this.world.islands[step];
      const q = this.effectiveQuality;
      isl.bake(createOffscreen, { quality: q });
      this._bakeStepIdx++;
      return false;
    }

    if (step === this.world.islands.length) {
      this._bakeOceanAndSkyAssets();
      this._bakeStepIdx++;
      return false;
    }

    // Step 10: Pre-bake a starter batch of unique character appearances (remaining bake lazily)
    const seen = new Set();
    let count = 0;
    for (let i = 0; i < this.world.characters.length && count < 28; i++) {
      const c = this.world.characters[i];
      const rec = generateCharacterRecipe(c, this.world);
      if (!seen.has(rec.key)) {
        seen.add(rec.key);
        this.spriteFactory.ensureMidEntry(c, this.world);
        count++;
      }
    }
    this._bakeStepIdx++;
    this.bakeReady = true;
    return true;
  }

  bakeAllSync() {
    while (!this.stepBake()) {
      // run all steps synchronously (useful for headless tests)
    }
  }

  _bakeOceanAndSkyAssets() {
    // 1. Anime curved white "wave comma" tileable pattern (256x256)
    const waveC = createOffscreen(256, 256);
    const wctx = waveC.getContext('2d');
    wctx.strokeStyle = 'rgba(245, 252, 255, 0.24)';
    wctx.lineWidth = 2.0;
    wctx.lineCap = 'round';
    for (let y = 18; y < 256; y += 32) {
      for (let x = 10; x < 256; x += 64) {
        const ox = y % 64 === 18 ? 0 : 28;
        const wx = (x + ox) % 256;
        wctx.beginPath();
        wctx.moveTo(wx, y);
        wctx.quadraticCurveTo(wx + 14, y - 6, wx + 28, y + 1);
        wctx.stroke();
        // Tiny trailing comma dot
        wctx.fillStyle = 'rgba(245, 252, 255, 0.22)';
        wctx.beginPath();
        wctx.arc((wx + 34) % 256, y + 1.5, 1.3, 0, Math.PI * 2);
        wctx.fill();
      }
    }
    this.wavePattern = this.ctx.createPattern(waveC, 'repeat');

    // 2. Pre-render soft bloom glow sprites
    const lightColors = new Set([
      '#ffe8a3', '#ffd97d', '#ffe08a', '#ffb347', '#7af5d0', '#ff7033',
      '#ffc86b', '#f48cff', '#5eead4', '#f0abfc', '#ff7b29', '#fbbf24',
      '#ff9f43', '#fef08a', '#67e8f9', '#ff4818'
    ]);
    for (const hex of lightColors) {
      this.glowSprites.set(hex, this._bakeGlowSprite(hex));
    }
    this.sunCoronaSprite = this._bakeGlowSprite('#fde68a');
    this.sunFiligreeSprite = bakeOrnateSunFiligree(createOffscreen);

    // Sun water reflection column
    const reflC = createOffscreen(128, 8);
    const rctx = reflC.getContext('2d');
    const rg = rctx.createLinearGradient(0, 0, 128, 0);
    rg.addColorStop(0, 'rgba(255, 218, 138, 0)');
    rg.addColorStop(0.5, 'rgba(255, 232, 175, 1)');
    rg.addColorStop(1, 'rgba(255, 218, 138, 0)');
    rctx.fillStyle = rg;
    rctx.fillRect(0, 0, 128, 8);
    this.sunReflSprite = reflC;

    // 3. Cel-shaded Anime Boats
    this.boatSprites.merchant = this._bakeBoat('#8c5932', '#fffbf0', '#e08b2d', false);
    this.boatSprites.passenger = this._bakeBoat('#6b472b', '#eaf7ff', '#3c8ac7', false);
    this.boatSprites.abyssal = this._bakeBoat('#302028', '#8c2734', '#f2573c', true);

    // 4. 8 Pre-baked Volumetric Cumulus Clouds (0.7x resolution, scaled at draw time to save ~3.9 MB)
    this.cloudVariants = [];
    for (let i = 0; i < 8; i++) {
      const dayC = bakeVolumetricCloud(createOffscreen, i, 'day');
      const duskC = bakeVolumetricCloud(createOffscreen, i, 'dusk');
      const nightC = bakeVolumetricCloud(createOffscreen, i, 'night');

      const layer = i % 2; // 2 parallax speeds
      this.cloudVariants.push({
        day: dayC,
        dusk: duskC,
        night: nightC,
        x: (i * 740) % WORLD_W,
        y: 220 + ((i * 430) % (WORLD_H - 440)),
        speed: layer === 0 ? 7 + (i % 3) * 2 : 14 + (i % 3) * 3,
        scale: ((layer === 0 ? 1.15 : 0.88) + (i % 3) * 0.16) / 0.7,
        layer
      });
    }
  }

  _bakeGlowSprite(hex) {
    const size = 128;
    const c = createOffscreen(size, size);
    const ctx = c.getContext('2d');
    const half = size * 0.5;
    const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
    grad.addColorStop(0, hex);
    grad.addColorStop(0.32, hex + '88');
    grad.addColorStop(1, hex + '00');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    return c;
  }

  _bakeBoat(hullColor, sailColor, trimColor, isSpiky) {
    const c = createOffscreen(64, 42);
    const ctx = c.getContext('2d');
    const hullP = celPalette(hullColor);
    const sailP = celPalette(sailColor);
    const trimP = celPalette(trimColor);

    ctx.save();
    ctx.translate(32, 21);

    ctx.fillStyle = 'rgba(18, 22, 48, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = hullP.base;
    ctx.strokeStyle = hullP.outline;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(23, 0);
    ctx.quadraticCurveTo(10, 12, -19, 9);
    ctx.lineTo(-21, -9);
    ctx.quadraticCurveTo(10, -12, 23, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Trim rim highlight
    ctx.strokeStyle = trimP.base;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    if (isSpiky) {
      ctx.fillStyle = '#991b1b';
      ctx.beginPath();
      ctx.moveTo(22, -2.5);
      ctx.lineTo(29, 0);
      ctx.lineTo(22, 2.5);
      ctx.closePath();
      ctx.fill();
    }

    // Cel-shaded billowing sail
    ctx.fillStyle = sailP.base;
    ctx.strokeStyle = sailP.outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(2, -15);
    ctx.quadraticCurveTo(12, 0, 2, 15);
    ctx.lineTo(-4, 11);
    ctx.quadraticCurveTo(3, 0, -4, -11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
    return c;
  }

  resize() {
    const rect = this.canvas.parentElement
      ? this.canvas.parentElement.getBoundingClientRect()
      : { width: window.innerWidth, height: window.innerHeight };
    this.width = Math.max(320, rect.width | 0);
    this.height = Math.max(240, rect.height | 0);

    const maxDpr = this.qualityLevel <= 1 ? 1.0 : 1.25;
    this.dpr = Math.min(window.devicePixelRatio || 1, maxDpr) * this.renderScale;

    this.canvas.width = Math.max(320, Math.round(this.width * this.dpr));
    this.canvas.height = Math.max(240, Math.round(this.height * this.dpr));

    this.oceanShadeGrad = this.ctx.createLinearGradient(0, 0, 0, this.height);
    this.oceanShadeGrad.addColorStop(0, 'rgba(30, 88, 130, 0)');
    this.oceanShadeGrad.addColorStop(1, 'rgba(6, 16, 40, 0.38)');
    this._oceanCacheBucket = -1;

    const vc = createOffscreen(Math.max(128, (this.width * 0.5) | 0), Math.max(128, (this.height * 0.5) | 0));
    const vctx = vc.getContext('2d');
    const vg = vctx.createRadialGradient(
      vc.width * 0.5,
      vc.height * 0.5,
      Math.min(vc.width, vc.height) * 0.34,
      vc.width * 0.5,
      vc.height * 0.5,
      Math.max(vc.width, vc.height) * 0.72
    );
    vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vg.addColorStop(1, 'rgba(10, 12, 32, 0.45)');
    vctx.fillStyle = vg;
    vctx.fillRect(0, 0, vc.width, vc.height);
    this.vignetteCanvas = vc;
  }

  setQualityMode(mode) {
    this.qualityMode = mode || 'auto';
    if (mode === 'low') {
      this.qualityLevel = 1;
      this.effectiveQuality = 'low';
      this.renderScale = 0.75;
    } else if (mode === 'medium') {
      this.qualityLevel = 2;
      this.effectiveQuality = 'medium';
      this.renderScale = 0.85;
    } else {
      this.qualityLevel = 4;
      this.effectiveQuality = 'high';
      this.renderScale = 1.0;
    }
    this.resize();
  }

  setQualityLevel(level) {
    const lv = Math.max(1, Math.min(4, level | 0));
    this.qualityLevel = lv;
    this.effectiveQuality = lv >= 3 ? 'high' : lv === 2 ? 'medium' : 'low';
    this.renderScale = lv === 1 ? 0.75 : lv === 2 ? 0.85 : 1.0;
    if (this.perf) this.perf.qualityLevel = lv;
    this.resize();
  }

  _updateQualityScaler(frameMs, dtSec = 0.016) {
    this._frameSum -= this._frameSamples[this._frameCursor];
    this._frameSamples[this._frameCursor] = frameMs;
    this._frameSum += frameMs;
    this._frameCursor = (this._frameCursor + 1) % 60;
    if (this._framesMeasured < 60) this._framesMeasured++;

    const avgMs = this._frameSum / this._framesMeasured;
    this.fps = Math.min(120, Math.round(1000 / Math.max(1, avgMs)));

    if (this.qualityMode !== 'auto' || this._framesMeasured < 30) return;

    if (avgMs > 20) {
      this._scaleOverSec += dtSec;
      this._scaleUnderSec = 0;
      this._overBudgetSec += dtSec;
      this._underBudgetSec = 0;
      if (this._scaleOverSec > 2.0 && this.renderScale > 0.76) {
        this._scaleOverSec = 0;
        this.renderScale = Math.max(0.75, +(this.renderScale - 0.1).toFixed(2));
        this.resize();
      }
      if (this._overBudgetSec > 3.0) {
        this._overBudgetSec = 0;
        if (this.qualityLevel > 1) {
          this.setQualityLevel(this.qualityLevel - 1);
          this.world.questRunner?.showToast(`Quality Auto-Scaled to Level ${this.qualityLevel}`, '#38bdf8');
        }
      }
    } else if (avgMs < 12) {
      this._scaleUnderSec += dtSec;
      this._scaleOverSec = 0;
      this._underBudgetSec += dtSec;
      this._overBudgetSec = 0;
      if (this._scaleUnderSec > 8.0 && this.renderScale < 1.0) {
        this._scaleUnderSec = 0;
        this.renderScale = Math.min(1.0, +(this.renderScale + 0.1).toFixed(2));
        this.resize();
      }
      if (this._underBudgetSec > 15.0) {
        this._underBudgetSec = 0;
        if (this.qualityLevel < 4) {
          this.setQualityLevel(this.qualityLevel + 1);
          this.world.questRunner?.showToast(`Quality Restored to Level ${this.qualityLevel}`, '#34d399');
        }
      }
    } else {
      this._overBudgetSec = Math.max(0, this._overBudgetSec - dtSec * 0.5);
      this._scaleOverSec = Math.max(0, this._scaleOverSec - dtSec * 0.5);
      this._underBudgetSec = 0;
      this._scaleUnderSec = 0;
    }
  }

  screenToWorld(sx, sy) {
    return {
      x: (sx - this.width * 0.5) / this.cam.zoom + this.cam.x,
      y: (sy - this.height * 0.5) / this.cam.zoom + this.cam.y
    };
  }

  zoomAt(factor, sx, sy) {
    const before = this.screenToWorld(sx, sy);
    this.cam.targetZoom = clamp(this.cam.targetZoom * factor, 0.25, 4.0);
    this.cam.zoom = this.cam.targetZoom;
    if (!this.followId) {
      this.cam.panGoalX = null;
      this.cam.panGoalY = null;
      this.cam.panGoalZoom = null;
      const after = this.screenToWorld(sx, sy);
      this.cam.x += before.x - after.x;
      this.cam.y += before.y - after.y;
      this._clampCam();
    }
  }

  panBy(dxScreen, dyScreen) {
    this.cam.panGoalX = null;
    this.cam.panGoalY = null;
    this.cam.x -= dxScreen / this.cam.zoom;
    this.cam.y -= dyScreen / this.cam.zoom;
    this._clampCam();
  }

  panTo(wx, wy, zoom = null) {
    this.followId = null;
    this.cam.panGoalX = wx;
    this.cam.panGoalY = wy;
    if (zoom !== null) this.cam.panGoalZoom = clamp(zoom, 0.25, 4.0);
  }

  setVista(vistaId) {
    const v = WORLD_VISTAS.find((item) => item.id === vistaId) || WORLD_VISTAS[0];
    if (!v) return null;
    this.currentVistaId = v.id;
    this.panTo(v.x, v.y, v.zoom);
    return v;
  }

  getVistas() {
    return WORLD_VISTAS;
  }

  getMemoryReport() {
    const spr = this.spriteFactory.getMemoryReport();
    let islandBytes = 0;
    for (let i = 0; i < this.world.islands.length; i++) {
      islandBytes += this.world.islands[i].memoryBytes || 0;
    }
    let cloudBytes = 0;
    for (let i = 0; i < this.cloudVariants.length; i++) {
      const cl = this.cloudVariants[i];
      cloudBytes += (cl.day.width * cl.day.height * 4) * 3;
    }
    const islandsMB = +(islandBytes / (1024 * 1024)).toFixed(2);
    const cloudsMB = +(cloudBytes / (1024 * 1024)).toFixed(2);
    return {
      ...spr,
      spriteTotalMB: spr.totalMB,
      islandsMB,
      cloudsMB,
      totalMB: +(spr.totalMB + islandsMB + cloudsMB).toFixed(2)
    };
  }

  getBakedMemoryMB() {
    // Report baked sprite + portrait + atlas memory (and include world in getMemoryReport)
    return this.spriteFactory.getBakedMemoryMB();
  }

  startFollow(charId) {
    this.selectedId = charId;
    this.followId = charId;
    this.cam.panGoalX = null;
    this.cam.panGoalY = null;
    this.cam.targetZoom = Math.max(2.4, Math.min(3.2, this.cam.zoom < 2.2 ? 2.75 : this.cam.zoom));
  }

  stopFollow() {
    this.followId = null;
  }

  pickCharacterAt(sx, sy) {
    const w = this.screenToWorld(sx, sy);
    const hitRadius = Math.max(20, 26 / this.cam.zoom);
    let best = null;
    let bestD2 = hitRadius * hitRadius;
    const chars = this.world.characters;
    for (let i = 0; i < chars.length; i++) {
      const c = chars[i];
      const d2 = (c.x - w.x) ** 2 + (c.y - 16 - w.y) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = c;
      }
    }
    return best;
  }

  _clampCam() {
    this.cam.x = clamp(this.cam.x, -200, WORLD_W + 200);
    this.cam.y = clamp(this.cam.y, -200, WORLD_H + 200);
  }

  _updateCamera(alpha) {
    if (this.followId !== null) {
      const target = this.world.charactersById.get(this.followId);
      if (target) {
        const tx = target.prevX + (target.x - target.prevX) * alpha;
        const ty = target.prevY + (target.y - target.prevY) * alpha;
        this.cam.x += (tx - this.cam.x) * 0.18;
        this.cam.y += (ty - this.cam.y) * 0.18;
        this.cam.zoom += (this.cam.targetZoom - this.cam.zoom) * 0.1;
        this.cam.vx = 0;
        this.cam.vy = 0;
        return;
      } else {
        this.followId = null;
      }
    }

    if (this.cam.panGoalX !== null) {
      this.cam.x += (this.cam.panGoalX - this.cam.x) * 0.12;
      this.cam.y += (this.cam.panGoalY - this.cam.y) * 0.12;
      if (this.cam.panGoalZoom !== null) {
        this.cam.targetZoom = this.cam.panGoalZoom;
        this.cam.zoom += (this.cam.panGoalZoom - this.cam.zoom) * 0.12;
      }
      if (Math.hypot(this.cam.panGoalX - this.cam.x, this.cam.panGoalY - this.cam.y) < 3) {
        this.cam.panGoalX = null;
        this.cam.panGoalY = null;
        this.cam.panGoalZoom = null;
      }
      return;
    }

    if (Math.abs(this.cam.vx) > 0.1 || Math.abs(this.cam.vy) > 0.1) {
      this.cam.x += this.cam.vx / this.cam.zoom;
      this.cam.y += this.cam.vy / this.cam.zoom;
      this.cam.vx *= 0.88;
      this.cam.vy *= 0.88;
      this._clampCam();
    }
    this.cam.zoom += (this.cam.targetZoom - this.cam.zoom) * 0.25;
  }

  draw(frameDtSec, alpha) {
    if (!this.bakeReady) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    if (typeof document !== 'undefined' && document.hasFocus && !document.hasFocus()) {
      this._unfocusedAccum += frameDtSec;
      if (this._unfocusedAccum < 1 / 30) return;
      frameDtSec = this._unfocusedAccum;
      this._unfocusedAccum = 0;
    }

    const t0 = performance.now();
    this.animTime += frameDtSec;
    if (this.animTime - this._lastPruneAt >= 5) {
      this._lastPruneAt = this.animTime;
      this.spriteFactory.pruneUnused(this.animTime, 60);
    }
    this._updateCamera(alpha);

    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    const zoom = this.cam.zoom;
    const sun = this.world.sun;
    const daylight = sun.daylight;
    const night = sun.nightStrength;
    const sunHoriz = -Math.cos(sun.angle);
    const sunScreenX = (W * 0.5 + sunHoriz * (W * 0.38)) | 0;
    const sunScreenY = (78 - Math.sin(sun.angle) * 52) | 0;
    const lv = this.qualityLevel;
    const farZoomCut = lv <= 1 ? 0.9 : 0.6;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const perf = this.world.perf;
    let drawCalls = 0;
    const tOcean0 = t0;

    // 1. Static Cached Ocean Base + Shade Gradient Canvas (re-baked only on resize / daylight bucket change)
    const oceanBucket = Math.min(31, Math.max(0, (daylight * 31) | 0));
    if (!this._oceanCache || this._oceanCacheW !== W || this._oceanCacheH !== H || this._oceanCacheBucket !== oceanBucket) {
      if (!this._oceanCache || this._oceanCacheW !== W || this._oceanCacheH !== H) {
        this._oceanCache = createOffscreen(W, H);
        this._oceanCacheCtx = this._oceanCache.getContext('2d', { alpha: false });
        this._oceanCacheW = W;
        this._oceanCacheH = H;
      }
      const octx = this._oceanCacheCtx;
      octx.fillStyle = OCEAN_COLORS_32[oceanBucket];
      octx.fillRect(0, 0, W, H);
      if (this.oceanShadeGrad) {
        octx.fillStyle = this.oceanShadeGrad;
        octx.fillRect(0, 0, W, H);
      }
      this._oceanCacheBucket = oceanBucket;
    }
    ctx.drawImage(this._oceanCache, 0, 0);
    drawCalls++;

    // 4-point stars at night (simple crisp diamonds on Level >= 2)
    if (night > 0.22 && lv >= 2) {
      ctx.fillStyle = '#fefce8';
      const starCap = lv <= 2 ? 45 : this.stars.length;
      for (let i = 0; i < starCap; i++) {
        const s = this.stars[i];
        const tw = 0.25 + 0.75 * Math.sin(this.animTime * 2.3 + s.phase);
        ctx.globalAlpha = night * 0.45 * tw;
        const sx = (s.nx * W) | 0;
        const sy = (s.ny * H) | 0;
        const sr = s.size | 0;
        ctx.fillRect(sx - sr, sy, sr * 2 + 1, 1);
        ctx.fillRect(sx, sy - sr, 1, sr * 2 + 1);
      }
      ctx.globalAlpha = 1;
      drawCalls++;
    }

    // Ocean highlight sparkles (skipped on L1 Low)
    if (lv >= 2) {
      const glintCount = lv === 2 ? 40 : 80;
      ctx.fillStyle = daylight > 0.35 ? '#f0fdfa' : '#bae6fd';
      for (let i = 0; i < glintCount; i++) {
        const g = this.waterGlints[i];
        const pulse = Math.sin(this.animTime * g.speed + g.phase);
        if (pulse <= 0.2) continue;
        ctx.globalAlpha = (pulse - 0.2) * (0.25 + daylight * 0.42);
        const gx = (g.nx * W) | 0;
        const gy = (g.ny * H) | 0;
        ctx.fillRect(gx - 2, gy, 4, 1);
        ctx.fillRect(gx, gy - 2, 1, 4);
      }
      ctx.globalAlpha = 1;
      drawCalls++;
    }

    // Sun water reflection column
    if (sun.height > -0.15 && this.sunReflSprite) {
      const reflAlpha = clamp((sun.height + 0.15) * 0.30, 0, 0.28);
      const reflW = (72 + (1 - clamp(sun.height, 0, 1)) * 90) | 0;
      ctx.globalAlpha = reflAlpha;
      ctx.drawImage(this.sunReflSprite, sunScreenX - reflW, 90, reflW * 2, H - 90);
      ctx.globalAlpha = 1;
      drawCalls++;
    }

    // World Camera Viewport bounds for culling
    const halfW = (W * 0.5) / zoom;
    const halfH = (H * 0.5) / zoom;
    const viewL = this.cam.x - halfW - 180;
    const viewR = this.cam.x + halfW + 180;
    const viewT = this.cam.y - halfH - 180;
    const viewB = this.cam.y + halfH + 180;

    this.world.cameraFocus.x = this.cam.x;
    this.world.cameraFocus.y = this.cam.y;
    this.world.selectedId = this.selectedId;
    this.world.followId = this.followId;
    this.world.viewBounds.l = viewL;
    this.world.viewBounds.r = viewR;
    this.world.viewBounds.t = viewT;
    this.world.viewBounds.b = viewB;
    const shake = this.world.combat ? this.world.combat.screenShake : 0;
    const sxOff = shake > 0.1 ? (Math.random() - 0.5) * shake * 2 : 0;
    const syOff = shake > 0.1 ? (Math.random() - 0.5) * shake * 2 : 0;

    ctx.save();
    ctx.translate((W * 0.5 + sxOff) | 0, (H * 0.5 + syOff) | 0);
    ctx.scale(zoom, zoom);
    ctx.translate(-this.cam.x, -this.cam.y);

    // 2. Scrolled anime wave comma pattern (L4/L3: 2 layers; L2/L1: 1 layer)
    if (this.wavePattern) {
      const wOff1X = (this.animTime * 15) % 256;
      const wOff1Y = (this.animTime * 8) % 256;
      ctx.save();
      ctx.globalAlpha = 0.28 + daylight * 0.32;
      ctx.fillStyle = this.wavePattern;
      ctx.translate(wOff1X, wOff1Y);
      ctx.fillRect((viewL - wOff1X) | 0, (viewT - wOff1Y) | 0, (viewR - viewL) | 0, (viewB - viewT) | 0);
      ctx.restore();
      drawCalls++;

      if (lv >= 3) {
        const wOff2X = (-this.animTime * 11 + 90) % 256;
        const wOff2Y = (this.animTime * 12 + 40) % 256;
        ctx.save();
        ctx.globalAlpha = 0.16 + daylight * 0.18;
        ctx.fillStyle = this.wavePattern;
        ctx.translate(wOff2X, wOff2Y);
        ctx.fillRect((viewL - wOff2X) | 0, (viewT - wOff2Y) | 0, (viewR - viewL) | 0, (viewB - viewT) | 0);
        ctx.restore();
        drawCalls++;
      }
    }

    // 3. Sea Routes
    this._drawSeaRoutes(ctx);
    drawCalls++;
    const tOcean1 = performance.now();

    // 4. Baked Painterly Islands (256px mip when zoomed out < 0.6) + Animated Props
    const tIslands0 = tOcean1;
    let bldMs = 0;
    const shadowVec = sun.getShadowVector();
    const useMip = zoom < 0.6;
    for (let i = 0; i < this.world.islands.length; i++) {
      const isl = this.world.islands[i];
      const pad = isl.canvasHalf + 45;
      if (isl.x + pad < viewL || isl.x - pad > viewR || isl.y + pad < viewT || isl.y - pad > viewB) {
        continue;
      }

      if (lv >= 3) {
        this._drawPulsingFoam(ctx, isl);
        drawCalls++;
      }

      const islImg = useMip && isl.mipCanvas ? isl.mipCanvas : isl.canvas;
      if (islImg) {
        ctx.drawImage(
          islImg,
          (isl.x - isl.canvasHalf) | 0,
          (isl.y - isl.canvasHalf) | 0,
          isl.canvasSize,
          isl.canvasSize
        );
        drawCalls++;
      }
      const tb0 = performance.now();
      this._drawIslandAnimatedProps(ctx, isl, night);
      this._drawKingdomAndGuildDecor(ctx, isl);
      bldMs += performance.now() - tb0;
      drawCalls += 2;

      const camDist = Math.hypot(isl.x - this.cam.x, isl.y - this.cam.y);
      if (lv >= 2 && (zoom < 0.62 || camDist > 1650)) {
        const hazeA = clamp((camDist - 1200) / 2400 + (zoom < 0.55 ? 0.14 : 0), 0.04, 0.26);
        const hIdx = Math.min(9, Math.max(0, ((hazeA - 0.04) / 0.22 * 9) | 0));
        ctx.fillStyle = HAZE_STYLES[hIdx];
        ctx.beginPath();
        ctx.arc(isl.x, isl.y, isl.radius * 1.05, 0, Math.PI * 2);
        ctx.fill();
        drawCalls++;
      }
    }

    const tIslands1 = performance.now();

    // Monster Camps & Summoning Circle (culled)
    const tb1 = tIslands1;
    this._drawCampsAndSummon(ctx, viewL, viewR, viewT, viewB);
    this._drawQuestAndNodes(ctx, viewL, viewR, viewT, viewB);
    bldMs += performance.now() - tb1;

    // 5. Spatial Grid Cull + Preallocated Bucket Sort by Y (Zero Array.sort Closures, Zero Object Literals!)
    const tEnt0 = performance.now();
    for (let b = 0; b < SORT_BUCKET_COUNT; b++) {
      this._sortBuckets[b].length = 0;
    }
    this._visPoolCount = 0;
    this._topCloseIds.clear();
    this._topNameIds.clear();
    this._closeShadowQueue.length = 0;

    const topClose = this._topClosePool;
    const topName = this._topNamePool;
    for (let i = 0; i < 10; i++) { topClose[i].id = -1; topClose[i].d2 = Infinity; }
    for (let i = 0; i < 15; i++) { topName[i].id = -1; topName[i].d2 = Infinity; }

    const spanY = Math.max(1, viewB - viewT);
    const pushBucket = (kind, y, ref) => {
      let slot = this._visPool[this._visPoolCount];
      if (!slot) {
        slot = { kind: 0, y: 0, ref: null };
        this._visPool.push(slot);
      }
      this._visPoolCount++;
      slot.kind = kind;
      slot.y = y;
      slot.ref = ref;
      let bIdx = (((y - viewT) / spanY) * (SORT_BUCKET_COUNT - 1)) | 0;
      if (bIdx < 0) bIdx = 0;
      else if (bIdx >= SORT_BUCKET_COUNT) bIdx = SORT_BUCKET_COUNT - 1;
      this._sortBuckets[bIdx].push(slot);
    };

    const boats = this.world.boats;
    for (let i = 0; i < boats.length; i++) {
      const b = boats[i];
      if (b.x < viewL || b.x > viewR || b.y < viewT || b.y > viewB) continue;
      pushBucket(0, b.y, b);
    }

    // SpatialHash query when zoomed in, or direct array when showing whole map
    const useSpatial = this.world.spatialHash && (viewR - viewL) < 2600;
    const chars = useSpatial
      ? this.world.spatialHash.queryBox(viewL, viewT, viewR, viewB, this._charQueryBuf)
      : this.world.characters;

    let visCharCount = 0;
    const allowClose = lv >= 2 && zoom > 1.55;
    const allowShadow = lv >= 2 && zoom >= 1.35;
    const showNameplates = (lv >= 2 && zoom > 1.35) || this.selectedId !== null;
    const camX = this.cam.x;
    const camY = this.cam.y;

    for (let i = 0; i < chars.length; i++) {
      const c = chars[i];
      if (c.state === 'Sailing') continue;
      if (c.x < viewL || c.x > viewR || c.y < viewT || c.y > viewB) continue;
      pushBucket(1, c.y, c);
      visCharCount++;

      const dx = c.x - camX;
      const dy = c.y - camY;
      const d2 = dx * dx + dy * dy;

      // Track strictly top 3 closest characters for 192px Close tier (matches maxCloseVariants=3 budget, zero thrashing!)
      if (allowClose && c.id !== this.followId) {
        const effD2 = c.id === this.selectedId ? -1 : d2;
        if (effD2 < topClose[2].d2) {
          topClose[2].id = c.id;
          topClose[2].d2 = effD2;
          for (let k = 2; k > 0 && topClose[k].d2 < topClose[k - 1].d2; k--) {
            const tmp = topClose[k]; topClose[k] = topClose[k - 1]; topClose[k - 1] = tmp;
          }
        }
      }

      // Track up to 15 nameplates (selected, party, closest nearby)
      if (showNameplates && (lv > 1 || c.id === this.selectedId)) {
        const nameScore = c.id === this.selectedId ? -2 : c.inParty ? -1 : d2;
        if (nameScore < topName[14].d2) {
          topName[14].id = c.id;
          topName[14].d2 = nameScore;
          for (let k = 14; k > 0 && topName[k].d2 < topName[k - 1].d2; k--) {
            const tmp = topName[k]; topName[k] = topName[k - 1]; topName[k - 1] = tmp;
          }
        }
      }
    }

    // Populate fast lookup Sets cleanly
    for (let i = 0; i < 3 && topClose[i].id !== -1; i++) {
      this._topCloseIds.add(topClose[i].id);
    }
    for (let i = 0; i < 15 && topName[i].id !== -1; i++) {
      this._topNameIds.add(topName[i].id);
    }

    if (this.world.monsters) {
      const monsters = this.world.monsters.monsters;
      for (let i = 0; i < monsters.length; i++) {
        const m = monsters[i];
        if (m.hp <= 0) continue;
        if (m.x < viewL || m.x > viewR || m.y < viewT || m.y > viewB) continue;
        pushBucket(2, m.y, m);
      }
    }

    // Fast in-bucket insertion sort + draw!
    let monMs = 0;
    let charMs = 0;

    // Optional single-batch contact shadow pass for close zoom (zero per-character save/restore!)
    if (allowShadow && this.spriteFactory.contactShadow) {
      const lutIdx = Math.min(15, Math.max(0, ((sun.height + 0.3) * 12) | 0));
      ctx.globalAlpha = SHADOW_ALPHA_LUT[lutIdx];
      const shImg = this.spriteFactory.contactShadow;
      const shDx = shadowVec.dx * 2.5 - 12;
      const shDy = shadowVec.dy * 1.2 - 6;
      for (let i = 0; i < chars.length; i++) {
        const c = chars[i];
        if (c.state === 'Sailing' || c.id === this.followId) continue;
        if (c.x < viewL || c.x > viewR || c.y < viewT || c.y > viewB) continue;
        const cx = (c.prevX + (c.x - c.prevX) * alpha + shDx) | 0;
        const cy = (c.prevY + (c.y - c.prevY) * alpha + shDy) | 0;
        ctx.drawImage(shImg, cx, cy, 24, 12);
      }
      ctx.globalAlpha = 1;
      drawCalls++;
    }

    const isFarLod = zoom < farZoomCut;
    if (isFarLod) ctx.imageSmoothingEnabled = false;

    for (let b = 0; b < SORT_BUCKET_COUNT; b++) {
      const bucket = this._sortBuckets[b];
      const bLen = bucket.length;
      if (bLen === 0) continue;
      if (bLen > 1) {
        for (let i = 1; i < bLen; i++) {
          const cur = bucket[i];
          const cy = cur.y;
          let j = i - 1;
          while (j >= 0 && bucket[j].y > cy) {
            bucket[j + 1] = bucket[j];
            j--;
          }
          bucket[j + 1] = cur;
        }
      }
      for (let i = 0; i < bLen; i++) {
        const item = bucket[i];
        if (item.kind === 0) {
          this._drawBoat(ctx, item.ref);
          drawCalls++;
        } else if (item.kind === 2) {
          const tm0 = performance.now();
          this._drawMonster(ctx, item.ref, alpha, zoom, sunHoriz);
          monMs += performance.now() - tm0;
          drawCalls += 2;
        } else {
          const tc0 = performance.now();
          this._drawCharacter(ctx, item.ref, alpha, zoom, sunHoriz, sun.height, isFarLod);
          charMs += performance.now() - tc0;
          drawCalls += isFarLod ? 1 : 2;
        }
      }
    }
    if (isFarLod) ctx.imageSmoothingEnabled = true;

    const sortOverheadMs = Math.max(0, (performance.now() - tEnt0) - monMs - charMs);
    charMs += sortOverheadMs;

    this._drawHeroOverlayRings(ctx);
    this._drawFamiliar(ctx);

    const tPart0 = performance.now();
    this._drawCombatFX(ctx, viewL, viewR, viewT, viewB);
    this._drawParticles(ctx, viewL, viewR, viewT, viewB);
    if (lv >= 2) {
      this._updateAndDrawAmbientLife(ctx, frameDtSec, viewL, viewR, viewT, viewB);
    }
    this._drawAnimeClouds(ctx, frameDtSec, viewL, viewR, viewT, viewB, sun, daylight, night);
    const partMs = performance.now() - tPart0;

    if (zoom < 1.55) {
      this._drawIslandLabels(ctx, viewL, viewR, viewT, viewB, zoom);
      drawCalls += 9;
    }

    ctx.restore(); // End World Camera Transform

    // 9. Lighting Mood: cached 1/60-day multiply rect + capped lights (max 60, >= 6px on screen) + sun + vignette
    const tLight0 = performance.now();
    const tint = sun.getAmbientTint();
    if (tint.a > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = tint.css;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      drawCalls++;
    }

    if (lv >= 3 && tint.warmAlpha > 0.02 && tint.warmCss) {
      ctx.save();
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = tint.warmCss;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      drawCalls++;
    }

    this._drawWorldLights(ctx, W, H, zoom, viewL, viewR, viewT, viewB, night);
    this._drawCelestialSunAndGodRays(ctx, W, H, sun, sunScreenX, sunScreenY);

    if (this.vignetteCanvas) {
      ctx.globalAlpha = this.followId !== null ? 0.95 : 0.42;
      ctx.drawImage(this.vignetteCanvas, 0, 0, W, H);
      ctx.globalAlpha = 1;
      drawCalls++;
    }

    const flashAlpha = Math.max(
      this.world.combat ? this.world.combat.impactFlash * 3.2 : 0,
      this.world.cinematic ? this.world.cinematic.lightningAlpha * 0.5 : 0
    );
    if (flashAlpha > 0.02) {
      ctx.globalAlpha = Math.min(0.65, flashAlpha);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }

    if (this.world.hero && this.world.hero.speedLinesTimer > 0 && lv >= 2) {
      this._drawSpeedLines(ctx, W, H);
    }

    this._drawQuestEdgeArrow(ctx, W, H);

    const blackFade = Math.max(
      this.world.hero ? this.world.hero.koRespawnFade : 0,
      this.world.cinematic ? (this.world.cinematic.fadeBlackAlpha || 0) : 0
    );
    if (blackFade > 0.02) {
      ctx.globalAlpha = Math.min(0.98, blackFade);
      ctx.fillStyle = '#060916';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }

    ctx.restore(); // End DPR transform
    const tEnd = performance.now();
    const frameMs = tEnd - t0;
    if (perf) {
      perf.renderMs = +frameMs.toFixed(2);
      perf.drawCalls = drawCalls;
      perf.visibleCharacters = visCharCount;
      perf.qualityLevel = this.qualityLevel;
      perf.sections.ocean = +Math.max(0, tOcean1 - tOcean0).toFixed(2);
      perf.sections.islands = +Math.max(0, (tIslands1 - tIslands0) - bldMs).toFixed(2);
      perf.sections.buildings = +bldMs.toFixed(2);
      perf.sections.characters = +charMs.toFixed(2);
      perf.sections.monsters = +monMs.toFixed(2);
      perf.sections.particles = +partMs.toFixed(2);
      perf.sections.lighting = +Math.max(0, tEnd - tLight0).toFixed(2);
    }
    this._updateQualityScaler(Math.max(frameDtSec * 1000, frameMs), frameDtSec);
  }

  _drawPulsingFoam(ctx, isl) {
    const pulse = 1.045 + Math.sin(this.animTime * 2.1 + isl.seed) * 0.018;
    const steps = 42;
    const pal = ISLAND_PALETTES[isl.id] || ISLAND_PALETTES.valoria;
    ctx.save();
    ctx.strokeStyle = pal.foam;
    ctx.lineWidth = 3.2;
    ctx.globalAlpha = 0.42 + Math.sin(this.animTime * 2.1 + isl.seed) * 0.16;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const th = (i / steps) * Math.PI * 2;
      const r = isl.getRadiusAt(th) * pulse;
      const px = isl.x + Math.cos(th) * r;
      const py = isl.y + Math.sin(th) * r + 2;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  _drawSeaRoutes(ctx) {
    ctx.save();
    ctx.strokeStyle = 'rgba(240, 249, 255, 0.18)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 12]);
    for (let i = 0; i < SEA_ROUTES.length; i++) {
      const r = SEA_ROUTES[i];
      const islA = this.world.islandsById.get(r.a);
      const islB = this.world.islandsById.get(r.b);
      const dockA = islA.docks.find((d) => d.id === r.dockA) || islA.docks[0];
      const dockB = islB.docks.find((d) => d.id === r.dockB) || islB.docks[0];
      ctx.beginPath();
      ctx.moveTo(dockA.moorX, dockA.moorY);
      for (const [wx, wy] of r.waypoints) {
        ctx.lineTo(wx, wy);
      }
      ctx.lineTo(dockB.moorX, dockB.moorY);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawIslandAnimatedProps(ctx, isl, night) {
    const props = isl.animatedProps;
    const t = this.animTime;
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      switch (p.type) {
        case 'windmill': {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(t * (p.speed || 1.1));
          ctx.strokeStyle = '#5c3c22';
          ctx.lineWidth = 3;
          ctx.fillStyle = '#fff9eb';
          for (let b = 0; b < 4; b++) {
            ctx.rotate(Math.PI * 0.5);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, -25);
            ctx.stroke();
            ctx.fillRect(1, -23, 6.5, 16);
          }
          ctx.fillStyle = '#78350f';
          ctx.beginPath();
          ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          break;
        }
        case 'waterfall': {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.fillStyle = '#67e8f9';
          ctx.fillRect(-10, -8, 20, 48);
          ctx.fillStyle = 'rgba(255,255,255,0.75)';
          const offset = (t * 42) % 16;
          for (let y = -6 + offset; y < 38; y += 16) {
            ctx.fillRect(-7, y, 4, 8);
            ctx.fillRect(2, (y + 6) % 38, 4, 7);
          }
          ctx.restore();
          break;
        }
        case 'bonfire': {
          ctx.save();
          ctx.translate(p.x, p.y);
          const flick = Math.sin(t * 14) * 2.5;
          ctx.fillStyle = '#fb923c';
          ctx.beginPath();
          ctx.moveTo(-11, 4);
          ctx.quadraticCurveTo(-4, -18 + flick, 0, -22 - flick);
          ctx.quadraticCurveTo(5, -18 - flick, 11, 4);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.moveTo(-6, 4);
          ctx.lineTo(0, -13 + flick * 0.6);
          ctx.lineTo(6, 4);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          break;
        }
        case 'waterwheel': {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(t * 1.4);
          ctx.strokeStyle = '#6b4228';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, 15, 0, Math.PI * 2);
          ctx.stroke();
          for (let s = 0; s < 4; s++) {
            ctx.rotate(Math.PI * 0.25);
            ctx.beginPath();
            ctx.moveTo(-15, 0);
            ctx.lineTo(15, 0);
            ctx.stroke();
          }
          ctx.restore();
          break;
        }
        case 'lighthouseBeam': {
          if (night > 0.12) {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(t * 0.75);
            ctx.globalAlpha = 0.28 * night;
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(195, -48);
            ctx.lineTo(195, 48);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
          break;
        }
        case 'lagoonShimmer': {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          const pulse = Math.sin(t * 2.5) * 4;
          ctx.fillRect(-32 + pulse, -10, 18, 2);
          ctx.fillRect(14 - pulse, 12, 22, 2);
          ctx.restore();
          break;
        }
        case 'lavaPulse': {
          const glow = 0.14 + (Math.sin(t * 3.2) * 0.5 + 0.5) * 0.24;
          const li = Math.min(7, Math.max(0, ((glow - 0.12) / 0.26 * 7) | 0));
          ctx.fillStyle = LAVA_STYLES[li];
          ctx.beginPath();
          ctx.arc(p.x | 0, (p.y - 10) | 0, 34, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'fountain': {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.fillStyle = '#a89f8d';
          ctx.strokeStyle = '#5c5446';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, 27, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#4cc4d4';
          ctx.beginPath();
          ctx.arc(0, 0, 20, 0, Math.PI * 2);
          ctx.fill();
          const ripple = ((t * 18) % 16) + 4;
          ctx.strokeStyle = 'rgba(255,255,255,0.72)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, ripple, 0, Math.PI * 2);
          ctx.stroke();
          // Animated fountain water droplets
          ctx.fillStyle = '#e0f2fe';
          for (let d = 0; d < 4; d++) {
            const ang = t * 2.5 + d * 1.57;
            const rad = 5 + ((t * 14 + d * 3) % 10);
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * rad, Math.sin(ang) * rad - 3, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
          break;
        }
        case 'banner': {
          // 2-frame waving Concordia banner
          const frame = ((t * 4 + p.phase) | 0) & 1;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.fillStyle = '#784824';
          ctx.fillRect(-1, -18, 2.2, 20);
          ctx.fillStyle = p.phase % 2 === 0 ? '#e85d75' : '#3c79b8';
          ctx.strokeStyle = '#3b2416';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(1, -18);
          ctx.lineTo(14, frame === 0 ? -16 : -12);
          ctx.lineTo(1, -10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          break;
        }
      }
    }
  }

  _drawBoat(ctx, boat) {
    const bobY = Math.sin(boat.bobPhase) * 1.6;
    const sprite = this.boatSprites[boat.kind] || this.boatSprites.merchant;

    ctx.save();
    ctx.translate(boat.x, boat.y + bobY);
    ctx.rotate(boat.angle);
    ctx.drawImage(sprite, -32, -21);
    // Kingdom pennant flag in origin kingdom color
    const originK = this.world.kingdoms ? this.world.kingdoms.getByIsland(boat.fromId) : null;
    const flagCol = boat.kind === 'abyssal' ? '#dc2626' : (originK ? originK.color : '#38bdf8');
    const flutter = Math.sin(this.animTime * 6 + boat.id) * 2.2;
    ctx.fillStyle = flagCol;
    ctx.strokeStyle = '#1e1b2e';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(-10, -18 + flutter);
    ctx.lineTo(-1, -9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < boat.passengers.length; i++) {
      const p = boat.passengers[i];
      const sp = SPECIES[p.species];
      ctx.fillStyle = sp.dotColor;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y + bobY - 3, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (p.id === this.selectedId || p.id === this.followId) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y + bobY - 3, 9, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  _drawCharacter(ctx, c, alpha, zoom, sunHoriz, sunHeight, isFarLod = false) {
    const x = c.prevX + (c.x - c.prevX) * alpha;
    const y = c.prevY + (c.y - c.prevY) * alpha;
    const isSelected = c.id === this.selectedId;
    const isFollowed = c.id === this.followId;

    // 1. LIVE PAPER-DOLL HERO (Follow / 3rd-Person Mode)
    if (isFollowed) {
      const pulse = 1 + Math.sin(this.animTime * 5) * 0.1;
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(x | 0, (y + 1) | 0, 18 * pulse, 8 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();

      drawLiveHeroPaperDoll(ctx, c, x, y, this.animTime, sunHoriz, sunHeight, this.world, 390);
      this._drawNameplate(ctx, c, x, y - 78, true);
      if (c.encounterIcon || c.goal === 'Rest' || c.goal === 'Festival') {
        this._drawActionIcon(ctx, c, x, y - 96);
      }
      return;
    }

    // 2. FAR ZOOM: batched crisp 2-3px dot using cached species colors (no face, shadow, name or recipe work!)
    if (isFarLod && !isSelected) {
      if (!c._dotBodyCol) {
        const rec = generateCharacterRecipe(c, this.world);
        const sp = SPECIES[c.species];
        c._dotBodyCol = rec.outfitColors ? rec.outfitColors.primary : (sp ? sp.dotColor : '#ffffff');
        c._dotHairCol = rec.hairColor || '#fef3c7';
      }
      const rx = (x - 1.5) | 0;
      const ry = (y - 3) | 0;
      ctx.fillStyle = c._dotBodyCol;
      ctx.fillRect(rx, ry, 3, 3);
      ctx.fillStyle = c._dotHairCol;
      ctx.fillRect(rx, ry - 2, 3, 2);
      return;
    }

    if (isSelected) {
      const pulse = 1 + Math.sin(this.animTime * 6) * 0.12;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x | 0, (y + 1) | 0, 14 * pulse, 7 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3. Draw at exact screen-matched mip size: small (48px), mid (96px), or close (192px strictly top-8 + selected)
    const isNight = this.world.sun.nightStrength > 0.25;
    if ((c.isDemonKing || c.species === 'DemonKing') && this.qualityLevel >= 2) {
      ctx.globalAlpha = 0.26 + Math.sin(this.animTime * 4) * 0.08;
      ctx.fillStyle = '#7c3aed';
      ctx.beginPath();
      ctx.ellipse(x | 0, (y - 16) | 0, 20, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (Math.random() < 0.14) {
        this.world.particles.spawn(x + (Math.random() - 0.5) * 18, y - 10, (Math.random() - 0.5) * 8, -22, 2.2, '#fb923c', 0.9);
      }
    }
    const tier = (this._topCloseIds.has(c.id))
      ? 'close'
      : zoom < 1.05
      ? 'small'
      : 'mid';
    this.spriteFactory.drawCharacter(ctx, c, x, y, this.animTime, sunHoriz, tier, sunHeight, isNight, this.world);

    // Nameplates only at close zoom or selected, capped at 15 via _topNameIds
    if (this._topNameIds.has(c.id)) {
      this._drawNameplate(ctx, c, x, y - 42, isSelected);
    }

    if (c.encounterIcon || c.goal === 'Rest' || c.goal === 'Festival') {
      this._drawActionIcon(ctx, c, x, y - (tier === 'close' ? 58 : 44));
    }
  }

  _drawNameplate(ctx, c, x, y, highlight) {
    const rankTag = c.adv ? `[${c.adv.rank}] ` : c.role === 'Ruler' ? '♛ ' : '';
    const refTag = c.reformed ? ' ★' : '';
    const key = `${c.id}|${c.name}|${rankTag}|${refTag}|${highlight ? 1 : 0}|${c.isHero ? 1 : 0}`;
    let cached = this._labelCache.get(key);
    if (!cached) {
      if (this._labelCache.size >= 96) {
        const oldestKey = this._labelCache.keys().next().value;
        const old = this._labelCache.get(oldestKey);
        this._labelCache.delete(oldestKey);
        if (old?.canvas) { old.canvas.width = 0; old.canvas.height = 0; }
      }
      const label = `${rankTag}${c.name}${refTag}`;
      const lc = createOffscreen(180, 22);
      const lctx = lc.getContext('2d');
      lctx.font = highlight ? 'bold 10px sans-serif' : '9px sans-serif';
      lctx.textAlign = 'center';
      lctx.textBaseline = 'middle';
      const tw = Math.min(172, Math.ceil(lctx.measureText(label).width + 12));
      const x0 = ((180 - tw) * 0.5) | 0;
      lctx.fillStyle = highlight ? 'rgba(20, 24, 48, 0.88)' : 'rgba(20, 24, 48, 0.68)';
      lctx.strokeStyle = c.isHero ? '#38bdf8' : highlight ? '#fde047' : 'rgba(255, 250, 235, 0.35)';
      lctx.lineWidth = c.isHero ? 1.4 : 0.9;
      lctx.beginPath();
      lctx.roundRect(x0, 3, tw, 15, 7);
      lctx.fill();
      lctx.stroke();
      lctx.fillStyle = c.alignment === 'harmful' ? '#fca5a5' : highlight ? '#fef08a' : '#fffbeb';
      lctx.fillText(label, 90, 11);
      cached = { canvas: lc, hw: 90, hh: 15 };
      this._labelCache.set(key, cached);
    }
    ctx.drawImage(cached.canvas, (x - cached.hw) | 0, (y - cached.hh) | 0);
  }

  _drawKingdomAndGuildDecor(ctx, isl) {
    const k = this.world.kingdoms ? this.world.kingdoms.getByIsland(isl.id) : null;
    if (k) {
      // Procedural Kingdom Flag & Emblem at center/castle
      const fx = isl.id === 'valoria' ? isl.x - 30 : isl.x;
      const fy = isl.id === 'valoria' ? isl.y - 165 : isl.id === 'concordia' ? isl.y - 205 : isl.y - 75;
      const wave = Math.sin(this.animTime * 4 + isl.seed) * 3;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.fillStyle = '#473020';
      ctx.fillRect(-1.5, -26, 3, 28);
      ctx.fillStyle = k.color;
      ctx.strokeStyle = '#1e1b2e';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(1.5, -26);
      ctx.lineTo(24, -22 + wave);
      ctx.lineTo(20, -10 + wave * 0.5);
      ctx.lineTo(1.5, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Procedural Emblem symbol inside banner
      ctx.fillStyle = k.accent;
      ctx.beginPath();
      if (k.emblem.shape === 'circle') ctx.arc(11, -17 + wave * 0.5, 4, 0, Math.PI * 2);
      else ctx.rect(8, -20 + wave * 0.5, 6, 6);
      ctx.fill();
      ctx.restore();

      // Damaged building scorch/crack overlays
      for (let i = 0; i < k.buildingsDamaged.length; i++) {
        const b = k.buildingsDamaged[i];
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.fillStyle = 'rgba(28, 18, 22, 0.58)';
        ctx.beginPath();
        ctx.ellipse(0, 2, 16, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fb7124';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-8, -4); ctx.lineTo(0, 2); ctx.lineTo(7, -6);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Guild Hall emblem crest
    const guild = this.world.guilds ? this.world.guilds.guilds.get(isl.id) : null;
    if (guild) {
      ctx.save();
      ctx.translate(guild.x, guild.y - 26);
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Vector crossed-swords crest (avoids costly Windows emoji font fallback)
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-4, 4); ctx.lineTo(4, -4);
      ctx.moveTo(4, 4); ctx.lineTo(-4, -4);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawQuestAndNodes(ctx, viewL, viewR, viewT, viewB) {
    const qr = this.world.questRunner;
    if (qr) {
      // Skip tiny ambient gather nodes when zoomed far out; always keep quest beacon visible
      if (this.cam.zoom >= 0.65) {
      // Interactable resource patches, work stations & quest clues
      const nodes = qr.nodes;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (n.consumed) continue;
        if (n.x < viewL || n.x > viewR || n.y < viewT || n.y > viewB) continue;
        const bob = Math.sin(this.animTime * 3.5 + n.id) * 2.2;
        ctx.save();
        ctx.translate(n.x, n.y);

        // Shadow & subtle ring
        ctx.fillStyle = n.questId ? 'rgba(253, 224, 71, 0.25)' : 'rgba(125, 211, 252, 0.20)';
        ctx.beginPath();
        ctx.ellipse(0, 3, 12, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.4;
        if (n.kind === 'HerbPatch' || n.kind === 'FarmCrop') {
          ctx.fillStyle = n.kind === 'FarmCrop' ? '#facc15' : '#4ade80';
          ctx.beginPath(); ctx.arc(-4, -3 + bob * 0.4, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.arc(4, -2 + bob * 0.4, 4.0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#fde047';
          ctx.beginPath(); ctx.arc(0, -6 + bob * 0.5, 3.0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        } else if (n.kind === 'OreVein') {
          ctx.fillStyle = '#94a3b8';
          ctx.beginPath(); ctx.moveTo(-8, 2); ctx.lineTo(-2, -10); ctx.lineTo(7, -6); ctx.lineTo(9, 2); ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(-2, -7, 4, 4);
        } else if (n.kind === 'TimberLog') {
          ctx.fillStyle = '#854d0e';
          ctx.fillRect(-9, -4, 18, 6);
          ctx.strokeRect(-9, -4, 18, 6);
        } else if (n.kind === 'ForgeAnvil') {
          ctx.fillStyle = '#475569';
          ctx.fillRect(-8, -7, 16, 7);
          ctx.strokeRect(-8, -7, 16, 7);
          ctx.fillStyle = '#f97316';
          ctx.beginPath(); ctx.arc(0, -10 + bob * 0.3, 3.5, 0, Math.PI * 2); ctx.fill();
        } else if (n.kind === 'TavernStove') {
          ctx.fillStyle = '#78350f';
          ctx.fillRect(-7, -7, 14, 8);
          ctx.fillStyle = '#fef08a';
          ctx.beginPath(); ctx.arc(0, -10 + bob * 0.5, 4, 0, Math.PI * 2); ctx.fill();
        } else if (n.kind === 'FishSpot') {
          ctx.strokeStyle = '#bae6fd';
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.ellipse(0, 0, 10 + Math.sin(this.animTime * 4) * 3, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
        } else {
          // ScoutRune / DeliveryCrate / StrandedVillager glowing marker
          ctx.fillStyle = n.kind === 'StrandedVillager' ? '#f472b6' : '#fde047';
          ctx.beginPath(); ctx.arc(0, -8 + bob, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
      }
      }

      // Active Quest Gold Waypoint Pillar
      const wp = qr.waypoint;
      if (wp && wp.x >= viewL && wp.x <= viewR && wp.y >= viewT && wp.y <= viewB) {
        const pulse = 1 + Math.sin(this.animTime * 5) * 0.14;
        ctx.save();
        ctx.translate(wp.x, wp.y);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 22 * pulse, 9 * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(253, 224, 71, 0.25)';
        ctx.fillRect(-6, -120, 12, 120);
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(0, -48 + Math.sin(this.animTime * 4) * 5);
        ctx.lineTo(8, -60 + Math.sin(this.animTime * 4) * 5);
        ctx.lineTo(0, -72 + Math.sin(this.animTime * 4) * 5);
        ctx.lineTo(-8, -60 + Math.sin(this.animTime * 4) * 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Optional Click-to-Move ground target ripple
    const hero = this.world.hero;
    if (hero && hero.moveTarget) {
      const mt = hero.moveTarget;
      const r = 8 + Math.sin(mt.pulse) * 4;
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(mt.x, mt.y, r, r * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawHeroOverlayRings(ctx) {
    const hero = this.world.hero;
    const c = hero?.character;
    if (!hero || !c || !c.isPlayerControlled) return;

    // Hold-E Gather/Work Circular Progress Ring
    if (hero.holdInteractTimer > 0.02) {
      const frac = Math.min(1, hero.holdInteractTimer / 0.85);
      ctx.save();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(c.x, c.y - 36, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(c.x, c.y - 36, 12, -Math.PI * 0.5, -Math.PI * 0.5 + frac * Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Invulnerability flicker ring / Guard shield sheen
    if (hero.invulnTimer > 0 && hero.dodgeTimer <= 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y - 16, 14, 22, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawQuestEdgeArrow(ctx, W, H) {
    const wp = this.world.questRunner?.waypoint;
    if (!wp) return;
    const sx = (wp.x - this.cam.x) * this.cam.zoom + W * 0.5;
    const sy = (wp.y - this.cam.y) * this.cam.zoom + H * 0.5;
    if (sx >= 50 && sx <= W - 50 && sy >= 70 && sy <= H - 50) return;

    const ang = Math.atan2(sy - H * 0.5, sx - W * 0.5);
    const padX = W * 0.5 - 42;
    const padY = H * 0.5 - 70;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const tX = Math.abs(cos) > 0.001 ? padX / Math.abs(cos) : 99999;
    const tY = Math.abs(sin) > 0.001 ? padY / Math.abs(sin) : 99999;
    const d = Math.min(tX, tY);
    const ax = W * 0.5 + cos * d;
    const ay = H * 0.5 + sin * d;

    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#1e1b2e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(-8, -9);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _drawCampsAndSummon(ctx, viewL, viewR, viewT, viewB) {
    if (this.world.monsters) {
      const camps = this.world.monsters.camps;
      for (let i = 0; i < camps.length; i++) {
        const cp = camps[i];
        if (cp.x < viewL || cp.x > viewR || cp.y < viewT || cp.y > viewB) continue;
        ctx.save();
        ctx.translate(cp.x, cp.y);
        ctx.fillStyle = 'rgba(40, 22, 18, 0.55)';
        ctx.beginPath();
        ctx.ellipse(0, 3, 28, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        // Raider tents & banner
        ctx.fillStyle = cp.color;
        ctx.strokeStyle = '#1f2937';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-16, 4); ctx.lineTo(-4, -18); ctx.lineTo(8, 4);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(10, 2, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Summoning Ritual glowing beams at Concordia Plaza
    if (this.world.story && this.world.story.summonRitualTimer > 0) {
      const conc = this.world.islandsById.get('concordia');
      if (conc) {
        const a = Math.min(1, this.world.story.summonRitualTimer / 2);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a * 0.65;
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(conc.x, conc.y + 10, 48, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
        ctx.fillRect(conc.x - 24, conc.y - 260, 48, 270);
        ctx.restore();
      }
    }
  }

  _drawMonster(ctx, m, alpha, zoom, sunHoriz) {
    const x = m.prevX + (m.x - m.prevX) * alpha;
    const y = m.prevY + (m.y - m.prevY) * alpha;

    if (zoom < 0.55 && !m.boss) {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect((x - 3) | 0, (y - 3) | 0, 6, 6);
      return;
    }

    if (m.kind === 'DemonGeneral' || m.boss) {
      ctx.save();
      ctx.globalAlpha = 0.24 + Math.sin(this.animTime * 4 + m.id) * 0.08;
      ctx.fillStyle = m.kind === 'AbyssalDragon' ? '#ef4444' : '#7c3aed';
      ctx.beginPath();
      ctx.ellipse(x, y - 16, 22, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (m.kind === 'DemonGeneral' && Math.random() < 0.16 && this.effectiveQuality !== 'low') {
        this.world.particles.spawn(x + (Math.random() - 0.5) * 18, y - 12, (Math.random() - 0.5) * 10, -24, 2.2, '#fb923c', 0.9);
      }
    }

    this.spriteFactory.drawMonster(ctx, m, x, y, this.animTime, sunHoriz, this.world.sun.nightStrength > 0.25);

    // Lock-on target reticle
    if (this.world.hero && this.world.hero.lockedMonsterId === m.id) {
      ctx.save();
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y - 14, 18 + Math.sin(this.animTime * 8) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // HP bar when damaged or boss
    if (m.hp < m.maxHp || m.boss) {
      const bw = m.boss ? 42 : 24;
      const by = y - (m.flying ? 56 : m.boss ? 48 : 34);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.fillRect(x - bw * 0.5, by, bw, 4);
      ctx.fillStyle = m.boss ? '#f59e0b' : '#ef4444';
      ctx.fillRect(x - bw * 0.5, by, bw * Math.max(0, m.hp / m.maxHp), 4);
      if (m.boss && zoom > 0.8) {
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(m.name, x, by - 4);
      }
    }
  }

  _drawFamiliar(ctx) {
    const h = this.world.hero;
    if (!h || !h.familiarId || !h.settings.familiar || !h.character || h.character.state === 'Sailing') return;
    const fam = FAMILIARS[h.familiarId];
    if (!fam) return;
    const fx = h.familiarPos.x;
    const fy = h.familiarPos.y - Math.abs(Math.sin(this.animTime * 5)) * 4;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.fillStyle = fam.color;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, -4, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-2.5, -5.5, 1.5, 2);
    ctx.fillRect(1, -5.5, 1.5, 2);
    ctx.restore();
  }

  _drawCombatFX(ctx, viewL, viewR, viewT, viewB) {
    const combat = this.world.combat;
    if (!combat) return;

    // 1. Slash arcs & rings
    ctx.save();
    for (let i = 0; i < combat.slashArcs.length; i++) {
      const s = combat.slashArcs[i];
      if (!s.active || s.x < viewL || s.x > viewR || s.y < viewT || s.y > viewB) continue;
      const t = s.life / s.maxLife;
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.kind === 'ring' ? 3.5 * (1 - t * 0.5) : 5 * (1 - t * 0.6);
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (s.kind === 'ring') {
        ctx.arc(s.x, s.y, s.radius * (0.4 + t * 0.7), 0, Math.PI * 2);
      } else {
        ctx.arc(s.x, s.y, s.radius * 0.75, s.angle - 0.85, s.angle + 0.85);
      }
      ctx.stroke();
    }
    ctx.restore();

    // 2. Pooled projectiles
    ctx.save();
    for (let i = 0; i < combat.projectiles.length; i++) {
      const p = combat.projectiles[i];
      if (!p.active || p.x < viewL || p.x > viewR || p.y < viewT || p.y > viewB) continue;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // 3. Pre-rendered cached floating damage numbers (zero per-frame font string / strokeText)
    for (let i = 0; i < combat.floatTexts.length; i++) {
      const f = combat.floatTexts[i];
      if (!f.active || f.x < viewL || f.x > viewR || f.y < viewT || f.y > viewB) continue;
      const sc = f.scale > 1.1 ? 14 : 11;
      const key = `${f.text}|${f.color}|${sc}`;
      let sp = this._dmgCache.get(key);
      if (!sp) {
        if (this._dmgCache.size >= 64) {
          const oldK = this._dmgCache.keys().next().value;
          const oldV = this._dmgCache.get(oldK);
          this._dmgCache.delete(oldK);
          if (oldV?.canvas) { oldV.canvas.width = 0; oldV.canvas.height = 0; }
        }
        const dc = createOffscreen(96, 28);
        const dctx = dc.getContext('2d');
        dctx.font = sc === 14 ? 'bold 14px sans-serif' : 'bold 11px sans-serif';
        dctx.textAlign = 'center';
        dctx.textBaseline = 'middle';
        dctx.strokeStyle = '#0f172a';
        dctx.lineWidth = 2.6;
        dctx.strokeText(f.text, 48, 14);
        dctx.fillStyle = f.color || '#ffffff';
        dctx.fillText(f.text, 48, 14);
        sp = { canvas: dc, hw: 48, hh: 14 };
        this._dmgCache.set(key, sp);
      }
      ctx.globalAlpha = 1 - f.life / f.maxLife;
      ctx.drawImage(sp.canvas, (f.x - sp.hw) | 0, (f.y - sp.hh) | 0);
    }
    ctx.globalAlpha = 1;
  }

  _drawSpeedLines(ctx, W, H) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 2;
    const cx = W * 0.5;
    const cy = H * 0.5;
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2 + this.animTime * 4;
      const r0 = Math.min(W, H) * 0.36;
      const r1 = Math.max(W, H) * 0.72;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawActionIcon(ctx, c, x, y) {
    const icon = c.encounterIcon || (c.goal === 'Rest' ? 'zzz' : c.goal === 'Festival' ? 'music' : null);
    if (!icon) return;

    ctx.save();
    ctx.translate(x, y - 4 + Math.sin(this.animTime * 4) * 1.5);
    ctx.font = 'bold 10px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';

    if (icon === 'alert') {
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, -4, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.fillText('!', 0, -0.5);
    } else if (icon === 'heart') {
      ctx.fillStyle = '#f43f5e';
      ctx.fillText('♥', 0, 0);
    } else if (icon === 'chat') {
      ctx.fillStyle = '#fffdf7';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-8, -10, 16, 11, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.fillText('•••', 0, -1.5);
    } else if (icon === 'trade') {
      ctx.fillStyle = '#fbbf24';
      ctx.fillText('⚖', 0, 0);
    } else if (icon === 'clash') {
      ctx.fillStyle = '#fb923c';
      ctx.fillText('⚔', 0, 0);
    } else if (icon === 'music') {
      ctx.fillStyle = '#c084fc';
      ctx.fillText('♪', 0, 0);
    } else if (icon === 'zzz') {
      ctx.fillStyle = '#93c5fd';
      ctx.font = 'bold 8.5px "Segoe UI", sans-serif';
      ctx.fillText('zZ', 0, 0);
    }
    ctx.restore();
  }

  _drawParticles(ctx, viewL, viewR, viewT, viewB) {
    const parts = this.world.particles.particles;
    const cap = this.world.particles.capacity;
    ctx.save();
    for (let i = 0; i < cap; i++) {
      const p = parts[i];
      if (!p.active) continue;
      if (p.x < viewL || p.x > viewR || p.y < viewT || p.y > viewB) continue;
      const frac = p.life / p.maxLife;
      const r = p.size + (p.endSize - p.size) * frac;
      ctx.globalAlpha = p.alpha * (1 - frac);
      if (p.kind === 2) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 1) {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - r);
        ctx.lineTo(p.x + r, p.y);
        ctx.lineTo(p.x, p.y + r);
        ctx.lineTo(p.x - r, p.y);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  _updateAndDrawAmbientLife(ctx, dt, viewL, viewR, viewT, viewB) {
    const limit = this.effectiveQuality === 'low' ? 18 : this.ambientLife.length;
    const t = this.animTime;
    ctx.save();
    for (let i = 0; i < limit; i++) {
      const a = this.ambientLife[i];
      a.x += a.vx * dt;
      a.y += a.vy * dt + Math.sin(t * 2 + a.phase) * 3 * dt;

      if (a.kind === 'seagull') {
        if (a.x < -100) a.x = WORLD_W + 100;
        if (a.x > WORLD_W + 100) a.x = -100;
        if (a.y < -100) a.y = WORLD_H + 100;
        if (a.y > WORLD_H + 100) a.y = -100;
        if (a.x < viewL || a.x > viewR || a.y < viewT || a.y > viewB) continue;

        const flap = ((t * 5 + a.phase) | 0) & 1;
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (flap === 0) {
          ctx.moveTo(a.x - 6, a.y - 3);
          ctx.quadraticCurveTo(a.x - 2, a.y - 6, a.x, a.y);
          ctx.quadraticCurveTo(a.x + 2, a.y - 6, a.x + 6, a.y - 3);
        } else {
          ctx.moveTo(a.x - 6, a.y + 2);
          ctx.quadraticCurveTo(a.x - 2, a.y - 2, a.x, a.y);
          ctx.quadraticCurveTo(a.x + 2, a.y - 2, a.x + 6, a.y + 2);
        }
        ctx.stroke();
      } else {
        const isl = this.world.islandsById.get(a.islandId);
        if (isl && Math.hypot(a.x - isl.x, a.y - isl.y) > isl.radius * 0.88) {
          a.x = isl.x + Math.cos(a.phase + t) * isl.radius * 0.35;
          a.y = isl.y - isl.radius * 0.45;
        }
        if (a.x < viewL || a.x > viewR || a.y < viewT || a.y > viewB) continue;

        if (a.kind === 'petal' || a.kind === 'seed') {
          ctx.fillStyle = a.color;
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.ellipse(a.x, a.y, a.kind === 'seed' ? 1.8 : 2.6, 1.4, t + a.phase, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // 2-frame fluttering butterfly
          const wing = (((t * 10 + a.phase) | 0) & 1) ? 3.2 : 1.4;
          ctx.fillStyle = a.color;
          ctx.globalAlpha = 0.9;
          ctx.beginPath();
          ctx.ellipse(a.x - 1.5, a.y, wing, 2.2, 0.3, 0, Math.PI * 2);
          ctx.ellipse(a.x + 1.5, a.y, wing, 2.2, -0.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  _drawAnimeClouds(ctx, dt, viewL, viewR, viewT, viewB, sun, daylight, night) {
    const cloudLimit = this.effectiveQuality === 'high' ? this.cloudVariants.length : this.effectiveQuality === 'medium' ? 6 : 3;
    const duskWeight = sun.isDawnOrDusk ? clamp(1 - Math.abs(daylight - 0.5) * 2.2, 0, 1) : 0;
    const nightWeight = clamp(night * 1.15, 0, 1);

    ctx.save();
    for (let i = 0; i < cloudLimit; i++) {
      const cl = this.cloudVariants[i];
      cl.x = (cl.x + cl.speed * dt) % (WORLD_W + 450);
      const drawX = cl.x - 225;
      if (drawX + 320 < viewL || drawX - 320 > viewR || cl.y + 200 < viewT || cl.y - 200 > viewB) continue;

      const dw = (cl.day.width * cl.scale) | 0;
      const dh = (cl.day.height * cl.scale) | 0;

      // Cross-fade pre-baked Day / Dusk / Night cloud canvases (zero ctx.filter cost!)
      const dayAlpha = clamp(1 - nightWeight, 0, 1) * (1 - duskWeight * 0.85);
      if (dayAlpha > 0.03) {
        ctx.globalAlpha = dayAlpha * 0.72;
        ctx.drawImage(cl.day, drawX | 0, cl.y | 0, dw, dh);
      }
      if (duskWeight > 0.03) {
        ctx.globalAlpha = duskWeight * 0.78;
        ctx.drawImage(cl.dusk, drawX | 0, cl.y | 0, dw, dh);
      }
      if (nightWeight > 0.05) {
        ctx.globalAlpha = nightWeight * 0.65;
        ctx.drawImage(cl.night, drawX | 0, cl.y | 0, dw, dh);
      }
    }
    ctx.restore();
  }

  _drawIslandLabels(ctx, viewL, viewR, viewT, viewB, zoom) {
    const fontSize = Math.max(13, Math.round(16 / Math.max(0.42, zoom * 0.85)));
    for (let i = 0; i < this.world.islands.length; i++) {
      const isl = this.world.islands[i];
      if (isl.x + isl.radius < viewL || isl.x - isl.radius > viewR || isl.y + isl.radius < viewT || isl.y - isl.radius > viewB) {
        continue;
      }
      const key = `${isl.id}|${fontSize}`;
      let sp = this._islandLabelCache.get(key);
      if (!sp) {
        if (this._islandLabelCache.size >= 48) {
          const oldK = this._islandLabelCache.keys().next().value;
          const oldV = this._islandLabelCache.get(oldK);
          this._islandLabelCache.delete(oldK);
          if (oldV?.canvas) { oldV.canvas.width = 0; oldV.canvas.height = 0; }
        }
        const cw = 220;
        const ch = fontSize + 18;
        const lc = createOffscreen(cw, ch);
        const lctx = lc.getContext('2d');
        lctx.font = `700 ${fontSize}px Georgia, serif`;
        lctx.textAlign = 'center';
        lctx.textBaseline = 'middle';
        const w = Math.min(cw - 8, lctx.measureText(isl.name).width + 20);
        lctx.fillStyle = 'rgba(18, 22, 46, 0.74)';
        lctx.strokeStyle = isl.isHostile ? 'rgba(248, 113, 113, 0.55)' : isl.isSanctuary ? 'rgba(253, 224, 71, 0.6)' : 'rgba(255, 250, 235, 0.35)';
        lctx.lineWidth = 1.2;
        lctx.beginPath();
        lctx.roundRect((cw - w) * 0.5, 4, w, fontSize + 9, 10);
        lctx.fill();
        lctx.stroke();
        lctx.fillStyle = isl.isHostile ? '#fecaca' : isl.isSanctuary ? '#fef08a' : '#fffbeb';
        lctx.fillText(isl.name, cw * 0.5, ch * 0.5);
        sp = { canvas: lc, hw: cw * 0.5, ch };
        this._islandLabelCache.set(key, sp);
      }
      const ly = isl.y - isl.radius - 22;
      ctx.drawImage(sp.canvas, (isl.x - sp.hw) | 0, (ly - sp.ch * 0.75) | 0);
    }
  }

  _drawWorldLights(ctx, W, H, zoom, viewL, viewR, viewT, viewB, night) {
    ctx.save();
    ctx.translate(W * 0.5, H * 0.5);
    ctx.scale(zoom, zoom);
    ctx.translate(-this.cam.x, -this.cam.y);
    ctx.globalCompositeOperation = 'lighter';

    let lightDraws = 0;
    for (let i = 0; i < this.world.islands.length && lightDraws < 60; i++) {
      const isl = this.world.islands[i];
      const pad = isl.radius + 170;
      if (isl.x + pad < viewL || isl.x - pad > viewR || isl.y + pad < viewT || isl.y - pad > viewB) {
        continue;
      }
      for (let j = 0; j < isl.lights.length && lightDraws < 60; j++) {
        const l = isl.lights[j];
        if (!l.alwaysOn && night <= 0.06) continue;
        if (l.x + l.radius < viewL || l.x - l.radius > viewR || l.y + l.radius < viewT || l.y - l.radius > viewB) continue;
        const r = l.radius * (1 + night * 0.35);
        // Skip lights smaller than 6px diameter on screen
        if (r * 2 * zoom < 6) continue;
        const sprite = this.glowSprites.get(l.color);
        if (!sprite) continue;
        const strength = l.alwaysOn ? 0.32 + night * 0.62 : night * 0.68;
        ctx.globalAlpha = clamp(strength, 0, 0.9);
        ctx.drawImage(sprite, (l.x - r) | 0, (l.y - r) | 0, (r * 2) | 0, (r * 2) | 0);
        lightDraws++;
      }
    }
    ctx.restore();
  }

  _drawCelestialSunAndGodRays(ctx, W, H, sun, sx, sy) {
    ctx.save();
    const arcY = 82;
    ctx.strokeStyle = 'rgba(255, 248, 225, 0.14)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.ellipse(W * 0.5, arcY, W * 0.38, 54, 0, Math.PI, 0);
    ctx.stroke();
    ctx.setLineDash([]);

    if (sun.height > -0.14) {
      const horizonFade = clamp((sun.height + 0.14) / 0.25, 0, 1);
      ctx.globalAlpha = horizonFade;
      const sunCol = sun.height < 0.25 ? '#fb923c' : '#fde047';

      // Cheap additive "god rays" (4 long translucent triangles from the sun at dawn/dusk)
      if (this.effectiveQuality !== 'low' && sun.height < 0.45) {
        const rayStrength = clamp(1 - Math.abs(sun.height - 0.14) / 0.32, 0, 1) * 0.13 * horizonFade;
        if (rayStrength > 0.01) {
          const sunHoriz = -Math.cos(sun.angle);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = sun.height < 0.22 ? '#fdba74' : '#fef08a';
          ctx.globalAlpha = rayStrength;
          const offsets = sunHoriz <= 0 ? [0.28, 0.56, 0.92, 1.28] : [Math.PI - 0.28, Math.PI - 0.56, Math.PI - 0.92, Math.PI - 1.28];
          const len = Math.max(W, H) * 0.95;
          for (let i = 0; i < offsets.length; i++) {
            const ang = offsets[i] + Math.sin(this.animTime * 0.3 + i) * 0.04;
            const spread = 0.07;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx + Math.cos(ang - spread) * len, sy + Math.sin(ang - spread) * len);
            ctx.lineTo(sx + Math.cos(ang + spread) * len, sy + Math.sin(ang + spread) * len);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // Pre-baked Ornate Sun Filigree Ring & Soft Halo
      if (this.sunFiligreeSprite) {
        ctx.drawImage(this.sunFiligreeSprite, sx - 68, sy - 68, 136, 136);
      } else if (this.sunCoronaSprite) {
        ctx.drawImage(this.sunCoronaSprite, sx - 52, sy - 52, 104, 104);
      }

      // Rotating ~24 pointed flame rays
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(this.animTime * 0.22);
      ctx.fillStyle = sunCol;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 0.9;
      for (let i = 0; i < 24; i++) {
        ctx.rotate((Math.PI * 2) / 24);
        const len = i % 2 === 0 ? 31 : 23;
        ctx.beginPath();
        ctx.moveTo(14, -2.1);
        ctx.lineTo(len, 0);
        ctx.lineTo(14, 2.1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Crisp anime sun disc
      ctx.fillStyle = '#fffef5';
      ctx.strokeStyle = sunCol;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Stylized anime Crescent Moon at night
      const moonFade = clamp((-sun.height - 0.14) / 0.2, 0, 1);
      ctx.globalAlpha = moonFade;
      const mx = W * 0.5 + Math.cos(sun.angle) * (W * 0.38);
      const my = arcY + Math.sin(sun.angle) * 44;
      ctx.fillStyle = '#fef9c3';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(mx, my, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f1c3f';
      ctx.beginPath();
      ctx.arc(mx + 4.5, my - 2, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawFollowVignette(ctx, W, H) {
    if (this.vignetteCanvas) {
      ctx.drawImage(this.vignetteCanvas, 0, 0, W, H);
    }
  }

  _lerpHex(hexA, hexB, t) {
    const a = parseInt(hexA.slice(1), 16);
    const b = parseInt(hexB.slice(1), 16);
    const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t);
    const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t);
    const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * t);
    return `rgb(${r},${g},${bl})`;
  }
}
