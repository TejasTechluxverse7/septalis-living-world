// Compatibility bridge exposing the new src/art/FaceRig, PaperDoll & PortraitRenderer APIs

import { shadeMaterial } from './art/ArtBible.js';
import { generateCharacterRecipe } from './art/CharacterRecipe.js';
import { mapCharacterExpression } from './art/FaceRig.js';
import { drawHighDetailMonster, drawLiveHeroPaperDoll } from './art/PaperDoll.js';
import { drawPortraitBust } from './art/PortraitRenderer.js';

export function celPalette(hex) {
  const m = shadeMaterial(hex);
  return {
    base: m.base,
    shadow: m.coolShadow,
    deepShadow: m.deepShadow,
    highlight: m.warmHighlight,
    outline: m.outline
  };
}

export function getCharacterAppearance(char, world = null) {
  return generateCharacterRecipe(char, world);
}

export function getExpressionState(char, animTime) {
  return mapCharacterExpression(char, animTime);
}

export function drawLiveHeroVector(ctx, char, x, y, animTime, sunHoriz, sunHeight, screenScale = 2.9, world = null) {
  drawLiveHeroPaperDoll(ctx, char, x, y, animTime, sunHoriz, sunHeight, world, Math.round(screenScale * 300));
}

export function drawInspectorPortrait(ctx, char, animTime, size = 256, sunHoriz = -0.3, options = {}) {
  drawPortraitBust(ctx, char, animTime, size, { sunHoriz, ...options });
}

export function drawMonsterAnime(ctx, kind, def, frame, rimSide = 'left') {
  drawHighDetailMonster(ctx, kind, def, frame, rimSide);
}
