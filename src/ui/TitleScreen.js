// TitleScreen: Browser Autoplay Unlock Gate ("Begin Journey", "Continue", "Settings") + Voice Settings UI

export class TitleScreen {
  constructor({ world, audio, voice, saveSystem, modeManager, hud = null }) {
    this.world = world;
    this.audio = audio;
    this.voice = voice;
    this.saveSystem = saveSystem;
    this.modeManager = modeManager;
    this.hud = hud;

    this.elOverlay = document.getElementById('title-screen');
    this.btnBegin = document.getElementById('btn-new-game');
    this.btnQuickStart = document.getElementById('btn-new-game-skip');
    this.btnContinue = document.getElementById('btn-continue-game');
    this.btnSettings = document.getElementById('btn-title-settings');
    this.elSettingsBox = document.getElementById('title-voice-settings');

    this._voiceDropdowns = new Set();
    this._bindEvents();

    if (this.voice) {
      this.voice.onVoicesUpdated = () => this._refreshVoiceDropdowns();
    }
  }

  _unlockBrowserAudio() {
    try { this.audio?.unlock(); } catch {}
    try { this.voice?.unlockSpeech({ skipAudioUnlock: true }); } catch {}
  }

  _bindEvents() {
    this.btnBegin?.addEventListener('click', () => {
      this.hide();
      this._unlockBrowserAudio();
      this.modeManager.startNewGame({ skipCinematic: false });
    });

    this.btnQuickStart?.addEventListener('click', () => {
      this.hide();
      this._unlockBrowserAudio();
      this.modeManager.startNewGame({ skipCinematic: true });
    });

    this.btnContinue?.addEventListener('click', () => {
      this._unlockBrowserAudio();
      if (this.modeManager.continueGame()) {
        this.hide();
      }
    });

    this.btnSettings?.addEventListener('click', () => {
      this._unlockBrowserAudio();
      if (this.elSettingsBox) {
        const opening = this.elSettingsBox.hidden;
        this.elSettingsBox.hidden = !opening;
        if (opening) {
          this.elSettingsBox.replaceChildren();
          this.elSettingsBox.appendChild(this.buildVoiceSettingsPanel());
        }
      }
    });
  }

  show() {
    if (!this.elOverlay) return;
    this.elOverlay.classList.remove('hidden');
    if (this.btnContinue) {
      const hasSave = Boolean(this.saveSystem?.hasSave());
      this.btnContinue.disabled = !hasSave;
      this.btnContinue.hidden = !hasSave;
    }
  }

  hide() {
    this.elOverlay?.classList.add('hidden');
    if (this.elSettingsBox) this.elSettingsBox.hidden = true;
  }

  get isVisible() {
    return Boolean(this.elOverlay && !this.elOverlay.classList.contains('hidden'));
  }

  _populateVoiceSelect(sel) {
    sel.replaceChildren();
    const voices = this.voice?.voices || [];
    if (!voices.length) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'System Default (or Timed Subtitles Fallback)';
      sel.appendChild(opt);
      return;
    }
    const autoOpt = document.createElement('option');
    autoOpt.value = '';
    autoOpt.textContent = `Auto Best (${this.voice.narratorVoice?.name || voices[0].name})`;
    sel.appendChild(autoOpt);

    voices.forEach((v) => {
      const opt = document.createElement('option');
      opt.value = v.name;
      opt.textContent = `${v.name} [${v.lang}]`;
      if (this.voice.settings.narratorVoiceName === v.name) opt.selected = true;
      sel.appendChild(opt);
    });
  }

  _refreshVoiceDropdowns() {
    for (const sel of this._voiceDropdowns) {
      if (sel.isConnected) this._populateVoiceSelect(sel);
      else this._voiceDropdowns.delete(sel);
    }
  }

  buildVoiceSettingsPanel() {
    const wrap = document.createElement('div');
    wrap.className = 'voice-settings-panel';
    const v = this.voice;
    if (!v) return wrap;

    const addToggle = (label, key) => {
      const row = document.createElement('label');
      row.className = 'modal-row';
      const span = document.createElement('span');
      span.textContent = label;
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = Boolean(v.settings[key]);
      cb.addEventListener('change', () => v.setSetting(key, cb.checked));
      row.append(span, cb);
      wrap.appendChild(row);
    };

    const addSlider = (label, key, min, max, step) => {
      const row = document.createElement('label');
      row.className = 'modal-row';
      const span = document.createElement('span');
      const valSpan = document.createElement('small');
      valSpan.style.cssText = 'color:#7dd3fc;margin-left:6px;font-family:monospace;';
      valSpan.textContent = Number(v.settings[key]).toFixed(2);
      span.textContent = label;
      span.appendChild(valSpan);
      const rng = document.createElement('input');
      rng.type = 'range';
      rng.min = String(min);
      rng.max = String(max);
      rng.step = String(step);
      rng.value = String(v.settings[key]);
      rng.addEventListener('input', () => {
        const next = parseFloat(rng.value);
        v.setSetting(key, next);
        valSpan.textContent = Number(v.settings[key]).toFixed(2);
      });
      row.append(span, rng);
      wrap.appendChild(row);
    };

    addToggle('Voice Narration On/Off', 'voiceEnabled');
    addToggle('Character Voices On/Off', 'characterVoicesEnabled');
    addToggle('Subtitles (Karaoke Word Highlight)', 'subtitlesEnabled');
    addToggle('Character Intro Accent SFX (WebAudio)', 'accentSfxEnabled');

    // Narrator voice dropdown
    const vRow = document.createElement('label');
    vRow.className = 'modal-row';
    const vLbl = document.createElement('span');
    vLbl.textContent = 'Narrator Voice';
    const vSel = document.createElement('select');
    vSel.style.maxWidth = '230px';
    this._populateVoiceSelect(vSel);
    this._voiceDropdowns.add(vSel);
    vSel.addEventListener('change', () => v.setSetting('narratorVoiceName', vSel.value));
    vRow.append(vLbl, vSel);
    wrap.appendChild(vRow);

    addSlider('Narrator Rate', 'narratorRate', 0.5, 1.6, 0.02);
    addSlider('Narrator Pitch', 'narratorPitch', 0.1, 2.0, 0.05);
    addSlider('Speech Volume', 'volume', 0, 1, 0.02);

    const foot = document.createElement('div');
    foot.className = 'modal-row';
    foot.style.justifyContent = 'flex-end';
    const btnTest = document.createElement('button');
    btnTest.type = 'button';
    btnTest.className = 'primary-btn';
    btnTest.textContent = '🔊 Test Voice';
    btnTest.addEventListener('click', () => {
      this._unlockBrowserAudio();
      v.testNarratorSample();
    });
    foot.appendChild(btnTest);
    wrap.appendChild(foot);

    return wrap;
  }
}
