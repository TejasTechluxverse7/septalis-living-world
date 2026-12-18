// OpeningSequence: Beat-driven Voiced Tour across Septalis (Camera + Live Sim Spotlight + Karaoke Subtitles + Beat Controls)

import { OPENING_BEATS, OPENING_LINES_BY_ID } from './data/opening_script.js';
import { getVoiceProfile } from './audio/VoiceProfiles.js';
import { drawPortraitBust } from './art/PortraitRenderer.js';

export class OpeningSequence {
  constructor(world, renderer, voiceDirector = null) {
    this.world = world;
    this.renderer = renderer;
    this.voice = voiceDirector;

    this.active = false;
    this.paused = false;
    this.stops = OPENING_BEATS;
    this.stopIdx = 0;
    this.beatTimer = 0;
    this.lightningAlpha = 0;
    this.fadeBlackAlpha = 0;
    this.confirmSkipOpen = false;
    this.onComplete = null;
    this.onUpdateUI = null;

    this._beatToken = 0;
    this._speechDone = false;
    this._cameraArrived = false;
    this._targetX = 3000;
    this._targetY = 2000;
    this._targetZoom = 1.0;

    // Live UI state (read <= 10 Hz by HUD/Overlay)
    this.activeLine = null;
    this.activeProfile = getVoiceProfile('Narrator');
    this.activeCharacter = null;
    this.words = [];
    this.activeWordIndex = -1;
    this._uiDirty = false;
    this._lastUiEmit = 0;
    this._lastCharIdx = 0;

    this._reducedMotion = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  }

  get currentStop() {
    return this.active ? this.stops[this.stopIdx] || null : null;
  }

  get currentBeatIndex() {
    return this.stopIdx;
  }

  startOpening(onComplete = null) {
    this.voice?.cancel();
    this.active = true;
    this.paused = false;
    this.confirmSkipOpen = false;
    this.stops = OPENING_BEATS;
    this.stopIdx = 0;
    this.beatTimer = 0;
    this.lightningAlpha = 0;
    this.fadeBlackAlpha = 0.96;
    this.onComplete = onComplete;
    this._beatToken++;
    this._enterBeat(0);
    if (this.onUpdateUI) this.onUpdateUI();
  }

  _ensureCastCharacter(spec, islandId) {
    if (!spec || !this.world) return null;
    // 1. Check exact existing character by name
    let found = this.world.characters.find((c) => c.name === spec.speaker);
    if (found) {
      if (islandId && found.currentIslandId !== islandId && !found.isPlayerControlled) {
        const isl = this.world.islandsById.get(islandId);
        if (isl) {
          found.currentIslandId = islandId;
          found.x = isl.x + (found.id % 5 - 2) * 18;
          found.y = isl.y + (found.id % 3 - 1) * 18;
          found.prevX = found.x;
          found.prevY = found.y;
          found.targetX = found.x;
          found.targetY = found.y;
        }
      }
      return found;
    }

    // 2. Try matching ruler on the island first cleanly
    if (spec.role === 'Ruler' && islandId) {
      const existingRuler = this.world.characters.find((c) => c.currentIslandId === islandId && c.role === 'Ruler');
      if (existingRuler) {
        if (!existingRuler._origName) existingRuler._origName = existingRuler.name;
        existingRuler.name = spec.speaker;
        if (spec.isDemonKing) existingRuler.isDemonKing = true;
        return existingRuler;
      }
    }

    // 3. Otherwise spawn cleanly on the target island so they visibly act & walk in real simulation!
    const created = this.world.addCharacterDirect({
      name: spec.speaker,
      species: spec.species === 'DemonKing' ? 'Demon' : (spec.species || 'Human'),
      islandId: islandId || 'concordia',
      alignment: spec.alignment || 'peaceful',
      role: spec.role || 'Villager',
      thought: `${spec.speaker} watches over the realm of ${islandId || 'Septalis'}.`
    });
    if (created) {
      if (spec.isDemonKing) {
        created.isDemonKing = true;
        created.species = 'DemonKing';
      }
      if (spec.adv && this.world.guilds && !created.adv) {
        this.world.guilds.promoteToAdventurer(created, spec.adv.classKey, spec.adv.rank || 'B');
      }
      return created;
    }
    return {
      id: 9000 + spec.speaker.length,
      name: spec.speaker,
      species: spec.species || 'Human',
      role: spec.role || 'Citizen',
      alignment: spec.alignment || 'peaceful',
      isDemonKing: Boolean(spec.isDemonKing),
      mood: 'Focused'
    };
  }

  _resolveBeatCast(beat) {
    if (!beat) return;
    if (beat.featuredCharacter) {
      this._ensureCastCharacter(beat.featuredCharacter, beat.islandId);
    }
    if (Array.isArray(beat.extraCast)) {
      for (const extra of beat.extraCast) {
        this._ensureCastCharacter(extra, beat.islandId);
      }
    }
  }

  _moveCamera(tx, ty, zoom) {
    this._targetX = tx;
    this._targetY = ty;
    this._targetZoom = zoom;

    if (this._reducedMotion) {
      this.renderer.followId = null;
      this.renderer.cam.x = tx;
      this.renderer.cam.y = ty;
      this.renderer.cam.zoom = zoom;
      this.renderer.cam.targetZoom = zoom;
      this.renderer.cam.panGoalX = null;
      this.renderer.cam.panGoalY = null;
      this._cameraArrived = true;
    } else {
      this._cameraArrived = false;
      this.renderer.followId = null;
      this.renderer.panTo(tx, ty, zoom);
    }
  }

  _enterBeat(idx) {
    const token = ++this._beatToken;
    this.stopIdx = idx;
    this.beatTimer = 0;
    this._speechDone = false;
    this.confirmSkipOpen = false;

    const beat = this.currentStop;
    if (!beat) {
      this.skip();
      return;
    }

    if (typeof beat.sunTime === 'number') {
      this.world.sun.setTimeFraction(beat.sunTime);
    }
    if (beat.dramatic) {
      this.lightningAlpha = 0.88;
      this.world.audio?.play('demon_rumble');
    }
    this.fadeBlackAlpha = beat.fadeBlackStart ?? 0;

    // Ensure cast members on this island exist in live simulation
    this._resolveBeatCast(beat);

    // Move camera to beat center / island
    let cx = beat.camera?.x ?? 3000;
    let cy = beat.camera?.y ?? 2000;
    if (beat.islandId) {
      const isl = this.world.islandsById.get(beat.islandId);
      if (isl) {
        cx = isl.x;
        cy = isl.y;
      }
    }
    this._moveCamera(cx, cy, beat.camera?.zoom ?? 1.4);

    // Run sequenced lines for this beat without overlapping speech
    this._playBeatLines(beat, token);
  }

  async _playBeatLines(beat, token) {
    const lineIds = beat.lineIds || [];
    for (let i = 0; i < lineIds.length; i++) {
      if (!this.active || token !== this._beatToken) return;
      const lId = lineIds[i];
      const line = OPENING_LINES_BY_ID[lId];
      if (!line) continue;

      this.activeLine = line;
      this.activeProfile = getVoiceProfile(line.speaker);
      this.activeWordIndex = -1;
      this.words = [];

      // Focus camera onto speaker when line targets a character!
      if (line.camera?.type === 'focus_char') {
        const char = this._ensureCastCharacter(
          {
            speaker: line.speaker,
            species: line.camera.species || this.activeProfile.species,
            role: line.camera.role || this.activeProfile.role,
            alignment: this.activeProfile.alignment,
            isDemonKing: this.activeProfile.isDemonKing
          },
          line.camera.islandId || beat.islandId
        );
        this.activeCharacter = char;
        if (char && typeof char.x === 'number') {
          this.renderer.selectedId = char.id;
          char.mood = line.emotion === 'angry' ? 'Tense' : line.emotion === 'laugh' ? 'Joyful' : 'Inspired';
          this._moveCamera(char.x, char.y - 12, line.camera.zoom || 2.3);
        }
      } else {
        this.activeCharacter = null;
        if (line.camera?.islandId) {
          const isl = this.world.islandsById.get(line.camera.islandId);
          if (isl) this._moveCamera(isl.x, isl.y, line.camera.zoom || beat.camera?.zoom || 1.45);
        } else if (typeof line.camera?.x === 'number') {
          this._moveCamera(line.camera.x, line.camera.y, line.camera.zoom || beat.camera?.zoom || 0.4);
        }
      }

      this._uiDirty = true;

      if (this.voice) {
        await this.voice.speak(line, this.activeProfile, {
          onStart: (meta) => {
            if (token !== this._beatToken) return;
            this.words = meta.words || [];
            this.activeWordIndex = 0;
            this._uiDirty = true;
          },
          onWord: (w) => {
            if (token !== this._beatToken) return;
            if (this.activeWordIndex !== w.wordIndex) {
              this.activeWordIndex = w.wordIndex;
              this._uiDirty = true;
            }
          },
          onEnd: () => {
            if (token !== this._beatToken) return;
            this.activeWordIndex = Math.max(0, this.words.length - 1);
            this._uiDirty = true;
          }
        });
      } else {
        // Fallback safety if instantiated without VoiceDirector
        await new Promise((r) => setTimeout(r, Math.max(1800, (line.text.length / 15) * 1000)));
      }

      if (!this.active || token !== this._beatToken) return;
    }

    if (token === this._beatToken) {
      this._speechDone = true;
      this._uiDirty = true;
    }
  }

  update(dt) {
    if (!this.active) return;
    const beat = this.currentStop;
    if (!beat) {
      this.skip();
      return;
    }

    if (this.paused) return;

    this.beatTimer += dt;
    if (this.lightningAlpha > 0) {
      this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 1.4);
    }

    if (typeof beat.fadeBlackStart === 'number') {
      const p = Math.min(1, this.beatTimer / 3.4);
      this.fadeBlackAlpha = beat.fadeBlackStart * (1 - p);
    } else {
      this.fadeBlackAlpha = Math.max(0, this.fadeBlackAlpha - dt * 1.5);
    }

    // Track spotlighted live character gently during close character lines
    if (this.activeCharacter && typeof this.activeCharacter.x === 'number' && !this._reducedMotion) {
      this._targetX = this.activeCharacter.x;
      this._targetY = this.activeCharacter.y - 12;
      if (this._cameraArrived) {
        this.renderer.cam.x += (this._targetX - this.renderer.cam.x) * 0.08;
        this.renderer.cam.y += (this._targetY - this.renderer.cam.y) * 0.08;
      }
    }

    // Check camera arrival cleanly (or timeout at 2.6s so a long pan never blocks a beat)
    if (!this._cameraArrived) {
      const dist = Math.hypot(this._targetX - this.renderer.cam.x, this._targetY - this.renderer.cam.y);
      if (dist < 110 || this.beatTimer >= 2.6) {
        this._cameraArrived = true;
      }
    }

    // Cap subtitle / karaoke DOM sync to 10 Hz during opening
    const now = performance.now();
    if (this._uiDirty && now - this._lastUiEmit >= 100) {
      this._uiDirty = false;
      this._lastUiEmit = now;
      if (this.onUpdateUI) this.onUpdateUI();
    }

    // Beat advances strictly ONLY after BOTH speech ends AND camera arrives (+ minDuration)
    const minWait = Math.min(beat.minDuration || 5, 4.0);
    if (this._speechDone && this._cameraArrived && this.beatTimer >= minWait) {
      this.nextBeat();
    }
  }

  togglePause() {
    if (!this.active) return;
    this.paused = !this.paused;
    if (this.paused) this.voice?.pause();
    else this.voice?.resume();
    if (this.onUpdateUI) this.onUpdateUI();
  }

  skipLine() {
    if (!this.active) return;
    this.confirmSkipOpen = false;
    this.voice?.skipLine();
  }

  prevBeat() {
    if (!this.active) return;
    this.voice?.cancel();
    const target = Math.max(0, this.stopIdx - 1);
    this._enterBeat(target);
    if (this.onUpdateUI) this.onUpdateUI();
  }

  nextBeat() {
    if (!this.active) return;
    this.voice?.cancel();
    if (this.stopIdx + 1 >= this.stops.length) {
      this.skip();
    } else {
      this._enterBeat(this.stopIdx + 1);
      if (this.onUpdateUI) this.onUpdateUI();
    }
  }

  requestSkipAll() {
    if (!this.active) return;
    if (this.confirmSkipOpen) {
      this.skip();
      return;
    }
    this.confirmSkipOpen = true;
    if (this.onUpdateUI) this.onUpdateUI();
  }

  cancelSkipConfirm() {
    this.confirmSkipOpen = false;
    if (this.onUpdateUI) this.onUpdateUI();
  }

  drawSpeakerPortrait(ctx, animTime, size = 128) {
    const ch = this.activeCharacter;
    if (!ch) return false;
    const expr = this.activeLine?.emotion || 'talking';
    drawPortraitBust(ctx, ch, animTime, size, {
      forcedExpression: expr,
      allowBlink: true,
      sunHoriz: -Math.cos(this.world.sun.angle),
      world: this.world
    });
    return true;
  }

  skip() {
    if (!this.active) return;
    this._beatToken++;
    this.active = false;
    this.paused = false;
    this.confirmSkipOpen = false;
    this.lightningAlpha = 0;
    this.fadeBlackAlpha = 0;
    this.renderer.selectedId = null;
    this.voice?.cancel();
    const cb = this.onComplete;
    this.onComplete = null;
    if (this.onUpdateUI) this.onUpdateUI();
    if (cb) cb();
  }
}
