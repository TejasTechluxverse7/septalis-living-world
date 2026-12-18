// Entry point: bootstraps World, RPG/Story/Combat systems, Renderer, GameHUD, and 20 Hz simulation loop

import { SIM_STEP } from './data.js';
import { World } from './World.js';
import { Renderer } from './Renderer.js';
import { Renderer3D } from './render3d/Renderer3D.js';
import { KingdomManager } from './Kingdom.js';
import { QuestSystem } from './QuestSystem.js';
import { QuestRunner } from './QuestRunner.js';
import { GuildManager } from './Guild.js';
import { MonsterManager } from './MonsterAI.js';
import { InvasionDirector } from './InvasionDirector.js';
import { CombatEngine } from './Combat.js';
import { HeroController } from './HeroController.js';
import { DialogueSystem } from './Dialogue.js';
import { OpeningSequence } from './OpeningSequence.js';
import { StoryDirector } from './StoryDirector.js';
import { SaveSystem } from './SaveSystem.js';
import { ModeManager } from './ModeManager.js';
import { AudioManager } from './AudioManager.js';
import { MusicDirector } from './MusicDirector.js';
import { VoiceDirector } from './audio/VoiceDirector.js';
import { validateNoSilentStates } from './StateValidator.js';
import { SUPPORTED_ANIMS } from './art/PaperDoll.js';
import { GameHUD } from './HUD.js';
import { PerfMonitor } from './PerfMonitor.js';

const canvas = document.getElementById('world-canvas');
canvas.tabIndex = 0; // Ensure canvas owns keyboard focus cleanly
const world = new World();
const perf = new PerfMonitor();
world.perf = perf;
if (typeof window !== 'undefined') window.__septalisPerf = perf;

const urlParams = new URLSearchParams(window.location.search);
let savedRendererPref = null;
try { savedRendererPref = localStorage.getItem('septalis_renderer_mode'); } catch {}
const paramMode = urlParams.get('renderer');
const rendererMode = paramMode === '2d' || paramMode === '3d'
  ? paramMode
  : savedRendererPref === '2d' || savedRendererPref === '3d'
  ? savedRendererPref
  : '3d';

const renderer = rendererMode === '2d' ? new Renderer(canvas, world) : new Renderer3D(canvas, world);
renderer.perf = perf;
window.setSeptalisRendererMode = (nextMode) => {
  const clean = nextMode === '2d' ? '2d' : '3d';
  try { localStorage.setItem('septalis_renderer_mode', clean); } catch {}
  try { saveSystem.save('switch'); } catch {}
  const nextUrl = new URL(window.location.href);
  nextUrl.searchParams.set('renderer', clean);
  window.location.href = nextUrl.toString();
};

// Instantiate RPG, Story, Combat, QuestRunner, Audio, Music, Save & Mode subsystems
const kingdoms = new KingdomManager(world);
const quests = new QuestSystem(world);
const questRunner = new QuestRunner(world);
const guilds = new GuildManager(world);
const monsters = new MonsterManager(world);
const invasions = new InvasionDirector(world);
const combat = new CombatEngine(world);
const hero = new HeroController(world);
const dialogue = new DialogueSystem(world);
const audio = new AudioManager();
const music = new MusicDirector(audio);
const voice = new VoiceDirector(audio);
const cinematic = new OpeningSequence(world, renderer, voice);
const story = new StoryDirector(world);
const saveSystem = new SaveSystem(world);

audio.onUnlockChange = (ok) => {
  if (ok) voice.onUserUnlock();
};

world.attachSystems({
  kingdoms,
  quests,
  questRunner,
  guilds,
  monsters,
  invasions,
  combat,
  hero,
  dialogue,
  cinematic,
  story,
  audio,
  music,
  voice
});

// Dev-mode STEP 0 Diagnosis & NO SILENT STATES Assertion
const devValidation = validateNoSilentStates(SUPPORTED_ANIMS);
if (!devValidation.passed) {
  console.error('[Dev Assertion FAILED] Silent states detected:', devValidation.issues);
} else {
  console.info(`[Dev Assertion PASS] No Silent States: verified ${devValidation.totalChecked} hero/NPC/monster states have animation + effect + sound.`);
}

const modeManager = new ModeManager(world, renderer, hero, story, cinematic, saveSystem);
const ui = new GameHUD(world, renderer, {
  kingdoms,
  guilds,
  quests,
  questRunner,
  monsters,
  invasions,
  combat,
  hero,
  dialogue,
  cinematic,
  story,
  modeManager,
  saveSystem,
  audio,
  music,
  voice,
  devValidation
});

// Progressive frame-spread bake (one island/atlas per frame) with loading bar
let acc = 0;
let lastTime = performance.now();
let startedIntro = false;
const isRecordMode = urlParams.get('record') === '1';
let recordManual = false;
let virtualNowMs = performance.now();

function stepFrame(dt, wallDtMs, now) {
  const tFrame0 = performance.now();

  if (!renderer.bakeReady) {
    const idx = renderer._bakeStepIdx;
    const label =
      idx < world.islands.length
        ? `Painting ${world.islands[idx].name}...`
        : idx === world.islands.length
        ? 'Blending anime ocean & sky clouds...'
        : 'Preparing character portraits & sprites...';
    const done = renderer.stepBake();
    ui.setLoadingProgress(renderer.bakeProgress, done ? 'Welcome to Septalis!' : label);
    if (!done) return false;
  }

  if (!startedIntro) {
    startedIntro = true;
    ui.setLoadingProgress(1, 'Welcome to Septalis!');
    // Show Title Screen gate over the living sunlit world so clicking Begin Journey unlocks WebAudio & SpeechSynthesis cleanly!
    ui.showTitleScreen();
  }

  if (!world.paused) {
    const tSim0 = performance.now();
    const timeDil = hero.slowMoTimer > 0 ? 0.38 : 1.0;
    acc += dt * world.speed * timeDil;
    const maxSteps = world.speed >= 4 ? 4 : 3;
    const overBudget = perf.avgFrameMs > 24;
    let steps = 0;
    while (acc >= SIM_STEP && steps < maxSteps) {
      world.update(SIM_STEP, overBudget);
      acc -= SIM_STEP;
      steps++;
    }
    if (steps === maxSteps && acc > SIM_STEP * 2) {
      acc = 0;
    }
    const simTotalMs = performance.now() - tSim0;
    perf.simMs = steps > 0 ? +(simTotalMs / steps).toFixed(2) : 0;
    if (renderer.cpuTimings) {
      renderer.cpuTimings.worldSimMs = +simTotalMs.toFixed(2);
    }
  } else {
    perf.simMs = 0;
  }

  cinematic.update(dt);
  dialogue.update(dt);
  saveSystem.update(dt);
  audio.updateAmbient(dt, world);
  music.update(dt, world);

  if (renderer.is3D && modeManager.mode === 'GOD' && !cinematic.active && !dialogue.active && !ui._activeModal) {
    if (hero.keys['KeyQ']) renderer.cameraRigs.orbitByDelta(4.5, 0);
    if (hero.keys['KeyE']) renderer.cameraRigs.orbitByDelta(-4.5, 0);
  }

  renderer.draw(dt, acc / SIM_STEP);
  const tUi0 = performance.now();
  ui.update(now);
  const uiMs = performance.now() - tUi0;
  perf.sections.uiMinimap = +uiMs.toFixed(2);
  perf.activeAudioVoices = audio.getActiveVoiceCount ? audio.getActiveVoiceCount() : 0;
  perf.totalCharacters = world.characters.length;
  perf.activeMonsters = world.monsters ? world.monsters.monsters.filter((m) => m.hp > 0).length : 0;
  perf.activeParticles = world.particles ? world.particles.activeCount : 0;
  perf.qualityLabel = renderer.effectiveQuality || 'high';

  const activeCpuMs = performance.now() - tFrame0;
  const focused = typeof document === 'undefined' ? true : !document.hidden;
  perf.recordFrame(now, wallDtMs, activeCpuMs, focused, world.paused);
  return true;
}

if (isRecordMode && typeof window !== 'undefined') {
  window.__septalisRecord = {
    get ready() { return Boolean(renderer.bakeReady && startedIntro); },
    get paused() { return recordManual; },
    pauseLoop() {
      recordManual = true;
      virtualNowMs = performance.now();
    },
    resumeLoop() {
      if (!recordManual) return;
      recordManual = false;
      lastTime = performance.now();
      requestAnimationFrame(frame);
    },
    advance(dt = 1 / 30) {
      virtualNowMs += dt * 1000;
      stepFrame(dt, dt * 1000, virtualNowMs);
    },
    get state() {
      return {
        world,
        renderer,
        ui,
        hero,
        story,
        cinematic,
        modeManager,
        invasions,
        quests,
        projectChar(c) {
          if (!renderer.is3D || !renderer.cameraRigs || !c) return null;
          const gy = Math.max(0, renderer.terrain.getHeightAt(c.x, c.y));
          const v = renderer.cameraRigs._lookVec.clone().set(c.x, gy + 5.0, c.y);
          v.project(renderer.cameraRigs.camera);
          if (v.z < -1 || v.z > 1) return null;
          return {
            sx: (v.x * 0.5 + 0.5) * renderer.width,
            sy: (-v.y * 0.5 + 0.5) * renderer.height
          };
        }
      };
    }
  };
}

function frame(now) {
  if (recordManual) return;
  const wallDtMs = now - lastTime;
  const dt = Math.max(0, Math.min(wallDtMs / 1000, 0.1));
  lastTime = now;
  stepFrame(dt, wallDtMs, now);
  if (!recordManual) requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Pause cleanly when tab is hidden and resume on return
let wasPausedOnHide = false;
document.addEventListener('visibilitychange', () => {
  audio.onVisibilityChange(document.hidden);
  if (document.hidden) {
    voice.cancel();
    hero.releaseAllKeys();
    wasPausedOnHide = world.paused;
    world.paused = true;
  } else {
    world.paused = wasPausedOnHide;
    lastTime = performance.now();
  }
  ui.syncPlaybackButtons();
});

window.addEventListener('blur', () => {
  hero.releaseAllKeys();
});

window.addEventListener('resize', () => {
  renderer.resize();
});

// Pointer controls (God Mode pan/pick/follow + Player Mode attack/guard aim)
let dragging = false;
let dragMoved = false;
let downX = 0;
let downY = 0;
let lastX = 0;
let lastY = 0;

let dragButton = -1;

canvas.addEventListener('contextmenu', (e) => {
  if (modeManager.mode === 'PLAYER' || renderer.is3D) e.preventDefault();
});

canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  voice.onUserUnlock();
  canvas.focus({ preventScroll: true });

  if (modeManager.mode === 'PLAYER' && !cinematic.active && !dialogue.active && !ui._activeModal) {
    if (e.button === 2 && renderer.is3D && e.shiftKey) {
      // Shift+RMB or Middle mouse drag optional orbit while keeping RMB Guard default
    }
    const rect = canvas.getBoundingClientRect();
    const w = renderer.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
    if (hero.character) {
      hero.aimAngle = Math.atan2(w.y - hero.character.y, w.x - hero.character.x);
      hero.character.facing = w.x >= hero.character.x ? 1 : -1;
    }
    if (e.button === 0) {
      const clickedEnemy = monsters.findNearestMonster(w.x, w.y, 34, hero.character?.currentIslandId);
      if (hero.clickToMove && !clickedEnemy) {
        hero.moveTarget = { x: w.x, y: w.y, pulse: 0 };
        hero.lastInputKey = 'ClickMove';
      } else {
        hero.lastInputKey = 'MouseLeft';
        hero.basicAttack();
      }
    } else if (e.button === 2) {
      hero.lastInputKey = 'MouseRight';
      hero.startGuard();
      if (renderer.is3D) {
        dragButton = 2;
        lastX = e.clientX;
        lastY = e.clientY;
      }
    }
    return;
  }

  if (e.button !== 0 && !(renderer.is3D && e.button === 2)) return;
  dragging = true;
  dragButton = e.button;
  dragMoved = false;
  downX = e.clientX;
  downY = e.clientY;
  lastX = e.clientX;
  lastY = e.clientY;
  renderer.cam.vx = 0;
  renderer.cam.vy = 0;
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener('pointermove', (e) => {
  if (modeManager.mode === 'PLAYER') {
    if (renderer.is3D && (dragButton === 2 || (e.buttons & 4))) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.cameraRigs.orbitByDelta(dx, dy);
    }
    return;
  }
  if (!dragging) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  lastX = e.clientX;
  lastY = e.clientY;

  if (!dragMoved && Math.hypot(e.clientX - downX, e.clientY - downY) > 5) {
    dragMoved = true;
    if (dragButton === 0 && renderer.followId !== null) {
      renderer.stopFollow();
      ui.update(performance.now(), true);
    }
  }

  if (dragMoved) {
    if (renderer.is3D) {
      if (dragButton === 2) renderer.cameraRigs.orbitByDelta(dx, dy);
      else renderer.cameraRigs.panByScreenDelta(dx, dy);
    } else {
      renderer.panBy(dx, dy);
      renderer.cam.vx = -dx * 0.65;
      renderer.cam.vy = -dy * 0.65;
    }
  }
});

canvas.addEventListener('pointerup', (e) => {
  if (modeManager.mode === 'PLAYER') {
    if (e.button === 2) hero.stopGuard();
    dragButton = -1;
    return;
  }
  if (!dragging) return;
  dragging = false;
  const btn = dragButton;
  dragButton = -1;
  if (!dragMoved && btn === 0) {
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const hit = renderer.pickCharacterAt(sx, sy);
    if (hit) {
      renderer.selectedId = hit.id;
      ui.update(performance.now(), true);
    } else if (!renderer.followId) {
      renderer.selectedId = null;
      ui.update(performance.now(), true);
    }
  }
});

canvas.addEventListener('dblclick', (e) => {
  if (modeManager.mode === 'PLAYER') return;
  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  const hit = renderer.pickCharacterAt(sx, sy);
  if (hit) {
    renderer.startFollow(hit.id);
    ui.update(performance.now(), true);
  }
});

canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    renderer.zoomAt(factor, sx, sy);
  },
  { passive: false }
);

// Desktop Keyboard Controls (Focus fixed: ignore text inputs, prevent default on game keys, release on blur)
window.addEventListener('keydown', (e) => {
  audio.unlock();
  voice.onUserUnlock();
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

  if (e.code === 'F2') {
    e.preventDefault();
    ui.togglePerfOverlay();
    return;
  }
  if (e.code === 'F3') {
    e.preventDefault();
    ui.toggleDebugOverlay();
    return;
  }
  if (e.code === 'F4') {
    e.preventDefault();
    ui.toggleVoiceDebugOverlay();
    return;
  }

  const gameCodes = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'Space', 'Tab', 'KeyF', 'KeyE', 'KeyZ', 'KeyQ', 'KeyI', 'KeyC', 'KeyP', 'KeyM', 'KeyR', 'KeyT',
    'Digit1', 'Digit2', 'Digit3', 'Digit4', 'F2', 'F3', 'F4'
  ]);
  if (gameCodes.has(e.code)) e.preventDefault();

  hero.keys[e.code] = true;
  hero.lastInputKey = e.code;

  if (e.code === 'Tab') {
    modeManager.toggleMode();
    canvas.focus({ preventScroll: true });
    return;
  }

  if (cinematic.active) {
    if (e.code === 'Space') cinematic.skipLine();
    else if (e.code === 'ArrowLeft') cinematic.prevBeat();
    else if (e.code === 'ArrowRight') cinematic.nextBeat();
    else if (e.key === 'Escape') cinematic.requestSkipAll();
    return;
  }

  if (dialogue.active) {
    if (e.code === 'Space' || e.code === 'Enter') dialogue.advance();
    else if (e.key === 'Escape') dialogue.skip();
    return;
  }

  if (e.key === 'Escape') {
    if (ui._activeModal) {
      ui.closeModal();
      canvas.focus({ preventScroll: true });
    } else if (modeManager.mode === 'PLAYER') {
      ui.openSettingsModal();
    } else if (renderer.followId !== null) {
      renderer.stopFollow();
      ui.update(performance.now(), true);
    } else if (renderer.selectedId !== null) {
      renderer.selectedId = null;
      ui.update(performance.now(), true);
    }
    return;
  }

  if (ui._activeModal) return;

  if (modeManager.mode === 'PLAYER') {
    if (e.code === 'Space') hero.dodgeRoll();
    else if (e.key === '1') hero.useSkill(0);
    else if (e.key === '2') hero.useSkill(1);
    else if (e.key === '3') hero.useSkill(2);
    else if (e.key === '4') hero.useSkill(3);
    else if (e.key === '5') hero.triggerEmote('emote_wave');
    else if (e.key === '6') hero.triggerEmote('emote_cheer');
    else if (e.key === '7') hero.triggerEmote('emote_bow');
    else if (e.key === '8') hero.triggerEmote('emote_laugh');
    else if (e.code === 'KeyF') hero.startGuard();
    else if (e.code === 'KeyE' && !e.repeat) ui.handleInteractKey();
    else if (e.code === 'KeyZ') hero.toggleLockOn();
    else if (e.code === 'KeyR') hero.activateResonance();
    else if (e.code === 'KeyT') ui.toggleAutoAdventure();
    else if (e.code === 'KeyQ') ui.openQuestsModal();
    else if (e.code === 'KeyI') ui.openInventoryModal();
    else if (e.code === 'KeyC') ui.openStatusModal();
    else if (e.code === 'KeyP') ui.openPartyModal();
    else if (e.code === 'KeyM') ui.openWorldMapModal();
  } else if (e.code === 'Space') {
    world.paused = !world.paused;
    if (!world.paused && world.speed === 0) world.speed = 1;
    ui.syncPlaybackButtons();
  }
});

window.addEventListener('keyup', (e) => {
  hero.keys[e.code] = false;
  if (e.code === 'KeyF') hero.stopGuard();
});
