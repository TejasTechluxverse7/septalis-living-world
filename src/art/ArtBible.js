// ArtBible: Global Shading Math, Proportion Rules, Species Palettes, Grain Texture, and ArtProvider Interface

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

export function parseHex(hex) {
  const clean = (hex || '#888888').replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbStr(r, g, b, a = 1) {
  if (a < 0.999) return `rgba(${clampByte(r)},${clampByte(g)},${clampByte(b)},${a.toFixed(2)})`;
  return `rgb(${clampByte(r)},${clampByte(g)},${clampByte(b)})`;
}

const _matCache = new Map();

// Base + Cool Indigo/Blue Shadow + Warm Highlight + Metal Specular + 45%-Darkened Brown/Indigo Outline
export function shadeMaterial(hex, isMetal = false) {
  const key = hex + (isMetal ? '_m' : '');
  const hit = _matCache.get(key);
  if (hit) return hit;

  const [r, g, b] = parseHex(hex);
  const coolShadow = rgbStr(r * 0.67, g * 0.69, Math.min(255, b * 0.87 + 18));
  const coolShadowSoft = rgbStr(r * 0.72, g * 0.74, Math.min(255, b * 0.88 + 14), 0.45);
  const deepShadow = rgbStr(r * 0.50, g * 0.51, Math.min(255, b * 0.74 + 20));
  const warmHighlight = rgbStr(r * 1.14 + 18, g * 1.10 + 14, b * 0.98 + 6);
  const warmHighlightSoft = rgbStr(r * 1.12 + 16, g * 1.09 + 12, b * 0.98 + 6, 0.5);
  const specular = isMetal ? '#fffdf0' : rgbStr(r * 1.25 + 26, g * 1.2 + 22, b * 1.06 + 12);
  // Darkened ~45% and shifted toward warm brown/indigo (never pure black)
  const outline = rgbStr(r * 0.44 + 14, g * 0.36 + 8, Math.min(255, b * 0.48 + 18));
  const detailLine = rgbStr(r * 0.54 + 12, g * 0.46 + 8, Math.min(255, b * 0.56 + 14), 0.85);

  const out = {
    base: hex,
    coolShadow,
    coolShadowSoft,
    deepShadow,
    warmHighlight,
    warmHighlightSoft,
    specular,
    outline,
    detailLine
  };
  _matCache.set(key, out);
  return out;
}

// Anatomical Head Proportions (in head-unit multiples, rendered into normalized body canvas)
export const SPECIES_PROPORTIONS = {
  // Semi-realistic anime heights: totalH = 2*headR + torsoH + legH, legH ~ 45% of totalH, headH = totalH / heads
  Human:     { heads: 6.5, headR: 10.5, shoulderW: 36, hipW: 26, torsoH: 54.0, legH: 61.5, heightScale: 1.00 },
  Elf:       { heads: 6.5, headR: 10.5, shoulderW: 33, hipW: 24, torsoH: 53.5, legH: 62.0, heightScale: 1.04 },
  Demihuman: { heads: 6.5, headR: 10.5, shoulderW: 35, hipW: 25, torsoH: 54.0, legH: 61.5, heightScale: 0.99 },
  Demon:     { heads: 6.5, headR: 10.5, shoulderW: 38, hipW: 26, torsoH: 54.0, legH: 61.5, heightScale: 1.03 },
  DemonKing: { heads: 7.0, headR: 10.5, shoulderW: 44, hipW: 30, torsoH: 60.0, legH: 66.0, heightScale: 1.14 },
  Orc:       { heads: 7.5, headR: 10.5, shoulderW: 63, hipW: 40, torsoH: 66.0, legH: 70.5, heightScale: 1.24 }, // shoulders = 3x head width (63 = 3 * 21)
  Goblin:    { heads: 4.0, headR: 12.5, shoulderW: 32, hipW: 25, torsoH: 30.0, legH: 45.0, heightScale: 0.72 },
  Dwarf:     { heads: 4.5, headR: 12.0, shoulderW: 46, hipW: 36, torsoH: 36.0, legH: 48.0, heightScale: 0.80 },
  Fairy:     { heads: 3.5, headR: 12.0, shoulderW: 28, hipW: 22, torsoH: 22.0, legH: 38.0, heightScale: 0.62 },
  Merfolk:   { heads: 6.5, headR: 10.5, shoulderW: 33, hipW: 24, torsoH: 53.5, legH: 62.0, heightScale: 1.00 }
};

export const ART_PALETTES = {
  Human: {
    skins: ['#ffe2c8', '#f5c7a6', '#e0a984', '#b97e58'],
    hairs: ['#6b422d', '#d49444', '#394869', '#a64d42', '#4c3e54', '#c96f38'],
    eyes: ['#457bc4', '#4e8f66', '#8f5f3b', '#63539e', '#3a7d8c'],
    primaries: ['#3b6ea5', '#b84c42', '#4a8559', '#9b6b3b', '#525f8a'],
    secondaries: ['#f3ebd9', '#5a4332', '#3c4559', '#8a5a3a'],
    accents: ['#e8bd58', '#d66858', '#7ac7b8', '#f4ede1']
  },
  Elf: {
    skins: ['#fff1e4', '#fce7d6', '#f4dbc8'],
    hairs: ['#dce8ed', '#edd27e', '#76ba99', '#a8d1bd', '#e8eaf6'],
    eyes: ['#41b596', '#5c9ed6', '#a884d9', '#cca347'],
    primaries: ['#3a8c67', '#ecf4ee', '#5b947f', '#437a76'],
    secondaries: ['#f7f9f5', '#2a664b', '#d9e6dc'],
    accents: ['#e8c464', '#8fe3c2', '#a8e6cf']
  },
  Orc: {
    skins: ['#76a156', '#628a46', '#7b8a7d', '#587846'],
    hairs: ['#2f2830', '#59332a', '#443e38', '#7a452d'],
    eyes: ['#de7b33', '#cc493f', '#cfa63a', '#7aa64d'],
    primaries: ['#754f38', '#54433d', '#874334', '#5c6642'],
    secondaries: ['#9c7553', '#423630', '#705846'],
    accents: ['#d99b4e', '#e3d5be', '#b8533b']
  },
  Goblin: {
    skins: ['#80a848', '#98bd52', '#6e9442', '#8fa85b'],
    hairs: ['#3b322c', '#5c4132', '#4c5438', '#734b30'],
    eyes: ['#ebb038', '#d97834', '#94c445', '#cc4b3e'],
    primaries: ['#785032', '#8c5d3a', '#634832', '#525e3c'],
    secondaries: ['#a67953', '#523b2a', '#c9a46d'],
    accents: ['#e0a13a', '#70c4b4', '#c7483c']
  },
  Demihuman: {
    skins: ['#f8d4b4', '#ebc09b', '#dca87c'],
    hairs: ['#cf6e3a', '#6e798c', '#e6c28a', '#7a5238', '#f2e8d5', '#4c3e44'],
    eyes: ['#e09438', '#53a37b', '#5b94d1', '#c75867'],
    primaries: ['#8c5f3b', '#557d4d', '#ba743c', '#705b47'],
    secondaries: ['#e8d9be', '#4f4034', '#966b46'],
    accents: ['#f0c25e', '#f5e9d3', '#e0844f']
  },
  Fairy: {
    skins: ['#fff0f6', '#fce8f2', '#f7e4f8'],
    hairs: ['#f299cb', '#82ded0', '#b594f0', '#ffe082', '#9cd4f5'],
    eyes: ['#cf5cb3', '#43c2b8', '#7878ed', '#e082a1'],
    primaries: ['#de6eb6', '#65c4b9', '#997cde', '#f0947f'],
    secondaries: ['#fff2fa', '#c2f7ee', '#f5e6ff'],
    accents: ['#fff3c4', '#b8fff3', '#ffd4ec']
  },
  Dwarf: {
    skins: ['#f0c6a8', '#e0ae8e', '#d69f7e'],
    hairs: ['#b5582d', '#4c4545', '#c78f4c', '#874634', '#adb5bd'],
    eyes: ['#5585bd', '#ba7338', '#529672', '#8a6652'],
    primaries: ['#696469', '#8f4b34', '#48627a', '#785e40'],
    secondaries: ['#4a3c36', '#8a7a6e', '#595559'],
    accents: ['#f09738', '#d9d6ce', '#e6b655']
  },
  Merfolk: {
    skins: ['#d8f0f5', '#c4e4ed', '#e3f4f7'],
    hairs: ['#55bfd4', '#eb849e', '#7893db', '#82e0c2', '#d4a1e3'],
    eyes: ['#2ca3c4', '#e06788', '#4e75db', '#42bf9f'],
    primaries: ['#3896b2', '#de768d', '#4e78c4', '#47b0a1'],
    secondaries: ['#eef9fc', '#2a6f87', '#c2f0eb'],
    accents: ['#fff2db', '#ffd1dc', '#9cf0ff']
  },
  Demon: {
    skins: ['#cfa2a6', '#b88ea3', '#e0bcc0', '#a67b83'],
    hairs: ['#2c2230', '#7a2b40', '#5e4578', '#c4ccd6', '#4a2b32'],
    eyes: ['#db423b', '#de7628', '#bf54de', '#e8b338'],
    primaries: ['#3b2a38', '#5e2736', '#2e293d', '#47302e'],
    secondaries: ['#702836', '#241c24', '#4f4454'],
    accents: ['#ed7242', '#d95275', '#edb351']
  },
  DemonKing: {
    skins: ['#ebe0e4', '#e0d2d8'],
    hairs: ['#1f1b24'],
    eyes: ['#b83b35'],
    primaries: ['#1e1b24'],
    secondaries: ['#692232'],
    accents: ['#e0b44c']
  }
};

let _paperGrainCanvas = null;
export function getPaperGrainCanvas(createCanvasFn) {
  if (_paperGrainCanvas) return _paperGrainCanvas;
  const c = createCanvasFn(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  let s = 54321;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 420; i++) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    const r = 4 + rnd() * 14;
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255, 248, 232, 0.16)' : 'rgba(38, 42, 74, 0.16)';
    for (let ox = -256; ox <= 256; ox += 256) {
      for (let oy = -256; oy <= 256; oy += 256) {
        ctx.beginPath();
        ctx.ellipse(x + ox, y + oy, r, r * 0.55, rnd() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  _paperGrainCanvas = c;
  return c;
}

// Abstract ArtProvider interface shared by ProceduralArt (PaperDoll) and SpriteSheetArt
export class ArtProvider {
  drawCharacter(ctx, entity, x, y, animTime, sunHoriz, sunHeight, isNight, tier) {
    throw new Error('ArtProvider.drawCharacter not implemented');
  }
  drawMonster(ctx, monster, x, y, animTime, sunHoriz, isNight) {
    throw new Error('ArtProvider.drawMonster not implemented');
  }
  drawPortrait(ctx, entity, animTime, size, options) {
    throw new Error('ArtProvider.drawPortrait not implemented');
  }
}
