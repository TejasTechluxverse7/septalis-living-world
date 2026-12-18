// Extended Game HUD (extends UIController in UI.js without replacing it)

import { ISLANDS_DATA, WORLD_H, WORLD_W } from './data.js';
import { COOKING_RECIPES, FAMILIARS, ITEMS } from './data/items.js';
import { CLASSES, SKILL_TREE_BRANCHES } from './data/skills.js';
import { drawInspectorPortrait } from './FaceRig.js';
import { drawCutInPortrait, drawFullBodyCard, drawPartyGroupShot, drawPortraitBust } from './art/PortraitRenderer.js';
import { WORLD_VISTAS } from './art/WorldArt.js';
import { TitleScreen } from './ui/TitleScreen.js';
import { UIController } from './UI.js';

export class GameHUD extends UIController {
  constructor(world, renderer, systems) {
    super(world, renderer);
    this.systems = systems; // { kingdoms, guilds, quests, monsters, invasions, combat, hero, dialogue, cinematic, story, modeManager, saveSystem }
    this._lastPlayerHudUpdate = 0;
    this._selectedSummonIdx = 0;
    this._activeModal = null;
    this._lastAlertKey = '';
    this._lastCutInKey = '';
    this._lastFanfareKey = '';
    this._lastAudioUnlocked = null;
    this._lastVoiceSubKey = '';
    this._lastVoiceSubAt = 0;
    this._lastToastKey = '';

    this._bindGameElements();
    this._wireGameCallbacks();
    this._attachGameEvents();
    this.refreshSettingsUI();
    this.syncModeUI();
  }

  _bindGameElements() {
    this.btnModeToggle = document.getElementById('btn-mode-toggle');
    this.btnSaveNow = document.getElementById('btn-save-now');
    this.btnReplayIntro = document.getElementById('btn-replay-intro');
    this.btnSettings = document.getElementById('btn-settings');
    this.selVista = document.getElementById('vista-select');
    this.btnPartyPortrait = document.getElementById('btn-party-portrait');
    this.btnInspCard = document.getElementById('btn-insp-card');

    // Inspector RPG extra box
    this.elInspRpg = document.getElementById('insp-rpg-extra');

    // New God-Mode tools
    this.btnGodSummonMore = document.getElementById('god-summon-more');
    this.btnGodSpawnCamp = document.getElementById('god-spawn-camp');
    this.btnGodWyvernRaid = document.getElementById('god-wyvern-raid');
    this.btnGodBless = document.getElementById('god-bless-kingdom');
    this.btnGodCurse = document.getElementById('god-curse-kingdom');
    this.btnGodCompleteQuest = document.getElementById('god-complete-quest');
    this.btnGodPromoteChar = document.getElementById('god-promote-char');
    this.btnGodAdvanceStory = document.getElementById('god-advance-story');
    this.btnGodDemonCutIn = document.getElementById('god-demon-cutin');
    this.btnGodResetWorld = document.getElementById('god-reset-world');

    // Overlays & Voiced Opening
    this.titleScreen = new TitleScreen({
      world: this.world,
      audio: this.systems.audio,
      voice: this.systems.voice,
      saveSystem: this.systems.saveSystem,
      modeManager: this.systems.modeManager,
      hud: this
    });

    this.elCinematicHud = document.getElementById('cinematic-hud');
    this.elCineDots = document.getElementById('cine-progress-dots');
    this.elCineTitle = document.getElementById('cine-title');
    this.elCineSpeakerBadge = document.getElementById('cine-speaker-badge');
    this.elCineSpeakerPortrait = document.getElementById('cine-speaker-portrait');
    this.cinePortraitCtx = this.elCineSpeakerPortrait ? this.elCineSpeakerPortrait.getContext('2d') : null;
    this.elCineText = document.getElementById('cine-text');
    this.elCineCaption = document.getElementById('cine-caption');
    this.btnCinePrev = document.getElementById('btn-cine-prev');
    this.btnCinePause = document.getElementById('btn-cine-pause');
    this.btnCineNextLine = document.getElementById('btn-cine-next-line');
    this.btnCineNextBeat = document.getElementById('btn-cine-next-beat');
    this.btnCineSkip = document.getElementById('btn-cine-skip');
    this.elCineSkipConfirm = document.getElementById('cine-skip-confirm');
    this.btnCineConfirmSkip = document.getElementById('btn-cine-confirm-skip');
    this.btnCineCancelSkip = document.getElementById('btn-cine-cancel-skip');
    this._cineRenderedLineId = '';
    this._cineWordSpans = [];
    this._cineDotEls = [];

    this.elSummonModal = document.getElementById('summon-modal');
    this.elSummonCards = document.getElementById('summon-cards');
    this.selSummonClass = document.getElementById('summon-class-select');
    this.btnConfirmSummon = document.getElementById('btn-confirm-summon');

    this.elDialogueBox = document.getElementById('dialogue-box');
    this.elDlgPortrait = document.getElementById('dlg-portrait');
    this.dlgPortraitCtx = this.elDlgPortrait ? this.elDlgPortrait.getContext('2d') : null;
    this.elDlgSpeaker = document.getElementById('dlg-speaker');
    this.elDlgText = document.getElementById('dlg-text');
    this.elDlgChoices = document.getElementById('dlg-choices');
    this.btnDlgNext = document.getElementById('btn-dlg-next');
    this.btnDlgAuto = document.getElementById('btn-dlg-auto');
    this.btnDlgSkip = document.getElementById('btn-dlg-skip');
    this.btnDlgHistory = document.getElementById('btn-dlg-history');
    this.elDlgHistoryPanel = document.getElementById('dlg-history-panel');

    // Player HUD
    this.elPlayerHud = document.getElementById('player-hud');
    this.elHeroPortrait = document.getElementById('hero-hud-portrait');
    this.heroPortraitCtx = this.elHeroPortrait ? this.elHeroPortrait.getContext('2d') : null;
    this.elHeroTitle = document.getElementById('hero-hud-title');
    this.elHeroMeta = document.getElementById('hero-hud-meta');
    this.elHeroHpBar = document.getElementById('hero-hp-bar');
    this.elHeroMpBar = document.getElementById('hero-mp-bar');
    this.elHeroXpBar = document.getElementById('hero-xp-bar');
    this.elHeroHpTxt = document.getElementById('hero-hp-txt');
    this.elHeroMpTxt = document.getElementById('hero-mp-txt');
    this.elHeroResBar = document.getElementById('hero-res-bar');
    this.elHeroResTxt = document.getElementById('hero-res-txt');
    this.elSkillBar = document.getElementById('skill-hotbar');
    this.elQuestTracker = document.getElementById('player-quest-tracker');
    this.elCompass = document.getElementById('player-compass');
    this.elPrompt = document.getElementById('interact-prompt');
    this.btnAutoAdv = document.getElementById('btn-auto-adventure');
    this.btnMute = document.getElementById('btn-mute');
    this.btnVoiceToggle = document.getElementById('btn-voice-toggle');
    this.btnNarrateWorld = document.getElementById('btn-narrate-world');
    this.btnInspVoice = document.getElementById('btn-insp-voice');
    this.elVoiceSub = document.getElementById('voice-subtitle');
    this.elAudioUnlock = document.getElementById('audio-unlock-pill');
    this.elQuestToast = document.getElementById('quest-toast');

    // Debug F3 & Voice F4 Overlays
    this.elDebugOverlay = document.getElementById('debug-overlay');
    this.elDebugBody = document.getElementById('debug-body');
    this.btnDbgTestFight = document.getElementById('dbg-test-fight');
    this.btnDbgClickMove = document.getElementById('dbg-click-move');
    this.btnDbgAuto = document.getElementById('dbg-auto-adv');
    this.btnDbgRes = document.getElementById('dbg-fill-res');
    this.debugOpen = false;

    this.elVoiceDebugOverlay = document.getElementById('voice-debug-overlay');
    this.elVoiceDebugBody = document.getElementById('voice-debug-body');
    this.btnDbgVoiceTest = document.getElementById('dbg-voice-test');
    this.btnDbgVoiceCancel = document.getElementById('dbg-voice-cancel');
    this.voiceDebugOpen = false;
    this._lastVoiceDebugAt = 0;

    this.elPerfOverlay = document.getElementById('perf-overlay');
    this.elPerfBody = document.getElementById('perf-body');
    this.perfOpen = false;
    this._lastPerfAt = 0;

    this.btnRendererToggle = document.getElementById('btn-renderer-toggle');
    if (this.btnRendererToggle) {
      this.btnRendererToggle.textContent = this.renderer?.is3D ? '🧊 3D WebGL' : '🖼 2D Canvas';
    }

    // Anime Banners
    this.elAlertBanner = document.getElementById('invasion-alert-banner');
    this.elEpisodeCard = document.getElementById('episode-card');
    this.elEpisodeTitle = document.getElementById('episode-title');
    this.elEpisodeTeaser = document.getElementById('episode-teaser');
    this.elCutIn = document.getElementById('cutin-overlay');
    this.elCutInPortrait = document.getElementById('cutin-portrait');
    this.cutInCtx = this.elCutInPortrait ? this.elCutInPortrait.getContext('2d') : null;
    this.elCutInText = document.getElementById('cutin-move-name');
    this.elFanfare = document.getElementById('quest-fanfare');

    // Modals
    this.elModalBackdrop = document.getElementById('game-modal-backdrop');
    this.elModalTitle = document.getElementById('game-modal-title');
    this.elModalBody = document.getElementById('game-modal-body');
    this.btnModalClose = document.getElementById('btn-game-modal-close');
  }

  _wireGameCallbacks() {
    const { story, dialogue, cinematic, hero, modeManager } = this.systems;
    dialogue.onUpdateUI = () => this.renderDialogue();
    cinematic.onUpdateUI = () => this.renderCinematic();
    story.onStartDialogue = (nodes, cb) => dialogue.start(nodes, cb);
    story.onOpenSummonPicker = (pool, presets) => this.openSummonPicker(pool, presets);
    story.onOpenStatusWindow = () => this.openStatusModal();
    story.onEpisodeCard = (card) => this.showEpisodeCard(card);
    hero.onOpenStatusWindow = () => this.openStatusModal();
    hero.onPromptChange = (p) => this.renderPrompt(p);
    modeManager.onModeChange = () => this.syncModeUI();
  }

  _attachGameEvents() {
    const { modeManager, saveSystem, cinematic, dialogue, hero, kingdoms, quests, monsters, invasions, story } = this.systems;

    this.btnModeToggle?.addEventListener('click', () => modeManager.toggleMode());
    this.btnSaveNow?.addEventListener('click', () => {
      saveSystem.save('manual');
      this.btnSaveNow.textContent = '✓ Saved';
      setTimeout(() => { if (this.btnSaveNow) this.btnSaveNow.textContent = '💾 Save'; }, 1500);
    });
    this.btnReplayIntro?.addEventListener('click', () => {
      this.closeModal();
      this.systems.audio?.unlock();
      this.systems.voice?.unlockSpeech();
      this.titleScreen?.hide();
      cinematic.startOpening(() => {
        if (!this.systems.hero?.character) this.systems.story?.beginSummoningRitual();
      });
    });
    this.btnSettings?.addEventListener('click', () => { this.systems.audio?.play('ui_click'); this.openSettingsModal(); });
    this.btnPartyPortrait?.addEventListener('click', () => { this.systems.audio?.play('ui_click'); this.openPartyPortraitModal(); });
    this.btnAutoAdv?.addEventListener('click', () => this.toggleAutoAdventure());
    this.btnMute?.addEventListener('click', () => {
      const m = this.systems.audio?.toggleMute();
      if (this.btnMute) this.btnMute.textContent = m ? '🔇 Muted' : '🔊 Sound';
      if (m) this.systems.voice?.stop();
    });
    this.btnVoiceToggle?.addEventListener('click', () => {
      const en = this.systems.voice?.toggleEnabled();
      if (this.btnVoiceToggle) this.btnVoiceToggle.textContent = en ? '🎙 Voice: ON' : '🎙 Voice: OFF';
      this.systems.audio?.play('ui_click');
    });
    this.btnNarrateWorld?.addEventListener('click', () => {
      this.systems.audio?.unlock();
      this.systems.voice?.setEnabled(true);
      if (this.btnVoiceToggle) this.btnVoiceToggle.textContent = '🎙 Voice: ON';
      this.systems.voice?.speakWorldOverview(this.world);
    });
    this.btnInspVoice?.addEventListener('click', () => {
      this.systems.audio?.unlock();
      const c = this.world.charactersById.get(this.renderer.selectedId);
      if (c) this.systems.voice?.speakCharacterBio(c, this.world);
    });
    this.elAudioUnlock?.addEventListener('click', () => {
      this.systems.audio?.unlock();
      this.systems.voice?.onUserUnlock();
      if (this.elAudioUnlock) this.elAudioUnlock.hidden = true;
    });

    // F3 Debug quick test controls
    this.btnDbgTestFight?.addEventListener('click', () => {
      if (this.systems.modeManager.mode !== 'PLAYER') this.systems.modeManager.setMode('PLAYER');
      const count = hero.testFight();
      this.systems.questRunner?.showToast(`Spawned ${count} Goblins for combat verification!`, '#f87171');
      document.getElementById('world-canvas')?.focus({ preventScroll: true });
    });
    this.btnDbgClickMove?.addEventListener('click', () => {
      hero.clickToMove = !hero.clickToMove;
      this.update(performance.now(), true);
    });
    this.btnDbgAuto?.addEventListener('click', () => this.toggleAutoAdventure());
    this.btnDbgRes?.addEventListener('click', () => {
      hero.resonanceMeter = 100;
      hero.activateResonance(true);
    });

    // Keep keyboard focus anchored cleanly on #world-canvas when pressing buttons in Player Mode
    document.addEventListener('click', (e) => {
      if (e.target && e.target.tagName === 'BUTTON' && !this._activeModal && this.systems?.modeManager?.mode === 'PLAYER') {
        e.target.blur();
        document.getElementById('world-canvas')?.focus({ preventScroll: true });
      }
    });
    document.addEventListener('pointerover', (e) => {
      if (e.target && e.target.tagName === 'BUTTON') {
        this.systems?.audio?.play('ui_hover', { gain: 0.35 });
      }
    });

    this.btnInspCard?.addEventListener('click', () => {
      const c = this.world.charactersById.get(this.renderer.selectedId);
      if (c) this.openCharacterCardModal(c);
    });

    if (this.selVista) {
      for (const v of WORLD_VISTAS) {
        const opt = document.createElement('option');
        opt.value = v.id;
        opt.textContent = v.name;
        this.selVista.appendChild(opt);
      }
      this.selVista.addEventListener('change', () => {
        if (this.selVista.value) this.renderer.setVista(this.selVista.value);
      });
    }

    // Voiced Opening Beat & Skip Controls
    this.btnCinePrev?.addEventListener('click', () => cinematic.prevBeat());
    this.btnCinePause?.addEventListener('click', () => cinematic.togglePause());
    this.btnCineNextLine?.addEventListener('click', () => cinematic.skipLine());
    this.btnCineNextBeat?.addEventListener('click', () => cinematic.nextBeat());
    this.btnCineSkip?.addEventListener('click', () => cinematic.requestSkipAll());
    this.btnCineConfirmSkip?.addEventListener('click', () => cinematic.skip());
    this.btnCineCancelSkip?.addEventListener('click', () => cinematic.cancelSkipConfirm());

    this.btnDbgVoiceTest?.addEventListener('click', () => this.systems.voice?.testNarratorSample());
    this.btnDbgVoiceCancel?.addEventListener('click', () => this.systems.voice?.cancel());
    this.btnRendererToggle?.addEventListener('click', () => {
      const next = this.renderer?.is3D ? '2d' : '3d';
      window.setSeptalisRendererMode?.(next);
    });

    // Summon Hero Confirm
    for (const clsKey of Object.keys(CLASSES)) {
      const opt = document.createElement('option');
      opt.value = clsKey;
      opt.textContent = `${clsKey} (${CLASSES[clsKey].weaponLabel})`;
      this.selSummonClass?.appendChild(opt);
    }
    this.btnConfirmSummon?.addEventListener('click', () => {
      this.elSummonModal.classList.remove('open');
      story.chooseSummonedHero(this._selectedSummonIdx, this.selSummonClass.value);
      modeManager.setMode('PLAYER');
      this.syncModeUI();
    });

    // Dialogue controls
    this.btnDlgNext?.addEventListener('click', () => dialogue.advance());
    this.btnDlgAuto?.addEventListener('click', () => {
      dialogue.autoMode = !dialogue.autoMode;
      this.btnDlgAuto.classList.toggle('active', dialogue.autoMode);
    });
    this.btnDlgSkip?.addEventListener('click', () => dialogue.skip());
    this.btnDlgHistory?.addEventListener('click', () => {
      this.elDlgHistoryPanel.classList.toggle('open');
      this.elDlgHistoryPanel.replaceChildren();
      for (const h of dialogue.history) {
        const div = document.createElement('div');
        div.className = 'dlg-hist-row';
        div.textContent = `${h.speaker}: ${h.text}`;
        this.elDlgHistoryPanel.appendChild(div);
      }
    });

    // Modal close
    this.btnModalClose?.addEventListener('click', () => this.closeModal());

    // Player HUD action bar buttons
    document.querySelectorAll('[data-hud-panel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.hudPanel;
        if (kind === 'quests') this.openQuestsModal();
        else if (kind === 'inventory') this.openInventoryModal();
        else if (kind === 'status') this.openStatusModal();
        else if (kind === 'party') this.openPartyModal();
        else if (kind === 'map') this.openWorldMapModal();
        else if (kind === 'dungeon') this.openDungeonModal();
      });
    });

    // God-Mode Extended Tools
    this.btnGodSummonMore?.addEventListener('click', () => {
      const c = this.world.addCharacterDirect({
        species: 'Human',
        islandId: 'concordia',
        modernOutfit: 'office_jacket',
        role: 'Adventurer',
        isHero: true,
        thought: 'Another traveler summoned to aid Septalis!'
      });
      if (c && this.world.guilds) this.world.guilds.promoteToAdventurer(c, 'Knight', 'D');
      if (c) this.renderer.panTo(c.x, c.y, 1.5);
    });
    this.btnGodSpawnCamp?.addEventListener('click', () => {
      const islId = this.selSpawnIsland?.value || 'valoria';
      const cp = monsters.spawnCamp(islId, islId === 'abyssal' ? 'abyssal_rift' : 'goblin_camp');
      if (cp) this.renderer.panTo(cp.x, cp.y, 1.3);
    });
    this.btnGodWyvernRaid?.addEventListener('click', () => invasions.triggerWyvernRaid(this.selSpawnIsland?.value || null, 2));
    this.btnGodBless?.addEventListener('click', () => kingdoms.blessKingdom(this.selSpawnIsland?.value || 'valoria'));
    this.btnGodCurse?.addEventListener('click', () => kingdoms.curseKingdom(this.selSpawnIsland?.value || 'valoria'));
    this.btnGodCompleteQuest?.addEventListener('click', () => {
      const open = quests.openQuests[0];
      if (open) quests.completeQuest(open, [], Boolean(open.assignedToHero));
    });
    this.btnGodPromoteChar?.addEventListener('click', () => {
      const c = this.world.charactersById.get(this.renderer.selectedId);
      if (c && this.world.guilds) {
        if (!c.adv) this.world.guilds.promoteToAdventurer(c, 'Warrior', 'D');
        else c.adv.rank = 'A';
        this.update(0, true);
      }
    });
    this.btnGodAdvanceStory?.addEventListener('click', () => story.advanceChapterDebug());
    this.btnGodDemonCutIn?.addEventListener('click', () => this.openDemonKingModal());
    this.btnGodResetWorld?.addEventListener('click', () => {
      saveSystem.clearSave();
      window.location.reload();
    });
  }

  showTitleScreen() {
    this.titleScreen?.show();
  }

  syncModeUI() {
    const isPlayer = this.systems.modeManager.mode === 'PLAYER';
    if (this.btnModeToggle) {
      this.btnModeToggle.textContent = isPlayer ? '🎮 Player Mode (Tab)' : '👁 God Mode (Tab)';
      this.btnModeToggle.classList.toggle('player-active', isPlayer);
    }
    this.elPlayerHud?.classList.toggle('active', isPlayer);
    if (isPlayer) {
      this.elGodDrawer?.classList.remove('open');
      this.btnGodToggle?.classList.remove('active');
    }
  }

  refreshSettingsUI() {
    this.world.permadeath = Boolean(this.systems.hero.settings.permadeath);
  }

  renderCinematic() {
    const cin = this.systems.cinematic;
    if (!this.elCinematicHud) return;
    this.elCinematicHud.classList.toggle('active', cin.active);
    if (!cin.active) return;

    const s = cin.currentStop;
    const voice = this.systems.voice;

    // Progress dot row (created once)
    if (this.elCineDots && this._cineDotEls.length !== cin.stops.length) {
      this.elCineDots.replaceChildren();
      this._cineDotEls = cin.stops.map((beat, idx) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'cine-dot';
        dot.title = beat.title;
        dot.addEventListener('click', () => {
          voice?.cancel();
          cin._enterBeat(idx);
          this.renderCinematic();
        });
        this.elCineDots.appendChild(dot);
        return dot;
      });
    }
    for (let i = 0; i < this._cineDotEls.length; i++) {
      const d = this._cineDotEls[i];
      d.classList.toggle('active', i === cin.stopIdx);
      d.classList.toggle('passed', i < cin.stopIdx);
    }

    if (this.btnCinePause) {
      this.btnCinePause.textContent = cin.paused ? '▶ Resume' : '⏸ Pause';
    }
    if (this.elCineSkipConfirm) {
      this.elCineSkipConfirm.hidden = !cin.confirmSkipOpen;
    }

    if (s) {
      this.elCineTitle.textContent = s.title;
      this.elCineCaption.textContent = s.caption || '';
      this.elCineCaption.hidden = !s.caption;
    }

    const prof = cin.activeProfile;
    if (this.elCineSpeakerBadge && prof) {
      this.elCineSpeakerBadge.textContent = prof.speaker;
      this.elCineSpeakerBadge.style.color = prof.color || '#fde68a';
    }

    // Speaker Bust Portrait when a cast member speaks
    if (this.elCineSpeakerPortrait && this.cinePortraitCtx) {
      if (cin.activeCharacter) {
        this.elCineSpeakerPortrait.hidden = false;
        cin.drawSpeakerPortrait(this.cinePortraitCtx, this.renderer.animTime, 128);
      } else {
        this.elCineSpeakerPortrait.hidden = true;
      }
    }

    // Karaoke word-highlighted Subtitles (respects subtitlesEnabled setting)
    const showSubs = voice ? Boolean(voice.settings.subtitlesEnabled) : true;
    this.elCineText.hidden = !showSubs;
    if (showSubs) {
      const line = cin.activeLine;
      const lineKey = line ? `${line.id}_${line.text.length}` : 'empty';
      if (this._cineRenderedLineId !== lineKey) {
        this._cineRenderedLineId = lineKey;
        this.elCineText.replaceChildren();
        this._cineWordSpans = [];
        const tokens = cin.words.length ? cin.words.map((w) => w.word) : (line?.text ? line.text.split(/\s+/) : []);
        tokens.forEach((wordTxt, wi) => {
          const sp = document.createElement('span');
          sp.className = 'cine-word';
          sp.textContent = wi < tokens.length - 1 ? `${wordTxt} ` : wordTxt;
          this.elCineText.appendChild(sp);
          this._cineWordSpans.push(sp);
        });
      }
      const activeIdx = cin.activeWordIndex;
      for (let i = 0; i < this._cineWordSpans.length; i++) {
        const sp = this._cineWordSpans[i];
        sp.classList.toggle('active', i === activeIdx);
        sp.classList.toggle('passed', activeIdx >= 0 && i < activeIdx);
      }
    }
  }

  openSummonPicker(pool, presets) {
    if (!this.elSummonModal || !this.elSummonCards) return;
    this.elSummonCards.replaceChildren();
    this.systems.voice?.speak(
      'The Summoning Ritual of Concordia is complete! Three travelers arrived from beyond the sky. Select one character to awaken as your Hero!',
      'Narrator',
      'Summoning Ritual'
    );
    pool.forEach((char, idx) => {
      const preset = presets[idx] || presets[0];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'summon-card' + (idx === this._selectedSummonIdx ? ' selected' : '');
      const port = document.createElement('canvas');
      port.width = 256;
      port.height = 256;
      drawPortraitBust(port.getContext('2d'), char, this.renderer.animTime, 256, { sunHoriz: -0.35, world: this.world });

      const title = document.createElement('strong');
      title.textContent = char.name;
      const outfit = document.createElement('span');
      outfit.className = 'summon-outfit';
      outfit.textContent = preset.outfitName;
      const bio = document.createElement('p');
      bio.textContent = preset.bio;

      card.append(port, title, outfit, bio);
      card.addEventListener('click', () => {
        this._selectedSummonIdx = idx;
        if (this.selSummonClass) this.selSummonClass.value = preset.defaultClass;
        this.elSummonCards.querySelectorAll('.summon-card').forEach((el, j) => el.classList.toggle('selected', j === idx));
        this.systems.voice?.speak(`${char.name}, wearing the ${preset.outfitName}. ${preset.bio} Starting class: ${preset.defaultClass}.`, 'Human', char.name);
      });
      this.elSummonCards.appendChild(card);
    });
    this.elSummonModal.classList.add('open');
  }

  renderDialogue() {
    const dlg = this.systems.dialogue;
    if (!this.elDialogueBox) return;
    this.elDialogueBox.classList.toggle('active', dlg.active);
    if (!dlg.active) return;

    const n = dlg.currentNode;
    if (!n) return;
    this.elDlgSpeaker.textContent = n.speaker === 'Hero' ? (this.systems.hero.character?.name || 'Hero') : n.speaker;
    this.elDlgText.textContent = dlg.visibleText;
    if (this.dlgPortraitCtx) {
      dlg.drawSpeakerPortrait(this.dlgPortraitCtx, this.renderer.animTime, 256);
    }

    this.elDlgChoices.replaceChildren();
    if (dlg.isLineFinished && n.choices && n.choices.length > 0) {
      n.choices.forEach((ch, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'dlg-choice-btn';
        b.textContent = ch.label;
        b.addEventListener('click', () => dlg.choose(idx));
        this.elDlgChoices.appendChild(b);
      });
      this.btnDlgNext.style.display = 'none';
    } else {
      this.btnDlgNext.style.display = '';
      this.btnDlgNext.textContent = dlg.isLineFinished ? 'Next ▶' : 'Complete';
    }
  }

  showEpisodeCard(card) {
    if (!this.elEpisodeCard) return;
    this.elEpisodeTitle.textContent = card.title;
    this.elEpisodeTeaser.textContent = card.teaser;
    this.elEpisodeCard.classList.add('active');
    setTimeout(() => this.elEpisodeCard?.classList.remove('active'), 4200);
  }

  renderPrompt(prompt) {
    if (!this.elPrompt) return;
    if (!prompt || this.systems.modeManager.mode !== 'PLAYER') {
      this.elPrompt.classList.remove('active');
      return;
    }
    this.elPrompt.textContent = prompt.label;
    this.elPrompt.classList.add('active');
  }

  toggleDebugOverlay() {
    this.debugOpen = !this.debugOpen;
    this.elDebugOverlay?.classList.toggle('open', this.debugOpen);
    this.systems.audio?.play('ui_click');
    if (this.debugOpen) this._updateDebugOverlay();
  }

  toggleVoiceDebugOverlay() {
    this.voiceDebugOpen = !this.voiceDebugOpen;
    this.elVoiceDebugOverlay?.classList.toggle('open', this.voiceDebugOpen);
    this.systems.audio?.play('ui_click');
    if (this.voiceDebugOpen) this._updateVoiceDebugOverlay();
  }

  togglePerfOverlay() {
    this.perfOpen = !this.perfOpen;
    this.elPerfOverlay?.classList.toggle('open', this.perfOpen);
    this.systems.audio?.play('ui_click');
    if (this.perfOpen) this._updatePerfOverlay();
  }

  toggleAutoAdventure() {
    const active = this.systems.hero?.toggleAutoAdventure();
    if (this.btnAutoAdv) {
      this.btnAutoAdv.textContent = active ? '🤖 Auto: ON (T)' : '🤖 Auto: OFF (T)';
      this.btnAutoAdv.classList.toggle('active', Boolean(active));
    }
    this.systems.questRunner?.showToast(active ? 'Auto-Adventure Engaged (Press WASD anytime to take over)' : 'Manual Controls Active', '#7dd3fc');
  }

  handleInteractKey() {
    const { hero, guilds, story } = this.systems;
    const p = hero.currentPrompt;
    if (!p) return;
    if (p.kind === 'node' && p.node) {
      // Begin holding E on nearby Gather / Mine / Craft / Cook / Fish / Clue node
      hero.holdInteractNodeId = p.node.id;
      return;
    }
    if (p.kind === 'dock') this.openSailModal();
    else if (p.kind === 'guild') this.openQuestsModal();
    else if (p.kind === 'npc' && p.npc) {
      const npc = p.npc;
      if (npc.role === 'Ruler') {
        const k = this.world.kingdoms?.getByIsland(npc.kingdomId);
        this.systems.dialogue.start([
          { speaker: npc.name, expr: 'happy', text: `${k?.name || 'Our realm'} greets you! Treasury: ${k?.treasury || 0}g, Security: ${Math.round(k?.security || 0)}%. ${k?.lastDecision || ''}` }
        ]);
      } else if (npc.role === 'Guildmaster') {
        this.openQuestsModal();
      } else {
        const bond = hero.raiseBond(npc);
        this.systems.dialogue.start([
          { speaker: npc.name, expr: 'happy', text: `"${npc.thought}" (Friendship Bond Lv.${bond}!)` }
        ]);
      }
      if (guilds && story) { /* references kept live */ }
    }
  }

  update(nowMs, force = false) {
    super.update(nowMs, force);
    if (!this.systems) return;
    const { invasions, hero, dialogue } = this.systems;

    // Alert Banner (dirty-checked; zero DOM work when unchanged)
    if (this.elAlertBanner) {
      const ab = invasions.alertBanner;
      const key = ab ? ab.text : '';
      if (key !== this._lastAlertKey) {
        this._lastAlertKey = key;
        this.elAlertBanner.classList.toggle('active', Boolean(ab));
        if (ab) this.elAlertBanner.textContent = `⚠ ${ab.text}`;
        this.world.perf?.markDomWrite(1);
      }
    }

    // Special Move 512px Cut-In & Quest Complete Fanfare (dirty-checked)
    if (this.elCutIn) {
      const ci = hero.cutIn;
      const cKey = ci ? `${ci.skillName}|${ci.entity?.id || 0}` : '';
      if (cKey !== this._lastCutInKey) {
        this._lastCutInKey = cKey;
        this.elCutIn.classList.toggle('active', Boolean(ci));
        if (ci) this.elCutInText.textContent = ci.skillName;
        this.world.perf?.markDomWrite(1);
      }
      if (ci && this.cutInCtx) {
        const entity = ci.entity || hero.character;
        if (entity) drawCutInPortrait(this.cutInCtx, entity, ci.skillName, this.renderer.animTime, 512, 512);
      }
    }
    if (this.elFanfare) {
      const qf = hero.questBanner;
      const fKey = qf ? `${qf.title}|${qf.gold}|${qf.xp}` : '';
      if (fKey !== this._lastFanfareKey) {
        this._lastFanfareKey = fKey;
        this.elFanfare.classList.toggle('active', Boolean(qf));
        if (qf) this.elFanfare.textContent = `✦ QUEST COMPLETE: ${qf.title} (+${qf.gold}g, +${qf.xp} XP) ✦`;
        this.world.perf?.markDomWrite(1);
      }
    }

    // Typewriter updates (256px expressive speaker bust)
    if (dialogue.active && this.dlgPortraitCtx) {
      dialogue.drawSpeakerPortrait(this.dlgPortraitCtx, this.renderer.animTime, 256);
    }

    if (this.elAudioUnlock) {
      const unl = Boolean(this.systems.audio?.unlocked);
      if (unl !== this._lastAudioUnlocked) {
        this._lastAudioUnlocked = unl;
        this.elAudioUnlock.hidden = unl;
        this.world.perf?.markDomWrite(1);
      }
    }
    if (this.elVoiceSub && (force || nowMs - this._lastVoiceSubAt >= 100)) {
      this._lastVoiceSubAt = nowMs;
      const v = this.systems.voice;
      const showSub = Boolean(v?.isSpeaking && v.currentSubtitle);
      const subKey = showSub ? `${v.currentSpeaker}|${v.currentSubtitle.slice(0, 140)}` : '';
      if (subKey !== this._lastVoiceSubKey) {
        this._lastVoiceSubKey = subKey;
        this.elVoiceSub.classList.toggle('active', showSub);
        if (showSub) this.elVoiceSub.textContent = `🎙 ${v.currentSpeaker}: ${v.currentSubtitle.slice(0, 140)}${v.currentSubtitle.length > 140 ? '…' : ''}`;
        this.world.perf?.markDomWrite(1);
      }
    }
    if (this.elQuestToast) {
      const t = this.systems.questRunner?.toast;
      const tKey = t ? `${t.text}|${t.color}` : '';
      if (tKey !== this._lastToastKey) {
        this._lastToastKey = tKey;
        this.elQuestToast.classList.toggle('active', Boolean(t));
        if (t) {
          this.elQuestToast.textContent = t.text;
          this.elQuestToast.style.borderColor = t.color;
        }
        this.world.perf?.markDomWrite(1);
      }
    }

    // Player HUD live update (~5 Hz, pooled skill buttons)
    if (this.systems.modeManager.mode === 'PLAYER' && (force || nowMs - this._lastPlayerHudUpdate >= 200)) {
      this._lastPlayerHudUpdate = nowMs;
      this._updatePlayerHud(nowMs);
    }

    // Debug F3 Overlay live update (~5 Hz)
    if (this.debugOpen && this.elDebugBody && (force || !this._lastDebugAt || nowMs - this._lastDebugAt >= 200)) {
      this._lastDebugAt = nowMs;
      this._updateDebugOverlay();
    }

    // Voice F4 Debug Overlay & Opening Portrait live refresh (<= 10 Hz)
    if (this.systems.cinematic?.active && (force || nowMs - this._lastVoiceDebugAt >= 100)) {
      this._lastVoiceDebugAt = nowMs;
      if (this.systems.cinematic.activeCharacter && this.elCineSpeakerPortrait && !this.elCineSpeakerPortrait.hidden && this.cinePortraitCtx) {
        this.systems.cinematic.drawSpeakerPortrait(this.cinePortraitCtx, this.renderer.animTime, 128);
      }
      if (this.voiceDebugOpen) this._updateVoiceDebugOverlay();
    } else if (this.voiceDebugOpen && this.elVoiceDebugBody && (force || nowMs - this._lastVoiceDebugAt >= 120)) {
      this._lastVoiceDebugAt = nowMs;
      this._updateVoiceDebugOverlay();
    }

    if (this.perfOpen && this.elPerfBody && (force || nowMs - this._lastPerfAt >= 120)) {
      this._lastPerfAt = nowMs;
      this._updatePerfOverlay();
    }
  }

  _updatePerfOverlay() {
    if (!this.elPerfBody) return;
    const pm = this.world.perf;
    const mem = this.renderer.getMemoryReport ? this.renderer.getMemoryReport() : {};
    const heapMB = pm?.getJsHeapMB ? pm.getJsHeapMB() : null;
    const sec = pm?.sections || {};
    const memLine = `Baked MB: ${mem.totalMB ?? 0} (Port:${mem.portraitsMB ?? 0} Close:${mem.closeMB ?? 0} Mid:${mem.midMB ?? 0} Atl:${mem.atlasMB ?? 0} Isl:${mem.islandsMB ?? 0})`;
    const coreLine = pm
      ? `Frame ms (120): Avg ${pm.avgFrameMs.toFixed(1)} | Worst ${pm.worstFrameMs.toFixed(1)} | GC >40ms: ${pm.gcHitches}\n` +
        `Sim/tick: ${pm.simMs}ms | Render: ${pm.renderMs}ms | Draws: ${pm.drawCalls} | Vis/Tot Chars: ${pm.visibleCharacters}/${pm.totalCharacters}\n` +
        `Monsters: ${pm.activeMonsters} | Particles: ${pm.activeParticles} | Audio Voices: ${pm.activeAudioVoices} | DOM/s: ${pm.domUpdatesPerSec} | Heap: ${heapMB !== null ? heapMB + 'MB' : 'N/A'}\n` +
        `Sections ms -> Ocean:${sec.ocean} Isl:${sec.islands} Bld:${sec.buildings} Chr:${sec.characters} Mon:${sec.monsters} Prt:${sec.particles} Lgt:${sec.lighting} UI:${sec.uiMinimap}\n` +
        `${memLine}`
      : memLine;

    if (this.renderer.is3D && this.renderer.getPerfStats) {
      const p = this.renderer.getPerfStats();
      this.elPerfBody.textContent = [
        `Engine: 3D WebGL | FPS: ${p.fps} | Ladder L${pm?.qualityLevel ?? 4} (${p.quality}/${p.qualityMode}) | Scale: ${p.renderScale}x DPR:${this.renderer.dpr.toFixed(2)}`,
        `3D GPU -> Draws: ${p.calls} | Tris: ${p.triangles.toLocaleString()} | Geo: ${p.geometries} Tex: ${p.textures} (~${p.estTextureMB}MB)`,
        coreLine,
        `LOD -> NEAR:${this.renderer.charFactory.activeById.size} MID:${this.renderer.crowd.midCount} FAR:${this.renderer.crowd.farCount}`
      ].join('\n');
    } else {
      this.elPerfBody.textContent = [
        `Engine: 2D Canvas | FPS: ${this.renderer.fps} | Ladder L${pm?.qualityLevel ?? 4} (${this.renderer.effectiveQuality}/${this.renderer.qualityMode}) | DPR:${this.renderer.dpr.toFixed(2)}`,
        coreLine
      ].join('\n');
    }
  }

  _updateVoiceDebugOverlay() {
    const v = this.systems.voice;
    if (!v || !this.elVoiceDebugBody) return;
    const snap = v.getDebugSnapshot ? v.getDebugSnapshot() : {};
    const mem = this.renderer.getMemoryReport ? this.renderer.getMemoryReport() : null;
    const lines = [
      `Speech API Supported: ${snap.supported} | Unlocked: ${snap.speechUnlocked} | Paused: ${snap.paused}`,
      `Voice: ${snap.voiceEnabled ? 'ON' : 'OFF'} | CharVoices: ${snap.characterVoicesEnabled ? 'ON' : 'OFF'} | Subtitles: ${snap.subtitlesEnabled ? 'ON' : 'OFF'} | AccentSFX: ${snap.accentSfxEnabled ? 'ON' : 'OFF'}`,
      `Narrator Voice: ${snap.narratorVoice} (Rate:${snap.narratorRate} Pitch:${snap.narratorPitch} Vol:${snap.volume})`,
      `Last Mode: ${snap.lastMode} | Active: [${snap.activeSpeaker}] (${snap.activeLineId}) | Queue: ${snap.queueLength}`,
      `Last Error: ${snap.lastError}`,
      mem ? `Memory (MB): Port:${mem.portraitsMB} | Close:${mem.closeMB} | Mid:${mem.midMB} | Atlas:${mem.atlasMB} | SpriteSum:${mem.spriteTotalMB ?? mem.totalMB}` : '',
      `--- Detected Voices (${snap.voicesCount || 0}) ---`,
      ...(snap.voicesList?.length ? snap.voicesList : ['(None reported by runtime — using timed subtitle reader)']),
      `--- Cast Voice Assignments ---`,
      ...(snap.speakerAssignments || [])
    ].filter(Boolean);
    this.elVoiceDebugBody.textContent = lines.join('\n');
  }

  _updateDebugOverlay() {
    const h = this.systems.hero;
    const c = h.character;
    const q = h.activeQuestId ? this.systems.quests.getQuest(h.activeQuestId) : null;
    const qr = this.systems.questRunner;
    const nearM = c && this.systems.monsters ? this.systems.monsters.findNearestMonster(c.x, c.y, 9999) : null;
    const nearDist = nearM && c ? Math.round(Math.hypot(nearM.x - c.x, nearM.y - c.y)) : null;
    const audio = this.systems.audio;
    const music = this.systems.music;
    const dv = this.systems.devValidation;

    const lines = [
      `Mode: ${this.systems.modeManager.mode} | Auto-Adv(T): ${h.autoAdventure ? 'ON' : 'OFF'} | ClickMove: ${h.clickToMove ? 'ON' : 'OFF'}`,
      `Hero State: ${c ? c.state : 'N/A'} | Anim: ${h.animState} (timer:${h.animTimer.toFixed(2)}s)`,
      `Last Key: ${h.lastInputKey} | Vel: (${h.vx.toFixed(1)}, ${h.vy.toFixed(1)}) | Pos: ${c ? `${Math.round(c.x)},${Math.round(c.y)}` : '-'}`,
      `Resonance Meter: ${Math.round(h.resonanceMeter)}% | Active: ${c?.resonanceTimer > 0 ? c.resonanceTimer.toFixed(1) + 's' : 'No'} | Guard:${h.guarding}`,
      `Quest: ${q ? `[${q.difficulty}] ${q.title} -> ${qr?.getStepProgressText(q) || q.status}` : 'None'}`,
      qr?.lastQuestError ? `⚠ QUEST ERROR: ${qr.lastQuestError}` : `Quest Error: None`,
      `Nearest Enemy: ${nearM ? `${nearM.name} (${nearM.state}) @ ${nearDist}px` : 'None'} | Active Enemies: ${this.systems.monsters?.monsters.length || 0}`,
      `FPS: ${this.renderer.fps} | Audio: ${audio?.unlocked ? (audio.muted ? 'Muted' : 'ON') : 'Locked'} | Theme: ${music?.currentTheme || '-'}`,
      `No-Silent-States Check: ${dv?.passed ? `PASS (${dv.totalChecked})` : `FAIL: ${dv?.issues?.join(', ')}`}`
    ];
    this.elDebugBody.textContent = lines.join('\n');
  }

  _updateInspector() {
    super._updateInspector();
    if (!this.elInspRpg) return;
    const c = this.world.charactersById.get(this.renderer.selectedId);
    if (!c) return;

    this.elInspRpg.replaceChildren();
    if (c.role === 'Ruler' && this.world.kingdoms) {
      const k = this.world.kingdoms.getByIsland(c.kingdomId);
      if (k) {
        const box = document.createElement('div');
        box.className = 'insp-rpg-box';
        box.textContent = `${k.name} · Treasury: ${k.treasury}g · Security: ${Math.round(k.security)}% · Morale: ${Math.round(k.morale)}% · Guards: ${k.army} · Damaged: ${k.buildingsDamaged.length}`;
        this.elInspRpg.appendChild(box);
      }
    } else if (c.adv) {
      const a = c.adv;
      const box = document.createElement('div');
      box.className = 'insp-rpg-box';
      box.textContent = `Rank ${a.rank} ${a.classKey} Lv.${a.level} · HP ${Math.round(a.hp)}/${a.maxHp} · Gold: ${a.gold}g · Renown: ${a.renown}`;
      this.elInspRpg.appendChild(box);
    }
  }

  _updatePlayerHud(nowMs = performance.now()) {
    const h = this.systems.hero;
    const c = h.character;
    if (!c) return;

    const pKey = `${c.id}|${c.mood}|${c.resonanceTimer > 0 ? 1 : 0}`;
    if (this.heroPortraitCtx && (pKey !== this._lastHeroPortKey || !this._lastHeroPortDraw || nowMs - this._lastHeroPortDraw >= 850)) {
      this._lastHeroPortKey = pKey;
      this._lastHeroPortDraw = nowMs;
      drawPortraitBust(this.heroPortraitCtx, c, this.renderer.animTime, 256, {
        sunHoriz: -Math.cos(this.world.sun.angle),
        world: this.world,
        procedural: this.renderer.spriteFactory?.procedural || null
      });
    }
    const titleStr = `${c.name} · Rank ${h.rank} ${h.classKey}`;
    if (titleStr !== this._lastHeroTitle) { this._lastHeroTitle = titleStr; this.elHeroTitle.textContent = titleStr; }
    const metaStr = `Lv.${h.level} · ${h.gold}g · ${c.resonanceTimer > 0 ? '⚡ RESONANCE' : this.world.islandsById.get(c.currentIslandId)?.name || ''}`;
    if (metaStr !== this._lastHeroMeta) { this._lastHeroMeta = metaStr; this.elHeroMeta.textContent = metaStr; }

    const hpPct = `${Math.max(0, Math.min(100, (h.hp / h.maxHp) * 100)) | 0}%`;
    const mpPct = `${Math.max(0, Math.min(100, (h.mp / h.maxMp) * 100)) | 0}%`;
    const xpPct = `${Math.max(0, Math.min(100, (h.xp / h.nextXp) * 100)) | 0}%`;
    const hpTxt = `${Math.round(h.hp)}/${h.maxHp}`;
    const mpTxt = `${Math.round(h.mp)}/${h.maxMp}`;
    if (this._lastHpTxt !== hpTxt) {
      this._lastHpTxt = hpTxt;
      this.elHeroHpBar.style.width = hpPct;
      this.elHeroHpTxt.textContent = hpTxt;
    }
    if (this._lastMpTxt !== mpTxt) {
      this._lastMpTxt = mpTxt;
      this.elHeroMpBar.style.width = mpPct;
      this.elHeroMpTxt.textContent = mpTxt;
    }
    if (this._lastXpPct !== xpPct) {
      this._lastXpPct = xpPct;
      this.elHeroXpBar.style.width = xpPct;
    }
    const resTxt = c.resonanceTimer > 0 ? '⚡ ACTIVE' : h.resonanceMeter >= 100 ? 'READY [R]' : `${Math.round(h.resonanceMeter)}%`;
    if (this._lastResTxt !== resTxt) {
      this._lastResTxt = resTxt;
      if (this.elHeroResBar) this.elHeroResBar.style.width = `${Math.max(0, Math.min(100, h.resonanceMeter)) | 0}%`;
      if (this.elHeroResTxt) this.elHeroResTxt.textContent = resTxt;
    }
    if (this.btnAutoAdv) {
      const autoStr = h.autoAdventure ? '🤖 Auto: ON (T)' : '🤖 Auto: OFF (T)';
      if (this._lastAutoStr !== autoStr) {
        this._lastAutoStr = autoStr;
        this.btnAutoAdv.textContent = autoStr;
        this.btnAutoAdv.classList.toggle('active', Boolean(h.autoAdventure));
      }
    }

    // Pooled Skill hotbar (build buttons once, update only on cooldown/name change!)
    const skills = h.getActiveSkills();
    if (!this._skillPool || this._skillPool.length !== skills.length) {
      this._skillPool = [];
      this.elSkillBar.replaceChildren();
      for (let i = 0; i < skills.length; i++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'skill-slot';
        const kSpan = document.createElement('span');
        kSpan.className = 'skill-key';
        kSpan.textContent = String(i + 1);
        const nSpan = document.createElement('span');
        nSpan.className = 'skill-name';
        const mSpan = document.createElement('span');
        mSpan.className = 'skill-mp';
        btn.append(kSpan, nSpan, mSpan);
        const idx = i;
        btn.addEventListener('click', () => h.useSkill(idx));
        this.elSkillBar.appendChild(btn);
        this._skillPool.push({ btn, nSpan, mSpan, lastKey: '' });
      }
    }
    for (let i = 0; i < skills.length; i++) {
      const sk = skills[i];
      const cd = h.skillCooldowns[i];
      const label = cd > 0 ? `${cd.toFixed(1)}s` : sk.name;
      const mpLabel = `${sk.mp} MP`;
      const rowKey = `${label}|${mpLabel}|${cd > 0 ? 1 : 0}`;
      const cell = this._skillPool[i];
      if (cell.lastKey !== rowKey) {
        cell.lastKey = rowKey;
        cell.btn.className = cd > 0 ? 'skill-slot on-cd' : 'skill-slot';
        cell.nSpan.textContent = label;
        cell.mSpan.textContent = mpLabel;
      }
    }

    // Quest Tracker + Step Progress + Compass (dirty-checked)
    const q = h.activeQuestId ? this.systems.quests.getQuest(h.activeQuestId) : null;
    if (q) {
      const stepTxt = this.systems.questRunner ? this.systems.questRunner.getStepProgressText(q) : `${q.progress}/${q.targetCount}`;
      const qtStr = `[${q.difficulty}] ${q.title} — ${stepTxt}`;
      if (this._lastQtStr !== qtStr) { this._lastQtStr = qtStr; this.elQuestTracker.textContent = qtStr; }
      const ang = Math.atan2(q.targetY - c.y, q.targetX - c.x);
      const dirs = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
      const dirLabel = dirs[Math.round(((ang + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8];
      const dist = Math.round(Math.hypot(q.targetX - c.x, q.targetY - c.y));
      const cpStr = `🧭 ${dirLabel} (${dist}m)`;
      if (this._lastCpStr !== cpStr) { this._lastCpStr = cpStr; this.elCompass.textContent = cpStr; }
    } else {
      const qtStr = 'No active quest — press Q (Board) or T (Auto)';
      if (this._lastQtStr !== qtStr) { this._lastQtStr = qtStr; this.elQuestTracker.textContent = qtStr; }
      const cpStr = `Threat: ${Math.round(this.systems.invasions.threatLevel)}% (${this.systems.invasions.waveStage})`;
      if (this._lastCpStr !== cpStr) { this._lastCpStr = cpStr; this.elCompass.textContent = cpStr; }
    }
  }

  _drawMinimap() {
    super._drawMinimap();
    const ctx = this.minimapCtx;
    const mw = this.elMinimap.width;
    const mh = this.elMinimap.height;
    const sx = mw / WORLD_W;
    const sy = mh / WORLD_H;

    // Red pulsing warning rings on invaded islands
    if (this.systems?.invasions) {
      for (const [islId] of this.systems.invasions.pulsingIslands) {
        const isl = this.world.islandsById.get(islId);
        if (!isl) continue;
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(isl.x * sx, isl.y * sy, 10 + Math.sin(this.renderer.animTime * 8) * 3, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Monster dots (red) + Active Quest objective (cyan diamond)
    if (this.systems?.monsters) {
      ctx.fillStyle = '#ef4444';
      for (const m of this.systems.monsters.monsters) {
        ctx.fillRect((m.x * sx) | 0, (m.y * sy) | 0, 2, 2);
      }
    }
    const q = this.systems?.hero?.activeQuestId ? this.systems.quests.getQuest(this.systems.hero.activeQuestId) : null;
    if (q) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(q.targetX * sx, q.targetY * sy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Modal Builders
  _openModal(title, buildFn) {
    this._activeModal = title;
    this.elModalTitle.textContent = title;
    this.elModalBody.replaceChildren();
    buildFn(this.elModalBody);
    this.elModalBackdrop.classList.add('open');
  }

  closeModal() {
    this._activeModal = null;
    this.elModalBackdrop?.classList.remove('open');
    document.getElementById('world-canvas')?.focus({ preventScroll: true });
  }

  openStatusModal() {
    const h = this.systems.hero;
    if (!h.character) return;
    this._openModal('Status Window & Skill Tree', (root) => {
      const box = document.createElement('div');
      box.className = 'status-window-card';
      const info = document.createElement('p');
      info.textContent = `${h.character.name} | Titles: ${h.titles.join(', ')} | Class: ${h.classKey} | Rank: ${h.rank} | Lv.${h.level} (XP ${h.xp}/${h.nextXp})`;
      const stats = document.createElement('p');
      stats.textContent = `HP ${Math.round(h.hp)}/${h.maxHp} · MP ${Math.round(h.mp)}/${h.maxMp} · ATK ${h.atk} · DEF ${h.def} · SPD ${h.spd} · LUCK ${h.luck} · Skill Pts: ${h.skillPoints}`;
      box.append(info, stats);
      root.appendChild(box);

      const treeWrap = document.createElement('div');
      treeWrap.className = 'modal-list';
      for (const b of SKILL_TREE_BRANCHES) {
        const row = document.createElement('div');
        row.className = 'modal-row';
        const lbl = document.createElement('span');
        lbl.textContent = `${b.name} (${h.skillTree[b.id]}/${b.maxPts}) — ${b.desc}`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'primary-btn';
        btn.textContent = '+1 Pt';
        btn.disabled = h.skillPoints <= 0 || h.skillTree[b.id] >= b.maxPts;
        btn.addEventListener('click', () => { h.spendSkillPoint(b.id); this.openStatusModal(); });
        row.append(lbl, btn);
        treeWrap.appendChild(row);
      }
      root.appendChild(treeWrap);

      const resBtn = document.createElement('button');
      resBtn.type = 'button';
      resBtn.className = 'primary-btn';
      resBtn.textContent = '⚡ Activate Resonance Form';
      resBtn.addEventListener('click', () => { h.activateResonance(); this.closeModal(); });
      root.appendChild(resBtn);
    });
  }

  openQuestsModal() {
    const { quests, hero } = this.systems;
    this._openModal('Guild Quest Board & Rank Exam', (root) => {
      if (hero.canTakeRankExam()) {
        const examBtn = document.createElement('button');
        examBtn.type = 'button';
        examBtn.className = 'primary-btn';
        examBtn.textContent = '🏅 Take Guild Rank-Up Exam Now!';
        examBtn.addEventListener('click', () => { hero.passRankExam(); this.openQuestsModal(); });
        root.appendChild(examBtn);
      }

      const list = document.createElement('div');
      list.className = 'modal-list';
      for (const q of quests.openQuests.slice(0, 14)) {
        const row = document.createElement('div');
        row.className = 'modal-row';
        const txt = document.createElement('span');
        txt.textContent = `[${q.difficulty}] ${q.title} (${q.status}) — ${q.reward.gold}g, ${q.reward.xp} XP`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = q.assignedToHero ? 'secondary-btn' : 'primary-btn';
        btn.textContent = q.assignedToHero ? (q.progress >= q.targetCount ? 'Turn In' : 'Active') : (q.status === 'Posted' ? 'Accept' : 'Taken');
        btn.disabled = q.status !== 'Posted' && !(q.assignedToHero && q.progress >= q.targetCount);
        btn.addEventListener('click', () => {
          if (q.status === 'Posted') {
            if (this.systems.questRunner) this.systems.questRunner.acceptQuest(q);
            else quests.assignToHero(q);
            hero.activeQuestId = q.id;
            if (this.systems.modeManager.mode !== 'PLAYER') this.systems.modeManager.setMode('PLAYER');
            this.closeModal();
            return;
          } else if (q.assignedToHero && q.progress >= q.targetCount) {
            quests.completeQuest(q, [], true);
          }
          this.openQuestsModal();
        });
        row.append(txt, btn);
        list.appendChild(row);
      }
      root.appendChild(list);
    });
  }

  openInventoryModal() {
    const { hero } = this.systems;
    this._openModal('Inventory, Equipment & Tavern Cooking', (root) => {
      const eq = document.createElement('p');
      eq.textContent = `Equipped — Weapon: ${ITEMS[hero.equipment.weapon]?.name || 'None'} | Armor: ${ITEMS[hero.equipment.armor]?.name || 'None'} | Acc: ${ITEMS[hero.equipment.accessory]?.name || 'None'}`;
      root.appendChild(eq);

      const list = document.createElement('div');
      list.className = 'modal-list';
      for (const slot of hero.inventory) {
        const it = ITEMS[slot.id];
        if (!it) continue;
        const row = document.createElement('div');
        row.className = 'modal-row';
        const lbl = document.createElement('span');
        lbl.textContent = `${it.name} x${slot.count} — ${it.desc}`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'primary-btn';
        btn.textContent = it.slot === 'consumable' || it.slot === 'meal' ? 'Use' : it.slot === 'material' ? 'Material' : 'Equip';
        btn.disabled = it.slot === 'material';
        btn.addEventListener('click', () => { hero.useOrEquipItem(slot.id); this.openInventoryModal(); });
        row.append(lbl, btn);
        list.appendChild(row);
      }

      if (hero.settings.cooking) {
        const cookHdr = document.createElement('h4');
        cookHdr.textContent = 'Tavern Cooking Recipes';
        list.appendChild(cookHdr);
        for (const rec of COOKING_RECIPES) {
          const row = document.createElement('div');
          row.className = 'modal-row';
          const lbl = document.createElement('span');
          lbl.textContent = `${rec.name} (${rec.cost}g + herbs/scales)`;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'secondary-btn';
          btn.textContent = 'Cook';
          btn.addEventListener('click', () => { hero.cookRecipe(rec); this.openInventoryModal(); });
          row.append(lbl, btn);
          list.appendChild(row);
        }
      }
      root.appendChild(list);
    });
  }

  openPartyModal() {
    const { hero, story } = this.systems;
    this._openModal('Party, Friendship Bonds & Side Episodes', (root) => {
      const members = this._getPartySnapshot();
      const shotCanvas = document.createElement('canvas');
      shotCanvas.width = 640;
      shotCanvas.height = 360;
      shotCanvas.style.cssText = 'width:100%;height:auto;border-radius:12px;border:1px solid rgba(255,232,175,0.4);margin-bottom:8px;';
      drawPartyGroupShot(shotCanvas.getContext('2d'), members, this.renderer.animTime, 640, 360);
      root.appendChild(shotCanvas);

      const fam = hero.familiarId ? FAMILIARS[hero.familiarId] : null;
      const top = document.createElement('p');
      top.textContent = `Party (${hero.partyIds.length}/3) | Familiar: ${fam ? fam.name : 'None (befriend a Dew Slime!)'}`;
      root.appendChild(top);

      const list = document.createElement('div');
      list.className = 'modal-list';
      const allies = this.world.characters.filter((c) => c.adv && !c.isPlayerControlled).slice(0, 10);
      for (const a of allies) {
        const inParty = hero.partyIds.includes(a.id);
        const bondLv = hero.character?.bonds.get(a.id) || 0;
        const row = document.createElement('div');
        row.className = 'modal-row';
        const lbl = document.createElement('span');
        lbl.textContent = `${a.name} (${a.adv.rank} ${a.adv.classKey}) · Bond Lv.${bondLv}`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = inParty ? 'secondary-btn' : 'primary-btn';
        btn.textContent = inParty ? 'Leave' : 'Recruit';
        btn.addEventListener('click', () => {
          if (inParty) hero.partyIds = hero.partyIds.filter((id) => id !== a.id);
          else if (hero.partyIds.length < 3) hero.partyIds.push(a.id);
          this.openPartyModal();
        });
        row.append(lbl, btn);
        list.appendChild(row);
      }

      const sideRow = document.createElement('div');
      sideRow.className = 'modal-row';
      const btnBeach = document.createElement('button');
      btnBeach.type = 'button';
      btnBeach.className = 'secondary-btn';
      btnBeach.textContent = '🏖 Coralcrest Beach Episode';
      btnBeach.addEventListener('click', () => { this.closeModal(); story.triggerHotSpringOrBeachEpisode('coralcrest'); });
      const btnSpring = document.createElement('button');
      btnSpring.type = 'button';
      btnSpring.className = 'secondary-btn';
      btnSpring.textContent = '♨ Stonehammer Hot Spring';
      btnSpring.addEventListener('click', () => { this.closeModal(); story.triggerHotSpringOrBeachEpisode('stonehammer'); });
      sideRow.append(btnBeach, btnSpring);
      list.appendChild(sideRow);
      root.appendChild(list);
    });
  }

  openSailModal() {
    const { hero } = this.systems;
    const currId = hero.character?.currentIslandId;
    this._openModal('Harbor Voyage — Choose Destination', (root) => {
      const list = document.createElement('div');
      list.className = 'modal-list';
      for (const isl of ISLANDS_DATA) {
        if (isl.id === currId) continue;
        const row = document.createElement('div');
        row.className = 'modal-row';
        const lbl = document.createElement('span');
        lbl.textContent = `${isl.name} — ${isl.subtitle}`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'primary-btn';
        btn.textContent = 'Set Sail';
        btn.addEventListener('click', () => { hero.sailToIsland(isl.id); this.closeModal(); });
        row.append(lbl, btn);
        list.appendChild(row);
      }
      root.appendChild(list);
    });
  }

  openWorldMapModal() {
    const { kingdoms } = this.systems;
    this._openModal('World Map of Septalis', (root) => {
      const list = document.createElement('div');
      list.className = 'modal-list';
      for (const isl of ISLANDS_DATA) {
        const k = kingdoms.getByIsland(isl.id);
        const row = document.createElement('div');
        row.className = 'modal-row';
        const lbl = document.createElement('span');
        lbl.textContent = k
          ? `${isl.name}: Security ${Math.round(k.security)}% | Morale ${Math.round(k.morale)}% | ${k.treasury}g`
          : `${isl.name}: Abyssal Territory`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'secondary-btn';
        btn.textContent = 'Focus';
        btn.addEventListener('click', () => {
          this.systems.modeManager.setMode('GOD');
          this.renderer.panTo(isl.x, isl.y, 1.0);
          this.closeModal();
        });
        row.append(lbl, btn);
        list.appendChild(row);
      }
      root.appendChild(list);
    });
  }

  _getPartySnapshot() {
    const { hero } = this.systems;
    const members = [];
    if (hero.character) members.push(hero.character);
    for (const pid of hero.partyIds) {
      const ally = this.world.charactersById.get(pid);
      if (ally) members.push(ally);
    }
    if (members.length < 4) {
      const extras = this.world.characters.filter((c) => c.alignment === 'peaceful' && !members.includes(c));
      const desired = ['Goblin', 'Orc', 'Demihuman', 'Elf', 'Fairy'];
      for (const sp of desired) {
        if (members.length >= 5) break;
        const m = extras.find((c) => c.species === sp);
        if (m) members.push(m);
      }
    }
    return members;
  }

  openPartyPortraitModal() {
    this._openModal('Party Group Portrait — Sea Terrace Vista', (root) => {
      const members = this._getPartySnapshot();
      const cv = document.createElement('canvas');
      cv.width = 640;
      cv.height = 360;
      cv.style.cssText = 'width:100%;height:auto;border-radius:12px;border:2px solid rgba(253,224,71,0.5);';
      drawPartyGroupShot(cv.getContext('2d'), members, this.renderer.animTime, 640, 360);
      const cap = document.createElement('p');
      cap.textContent = `Featuring: ${members.map((m) => `${m.name} (${m.species})`).join(' · ')}`;
      root.append(cv, cap);
    });
  }

  openCharacterCardModal(c) {
    this._openModal(`${c.name} — Character Illustration Card`, (root) => {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;gap:16px;align-items:center;flex-wrap:wrap;';
      const cardCv = document.createElement('canvas');
      cardCv.width = 240;
      cardCv.height = 340;
      cardCv.style.cssText = 'border-radius:12px;border:2px solid rgba(253,224,71,0.55);';
      drawFullBodyCard(cardCv.getContext('2d'), c, this.renderer.animTime, 240, 340, -Math.cos(this.world.sun.angle));

      const bustCv = document.createElement('canvas');
      bustCv.width = 256;
      bustCv.height = 256;
      bustCv.style.cssText = 'width:160px;height:160px;border-radius:12px;border:2px solid rgba(125,211,252,0.55);';
      drawPortraitBust(bustCv.getContext('2d'), c, this.renderer.animTime, 256, { sunHoriz: -Math.cos(this.world.sun.angle), world: this.world });

      const info = document.createElement('div');
      info.style.cssText = 'flex:1;min-width:180px;font-size:13px;line-height:1.5;';
      info.textContent = `${c.name} (${c.species}) · ${c.role || 'Citizen'} · Traits: ${(c.traits || []).join(', ')}. "${c.thought}"`;
      wrap.append(cardCv, bustCv, info);
      root.appendChild(wrap);
    });
  }

  openDemonKingModal() {
    const dk = { id: 9999, name: 'Demon King Malakor', species: 'DemonKing', isDemonKing: true, role: 'Ruler', alignment: 'harmful', mood: 'Scheming', state: 'Doing' };
    this._openModal('Demon King Malakor — 512px Cut-In & 8 Expressions', (root) => {
      const cutCv = document.createElement('canvas');
      cutCv.width = 512;
      cutCv.height = 512;
      cutCv.style.cssText = 'width:100%;max-width:340px;height:auto;border-radius:12px;border:2px solid #f59e0b;display:block;margin:0 auto 10px;';
      drawCutInPortrait(cutCv.getContext('2d'), dk, 'OBSIDIAN ECLIPSE', this.renderer.animTime, 512, 512);
      root.appendChild(cutCv);

      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:8px;';
      const exprs = ['calm', 'smirk', 'amused', 'cold', 'enraged', 'wounded', 'thoughtful', 'tragic'];
      for (const ex of exprs) {
        const card = document.createElement('div');
        card.style.cssText = 'text-align:center;font-size:11px;color:#e2e8f0;';
        const cv = document.createElement('canvas');
        cv.width = 256;
        cv.height = 256;
        cv.style.cssText = 'width:100%;height:auto;border-radius:8px;border:1px solid rgba(255,255,255,0.2);display:block;';
        drawPortraitBust(cv.getContext('2d'), dk, 0, 256, { forcedExpression: ex, sunHoriz: -0.4 });
        const lbl = document.createElement('span');
        lbl.textContent = ex;
        card.append(cv, lbl);
        grid.appendChild(card);
      }
      root.appendChild(grid);
    });
  }

  openDungeonModal() {
    const { hero } = this.systems;
    const islId = hero.character?.currentIslandId || 'concordia';
    const dng = hero.activeDungeon || hero.generateDungeon(islId, 'C');
    this._openModal(`Procedural Dungeon — ${dng.theme}`, (root) => {
      const list = document.createElement('div');
      list.className = 'modal-list';
      for (const r of dng.rooms) {
        const isCurr = r.idx === dng.currentIdx;
        const row = document.createElement('div');
        row.className = 'modal-row';
        const lbl = document.createElement('span');
        lbl.textContent = `Room ${r.idx + 1}: ${r.title} ${r.cleared ? '✓ Cleared' : isCurr ? '◀ Current' : ''}`;
        row.appendChild(lbl);
        if (isCurr && !r.cleared) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'primary-btn';
          btn.textContent = r.type === 'boss' ? 'Fight Boss!' : r.type === 'treasure' ? 'Open Chest' : 'Resolve Room';
          btn.addEventListener('click', () => {
            r.cleared = true;
            if (r.type === 'treasure') { hero.gold += 85; hero.addItem('herb_potion', 1); }
            else if (r.type === 'shrine') { hero.heal(60); }
            else if (r.type === 'trap') { hero.takeDamage(14, 0, 0); }
            else if (r.type === 'boss') { hero.gainXp(120); hero.gold += 140; dng.completed = true; hero.activeDungeon = null; this.closeModal(); return; }
            else { hero.gainXp(45); hero.gold += 30; }
            if (dng.currentIdx < dng.rooms.length - 1) dng.currentIdx++;
            this.openDungeonModal();
          });
          row.appendChild(btn);
        }
        list.appendChild(row);
      }
      root.appendChild(list);
    });
  }

  openSettingsModal() {
    const { hero, saveSystem, modeManager } = this.systems;
    const labels = {
      permadeath: 'Permadeath (NPCs can fall permanently)',
      statusWindow: '1. Status Window on Awakening / Level Up',
      skillAwakening: '2. Skill Awakening Visuals',
      rankExams: '3. Guild Rank-Up Exam Arcs',
      resonanceForm: '4. Resonance Form Transformation',
      cutIn: '5. Special Move Cut-In Banner',
      familiar: '6. Companion Familiar Companion',
      cooking: '7. Tavern & Cooking System',
      hotSpring: '8. Hot Spring & Beach Side Episodes',
      tournament: '9. Concordia Tournament Arcs',
      archetypes: '10. Rival / Mentor / Mysterious Stranger',
      dungeons: '11. Procedural 5-8 Room Dungeons',
      bonds: '12. Friendship Bond Levels (1-5)',
      episodeCards: '13. Anime Episode Title Cards',
      visualJuice: '14. Speed Lines, Hit-Flash & Fanfare'
    };

    this._openModal('Settings, Audio Mixer & Feature Toggles', (root) => {
      const list = document.createElement('div');
      list.className = 'modal-list';

      const renRow = document.createElement('label');
      renRow.className = 'modal-row';
      const rLbl = document.createElement('span');
      rLbl.textContent = 'Render Engine (3D Anime WebGL / 2D Canvas)';
      const rSel = document.createElement('select');
      [['3d', '3D WebGL (Default)'], ['2d', '2D Canvas (?renderer=2d)']].forEach(([val, txt]) => {
        const opt = document.createElement('option');
        opt.value = val;
        opt.textContent = txt;
        if ((this.renderer?.is3D ? '3d' : '2d') === val) opt.selected = true;
        rSel.appendChild(opt);
      });
      rSel.addEventListener('change', () => window.setSeptalisRendererMode?.(rSel.value));
      renRow.append(rLbl, rSel);
      list.appendChild(renRow);

      const audio = this.systems.audio;
      if (audio) {
        const aHdr = document.createElement('h4');
        aHdr.textContent = 'WebAudio Synthesizer & Ambient Mixer';
        list.appendChild(aHdr);
        const busNames = [['master', 'Master Volume'], ['music', 'Music'], ['sfx', 'SFX & Combat'], ['ambient', 'Biome Ambient'], ['voice', 'Voice / Alerts']];
        for (const [key, labelTxt] of busNames) {
          const row = document.createElement('label');
          row.className = 'modal-row';
          const sp = document.createElement('span');
          sp.textContent = labelTxt;
          const rng = document.createElement('input');
          rng.type = 'range';
          rng.min = '0'; rng.max = '1'; rng.step = '0.02';
          rng.value = String(audio.volumes[key]);
          rng.addEventListener('input', () => audio.setVolume(key, rng.value));
          row.append(sp, rng);
          list.appendChild(row);
        }
      }
      if (this.systems.voice) {
        const vHdr = document.createElement('h4');
        vHdr.textContent = 'Voice Narration & Subtitles Settings';
        list.appendChild(vHdr);
        if (this.titleScreen) {
          list.appendChild(this.titleScreen.buildVoiceSettingsPanel());
        }
        const autoRow = document.createElement('label');
        autoRow.className = 'modal-row';
        const sp = document.createElement('span');
        sp.textContent = 'Narrator: Auto-Speak Character Bio on Inspect';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = Boolean(this.systems.voice.autoCharacterVoice);
        cb.addEventListener('change', () => { this.systems.voice.autoCharacterVoice = cb.checked; });
        autoRow.append(sp, cb);
        list.appendChild(autoRow);
      }
      for (const [key, text] of Object.entries(labels)) {
        const row = document.createElement('label');
        row.className = 'modal-row';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = Boolean(hero.settings[key]);
        cb.addEventListener('change', () => {
          hero.settings[key] = cb.checked;
          this.refreshSettingsUI();
        });
        const span = document.createElement('span');
        span.textContent = text;
        row.append(span, cb);
        list.appendChild(row);
      }
      const btnRow = document.createElement('div');
      btnRow.className = 'modal-row';
      const saveB = document.createElement('button');
      saveB.type = 'button'; saveB.className = 'primary-btn'; saveB.textContent = 'Save Game';
      saveB.addEventListener('click', () => { saveSystem.save('manual'); this.closeModal(); });
      const titleB = document.createElement('button');
      titleB.type = 'button'; titleB.className = 'secondary-btn'; titleB.textContent = 'Title Screen';
      titleB.addEventListener('click', () => { this.closeModal(); modeManager.setMode('GOD'); this.showTitleScreen(); });
      btnRow.append(saveB, titleB);
      list.appendChild(btnRow);
      root.appendChild(list);
    });
  }
}
