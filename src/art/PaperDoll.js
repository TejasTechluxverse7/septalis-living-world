// PaperDoll: 25-Layer Semi-Realistic Anime Renderer + 96px/192px Atlas Baker + Monster Art + 384-512px Hero

import { ArtProvider, getPaperGrainCanvas, shadeMaterial } from './ArtBible.js';
import { generateCharacterRecipe } from './CharacterRecipe.js';
import { drawAnimeFace, EXPRESSIONS, mapCharacterExpression } from './FaceRig.js';
import { drawArmorAndBelts, drawBackWeapon, drawHeadgear, drawHeldProp } from './GearLibrary.js';
import { MONSTERS } from '../data/monsters.js';

const POSES = ['idle0', 'walk0', 'walk2', 'work'];
const POSE_FALLBACK = { idle1: 'idle0', forage: 'work', fight: 'work', chat: 'idle0', sail: 'idle0', sleep: 'idle0' };
const FACE_KEYS = [...EXPRESSIONS, 'talking1', 'blink'];

function _resolveBakePose(pose) {
  if (POSES.includes(pose)) return pose;
  return POSE_FALLBACK[pose] || 'idle0';
}

export const SUPPORTED_ANIMS = new Set([
  'idle', 'idle_look', 'idle_stretch', 'idle_adjust', 'idle_yawn',
  'walk', 'run', 'dodgeRoll', 'jump', 'guard', 'hurt', 'knockedOut',
  'attack1', 'attack2', 'attack3', 'skillCast', 'skillSlash', 'bowDraw',
  'gather', 'mine', 'chop', 'fish', 'cook', 'craft',
  'talk', 'interact', 'eat', 'sit', 'sleep', 'sailing',
  'emote_wave', 'emote_cheer', 'emote_bow', 'emote_laugh',
  'victory', 'levelUp', 'resonanceTransform',
  'telegraph', 'dive', 'attack'
]);

function _computeAnimSpec(entity, animTime) {
  const st = entity.animState || (entity.state === 'Sailing' ? 'sailing' : entity.goal === 'Rest' && entity.state === 'Doing' ? 'sleep' : entity.isMoving ? 'walk' : 'idle');
  const swing = Math.sin(animTime * 11);
  const spec = {
    basePose: 'idle0',
    lArm: 0.22, rArm: -0.22, lLeg: 0, rLeg: 0,
    tilt: 0, hopY: 0, rollAngle: 0, headTilt: 0,
    squashX: 1, squashY: 1, prone: false,
    tool: null, shield: false, bow: false, magicCircle: null, hairLift: 0
  };

  if (st === 'sailing') {
    spec.basePose = 'sail';
  } else if (st === 'sleep' || st === 'knockedOut') {
    spec.basePose = 'sleep';
    spec.prone = true;
  } else if (st === 'walk' || st === 'run') {
    const wf = (entity.walkPhase | 0) & 3;
    spec.basePose = wf === 1 ? 'idle0' : wf === 3 ? 'idle1' : `walk${wf}`;
    const spd = st === 'run' ? 0.95 : 0.55;
    spec.lArm = (wf === 0 ? -spd : wf === 2 ? spd : 0);
    spec.rArm = -spec.lArm;
    spec.lLeg = wf === 0 ? -6 : wf === 2 ? 6 : 0;
    spec.rLeg = -spec.lLeg;
    spec.tilt = st === 'run' ? 0.18 : 0.04;
    spec.hopY = st === 'run' ? -Math.abs(Math.sin(entity.walkPhase || 0)) * 3.5 : 0;
  } else if (st === 'dodgeRoll') {
    spec.basePose = 'forage';
    spec.rollAngle = animTime * 24;
    spec.hopY = -8;
    spec.squashX = 1.15;
    spec.squashY = 0.85;
  } else if (st === 'jump') {
    spec.basePose = 'idle1';
    spec.hopY = -10 * Math.abs(Math.sin(animTime * 8));
    spec.lArm = -1.1; spec.rArm = -1.1;
  } else if (st === 'guard') {
    spec.basePose = 'fight';
    spec.lArm = -0.8; spec.rArm = -1.1; spec.tilt = -0.06;
    spec.shield = true;
  } else if (st === 'hurt') {
    spec.basePose = 'idle0';
    spec.tilt = -0.25; spec.lArm = -0.7; spec.rArm = 0.7;
    spec.squashX = 0.92; spec.squashY = 1.08;
  } else if (st === 'attack1' || st === 'attack2' || st === 'attack3' || st === 'skillSlash') {
    spec.basePose = 'fight';
    const cyc = ((animTime * 16) % 2) / 2;
    spec.tilt = st === 'attack3' ? 0.22 : 0.14;
    spec.hopY = st === 'attack3' ? -5 : 0;
    spec.rArm = st === 'attack2' ? (0.8 - cyc * 2.6) : (-2.1 + cyc * 2.9);
    spec.lArm = 0.55;
    spec.tool = 'sword';
    if (st === 'skillSlash') spec.rollAngle = Math.sin(animTime * 18) * 0.45;
  } else if (st === 'bowDraw') {
    spec.basePose = 'fight';
    spec.lArm = -1.4; spec.rArm = -1.1;
    spec.bow = true;
  } else if (st === 'skillCast' || st === 'resonanceTransform' || st === 'levelUp' || st === 'victory') {
    spec.basePose = 'chat';
    spec.rArm = -2.4; spec.lArm = -2.2;
    spec.hopY = st === 'victory' || st === 'levelUp' ? -4 * Math.abs(Math.sin(animTime * 7)) : 0;
    spec.magicCircle = st === 'resonanceTransform' || st === 'levelUp' ? '#fde047' : '#7dd3fc';
    if (st === 'resonanceTransform') spec.hairLift = -1.6;
  } else if (st === 'gather' || st === 'interact') {
    spec.basePose = 'forage';
    spec.tilt = 0.20;
    spec.rArm = 0.5 + swing * 0.25;
  } else if (st === 'mine' || st === 'chop' || st === 'craft') {
    spec.basePose = 'work';
    spec.tilt = 0.12 + swing * 0.08;
    spec.rArm = -1.6 + swing * 0.9;
    spec.tool = st === 'mine' ? 'pickaxe' : st === 'chop' ? 'axe' : 'hammer';
  } else if (st === 'fish') {
    spec.basePose = 'idle0';
    spec.rArm = -0.9 + Math.sin(animTime * 3) * 0.15;
    spec.tool = 'rod';
  } else if (st === 'cook') {
    spec.basePose = 'work';
    spec.rArm = -0.7 + swing * 0.35;
    spec.tool = 'pan';
  } else if (st === 'eat') {
    spec.basePose = 'chat';
    spec.rArm = -1.35 + Math.sin(animTime * 9) * 0.15;
    spec.tool = 'meal';
  } else if (st === 'sit') {
    spec.basePose = 'sail';
  } else if (st === 'talk' || st === 'emote_wave') {
    spec.basePose = 'chat';
    spec.rArm = -1.8 + Math.sin(animTime * 10) * 0.35;
  } else if (st === 'emote_cheer') {
    spec.basePose = 'chat';
    spec.lArm = -2.4; spec.rArm = -2.4;
    spec.hopY = -5 * Math.abs(Math.sin(animTime * 8));
  } else if (st === 'emote_bow') {
    spec.basePose = 'forage';
    spec.tilt = 0.26;
  } else if (st === 'emote_laugh') {
    spec.basePose = 'idle1';
    spec.hopY = -3 * Math.abs(Math.sin(animTime * 12));
    spec.lArm = -0.5; spec.rArm = 0.5;
  } else if (st === 'idle_look') {
    spec.headTilt = Math.sin(animTime * 2.4) * 0.16;
  } else if (st === 'idle_stretch') {
    spec.lArm = -2.5; spec.rArm = -2.5;
    spec.squashY = 1.07; spec.squashX = 0.94;
  } else if (st === 'idle_adjust') {
    spec.lArm = 0.55; spec.rArm = -0.55;
  } else if (st === 'idle_yawn') {
    spec.rArm = -1.5;
    spec.hopY = Math.sin(animTime * 2) * 1.0;
  }
  return spec;
}

function _drawActionPropAndVfx(ctx, spec, recipe, headY) {
  if (spec.magicCircle) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = spec.magicCircle;
    ctx.lineWidth = 2.0;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (spec.shield) {
    ctx.save();
    ctx.fillStyle = '#60a5fa';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(7, headY + 12, 12, 18, 4);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(9.5, headY + 15, 7, 12);
    ctx.restore();
  }
  if (spec.bow) {
    ctx.save();
    ctx.strokeStyle = '#854d0e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(10, headY + 20, 14, -1.1, 1.1);
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(15, headY + 7); ctx.lineTo(10, headY + 20); ctx.lineTo(15, headY + 33);
    ctx.stroke();
    ctx.restore();
  }
  if (spec.tool) {
    ctx.save();
    ctx.translate(13, headY + 22);
    if (spec.tool === 'sword') {
      ctx.rotate(-0.45);
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-2, -22, 4, 22);
      ctx.strokeRect(-2, -22, 4, 22);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-5, -2, 10, 3);
    } else if (spec.tool === 'hammer' || spec.tool === 'pickaxe' || spec.tool === 'axe') {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-1.5, -18, 3, 20);
      ctx.fillStyle = spec.tool === 'axe' ? '#94a3b8' : '#64748b';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.4;
      ctx.fillRect(-7, -20, 14, 6);
      ctx.strokeRect(-7, -20, 14, 6);
    } else if (spec.tool === 'rod') {
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(22, -20); ctx.stroke();
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(22, -20); ctx.lineTo(24, 12); ctx.stroke();
    } else if (spec.tool === 'pan') {
      ctx.fillStyle = '#475569';
      ctx.beginPath(); ctx.ellipse(4, -2, 7, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    } else if (spec.tool === 'meal') {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.arc(0, -10, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

class SheetPool {
  constructor(cellW, cellH, maxSizeW = 1024, maxSizeH = maxSizeW) {
    this.cellW = cellW;
    this.cellH = cellH;
    this.cols = Math.max(1, Math.floor(maxSizeW / cellW));
    this.rows = Math.max(1, Math.floor(maxSizeH / cellH));
    this.perSheet = this.cols * this.rows;
    this.sheetW = this.cols * cellW;
    this.sheetH = this.rows * cellH;
    this.sheets = [];
    this.cursor = 0;
    this.freeSlots = [];
  }

  allocate(count) {
    const out = [];
    for (let i = 0; i < count; i++) {
      if (this.freeSlots.length > 0) {
        const reused = this.freeSlots.pop();
        if (!reused.sheet.canvas) {
          const c = makeCanvas(this.sheetW, this.sheetH);
          reused.sheet.canvas = c;
          reused.sheet.ctx = c.getContext('2d');
        }
        reused.sheet.usedCount++;
        out.push(reused);
        continue;
      }
      const idx = this.cursor++;
      const sIdx = Math.floor(idx / this.perSheet);
      while (this.sheets.length <= sIdx) {
        const c = makeCanvas(this.sheetW, this.sheetH);
        this.sheets.push({ canvas: c, ctx: c.getContext('2d'), usedCount: 0 });
      }
      const sheet = this.sheets[sIdx];
      if (!sheet.canvas) {
        const c = makeCanvas(this.sheetW, this.sheetH);
        sheet.canvas = c;
        sheet.ctx = c.getContext('2d');
      }
      sheet.usedCount++;
      const local = idx % this.perSheet;
      out.push({
        sheet,
        sx: (local % this.cols) * this.cellW,
        sy: Math.floor(local / this.cols) * this.cellH,
        sw: this.cellW,
        sh: this.cellH
      });
    }
    return out;
  }

  clear(slot) {
    if (slot.sheet.ctx) {
      slot.sheet.ctx.clearRect(slot.sx, slot.sy, slot.sw, slot.sh);
    }
  }

  release(slots) {
    if (!slots) return;
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      this.clear(slot);
      if (slot.sheet.usedCount > 0) slot.sheet.usedCount--;
      this.freeSlots.push(slot);
      if (slot.sheet.usedCount <= 0 && slot.sheet.canvas) {
        // Release completely empty sheet canvas immediately so memory drops
        slot.sheet.canvas.width = 0;
        slot.sheet.canvas.height = 0;
        slot.sheet.canvas = null;
        slot.sheet.ctx = null;
      }
    }
  }

  get memoryBytes() {
    let total = 0;
    for (let i = 0; i < this.sheets.length; i++) {
      const c = this.sheets[i].canvas;
      if (c && c.width > 0 && c.height > 0) {
        total += c.width * c.height * 4;
      }
    }
    return total;
  }
}

export function getPoseLayout(recipe, pose) {
  const p = recipe.proportions;
  const crouch = recipe.species === 'Goblin' && (pose === 'idle0' || pose === 'idle1') ? 4 : 0;
  const sitOffset = pose === 'sail' ? p.legH * 0.35 : 0;
  const bob = pose === 'walk0' || pose === 'walk2' ? -2.5 : pose === 'idle1' ? -1.0 : pose === 'forage' ? 4 : 0;
  const feetY = 0;
  const hipY = -p.legH + sitOffset + crouch + bob;
  const torsoTop = hipY - p.torsoH;
  const neckY = torsoTop - 3;
  const headY = neckY - p.headR * 0.92;
  return { hipY, torsoTop, neckY, headY, bob, crouch, sitOffset, sleeping: pose === 'sleep' };
}

// Draw Back + Body + Head (without face & front hair)
export function drawDollBodyLayer(ctx, recipe, pose, rimSide, detail = 'high', swayPhase = 0, animSpec = null) {
  const p = recipe.proportions;
  const layout = getPoseLayout(recipe, pose);
  const skin = shadeMaterial(recipe.skinTone);
  const hair = shadeMaterial(recipe.hairColor);
  const prim = shadeMaterial(recipe.outfitColors.primary);
  const sec = shadeMaterial(recipe.outfitColors.secondary);
  const acc = shadeMaterial(recipe.outfitColors.accent);
  const sp = recipe.species;

  let lLeg = animSpec ? animSpec.lLeg : 0;
  let rLeg = animSpec ? animSpec.rLeg : 0;
  let lArm = animSpec ? animSpec.lArm : 0.22;
  let rArm = animSpec ? animSpec.rArm : -0.22;
  let tilt = animSpec ? animSpec.tilt : 0;
  if (!animSpec) {
    if (pose === 'walk0') { lLeg = -5; rLeg = 5; lArm = -0.55; rArm = 0.55; }
    else if (pose === 'walk2') { lLeg = 5; rLeg = -5; lArm = 0.55; rArm = -0.55; }
    else if (pose === 'work' || pose === 'fight') { rArm = -1.65; lArm = 0.4; tilt = 0.09; }
    else if (pose === 'forage') { rArm = 0.72; lArm = 0.55; tilt = 0.18; }
    else if (pose === 'chat') { rArm = -1.2; }
  }

  ctx.save();
  if (layout.sleeping || animSpec?.prone) {
    ctx.translate(0, -14);
    ctx.rotate(-Math.PI * 0.46);
    ctx.translate(0, 42);
  }
  if (animSpec?.rollAngle) {
    ctx.translate(0, -24);
    ctx.rotate(animSpec.rollAngle);
    ctx.translate(0, 24);
  }
  if (animSpec && (animSpec.squashX !== 1 || animSpec.squashY !== 1)) {
    ctx.scale(animSpec.squashX, animSpec.squashY);
  }

  // 1. BACK HAIR
  _drawBackHair(ctx, recipe, hair, layout.headY, p.headR, swayPhase);

  // 2. TAIL (3-frame Demihuman, 2-frame Merfolk, barbed Demon/DemonKing)
  _drawTailLayer(ctx, recipe, hair, prim, acc, layout.hipY, swayPhase);

  // 3. WINGS (2-frame Fairy iridescent rainbow dragonfly wings / Demon bat wings)
  _drawWingsLayer(ctx, recipe, acc, layout.torsoTop, swayPhase);

  // 4. CAPE BACK
  if (recipe.capeStyle) {
    const capeC = recipe.isDemonKing ? shadeMaterial('#1a1621') : sec;
    ctx.fillStyle = capeC.coolShadow;
    ctx.strokeStyle = capeC.outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-p.shoulderW * 0.45, layout.torsoTop + 2);
    ctx.quadraticCurveTo(-p.shoulderW * 0.65 - swayPhase * 2, layout.hipY + 14, -p.hipW * 0.75, layout.hipY + p.legH * 0.72);
    ctx.lineTo(p.hipW * 0.75, layout.hipY + p.legH * 0.72);
    ctx.quadraticCurveTo(p.shoulderW * 0.65 + swayPhase * 2, layout.hipY + 14, p.shoulderW * 0.45, layout.torsoTop + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (recipe.isDemonKing) {
      // Burgundy inner lining
      ctx.fillStyle = '#692232';
      ctx.fillRect(-p.hipW * 0.5, layout.hipY + 2, p.hipW, p.legH * 0.58);
    }
  }

  // 5. WEAPON BACK
  drawBackWeapon(ctx, recipe, layout.torsoTop, p.shoulderW);

  // 6. BODY / LEGS / BOOTS / TORSO / ARMOR / BELTS / ARMS
  ctx.save();
  ctx.rotate(tilt);

  if (sp === 'Merfolk' && recipe.outfitFamily !== 'sea_wrapped') {
    _drawMerfolkTail(ctx, prim, acc, layout.hipY, p.legH, swayPhase);
  } else {
    // Sturdy anime Legs + Shaded Boots (eliminates stick-figure limbs)
    const legW = Math.max(7.2, p.hipW * 0.36);
    const bootC = shadeMaterial('#543d30');
    [-1, 1].forEach((s) => {
      const off = s < 0 ? lLeg : rLeg;
      const lx = s * (p.hipW * 0.27);
      const legLen = Math.max(10, p.legH - layout.sitOffset);
      const ly = layout.hipY + off * 0.4;

      // Leg fill + cool shadow side + warm highlight edge + crisp outline
      ctx.fillStyle = sec.base;
      ctx.beginPath();
      ctx.roundRect(lx - legW * 0.5, ly, legW, legLen, 3);
      ctx.fill();
      ctx.fillStyle = sec.coolShadow;
      ctx.fillRect(rimSide === 'left' ? lx : lx - legW * 0.45, ly + 1, legW * 0.45, legLen - 2);
      ctx.fillStyle = sec.warmHighlight;
      ctx.fillRect(rimSide === 'left' ? lx - legW * 0.42 : lx + legW * 0.14, ly + 2, legW * 0.26, legLen * 0.52);
      ctx.strokeStyle = sec.outline;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(lx - legW * 0.5, ly, legW, legLen, 3);
      ctx.stroke();

      // Enlarged cuffed boots with highlight & sole
      const bootW = legW * 1.28;
      const bootH = Math.max(9, p.legH * 0.46);
      const by = layout.hipY + p.legH * 0.54 - layout.sitOffset + off * 0.5;
      ctx.fillStyle = bootC.base;
      ctx.beginPath();
      ctx.roundRect(lx - bootW * 0.5, by, bootW, bootH, 3);
      ctx.fill();
      ctx.fillStyle = bootC.coolShadow;
      ctx.fillRect(rimSide === 'left' ? lx : lx - bootW * 0.46, by + 2, bootW * 0.46, bootH - 3);
      // Boot top cuff (warm highlight)
      ctx.fillStyle = bootC.warmHighlight;
      ctx.fillRect(lx - bootW * 0.52, by, bootW * 1.04, 3.6);
      // Heavy boot sole
      ctx.fillStyle = '#241a16';
      ctx.fillRect(lx - bootW * 0.52, by + bootH - 3.2, bootW * 1.04, 3.2);
      ctx.strokeStyle = bootC.outline;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(lx - bootW * 0.5, by, bootW, bootH, 3);
      ctx.stroke();
    });
  }

  // Torso outfit (with 2-layer stacked soft shadow + warm highlight + 2px silhouette)
  _drawTorso(ctx, recipe, p, layout.torsoTop, prim, sec, acc, skin, rimSide, detail);

  // Armor, belts, pouches, jewelry
  if (detail !== 'low') {
    drawArmorAndBelts(ctx, recipe, layout.torsoTop, p.shoulderW, p.torsoH);
  }

  // Arms + Gloves + Enlarged Hands + Held Props
  const armW = Math.max(6.8, p.shoulderW * 0.23);
  const armLen = p.torsoH * 0.80;
  const armTint = sp === 'Orc' ? skin : prim;
  [[-1, lArm], [1, rArm]].forEach(([s, ang]) => {
    ctx.save();
    ctx.translate(s * (p.shoulderW * 0.48), layout.torsoTop + 5);
    ctx.rotate(ang);
    ctx.fillStyle = armTint.base;
    ctx.beginPath();
    ctx.roundRect(-armW * 0.5, 0, armW, armLen, 3);
    ctx.fill();
    ctx.fillStyle = armTint.coolShadow;
    ctx.fillRect(rimSide === 'left' ? 0 : -armW * 0.48, 1, armW * 0.48, armLen - 2);
    ctx.fillStyle = armTint.warmHighlight;
    ctx.fillRect(rimSide === 'left' ? -armW * 0.42 : armW * 0.14, 2, armW * 0.25, armLen * 0.52);
    ctx.strokeStyle = armTint.outline;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.roundRect(-armW * 0.5, 0, armW, armLen, 3);
    ctx.stroke();

    // Cuffed gloves / wrapped bracers
    ctx.fillStyle = sec.base;
    ctx.strokeStyle = sec.outline;
    ctx.lineWidth = 1.4;
    ctx.fillRect(-armW * 0.54, armLen * 0.54, armW * 1.08, armLen * 0.36);
    ctx.strokeRect(-armW * 0.54, armLen * 0.54, armW * 1.08, armLen * 0.36);

    // Enlarged Hand with warm highlight
    const handR = armW * 0.58;
    ctx.fillStyle = skin.base;
    ctx.strokeStyle = skin.outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, armLen + 2, handR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = skin.warmHighlight;
    ctx.beginPath();
    ctx.arc(-handR * 0.25, armLen + 1, handR * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, armLen + 2, handR, 0, Math.PI * 2);
    ctx.stroke();

    if (s > 0 && detail !== 'low') {
      drawHeldProp(ctx, recipe, 0, armLen + 2);
    }
    ctx.restore();
  });

  ctx.restore(); // end tilt

  // 7. NECK (proportional thickness with chin shadow)
  const neckW = Math.max(7.6, p.headR * 0.68);
  ctx.fillStyle = skin.base;
  ctx.strokeStyle = skin.outline;
  ctx.lineWidth = 1.6;
  ctx.fillRect(-neckW * 0.5, layout.neckY - 2, neckW, 7);
  ctx.fillStyle = skin.coolShadow;
  ctx.fillRect(-neckW * 0.5, layout.neckY - 2, neckW, 3.2);
  ctx.strokeRect(-neckW * 0.5, layout.neckY - 2, neckW, 7);

  // 8. HEAD & EARS (semi-realistic anime jaw taper)
  ctx.save();
  ctx.translate(0, layout.headY);
  _drawEars(ctx, recipe, skin, hair, p.headR);

  ctx.fillStyle = skin.base;
  ctx.strokeStyle = skin.outline;
  ctx.lineWidth = 2.0; // 2px silhouette outline
  ctx.beginPath();
  ctx.moveTo(-p.headR * 0.92, -p.headR * 0.15);
  ctx.arc(0, -p.headR * 0.15, p.headR * 0.92, Math.PI, 0);
  ctx.quadraticCurveTo(p.headR * 0.9, p.headR * 0.68, 0, p.headR * 1.02);
  ctx.quadraticCurveTo(-p.headR * 0.9, p.headR * 0.68, -p.headR * 0.92, -p.headR * 0.15);
  ctx.closePath();
  ctx.fill();

  // 2-layer stacked soft shadow edge on opposite side of sun
  ctx.save();
  ctx.clip();
  const shSide = rimSide === 'left' ? 1 : -1;
  ctx.fillStyle = skin.coolShadowSoft;
  ctx.beginPath();
  ctx.ellipse(shSide * p.headR * 0.45, p.headR * 0.35, p.headR * 0.72, p.headR * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = skin.coolShadow;
  ctx.beginPath();
  ctx.ellipse(shSide * p.headR * 0.68, p.headR * 0.48, p.headR * 0.55, p.headR * 0.75, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Re-stroke 2px head silhouette
  ctx.beginPath();
  ctx.moveTo(-p.headR * 0.92, -p.headR * 0.15);
  ctx.arc(0, -p.headR * 0.15, p.headR * 0.92, Math.PI, 0);
  ctx.quadraticCurveTo(p.headR * 0.9, p.headR * 0.68, 0, p.headR * 1.02);
  ctx.quadraticCurveTo(-p.headR * 0.9, p.headR * 0.68, -p.headR * 0.92, -p.headR * 0.15);
  ctx.closePath();
  ctx.stroke();

  // Dwarf huge braided beard with metal rings + Orc beard
  if (sp === 'Dwarf' || (sp === 'Orc' && (recipe.hairStyle === 'dreadlocks' || recipe.hairStyle === 'braided_mohawk'))) {
    _drawBeard(ctx, hair, acc, p.headR, sp === 'Dwarf');
  }

  ctx.restore(); // head
  ctx.restore(); // root
}

// Front Hair + Headgear + Horns + Sun Rim Light (drawn over FaceRig)
export function drawDollFrontHairAndGear(ctx, recipe, rimSide, swayAmt = 0) {
  const p = recipe.proportions;
  const r = p.headR;
  const hair = shadeMaterial(recipe.hairColor);
  const sw = swayAmt * 1.4;

  ctx.save();
  // Front hair locks & crown
  ctx.fillStyle = hair.base;
  ctx.strokeStyle = hair.outline;
  ctx.lineWidth = 1.8;
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.arc(0, -r * 0.18, r * 1.04, Math.PI * 0.95, Math.PI * 2.05);
  if (recipe.hairStyle === 'spiky' || recipe.hairStyle === 'braided_mohawk') {
    ctx.lineTo(r + sw, -r * 0.1);
    ctx.lineTo(r * 0.55 + sw, -r * 0.55);
    ctx.lineTo(r * 0.25 + sw, -r * 0.05);
    ctx.lineTo(-r * 0.15 + sw, -r * 0.6);
    ctx.lineTo(-r * 0.55 + sw, -r * 0.08);
    ctx.lineTo(-r - sw, -r * 0.15);
  } else {
    // Semi-realistic anime locks framing temples
    ctx.lineTo(r * 1.06 + sw, r * 0.55);
    ctx.quadraticCurveTo(r * 0.8, 0, r * 0.56 + sw, -r * 0.45);
    ctx.quadraticCurveTo(r * 0.25, -r * 0.05, 0 + sw, -r * 0.42);
    ctx.quadraticCurveTo(-r * 0.28, -r * 0.02, -r * 0.58 + sw, -r * 0.45);
    ctx.quadraticCurveTo(-r * 0.8, 0, -r * 1.06 + sw, r * 0.55);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hair shine band (warm highlight)
  ctx.strokeStyle = hair.warmHighlight;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, -r * 0.24, r * 0.68, Math.PI * 1.15, Math.PI * 1.82);
  ctx.stroke();

  // Sun-side rim light
  ctx.strokeStyle = '#fff5d6';
  ctx.lineWidth = 1.8;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  if (rimSide === 'left') ctx.arc(0, -r * 0.18, r * 1.08, Math.PI * 1.05, Math.PI * 1.48);
  else ctx.arc(0, -r * 0.18, r * 1.08, Math.PI * 1.52, Math.PI * 1.95);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Headgear (goggles, aviator cap, circlet, flower, crown, helm)
  drawHeadgear(ctx, recipe, r);

  // Horns (Demon King large gold-tipped horns / Demon curved horns)
  if (recipe.hornVariant) {
    const hCol = shadeMaterial('#261e2b');
    const isKing = recipe.hornVariant === 'gold_tipped';
    const hLen = isKing ? r * 1.7 : r * 1.2;
    ctx.fillStyle = hCol.base;
    ctx.strokeStyle = hCol.outline;
    ctx.lineWidth = 1.6;
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      ctx.moveTo(s * r * 0.45, -r * 0.85);
      ctx.quadraticCurveTo(s * r * 1.25, -r * 1.3, s * r * 0.85, -r * 0.85 - hLen * 0.55);
      ctx.quadraticCurveTo(s * r * 0.68, -r * 1.05, s * r * 0.22, -r * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (isKing) {
        // Gold-tipped horn accent
        ctx.fillStyle = '#e0b44c';
        ctx.beginPath();
        ctx.arc(s * r * 0.85, -r * 0.85 - hLen * 0.52, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = hCol.base;
      }
    });
  }

  ctx.restore();
}

function _drawBackHair(ctx, recipe, hair, headY, r, sway) {
  const hs = recipe.hairStyle;
  if (hs === 'short_crop' || hs === 'tufts') return;
  const sw = sway * 2.2;
  ctx.save();
  ctx.translate(0, headY);
  ctx.fillStyle = hair.coolShadow;
  ctx.strokeStyle = hair.outline;
  ctx.lineWidth = 1.6;

  if (hs === 'long' || hs === 'long_flowing' || hs === 'long_wavy' || hs === 'swept_long') {
    const len = hs === 'long_flowing' ? r * 3.1 : r * 2.3;
    ctx.beginPath();
    ctx.moveTo(-r * 0.95, 0);
    ctx.quadraticCurveTo(-r * 1.2 + sw, len * 0.55, -r * 0.8 + sw, len);
    ctx.lineTo(r * 0.8 + sw, len);
    ctx.quadraticCurveTo(r * 1.2 + sw, len * 0.55, r * 0.95, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (hs === 'twin_tails') {
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      ctx.moveTo(s * r * 0.85, -r * 0.2);
      ctx.quadraticCurveTo(s * r * 1.6 + sw, r * 0.6, s * r * 1.25 + sw, r * 1.9);
      ctx.quadraticCurveTo(s * r * 0.75 + sw, r * 1.1, s * r * 0.75, r * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
  } else if (hs === 'ponytail') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.3, -r * 0.8);
    ctx.quadraticCurveTo(-r * 1.3 + sw, -r * 0.3, -r * 1.1 + sw, r * 1.3);
    ctx.quadraticCurveTo(-r * 0.4 + sw, r * 0.6, -r * 0.2, -r * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (hs === 'dreadlocks') {
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(i * 4.5 - 1.5, 0, 3, r * 1.5);
      ctx.strokeRect(i * 4.5 - 1.5, 0, 3, r * 1.5);
    }
  }
  ctx.restore();
}

function _drawTailLayer(ctx, recipe, hair, prim, acc, hipY, sway) {
  if (!recipe.tailVariant) return;
  const sw = sway * 4;
  ctx.save();
  ctx.translate(-3, hipY - 2);
  if (recipe.tailVariant === 'barbed') {
    const tCol = shadeMaterial(recipe.isDemonKing ? '#241c2b' : '#5e2333');
    ctx.strokeStyle = tCol.outline;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-18 + sw, 4, -22 + sw, -14);
    ctx.stroke();
    ctx.fillStyle = acc.base;
    ctx.beginPath();
    ctx.moveTo(-22 + sw, -14);
    ctx.lineTo(-27 + sw, -21);
    ctx.lineTo(-17 + sw, -19);
    ctx.closePath();
    ctx.fill();
  } else if (recipe.tailVariant !== 'fish') {
    // Demihuman fox/cat/wolf/rabbit/bear fluffy tail
    ctx.fillStyle = hair.base;
    ctx.strokeStyle = hair.outline;
    ctx.lineWidth = 1.6;
    const len = recipe.subtype === 'rabbit' || recipe.subtype === 'bear' ? 7 : 15;
    const wid = recipe.subtype === 'fox' || recipe.subtype === 'wolf' ? 6.5 : 4.5;
    ctx.beginPath();
    ctx.ellipse(-len * 0.75 + sw * 0.5, -2, len, wid, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff9f0';
    ctx.beginPath();
    ctx.arc(-len * 1.45 + sw * 0.5, -6, wid * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function _drawWingsLayer(ctx, recipe, acc, torsoTop, sway) {
  if (!recipe.wingVariant) return;
  const flap = sway > 0 ? 3 : -2;
  ctx.save();
  ctx.translate(0, torsoTop + 6);
  if (recipe.wingVariant === 'dragonfly') {
    // Fairy large translucent rainbow dragonfly wings with vein lines
    [-1, 1].forEach((s) => {
      ctx.fillStyle = 'rgba(224, 187, 255, 0.58)';
      ctx.strokeStyle = '#7e22ce';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(s * 17, -6 + flap, 15, 5.5, s * -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(153, 246, 228, 0.55)';
      ctx.beginPath();
      ctx.ellipse(s * 14, 5 - flap * 0.5, 12, 4.5, s * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Vein lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(s * 26, -10 + flap);
      ctx.moveTo(0, 2); ctx.lineTo(s * 22, 6 - flap * 0.5);
      ctx.stroke();
    });
  } else if (recipe.wingVariant === 'bat') {
    const wc = shadeMaterial('#3b1c2e');
    ctx.fillStyle = wc.base;
    ctx.strokeStyle = wc.outline;
    ctx.lineWidth = 1.4;
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      ctx.moveTo(s * 3, 0);
      ctx.lineTo(s * 21, -12 + flap);
      ctx.lineTo(s * 17, 5);
      ctx.lineTo(s * 10, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
  }
  ctx.restore();
}

function _drawMerfolkTail(ctx, prim, acc, hipY, legH, sway) {
  const sw = sway * 3;
  ctx.fillStyle = prim.base;
  ctx.strokeStyle = prim.outline;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-8, hipY);
  ctx.quadraticCurveTo(-10, hipY + legH * 0.65, -3 + sw, hipY + legH);
  ctx.lineTo(-12 + sw, hipY + legH + 7);
  ctx.lineTo(sw, hipY + legH + 2);
  ctx.lineTo(12 + sw, hipY + legH + 7);
  ctx.lineTo(3 + sw, hipY + legH);
  ctx.quadraticCurveTo(10, hipY + legH * 0.65, 8, hipY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = acc.warmHighlight;
  ctx.beginPath();
  ctx.arc(-2, hipY + legH * 0.35, 1.8, 0, Math.PI * 2);
  ctx.arc(3, hipY + legH * 0.55, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function _drawTorso(ctx, recipe, p, torsoTop, prim, sec, acc, skin, rimSide, detail) {
  const w = p.shoulderW;
  const hw = p.hipW;
  const h = p.torsoH;
  const isOrcBare = recipe.species === 'Orc' && !recipe.isHostile;
  const torsoC = isOrcBare ? skin : prim;

  const traceTorso = () => {
    ctx.beginPath();
    ctx.moveTo(-w * 0.46, torsoTop + 2);
    ctx.quadraticCurveTo(0, torsoTop - 2, w * 0.46, torsoTop + 2);
    ctx.quadraticCurveTo(w * 0.44, torsoTop + h * 0.55, hw * 0.52, torsoTop + h);
    ctx.lineTo(-hw * 0.52, torsoTop + h);
    ctx.quadraticCurveTo(-w * 0.44, torsoTop + h * 0.55, -w * 0.46, torsoTop + 2);
    ctx.closePath();
  };

  ctx.fillStyle = torsoC.base;
  traceTorso();
  ctx.fill();

  // Cel-shaded cool shadow band + warm highlight band clipped cleanly inside torso
  ctx.save();
  traceTorso();
  ctx.clip();
  ctx.fillStyle = torsoC.coolShadowSoft;
  const shX = rimSide === 'left' ? 0 : -w * 0.5;
  ctx.fillRect(shX, torsoTop - 2, w * 0.5, h + 4);
  ctx.fillStyle = torsoC.coolShadow;
  const shDeepX = rimSide === 'left' ? w * 0.22 : -w * 0.5;
  ctx.fillRect(shDeepX, torsoTop - 2, w * 0.28, h + 4);

  ctx.fillStyle = torsoC.warmHighlight;
  ctx.globalAlpha = 0.42;
  const hiX = rimSide === 'left' ? -w * 0.46 : w * 0.14;
  ctx.fillRect(hiX, torsoTop + 1, w * 0.26, h * 0.65);
  ctx.globalAlpha = 1;

  if (isOrcBare && detail === 'high') {
    ctx.strokeStyle = skin.detailLine;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-w * 0.26, torsoTop + h * 0.34);
    ctx.quadraticCurveTo(-w * 0.08, torsoTop + h * 0.42, -2, torsoTop + h * 0.30);
    ctx.moveTo(w * 0.26, torsoTop + h * 0.34);
    ctx.quadraticCurveTo(w * 0.08, torsoTop + h * 0.42, 2, torsoTop + h * 0.30);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp 2px dark outline pass on torso
  ctx.strokeStyle = torsoC.outline;
  ctx.lineWidth = 2.0;
  traceTorso();
  ctx.stroke();

  // Outfit family trim: Elven gold leaf, Dwarf apron, Demon King high collar & buttons, Modern hoodie/uniform
  if (recipe.outfitFamily === 'demon_king_coat') {
    // High collar + gold-edged buttons
    ctx.fillStyle = sec.base;
    ctx.strokeStyle = prim.outline;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-8, torsoTop);
    ctx.lineTo(-10, torsoTop - 8);
    ctx.lineTo(-3, torsoTop - 4);
    ctx.lineTo(3, torsoTop - 4);
    ctx.lineTo(10, torsoTop - 8);
    ctx.lineTo(8, torsoTop);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = acc.base;
    [-4, 4].forEach((bx) => {
      ctx.beginPath();
      ctx.arc(bx, torsoTop + 9, 1.4, 0, Math.PI * 2);
      ctx.arc(bx, torsoTop + 17, 1.4, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (recipe.outfitFamily === 'elven_robe') {
    ctx.fillStyle = sec.base;
    ctx.fillRect(-hw * 0.22, torsoTop + 2, hw * 0.44, h - 4);
    ctx.strokeStyle = acc.base;
    ctx.lineWidth = 1.1;
    ctx.strokeRect(-hw * 0.22, torsoTop + 2, hw * 0.44, h - 4);
  } else if (recipe.outfitFamily === 'forge_apron') {
    const apr = shadeMaterial('#6b472b');
    ctx.fillStyle = apr.base;
    ctx.strokeStyle = apr.outline;
    ctx.lineWidth = 1.4;
    ctx.fillRect(-hw * 0.42, torsoTop + 4, hw * 0.84, h);
    ctx.strokeRect(-hw * 0.42, torsoTop + 4, hw * 0.84, h);
  } else if (recipe.outfitFamily === 'hoodie') {
    ctx.fillStyle = prim.warmHighlight;
    ctx.fillRect(-hw * 0.3, torsoTop + h * 0.6, hw * 0.6, h * 0.28);
  } else if (recipe.outfitFamily === 'school_uniform' || recipe.outfitFamily === 'office_jacket') {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(-4, torsoTop); ctx.lineTo(0, torsoTop + 8); ctx.lineTo(4, torsoTop);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = recipe.outfitFamily === 'school_uniform' ? '#e11d48' : '#0284c7';
    ctx.fillRect(-1.2, torsoTop + 5, 2.4, 10);
  }
}

function _drawEars(ctx, recipe, skin, hair, r) {
  const ev = recipe.earVariant;
  ctx.fillStyle = skin.base;
  ctx.strokeStyle = skin.outline;
  ctx.lineWidth = 1.5;

  if (ev === 'Elf' || ev === 'Goblin' || ev === 'Fairy' || ev === 'Demon' || ev === 'DemonKing') {
    const len = ev === 'Goblin' ? r * 1.15 : ev === 'Elf' ? r * 0.95 : r * 0.65;
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      ctx.moveTo(s * r * 0.86, -r * 0.15);
      ctx.lineTo(s * (r * 0.86 + len), -r * 0.55);
      ctx.lineTo(s * r * 0.82, r * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
  } else if (ev === 'Merfolk') {
    const fin = shadeMaterial('#5eead4');
    ctx.fillStyle = fin.base;
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      ctx.moveTo(s * r * 0.86, -r * 0.2);
      ctx.quadraticCurveTo(s * r * 1.55, -r * 0.55, s * r * 1.3, r * 0.28);
      ctx.lineTo(s * r * 0.84, r * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
  } else if (recipe.species === 'Demihuman') {
    // Subtype animal ears atop head: fox/cat/wolf/rabbit/bear
    ctx.fillStyle = hair.base;
    const earH = recipe.subtype === 'rabbit' ? r * 1.35 : recipe.subtype === 'bear' ? r * 0.55 : r * 0.9;
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      if (recipe.subtype === 'bear') {
        ctx.arc(s * r * 0.65, -r * 0.85, r * 0.36, 0, Math.PI * 2);
      } else {
        ctx.moveTo(s * r * 0.35, -r * 0.82);
        ctx.lineTo(s * r * 0.85, -r * 0.82 - earH);
        ctx.lineTo(s * r * 0.95, -r * 0.45);
        ctx.closePath();
      }
      ctx.fill();
      ctx.stroke();
    });
  } else {
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      ctx.ellipse(s * r * 0.92, 0, 2.4, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  }
}

function _drawBeard(ctx, hair, acc, r, isDwarf) {
  ctx.fillStyle = hair.base;
  ctx.strokeStyle = hair.outline;
  ctx.lineWidth = 1.6;
  const len = isDwarf ? r * 1.75 : r * 0.95;
  ctx.beginPath();
  ctx.moveTo(-r * 0.72, r * 0.42);
  ctx.quadraticCurveTo(-r * 0.82, r * 0.42 + len * 0.7, -r * 0.28, r * 0.42 + len);
  ctx.lineTo(0, r * 0.52 + len);
  ctx.lineTo(r * 0.28, r * 0.42 + len);
  ctx.quadraticCurveTo(r * 0.82, r * 0.42 + len * 0.7, r * 0.72, r * 0.42);
  ctx.quadraticCurveTo(0, r * 0.9, -r * 0.72, r * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (isDwarf) {
    // Metal beard rings
    ctx.fillStyle = acc.base;
    ctx.fillRect(-3, r * 0.42 + len * 0.65, 6, 3);
  }
}

// Head-only layered PaperDoll draw centered at (0, 0) = Head Center (for 128px expression sheets)
export function drawHeadOnlyPaperDoll(ctx, recipe, expr, rimSide = 'left', swayPhase = 0) {
  const p = recipe.proportions;
  const r = p.headR;
  const skin = shadeMaterial(recipe.skinTone);
  const hair = shadeMaterial(recipe.hairColor);
  const acc = shadeMaterial(recipe.outfitColors.accent);
  const sp = recipe.species;

  ctx.save();
  _drawBackHair(ctx, recipe, hair, 0, r, swayPhase);

  // Subtle neck stub so head looks grounded
  const neckW = Math.max(8.2, r * 0.72);
  ctx.fillStyle = skin.base;
  ctx.strokeStyle = skin.outline;
  ctx.lineWidth = 1.6;
  ctx.fillRect(-neckW * 0.5, r * 0.72, neckW, r * 0.65);
  ctx.fillStyle = skin.coolShadow;
  ctx.fillRect(-neckW * 0.5, r * 0.72, neckW, r * 0.32);
  ctx.strokeRect(-neckW * 0.5, r * 0.72, neckW, r * 0.65);

  _drawEars(ctx, recipe, skin, hair, r);

  const traceHead = () => {
    ctx.beginPath();
    ctx.moveTo(-r * 0.92, -r * 0.15);
    ctx.arc(0, -r * 0.15, r * 0.92, Math.PI, 0);
    ctx.quadraticCurveTo(r * 0.9, r * 0.68, 0, r * 1.02);
    ctx.quadraticCurveTo(-r * 0.9, r * 0.68, -r * 0.92, -r * 0.15);
    ctx.closePath();
  };

  ctx.fillStyle = skin.base;
  traceHead();
  ctx.fill();

  ctx.save();
  traceHead();
  ctx.clip();
  const shSide = rimSide === 'left' ? 1 : -1;
  ctx.fillStyle = skin.coolShadowSoft;
  ctx.beginPath();
  ctx.ellipse(shSide * r * 0.45, r * 0.35, r * 0.72, r * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = skin.coolShadow;
  ctx.beginPath();
  ctx.ellipse(shSide * r * 0.68, r * 0.48, r * 0.55, r * 0.75, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = skin.outline;
  ctx.lineWidth = 2.0;
  traceHead();
  ctx.stroke();

  if (sp === 'Dwarf' || (sp === 'Orc' && (recipe.hairStyle === 'dreadlocks' || recipe.hairStyle === 'braided_mohawk'))) {
    _drawBeard(ctx, hair, acc, r, sp === 'Dwarf');
  }

  drawAnimeFace(ctx, recipe, expr, r, 'high');
  drawDollFrontHairAndGear(ctx, recipe, rimSide, swayPhase);
  ctx.restore();
}

// True Bust PaperDoll draw anchored at (0, 0) = Head Center: head + neck + collar + shoulders + upper chest
export function drawUpperBodyBust(ctx, recipe, expr, rimSide = 'left', swayPhase = 0) {
  const p = recipe.proportions;
  const r = p.headR;
  const sp = recipe.species;
  const skin = shadeMaterial(recipe.skinTone);
  const hair = shadeMaterial(recipe.hairColor);
  const prim = shadeMaterial(recipe.outfitColors.primary);
  const sec = shadeMaterial(recipe.outfitColors.secondary);
  const acc = shadeMaterial(recipe.outfitColors.accent);
  const torsoTop = r * 1.40;

  ctx.save();

  // 1. Back hair & Fairy/Demon wings behind shoulders
  _drawBackHair(ctx, recipe, hair, 0, r, swayPhase);
  _drawWingsLayer(ctx, recipe, acc, torsoTop, swayPhase);

  // 2. Mantle / cape upper drape
  if (recipe.capeStyle) {
    const capeC = recipe.isDemonKing ? shadeMaterial('#1a1621') : sec;
    ctx.fillStyle = capeC.coolShadow;
    ctx.strokeStyle = capeC.outline;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-p.shoulderW * 0.48, torsoTop + 2);
    ctx.quadraticCurveTo(-p.shoulderW * 0.72 - swayPhase * 1.5, torsoTop + p.torsoH * 0.48, -p.shoulderW * 0.85, torsoTop + p.torsoH * 1.05);
    ctx.lineTo(p.shoulderW * 0.85, torsoTop + p.torsoH * 1.05);
    ctx.quadraticCurveTo(p.shoulderW * 0.72 + swayPhase * 1.5, torsoTop + p.torsoH * 0.48, p.shoulderW * 0.48, torsoTop + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 3. Back weapon hilt peeking over shoulder
  drawBackWeapon(ctx, recipe, torsoTop, p.shoulderW);

  // 4. Upper sleeves descending from broad shoulders
  const armW = Math.max(7.2, p.shoulderW * 0.23);
  const armLen = p.torsoH * 0.85;
  const armTint = sp === 'Orc' ? skin : prim;
  [[-1, 0.09], [1, -0.09]].forEach(([s, ang]) => {
    ctx.save();
    ctx.translate(s * (p.shoulderW * 0.48), torsoTop + 5);
    ctx.rotate(ang);
    ctx.fillStyle = armTint.base;
    ctx.beginPath();
    ctx.roundRect(-armW * 0.5, 0, armW, armLen, 3.5);
    ctx.fill();
    ctx.fillStyle = armTint.coolShadow;
    ctx.fillRect(rimSide === 'left' ? 0 : -armW * 0.48, 1, armW * 0.48, armLen - 2);
    ctx.fillStyle = armTint.warmHighlight;
    ctx.fillRect(rimSide === 'left' ? -armW * 0.42 : armW * 0.12, 2, armW * 0.26, armLen * 0.55);
    ctx.strokeStyle = armTint.outline;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-armW * 0.5, 0, armW, armLen, 3.5);
    ctx.stroke();
    ctx.restore();
  });

  // 5. Shaded chest / torso / collars + pauldrons + chestplate / jewelry
  _drawTorso(ctx, recipe, p, torsoTop, prim, sec, acc, skin, rimSide, 'high');
  drawArmorAndBelts(ctx, recipe, torsoTop, p.shoulderW, p.torsoH);

  // 6. Neck + chin cast shadow
  const neckW = Math.max(8.2, r * 0.72);
  ctx.fillStyle = skin.base;
  ctx.strokeStyle = skin.outline;
  ctx.lineWidth = 1.6;
  ctx.fillRect(-neckW * 0.5, r * 0.74, neckW, torsoTop - r * 0.62);
  ctx.fillStyle = skin.coolShadow;
  ctx.fillRect(-neckW * 0.5, r * 0.74, neckW, (torsoTop - r * 0.62) * 0.52);
  ctx.strokeRect(-neckW * 0.5, r * 0.74, neckW, torsoTop - r * 0.62);

  // 7. Ears + Head + Shading + Beard + Face + Front Hair + Headgear + Horns
  _drawEars(ctx, recipe, skin, hair, r);

  const traceHead = () => {
    ctx.beginPath();
    ctx.moveTo(-r * 0.92, -r * 0.15);
    ctx.arc(0, -r * 0.15, r * 0.92, Math.PI, 0);
    ctx.quadraticCurveTo(r * 0.9, r * 0.68, 0, r * 1.02);
    ctx.quadraticCurveTo(-r * 0.9, r * 0.68, -r * 0.92, -r * 0.15);
    ctx.closePath();
  };

  ctx.fillStyle = skin.base;
  traceHead();
  ctx.fill();

  ctx.save();
  traceHead();
  ctx.clip();
  const shSide = rimSide === 'left' ? 1 : -1;
  ctx.fillStyle = skin.coolShadowSoft;
  ctx.beginPath();
  ctx.ellipse(shSide * r * 0.45, r * 0.35, r * 0.72, r * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = skin.coolShadow;
  ctx.beginPath();
  ctx.ellipse(shSide * r * 0.68, r * 0.48, r * 0.55, r * 0.75, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = skin.outline;
  ctx.lineWidth = 2.0;
  traceHead();
  ctx.stroke();

  if (sp === 'Dwarf' || (sp === 'Orc' && (recipe.hairStyle === 'dreadlocks' || recipe.hairStyle === 'braided_mohawk'))) {
    _drawBeard(ctx, hair, acc, r, sp === 'Dwarf');
  }

  drawAnimeFace(ctx, recipe, expr, r, 'high');
  drawDollFrontHairAndGear(ctx, recipe, rimSide, swayPhase);

  ctx.restore();
}

// Live 384-512px Follow / Hero renderer using layered paths + continuous breathing, sway & rim light
export function drawLiveHeroPaperDoll(ctx, entity, x, y, animTime, sunHoriz, sunHeight, world, targetPx = 420) {
  const recipe = generateCharacterRecipe(entity, world);
  const expr = mapCharacterExpression(entity, animTime);
  const rimSide = sunHoriz <= 0 ? 'left' : 'right';
  const breath = Math.sin(animTime * 2.6 + (entity.id || 1)) * 1.4;
  const spec = _computeAnimSpec(entity, animTime);
  const sway = (Math.sin(animTime * 2.4 + (entity.id || 1) * 0.5) * 0.85) + (spec.hairLift || 0);
  const pose = spec.basePose;

  ctx.save();
  ctx.translate(x, y);

  // Soft contact shadow scaled by sun height (zero string allocation)
  const shAlpha = Math.max(0.14, 0.36 - Math.max(0, sunHeight) * 0.14);
  ctx.globalAlpha = shAlpha;
  ctx.fillStyle = '#12142c';
  ctx.beginPath();
  ctx.ellipse(sunHoriz * -5, 2, 22, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  const baseH = recipe.proportions.legH + recipe.proportions.torsoH + recipe.proportions.headR * 2;
  const scale = (targetPx / 760) * (entity.sizeScale || 1);
  ctx.scale((entity.facing || 1) * scale, scale);
  ctx.translate(0, breath * 0.5 + spec.hopY);

  drawDollBodyLayer(ctx, recipe, pose, rimSide, 'high', sway, spec);

  const layout = getPoseLayout(recipe, pose);
  _drawActionPropAndVfx(ctx, spec, recipe, layout.headY);

  ctx.save();
  if (layout.sleeping || spec.prone) {
    ctx.translate(0, -14);
    ctx.rotate(-Math.PI * 0.46);
    ctx.translate(0, 42);
  }
  if (spec.rollAngle) {
    ctx.translate(0, -24);
    ctx.rotate(spec.rollAngle);
    ctx.translate(0, 24);
  }
  ctx.translate(0, layout.headY);
  if (spec.headTilt) ctx.rotate(spec.headTilt);
  drawAnimeFace(ctx, recipe, expr, recipe.proportions.headR, 'high');
  drawDollFrontHairAndGear(ctx, recipe, rimSide, sway);
  ctx.restore();

  // Resonance or Demon King aura (ONLY when resonanceTimer > 0!)
  if (entity.resonanceTimer > 0 || recipe.isDemonKing) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = recipe.isDemonKing ? 'rgba(168, 85, 247, 0.55)' : 'rgba(253, 224, 71, 0.72)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, -baseH * 0.5, 32, baseH * 0.56, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

// High-detail cel-shaded Monster vector draw (painted scales, membrane translucency, expressive eyes)
export function drawHighDetailMonster(ctx, kind, def, frame, rimSide = 'left') {
  const baseC = shadeMaterial(def.color);
  const accC = shadeMaterial(def.accent);
  const hop = frame === 1 ? -3 : 0;

  ctx.save();
  ctx.translate(0, hop);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (kind === 'Slime') {
    ctx.fillStyle = baseC.base;
    ctx.strokeStyle = baseC.outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-16, 4);
    ctx.quadraticCurveTo(-18, -18, 0, -21);
    ctx.quadraticCurveTo(18, -18, 16, 4);
    ctx.quadraticCurveTo(0, 8, -16, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = baseC.warmHighlight;
    ctx.beginPath();
    ctx.ellipse(-5, -12, 5.5, 3, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = def.eyeColor;
    ctx.beginPath();
    ctx.arc(-5, -4, 2.3, 0, Math.PI * 2);
    ctx.arc(5, -4, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(-6, -5.5, 1.5, 1.5);
    ctx.fillRect(4, -5.5, 1.5, 1.5);
  } else if (kind === 'Wyvern' || kind === 'AbyssalDragon') {
    const big = kind === 'AbyssalDragon' ? 1.48 : 1.08;
    ctx.scale(big, big);
    const wingY = frame === 1 ? -22 : -8;
    // Translucent wing membranes + bone struts
    [-1, 1].forEach((s) => {
      ctx.fillStyle = 'rgba(249, 115, 22, 0.55)';
      ctx.strokeStyle = baseC.outline;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(s * 6, -12);
      ctx.lineTo(s * 36, wingY - 12);
      ctx.lineTo(s * 29, wingY + 10);
      ctx.lineTo(s * 14, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
    // Scaled body + highlight plates
    ctx.fillStyle = baseC.base;
    ctx.beginPath();
    ctx.ellipse(0, -10, 12, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accC.warmHighlight;
    ctx.beginPath();
    ctx.ellipse(-2, -10, 5, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    // Dragon head + horns + glowing slit eyes
    ctx.fillStyle = baseC.base;
    ctx.beginPath();
    ctx.ellipse(0, -27, 10, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e1b2e';
    ctx.beginPath();
    ctx.moveTo(-6, -33); ctx.lineTo(-14, -45); ctx.lineTo(-2, -35);
    ctx.moveTo(6, -33); ctx.lineTo(14, -45); ctx.lineTo(2, -35);
    ctx.fill();
    ctx.fillStyle = def.eyeColor;
    ctx.fillRect(-5, -29, 3.4, 2.3);
    ctx.fillRect(2, -29, 3.4, 2.3);
  } else if (kind === 'DireWolf') {
    ctx.fillStyle = baseC.base;
    ctx.strokeStyle = baseC.outline;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.ellipse(0, -8, 16, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(8, -16, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(3, -22); ctx.lineTo(6, -33); ctx.lineTo(10, -23);
    ctx.moveTo(10, -22); ctx.lineTo(15, -31); ctx.lineTo(16, -20);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = def.eyeColor;
    ctx.beginPath();
    ctx.arc(11, -17, 2.0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Use PaperDoll recipe for Goblin, HostileOrc, DemonKnight, DemonGeneral, Imp!
    const kStr = String(kind || 'Goblin');
    const pseudoEntity = {
      id: kStr.charCodeAt(0) * 19,
      species: kStr === 'Goblin' || kStr === 'GoblinChief' ? 'Goblin' : kStr === 'HostileOrc' ? 'Orc' : kStr === 'DemonGeneral' ? 'DemonKing' : 'Demon',
      alignment: 'harmful',
      kind: kStr,
      isDemonKing: kStr === 'DemonGeneral'
    };
    const rec = generateCharacterRecipe(pseudoEntity);
    drawDollBodyLayer(ctx, rec, frame === 1 ? 'walk0' : 'idle0', rimSide, 'high', frame);
    const l = getPoseLayout(rec, 'idle0');
    ctx.save();
    ctx.translate(0, l.headY);
    drawAnimeFace(ctx, rec, { expression: 'angry', blinking: false }, rec.proportions.headR, 'high');
    drawDollFrontHairAndGear(ctx, rec, rimSide, frame);
    ctx.restore();
  }
  ctx.restore();
}

// ProceduralArt implementation of ArtProvider (compact shared atlases + 60s LRU TTL + lazy close/portraits < 40 MB)
export class ProceduralArt extends ArtProvider {
  constructor(maxVariants = 48) {
    super();
    this.maxVariants = Math.min(maxVariants, 48);
    this.smallAtlas = new SheetPool(48, 64, 384, 512);    // SMALL 48x64 mip (64 slots = 8 variants/sheet = 0.75 MB/sheet)
    this.midAtlas = new SheetPool(96, 128, 768, 512);     // MID 96x128 (32 slots = 4 variants/sheet = 1.50 MB/sheet)
    this.closeAtlas = new SheetPool(192, 256, 768, 512);  // CLOSE 192x256 (8 slots = 1 variant/sheet = 1.50 MB/sheet)
    this.hairAtlas = new SheetPool(96, 80, 512);          // Front hair + horns + headgear (30 slots = 0.88 MB/sheet)
    this.faceAtlas = new SheetPool(64, 48, 512);          // 16 expressions (80 slots = 0.94 MB/sheet)
    this.monsterAtlas = new SheetPool(128, 128, 512);     // Monster sprites (16 slots = 1.00 MB/sheet)

    this.maxCloseVariants = 3;
    this.maxPortraits = 6;
    this.ttlSec = 45;
    this._clockSec = 0;

    this.cache = new Map();
    this.closeLru = new Set();
    this.faceCache = new Map();
    this.monsterCache = new Map();
    this.portraitCache = new Map(); // lazy bust cache: key -> { canvas, width, height, bytes, lastUsed }
    this.contactShadow = this._bakeShadow();
  }

  _bakeShadow() {
    const c = makeCanvas(48, 24);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(24, 12, 2, 24, 12, 21);
    g.addColorStop(0, 'rgba(18, 20, 44, 0.72)');
    g.addColorStop(0.65, 'rgba(18, 20, 44, 0.28)');
    g.addColorStop(1, 'rgba(18, 20, 44, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 48, 24);
    return c;
  }

  _ensureFaces(recipe) {
    const fk = `${recipe.species}|${recipe.skinTone}|${recipe.eyeColor}`;
    const hit = this.faceCache.get(fk);
    if (hit) return hit;

    const slots = this.faceAtlas.allocate(FACE_KEYS.length);
    const out = {};
    for (let i = 0; i < FACE_KEYS.length; i++) {
      const k = FACE_KEYS[i];
      const slot = slots[i];
      const ctx = slot.sheet.ctx;
      ctx.save();
      ctx.translate(slot.sx + 32, slot.sy + 26);
      ctx.scale(1.2, 1.2);
      const expr = k === 'blink' ? 'neutral' : k === 'talking1' ? 'talking' : k;
      drawAnimeFace(ctx, recipe, {
        expression: expr,
        blinking: k === 'blink',
        talkingFrame: k === 'talking1' ? 1 : 0,
        lookX: 0
      }, recipe.proportions.headR, 'high');
      ctx.restore();
      out[k] = slot;
    }
    this.faceCache.set(fk, out);
    return out;
  }

  _acquireCloseSlots(targetKey) {
    this.closeLru.delete(targetKey);
    while (this.closeLru.size >= this.maxCloseVariants) {
      const oldestKey = this.closeLru.values().next().value;
      this.closeLru.delete(oldestKey);
      const oldEntry = this.cache.get(oldestKey);
      if (oldEntry && oldEntry.closeSlots) {
        this.closeAtlas.release(oldEntry.closeSlots);
        oldEntry.closeSlots = null;
        oldEntry.closeBaked = false;
      }
    }
    this.closeLru.add(targetKey);
    return this.closeAtlas.allocate(POSES.length * 2);
  }

  // Lazy portrait caching (portraits are only baked when requested and capped by LRU)
  getOrBakePortrait(cacheKey, pixelSize, renderFn) {
    const now = this._clockSec;
    const hit = this.portraitCache.get(cacheKey);
    if (hit && hit.size === pixelSize) {
      hit.lastUsed = now;
      this.portraitCache.delete(cacheKey);
      this.portraitCache.set(cacheKey, hit);
      return hit.canvas;
    }
    while (this.portraitCache.size >= this.maxPortraits) {
      const oldestKey = this.portraitCache.keys().next().value;
      const oldP = this.portraitCache.get(oldestKey);
      this.portraitCache.delete(oldestKey);
      if (oldP?.canvas) {
        oldP.canvas.width = 0;
        oldP.canvas.height = 0;
      }
    }
    const c = makeCanvas(pixelSize, pixelSize);
    renderFn(c.getContext('2d'), pixelSize);
    const bytes = pixelSize * pixelSize * 4;
    this.portraitCache.set(cacheKey, { canvas: c, size: pixelSize, bytes, lastUsed: now });
    return c;
  }

  // Evict close sprites, mid variants, and portrait canvases unused for > maxAgeSec (default 60s)
  pruneUnused(nowSec = this._clockSec, maxAgeSec = this.ttlSec) {
    this._clockSec = nowSec;
    let evicted = 0;
    for (const [pk, pv] of this.portraitCache.entries()) {
      if (nowSec - pv.lastUsed > maxAgeSec) {
        this.portraitCache.delete(pk);
        if (pv.canvas) { pv.canvas.width = 0; pv.canvas.height = 0; }
        evicted++;
      }
    }
    for (const [key, entry] of this.cache.entries()) {
      const age = nowSec - (entry.lastUsed || 0);
      if (age > maxAgeSec * 0.5 && entry.closeSlots && !entry.keepWarm) {
        this.closeAtlas.release(entry.closeSlots);
        entry.closeSlots = null;
        entry.closeBaked = false;
        this.closeLru.delete(key);
        evicted++;
      }
      if (age > maxAgeSec && !entry.keepWarm) {
        this.smallAtlas.release(entry.smallSlots);
        this.midAtlas.release(entry.midSlots);
        this.hairAtlas.release(entry.hairSlots);
        if (entry.closeSlots) {
          this.closeAtlas.release(entry.closeSlots);
          this.closeLru.delete(key);
        }
        this.cache.delete(key);
        evicted++;
      }
    }
    return evicted;
  }

  ensureEntry(entity, world = null, needClose = false) {
    const recipe = generateCharacterRecipe(entity, world);
    const now = this._clockSec;
    let entry = this.cache.get(recipe.key);
    if (entry) {
      entry.lastUsed = now;
      if (entity.isPlayerHero) entry.keepWarm = true;
      this.cache.delete(recipe.key);
      this.cache.set(recipe.key, entry);
      if (needClose) {
        if (entry.closeBaked) {
          this.closeLru.delete(recipe.key);
          this.closeLru.add(recipe.key);
        } else {
          if (!entry.closeSlots) entry.closeSlots = this._acquireCloseSlots(recipe.key);
          this._bakePoses(entry.closeSlots, recipe, 192, 256, 'high');
          entry.closeBaked = true;
        }
      }
      return entry;
    }

    if (this.cache.size >= this.maxVariants) {
      const oldKey = this.cache.keys().next().value;
      const old = this.cache.get(oldKey);
      this.cache.delete(oldKey);
      this.closeLru.delete(oldKey);
      this.smallAtlas.release(old.smallSlots);
      this.midAtlas.release(old.midSlots);
      this.hairAtlas.release(old.hairSlots);
      if (old.closeSlots) this.closeAtlas.release(old.closeSlots);
    }

    const smallSlots = this.smallAtlas.allocate(POSES.length * 2);
    const midSlots = this.midAtlas.allocate(POSES.length * 2);
    const hairSlots = this.hairAtlas.allocate(4);

    entry = {
      recipe,
      smallSlots,
      midSlots,
      hairSlots,
      closeSlots: null,
      closeBaked: false,
      lastUsed: now,
      keepWarm: Boolean(entity.isPlayerHero),
      faces: this._ensureFaces(recipe)
    };
    this._bakePoses(entry.midSlots, recipe, 96, 128, 'mid');
    this._bakeSmallMipFromMid(entry.smallSlots, entry.midSlots);
    this._bakeHair(entry.hairSlots, recipe);

    if (needClose) {
      entry.closeSlots = this._acquireCloseSlots(recipe.key);
      this._bakePoses(entry.closeSlots, recipe, 192, 256, 'high');
      entry.closeBaked = true;
    }

    this.cache.set(recipe.key, entry);
    return entry;
  }

  _bakeSmallMipFromMid(smallSlots, midSlots) {
    for (let i = 0; i < midSlots.length; i++) {
      const src = midSlots[i];
      const dst = smallSlots[i];
      dst.sheet.ctx.drawImage(src.sheet.canvas, src.sx, src.sy, src.sw, src.sh, dst.sx, dst.sy, 48, 64);
    }
  }

  _bakePoses(slots, recipe, cw, ch, detail) {
    const rigScale = ch / 192;
    let idx = 0;
    for (let p = 0; p < POSES.length; p++) {
      for (let r = 0; r < 2; r++) {
        const slot = slots[idx++];
        const ctx = slot.sheet.ctx;
        ctx.save();
        ctx.translate(slot.sx + cw * 0.5, slot.sy + ch * 0.92);
        ctx.scale(rigScale, rigScale);
        drawDollBodyLayer(ctx, recipe, POSES[p], r === 0 ? 'left' : 'right', detail, p & 1);
        ctx.restore();
      }
    }
  }

  _bakeHair(slots, recipe) {
    let idx = 0;
    for (let s = 0; s < 2; s++) {
      for (let r = 0; r < 2; r++) {
        const slot = slots[idx++];
        const ctx = slot.sheet.ctx;
        ctx.save();
        ctx.translate(slot.sx + 48, slot.sy + 50);
        ctx.scale(1.2, 1.2);
        drawDollFrontHairAndGear(ctx, recipe, r === 0 ? 'left' : 'right', s === 0 ? -0.6 : 0.7);
        ctx.restore();
      }
    }
  }

  drawCharacter(ctx, entity, x, y, animTime, sunHoriz, sunHeight, isNight, tier, world = null) {
    if (animTime > this._clockSec) this._clockSec = animTime;
    const needClose = tier === 'close';
    const entry = this.ensureEntry(entity, world, needClose);
    const recipe = entry.recipe;
    const expr = mapCharacterExpression(entity, animTime);
    const rimIdx = sunHoriz <= 0 ? 0 : 1;
    const spec = _computeAnimSpec(entity, animTime);
    const pose = _resolveBakePose(spec.basePose);

    const pIdx = Math.max(0, POSES.indexOf(pose));
    const useClose = needClose && entry.closeBaked;
    const useSmall = tier === 'small' && entry.smallSlots;
    const slots = useClose ? entry.closeSlots : useSmall ? entry.smallSlots : entry.midSlots;
    const slot = slots[pIdx * 2 + rimIdx];
    const cw = useClose ? 192 : useSmall ? 48 : 96;
    const ch = useClose ? 256 : useSmall ? 64 : 128;

    const worldScale = (58 / 192) * (entity.sizeScale || 1);
    const dw = cw * (worldScale / (ch / 192));
    const dh = ch * (worldScale / (ch / 192));

    let fKey = expr.expression;
    if (expr.blinking) fKey = 'blink';
    else if (fKey === 'talking' && expr.talkingFrame === 1) fKey = 'talking1';
    const fSlot = entry.faces[fKey] || entry.faces.neutral;
    const hairSway = ((animTime * 2.2 + (entity.id || 1) * 0.4) | 0) & 1;
    const hSlot = entry.hairSlots[hairSway * 2 + rimIdx];

    const rx = (x + 0.5) | 0;
    const ry = ((y + spec.hopY * worldScale) + 0.5) | 0;
    const layout = getPoseLayout(recipe, pose);
    const facingFlip = (entity.facing || 1) < 0;
    const hasExtraTransform = facingFlip || spec.rollAngle || spec.tilt || spec.squashX !== 1 || spec.squashY !== 1 || layout.sleeping || spec.prone || spec.headTilt;

    if (!hasExtraTransform) {
      // Fast zero-save/restore path for standard facing-right idle/walk characters
      ctx.drawImage(slot.sheet.canvas, slot.sx, slot.sy, slot.sw, slot.sh, (rx - dw * 0.5) | 0, (ry - dh * 0.92) | 0, dw | 0, dh | 0);
      const hy = ry + layout.headY * worldScale;
      ctx.drawImage(fSlot.sheet.canvas, fSlot.sx, fSlot.sy, fSlot.sw, fSlot.sh, (rx - (32 / 1.2) * worldScale) | 0, (hy - (26 / 1.2) * worldScale) | 0, ((64 / 1.2) * worldScale) | 0, ((48 / 1.2) * worldScale) | 0);
      ctx.drawImage(hSlot.sheet.canvas, hSlot.sx, hSlot.sy, hSlot.sw, hSlot.sh, (rx - (48 / 1.2) * worldScale) | 0, (hy - (50 / 1.2) * worldScale) | 0, ((96 / 1.2) * worldScale) | 0, ((80 / 1.2) * worldScale) | 0);
      return;
    }

    ctx.save();
    ctx.translate(rx, ry);
    if (facingFlip) ctx.scale(-1, 1);
    if (spec.rollAngle) {
      ctx.translate(0, -14);
      ctx.rotate(spec.rollAngle);
      ctx.translate(0, 14);
    } else if (spec.tilt) {
      ctx.rotate(spec.tilt);
    }
    if (spec.squashX !== 1 || spec.squashY !== 1) {
      ctx.scale(spec.squashX, spec.squashY);
    }

    ctx.drawImage(slot.sheet.canvas, slot.sx, slot.sy, slot.sw, slot.sh, -dw * 0.5, -dh * 0.92, dw, dh);

    ctx.scale(worldScale, worldScale);
    _drawActionPropAndVfx(ctx, spec, recipe, layout.headY);

    if (layout.sleeping || spec.prone) {
      ctx.translate(0, -14);
      ctx.rotate(-Math.PI * 0.46);
      ctx.translate(0, 42);
    }
    ctx.translate(0, layout.headY);
    if (spec.headTilt) ctx.rotate(spec.headTilt);

    ctx.drawImage(fSlot.sheet.canvas, fSlot.sx, fSlot.sy, fSlot.sw, fSlot.sh, -(32 / 1.2), -(26 / 1.2), 64 / 1.2, 48 / 1.2);
    ctx.drawImage(hSlot.sheet.canvas, hSlot.sx, hSlot.sy, hSlot.sw, hSlot.sh, -(48 / 1.2), -(50 / 1.2), 96 / 1.2, 80 / 1.2);

    // Night warm rim accent when near lights
    if (isNight && needClose) {
      ctx.strokeStyle = 'rgba(255, 224, 150, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, recipe.proportions.headR * 1.1, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }

    ctx.restore();
  }

  ensureMonster(kind) {
    const k = kind || 'Goblin';
    const hit = this.monsterCache.get(k);
    if (hit) return hit;
    const def = MONSTERS[k] || MONSTERS.Goblin;
    const slots = this.monsterAtlas.allocate(4);
    let idx = 0;
    for (let f = 0; f < 2; f++) {
      for (let r = 0; r < 2; r++) {
        const s = slots[idx++];
        const ctx = s.sheet.ctx;
        ctx.save();
        ctx.translate(s.sx + 64, s.sy + 112);
        ctx.scale(0.82, 0.82);
        drawHighDetailMonster(ctx, k, def, f, r === 0 ? 'left' : 'right');
        ctx.restore();
      }
    }
    this.monsterCache.set(k, slots);
    return slots;
  }

  drawMonster(ctx, m, x, y, animTime, sunHoriz) {
    const slots = this.ensureMonster(m.kind);
    const frame = ((animTime * (m.flying ? 6 : 4) + m.id) | 0) & 1;
    const rim = sunHoriz <= 0 ? 0 : 1;
    const slot = slots[frame * 2 + rim];
    const scale = m.boss ? 0.72 : 0.45;
    const dw = 128 * scale;
    const dh = 128 * scale;

    const slimeHop = m.kind === 'Slime' ? -Math.abs(Math.sin(m.hopPhase || animTime * 5)) * 7 : 0;
    const diveOff = m.diveTimer > 0 ? 11 : 0;
    const flyLift = m.flying ? (-22 + diveOff - Math.sin(animTime * 4 + m.id) * 4) : slimeHop;

    if (this.contactShadow) {
      ctx.save();
      ctx.globalAlpha = m.flying ? 0.28 : 0.35;
      const sw = m.boss ? 44 : m.flying ? 32 : 24;
      ctx.drawImage(this.contactShadow, x - sw * 0.5, y - 5, sw, sw * 0.48);
      ctx.restore();
    }

    // Telegraph crimson ring on ground before attack lands!
    if (m.telegraphTimer > 0) {
      const pulse = 1 + Math.sin(animTime * 28) * 0.14;
      ctx.save();
      ctx.strokeStyle = '#ef4444';
      ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(x, y, 19 * pulse, 8 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(x, y + flyLift);
    if ((m.facing || 1) < 0) ctx.scale(-1, 1);
    if (m.hitFlash > 0) ctx.globalAlpha = 0.68;
    if (m.telegraphTimer > 0) ctx.scale(1.08, 0.94);
    ctx.drawImage(slot.sheet.canvas, slot.sx, slot.sy, slot.sw, slot.sh, -dw * 0.5, -dh * (112 / 128), dw, dh);
    ctx.restore();

    // Red "!" telegraph warning marker above monster head
    if (m.telegraphTimer > 0) {
      ctx.save();
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y + flyLift - 38, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', x, y + flyLift - 37.5);
      ctx.restore();
    }
  }

  // Render a true-size 1:1 preview of the baked MID (96x128) or CLOSE (192x256) atlas frame + face + hair
  drawBakedSpritePreview(ctx, entity, cw, ch, animTime = 0, sunHoriz = -0.35, tier = 'mid', world = null) {
    if (animTime > this._clockSec) this._clockSec = animTime;
    const needClose = tier === 'close';
    const entry = this.ensureEntry(entity, world, needClose);
    const recipe = entry.recipe;
    const expr = mapCharacterExpression(entity, animTime);
    const rimIdx = sunHoriz <= 0 ? 0 : 1;
    const spec = _computeAnimSpec(entity, animTime);
    const pose = _resolveBakePose(spec.basePose);

    const pIdx = Math.max(0, POSES.indexOf(pose));
    const slots = needClose && entry.closeBaked ? entry.closeSlots : entry.midSlots;
    const slot = slots[pIdx * 2 + rimIdx];
    const rigScale = ch / 192;

    let fKey = expr.expression;
    if (expr.blinking) fKey = 'blink';
    else if (fKey === 'talking' && expr.talkingFrame === 1) fKey = 'talking1';
    const fSlot = entry.faces[fKey] || entry.faces.neutral;
    const hairSway = ((animTime * 2.2 + (entity.id || 1) * 0.4) | 0) & 1;
    const hSlot = entry.hairSlots[hairSway * 2 + rimIdx];

    ctx.drawImage(slot.sheet.canvas, slot.sx, slot.sy, slot.sw, slot.sh, 0, 0, cw, ch);

    const layout = getPoseLayout(recipe, pose);
    ctx.save();
    ctx.translate(cw * 0.5, ch * 0.92);
    ctx.scale(rigScale, rigScale);
    if (layout.sleeping || spec.prone) {
      ctx.translate(0, -14);
      ctx.rotate(-Math.PI * 0.46);
      ctx.translate(0, 42);
    }
    ctx.translate(0, layout.headY);
    ctx.drawImage(fSlot.sheet.canvas, fSlot.sx, fSlot.sy, fSlot.sw, fSlot.sh, -(32 / 1.2), -(26 / 1.2), 64 / 1.2, 48 / 1.2);
    ctx.drawImage(hSlot.sheet.canvas, hSlot.sx, hSlot.sy, hSlot.sw, hSlot.sh, -(48 / 1.2), -(50 / 1.2), 96 / 1.2, 80 / 1.2);
    ctx.restore();
  }

  getMemoryReport() {
    const toMB = (b) => +(b / (1024 * 1024)).toFixed(2);
    let portraitBytes = 0;
    for (const p of this.portraitCache.values()) portraitBytes += p.bytes || 0;
    const smallBytes = this.smallAtlas.memoryBytes;
    const closeBytes = this.closeAtlas.memoryBytes;
    const midBytes = this.midAtlas.memoryBytes;
    const hairBytes = this.hairAtlas.memoryBytes;
    const faceBytes = this.faceAtlas.memoryBytes;
    const monsterBytes = this.monsterAtlas.memoryBytes;
    const atlasBytes = hairBytes + faceBytes + monsterBytes + smallBytes;
    const totalBytes = portraitBytes + closeBytes + midBytes + atlasBytes;
    return {
      portraitsMB: toMB(portraitBytes),
      closeMB: toMB(closeBytes),
      midMB: toMB(midBytes),
      atlasMB: toMB(atlasBytes),
      hairMB: toMB(hairBytes),
      faceMB: toMB(faceBytes),
      monsterMB: toMB(monsterBytes),
      totalMB: toMB(totalBytes),
      cachedVariants: this.cache.size,
      closeVariants: this.closeLru.size,
      portraitCount: this.portraitCache.size
    };
  }

  getBakedMemoryMB() {
    return this.getMemoryReport().totalMB;
  }
}
