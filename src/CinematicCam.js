// Letterbox Cinematic Camera & Opening Tour (visits every island while narrating live characters, skippable via Space/Skip)

import { OPENING_CINEMATIC } from './data/story.js';

export class CinematicCam {
  constructor(world, renderer) {
    this.world = world;
    this.renderer = renderer;
    this.active = false;
    this.stops = OPENING_CINEMATIC;
    this.stopIdx = 0;
    this.stopTimer = 0;
    this.charIdx = 0;
    this.typeAccum = 0;
    this.lightningAlpha = 0;
    this.onComplete = null;
    this.onUpdateUI = null;
    this._drumPlayed = false;
  }

  startOpening(onComplete = null) {
    this.active = true;
    this.stops = OPENING_CINEMATIC;
    this.stopIdx = 0;
    this.stopTimer = 0;
    this.charIdx = 0;
    this.typeAccum = 0;
    this.lightningAlpha = 0;
    this.onComplete = onComplete;
    this._drumPlayed = false;
    this._activeFullText = '';
    this._focusCurrentStop();
    if (this.onUpdateUI) this.onUpdateUI();
  }

  get currentStop() {
    return this.active ? this.stops[this.stopIdx] || null : null;
  }

  get fullText() {
    if (this._activeFullText) return this._activeFullText;
    const s = this.currentStop;
    return s ? s.lines.join(' ') : '';
  }

  get visibleText() {
    return this.fullText.slice(0, this.charIdx);
  }

  _focusCurrentStop() {
    const s = this.currentStop;
    if (!s) return;

    let tx = s.target ? s.target.x : 3000;
    let ty = s.target ? s.target.y : 2000;
    const zoom = s.target ? s.target.zoom : s.zoom || 1.3;

    let spotlightLine = '';
    if (s.islandId) {
      const isl = this.world.islandsById.get(s.islandId);
      if (isl) {
        tx = isl.x;
        ty = isl.y;
        // Dwell on a notable live character (ruler, smith, elf, etc.) on this island!
        const resident =
          this.world.characters.find((c) => c.currentIslandId === s.islandId && c.role === 'Ruler') ||
          this.world.characters.find((c) => c.currentIslandId === s.islandId && c.state !== 'Sailing');
        if (resident) {
          tx = resident.x;
          ty = resident.y;
          const rRole = resident.adv ? `Rank ${resident.adv.rank} ${resident.adv.classKey}` : (resident.role || 'resident');
          spotlightLine = ` Below stands ${resident.name}, a ${resident.species} ${rRole}: "${resident.thought}"`;
        }
      }
    } else if (s.id === 'ocean') {
      const pop = this.world.characters?.length || 180;
      spotlightLine = ` Today, ${pop} autonomous characters—Humans, Elves, Orcs, Demihumans, Fairies, Dwarves, Merfolk, and Demons—follow their own free will.`;
    }

    this._activeFullText = s.lines.join(' ') + spotlightLine;
    this.renderer.followId = null;
    this.renderer.panTo(tx, ty, zoom);

    if (s.dramatic) {
      this.world.sun.setTimeFraction(0.78); // Red dusk sky over Abyssal Reach
      this.lightningAlpha = 0.85;
      this.world.audio?.play('demon_rumble');
    } else if (s.id === 'ocean') {
      this.world.sun.setTimeFraction(0.32); // Golden morning sun
    }

    this.world.voice?.speak(this._activeFullText, 'Narrator', s.title);
  }

  _playOminousDrumSynth() {
    if (this._drumPlayed || typeof window === 'undefined') return;
    this._drumPlayed = true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ac = new AudioCtx();
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(75, ac.currentTime);
      osc.frequency.exponentialRampToValueAtTime(34, ac.currentTime + 0.55);
      gain.gain.setValueAtTime(0.14, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.6);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + 0.65);
    } catch {
      // Ignore WebAudio gesture block cleanly
    }
  }

  update(dt) {
    if (!this.active) return;
    const s = this.currentStop;
    if (!s) {
      this.skip();
      return;
    }

    if (this.lightningAlpha > 0) {
      this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 1.4);
    }

    const full = this.fullText;
    if (this.charIdx < full.length) {
      this.typeAccum += dt * 42;
      const step = Math.floor(this.typeAccum);
      if (step > 0) {
        this.typeAccum -= step;
        this.charIdx = Math.min(full.length, this.charIdx + step);
        if (this.onUpdateUI) this.onUpdateUI();
      }
    }

    this.stopTimer += dt;
    const minWait = Math.max(s.dwellSec, full.length / 26);
    const waitingForVoice = Boolean(this.world.voice?.isSpeaking) && this.stopTimer < (minWait + 8);
    if (this.stopTimer >= minWait && !waitingForVoice) {
      this.nextStop();
    }
  }

  nextStop() {
    this.stopIdx++;
    this.stopTimer = 0;
    this.charIdx = 0;
    if (this.stopIdx >= this.stops.length) {
      this.skip();
    } else {
      this._focusCurrentStop();
      if (this.onUpdateUI) this.onUpdateUI();
    }
  }

  skip() {
    if (!this.active) return;
    this.active = false;
    this.lightningAlpha = 0;
    this.world.voice?.stop();
    const cb = this.onComplete;
    this.onComplete = null;
    if (this.onUpdateUI) this.onUpdateUI();
    if (cb) cb();
  }
}
