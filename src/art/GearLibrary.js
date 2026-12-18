// GearLibrary: Cel-shaded weapons, armor pieces, headgear, pouches/belts, and props

import { shadeMaterial } from './ArtBible.js';

export const GEAR_DEFS = {
  sword: { name: 'Adventurer Blade', kind: 'weapon' },
  greataxe: { name: 'Engraved Greataxe', kind: 'weapon' },
  warhammer: { name: 'Runic Warhammer', kind: 'weapon' },
  staff: { name: 'Starlight Staff', kind: 'weapon' },
  longbow: { name: 'Elven Longbow', kind: 'weapon' },
  rapier: { name: 'Silver Rapier', kind: 'weapon' },
  halberd: { name: 'Obsidian Halberd', kind: 'weapon' },
  dagger: { name: 'Twin Dagger', kind: 'weapon' },
  club: { name: 'Crude Club', kind: 'weapon' },
  pickaxe: { name: 'Miner Pickaxe', kind: 'weapon' }
};

export function drawBackWeapon(ctx, recipe, torsoTop, w) {
  if (!recipe.weapon) return;
  const wp = recipe.weapon;
  ctx.save();
  if (wp === 'sword' || wp === 'greataxe' || wp === 'halberd') {
    const bladeC = shadeMaterial(wp === 'halberd' ? '#2c2533' : '#c4cdd9', true);
    const trimC = shadeMaterial(wp === 'halberd' ? '#e0b44c' : '#85583a');
    ctx.translate(0, torsoTop + 6);
    ctx.rotate(wp === 'halberd' ? -0.42 : 0.45);
    // Shaft / hilt
    ctx.fillStyle = trimC.base;
    ctx.strokeStyle = trimC.outline;
    ctx.lineWidth = 1.4;
    ctx.fillRect(-1.8, -22, 3.6, 44);
    ctx.strokeRect(-1.8, -22, 3.6, 44);

    if (wp === 'greataxe') {
      ctx.fillStyle = bladeC.base;
      ctx.strokeStyle = bladeC.outline;
      ctx.beginPath();
      ctx.moveTo(1.5, -20);
      ctx.quadraticCurveTo(13, -24, 11, -10);
      ctx.lineTo(1.5, -13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (wp === 'halberd') {
      ctx.fillStyle = bladeC.base;
      ctx.strokeStyle = trimC.base;
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(6, -18);
      ctx.lineTo(-6, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = trimC.base;
      ctx.beginPath();
      ctx.moveTo(2, -22);
      ctx.quadraticCurveTo(14, -20, 9, -10);
      ctx.lineTo(2, -14);
      ctx.closePath();
      ctx.fill();
    } else {
      // Sword crossguard & pommel rising over shoulder
      ctx.fillStyle = '#e0b44c';
      ctx.fillRect(-5, -14, 10, 2.8);
      ctx.fillStyle = bladeC.specular;
      ctx.beginPath();
      ctx.arc(0, -22, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (wp === 'longbow') {
    const wood = shadeMaterial('#9e6b43');
    ctx.strokeStyle = wood.base;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(w * 0.1, torsoTop + 12, 16, -1.1, 1.1);
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(w * 0.1 + Math.cos(-1.1) * 16, torsoTop + 12 + Math.sin(-1.1) * 16);
    ctx.lineTo(w * 0.1 + Math.cos(1.1) * 16, torsoTop + 12 + Math.sin(1.1) * 16);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawArmorAndBelts(ctx, recipe, torsoTop, w, h) {
  const metal = shadeMaterial(
    recipe.armorPieces.includes('rusty_pauldron') ? '#7c4c3c' : recipe.isDemonKing ? '#3a3442' : '#b8c4d4',
    true
  );
  const leather = shadeMaterial('#6e4830');
  const gold = shadeMaterial(recipe.outfitColors.accent, true);

  // Armor pauldrons
  if (recipe.armorPieces.includes('plate_pauldron') || recipe.armorPieces.includes('spiked_pauldron') || recipe.armorPieces.includes('rusty_pauldron')) {
    const oneSide = recipe.species === 'Orc';
    const sides = oneSide ? [-1] : [-1, 1];
    sides.forEach((s) => {
      ctx.fillStyle = metal.base;
      ctx.strokeStyle = metal.outline;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(s * (w * 0.48), torsoTop + 4, 6.2, 4.4, s * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Specular glint
      ctx.fillStyle = metal.specular;
      ctx.beginPath();
      ctx.ellipse(s * (w * 0.48) - 1.5, torsoTop + 2.5, 2.5, 1.2, 0, 0, Math.PI * 2);
      ctx.fill();

      if (recipe.armorPieces.includes('spiked_pauldron') || recipe.armorPieces.includes('rusty_pauldron')) {
        ctx.fillStyle = metal.coolShadow;
        ctx.beginPath();
        ctx.moveTo(s * (w * 0.56), torsoTop + 1);
        ctx.lineTo(s * (w * 0.72), torsoTop - 6);
        ctx.lineTo(s * (w * 0.44), torsoTop - 1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    });
  }

  // Segmented chest armor / leather straps
  if (recipe.armorPieces.includes('segmented_plate') || recipe.armorPieces.includes('chest_plate')) {
    ctx.fillStyle = metal.base;
    ctx.strokeStyle = metal.outline;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(-w * 0.34, torsoTop + 5, w * 0.68, h * 0.48, 3);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = gold.base;
    ctx.beginPath();
    ctx.moveTo(-w * 0.28, torsoTop + 11);
    ctx.lineTo(w * 0.28, torsoTop + 11);
    ctx.stroke();
  } else if (recipe.species === 'Orc') {
    // Diagonal leather strap over muscular chest
    ctx.strokeStyle = leather.outline;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-w * 0.38, torsoTop + 2);
    ctx.lineTo(w * 0.38, torsoTop + h - 4);
    ctx.stroke();
    ctx.strokeStyle = leather.base;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  // Belts & Pouches
  ctx.fillStyle = leather.base;
  ctx.strokeStyle = leather.outline;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(-w * 0.48, torsoTop + h - 7, w * 0.96, 4.5, 1.5);
  ctx.fill();
  ctx.stroke();

  // Brass belt buckle
  ctx.fillStyle = gold.base;
  ctx.fillRect(-2.5, torsoTop + h - 7.3, 5, 5);

  if (recipe.accessories.includes('pouches') || recipe.accessories.includes('tool_belt')) {
    [-w * 0.32, w * 0.22].forEach((px) => {
      ctx.fillStyle = leather.warmHighlight;
      ctx.strokeStyle = leather.outline;
      ctx.fillRect(px, torsoTop + h - 4, 5, 5.5);
      ctx.strokeRect(px, torsoTop + h - 4, 5, 5.5);
    });
  }

  // Fang necklace for Orc
  if (recipe.accessories.includes('fang_necklace')) {
    ctx.fillStyle = '#fefce8';
    ctx.strokeStyle = leather.outline;
    ctx.lineWidth = 1;
    [-4, 0, 4].forEach((fx) => {
      ctx.beginPath();
      ctx.moveTo(fx - 1.5, torsoTop + 2);
      ctx.lineTo(fx, torsoTop + 7);
      ctx.lineTo(fx + 1.5, torsoTop + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
  }

  // Pearl jewelry for Merfolk
  if (recipe.accessories.includes('pearl_jewelry')) {
    ctx.fillStyle = '#fff5e6';
    [-4, 0, 4].forEach((px) => {
      ctx.beginPath();
      ctx.arc(px, torsoTop + 3, 1.8, 0, Math.PI * 2);
      ctx.fill();
    });
  }
}

export function drawHeadgear(ctx, recipe, headR) {
  const hg = recipe.headgear;
  if (!hg) return;
  const gold = shadeMaterial(recipe.outfitColors.accent, true);

  if (hg === 'aviator_cap') {
    const cap = shadeMaterial('#7a5134');
    ctx.fillStyle = cap.base;
    ctx.strokeStyle = cap.outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -2, headR + 1.8, Math.PI * 0.96, Math.PI * 2.04);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Brass goggles perched on aviator cap
    ctx.fillStyle = '#7dd3fc';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.5;
    [-5.5, 5.5].forEach((gx) => {
      ctx.beginPath();
      ctx.arc(gx, -headR * 0.55, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  } else if (hg === 'goggles') {
    ctx.fillStyle = '#6b4228';
    ctx.fillRect(-headR, -headR * 0.72, headR * 2, 3.5);
    ctx.fillStyle = '#7dd3fc';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.4;
    [-5.2, 5.2].forEach((gx) => {
      ctx.beginPath();
      ctx.arc(gx, -headR * 0.62, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  } else if (hg === 'iron_helm' || hg === 'rusty_helm') {
    const hm = shadeMaterial(hg === 'rusty_helm' ? '#6e493d' : '#94a3b8', true);
    ctx.fillStyle = hm.base;
    ctx.strokeStyle = hm.outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -2, headR + 1.5, Math.PI, 0);
    ctx.lineTo(headR + 1, 2);
    ctx.lineTo(headR * 0.5, -2);
    ctx.lineTo(-headR * 0.5, -2);
    ctx.lineTo(-headR - 1, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (hg === 'circlet') {
    ctx.strokeStyle = gold.base;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -3, headR * 0.9, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    // Green gem
    ctx.fillStyle = '#34d399';
    ctx.strokeStyle = '#065f46';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -headR * 1.05);
    ctx.lineTo(2.8, -headR * 0.85);
    ctx.lineTo(0, -headR * 0.68);
    ctx.lineTo(-2.8, -headR * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (hg === 'crown') {
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-8, -headR * 0.8);
    ctx.lineTo(-10, -headR * 1.45);
    ctx.lineTo(-3, -headR * 1.05);
    ctx.lineTo(0, -headR * 1.55);
    ctx.lineTo(3, -headR * 1.05);
    ctx.lineTo(10, -headR * 1.45);
    ctx.lineTo(8, -headR * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (hg === 'flower') {
    ctx.save();
    ctx.translate(headR * 0.68, -headR * 0.65);
    ctx.fillStyle = '#f472b6';
    ctx.strokeStyle = '#831843';
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI * 0.5);
      ctx.beginPath();
      ctx.ellipse(2.6, 0, 2.4, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, 0, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawHeldProp(ctx, recipe, handX, handY) {
  const prop = recipe.prop;
  if (!prop && !recipe.weapon) return;

  ctx.save();
  ctx.translate(handX, handY);
  if (prop === 'lantern') {
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-3, 0, 6, 8);
    ctx.strokeRect(-3, 0, 6, 8);
  } else if (prop === 'compass') {
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (prop === 'map_tube') {
    ctx.fillStyle = '#f5e6c8';
    ctx.strokeStyle = '#78502b';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-2, -6, 4, 12);
    ctx.strokeRect(-2, -6, 4, 12);
  } else if (prop === 'shield') {
    const sh = shadeMaterial(recipe.outfitColors.primary, true);
    ctx.fillStyle = sh.base;
    ctx.strokeStyle = sh.outline;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-6, -7);
    ctx.lineTo(6, -7);
    ctx.lineTo(5, 3);
    ctx.lineTo(0, 8);
    ctx.lineTo(-5, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (recipe.weapon === 'staff') {
    ctx.strokeStyle = '#6b4226';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(2, -24);
    ctx.stroke();
    ctx.fillStyle = '#7dd3fc';
    ctx.strokeStyle = '#0369a1';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(2, -26, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (recipe.weapon === 'club' || recipe.weapon === 'warhammer' || recipe.weapon === 'pickaxe') {
    ctx.strokeStyle = '#5c3c22';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(4, -14);
    ctx.stroke();
    ctx.fillStyle = recipe.weapon === 'club' ? '#78502b' : '#94a3b8';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.2;
    ctx.fillRect(0, -18, 9, 6);
    ctx.strokeRect(0, -18, 9, 6);
  }
  ctx.restore();
}
