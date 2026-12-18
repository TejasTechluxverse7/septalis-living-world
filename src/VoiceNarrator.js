// Web Speech API Narrator & Character Voice System (Zero External Files, Synced with AudioManager)

const STORAGE_KEY = 'septalis_voice_enabled_v1';

export const SPECIES_VOICE_PROFILES = {
  Narrator:  { pitch: 0.96, rate: 0.97 },
  Human:     { pitch: 1.03, rate: 1.00 },
  Elf:       { pitch: 1.15, rate: 0.95 },
  Orc:       { pitch: 0.72, rate: 0.90 },
  Goblin:    { pitch: 1.24, rate: 1.10 },
  Demihuman: { pitch: 1.16, rate: 1.05 },
  Fairy:     { pitch: 1.38, rate: 1.08 },
  Dwarf:     { pitch: 0.78, rate: 0.94 },
  Merfolk:   { pitch: 1.12, rate: 0.94 },
  Demon:     { pitch: 0.68, rate: 0.88 },
  DemonKing: { pitch: 0.60, rate: 0.84 }
};

export class VoiceNarrator {
  constructor(audioManager = null) {
    this.audio = audioManager;
    this.enabled = true;
    this.autoCharacterVoice = false; // Optional: speak automatically whenever clicking any NPC in Inspector
    this.isSpeaking = false;
    this.currentSubtitle = '';
    this.currentSpeaker = '';
    this._pending = null; // { text, profileKey, speaker } queued if spoken prior to browser user gesture
    this._voices = [];
    this._preferredVoice = null;
    this._utteranceSeq = 0;

    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      if (saved === 'false') this.enabled = false;
    } catch {
      // Ignore storage failures
    }

    this._refreshVoices();
    if (typeof window !== 'undefined' && window.speechSynthesis && 'onvoiceschanged' in window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = () => this._refreshVoices();
    }
  }

  get supported() {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  }

  _refreshVoices() {
    if (!this.supported) return;
    try {
      const list = window.speechSynthesis.getVoices() || [];
      this._voices = list;
      const preferredNames = ['Aria', 'Natural', 'Google UK English', 'Google US English', 'Daniel', 'Samantha', 'Zira', 'David'];
      this._preferredVoice =
        list.find((v) => preferredNames.some((p) => v.name.includes(p)) && v.lang.startsWith('en')) ||
        list.find((v) => v.lang.startsWith('en')) ||
        list[0] ||
        null;
    } catch {
      this._preferredVoice = null;
    }
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, String(this.enabled));
    } catch {
      // Ignore
    }
    if (!this.enabled) this.stop();
    return this.enabled;
  }

  toggleEnabled() {
    return this.setEnabled(!this.enabled);
  }

  onUserUnlock() {
    // When browser audio unlocks on first gesture, replay any blocked/queued opening voice line!
    if (this._pending && this.enabled && !this.audio?.muted) {
      const p = this._pending;
      this._pending = null;
      this.speak(p.text, p.profileKey, p.speaker);
    }
  }

  getEffectiveVolume() {
    if (!this.enabled || this.audio?.muted) return 0;
    const m = this.audio?.volumes?.master ?? 0.72;
    const v = this.audio?.volumes?.voice ?? 0.75;
    return Math.max(0, Math.min(1, m * v * 1.15));
  }

  speak(text, profileKey = 'Narrator', speakerName = 'Septalis Chronicler') {
    const clean = String(text || '').trim();
    if (!clean) return false;

    const vol = this.getEffectiveVolume();
    this.currentSpeaker = speakerName;
    this.currentSubtitle = clean;

    if (!this.enabled || vol <= 0.01) {
      this.isSpeaking = false;
      return false;
    }

    // Queue cleanly if WebAudio/user gesture hasn't unlocked yet so first click speaks immediately
    if (this.audio && !this.audio.unlocked) {
      this._pending = { text: clean, profileKey, speaker: speakerName };
    }

    if (!this.supported) {
      // Fallback soft chime if SpeechSynthesis API unavailable in headless/sandbox runtime
      this.audio?.play('status_ping', { bus: 'voice', gain: 0.35 });
      return false;
    }

    try {
      const synth = window.speechSynthesis;
      synth.cancel();

      const utt = new SpeechSynthesisUtterance(clean);
      const prof = SPECIES_VOICE_PROFILES[profileKey] || SPECIES_VOICE_PROFILES.Narrator;
      if (this._preferredVoice) utt.voice = this._preferredVoice;
      utt.pitch = prof.pitch;
      utt.rate = prof.rate;
      utt.volume = vol;

      const seq = ++this._utteranceSeq;
      this.isSpeaking = true;
      utt.onstart = () => {
        if (seq === this._utteranceSeq) {
          this.isSpeaking = true;
          this._pending = null; // Gesture allowed playback cleanly
        }
      };
      utt.onend = () => {
        if (seq === this._utteranceSeq) {
          this.isSpeaking = false;
        }
      };
      utt.onerror = () => {
        if (seq === this._utteranceSeq) {
          this.isSpeaking = false;
        }
      };

      synth.speak(utt);
      return true;
    } catch {
      this.isSpeaking = false;
      return false;
    }
  }

  // Describe ANY inspected or encountered character using their species pitch & live thoughts!
  speakCharacterBio(c, world = null) {
    if (!c) return false;
    const homeName = world?.islandsById?.get(c.homeIslandId)?.name || c.homeIslandId || 'Septalis';
    const currName = world?.islandsById?.get(c.currentIslandId)?.name || c.currentIslandId || 'Sea';
    const roleDesc = c.adv
      ? `Rank ${c.adv.rank} ${c.adv.classKey} adventurer`
      : c.role === 'Ruler'
      ? `ruler of ${homeName}`
      : (c.role || 'inhabitant').toLowerCase();
    const alignText = c.reformed ? 'reformed peaceful' : c.alignment;
    const traitList = (c.traits || []).slice(0, 2).join(' and ');

    const intro = `${c.name}, a ${alignText} ${c.species} ${roleDesc} from ${homeName}${currName !== homeName ? `, currently exploring ${currName}` : ''}. Traits: ${traitList || 'balanced'}. ${c.thought || ''}`;
    const pKey = c.isDemonKing || c.species === 'DemonKing' ? 'DemonKing' : c.species || 'Human';
    return this.speak(intro, pKey, `${c.name} (${c.species})`);
  }

  // Describe the world + nine realms + inhabitants on demand
  speakWorldOverview(world = null) {
    const pop = world?.characters?.length || 'nearly two hundred';
    const msg =
      `Welcome to The World of Septalis! Above a living cerulean ocean shines a custom Sun that drives every island's day and night cycle. ` +
      `Nine unique islands populate this world: Valoria of humans, Sylvanis of elves, the proud warrior clan of Grom'gar, ` +
      `treehouse demihumans in Wildwood, glowing fairies of Feybloom, dwarven smiths in Stonehammer, Coralcrest merfolk, ` +
      `Abyssal Reach's dark demons, and Concordia—the central City of Harmony where peaceful souls unite! ` +
      `Right now, ${pop} independent characters eat, work, sail between harbors, take guild quests, fight monsters, and think their own thoughts.`;
    return this.speak(msg, 'Narrator', 'Septalis World Guide');
  }

  stop() {
    this.isSpeaking = false;
    this.currentSubtitle = '';
    this._pending = null;
    if (this.supported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }
}
