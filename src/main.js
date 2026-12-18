// Entry point: bootstraps World, RPG/Story/Combat systems, Renderer, GameHUD, and 20 Hz simulation loop

import { SIM_STEP } from './data.js';
import { World } from './World.js';
import { Renderer } from './Renderer.js';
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

const canvas = document.getElementById('world-canvas');
canvas.tabIndex = 0; // Ensure canvas owns keyboard focus cleanly
const world = new World();
const renderer = new Renderer(canvas, world);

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

function frame(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.1);
  lastTime = now;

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
    if (done && !startedIntro) {
      startedIntro = true;
      // Show Title Screen gate over the living sunlit world so clicking Begin Journey unlocks WebAudio & SpeechSynthesis cleanly!
      ui.showTitleScreen();
    }
    requestAnimationFrame(frame);
    return;
  }

  if (!world.paused) {
    const timeDil = hero.slowMoTimer > 0 ? 0.38 : 1.0;
    acc += dt * world.speed * timeDil;
    let steps = 0;
    while (acc >= SIM_STEP && steps < 5) {
      world.update(SIM_STEP);
      acc -= SIM_STEP;
      steps++;
    }
    if (steps === 5 && acc > SIM_STEP * 2) {
      acc = 0;
    }
  }

  cinematic.update(dt);
  dialogue.update(dt);
  saveSystem.update(dt);
  audio.updateAmbient(dt, world);
  music.update(dt, world);

  renderer.draw(dt, acc / SIM_STEP);
  ui.update(now);

  requestAnimationFrame(frame);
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

canvas.addEventListener('contextmenu', (e) => {
  if (modeManager.mode === 'PLAYER') e.preventDefault();
});

canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  voice.onUserUnlock();
  canvas.focus({ preventScroll: true });

  if (modeManager.mode === 'PLAYER' && !cinematic.active && !dialogue.active && !ui._activeModal) {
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
    }
    return;
  }

  if (e.button !== 0) return;
  dragging = true;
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
  if (modeManager.mode === 'PLAYER' || !dragging) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  lastX = e.clientX;
  lastY = e.clientY;

  if (!dragMoved && Math.hypot(e.clientX - downX, e.clientY - downY) > 5) {
    dragMoved = true;
    if (renderer.followId !== null) {
      renderer.stopFollow();
      ui.update(performance.now(), true);
    }
  }

  if (dragMoved) {
    renderer.panBy(dx, dy);
    renderer.cam.vx = -dx * 0.65;
    renderer.cam.vy = -dy * 0.65;
  }
});

canvas.addEventListener('pointerup', (e) => {
  if (modeManager.mode === 'PLAYER') {
    if (e.button === 2) hero.stopGuard();
    return;
  }
  if (!dragging) return;
  dragging = false;
  if (!dragMoved) {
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
    'Digit1', 'Digit2', 'Digit3', 'Digit4'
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
