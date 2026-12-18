// The Sun of Septalis: manages time of day, sun arc, ambient lighting tint, and day counter

import { DAY_LEN } from './data.js';

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Keyframe RGB + alpha for multiply lighting overlay
const LIGHT_KEYS = [
  { t: 0.00, r: 10,  g: 16,  b: 48,  a: 0.56 }, // Midnight
  { t: 0.18, r: 14,  g: 22,  b: 60,  a: 0.50 }, // Pre-dawn
  { t: 0.25, r: 255, g: 154, b: 106, a: 0.34 }, // Dawn
  { t: 0.34, r: 255, g: 226, b: 196, a: 0.10 }, // Morning
  { t: 0.50, r: 255, g: 255, b: 255, a: 0.00 }, // High Noon
  { t: 0.68, r: 255, g: 228, b: 192, a: 0.10 }, // Afternoon
  { t: 0.75, r: 255, g: 106, b: 58,  a: 0.40 }, // Dusk
  { t: 0.83, r: 24,  g: 26,  b: 68,  a: 0.52 }, // Twilight
  { t: 1.00, r: 10,  g: 16,  b: 48,  a: 0.56 }  // Midnight
];

export class SunSystem {
  constructor() {
    this.t = 0.38; // Start in bright mid-morning
    this.day = 1;
    this.reverse = false;
    this._tint = { r: 255, g: 255, b: 255, a: 0, css: 'rgba(255,255,255,0)', warmCss: 'rgba(255,168,92,0)', warmAlpha: 0 };
    this._cachedBucket = -1;
    this._shadowVec = { dx: 0.3, dy: 0.2, alpha: 0 };
    this._shadowBucket = -1;
  }

  update(dt) {
    const delta = (dt / DAY_LEN) * (this.reverse ? -1 : 1);
    let next = this.t + delta;
    if (next >= 1) {
      this.day += Math.floor(next);
      next = next % 1;
    } else if (next < 0) {
      const steps = Math.ceil(-next);
      this.day = Math.max(1, this.day - steps);
      next = (next % 1 + 1) % 1;
    }
    this.t = next;
  }

  setTimeFraction(val) {
    this.t = ((val % 1) + 1) % 1;
  }

  // Sun angle: 0 at sunrise (t=0.25), PI/2 at noon (t=0.5), PI at sunset (t=0.75), -PI/2 at midnight (t=0)
  get angle() {
    return this.t * Math.PI * 2 - Math.PI * 0.5;
  }

  // Vertical elevation in [-1, 1]; > 0 means sun is above horizon
  get height() {
    return Math.sin(this.angle);
  }

  // Smooth daylight factor in [0, 1] (0 = full night, 1 = full day)
  get daylight() {
    return smoothstep(-0.15, 0.25, this.height);
  }

  get nightStrength() {
    return 1 - this.daylight;
  }

  get isNight() {
    return this.daylight < 0.35;
  }

  get isDawnOrDusk() {
    return this.daylight >= 0.2 && this.daylight <= 0.78;
  }

  get phaseName() {
    const t = this.t;
    if (t < 0.17) return 'Deep Night';
    if (t < 0.23) return 'Pre-Dawn';
    if (t < 0.31) return 'Dawn';
    if (t < 0.43) return 'Morning';
    if (t < 0.58) return 'High Noon';
    if (t < 0.70) return 'Afternoon';
    if (t < 0.79) return 'Golden Dusk';
    if (t < 0.87) return 'Twilight';
    return 'Night';
  }

  get formattedClock() {
    const totalMinutes = Math.floor(this.t * 24 * 60);
    const hours = Math.floor(totalMinutes / 60) % 24;
    const mins = totalMinutes % 60;
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  }

  // Interpolates multiply color overlay for ambient lighting (cached per 1/60 of a day)
  getAmbientTint() {
    const bucket = (this.t * 60) | 0;
    if (bucket === this._cachedBucket) return this._tint;
    this._cachedBucket = bucket;

    const t = bucket / 60;
    for (let i = 0; i < LIGHT_KEYS.length - 1; i++) {
      const k0 = LIGHT_KEYS[i];
      const k1 = LIGHT_KEYS[i + 1];
      if (t >= k0.t && t <= k1.t) {
        const f = (t - k0.t) / (k1.t - k0.t || 1);
        const r = lerp(k0.r, k1.r, f) | 0;
        const g = lerp(k0.g, k1.g, f) | 0;
        const b = lerp(k0.b, k1.b, f) | 0;
        const a = lerp(k0.a, k1.a, f);
        this._tint.r = r;
        this._tint.g = g;
        this._tint.b = b;
        this._tint.a = a;
        this._tint.css = `rgba(${r},${g},${b},${a.toFixed(3)})`;
        const dl = smoothstep(-0.15, 0.25, Math.sin(t * Math.PI * 2 - Math.PI * 0.5));
        const warmA = dl >= 0.2 && dl <= 0.78 ? clamp01(1 - Math.abs(dl - 0.5) * 2.4) * 0.28 : 0;
        this._tint.warmAlpha = warmA;
        this._tint.warmCss = warmA > 0.02 ? `rgba(255,168,92,${warmA.toFixed(3)})` : '';
        return this._tint;
      }
    }
    return this._tint;
  }

  // Shadow direction vector & length multiplier based on sun position
  getShadowVector() {
    const bucket = (this.t * 120) | 0;
    if (bucket === this._shadowBucket) return this._shadowVec;
    this._shadowBucket = bucket;
    const h = this.height;
    if (h <= -0.05) {
      this._shadowVec.dx = 0.3;
      this._shadowVec.dy = 0.2;
      this._shadowVec.alpha = 0;
      return this._shadowVec;
    }
    const sunHoriz = -Math.cos(this.angle); // -1 at dawn, 0 at noon, +1 at dusk
    const stretch = lerp(1.9, 0.45, clamp01(h));
    this._shadowVec.dx = -sunHoriz * stretch; // Shadow falls opposite the sun
    this._shadowVec.dy = 0.45 * stretch;
    this._shadowVec.alpha = smoothstep(-0.02, 0.2, h) * 0.28;
    return this._shadowVec;
  }
}
