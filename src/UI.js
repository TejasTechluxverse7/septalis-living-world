// Interactive HUD: Top Bar, Character Inspector, 3rd-Person Caption, Chronicle, Minimap, and God-Mode

import { ISLANDS_DATA, SPECIES, TRAITS, WORLD_H, WORLD_W } from './data.js';
import { drawInspectorPortrait } from './FaceRig.js';

export class UIController {
  constructor(world, renderer) {
    this.world = world;
    this.renderer = renderer;
    this._lastInspectorUpdate = 0;
    this._lastPortraitUpdate = 0;
    this._lastMinimapUpdate = 0;
    this._chronicleCollapsed = false;
    this._godOpen = false;
    this._minimapStatic = null;

    this._bindElements();
    this._populateSelects();
    this._bakeMinimapStatic();
    this._attachEvents();

    this._lastClockStr = '';
    this._lastStatsStr = '';
    this._lastInspKey = '';
    this._lastTraitsKey = '';
    this._lastFollowKey = '';
    this._pendingChronicle = [];
    this._chronicleFlushAt = 0;

    // Render initial Chronicle entries
    for (let i = this.world.chronicle.length - 1; i >= 0; i--) {
      this._prependChronicleDom(this.world.chronicle[i], false);
    }
    this.world.onChronicleUpdate = (entry) => this._pendingChronicle.push({ ...entry });

    this.syncPlaybackButtons();
    this.update(0, true);
  }

  _bindElements() {
    this.elClock = document.getElementById('world-clock');
    this.elStats = document.getElementById('world-stats');
    this.elSunSlider = document.getElementById('sun-slider');
    this.elQualitySelect = document.getElementById('quality-select');
    this.speedButtons = Array.from(document.querySelectorAll('[data-speed]'));

    // Loading Bar
    this.elLoadingOverlay = document.getElementById('loading-overlay');
    this.elLoadingFill = document.getElementById('loading-bar-fill');
    this.elLoadingStatus = document.getElementById('loading-status');

    // Inspector
    this.elInspector = document.getElementById('inspector-panel');
    this.elInspPortrait = document.getElementById('insp-portrait');
    this.portraitCtx = this.elInspPortrait ? this.elInspPortrait.getContext('2d') : null;
    this.elInspName = document.getElementById('insp-name');
    this.elInspBadge = document.getElementById('insp-badge');
    this.elInspCrest = document.getElementById('insp-crest');
    this.elInspSub = document.getElementById('insp-sub');
    this.elInspLocation = document.getElementById('insp-location');
    this.elInspTraits = document.getElementById('insp-traits');
    this.elInspMood = document.getElementById('insp-mood');
    this.elInspGoal = document.getElementById('insp-goal');
    this.elInspThought = document.getElementById('insp-thought');
    this.elInspFriends = document.getElementById('insp-friends');
    this.elInspNeeds = {
      energy: document.getElementById('need-energy'),
      social: document.getElementById('need-social'),
      curiosity: document.getElementById('need-curiosity'),
      purpose: document.getElementById('need-purpose'),
      hunger: document.getElementById('need-hunger')
    };
    this.btnFollow = document.getElementById('btn-follow');
    this.btnCenter = document.getElementById('btn-center');
    this.btnCloseInsp = document.getElementById('btn-close-insp');

    // 3rd-Person HUD
    this.elFollowHud = document.getElementById('follow-hud');
    this.elFollowTitle = document.getElementById('follow-title');
    this.elFollowCaption = document.getElementById('follow-caption');
    this.btnExitFollow = document.getElementById('btn-exit-follow');

    // Chronicle
    this.elChronicleBox = document.getElementById('chronicle-panel');
    this.elChronicleList = document.getElementById('chronicle-list');
    this.elChronicleCount = document.getElementById('chronicle-count');
    this.btnToggleChronicle = document.getElementById('btn-toggle-chronicle');

    // Minimap & Quick Jump
    this.elMinimap = document.getElementById('minimap-canvas');
    this.minimapCtx = this.elMinimap.getContext('2d');
    this.elIslandBar = document.getElementById('island-jump-bar');

    // God Mode
    this.btnGodToggle = document.getElementById('btn-god-toggle');
    this.elGodDrawer = document.getElementById('god-drawer');
    this.selSpawnSpecies = document.getElementById('spawn-species');
    this.selSpawnIsland = document.getElementById('spawn-island');
    this.selSpawnAlign = document.getElementById('spawn-align');
    this.btnSpawn = document.getElementById('btn-spawn-char');
    this.btnFestival = document.getElementById('btn-trigger-festival');
    this.btnIncursion = document.getElementById('btn-trigger-incursion');
    this.btnReverseSun = document.getElementById('btn-reverse-sun');
  }

  _populateSelects() {
    for (const spKey of Object.keys(SPECIES)) {
      const opt = document.createElement('option');
      opt.value = spKey;
      opt.textContent = spKey;
      this.selSpawnSpecies.appendChild(opt);
    }

    for (const isl of ISLANDS_DATA) {
      const opt = document.createElement('option');
      opt.value = isl.id;
      opt.textContent = isl.name;
      this.selSpawnIsland.appendChild(opt);

      const jumpBtn = document.createElement('button');
      jumpBtn.type = 'button';
      jumpBtn.className = 'jump-pill' + (isl.isHostile ? ' hostile' : isl.isSanctuary ? ' sanctuary' : '');
      jumpBtn.textContent = isl.name;
      jumpBtn.title = `${isl.name} — ${isl.subtitle}`;
      jumpBtn.addEventListener('click', () => {
        this.renderer.panTo(isl.x, isl.y, 1.05);
      });
      this.elIslandBar.appendChild(jumpBtn);
    }
  }

  _bakeMinimapStatic() {
    const mw = this.elMinimap.width;
    const mh = this.elMinimap.height;
    const c = document.createElement('canvas');
    c.width = mw;
    c.height = mh;
    const ctx = c.getContext('2d');
    const sx = mw / WORLD_W;
    const sy = mh / WORLD_H;

    ctx.fillStyle = '#091b33';
    ctx.fillRect(0, 0, mw, mh);

    for (const isl of this.world.islands) {
      ctx.fillStyle = isl.theme.ground;
      ctx.beginPath();
      ctx.arc(isl.x * sx, isl.y * sy, Math.max(4, isl.radius * sx), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    this._minimapStatic = c;
  }

  _attachEvents() {
    // Speed controls
    for (const btn of this.speedButtons) {
      btn.addEventListener('click', () => {
        const sp = Number(btn.dataset.speed);
        if (sp === 0) {
          this.world.paused = !this.world.paused;
          if (!this.world.paused && this.world.speed === 0) this.world.speed = 1;
        } else {
          this.world.paused = false;
          this.world.speed = sp;
        }
        this.syncPlaybackButtons();
      });
    }

    // Sun slider manual control
    this.elSunSlider.addEventListener('input', () => {
      this.world.sun.setTimeFraction(Number(this.elSunSlider.value));
      this._updateClockDom();
    });

    // Quality / explicit Level 1..4 manual lock
    this.elQualitySelect.addEventListener('change', () => {
      const val = this.elQualitySelect.value;
      if (val === '1' || val === '2' || val === '3' || val === '4') {
        this.renderer.qualityMode = 'manual';
        this.renderer.setQualityLevel?.(Number(val));
      } else {
        this.renderer.setQualityMode(val);
      }
    });

    // Inspector actions
    this.btnCloseInsp.addEventListener('click', () => {
      this.renderer.selectedId = null;
      this.renderer.stopFollow();
      this.update(0, true);
    });

    this.btnFollow.addEventListener('click', () => {
      const id = this.renderer.selectedId;
      if (!id) return;
      if (this.renderer.followId === id) {
        this.renderer.stopFollow();
      } else {
        this.renderer.startFollow(id);
      }
      this.update(0, true);
    });

    this.btnCenter.addEventListener('click', () => {
      const c = this.world.charactersById.get(this.renderer.selectedId);
      if (c) this.renderer.panTo(c.x, c.y, Math.max(1.4, this.renderer.cam.zoom));
    });

    this.btnExitFollow.addEventListener('click', () => {
      this.renderer.stopFollow();
      this.update(0, true);
    });

    // Chronicle toggle
    this.btnToggleChronicle.addEventListener('click', () => {
      this._chronicleCollapsed = !this._chronicleCollapsed;
      this.elChronicleBox.classList.toggle('collapsed', this._chronicleCollapsed);
      this.btnToggleChronicle.textContent = this._chronicleCollapsed ? '▲' : '▼';
    });

    // Minimap click / drag to pan
    let mapDragging = false;
    const jumpFromMap = (e) => {
      const rect = this.elMinimap.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      this.renderer.panTo(nx * WORLD_W, ny * WORLD_H);
    };
    this.elMinimap.addEventListener('pointerdown', (e) => {
      mapDragging = true;
      this.elMinimap.setPointerCapture(e.pointerId);
      jumpFromMap(e);
    });
    this.elMinimap.addEventListener('pointermove', (e) => {
      if (mapDragging) jumpFromMap(e);
    });
    this.elMinimap.addEventListener('pointerup', () => {
      mapDragging = false;
    });

    // God-Mode drawer
    this.btnGodToggle.addEventListener('click', () => {
      this._godOpen = !this._godOpen;
      this.elGodDrawer.classList.toggle('open', this._godOpen);
      this.btnGodToggle.classList.toggle('active', this._godOpen);
    });

    this.btnSpawn.addEventListener('click', () => {
      const c = this.world.spawnCharacter({
        species: this.selSpawnSpecies.value,
        islandId: this.selSpawnIsland.value,
        alignmentMode: this.selSpawnAlign.value
      });
      if (c) {
        this.renderer.selectedId = c.id;
        this.renderer.panTo(c.x, c.y, 1.85);
        this.update(0, true);
      }
    });

    this.btnFestival.addEventListener('click', () => {
      this.world.triggerFestival();
      const conc = this.world.islandsById.get('concordia');
      this.renderer.panTo(conc.x, conc.y, 1.1);
    });

    this.btnIncursion.addEventListener('click', () => {
      this.world.triggerDemonIncursion();
      const ab = this.world.islandsById.get('abyssal');
      this.renderer.panTo(ab.x - 160, ab.y - 120, 0.8);
    });

    this.btnReverseSun.addEventListener('click', () => {
      this.world.sun.reverse = !this.world.sun.reverse;
      this.btnReverseSun.classList.toggle('active', this.world.sun.reverse);
      this.btnReverseSun.textContent = this.world.sun.reverse ? '↺ Sun Reversed' : '↺ Reverse Sun';
    });
  }

  syncPlaybackButtons() {
    for (const btn of this.speedButtons) {
      const sp = Number(btn.dataset.speed);
      const active = this.world.paused ? sp === 0 : sp === this.world.speed;
      btn.classList.toggle('active', active);
    }
  }

  _prependChronicleDom(entry, animate) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = `chronicle-entry type-${entry.type}` + (animate ? ' fresh' : '');

    const meta = document.createElement('span');
    meta.className = 'chronicle-meta';
    meta.textContent = `Day ${entry.day} · ${entry.clock}`;

    const body = document.createElement('span');
    body.className = 'chronicle-text';
    body.textContent = entry.text;

    item.appendChild(meta);
    item.appendChild(body);

    item.addEventListener('click', () => {
      if (entry.charId) {
        const c = this.world.charactersById.get(entry.charId);
        if (c) {
          this.renderer.selectedId = c.id;
          this.renderer.panTo(c.x, c.y, 2.0);
          this.update(0, true);
          return;
        }
      }
      if (entry.islandId) {
        const isl = this.world.islandsById.get(entry.islandId);
        if (isl) this.renderer.panTo(isl.x, isl.y, 1.0);
      }
    });

    this.elChronicleList.prepend(item);
    while (this.elChronicleList.children.length > 100) {
      this.elChronicleList.removeChild(this.elChronicleList.lastElementChild);
    }
    this.elChronicleCount.textContent = String(this.world.chronicle.length);
  }

  _updateClockDom() {
    const sun = this.world.sun;
    const nextClock = `Day ${sun.day} · ${sun.phaseName} · ${sun.formattedClock}`;
    if (nextClock !== this._lastClockStr) {
      this._lastClockStr = nextClock;
      this.elClock.textContent = nextClock;
      this.world.perf?.markDomWrite(1);
    }
    if (document.activeElement !== this.elSunSlider) {
      const sVal = sun.t.toFixed(3);
      if (this.elSunSlider.value !== sVal) {
        this.elSunSlider.value = sVal;
        this.world.perf?.markDomWrite(1);
      }
    }
  }

  setLoadingProgress(frac, label) {
    if (!this.elLoadingOverlay) return;
    const pct = Math.max(0, Math.min(100, Math.round(frac * 100)));
    if (this.elLoadingFill) this.elLoadingFill.style.width = `${pct}%`;
    if (this.elLoadingStatus && label) this.elLoadingStatus.textContent = label;
    if (frac >= 1) {
      this.elLoadingOverlay.classList.add('done');
    }
  }

  update(nowMs, force = false) {
    // Smooth live 256px portrait blink/expression (~12 Hz) when Inspector is open
    if (this.renderer.selectedId && this.portraitCtx && (force || nowMs - this._lastPortraitUpdate >= 80)) {
      this._lastPortraitUpdate = nowMs;
      const sc = this.world.charactersById.get(this.renderer.selectedId);
      if (sc) {
        const sunHoriz = -Math.cos(this.world.sun.angle);
        drawInspectorPortrait(this.portraitCtx, sc, this.renderer.animTime, 256, sunHoriz, { world: this.world, procedural: this.renderer.spriteFactory?.procedural || null });
      }
    }

    // Batch pending Chronicle DOM writes cleanly (~2.5 Hz)
    if (this._pendingChronicle.length > 0 && (force || nowMs - this._chronicleFlushAt >= 400)) {
      this._chronicleFlushAt = nowMs;
      for (let i = 0; i < this._pendingChronicle.length; i++) {
        this._prependChronicleDom(this._pendingChronicle[i], i === this._pendingChronicle.length - 1);
      }
      this._pendingChronicle.length = 0;
    }

    // Throttle Inspector & Clock DOM updates to ~4 Hz
    if (force || nowMs - this._lastInspectorUpdate >= 240) {
      this._lastInspectorUpdate = nowMs;
      this._updateClockDom();
      const lv = this.renderer.qualityLevel ?? 4;
      const qLabel =
        this.renderer.qualityMode === 'auto'
          ? `Auto L${lv}`
          : `L${lv}`;
      const memMB = this.renderer.getBakedMemoryMB ? this.renderer.getBakedMemoryMB() : 0;
      const engTag = this.renderer.is3D ? '3D' : '2D';
      const statsStr = `${this.world.characters.length} Souls · ${this.world.boats.length} Ships · ${this.renderer.fps} FPS (${engTag}) · ${qLabel} · ${memMB} MB`;
      if (statsStr !== this._lastStatsStr) {
        this._lastStatsStr = statsStr;
        this.elStats.textContent = statsStr;
        this.world.perf?.markDomWrite(1);
      }

      this._updateInspector();
      this._updateFollowHud();
    }

    // Throttle Minimap redraw to 5 Hz (>= 200 ms)
    if (force || nowMs - this._lastMinimapUpdate >= 200) {
      this._lastMinimapUpdate = nowMs;
      this._drawMinimap();
    }
  }

  _updateInspector() {
    const id = this.renderer.selectedId;
    const c = id ? this.world.charactersById.get(id) : null;
    if (!c) {
      if (this._lastInspKey !== '') {
        this._lastInspKey = '';
        this.elInspector.classList.remove('open');
        this.world.perf?.markDomWrite(1);
      }
      return;
    }

    const following = this.renderer.followId === c.id;
    const inspKey = `${c.id}|${c.state}|${c.mood}|${c.goalLabel}|${c.thought}|${c.currentIslandId}|${c.friends.size}|${following ? 1 : 0}|${Math.round((c.needs.energy||0)*20)}|${Math.round((c.needs.social||0)*20)}|${Math.round((c.needs.hunger||0)*20)}`;
    if (inspKey === this._lastInspKey) return;
    this._lastInspKey = inspKey;

    if (!this.elInspector.classList.contains('open')) {
      this.elInspector.classList.add('open');
      this.world.perf?.markDomWrite(1);
    }
    if (this._lastSpokenInspId !== c.id) {
      this._lastSpokenInspId = c.id;
      if (this.world.voice?.autoCharacterVoice) {
        this.world.voice.speakCharacterBio(c, this.world);
      }
    }
    const sp = SPECIES[c.species];
    this.elInspCrest.style.backgroundColor = sp ? sp.dotColor : '#fff';
    this.elInspName.textContent = c.name;

    this.elInspBadge.textContent = c.reformed
      ? 'Reformed'
      : c.alignment === 'harmful'
      ? 'Harmful'
      : 'Peaceful';
    this.elInspBadge.className = `badge ${c.reformed ? 'reformed' : c.alignment}`;

    const homeIsl = this.world.islandsById.get(c.homeIslandId);
    const currIsl = this.world.islandsById.get(c.currentIslandId);
    this.elInspSub.textContent = `${c.species} · ${c.role} · Home: ${homeIsl ? homeIsl.name : c.homeIslandId}`;
    this.elInspLocation.textContent =
      c.state === 'Sailing' && c.boat
        ? `At sea: ${this.world.islandsById.get(c.boat.fromId)?.name} → ${this.world.islandsById.get(c.boat.toId)?.name}`
        : `Currently on ${currIsl ? currIsl.name : c.currentIslandId} (${c.state})`;

    // Rebuild trait chips ONLY when character or traits actually changed
    const traitsKey = `${c.id}|${c.traits.join(',')}`;
    if (traitsKey !== this._lastTraitsKey) {
      this._lastTraitsKey = traitsKey;
      this.elInspTraits.replaceChildren();
      for (const trKey of c.traits) {
        const chip = document.createElement('span');
        chip.className = 'trait-chip';
        chip.textContent = TRAITS[trKey] ? TRAITS[trKey].label : trKey;
        this.elInspTraits.appendChild(chip);
      }
    }

    this.elInspMood.textContent = c.mood;
    this.elInspGoal.textContent = c.goalLabel || c.goal;
    this.elInspThought.textContent = `"${c.thought}"`;
    this.world.perf?.markDomWrite(9);

    // Needs bars
    for (const key of Object.keys(this.elInspNeeds)) {
      const bar = this.elInspNeeds[key];
      const val = Math.round((c.needs[key] || 0) * 100);
      bar.style.width = `${val}%`;
      bar.className = 'need-fill ' + (val < 30 ? 'low' : val < 58 ? 'mid' : 'high');
    }

    // Friends summary
    if (c.friends.size === 0) {
      this.elInspFriends.textContent = 'No close friends yet';
    } else {
      const names = [];
      for (const fid of c.friends) {
        const fc = this.world.charactersById.get(fid);
        if (fc) names.push(fc.name);
        if (names.length >= 3) break;
      }
      const extra = c.friends.size > 3 ? ` +${c.friends.size - 3} more` : '';
      this.elInspFriends.textContent = `Friends (${c.friends.size}): ${names.join(', ')}${extra}`;
    }

    this.btnFollow.textContent = following ? 'Stop Following' : 'Follow (3rd-Person)';
    this.btnFollow.classList.toggle('active', following);
  }

  _updateFollowHud() {
    const fid = this.renderer.followId;
    const c = fid ? this.world.charactersById.get(fid) : null;
    if (!c) {
      if (this._lastFollowKey !== '') {
        this._lastFollowKey = '';
        this.elFollowHud.classList.remove('active');
        this.world.perf?.markDomWrite(1);
      }
      return;
    }
    const fKey = `${c.id}|${c.goalLabel}|${c.thought}`;
    if (fKey === this._lastFollowKey) return;
    this._lastFollowKey = fKey;
    this.elFollowHud.classList.add('active');
    this.elFollowTitle.textContent = `3rd-Person · ${c.name} (${c.species})`;
    this.elFollowCaption.textContent = `${c.goalLabel} — "${c.thought}"`;
    this.world.perf?.markDomWrite(3);
  }

  _drawMinimap() {
    const ctx = this.minimapCtx;
    const mw = this.elMinimap.width;
    const mh = this.elMinimap.height;
    const sx = mw / WORLD_W;
    const sy = mh / WORLD_H;

    if (this._minimapStatic) {
      ctx.drawImage(this._minimapStatic, 0, 0);
    }

    // Character dots (cheap 2x2)
    const chars = this.world.characters;
    for (let i = 0; i < chars.length; i++) {
      const c = chars[i];
      const sp = SPECIES[c.species];
      ctx.fillStyle = c.id === this.renderer.selectedId ? '#fde047' : sp ? sp.dotColor : '#fff';
      ctx.fillRect((c.x * sx) | 0, (c.y * sy) | 0, 2, 2);
    }

    // Boats
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < this.world.boats.length; i++) {
      const b = this.world.boats[i];
      ctx.fillRect((b.x * sx - 1) | 0, (b.y * sy - 1) | 0, 3, 3);
    }

    // Camera viewport rectangle
    const cam = this.renderer.cam;
    const vw = (this.renderer.width / cam.zoom) * sx;
    const vh = (this.renderer.height / cam.zoom) * sy;
    const vx = cam.x * sx - vw * 0.5;
    const vy = cam.y * sy - vh * 0.5;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(vx, vy, vw, vh);
  }
}
