// Unified ArtProvider Bridge: SpriteSheetArt with Automatic ProceduralArt (PaperDoll) Fallback

import { ProceduralArt } from './art/PaperDoll.js';
import { SpriteSheetArt } from './art/SpriteSheetArt.js';

export class SpriteFactory {
  constructor(maxVariants = 64) {
    this.procedural = new ProceduralArt(maxVariants);
    this.artProvider = new SpriteSheetArt(this.procedural);
    this.artProvider.preloadOptionalAssets();
  }

  get appearanceCache() {
    return this.procedural.cache;
  }

  get contactShadow() {
    return this.procedural.contactShadow;
  }

  ensureMidEntry(char, world = null) {
    return this.procedural.ensureEntry(char, world, false);
  }

  ensureHighEntry(char, world = null) {
    return this.procedural.ensureEntry(char, world, true);
  }

  drawCharacter(ctx, char, x, y, animTime, sunHoriz, tier = 'mid', sunHeight = 0.5, isNight = false, world = null) {
    this.artProvider.drawCharacter(ctx, char, x, y, animTime, sunHoriz, sunHeight, isNight, tier, world);
  }

  ensureMonster(kind) {
    return this.procedural.ensureMonster(kind);
  }

  drawMonster(ctx, m, x, y, animTime, sunHoriz, isNight = false) {
    this.artProvider.drawMonster(ctx, m, x, y, animTime, sunHoriz, isNight);
  }

  drawPortrait(ctx, char, animTime, size = 256, options = {}) {
    this.artProvider.drawPortrait(ctx, char, animTime, size, { ...options, procedural: this.procedural });
  }

  drawBakedSpritePreview(ctx, char, cw, ch, animTime = 0, sunHoriz = -0.35, tier = 'mid', world = null) {
    this.procedural.drawBakedSpritePreview(ctx, char, cw, ch, animTime, sunHoriz, tier, world);
  }

  pruneUnused(nowSec, maxAgeSec = 60) {
    return this.procedural.pruneUnused(nowSec, maxAgeSec);
  }

  getMemoryReport() {
    return this.procedural.getMemoryReport();
  }

  getBakedMemoryMB() {
    return this.procedural.getBakedMemoryMB();
  }

  getRouteStats() {
    return this.artProvider.getRouteStats();
  }
}
