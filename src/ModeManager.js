// ModeManager: Switches smoothly between GOD MODE (observer/tools) and PLAYER MODE (3rd-person hero)

export class ModeManager {
  constructor(world, renderer, hero, story, cinematic, saveSystem) {
    this.world = world;
    this.renderer = renderer;
    this.hero = hero;
    this.story = story;
    this.cinematic = cinematic;
    this.saveSystem = saveSystem;

    this.mode = 'GOD'; // 'GOD' | 'PLAYER'
    this.onModeChange = null;
  }

  setMode(nextMode) {
    if (nextMode !== 'GOD' && nextMode !== 'PLAYER') return;
    if (nextMode === 'PLAYER' && !this.hero.character) {
      // If hero not yet summoned, initiate summoning picker cleanly!
      this.story.beginSummoningRitual();
      return;
    }

    this.mode = nextMode;
    const heroChar = this.hero.character;

    if (nextMode === 'PLAYER' && heroChar) {
      heroChar.isPlayerControlled = true;
      heroChar.travelTargetIslandId = null;
      heroChar.waitingDock = null;
      this.renderer.startFollow(heroChar.id);
      this.renderer.selectedId = heroChar.id;
    } else {
      if (heroChar) {
        heroChar.isPlayerControlled = false;
        heroChar.commitUntil = this.world.time + 1;
      }
      this.renderer.stopFollow();
    }

    if (this.onModeChange) this.onModeChange(this.mode);
  }

  toggleMode() {
    this.setMode(this.mode === 'GOD' ? 'PLAYER' : 'GOD');
  }

  startNewGame({ skipCinematic = false } = {}) {
    this.saveSystem.clearSave();
    this.setMode('GOD');
    if (skipCinematic) {
      this.story.beginSummoningRitual();
    } else {
      this.cinematic.startOpening(() => {
        this.story.beginSummoningRitual();
      });
    }
  }

  continueGame() {
    const ok = this.saveSystem.load();
    if (ok && this.hero.character) {
      this.setMode('PLAYER');
    }
    return ok;
  }
}
