// Semi-Realistic Anime FaceRig: 3-Tone Iris Eyes, 14 Expressions + 8 Demon King Expressions, Blink & Eye Tracking

import { shadeMaterial } from './ArtBible.js';

export const EXPRESSIONS = [
  'neutral', 'smile', 'grin', 'laugh', 'smirk',
  'sad', 'worried', 'scared', 'angry', 'surprised',
  'sleeping', 'talking', 'determined', 'embarrassed'
];

export const DEMON_KING_EXPRESSIONS = [
  'calm', 'smirk', 'amused', 'cold', 'enraged', 'wounded', 'thoughtful', 'tragic'
];

// Map Demon King's 8 nuanced expressions into FaceRig primitives
function resolveDemonKingExpr(expr) {
  switch (expr) {
    case 'calm': return 'neutral';
    case 'amused': return 'grin';
    case 'cold': return 'determined';
    case 'enraged': return 'angry';
    case 'wounded': return 'scared';
    case 'thoughtful': return 'worried';
    case 'tragic': return 'sad';
    default: return expr || 'smirk';
  }
}

// Map Character mood/state/goal/thought/species into expression + blink + talking frame
export function mapCharacterExpression(entity, animTime = 0) {
  if (entity.forcedExpression) {
    return {
      expression: entity.forcedExpression,
      blinking: false,
      talkingFrame: ((animTime * 6) | 0) & 1,
      lookX: entity.facing ? entity.facing * 0.25 : 0
    };
  }

  let expression = 'neutral';
  const mood = entity.mood || 'Content';
  const goal = entity.goal || 'Wander';
  const state = entity.state || 'Idle';
  const icon = entity.encounterIcon;
  const sp = entity.species;

  if (entity.isDemonKing || entity.kind === 'DemonGeneral') {
    expression = state === 'Fleeing' ? 'wounded' : goal === 'Raid' || goal === 'Confront' ? 'enraged' : 'smirk';
  } else if ((goal === 'Rest' && state === 'Doing') || icon === 'zzz') {
    expression = 'sleeping';
  } else if (state === 'Fleeing' || mood === 'Frightened' || icon === 'alert') {
    expression = 'scared';
  } else if (goal === 'Confront' || goal === 'Raid' || mood === 'Fierce' || icon === 'clash') {
    expression = entity.alignment === 'harmful' && sp === 'Goblin' ? 'grin' : 'angry';
  } else if (icon === 'chat' || (goal === 'Socialize' && state === 'Doing')) {
    expression = 'talking';
  } else if (mood === 'Joyful' || goal === 'Festival' || icon === 'heart') {
    expression = sp === 'Goblin' ? 'grin' : 'laugh';
  } else if (mood === 'Inspired') {
    expression = goal === 'Explore' ? 'surprised' : 'determined';
  } else if (mood === 'Exhausted' || mood === 'Lonely') {
    expression = 'sad';
  } else if (mood === 'Tired' || mood === 'Restless') {
    expression = 'worried';
  } else if (sp === 'Goblin' && entity.alignment === 'peaceful') {
    expression = 'grin';
  } else if (sp === 'Fairy' || sp === 'Demihuman') {
    expression = 'smile';
  } else if (sp === 'Elf') {
    expression = 'neutral';
  } else if (sp === 'Orc' && entity.alignment === 'peaceful') {
    expression = 'smirk';
  }

  // Random 3-6s blink period per character, 120 ms closed
  const id = entity.id || 1;
  const blinkPeriod = 3.1 + ((id * 17) % 29) * 0.1;
  const blinkPhase = (animTime + id * 0.73) % blinkPeriod;
  const noBlink = expression === 'sleeping' || expression === 'laugh';
  const blinking = !noBlink && blinkPhase < 0.12;

  return {
    expression,
    blinking,
    talkingFrame: ((animTime * 6) | 0) & 1,
    lookX: entity.isMoving ? (entity.facing || 1) * 0.55 : 0
  };
}

// Draw face centered in normalized head space (head radius ~13.4)
export function drawAnimeFace(ctx, recipe, exprState, headR = 13.4, detail = 'high') {
  const skinC = shadeMaterial(recipe.skinTone);
  const eyeC = shadeMaterial(recipe.eyeColor);
  const sp = recipe.species;
  const isDemon = sp === 'Demon' || sp === 'DemonKing';
  const isGoblin = sp === 'Goblin';
  const isOrc = sp === 'Orc';
  const isSpecial = Boolean(recipe.isDemonKing || recipe.roleBadge?.rank === 'S' || recipe.roleBadge?.rank === 'A');

  const rawExpr = recipe.isDemonKing ? resolveDemonKingExpr(exprState.expression) : exprState.expression;
  const expr = rawExpr || 'neutral';
  const blink = Boolean(exprState.blinking);
  const talkFrame = exprState.talkingFrame || 0;
  const lookShift = (exprState.lookX || 0) * 0.9;

  const faceW = headR * 1.9;
  const eyeW = faceW * 0.19; // ~18-19% face width
  const eyeH = sp === 'Fairy' || isGoblin ? eyeW * 1.18 : eyeW * 0.92;
  const eyeDX = headR * 0.42;
  const eyeY = -headR * 0.04;

  ctx.save();

  // Optional cheek marks: Merfolk scales, Dwarf soot smudges, Goblin/Orc war paint, Anime blush
  if (sp === 'Merfolk' && detail === 'high') {
    ctx.fillStyle = 'rgba(125, 249, 255, 0.55)';
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      ctx.arc(s * headR * 0.62, headR * 0.24, 0.9, 0, Math.PI * 2);
      ctx.arc(s * headR * 0.72, headR * 0.30, 0.8, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (sp === 'Dwarf' && detail === 'high') {
    ctx.fillStyle = 'rgba(55, 48, 46, 0.26)';
    ctx.beginPath();
    ctx.ellipse(headR * 0.48, headR * 0.25, 2.8, 1.4, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  if (recipe.scarsPaint === 'war_paint' || recipe.scarsPaint === 'tribal') {
    ctx.strokeStyle = recipe.scarsPaint === 'war_paint' ? '#b91c1c' : '#cbd5e1';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-headR * 0.66, headR * 0.18);
    ctx.lineTo(-headR * 0.36, headR * 0.28);
    ctx.moveTo(headR * 0.66, headR * 0.18);
    ctx.lineTo(headR * 0.36, headR * 0.28);
    ctx.stroke();
  }

  // Blush (stronger when embarrassed / smile / laugh)
  if (expr === 'embarrassed' || expr === 'smile' || expr === 'laugh' || detail === 'high') {
    ctx.fillStyle = expr === 'embarrassed' ? 'rgba(244, 98, 120, 0.52)' : 'rgba(244, 130, 140, 0.32)';
    ctx.beginPath();
    ctx.ellipse(-headR * 0.52, headR * 0.24, 2.7, 1.3, 0, 0, Math.PI * 2);
    ctx.ellipse(headR * 0.52, headR * 0.24, 2.7, 1.3, 0, 0, Math.PI * 2);
    ctx.fill();

    if (expr === 'embarrassed') {
      ctx.strokeStyle = 'rgba(225, 29, 72, 0.72)';
      ctx.lineWidth = 0.85;
      [-1, 1].forEach((s) => {
        for (let l = -1; l <= 1; l++) {
          ctx.beginPath();
          ctx.moveTo(s * headR * 0.52 + l * 1.4, headR * 0.18);
          ctx.lineTo(s * headR * 0.52 + l * 1.4 - 0.8, headR * 0.30);
          ctx.stroke();
        }
      });
    }
  }

  // EYES
  if (blink || expr === 'sleeping') {
    ctx.strokeStyle = skinC.outline;
    ctx.lineWidth = 1.65;
    ctx.lineCap = 'round';
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      ctx.moveTo(s * eyeDX - eyeW * 0.55, eyeY + 0.5);
      ctx.quadraticCurveTo(s * eyeDX, eyeY + 2.2, s * eyeDX + eyeW * 0.55, eyeY + 0.5);
      ctx.stroke();
    });
  } else if (expr === 'laugh') {
    ctx.strokeStyle = skinC.outline;
    ctx.lineWidth = 1.75;
    ctx.lineCap = 'round';
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      ctx.moveTo(s * eyeDX - eyeW * 0.55, eyeY + 1.2);
      ctx.quadraticCurveTo(s * eyeDX, eyeY - 2.6, s * eyeDX + eyeW * 0.55, eyeY + 1.2);
      ctx.stroke();
    });
  } else {
    [-1, 1].forEach((s) => {
      const ex = s * eyeDX;
      ctx.save();
      ctx.translate(ex, eyeY);
      ctx.rotate(s * (expr === 'angry' || expr === 'determined' ? 0.12 : -0.05));

      const rx = eyeW * 0.54;
      const ry = eyeH * (expr === 'determined' || expr === 'smirk' ? 0.48 : 0.58);

      // Sclera
      ctx.fillStyle = '#fffef9';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Iris (3 stacked tones: dark top, mid base, light bottom + glint band)
      const irScale = expr === 'scared' ? 0.62 : expr === 'surprised' ? 0.78 : 1.0;
      const irx = rx * 0.72 * irScale;
      const iry = ry * 0.86 * irScale;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(lookShift, 0.2, irx, iry, 0, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = eyeC.base;
      ctx.fillRect(lookShift - irx, -iry, irx * 2, iry * 2);
      ctx.fillStyle = eyeC.deepShadow; // top dark iris tone
      ctx.fillRect(lookShift - irx, -iry, irx * 2, iry * 0.85);
      ctx.fillStyle = eyeC.warmHighlight; // bottom light iris tone
      ctx.fillRect(lookShift - irx, iry * 0.26, irx * 2, iry * 0.78);
      // Glint band
      ctx.fillStyle = 'rgba(255, 255, 240, 0.45)';
      ctx.fillRect(lookShift - irx, iry * 0.48, irx * 2, iry * 0.25);

      // Black pupil (slit or ringed for Demons)
      ctx.fillStyle = '#14101d';
      ctx.beginPath();
      if (isDemon) {
        ctx.ellipse(lookShift, 0.2, irx * 0.34, iry * 0.76, 0, 0, Math.PI * 2);
      } else {
        ctx.arc(lookShift, 0.2, irx * 0.46, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();

      // Large upper-left white highlight + small lower-right white highlight
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(lookShift - rx * 0.28, -ry * 0.34, Math.max(0.9, rx * 0.32), 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(lookShift + rx * 0.26, ry * 0.36, Math.max(0.55, rx * 0.16), 0, Math.PI * 2);
      ctx.fill();

      // Special star/ring sparkle for Demon King & Rank A/S heroes
      if (isSpecial && detail === 'high') {
        ctx.strokeStyle = 'rgba(255, 245, 200, 0.75)';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.arc(lookShift, 0.2, irx * 0.65, 0.4, 2.5);
        ctx.stroke();
      }

      // Thick upper eyelid with lash flick + thin lower lid
      ctx.strokeStyle = skinC.outline;
      ctx.lineWidth = 1.75;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-rx * 1.05, -ry * 0.15);
      ctx.quadraticCurveTo(0, -ry * 1.25, rx * 1.05, -ry * 0.2);
      ctx.lineTo(s > 0 ? rx * 1.32 : rx * 1.05, s > 0 ? -ry * 0.55 : -ry * 0.2);
      if (s < 0) {
        ctx.moveTo(-rx * 1.05, -ry * 0.15);
        ctx.lineTo(-rx * 1.32, -ry * 0.55);
      }
      ctx.stroke();

      ctx.lineWidth = 0.7;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(-rx * 0.7, ry * 0.92);
      ctx.quadraticCurveTo(0, ry * 1.12, rx * 0.7, ry * 0.92);
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.restore();
    });
  }

  // Sweat drop when scared or worried
  if (expr === 'scared' || expr === 'worried') {
    ctx.fillStyle = '#bae6fd';
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(headR * 0.78, -headR * 0.52);
    ctx.quadraticCurveTo(headR * 0.98, -headR * 0.22, headR * 0.78, -headR * 0.10);
    ctx.quadraticCurveTo(headR * 0.58, -headR * 0.22, headR * 0.78, -headR * 0.52);
    ctx.fill();
    ctx.stroke();
  }

  // EYEBROWS (separate emotion shapes)
  if (detail !== 'tiny') {
    ctx.strokeStyle = shadeMaterial(recipe.hairColor).outline;
    ctx.lineWidth = isOrc ? 1.85 : 1.25;
    ctx.lineCap = 'round';
    [-1, 1].forEach((s) => {
      const bx = s * eyeDX;
      let y0 = -headR * 0.44;
      let y1 = -headR * 0.44;
      if (expr === 'sad' || expr === 'worried' || expr === 'scared' || expr === 'embarrassed') {
        y0 = s < 0 ? -headR * 0.36 : -headR * 0.52;
        y1 = s < 0 ? -headR * 0.52 : -headR * 0.36;
      } else if (expr === 'angry' || expr === 'determined') {
        y0 = s < 0 ? -headR * 0.54 : -headR * 0.30;
        y1 = s < 0 ? -headR * 0.30 : -headR * 0.54;
      } else if (expr === 'smirk') {
        y0 = s < 0 ? -headR * 0.46 : -headR * 0.36;
        y1 = s < 0 ? -headR * 0.38 : -headR * 0.48;
      } else if (expr === 'surprised') {
        y0 = -headR * 0.58;
        y1 = -headR * 0.58;
      }
      ctx.beginPath();
      ctx.moveTo(bx - eyeW * 0.52, y0);
      ctx.quadraticCurveTo(bx, Math.min(y0, y1) - 1.1, bx + eyeW * 0.52, y1);
      ctx.stroke();
    });
  }

  // NOSE (tiny shadow dash)
  ctx.fillStyle = skinC.coolShadow;
  ctx.beginPath();
  ctx.moveTo(0.4, headR * 0.14);
  ctx.lineTo(-0.7, headR * 0.28);
  ctx.lineTo(0.7, headR * 0.28);
  ctx.closePath();
  ctx.fill();

  // MOUTH + FANGS / TUSKS
  const my = headR * 0.52;
  ctx.strokeStyle = skinC.outline;
  ctx.lineWidth = 1.25;
  ctx.lineCap = 'round';

  if (expr === 'grin' || expr === 'laugh') {
    ctx.fillStyle = expr === 'grin' ? '#fffef5' : '#e06472';
    ctx.beginPath();
    ctx.moveTo(-3.4, my - 0.5);
    ctx.quadraticCurveTo(0, my + 3.8, 3.4, my - 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (isGoblin && expr === 'grin') {
      // Tiny goblin fangs
      ctx.fillStyle = '#fffef5';
      [-2.2, 2.2].forEach((fx) => {
        ctx.beginPath();
        ctx.moveTo(fx - 0.9, my - 0.3);
        ctx.lineTo(fx, my + 1.4);
        ctx.lineTo(fx + 0.9, my - 0.3);
        ctx.fill();
      });
    }
  } else if (expr === 'talking') {
    if (talkFrame === 1) {
      ctx.fillStyle = '#d9626e';
      ctx.beginPath();
      ctx.ellipse(0, my + 0.4, 2.2, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-2.4, my);
      ctx.quadraticCurveTo(0, my + 1.2, 2.4, my);
      ctx.stroke();
    }
  } else if (expr === 'smirk') {
    ctx.beginPath();
    ctx.moveTo(-2.0, my + 0.4);
    ctx.quadraticCurveTo(1.2, my + 1.0, 3.0, my - 0.8);
    ctx.stroke();
  } else if (expr === 'sad' || expr === 'worried' || expr === 'scared') {
    ctx.beginPath();
    ctx.moveTo(-2.4, my + 1.0);
    ctx.quadraticCurveTo(0, my - 0.8, 2.4, my + 1.0);
    ctx.stroke();
  } else if (expr === 'angry') {
    ctx.beginPath();
    ctx.moveTo(-2.8, my + 0.6);
    ctx.lineTo(-0.8, my - 0.3);
    ctx.lineTo(0.8, my + 0.4);
    ctx.lineTo(2.8, my - 0.2);
    ctx.stroke();
  } else if (expr === 'surprised' || expr === 'sleeping') {
    ctx.fillStyle = '#d9717c';
    ctx.beginPath();
    ctx.ellipse(0, my + 0.3, 1.5, 1.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expr === 'smile') {
    ctx.beginPath();
    ctx.moveTo(-2.6, my - 0.2);
    ctx.quadraticCurveTo(0, my + 1.8, 2.6, my - 0.2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-2.0, my);
    ctx.quadraticCurveTo(0, my + 0.8, 2.0, my);
    ctx.stroke();
  }

  // Orc lower tusks
  if (isOrc) {
    ctx.fillStyle = '#fefce8';
    ctx.strokeStyle = skinC.outline;
    ctx.lineWidth = 1.0;
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      ctx.moveTo(s * 3.8, my + 2.2);
      ctx.lineTo(s * 5.6, my - 3.2);
      ctx.lineTo(s * 2.0, my + 1.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
  }

  ctx.restore();
}
