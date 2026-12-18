// Procedural WebAudio Synthesizer & Spatial Audio Engine (Zero Required Audio Files, Optional /assets/audio Override)

const STORAGE_KEY = 'septalis_audio_settings_v1';
const MAX_VOICES = 16;
const MAX_SPATIAL_DIST = 780;

export const KNOWN_SFX = new Set([
  // Footsteps
  'step_grass', 'step_stone', 'step_sand', 'step_wood', 'step_snow', 'step_run',
  // Combat & Skills
  'sword_swing', 'hit_light', 'hit_heavy', 'block', 'parry', 'dodge', 'jump',
  'arrow', 'bow_twang', 'fireball_cast', 'fireball_hit', 'heal_chime', 'skill_ready',
  'hurt', 'ko', 'respawn',
  // Enemies
  'goblin_cackle', 'orc_grunt', 'wyvern_screech', 'wyvern_wing', 'slime_squelch',
  'demon_rumble', 'enemy_death',
  // World & UI
  'coin', 'item_pickup', 'chest_open', 'door', 'ui_click', 'ui_hover',
  'quest_accept', 'step_complete', 'quest_complete', 'level_up', 'rank_up',
  'resonance_charge', 'resonance_ignite', 'status_ping', 'cutin_whoosh',
  'idle_yawn', 'emote_wave', 'emote_cheer', 'emote_laugh', 'emote_bow',
  // Work & Gathering
  'anvil_hammer', 'pickaxe_clink', 'axe_chop', 'fishing_splash', 'cooking_sizzle',
  'page_turn', 'gather_rustle', 'eat_munch', 'sleep_snore', 'boat_sail'
]);

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.unlocked = false;
    this.muted = false;
    this.volumes = {
      master: 0.72,
      music: 0.42,
      sfx: 0.78,
      ambient: 0.48,
      voice: 0.65
    };
    this._loadSettings();

    this.compressor = null;
    this.buses = {
      master: null,
      music: null,
      sfx: null,
      ambient: null,
      voice: null
    };

    this._noiseBuffer = null;
    this._activeVoices = []; // { endTime, gainNode, score }
    this._fileBuffers = new Map(); // name -> AudioBuffer | 'missing' | 'loading'
    this._ambientVoices = null; // Continuous biome loop nodes (built on unlock)
    this._ambientState = {
      wind: 0, waves: 0, birds: 0, crickets: 0, fire: 0,
      forge: 0, waterfall: 0, market: 0, lava: 0, chimes: 0,
      leaves: 0, boat: 0
    };
    this._ambientEventTimer = 0;
    this._stepToggle = 0;
    this._lastUiHoverAt = 0;
    this.onUnlockChange = null;
  }

  _loadSettings() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed.muted === 'boolean') this.muted = parsed.muted;
      if (parsed.volumes) {
        for (const k of Object.keys(this.volumes)) {
          if (typeof parsed.volumes[k] === 'number') {
            this.volumes[k] = Math.max(0, Math.min(1, parsed.volumes[k]));
          }
        }
      }
    } catch {
      // Ignore corrupt audio prefs
    }
  }

  saveSettings() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ muted: this.muted, volumes: this.volumes }));
      }
    } catch {
      // Ignore quota errors
    }
  }

  setVolume(busKey, val) {
    this.volumes[busKey] = Math.max(0, Math.min(1, Number(val) || 0));
    this._applyBusGains();
    this.saveSettings();
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
    this._applyBusGains();
    this.saveSettings();
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  unlock() {
    if (typeof window === 'undefined') return false;
    if (this._unlocking || (this.unlocked && this.ctx?.state === 'running')) {
      return this.unlocked;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    this._unlocking = true;
    try {
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 6;
        this.compressor.attack.value = 0.004;
        this.compressor.release.value = 0.18;

        this.buses.master = this.ctx.createGain();
        this.buses.music = this.ctx.createGain();
        this.buses.sfx = this.ctx.createGain();
        this.buses.ambient = this.ctx.createGain();
        this.buses.voice = this.ctx.createGain();

        this.buses.music.connect(this.buses.master);
        this.buses.sfx.connect(this.buses.master);
        this.buses.ambient.connect(this.buses.master);
        this.buses.voice.connect(this.buses.master);
        this.buses.master.connect(this.compressor);
        this.compressor.connect(this.ctx.destination);

        this._buildSharedNoiseBuffer();
        this._initAmbientLoops();
        this._applyBusGains();
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().then(() => {
          const prev = this.unlocked;
          this.unlocked = this.ctx.state === 'running';
          if (this.onUnlockChange && this.unlocked && !prev) {
            this.onUnlockChange(this.unlocked);
          }
        }).catch(() => {});
      } else {
        const prev = this.unlocked;
        this.unlocked = this.ctx.state === 'running';
        if (this.onUnlockChange && this.unlocked && !prev) {
          this.onUnlockChange(this.unlocked);
        }
      }
      return this.unlocked;
    } finally {
      this._unlocking = false;
    }
  }

  onVisibilityChange(hidden) {
    if (!this.ctx) return;
    if (hidden) {
      if (this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
    } else if (this.unlocked && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _applyBusGains() {
    if (!this.ctx || !this.buses.master) return;
    const t = this.ctx.currentTime;
    const m = this.muted ? 0 : this.volumes.master;
    this.buses.master.gain.setTargetAtTime(m, t, 0.02);
    this.buses.music.gain.setTargetAtTime(this.volumes.music, t, 0.02);
    this.buses.sfx.gain.setTargetAtTime(this.volumes.sfx, t, 0.02);
    this.buses.ambient.gain.setTargetAtTime(this.volumes.ambient, t, 0.02);
    this.buses.voice.gain.setTargetAtTime(this.volumes.voice, t, 0.02);
  }

  _buildSharedNoiseBuffer() {
    // 2 seconds of reusable white/pink noise so zero buffers allocate per SFX
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.96300 * b1 + white * 0.2965164;
      b2 = 0.57000 * b2 + white * 1.0526913;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 0.22));
    }
    this._noiseBuffer = buf;
  }

  _initAmbientLoops() {
    // Continuous filtered noise generators for Wind, Waves/Waterfall, Fire/Lava (zero GC per frame!)
    const ctx = this.ctx;
    const mkLoop = (filterType, freq, q) => {
      const src = ctx.createBufferSource();
      src.buffer = this._noiseBuffer;
      src.loop = true;
      const flt = ctx.createBiquadFilter();
      flt.type = filterType;
      flt.frequency.value = freq;
      flt.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(flt);
      flt.connect(gain);
      gain.connect(this.buses.ambient);
      src.start();
      return { src, flt, gain };
    };

    this._ambientVoices = {
      wind: mkLoop('bandpass', 420, 0.9),
      waves: mkLoop('lowpass', 580, 0.7),
      waterfall: mkLoop('bandpass', 1150, 0.6),
      fire: mkLoop('bandpass', 2200, 1.4),
      lava: mkLoop('lowpass', 135, 1.2)
    };
  }

  // Optional external audio file override (/assets/audio/<name>.(ogg|mp3|wav))
  _tryPlayOptionalFile(name, destNode, gainScale) {
    if (typeof fetch === 'undefined' || !this.ctx) return false;
    const cached = this._fileBuffers.get(name);
    if (cached && cached !== 'missing' && cached !== 'loading') {
      const src = this.ctx.createBufferSource();
      src.buffer = cached;
      const g = this.ctx.createGain();
      g.gain.value = gainScale;
      src.connect(g);
      g.connect(destNode);
      src.start();
      this._trackVoice(this.ctx.currentTime + cached.duration, g, gainScale);
      return true;
    }
    if (cached === 'missing' || cached === 'loading') return false;

    this._fileBuffers.set(name, 'loading');
    this._probeAudioExtensions(name).then((buf) => {
      this._fileBuffers.set(name, buf || 'missing');
    });
    return false;
  }

  async _probeAudioExtensions(name) {
    for (const ext of ['ogg', 'mp3', 'wav']) {
      try {
        const url = `./assets/audio/${name}.${ext}`;
        const resp = await fetch(url);
        if (!resp.ok) continue;
        const arr = await resp.arrayBuffer();
        return await this.ctx.decodeAudioData(arr);
      } catch {
        // Silent fallback on missing/404 audio
      }
    }
    return null;
  }

  getActiveVoiceCount() {
    if (!this.ctx || !this.unlocked || this.muted) return 0;
    const now = this.ctx.currentTime;
    let sfxCount = 0;
    for (let i = 0; i < this._activeVoices.length; i++) {
      if (this._activeVoices[i].endTime > now) sfxCount++;
    }
    let ambCount = 0;
    if (this._ambientVoices) {
      if (this._ambientState.wind > 0.01) ambCount++;
      if (this._ambientState.waves > 0.01) ambCount++;
      if (this._ambientState.waterfall > 0.01) ambCount++;
      if (this._ambientState.fire > 0.01) ambCount++;
      if (this._ambientState.lava > 0.01) ambCount++;
    }
    return sfxCount + ambCount;
  }

  _trackVoice(endTime, gainNode, score) {
    const now = this.ctx.currentTime;
    for (let i = this._activeVoices.length - 1; i >= 0; i--) {
      if (this._activeVoices[i].endTime <= now) {
        this._activeVoices.splice(i, 1);
      }
    }
    while (this._activeVoices.length >= MAX_VOICES) {
      // Evict quietest or oldest voice
      let dropIdx = 0;
      let worst = Infinity;
      for (let i = 0; i < this._activeVoices.length; i++) {
        const v = this._activeVoices[i];
        const rank = v.score * 2 + (v.endTime - now);
        if (rank < worst) {
          worst = rank;
          dropIdx = i;
        }
      }
      const victim = this._activeVoices.splice(dropIdx, 1)[0];
      try {
        victim.gainNode.gain.setTargetAtTime(0.0001, now, 0.01);
      } catch {
        // Ignore already disconnected node
      }
    }
    this._activeVoices.push({ endTime, gainNode, score });
  }

  // Public SFX trigger (non-spatial UI/player centered)
  play(name, opts = {}) {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return false;
    if (name === 'ui_hover') {
      const now = performance.now();
      if (now - this._lastUiHoverAt < 65) return false;
      this._lastUiHoverAt = now;
    }

    const bus = opts.bus && this.buses[opts.bus] ? this.buses[opts.bus] : this.buses.sfx;
    const gainScale = Math.max(0.02, Math.min(1.5, opts.gain ?? 1));
    const pan = opts.pan ?? 0;

    let dest = bus;
    if (Math.abs(pan) > 0.03 && this.ctx.createStereoPanner) {
      const pNode = this.ctx.createStereoPanner();
      pNode.pan.value = Math.max(-1, Math.min(1, pan));
      pNode.connect(bus);
      dest = pNode;
    }

    if (this._tryPlayOptionalFile(name, dest, gainScale)) return true;
    this._synth(name, dest, gainScale, opts);
    return true;
  }

  // Spatialized world SFX (skips > MAX_SPATIAL_DIST, off-screen & Tier 2/3 agents, pans left/right)
  playSpatial(name, wx, wy, world, opts = {}) {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return false;
    if (opts.entity && opts.entity.simTier >= 2) return false;
    const vb = world?.viewBounds;
    if (vb && (wx < vb.l - 120 || wx > vb.r + 120 || wy < vb.t - 120 || wy > vb.b + 120)) return false;

    const listener = world?.hero?.character?.isPlayerControlled
      ? world.hero.character
      : world?.cameraFocus || { x: 3000, y: 2000 };

    const dx = wx - listener.x;
    const dy = wy - listener.y;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_SPATIAL_DIST) return false;

    const falloff = Math.max(0, 1 - dist / MAX_SPATIAL_DIST);
    const atten = falloff * falloff * (opts.gain ?? 1);
    if (atten < 0.03) return false;

    const pan = Math.max(-0.92, Math.min(0.92, dx / 520));
    return this.play(name, { ...opts, gain: atten, pan });
  }

  // Frame-level continuous Ambient Mixer (strictly <= 3 active loops: wind + waves + dominant biome loop)
  updateAmbient(dt, world) {
    if (!this.ctx || this.ctx.state !== 'running' || !this._ambientVoices || this.muted) return;
    const t = this.ctx.currentTime;
    const listener = world.hero?.character?.isPlayerControlled ? world.hero.character : world.cameraFocus;
    const isSailing = Boolean(world.hero?.character?.isPlayerControlled && world.hero.character.state === 'Sailing');
    const isl = world.hero?.character?.isPlayerControlled
      ? world.islandsById.get(world.hero.character.currentIslandId)
      : this._nearestIsland(listener.x, listener.y, world);

    const sun = world.sun;
    const isNight = sun.nightStrength > 0.35;
    const isDay = sun.daylight > 0.45;
    const distToCenter = isl ? Math.hypot(listener.x - isl.x, listener.y - isl.y) : 999;
    const nearCoast = !isl || distToCenter > (isl.radius * 0.62);

    const s = this._ambientState;
    s.wind = isSailing ? 0.14 : 0.06;
    s.waves = isSailing ? 0.18 : (nearCoast ? 0.12 : 0.03);
    s.waterfall = isl?.id === 'sylvanis' ? 0.12 : 0;
    s.fire = (isl?.id === 'gromgar' || isl?.id === 'stonehammer') ? 0.10 : 0;
    s.lava = isl?.id === 'abyssal' ? 0.16 : 0;

    // Enforce max 3 concurrent ambient loops cleanly (keep wind + waves + 1 strongest island biome loop)
    if (s.lava > 0) { s.fire = 0; s.waterfall = 0; }
    else if (s.waterfall > 0) { s.fire = 0; }

    this._ambientVoices.wind.gain.gain.setTargetAtTime(s.wind, t, 0.35);
    this._ambientVoices.waves.gain.gain.setTargetAtTime(s.waves, t, 0.35);
    this._ambientVoices.waterfall.gain.gain.setTargetAtTime(s.waterfall, t, 0.4);
    this._ambientVoices.fire.gain.gain.setTargetAtTime(s.fire, t, 0.35);
    this._ambientVoices.lava.gain.gain.setTargetAtTime(s.lava, t, 0.4);

    // Sparse ambient intermittent FX (gulls, day birds, night crickets/owls, Feybloom chimes, Stonehammer anvil, Concordia murmur/bell, Wildwood leaves)
    this._ambientEventTimer -= dt;
    if (this._ambientEventTimer <= 0) {
      this._ambientEventTimer = 1.6 + Math.random() * 2.2;
      const roll = Math.random();
      if (isSailing && roll < 0.65) {
        this._tone(110, 82, 0.24, 'triangle', 0.06, this.buses.ambient); // Boat timber creak
      } else if (nearCoast && isDay && roll < 0.42) {
        this._chirp(1450, 1950, 0.22, 0.055, this.buses.ambient); // Coast seagull
      } else if (isl?.id === 'feybloom' && roll < 0.65) {
        this._chime([784, 988, 1175, 1568][Math.floor(Math.random() * 4)], 0.35, 0.06, this.buses.ambient); // Feybloom wind chimes
      } else if (isl?.id === 'stonehammer' && isDay && roll < 0.55) {
        this.play('anvil_hammer', { gain: 0.24, bus: 'ambient', pan: (Math.random() - 0.5) * 0.8 });
      } else if (isl?.id === 'concordia' && isDay && roll < 0.5) {
        this._chime(523.25, 0.45, 0.05, this.buses.ambient); // Concordia plaza bell
      } else if (isl?.id === 'abyssal' && roll < 0.45) {
        this._noiseBurst(0.55, 160, 0.8, 0.14, this.buses.ambient, 0); // Distant thunder rumble
      } else if (isl?.id === 'wildwood' && roll < 0.5) {
        this._noiseBurst(0.32, 950, 1.8, 0.04, this.buses.ambient, (Math.random() - 0.5) * 0.7); // Leaves rustle
      } else if (isNight && isl && isl.id !== 'abyssal' && roll < 0.65) {
        this._chirp(420, 340, 0.28, 0.045, this.buses.ambient); // Night cricket / owl hoot
      } else if (isDay && isl && isl.id !== 'abyssal' && roll < 0.55) {
        this._chirp(1850 + Math.random() * 500, 2350, 0.12, 0.04, this.buses.ambient); // Day songbird
      }
    }
  }

  _nearestIsland(x, y, world) {
    let best = null;
    let bestD = Infinity;
    for (const isl of world.islands) {
      const d = Math.hypot(x - isl.x, y - isl.y);
      if (d < bestD && d < isl.radius * 1.15) {
        bestD = d;
        best = isl;
      }
    }
    return best;
  }

  // Synthesized SFX Recipes (Zero external files)
  _synth(name, dest, g, opts) {
    this._stepToggle = 1 - this._stepToggle;
    const alt = this._stepToggle ? 1.06 : 0.94;

    switch (name) {
      case 'step_grass':
        this._noiseBurst(0.055, 920 * alt, 1.6, 0.12 * g, dest);
        break;
      case 'step_stone':
      case 'step_wood':
        this._tone(165 * alt, 75, 0.055, 'triangle', 0.16 * g, dest);
        break;
      case 'step_sand':
      case 'step_snow':
        this._noiseBurst(0.075, 1650 * alt, 1.2, 0.11 * g, dest);
        break;
      case 'step_run':
        this._noiseBurst(0.06, 1180 * alt, 1.4, 0.18 * g, dest);
        this._tone(140 * alt, 70, 0.05, 'sine', 0.12 * g, dest);
        break;
      case 'sword_swing':
        this._noiseSweep(0.14, 1900, 460, 0.24 * g, dest);
        break;
      case 'hit_light':
        this._tone(165, 52, 0.10, 'triangle', 0.34 * g, dest);
        this._noiseBurst(0.05, 1300, 1.8, 0.18 * g, dest);
        break;
      case 'hit_heavy':
        this._tone(130, 38, 0.19, 'sawtooth', 0.42 * g, dest);
        this._noiseBurst(0.11, 720, 1.1, 0.26 * g, dest);
        break;
      case 'block':
        this._tone(680, 520, 0.14, 'square', 0.18 * g, dest);
        this._tone(1120, 840, 0.16, 'triangle', 0.18 * g, dest);
        break;
      case 'parry':
        this._chime(1318, 0.26, 0.30 * g, dest);
        this._chime(1760, 0.30, 0.26 * g, dest);
        break;
      case 'dodge':
      case 'jump':
        this._noiseSweep(0.16, 480, 1350, 0.20 * g, dest);
        break;
      case 'bow_twang':
        this._tone(210, 145, 0.15, 'triangle', 0.22 * g, dest);
        break;
      case 'arrow':
        this._noiseSweep(0.12, 2600, 950, 0.16 * g, dest);
        break;
      case 'fireball_cast':
        this._noiseSweep(0.24, 340, 1180, 0.26 * g, dest);
        this._tone(240, 420, 0.2, 'sawtooth', 0.14 * g, dest);
        break;
      case 'fireball_hit':
        this._noiseBurst(0.24, 320, 0.8, 0.32 * g, dest);
        this._tone(120, 42, 0.22, 'sawtooth', 0.25 * g, dest);
        break;
      case 'heal_chime':
        this._arpeggio([523.25, 659.25, 783.99, 1046.5], 0.06, 0.20 * g, 'sine', dest);
        break;
      case 'skill_ready':
        this._chime(1174, 0.15, 0.16 * g, dest);
        break;
      case 'hurt':
        this._tone(220, 110, 0.14, 'sawtooth', 0.26 * g, dest);
        break;
      case 'ko':
        this._arpeggio([330, 262, 196, 131], 0.09, 0.24 * g, 'triangle', dest);
        break;
      case 'respawn':
        this._arpeggio([392, 494, 587, 784], 0.07, 0.22 * g, 'sine', dest);
        break;
      case 'goblin_cackle':
        this._chirp(620, 940, 0.09, 0.16 * g, dest);
        setTimeout(() => this.ctx && this._chirp(690, 1020, 0.08, 0.14 * g, dest), 95);
        break;
      case 'orc_grunt':
        this._tone(118, 72, 0.22, 'sawtooth', 0.26 * g, dest);
        break;
      case 'wyvern_screech':
        this._chirp(980, 1480, 0.24, 0.22 * g, dest);
        break;
      case 'wyvern_wing':
        this._noiseSweep(0.20, 280, 120, 0.22 * g, dest);
        break;
      case 'slime_squelch':
        this._chirp(360, 190, 0.11, 0.18 * g, dest);
        break;
      case 'demon_rumble':
        this._tone(85, 52, 0.35, 'sawtooth', 0.28 * g, dest);
        break;
      case 'enemy_death':
        this._noiseSweep(0.18, 920, 210, 0.20 * g, dest);
        break;
      case 'coin':
      case 'item_pickup':
        this._chime(1318, 0.09, 0.20 * g, dest);
        setTimeout(() => this.ctx && this._chime(1760, 0.16, 0.20 * g, dest), 65);
        break;
      case 'chest_open':
        this._arpeggio([440, 554, 659, 880], 0.07, 0.22 * g, 'triangle', dest);
        break;
      case 'door':
        this._tone(160, 105, 0.14, 'square', 0.12 * g, dest);
        break;
      case 'ui_click':
        this._tone(740, 520, 0.04, 'sine', 0.15 * g, dest);
        break;
      case 'ui_hover':
        this._tone(920, 960, 0.025, 'sine', 0.06 * g, dest);
        break;
      case 'quest_accept':
        this._arpeggio([440, 587, 784], 0.06, 0.22 * g, 'triangle', dest);
        break;
      case 'step_complete':
        this._arpeggio([587.3, 739.99, 880], 0.055, 0.22 * g, 'sine', dest);
        break;
      case 'quest_complete':
        this._arpeggio([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.075, 0.26 * g, 'triangle', dest);
        break;
      case 'level_up':
      case 'rank_up':
        this._arpeggio([440, 554.37, 659.25, 880, 1108.7], 0.07, 0.26 * g, 'sine', dest);
        break;
      case 'resonance_charge':
        this._chime(660 + (opts.pitchBoost || 0) * 260, 0.14, 0.14 * g, dest);
        break;
      case 'resonance_ignite':
        this._arpeggio([392, 523.25, 659.25, 987.77, 1318.5], 0.05, 0.28 * g, 'sawtooth', dest);
        this._noiseSweep(0.45, 220, 2200, 0.22 * g, dest);
        break;
      case 'status_ping':
        this._chime(987.77, 0.18, 0.18 * g, dest);
        break;
      case 'cutin_whoosh':
        this._noiseSweep(0.32, 300, 2400, 0.30 * g, dest);
        this._tone(110, 48, 0.22, 'sawtooth', 0.28 * g, dest);
        break;
      case 'anvil_hammer':
        this._chime(1420 * alt, 0.24, 0.24 * g, dest);
        this._tone(210, 90, 0.08, 'triangle', 0.18 * g, dest);
        break;
      case 'pickaxe_clink':
        this._chime(1820 * alt, 0.16, 0.22 * g, dest);
        break;
      case 'axe_chop':
        this._tone(145, 58, 0.09, 'square', 0.22 * g, dest);
        this._noiseBurst(0.06, 900, 1.5, 0.18 * g, dest);
        break;
      case 'fishing_splash':
        this._noiseSweep(0.22, 1600, 380, 0.22 * g, dest);
        break;
      case 'cooking_sizzle':
        this._noiseBurst(0.28, 3400, 1.2, 0.18 * g, dest);
        break;
      case 'page_turn':
        this._noiseSweep(0.11, 2100, 3200, 0.15 * g, dest);
        break;
      case 'gather_rustle':
      case 'boat_sail':
        this._noiseBurst(0.14, 1450, 1.4, 0.15 * g, dest);
        break;
      case 'eat_munch':
        this._noiseBurst(0.08, 1100, 2.0, 0.14 * g, dest);
        break;
      case 'idle_yawn':
      case 'sleep_snore':
        this._chirp(280, 195, 0.35, 0.07 * g, dest);
        break;
      case 'emote_wave':
      case 'emote_bow':
        this._chime(740, 0.10, 0.11 * g, dest);
        break;
      case 'emote_cheer':
      case 'emote_laugh':
        this._arpeggio([659, 784, 988], 0.055, 0.16 * g, 'sine', dest);
        break;
      default:
        this._tone(520, 440, 0.08, 'sine', 0.12 * g, dest);
        break;
    }
  }

  _tone(fStart, fEnd, dur, type, gainVal, dest) {
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(fStart, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), t + dur);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainVal, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
    this._trackVoice(t + dur, g, gainVal);
  }

  _chirp(f0, f1, dur, gainVal, dest) {
    this._tone(f0, f1, dur, 'sine', gainVal, dest);
  }

  _chime(freq, dur, gainVal, dest) {
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainVal, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
    this._trackVoice(t + dur, g, gainVal);
  }

  _arpeggio(freqs, stepSec, gainVal, type, dest) {
    const baseT = this.ctx.currentTime;
    freqs.forEach((f, idx) => {
      const t = baseT + idx * stepSec;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(gainVal, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + 0.25);
      this._trackVoice(t + 0.25, g, gainVal);
    });
  }

  _noiseBurst(dur, freq, q, gainVal, dest, panOffset = 0) {
    if (!this._noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = freq;
    flt.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt);
    flt.connect(g);
    if (panOffset && this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = panOffset;
      g.connect(p);
      p.connect(dest);
    } else {
      g.connect(dest);
    }
    src.start(t, Math.random() * 0.8, dur + 0.03);
    this._trackVoice(t + dur, g, gainVal);
  }

  _noiseSweep(dur, fStart, fEnd, gainVal, dest) {
    if (!this._noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(fStart, t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), t + dur);
    flt.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(dest);
    src.start(t, Math.random() * 0.5, dur + 0.03);
    this._trackVoice(t + dur, g, gainVal);
  }
}
