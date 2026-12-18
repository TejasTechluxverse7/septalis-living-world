// VoiceDirector: Queued SpeechSynthesis + Optional /assets/audio/voice/<speaker>/<lineId>.* Override + Subtitle Timer Fallback

import { OPENING_LINES_BY_ID } from '../data/opening_script.js';
import { VOICE_PROFILES, clampVoicePitch, clampVoiceRate, getVoiceProfile } from './VoiceProfiles.js';

const STORAGE_KEY = 'septalis_voice_director_v1';

function sanitizePathSegment(s) {
  return String(s || 'narrator')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'narrator';
}

function classifyVoiceGender(voice) {
  const n = `${voice?.name || ''} ${voice?.lang || ''}`.toLowerCase();
  if (/female|woman|girl|aria|jenny|zira|samantha|victoria|susan|hazel|libby|sonia|ava|emma|clara|helena|catherine/.test(n)) {
    return 'female';
  }
  if (/male|man|boy|david|mark|guy|ryan|andrew|brian|daniel|george|alex|james|liam|christopher/.test(n)) {
    return 'male';
  }
  return 'any';
}

export function splitTextChunks(text, maxLen = 190) {
  const clean = String(text || '').trim().replace(/\s+/g, ' ');
  if (!clean) return [];
  const rawSentences = clean.match(/[^.!?…]+(?:[.!?…]+|$)/g) || [clean];
  const chunks = [];
  let offset = 0;

  for (const sRaw of rawSentences) {
    const trimmed = sRaw.trim();
    if (!trimmed) continue;
    const foundAt = clean.indexOf(trimmed, offset);
    const baseOffset = foundAt >= 0 ? foundAt : offset;

    if (trimmed.length <= maxLen) {
      chunks.push({ text: trimmed, offset: baseOffset });
      offset = baseOffset + trimmed.length;
    } else {
      // Split long clause on comma/semicolon or spaces under maxLen so Chrome/Edge 15s cap never cuts off
      const words = trimmed.split(' ');
      let cur = '';
      let curStart = baseOffset;
      for (const w of words) {
        if ((cur + ' ' + w).trim().length > maxLen && cur.length > 0) {
          chunks.push({ text: cur.trim(), offset: curStart });
          curStart += cur.length + 1;
          cur = w;
        } else {
          cur = cur ? `${cur} ${w}` : w;
        }
      }
      if (cur.trim()) {
        chunks.push({ text: cur.trim(), offset: curStart });
      }
      offset = baseOffset + trimmed.length;
    }
  }
  return chunks.length ? chunks : [{ text: clean, offset: 0 }];
}

export function tokenizeWords(text) {
  const out = [];
  const re = /\S+/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    out.push({ word: m[0], start: m.index, end: m.index + m[0].length });
  }
  return out;
}

export class VoiceDirector {
  constructor(audioManager = null) {
    this.audio = audioManager;

    this.settings = {
      voiceEnabled: true,
      characterVoicesEnabled: true,
      subtitlesEnabled: true,
      accentSfxEnabled: true,
      volume: 0.92,
      narratorVoiceName: '',
      narratorPitch: VOICE_PROFILES.Narrator.pitch,
      narratorRate: VOICE_PROFILES.Narrator.rate,
      autoCharacterVoice: false
    };
    this._loadSettings();

    this.voices = [];
    this.narratorVoice = null;
    this.speakerVoices = new Map(); // speakerName -> SpeechSynthesisVoice | null
    this.speechUnlocked = false;
    this.paused = false;

    this._queue = [];
    this._activeJob = null;
    this._isProcessing = false;
    this._keepAliveTimer = null;
    this._activeFallbackTimer = null;
    this._activeWordTimer = null;
    this._activeAudioSrc = null;
    this._fileProbeCache = new Map(); // url -> AudioBuffer | null
    this._seq = 0;

    // Live telemetry for HUD + F4 Debug Panel
    this.isSpeaking = false;
    this.currentSpeaker = '';
    this.currentSubtitle = '';
    this.currentLineId = '';
    this.lastMode = 'idle'; // 'file' | 'tts' | 'subtitle-timer'
    this.lastError = 'None';
    this.onVoicesUpdated = null;
    this.onStateChange = null;

    this._initVoices();
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', () => this.cancel());
    }
  }

  get supported() {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  }

  // Alias properties for seamless compatibility with older VoiceNarrator consumers
  get enabled() { return this.settings.voiceEnabled; }
  set enabled(v) { this.setSetting('voiceEnabled', Boolean(v)); }
  get autoCharacterVoice() { return this.settings.autoCharacterVoice; }
  set autoCharacterVoice(v) { this.setSetting('autoCharacterVoice', Boolean(v)); }

  _loadSettings() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      if (!raw) return;
      const p = JSON.parse(raw);
      if (typeof p.voiceEnabled === 'boolean') this.settings.voiceEnabled = p.voiceEnabled;
      if (typeof p.characterVoicesEnabled === 'boolean') this.settings.characterVoicesEnabled = p.characterVoicesEnabled;
      if (typeof p.subtitlesEnabled === 'boolean') this.settings.subtitlesEnabled = p.subtitlesEnabled;
      if (typeof p.accentSfxEnabled === 'boolean') this.settings.accentSfxEnabled = p.accentSfxEnabled;
      if (typeof p.volume === 'number') this.settings.volume = Math.max(0, Math.min(1, p.volume));
      if (typeof p.narratorVoiceName === 'string') this.settings.narratorVoiceName = p.narratorVoiceName;
      if (typeof p.narratorPitch === 'number') this.settings.narratorPitch = clampVoicePitch(p.narratorPitch);
      if (typeof p.narratorRate === 'number') this.settings.narratorRate = clampVoiceRate(p.narratorRate);
      if (typeof p.autoCharacterVoice === 'boolean') this.settings.autoCharacterVoice = p.autoCharacterVoice;
    } catch {
      // Ignore storage failures
    }
  }

  saveSettings() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
      }
    } catch {
      // Ignore quota errors
    }
  }

  setSetting(key, value) {
    if (key === 'narratorPitch') this.settings.narratorPitch = clampVoicePitch(value);
    else if (key === 'narratorRate') this.settings.narratorRate = clampVoiceRate(value);
    else if (key === 'volume') this.settings.volume = Math.max(0, Math.min(1, Number(value) || 0));
    else if (key in this.settings) this.settings[key] = value;

    if (key === 'narratorVoiceName') {
      this._assignVoices();
    }
    if (key === 'voiceEnabled' && !this.settings.voiceEnabled) {
      // Allow subtitles to keep flowing when disabled mid-stream, or stop active TTS cleanly
      this._stopAudioOnly();
    }
    this.saveSettings();
    if (this.onStateChange) this.onStateChange();
    return this.settings[key];
  }

  setEnabled(flag) {
    const val = this.setSetting('voiceEnabled', Boolean(flag));
    if (!val) this.cancel();
    return val;
  }

  toggleEnabled() {
    return this.setEnabled(!this.settings.voiceEnabled);
  }

  _initVoices() {
    if (!this.supported) return;
    const refresh = () => {
      try {
        const list = window.speechSynthesis.getVoices() || [];
        this.voices = list;
        this._assignVoices();
        if (this.onVoicesUpdated) this.onVoicesUpdated(this.voices);
      } catch (err) {
        this.lastError = String(err?.message || err);
      }
    };
    refresh();
    try {
      window.speechSynthesis.addEventListener?.('voiceschanged', refresh);
    } catch {
      window.speechSynthesis.onvoiceschanged = refresh;
    }
  }

  _assignVoices() {
    const all = this.voices || [];
    if (!all.length) {
      this.narratorVoice = null;
      this.speakerVoices.clear();
      return;
    }

    const enVoices = all.filter((v) => String(v.lang || '').toLowerCase().startsWith('en'));
    const pool = enVoices.length ? enVoices : all;

    // 1. Saved narrator voice -> 2. English Natural/Online -> 3. Google/Microsoft en-* -> 4. any en -> 5. default
    let nar = this.settings.narratorVoiceName
      ? all.find((v) => v.name === this.settings.narratorVoiceName)
      : null;

    if (!nar) {
      nar =
        enVoices.find((v) => /\b(natural|online)\b/i.test(v.name)) ||
        enVoices.find((v) => /\b(google|microsoft)\b/i.test(v.name)) ||
        enVoices[0] ||
        all.find((v) => v.default) ||
        all[0];
    }
    this.narratorVoice = nar || null;

    // Persist automatic choice if none explicitly saved
    if (this.narratorVoice && !this.settings.narratorVoiceName) {
      this.settings.narratorVoiceName = this.narratorVoice.name;
      this.saveSettings();
    }

    // Separate character voice pools avoiding narrator voice whenever >= 2 voices exist
    const nonNarrator = pool.filter((v) => !this.narratorVoice || v.name !== this.narratorVoice.name);
    const charPool = nonNarrator.length > 0 ? nonNarrator : pool;
    const males = charPool.filter((v) => classifyVoiceGender(v) === 'male');
    const females = charPool.filter((v) => classifyVoiceGender(v) === 'female');

    this.speakerVoices.clear();
    let mIdx = 0;
    let fIdx = 0;
    let aIdx = 0;

    for (const [speaker, prof] of Object.entries(VOICE_PROFILES)) {
      if (speaker === 'Narrator') {
        this.speakerVoices.set('Narrator', this.narratorVoice);
        continue;
      }
      let picked = null;
      if (prof.voiceHint === 'male' && males.length) {
        picked = males[mIdx++ % males.length];
      } else if (prof.voiceHint === 'female' && females.length) {
        picked = females[fIdx++ % females.length];
      } else {
        picked = charPool[aIdx++ % charPool.length];
      }
      this.speakerVoices.set(speaker, picked || this.narratorVoice || all[0] || null);
    }
  }

  getVoiceForProfile(profile) {
    if (!this.voices.length) return null;
    if (profile.speaker === 'Narrator') return this.narratorVoice;
    return this.speakerVoices.get(profile.speaker) || this.speakerVoices.get(profile.species) || this.narratorVoice || this.voices[0];
  }

  unlockSpeech({ skipAudioUnlock = false } = {}) {
    if (this._unlockingSpeech || this.speechUnlocked) return this.speechUnlocked;
    this._unlockingSpeech = true;
    try {
      if (!skipAudioUnlock && this.audio && !this.audio.unlocked) {
        this.audio.unlock();
      }
      if (!this.supported) return false;
      this._initVoices();
      const synth = window.speechSynthesis;
      // Silent empty utterance inside user gesture satisfies browser SpeechSynthesis gate
      const warm = new SpeechSynthesisUtterance('');
      warm.volume = 0;
      synth.speak(warm);
      this.speechUnlocked = true;
      return true;
    } catch (err) {
      this.lastError = String(err?.message || err);
      return false;
    } finally {
      this._unlockingSpeech = false;
    }
  }

  onUserUnlock() {
    this.unlockSpeech({ skipAudioUnlock: true });
  }

  getEffectiveVolume(profile = null) {
    if (!this.settings.voiceEnabled || this.audio?.muted) return 0;
    const m = this.audio?.volumes?.master ?? 0.72;
    const busV = this.audio?.volumes?.voice ?? 0.75;
    const pv = profile?.volume ?? 1.0;
    return Math.max(0, Math.min(1, m * busV * this.settings.volume * pv * 1.25));
  }

  /**
   * Speak a line (by ID, line object, or raw text), strictly queued (no overlap).
   * Returns a Promise resolving with { id, speaker, mode, cancelled }.
   */
  speak(lineIdOrObjOrText, profileOrKey = null, callbacksOrSpeaker = {}) {
    let lineId = '';
    let text = '';
    let speaker = 'Narrator';
    let speciesFallback = 'Human';
    let callbacks = {};

    if (typeof callbacksOrSpeaker === 'string') {
      // Backwards-compatible call: speak(text, 'Goblin', 'Pip Crankbolt')
      text = String(lineIdOrObjOrText || '').trim();
      speaker = callbacksOrSpeaker || (typeof profileOrKey === 'string' ? profileOrKey : 'Narrator');
      speciesFallback = typeof profileOrKey === 'string' ? profileOrKey : 'Human';
    } else {
      callbacks = callbacksOrSpeaker || {};
      if (typeof lineIdOrObjOrText === 'object' && lineIdOrObjOrText !== null) {
        lineId = lineIdOrObjOrText.id || '';
        text = String(lineIdOrObjOrText.text || '').trim();
        speaker = lineIdOrObjOrText.speaker || 'Narrator';
        speciesFallback = lineIdOrObjOrText.species || 'Human';
      } else {
        const str = String(lineIdOrObjOrText || '').trim();
        const scriptEntry = OPENING_LINES_BY_ID[str];
        if (scriptEntry) {
          lineId = scriptEntry.id;
          text = scriptEntry.text;
          speaker = scriptEntry.speaker;
          speciesFallback = getVoiceProfile(speaker).species || 'Human';
        } else {
          text = str;
          speaker = (typeof profileOrKey === 'object' ? profileOrKey?.speaker : profileOrKey) || 'Narrator';
          speciesFallback = (typeof profileOrKey === 'object' ? profileOrKey?.species : profileOrKey) || 'Human';
        }
      }
    }

    if (!text) {
      return Promise.resolve({ id: lineId, speaker, mode: 'empty', cancelled: false });
    }

    const baseProf = getVoiceProfile(speaker, speciesFallback);
    const profile = typeof profileOrKey === 'object' && profileOrKey !== null
      ? { ...baseProf, ...profileOrKey }
      : { ...baseProf };

    if (speaker === 'Narrator') {
      profile.pitch = this.settings.narratorPitch;
      profile.rate = this.settings.narratorRate;
    }

    // Legacy immediate replacement mode when third arg was a string (HUD/dialogue clicks)
    if (typeof callbacksOrSpeaker === 'string') {
      this.cancel();
    }

    return new Promise((resolve) => {
      this._queue.push({
        seq: ++this._seq,
        id: lineId || `line_${this._seq}`,
        speaker,
        text,
        profile,
        callbacks,
        resolve,
        cancelled: false
      });
      this._pumpQueue();
    });
  }

  async _pumpQueue() {
    if (this._isProcessing) return;
    this._isProcessing = true;

    while (this._queue.length > 0) {
      if (this.paused) {
        await new Promise((r) => setTimeout(r, 80));
        continue;
      }
      const job = this._queue.shift();
      if (!job || job.cancelled) continue;
      this._activeJob = job;

      const res = await this._runJob(job);
      this._activeJob = null;
      job.resolve(res);
    }

    this._isProcessing = false;
    this.isSpeaking = false;
    if (this.onStateChange) this.onStateChange();
  }

  async _runJob(job) {
    const { id, speaker, text, profile, callbacks } = job;
    this.isSpeaking = true;
    this.currentSpeaker = speaker;
    this.currentSubtitle = text;
    this.currentLineId = id;
    if (this.onStateChange) this.onStateChange();

    const words = tokenizeWords(text);
    const fireWord = (charIndex, charLength = 0) => {
      if (job.cancelled || !callbacks?.onWord) return;
      let wordIdx = words.findIndex((w) => charIndex >= w.start && charIndex < w.end);
      if (wordIdx < 0) {
        wordIdx = words.findIndex((w) => w.end > charIndex);
      }
      callbacks.onWord({
        charIndex,
        charLength,
        wordIndex: Math.max(0, wordIdx),
        words
      });
    };

    if (callbacks?.onStart) {
      callbacks.onStart({ id, speaker, text, profile, words });
    }

    // Play subtle synthesized accent flavor at line start if AudioContext is live
    this._playAccentFlavor(profile);

    // 1. Optional pre-recorded file override (/assets/audio/voice/<speaker>/<lineId>.mp3|ogg|wav)
    const isCharMuted = speaker !== 'Narrator' && !this.settings.characterVoicesEnabled;
    const effectiveVol = this.getEffectiveVolume(profile);

    if (id && !id.startsWith('line_') && this.settings.voiceEnabled && !isCharMuted && effectiveVol > 0.01 && this.audio?.ctx) {
      const buf = await this._probeLineAudio(speaker, id);
      if (job.cancelled) {
        if (callbacks?.onEnd) callbacks.onEnd({ id, speaker, cancelled: true });
        return { id, speaker, mode: 'file', cancelled: true };
      }
      if (buf) {
        this.lastMode = 'file';
        await this._playAudioBuffer(buf, effectiveVol, job, words, fireWord);
        if (callbacks?.onEnd) callbacks.onEnd({ id, speaker, cancelled: job.cancelled, mode: 'file' });
        return { id, speaker, mode: 'file', cancelled: job.cancelled };
      }
    }

    // 2. Web Speech API with sentence chunking & 10s keep-alive (if enabled, unlocked/supported, >0 vol)
    const canSpeakTTS =
      this.supported &&
      this.settings.voiceEnabled &&
      !isCharMuted &&
      effectiveVol > 0.01 &&
      !this._ttsHardFailed;

    if (canSpeakTTS) {
      this.lastMode = 'tts';
      const ttsResult = await this._speakChunksTTS(job, profile, effectiveVol, fireWord);
      if (job.cancelled) {
        if (callbacks?.onEnd) callbacks.onEnd({ id, speaker, cancelled: true, mode: 'tts' });
        return { id, speaker, mode: 'tts', cancelled: true };
      }
      if (ttsResult.ok) {
        if (callbacks?.onEnd) callbacks.onEnd({ id, speaker, cancelled: false, mode: 'tts' });
        return { id, speaker, mode: 'tts', cancelled: false };
      }
      // If browser blocks TTS (e.g., not yet unlocked or zero voices available cleanly), fall through seamlessly to subtitle timer!
    }

    // 3. Timed reading fallback (~15 characters per second) so opening never stalls when muted or unsupported
    this.lastMode = 'subtitle-timer';
    await this._runSubtitleTimer(job, words, fireWord);
    if (callbacks?.onEnd) callbacks.onEnd({ id, speaker, cancelled: job.cancelled, mode: 'subtitle-timer' });
    return { id, speaker, mode: 'subtitle-timer', cancelled: job.cancelled };
  }

  async _probeLineAudio(speaker, lineId) {
    if (typeof fetch === 'undefined' || !this.audio?.ctx) return null;
    const rawSpeaker = String(speaker || 'Narrator').trim();
    const cleanFolder = sanitizePathSegment(rawSpeaker);
    const folders = cleanFolder === rawSpeaker ? [cleanFolder] : [cleanFolder, encodeURIComponent(rawSpeaker)];
    const cacheKey = `${cleanFolder}/${lineId}`;
    if (this._fileProbeCache.has(cacheKey)) {
      return this._fileProbeCache.get(cacheKey);
    }

    for (const folder of folders) {
      for (const ext of ['mp3', 'ogg', 'wav']) {
        const url = `./assets/audio/voice/${folder}/${lineId}.${ext}`;
        try {
          const res = await fetch(url);
          if (!res.ok) continue;
          const arr = await res.arrayBuffer();
          const decoded = await this.audio.ctx.decodeAudioData(arr);
          this._fileProbeCache.set(cacheKey, decoded);
          return decoded;
        } catch {
          // Missing or undecodable optional file -> silently try next candidate
        }
      }
    }
    this._fileProbeCache.set(cacheKey, null);
    return null;
  }

  _playAudioBuffer(buf, vol, job, words, fireWord) {
    return new Promise((resolve) => {
      try {
        const ctx = this.audio.ctx;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const g = ctx.createGain();
        g.gain.value = Math.min(1.2, vol);
        src.connect(g);
        g.connect(this.audio.buses.voice || ctx.destination);
        this._activeAudioSrc = src;

        const durMs = Math.max(400, (buf.duration || 2) * 1000);
        const tStart = performance.now();
        this._activeWordTimer = setInterval(() => {
          if (job.cancelled || this.paused) return;
          const p = Math.min(0.99, (performance.now() - tStart) / durMs);
          if (words.length) {
            const wi = Math.min(words.length - 1, Math.floor(p * words.length));
            fireWord(words[wi].start, words[wi].word.length);
          }
        }, 120);

        const done = () => {
          clearInterval(this._activeWordTimer);
          this._activeWordTimer = null;
          if (this._activeAudioSrc === src) this._activeAudioSrc = null;
          resolve();
        };

        src.onended = done;
        job._cancelHook = () => {
          try { src.stop(); } catch {}
          done();
        };
        src.start(0);
      } catch (err) {
        this.lastError = String(err?.message || err);
        resolve();
      }
    });
  }

  _speakChunksTTS(job, profile, vol, fireWord) {
    const chunks = splitTextChunks(job.text, 190);
    const synth = window.speechSynthesis;
    const assignedVoice = this.getVoiceForProfile(profile);

    return new Promise((resolve) => {
      let idx = 0;
      let startedAny = false;
      let settled = false;

      const clearKeepAlive = () => {
        if (this._keepAliveTimer) {
          clearInterval(this._keepAliveTimer);
          this._keepAliveTimer = null;
        }
      };

      const finish = (ok) => {
        if (settled) return;
        settled = true;
        clearKeepAlive();
        resolve({ ok });
      };

      job._cancelHook = () => {
        try { synth.cancel(); } catch {}
        finish(false);
      };

      // Chrome/Edge workaround: resume every 10s so speech never freezes after ~15s
      this._keepAliveTimer = setInterval(() => {
        if (job.cancelled || settled) return;
        try {
          if (synth.speaking && !synth.paused) {
            synth.resume();
          }
        } catch {}
      }, 10000);

      const nextChunk = () => {
        if (job.cancelled || settled) {
          finish(false);
          return;
        }
        if (idx >= chunks.length) {
          finish(true);
          return;
        }

        const chunk = chunks[idx++];
        const utt = new SpeechSynthesisUtterance(chunk.text);
        if (assignedVoice) utt.voice = assignedVoice;
        utt.pitch = clampVoicePitch(profile.pitch);
        utt.rate = clampVoiceRate(profile.rate);
        utt.volume = vol;

        // Fallback safety guard in case browser swallows onend after autoplay refusal
        const maxWaitMs = Math.max(4500, ((chunk.text.length / Math.max(0.5, utt.rate)) / 8) * 1000 + 4000);
        let watchdog = setTimeout(() => {
          if (!startedAny && !job.cancelled) {
            this.lastError = 'TTS stalled before onstart; using timed subtitles';
            try { synth.cancel(); } catch {}
            finish(false);
          } else if (!job.cancelled) {
            nextChunk();
          }
        }, maxWaitMs);

        utt.onstart = () => {
          startedAny = true;
        };
        utt.onboundary = (e) => {
          if (job.cancelled) return;
          if (e.name === 'word' || e.charIndex !== undefined) {
            fireWord(chunk.offset + (e.charIndex || 0), e.charLength || 0);
          }
        };
        utt.onend = () => {
          clearTimeout(watchdog);
          if (!job.cancelled) nextChunk();
        };
        utt.onerror = (e) => {
          clearTimeout(watchdog);
          const errCode = e?.error || 'tts-error';
          if (errCode !== 'interrupted' && errCode !== 'canceled') {
            this.lastError = `TTS ${errCode}`;
          }
          if (!startedAny) {
            finish(false);
          } else {
            nextChunk();
          }
        };

        try {
          if (idx === 1 && !synth.paused) synth.cancel();
          synth.speak(utt);
        } catch (err) {
          clearTimeout(watchdog);
          this.lastError = String(err?.message || err);
          finish(false);
        }
      };

      nextChunk();
    });
  }

  _runSubtitleTimer(job, words, fireWord) {
    // 15 chars per second readable fallback pacing
    const rateScale = clampVoiceRate(job.profile?.rate || 1.0);
    const totalMs = Math.max(1800, ((job.text.length / 15) / Math.max(0.75, Math.min(1.2, rateScale))) * 1000);

    return new Promise((resolve) => {
      let elapsed = 0;
      const stepMs = 80;

      const finish = () => {
        if (this._activeFallbackTimer) {
          clearInterval(this._activeFallbackTimer);
          this._activeFallbackTimer = null;
        }
        resolve();
      };

      job._cancelHook = finish;

      this._activeFallbackTimer = setInterval(() => {
        if (job.cancelled) {
          finish();
          return;
        }
        if (this.paused) return;
        elapsed += stepMs;
        const p = Math.min(1, elapsed / totalMs);
        if (words.length) {
          const wi = Math.min(words.length - 1, Math.floor(p * words.length));
          fireWord(words[wi].start, words[wi].word.length);
        }
        if (elapsed >= totalMs) {
          finish();
        }
      }, stepMs);
    });
  }

  _playAccentFlavor(profile) {
    if (!this.settings.accentSfxEnabled || !this.settings.voiceEnabled || !this.audio?.ctx || !this.audio.unlocked || this.audio.muted) {
      return;
    }
    // Disable synthesized voice accents cleanly whenever frame time > 20 ms
    if (typeof window !== 'undefined' && window.__septalisPerf && window.__septalisPerf.avgFrameMs > 20) {
      return;
    }
    const kind = profile?.accentSfx;
    if (!kind) return;

    try {
      const ctx = this.audio.ctx;
      const t = ctx.currentTime;
      const dest = this.audio.buses.voice || ctx.destination;

      if (kind === 'demon_drone') {
        // Low menacing sub + delayed dark echo for Demon King Malakor / demons
        const osc = ctx.createOscillator();
        const flt = ctx.createBiquadFilter();
        const g = ctx.createGain();
        const delay = ctx.createDelay(0.4);
        const fb = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(72, t);
        osc.frequency.exponentialRampToValueAtTime(48, t + 0.8);
        flt.type = 'lowpass';
        flt.frequency.value = 260;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.08, t + 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
        delay.delayTime.value = 0.14;
        fb.gain.value = 0.35;
        osc.connect(flt);
        flt.connect(g);
        g.connect(dest);
        g.connect(delay);
        delay.connect(fb);
        fb.connect(delay);
        delay.connect(dest);
        osc.start(t);
        osc.stop(t + 0.95);
      } else if (kind === 'fairy_chime' || kind === 'elf_chime' || kind === 'fox_chime' || kind === 'magic_shimmer') {
        const freqs = kind === 'fairy_chime' ? [988, 1318, 1568] : kind === 'magic_shimmer' ? [587, 880, 1174] : [659, 880];
        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, t + idx * 0.055);
          g.gain.setValueAtTime(0.045, t + idx * 0.055);
          g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.055 + 0.32);
          osc.connect(g);
          g.connect(dest);
          osc.start(t + idx * 0.055);
          osc.stop(t + idx * 0.055 + 0.34);
        });
      } else if (kind === 'goblin_chirp') {
        this.audio.play('goblin_cackle', { bus: 'voice', gain: 0.28 });
      } else if (kind === 'orc_rumble') {
        this.audio.play('orc_grunt', { bus: 'voice', gain: 0.34 });
      } else if (kind === 'forge_clink') {
        this.audio.play('anvil_hammer', { bus: 'voice', gain: 0.26 });
      } else if (kind === 'water_chime') {
        this.audio.play('heal_chime', { bus: 'voice', gain: 0.24 });
      } else if (kind === 'noble_brass') {
        this.audio.play('status_ping', { bus: 'voice', gain: 0.24 });
      }
    } catch {
      // Ignore synth hiccup gracefully
    }
  }

  _stopAudioOnly() {
    if (this._activeAudioSrc) {
      try { this._activeAudioSrc.stop(); } catch {}
      this._activeAudioSrc = null;
    }
    if (this._keepAliveTimer) {
      clearInterval(this._keepAliveTimer);
      this._keepAliveTimer = null;
    }
    if (this.supported) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
  }

  skipLine() {
    if (!this._activeJob) return;
    this._activeJob.cancelled = true;
    if (this._activeJob._cancelHook) this._activeJob._cancelHook();
  }

  pause() {
    this.paused = true;
    if (this.supported) {
      try { window.speechSynthesis.pause(); } catch {}
    }
  }

  resume() {
    this.paused = false;
    if (this.supported) {
      try { window.speechSynthesis.resume(); } catch {}
    }
  }

  cancel() {
    this.paused = false;
    this.isSpeaking = false;
    this.currentSubtitle = '';
    this.currentLineId = '';
    for (const q of this._queue) {
      q.cancelled = true;
      q.resolve({ id: q.id, speaker: q.speaker, mode: 'cancelled', cancelled: true });
    }
    this._queue.length = 0;

    if (this._activeJob) {
      this._activeJob.cancelled = true;
      if (this._activeJob._cancelHook) this._activeJob._cancelHook();
    }
    if (this._activeWordTimer) {
      clearInterval(this._activeWordTimer);
      this._activeWordTimer = null;
    }
    if (this._activeFallbackTimer) {
      clearInterval(this._activeFallbackTimer);
      this._activeFallbackTimer = null;
    }
    this._stopAudioOnly();
    if (this.onStateChange) this.onStateChange();
  }

  stop() {
    this.cancel();
  }

  testNarratorSample() {
    this.unlockSpeech();
    this.cancel();
    return this.speak(
      {
        id: 'voice_test',
        speaker: 'Narrator',
        text: 'Welcome to The World of Septalis! One golden sun shines over nine islands of adventure.'
      },
      null,
      {}
    );
  }

  // Backwards compatibility with HUD quick voice buttons
  speakCharacterBio(c, world = null) {
    if (!c) return Promise.resolve();
    const homeName = world?.islandsById?.get(c.homeIslandId)?.name || c.homeIslandId || 'Septalis';
    const currName = world?.islandsById?.get(c.currentIslandId)?.name || c.currentIslandId || 'Sea';
    const roleDesc = c.adv
      ? `Rank ${c.adv.rank} ${c.adv.classKey} adventurer`
      : c.role === 'Ruler'
      ? `ruler of ${homeName}`
      : (c.role || 'resident').toLowerCase();
    const alignText = c.reformed ? 'reformed peaceful' : c.alignment;
    const traitList = (c.traits || []).slice(0, 2).join(' and ');
    const intro = `${c.name}, a ${alignText} ${c.species} ${roleDesc} from ${homeName}${currName !== homeName ? `, currently in ${currName}` : ''}. Traits: ${traitList || 'balanced'}. ${c.thought || ''}`;
    const prof = getVoiceProfile(c.isDemonKing || c.species === 'DemonKing' ? 'Demon King Malakor' : c.name, c.species || 'Human');
    this.cancel();
    return this.speak({ speaker: c.name, text: intro }, prof, {});
  }

  speakWorldOverview(world = null) {
    this.cancel();
    const pop = world?.characters?.length || 'nearly two hundred';
    const msg =
      `Welcome to The World of Septalis! Nine unique islands circle a living cerulean sea: ` +
      `Valoria, Sylvanis, Grom'gar, Wildwood, Feybloom, Stonehammer, Coralcrest, Abyssal Reach, and central Concordia. ` +
      `Right now, ${pop} independent characters live, craft, sail, and act by their own free will.`;
    return this.speak({ speaker: 'Narrator', text: msg }, VOICE_PROFILES.Narrator, {});
  }

  getDebugSnapshot() {
    const assignments = [];
    for (const [sp, v] of this.speakerVoices.entries()) {
      const prof = VOICE_PROFILES[sp] || {};
      assignments.push(`${sp}: ${v ? `${v.name} (${v.lang})` : 'Default/Fallback'} [p:${prof.pitch}, r:${prof.rate}]`);
    }
    return {
      supported: this.supported,
      speechUnlocked: this.speechUnlocked,
      voiceEnabled: this.settings.voiceEnabled,
      characterVoicesEnabled: this.settings.characterVoicesEnabled,
      subtitlesEnabled: this.settings.subtitlesEnabled,
      accentSfxEnabled: this.settings.accentSfxEnabled,
      volume: this.settings.volume,
      narratorRate: this.settings.narratorRate,
      narratorPitch: this.settings.narratorPitch,
      voicesCount: this.voices.length,
      voicesList: this.voices.slice(0, 12).map((v) => `${v.name} (${v.lang})`),
      narratorVoice: this.narratorVoice ? `${this.narratorVoice.name} (${this.narratorVoice.lang})` : 'Timed/Default Fallback',
      speakerAssignments: assignments,
      activeSpeaker: this.currentSpeaker || 'None',
      activeLineId: this.currentLineId || '-',
      activeText: this.currentSubtitle || '',
      queueLength: this._queue.length,
      paused: this.paused,
      lastMode: this.lastMode,
      lastError: this.lastError
    };
  }
}
