// PortraitRenderer: 256px Busts, Character Cards, 512px Demon King / Cut-Ins, and Party Group Portrait

import { generateCharacterRecipe } from './CharacterRecipe.js';
import { drawAnimeFace, mapCharacterExpression } from './FaceRig.js';
import { drawDollBodyLayer, drawDollFrontHairAndGear, drawHeadOnlyPaperDoll, drawUpperBodyBust, getPoseLayout } from './PaperDoll.js';

function _drawPortraitBackdrop(ctx, recipe, entity, size) {
  const bg = ctx.createLinearGradient(0, 0, 0, size);
  if (recipe.isDemonKing || entity.alignment === 'harmful') {
    bg.addColorStop(0, '#2a1833');
    bg.addColorStop(1, '#782936');
  } else if (entity.reformed) {
    bg.addColorStop(0, '#284a70');
    bg.addColorStop(1, '#68b4cc');
  } else {
    bg.addColorStop(0, '#4482c4');
    bg.addColorStop(0.65, '#8bc8e6');
    bg.addColorStop(1, '#d8f0dc');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(255, 250, 240, 0.28)';
  ctx.beginPath();
  ctx.arc(size * 0.22, size * 0.28, size * 0.16, 0, Math.PI * 2);
  ctx.arc(size * 0.42, size * 0.23, size * 0.20, 0, Math.PI * 2);
  ctx.arc(size * 0.65, size * 0.30, size * 0.14, 0, Math.PI * 2);
  ctx.fill();

  if (recipe.isDemonKing) {
    ctx.fillStyle = 'rgba(168, 85, 247, 0.25)';
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.5, size * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawPortraitBust(ctx, entity, animTime = 0, size = 256, options = {}) {
  const recipe = generateCharacterRecipe(entity, options.world || null);
  const autoExpr = mapCharacterExpression(entity, animTime);
  const forced = options.forcedExpression;
  const closedExpr = forced === 'sleeping' || forced === 'laugh';
  const expr = forced
    ? {
        expression: forced,
        blinking: options.blinking !== undefined ? Boolean(options.blinking) : (!closedExpr && Boolean(options.allowBlink) && autoExpr.blinking),
        talkingFrame: ((animTime * 6) | 0) & 1,
        lookX: options.lookX || 0
      }
    : autoExpr;
  const rimSide = (options.sunHoriz ?? -0.35) <= 0 ? 'left' : 'right';
  const dprScale = options.dprScale || 1;
  const sp = recipe.species;
  const prop = recipe.proportions;
  const r = prop.headR;

  const paintBust = (targetCtx) => {
    targetCtx.clearRect(0, 0, size, size);
    _drawPortraitBackdrop(targetCtx, recipe, entity, size);

    // Species-tuned true BUST framing anchored directly to HEAD center
    // Target: head height ~55% of canvas (tighter for Goblin/Fairy, wider for Orc shoulders, margin for Demon King horns)
    let headFrac = 0.55;
    let eyeTargetFrac = 0.42;
    if (sp === 'Fairy') {
      headFrac = 0.58;
      eyeTargetFrac = 0.42;
    } else if (sp === 'Goblin') {
      headFrac = 0.50;
      eyeTargetFrac = 0.42;
    } else if (sp === 'Orc') {
      headFrac = 0.42;
      eyeTargetFrac = 0.41;
    } else if (sp === 'DemonKing') {
      headFrac = 0.44;
      eyeTargetFrac = 0.44;
    }

    const topExtentR = recipe.hornVariant === 'gold_tipped' ? 2.02
      : recipe.hornVariant ? 1.68
      : (sp === 'Demihuman' && recipe.subtype === 'rabbit') ? 2.22
      : sp === 'Demihuman' ? 1.72
      : recipe.headgear ? 1.56
      : 1.22;

    let bustScale = (headFrac * size) / (2.05 * r);
    const eyeY = eyeTargetFrac * size;
    const minTopMargin = size * 0.045;
    const maxScaleForTop = (eyeY - minTopMargin) / ((topExtentR - 0.04) * r);
    if (bustScale > maxScaleForTop) {
      bustScale = maxScaleForTop;
    }
    const headCenterY = eyeY + 0.04 * r * bustScale;

    targetCtx.save();
    targetCtx.translate(size * 0.5, headCenterY);
    targetCtx.scale(bustScale, bustScale);
    drawUpperBodyBust(targetCtx, recipe, expr, rimSide, Math.sin(animTime * 2) * 0.35);
    targetCtx.restore();
  };

  ctx.save();
  if (dprScale !== 1) ctx.setTransform(dprScale, 0, 0, dprScale, 0, 0);

  if (options.procedural && !options.disableCache) {
    const pxSize = Math.round(size * dprScale);
    const cacheKey = `bust|${recipe.key}|${expr.expression}|${expr.blinking ? 1 : 0}|${expr.talkingFrame}|${rimSide}|${pxSize}`;
    const baked = options.procedural.getOrBakePortrait(cacheKey, pxSize, (bCtx) => {
      bCtx.save();
      if (dprScale !== 1) bCtx.setTransform(dprScale, 0, 0, dprScale, 0, 0);
      paintBust(bCtx);
      bCtx.restore();
    });
    ctx.drawImage(baked, 0, 0, pxSize, pxSize, 0, 0, size, size);
  } else {
    paintBust(ctx);
  }

  ctx.restore();
}

// Head-only 128px expression preview crop (anchored on Face/Head center, shows live blink)
export function drawFaceCrop(ctx, entity, animTime = 0, size = 128, options = {}) {
  const recipe = generateCharacterRecipe(entity, options.world || null);
  const autoExpr = mapCharacterExpression(entity, animTime);
  const forced = options.forcedExpression;
  const closedExpr = forced === 'sleeping' || forced === 'laugh';
  const expr = forced
    ? {
        expression: forced,
        blinking: options.blinking !== undefined ? Boolean(options.blinking) : (!closedExpr && options.allowBlink !== false && autoExpr.blinking),
        talkingFrame: ((animTime * 6) | 0) & 1,
        lookX: options.lookX || 0
      }
    : autoExpr;
  const rimSide = (options.sunHoriz ?? -0.35) <= 0 ? 'left' : 'right';
  const dprScale = options.dprScale || 1;
  const prop = recipe.proportions;
  const r = prop.headR;
  const sp = recipe.species;

  const paintHead = (targetCtx) => {
    targetCtx.clearRect(0, 0, size, size);
    _drawPortraitBackdrop(targetCtx, recipe, entity, size);

    const topExtentR = recipe.hornVariant === 'gold_tipped' ? 2.02
      : recipe.hornVariant ? 1.65
      : (sp === 'Demihuman' && recipe.subtype === 'rabbit') ? 2.22
      : sp === 'Demihuman' ? 1.72
      : recipe.headgear ? 1.54
      : 1.20;

    let headScale = (0.72 * size) / (2.05 * r);
    const maxScaleTop = (0.50 * size) / (topExtentR * r);
    if (sp === 'Goblin') headScale = Math.min(headScale, (0.86 * size) / (r * 4.1));
    headScale = Math.min(headScale, maxScaleTop);

    targetCtx.save();
    targetCtx.translate(size * 0.5, size * 0.53);
    targetCtx.scale(headScale, headScale);
    drawHeadOnlyPaperDoll(targetCtx, recipe, expr, rimSide, Math.sin(animTime * 2) * 0.25);
    targetCtx.restore();
  };

  ctx.save();
  if (dprScale !== 1) ctx.setTransform(dprScale, 0, 0, dprScale, 0, 0);
  if (options.procedural && !options.disableCache) {
    const pxSize = Math.round(size * dprScale);
    const cacheKey = `face|${recipe.key}|${expr.expression}|${expr.blinking ? 1 : 0}|${expr.talkingFrame}|${rimSide}|${pxSize}`;
    const baked = options.procedural.getOrBakePortrait(cacheKey, pxSize, (fCtx) => {
      fCtx.save();
      if (dprScale !== 1) fCtx.setTransform(dprScale, 0, 0, dprScale, 0, 0);
      paintHead(fCtx);
      fCtx.restore();
    });
    ctx.drawImage(baked, 0, 0, pxSize, pxSize, 0, 0, size, size);
  } else {
    paintHead(ctx);
  }
  ctx.restore();
}

export function drawFullBodyCard(ctx, entity, animTime = 0, w = 220, h = 320, sunHoriz = -0.35) {
  const recipe = generateCharacterRecipe(entity);
  const expr = mapCharacterExpression(entity, animTime);
  const rimSide = sunHoriz <= 0 ? 'left' : 'right';

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#3668a6');
  bg.addColorStop(0.7, '#7bc0dc');
  bg.addColorStop(1, '#588c52');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const totalH = recipe.proportions.legH + recipe.proportions.torsoH + recipe.proportions.headR * 2;
  const topPad = recipe.isDemonKing ? 22 : recipe.hornVariant || recipe.headgear ? 12 : 4;
  const scale = (h * 0.76) / (totalH + topPad);

  ctx.save();
  ctx.translate(w * 0.5, h * 0.88);
  ctx.scale(scale, scale);
  drawDollBodyLayer(ctx, recipe, 'idle0', rimSide, 'high', Math.sin(animTime * 2) * 0.5);
  const l = getPoseLayout(recipe, 'idle0');
  ctx.save();
  ctx.translate(0, l.headY);
  drawAnimeFace(ctx, recipe, expr, recipe.proportions.headR, 'high');
  drawDollFrontHairAndGear(ctx, recipe, rimSide, Math.sin(animTime * 2) * 0.5);
  ctx.restore();
  ctx.restore();
}

export function drawCutInPortrait(ctx, entity, moveName, animTime = 0, w = 512, h = 512) {
  ctx.clearRect(0, 0, w, h);
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#1e1b4b');
  grad.addColorStop(0.5, '#2563eb');
  grad.addColorStop(1, '#d97706');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Diagonal speed lines behind 512px character
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 24; i++) {
    const y = (i / 24) * h * 1.4 - h * 0.2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y - 90);
    ctx.stroke();
  }

  drawFullBodyCard(ctx, entity, animTime, w, h, -0.5);

  if (moveName) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fillRect(0, h - 68, w, 54);
    ctx.fillStyle = '#fde047';
    ctx.font = '900 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(moveName, w * 0.5, h - 32);
  }
}

// Party Group Shot (arranges party members at varied heights over scenic vista sea terrace!)
export function drawPartyGroupShot(ctx, members, animTime = 0, w = 640, h = 360) {
  // Scenic Vista Sky & Sea background
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.68);
  sky.addColorStop(0, '#2c6fb8');
  sky.addColorStop(0.65, '#78c6e8');
  sky.addColorStop(1, '#d9f2f7');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Fluffy clouds
  ctx.fillStyle = 'rgba(255, 252, 244, 0.85)';
  [[110, 82, 42], [150, 74, 52], [195, 86, 38], [460, 96, 46], [510, 88, 56], [555, 100, 36]].forEach(([cx, cy, cr]) => {
    ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill();
  });

  // Distant turquoise sea & distant island silhouette
  const sea = ctx.createLinearGradient(0, h * 0.62, 0, h);
  sea.addColorStop(0, '#38b2cc');
  sea.addColorStop(1, '#1d6996');
  ctx.fillStyle = sea;
  ctx.fillRect(0, h * 0.62, w, h * 0.38);

  ctx.fillStyle = 'rgba(72, 130, 155, 0.45)';
  ctx.beginPath();
  ctx.moveTo(40, h * 0.62);
  ctx.quadraticCurveTo(130, h * 0.54, 220, h * 0.62);
  ctx.fill();

  // Mediterranean white-stone terrace wall foreground
  ctx.fillStyle = '#f2ece1';
  ctx.fillRect(0, h * 0.84, w, h * 0.16);
  ctx.strokeStyle = '#9e9585';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, h * 0.84, w, 8);

  // Arrange party members in reference composition (varied heights, overlapping!)
  const list = members.slice(0, 5);
  const spacing = w / (list.length + 1);
  list.forEach((entity, idx) => {
    const recipe = generateCharacterRecipe(entity);
    const expr = mapCharacterExpression(entity, animTime);
    const px = spacing * (idx + 1);
    const py = h * 0.88 + (idx % 2 === 0 ? 6 : -4);
    const totalH = recipe.proportions.legH + recipe.proportions.torsoH + recipe.proportions.headR * 2;
    const scale = (h * 0.52) / totalH * recipe.proportions.heightScale;

    ctx.save();
    ctx.translate(px, py);
    ctx.scale(scale, scale);
    drawDollBodyLayer(ctx, recipe, idx % 2 === 0 ? 'idle0' : 'chat', 'left', 'high', Math.sin(animTime * 2 + idx) * 0.5);
    const l = getPoseLayout(recipe, 'idle0');
    ctx.save();
    ctx.translate(0, l.headY);
    drawAnimeFace(ctx, recipe, expr, recipe.proportions.headR, 'high');
    drawDollFrontHairAndGear(ctx, recipe, 'left', Math.sin(animTime * 2 + idx) * 0.5);
    ctx.restore();
    ctx.restore();
  });
}
