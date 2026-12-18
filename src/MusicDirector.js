// Generative Procedural Music Director (Zero Audio Files, Pure WebAudio Motifs Responding to Situation & Mood)

const MODES = {
  peaceful_day: { notes: [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25], stepSec: 0.42, wave: 'triangle', gain: 0.11 }, // C major pentatonic warm Ghibli feel
  dawn_dusk:    { notes: [293.66, 329.63, 392.00, 440.00, 493.88, 587.33, 659.25], stepSec: 0.48, wave: 'sine', gain: 0.11 }, // D warm lyrical
  night_calm:   { notes: [220.00, 261.63, 329.63, 392.00, 440.00, 523.25], stepSec: 0.68, wave: 'sine', gain: 0.08 }, // A minor airy celesta
  abyssal:      { notes: [146.83, 155.56, 174.61, 220.00, 233.08, 293.66], stepSec: 0.50, wave: 'sawtooth', gain: 0.06 }, // Phrygian ominous
  combat:       { notes: [196.00, 233.08, 261.63, 293.66, 349.23, 392.00, 466.16], stepSec: 0.22, wave: 'triangle', gain: 0.11 }, // Driving heroic minor
  resonance:    { notes: [293.66, 369.99, 440.00, 587.33, 659.25, 739.99, 880.00], stepSec: 0.19, wave: 'sawtooth', gain: 0.09 } // Uplifting D major burst
};

const MOTIF_PATTERN = [0, 2, 4, 2, 5, 4, 3, 1, 0, 2, 4, 6, 5, 3, 2, 0];

export class MusicDirector {
  constructor(audioManager) {
    this.audio = audioManager;
    this.currentTheme = 'peaceful_day';
    this._stepAccum = 0;
    this._stepIdx = 0;
    this._barCount = 0;
  }

  _selectTheme(world) {
    const hero = world.hero;
    const hChar = hero?.character;
    if (hChar?.isPlayerControlled) {
      if (hChar.resonanceTimer > 0) return 'resonance';
      // Check nearby hostile combat within 360 units
      if (world.monsters) {
        for (let i = 0; i < world.monsters.monsters.length; i++) {
          const m = world.monsters.monsters[i];
          if (m.hp > 0 && Math.hypot(m.x - hChar.x, m.y - hChar.y) < 360) {
            return 'combat';
          }
        }
      }
      if (hChar.currentIslandId === 'abyssal') return 'abyssal';
    } else if (world.invasions?.alertBanner) {
      return 'combat';
    }

    const sun = world.sun;
    if (sun.nightStrength > 0.45) return 'night_calm';
    if (sun.isDawnOrDusk) return 'dawn_dusk';
    return 'peaceful_day';
  }

  update(dt, world) {
    if (!this.audio?.ctx || this.audio.ctx.state !== 'running' || this.audio.muted || this.audio.volumes.music <= 0.01) {
      return;
    }

    const nextTheme = this._selectTheme(world);
    if (nextTheme !== this.currentTheme) {
      this.currentTheme = nextTheme;
      this._stepAccum = Math.min(this._stepAccum, 0.1);
    }

    const cfg = MODES[this.currentTheme] || MODES.peaceful_day;
    this._stepAccum += dt;
    if (this._stepAccum < cfg.stepSec) return;
    this._stepAccum -= cfg.stepSec;

    const noteIdx = MOTIF_PATTERN[this._stepIdx % MOTIF_PATTERN.length];
    const freq = cfg.notes[noteIdx % cfg.notes.length];
    this._stepIdx++;

    const ctx = this.audio.ctx;
    const dest = this.audio.buses.music;
    const t = ctx.currentTime;

    // Lead melody voice
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = cfg.wave;
    osc.frequency.setValueAtTime(freq, t);

    flt.type = 'lowpass';
    flt.frequency.value = this.currentTheme === 'abyssal' ? 680 : this.currentTheme === 'combat' ? 2100 : 1450;

    const dur = cfg.stepSec * 1.15;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(cfg.gain, t + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(flt);
    flt.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.03);

    // Warm root pad on every 4th beat
    if (this._stepIdx % 4 === 1) {
      const root = cfg.notes[0] * 0.5;
      const pOsc = ctx.createOscillator();
      const pGain = ctx.createGain();
      pOsc.type = 'sine';
      pOsc.frequency.setValueAtTime(root, t);
      const pDur = cfg.stepSec * 3.8;
      pGain.gain.setValueAtTime(0.0001, t);
      pGain.gain.linearRampToValueAtTime(cfg.gain * 0.55, t + 0.14);
      pGain.gain.exponentialRampToValueAtTime(0.0001, t + pDur);
      pOsc.connect(pGain);
      pGain.connect(dest);
      pOsc.start(t);
      pOsc.stop(t + pDur + 0.04);
    }
  }
}
