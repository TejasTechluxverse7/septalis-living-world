// WorldArt: Ornate Filigree Sun, Volumetric Cumulus Clouds, Atmospheric Ocean, Mediterranean Architecture & 5 Vistas

import { shadeMaterial } from './ArtBible.js';

// 5 Scenic "Vista" Camera Presets (used by Opening Cinematic, Title Screen & Party Portrait)
export const WORLD_VISTAS = [
  { id: 'concordia_terrace', name: 'Concordia Sea Terrace', x: 3000, y: 2060, zoom: 1.45, desc: 'White marble terraces overlooking central harbor' },
  { id: 'valoria_cliffs', name: 'Valoria Castle Cliffs', x: 1450, y: 3020, zoom: 1.38, desc: 'Golden wheat hills and stone keep above southern waves' },
  { id: 'sylvanis_canopy', name: 'Sylvanis Waterfall Glade', x: 1430, y: 940, zoom: 1.42, desc: 'Luminous Great Tree & cascading silver falls' },
  { id: 'coralcrest_cove', name: 'Coralcrest Lighthouse Cove', x: 3020, y: 3180, zoom: 1.40, desc: 'Turquoise coral lagoon beneath the coastal beacon' },
  { id: 'abyssal_overlook', name: 'Abyssal Storm Overlook', x: 5180, y: 3260, zoom: 1.30, desc: 'Volcanic obsidian spires facing the deep crimson trench' }
];

// Pre-bake Ornate Concentric Sun Filigree Ring once (192x192)
export function bakeOrnateSunFiligree(createCanvasFn) {
  const size = 192;
  const c = createCanvasFn(size, size);
  const ctx = c.getContext('2d');
  const half = size * 0.5;

  ctx.save();
  ctx.translate(half, half);

  // Soft outer golden halo
  const halo = ctx.createRadialGradient(0, 0, 14, 0, 0, half);
  halo.addColorStop(0, 'rgba(255, 252, 224, 0.95)');
  halo.addColorStop(0.28, 'rgba(253, 224, 71, 0.55)');
  halo.addColorStop(0.6, 'rgba(251, 146, 60, 0.18)');
  halo.addColorStop(1, 'rgba(251, 146, 60, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, half, 0, Math.PI * 2);
  ctx.fill();

  // Concentric golden filigree rings
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(254, 240, 138, 0.7)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();

  // 12 ornate swirl filigree arcs between inner & outer rings
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.82)';
  ctx.lineWidth = 1.3;
  for (let i = 0; i < 12; i++) {
    ctx.rotate((Math.PI * 2) / 12);
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.quadraticCurveTo(30, 5, 34, 0);
    ctx.stroke();
    ctx.fillStyle = '#fffef0';
    ctx.beginPath();
    ctx.arc(30, 0, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  return c;
}

// Bake Volumetric Cumulus Cloud (5-7 layered soft blobs, bright top, lilac-grey underside, warm rim)
export function bakeVolumetricCloud(createCanvasFn, seedIdx, mode = 'day') {
  const cw0 = 240 + (seedIdx % 3) * 55;
  const ch0 = 128 + (seedIdx % 2) * 28;
  const scale = 0.7;
  const cw = Math.round(cw0 * scale);
  const ch = Math.round(ch0 * scale);
  const c = createCanvasFn(cw, ch);
  const ctx = c.getContext('2d');

  const topCol = mode === 'dusk' ? '#ffd5be' : mode === 'night' ? '#3d4f78' : '#fffdf9';
  const midCol = mode === 'dusk' ? '#e89ba8' : mode === 'night' ? '#273454' : '#e6eef8';
  const underCol = mode === 'dusk' ? '#9e688a' : mode === 'night' ? '#19223b' : '#b7bed4'; // lilac-grey underside
  const rimCol = mode === 'dusk' ? '#fff0d4' : mode === 'night' ? '#8ea8db' : '#ffffff';

  const count = 5 + (seedIdx % 3); // 5 to 7 blobs
  const blobs = [];
  for (let p = 0; p < count; p++) {
    const frac = p / (count - 1);
    blobs.push({
      x: cw0 * (0.20 + frac * 0.60),
      y: ch0 * (0.52 - Math.sin(frac * Math.PI) * 0.20 + ((p % 2) - 0.5) * 0.06),
      r: 26 + ((seedIdx * 3 + p * 5) % 18)
    });
  }

  ctx.save();
  ctx.scale(scale, scale);
  // Lilac-grey shadowed underside
  ctx.fillStyle = underCol;
  for (const b of blobs) {
    ctx.beginPath();
    ctx.ellipse(b.x + 2, b.y + 8, b.r * 1.15, b.r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Soft mid body
  ctx.fillStyle = midCol;
  for (const b of blobs) {
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 2, b.r * 1.12, b.r * 0.76, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Bright sunlit top crown + warm rim
  ctx.fillStyle = topCol;
  for (const b of blobs) {
    ctx.beginPath();
    ctx.ellipse(b.x - 2, b.y - 4, b.r * 1.04, b.r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = rimCol;
  ctx.lineWidth = 1.8;
  ctx.globalAlpha = 0.65;
  for (let i = 1; i < blobs.length - 1; i++) {
    const b = blobs[i];
    ctx.beginPath();
    ctx.arc(b.x - 2, b.y - 4, b.r * 0.85, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  ctx.restore();
  return c;
}

// Mediterranean-fantasy white stone tower / villa helper for Island.js baking
export function drawMediterraneanVilla(ctx, { w = 36, h = 24, wallHex = '#f7f2e7', roofHex = '#c75a4c', trimHex = '#e2b54f', balcony = true }) {
  const wall = shadeMaterial(wallHex);
  const roof = shadeMaterial(roofHex);
  const trim = shadeMaterial(trimHex);

  ctx.save();
  // Ground shadow
  ctx.fillStyle = 'rgba(20, 24, 52, 0.25)';
  ctx.beginPath();
  ctx.ellipse(3, h * 0.5 + 3, w * 0.64, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // White stone body + cool shadow + 2px silhouette
  ctx.fillStyle = wall.base;
  ctx.strokeStyle = wall.outline;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.roundRect(-w * 0.5, -h * 0.45, w, h, 3);
  ctx.fill();

  ctx.fillStyle = wall.coolShadowSoft;
  ctx.fillRect(w * 0.1, -h * 0.42, w * 0.38, h - 2);
  ctx.strokeRect(-w * 0.5, -h * 0.45, w, h);

  // Terracotta curved tiled roof
  ctx.fillStyle = roof.base;
  ctx.strokeStyle = roof.outline;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-w * 0.64, -h * 0.36);
  ctx.quadraticCurveTo(0, -h * 1.38, w * 0.64, -h * 0.36);
  ctx.quadraticCurveTo(0, -h * 0.20, -w * 0.64, -h * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sunlit edge & tile arcs
  ctx.strokeStyle = roof.warmHighlight;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-w * 0.54, -h * 0.42);
  ctx.quadraticCurveTo(-w * 0.18, -h * 0.98, 0, -h * 1.06);
  ctx.stroke();

  ctx.strokeStyle = roof.coolShadow;
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(-w * 0.38, -h * 0.60);
  ctx.quadraticCurveTo(0, -h * 0.48, w * 0.38, -h * 0.60);
  ctx.stroke();

  // Balustrade terrace & creeping vines
  if (balcony) {
    ctx.fillStyle = wall.warmHighlight;
    ctx.strokeStyle = wall.outline;
    ctx.lineWidth = 1.2;
    ctx.fillRect(-w * 0.56, h * 0.35, w * 1.12, 5);
    ctx.strokeRect(-w * 0.56, h * 0.35, w * 1.12, 5);
  }
  ctx.strokeStyle = '#4d8c45';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-w * 0.42, -h * 0.28);
  ctx.quadraticCurveTo(-w * 0.35, 0, -w * 0.44, h * 0.35);
  ctx.stroke();

  // Round arched glowing windows + flower boxes
  [-w * 0.26, w * 0.26].forEach((wx) => {
    ctx.fillStyle = '#fde68a';
    ctx.strokeStyle = wall.outline;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(wx - 3.5, -h * 0.18, 7, 9, [3.5, 3.5, 0, 0]);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = trim.coolShadow;
    ctx.fillRect(wx - 4.5, h * 0.08, 9, 2.8);
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(wx - 3, h * 0.04, 2.4, 2.4);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(wx + 0.8, h * 0.04, 2.4, 2.4);
  });

  // Arched wooden door
  ctx.fillStyle = '#6b4228';
  ctx.strokeStyle = wall.outline;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(-4.5, h * 0.05, 9, h * 0.48, [4.5, 4.5, 0, 0]);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
