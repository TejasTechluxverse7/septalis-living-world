// Procedural island geometry, POIs, Poisson-disc props, and Mediterranean-fantasy painterly baking

import { ISLAND_PALETTES } from './data.js';
import { getPaperGrainCanvas } from './art/ArtBible.js';
import { drawMediterraneanVilla } from './art/WorldArt.js';
import { celPalette } from './FaceRig.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Island {
  constructor(cfg) {
    this.id = cfg.id;
    this.name = cfg.name;
    this.subtitle = cfg.subtitle;
    this.species = cfg.species;
    this.x = cfg.x;
    this.y = cfg.y;
    this.radius = cfg.radius;
    this.seed = cfg.seed;
    this.initialPop = cfg.initialPop;
    this.isSanctuary = Boolean(cfg.isSanctuary);
    this.isHostile = Boolean(cfg.isHostile);
    this.theme = cfg.theme;

    const rng = mulberry32(cfg.seed * 7919);
    // Harmonic contour parameters for seamless periodic coastline r(theta)
    this._h = {
      a1: (rng() - 0.5) * 0.14,
      p1: rng() * Math.PI * 2,
      a2: 0.08 + rng() * 0.07,
      p2: rng() * Math.PI * 2,
      a3: 0.03 + rng() * 0.04,
      p3: rng() * Math.PI * 2,
      a4: 0.02 + rng() * 0.025,
      p4: rng() * Math.PI * 2
  };

    this.docks = [];
    this.pois = {
      center: { x: this.x, y: this.y },
      homes: [],
      work: [],
      explore: [],
      plaza: []
  };
    this.lights = [];
    this.animatedProps = [];
    this.emitters = [];
    this._props = [];
    this._landmarks = [];
    this.colliders = []; // World-space { x, y, r, type } building/obstacle colliders

    // Offscreen baked canvas (created lazily in browser by Renderer)
    this.canvas = null;
    this.canvasSize = 0;
    this.canvasHalf = 0;

    this._buildDocks(cfg.docks);
    this._buildLayout(rng);
  }

  getRadiusAt(theta) {
    const h = this._h;
    const mod =
      1 +
      h.a1 * Math.cos(2 * theta + h.p1) +
      h.a2 * Math.sin(3 * theta + h.p2) +
      h.a3 * Math.cos(5 * theta + h.p3) +
      h.a4 * Math.sin(7 * theta + h.p4);
    return this.radius * mod;
  }

  containsPoint(wx, wy, margin = 0) {
    const dx = wx - this.x;
    const dy = wy - this.y;
    const dist = Math.hypot(dx, dy);
    const maxR = this.getRadiusAt(Math.atan2(dy, dx)) - margin;
    return dist <= maxR;
  }

  clampPoint(wx, wy, margin = 24, out = null) {
    const dx = wx - this.x;
    const dy = wy - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) {
      if (out) { out.x = wx; out.y = wy; return out; }
      return { x: wx, y: wy };
    }
    const theta = Math.atan2(dy, dx);
    const maxR = Math.max(40, this.getRadiusAt(theta) - margin);
    const rx = dist <= maxR ? wx : this.x + Math.cos(theta) * maxR;
    const ry = dist <= maxR ? wy : this.y + Math.sin(theta) * maxR;
    if (out) {
      out.x = rx;
      out.y = ry;
      return out;
    }
    return { x: rx, y: ry };
  }

  randomLandPoint(rng, minFrac = 0.12, maxFrac = 0.78) {
    const theta = rng() * Math.PI * 2;
    const r = this.getRadiusAt(theta) * (minFrac + rng() * (maxFrac - minFrac));
    return {
      x: this.x + Math.cos(theta) * r,
      y: this.y + Math.sin(theta) * r
  };
  }

  _buildDocks(dockDefs) {
    for (const d of dockDefs) {
      const rShore = this.getRadiusAt(d.angle);
      const cos = Math.cos(d.angle);
      const sin = Math.sin(d.angle);
      const landX = this.x + cos * (rShore - 18);
      const landY = this.y + sin * (rShore - 18);
      const tipX = this.x + cos * (rShore + 36);
      const tipY = this.y + sin * (rShore + 36);
      const moorX = this.x + cos * (rShore + 66);
      const moorY = this.y + sin * (rShore + 66);
      this.docks.push({
        id: d.id,
        angle: d.angle,
        landX,
        landY,
        tipX,
        tipY,
        moorX,
        moorY
  });
      this.lights.push({
        x: tipX,
        y: tipY,
        color: this.theme.lightColor,
        radius: 52,
        alwaysOn: this.isHostile
  });
  }
  }

  getNearestDock(wx, wy) {
    let best = this.docks[0];
    let bestD = Infinity;
    for (let i = 0; i < this.docks.length; i++) {
      const d = this.docks[i];
      const dist = (d.tipX - wx) ** 2 + (d.tipY - wy) ** 2;
      if (dist < bestD) {
        bestD = dist;
        best = d;
  }
  }
    return best;
  }

  _buildLayout(rng) {
    const R = this.radius;
    const style = this.theme.landmarkStyle;
    const occupied = []; // { x, y, r } in local coords (relative to island center)

    const addOccupied = (lx, ly, r) => occupied.push({ x: lx, y: ly, r });
    const isClear = (lx, ly, r) => {
      const theta = Math.atan2(ly, lx);
      if (Math.hypot(lx, ly) > this.getRadiusAt(theta) - r - 22) return false;
      for (let i = 0; i < occupied.length; i++) {
        const o = occupied[i];
        const minD = o.r + r;
        if ((o.x - lx) ** 2 + (o.y - ly) ** 2 < minD * minD) return false;
  }
      return true;
  };

    const addPoi = (listName, lx, ly) => {
      this.pois[listName].push({ x: this.x + lx, y: this.y + ly });
  };

    const addLight = (lx, ly, radius, color = this.theme.lightColor, alwaysOn = false) => {
      this.lights.push({ x: this.x + lx, y: this.y + ly, radius, color, alwaysOn });
  };

    // Place signature landmarks per island
    if (style === 'concordia') {
      // Grand central plaza + fountain
      addOccupied(0, 0, 95);
      addPoi('plaza', 0, 62);
      addPoi('plaza', -64, 15);
      addPoi('plaza', 64, 15);
      addPoi('plaza', 0, -64);
      this.animatedProps.push({ type: 'fountain', x: this.x, y: this.y, radius: 34 });
      addLight(0, 0, 130, '#ffe8a3', false);

      // Market stalls around plaza
      const stallAngles = [-2.4, -0.75, 0.75, 2.4];
      const stallColors = ['#e11d48', '#2563eb', '#d97706', '#059669'];
      stallAngles.forEach((a, idx) => {
        const sx = Math.cos(a) * 140;
        const sy = Math.sin(a) * 125;
        this._landmarks.push({ type: 'marketStall', x: sx, y: sy, color: stallColors[idx] });
        addOccupied(sx, sy, 36);
        addPoi('work', sx, sy + 28);
        addPoi('plaza', sx - 24, sy + 22);
        addLight(sx, sy, 70, '#ffd97d', false);
  });

      // Guild Hall & Sanctuary residences
      this._landmarks.push({ type: 'guildHall', x: 0, y: -175 });
      addOccupied(0, -175, 58);
      addPoi('work', 0, -120);
      addLight(0, -175, 100, '#ffe08a', false);

      const houseAngles = [-2.85, -1.9, -1.25, -0.25, 0.25, 1.25, 1.9, 2.85];
      houseAngles.forEach((a, i) => {
        const dist = 245 + (i % 2) * 30;
        const hx = Math.cos(a) * dist;
        const hy = Math.sin(a) * dist;
        this._landmarks.push({ type: 'marbleHouse', x: hx, y: hy, variant: i % 3 });
        addOccupied(hx, hy, 34);
        addPoi('homes', hx, hy + 26);
        addLight(hx, hy, 68, '#ffd97d', false);
        if (i % 2 === 0) {
          this.animatedProps.push({ type: 'banner', x: this.x + hx * 0.72, y: this.y + hy * 0.72, phase: i });
    }
  });
  } else if (style === 'valoria') {
      // Stone Castle on northern rise
      this._landmarks.push({ type: 'castle', x: -30, y: -120 });
      addOccupied(-30, -120, 74);
      addPoi('work', -30, -48);
      addPoi('plaza', 15, -40);
      addLight(-30, -120, 100, '#ffb347', false);

      // Windmills & farmland
      this._landmarks.push({ type: 'windmillBase', x: 145, y: -55 });
      addOccupied(145, -55, 42);
      this.animatedProps.push({ type: 'windmill', x: this.x + 145, y: this.y - 78, speed: 1.2 });
      addPoi('work', 145, -12);

      this._landmarks.push({ type: 'windmillBase', x: 105, y: 115 });
      addOccupied(105, 115, 40);
      this.animatedProps.push({ type: 'windmill', x: this.x + 105, y: this.y + 92, speed: 0.95 });
      addPoi('work', 105, 155);

      // Wheat farm patches
      this._landmarks.push({ type: 'farmField', x: -165, y: 80, w: 120, h: 85 });
      addPoi('work', -165, 80);
      this._landmarks.push({ type: 'farmField', x: -40, y: 155, w: 115, h: 75 });
      addPoi('work', -40, 155);

      // Cottages
      const cottages = [[-170, -70], [45, 25], [-95, 20], [185, 35], [-195, 185]];
      cottages.forEach(([cx, cy], idx) => {
        if (isClear(cx, cy, 28)) {
          this._landmarks.push({ type: 'cottage', x: cx, y: cy, roof: idx % 2 === 0 ? '#b94a3e' : '#9b5a34' });
          addOccupied(cx, cy, 32);
          addPoi('homes', cx, cy + 24);
          addLight(cx, cy, 62, '#ffb347', false);
    }
  });
  } else if (style === 'sylvanis') {
      // Ancient Great Tree in center
      this._landmarks.push({ type: 'greatTree', x: 0, y: -20 });
      addOccupied(0, -20, 78);
      addPoi('plaza', 0, 68);
      addPoi('work', -58, 45);
      addLight(0, -20, 115, '#7af5d0', false);

      // Waterfall ledge on eastern terrace
      this._landmarks.push({ type: 'waterfallLedge', x: 165, y: -90 });
      addOccupied(165, -90, 52);
      this.animatedProps.push({ type: 'waterfall', x: this.x + 165, y: this.y - 75 });
      this.emitters.push({ type: 'mist', x: this.x + 165, y: this.y - 32 });
      addPoi('explore', 120, -45);

      // White Elven Spires & glade pavilions
      const spires = [[-155, -80], [135, 110], [-130, 130], [35, -185]];
      spires.forEach(([sx, sy], i) => {
        if (isClear(sx, sy, 32)) {
          this._landmarks.push({ type: 'elvenSpire', x: sx, y: sy, scale: i === 0 ? 1.1 : 0.95 });
          addOccupied(sx, sy, 36);
          addPoi(i % 2 === 0 ? 'homes' : 'work', sx, sy + 28);
          addLight(sx, sy, 78, '#7af5d0', false);
    }
  });
  } else if (style === 'gromgar') {
      // Palisade enclosure + Central Bonfire
      this._landmarks.push({ type: 'palisade', x: 0, y: 0, r: 190 });
      this._landmarks.push({ type: 'bonfirePit', x: 0, y: 10 });
      addOccupied(0, 10, 34);
      this.animatedProps.push({ type: 'bonfire', x: this.x, y: this.y + 8 });
      this.emitters.push({ type: 'ember', x: this.x, y: this.y + 6 });
      addPoi('plaza', 0, 52);
      addLight(0, 10, 125, '#ff7033', false);

      // Watchtowers
      const towers = [[-155, -110], [155, -110], [140, 130], [-140, 130]];
      towers.forEach(([tx, ty]) => {
        this._landmarks.push({ type: 'watchtower', x: tx, y: ty });
        addOccupied(tx, ty, 32);
        addPoi('work', tx * 0.8, ty * 0.8);
        addLight(tx, ty, 70, '#ff7033', false);
  });

      // Orc war huts
      const huts = [[-85, -55], [90, -50], [-80, 95], [85, 95]];
      huts.forEach(([hx, hy]) => {
        this._landmarks.push({ type: 'orcHut', x: hx, y: hy });
        addOccupied(hx, hy, 30);
        addPoi('homes', hx, hy + 26);
  });
  } else if (style === 'wildwood') {
      // Elevated treehouses connected by rope bridges
      const nodes = [
        [-115, -75],
        [105, -85],
        [0, 15],
        [-110, 120],
        [120, 105]
      ];
      // Bridges connecting center to outer platforms
      const bridges = [[0, 2], [1, 2], [3, 2], [4, 2], [0, 1]];
      bridges.forEach(([i, j]) => {
        this._landmarks.push({
          type: 'ropeBridge',
          x1: nodes[i][0],
          y1: nodes[i][1],
          x2: nodes[j][0],
          y2: nodes[j][1]
    });
  });
      nodes.forEach(([nx, ny], idx) => {
        this._landmarks.push({ type: 'treehouse', x: nx, y: ny, big: idx === 2 });
        addOccupied(nx, ny, 44);
        addPoi(idx === 2 ? 'plaza' : idx % 2 === 0 ? 'homes' : 'work', nx, ny + 30);
        addLight(nx, ny, 76, '#ffc86b', false);
  });
      this.emitters.push({ type: 'firefly', x: this.x, y: this.y });
  } else if (style === 'feybloom') {
      // Giant spotted mushrooms & whimsical cottages
      const shrooms = [
        { x: 0, y: -15, r: 48, cap: '#db2777' },
        { x: -135, y: -70, r: 38, cap: '#7c3aed' },
        { x: 130, y: -65, r: 40, cap: '#0d9488' },
        { x: -115, y: 110, r: 36, cap: '#c026d3' },
        { x: 115, y: 110, r: 35, cap: '#0891b2' }
      ];
      shrooms.forEach((s, idx) => {
        this._landmarks.push({ type: 'giantMushroom', x: s.x, y: s.y, r: s.r, cap: s.cap });
        addOccupied(s.x, s.y, s.r + 8);
        addPoi(idx === 0 ? 'plaza' : idx % 2 === 0 ? 'work' : 'homes', s.x, s.y + 32);
        addLight(s.x, s.y, s.r * 2.5, s.cap === '#0d9488' ? '#5eead4' : '#f48cff', false);
  });

      const cottages = [[0, 125], [-165, 18], [160, 20]];
      cottages.forEach(([cx, cy]) => {
        if (isClear(cx, cy, 26)) {
          this._landmarks.push({ type: 'fairyCottage', x: cx, y: cy });
          addOccupied(cx, cy, 28);
          addPoi('homes', cx, cy + 22);
          addLight(cx, cy, 75, '#f0abfc', false);
    }
  });
      this.emitters.push({ type: 'sparkle', x: this.x, y: this.y });
  } else if (style === 'stonehammer') {
      // Snow peaks on the north ridge
      const peaks = [[-105, -135, 62], [10, -165, 75], [125, -125, 58]];
      peaks.forEach(([px, py, pr]) => {
        this._landmarks.push({ type: 'snowPeak', x: px, y: py, r: pr });
        addOccupied(px, py, pr * 0.82);
  });

      // Great Dwarven Forge & chimney
      this._landmarks.push({ type: 'dwarvenForge', x: -35, y: 25 });
      addOccupied(-35, 25, 52);
      this.emitters.push({ type: 'forgeSmoke', x: this.x - 15, y: this.y - 10 });
      addPoi('work', -35, 72);
      addLight(-35, 25, 105, '#ff7b29', false);

      // Mines
      [[-155, -20], [130, -15]].forEach(([mx, my]) => {
        this._landmarks.push({ type: 'mineEntrance', x: mx, y: my });
        addOccupied(mx, my, 38);
        addPoi('work', mx, my + 32);
        addLight(mx, my, 65, '#fbbf24', false);
  });

      // Waterwheel & stone halls
      this._landmarks.push({ type: 'millStream', x: 145, y: 95 });
      this.animatedProps.push({ type: 'waterwheel', x: this.x + 145, y: this.y + 95 });
      addOccupied(145, 95, 40);
      addPoi('work', 110, 115);

      const halls = [[-120, 125], [20, 145]];
      halls.forEach(([hx, hy]) => {
        this._landmarks.push({ type: 'stoneHall', x: hx, y: hy });
        addOccupied(hx, hy, 34);
        addPoi('homes', hx, hy + 26);
        addLight(hx, hy, 65, '#ff9f43', false);
  });
  } else if (style === 'coralcrest') {
      // Inner turquoise lagoon
      this._landmarks.push({ type: 'lagoon', x: -20, y: 20, rx: 115, ry: 85 });
      this.animatedProps.push({ type: 'lagoonShimmer', x: this.x - 20, y: this.y + 20 });
      addPoi('plaza', -20, 20);
      addPoi('work', -80, 40);

      // Coastal Lighthouse on rocky point
      this._landmarks.push({ type: 'lighthouse', x: 140, y: -115 });
      addOccupied(140, -115, 42);
      this.animatedProps.push({ type: 'lighthouseBeam', x: this.x + 140, y: this.y - 142 });
      addLight(140, -135, 110, '#fef08a', false);
      addPoi('work', 115, -75);

      // Seashell pavilions & coral clusters
      const shells = [[-160, -85], [-155, 130], [115, 120], [15, -155]];
      shells.forEach(([sx, sy], i) => {
        if (isClear(sx, sy, 28)) {
          this._landmarks.push({ type: 'shellHouse', x: sx, y: sy, hue: i });
          addOccupied(sx, sy, 32);
          addPoi(i % 2 === 0 ? 'homes' : 'work', sx, sy + 24);
          addLight(sx, sy, 68, '#67e8f9', false);
    }
  });
  } else if (style === 'abyssal') {
      // Lava caldera & branching magma rivers
      this._landmarks.push({ type: 'lavaRivers', x: 0, y: 0 });
      this.animatedProps.push({ type: 'lavaPulse', x: this.x, y: this.y });
      this.emitters.push({ type: 'volcanoSmoke', x: this.x - 15, y: this.y - 95 });
      addLight(0, 0, 145, '#ff4818', true);
      addLight(-110, 90, 90, '#ff4818', true);
      addLight(120, 75, 90, '#ff4818', true);

      // Obsidian Fortress
      this._landmarks.push({ type: 'obsidianFortress', x: -15, y: -95 });
      addOccupied(-15, -95, 68);
      addPoi('plaza', -15, -10);
      addPoi('work', -100, -40);
      addPoi('work', 95, -45);

      // Demon lairs
      const lairs = [[-145, 70], [140, 65], [15, 155], [-140, -140]];
      lairs.forEach(([lx, ly]) => {
        if (isClear(lx, ly, 30)) {
          this._landmarks.push({ type: 'obsidianSpire', x: lx, y: ly });
          addOccupied(lx, ly, 32);
          addPoi('homes', lx, ly + 25);
          addLight(lx, ly, 72, '#ff4818', true);
    }
  });
  }

    // Scatter organic biome props via Poisson-disc-like rejection sampling
    const propCount = style === 'concordia' ? 22 : 34;
    let attempts = 0;
    while (this._props.length < propCount && attempts < 450) {
      attempts++;
      const a = rng() * Math.PI * 2;
      const dist = (0.25 + rng() * 0.62) * this.getRadiusAt(a);
      const px = Math.cos(a) * dist;
      const py = Math.sin(a) * dist;
      if (isClear(px, py, 20)) {
        addOccupied(px, py, 19);
        this._props.push({
          x: px,
          y: py,
          scale: 0.78 + rng() * 0.45,
          variant: Math.floor(rng() * 3)
    });
  }
  }

    // Ensure at least a few fallback POIs exist in every category
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const p = { x: Math.cos(a) * R * 0.66, y: Math.sin(a) * R * 0.66 };
      addPoi('explore', p.x, p.y);
      if (this.pois.homes.length < 3) addPoi('homes', p.x * 0.6, p.y * 0.6);
      if (this.pois.work.length < 3) addPoi('work', p.x * 0.5, p.y * 0.5);
      if (this.pois.plaza.length < 2) addPoi('plaza', p.x * 0.25, p.y * 0.25);
    }

    // Build solid building colliders (excluding walkable flat terrain features)
    const walkableTypes = new Set(['farmRow', 'glade', 'lavaRiver', 'coralReef', 'plaza']);
    this.colliders = [];
    for (let i = 0; i < this._landmarks.length; i++) {
      const lm = this._landmarks[i];
      if (walkableTypes.has(lm.type)) continue;
      const r =
        lm.type === 'castle' || lm.type === 'guildHall' ? 28
        : lm.type === 'greatTree' || lm.type === 'fortress' || lm.type === 'mountainKeep' ? 26
        : lm.type === 'marketStall' ? 16
        : 15;
      this.colliders.push({ x: this.x + lm.x, y: this.y + lm.y, r, type: lm.type });
    }
  }

  resolveCollision(wx, wy, radius = 9) {
    let x = wx;
    let y = wy;

    for (let i = 0; i < this.colliders.length; i++) {
      const col = this.colliders[i];
      const dx = x - col.x;
      const dy = y - col.y;
      const d = Math.hypot(dx, dy);
      const minD = col.r + radius;
      if (d < minD && d > 0.001) {
        const push = minD - d;
        x += (dx / d) * push;
        y += (dy / d) * push;
      }
    }

    let onDockCorridor = false;
    for (let i = 0; i < this.docks.length; i++) {
      const d = this.docks[i];
      const abx = d.tipX - d.landX;
      const aby = d.tipY - d.landY;
      const abLen2 = abx * abx + aby * aby || 1;
      const t = Math.max(0, Math.min(1, ((x - d.landX) * abx + (y - d.landY) * aby) / abLen2));
      const px = d.landX + abx * t;
      const py = d.landY + aby * t;
      if (Math.hypot(x - px, y - py) <= 18) {
        onDockCorridor = true;
        break;
      }
    }

    if (!onDockCorridor) {
      const cl = this.clampPoint(x, y, 16);
      x = cl.x;
      y = cl.y;
    }

    return { x, y };
  }

  getRandomPoi(category, rng) {
    const list = this.pois[category];
    if (list && list.length > 0) {
      const base = list[Math.floor(rng() * list.length)];
      const jitterA = rng() * Math.PI * 2;
      const jitterR = 8 + rng() * 20;
      return this.clampPoint(base.x + Math.cos(jitterA) * jitterR, base.y + Math.sin(jitterA) * jitterR, 26);
  }
    return this.randomLandPoint(rng, 0.15, 0.72);
  }

  // Bake static painterly anime island art onto offscreen canvas (< 20 MB total across 9 islands + 256px mipmaps)
  bake(createCanvasFn, options = {}) {
    const quality = options.quality || 'high';
    const worldSize = Math.ceil(this.radius * 2.8);
    const half = worldSize * 0.5;
    const maxPx = quality === 'low' ? 368 : quality === 'medium' ? 416 : 464;
    const targetMult = quality === 'low' ? 0.5 : quality === 'medium' ? 0.65 : 0.85;
    const bakeScale = Math.min(targetMult, maxPx / worldSize);
    const pxSize = Math.round(worldSize * bakeScale);

    const canvas = createCanvasFn(pxSize, pxSize);
    const ctx = canvas.getContext('2d');
    const rng = mulberry32(this.seed * 3137);
    const t = this.theme;
    const pal = ISLAND_PALETTES[this.id] || ISLAND_PALETTES.valoria;

    ctx.save();
    ctx.scale(bakeScale, bakeScale);
    ctx.translate(half, half);

    const traceContour = (scaleX = 1, scaleY = 1, offsetY = 0) => {
      const steps = 84;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const th = (i / steps) * Math.PI * 2;
        const r = this.getRadiusAt(th);
        const px = Math.cos(th) * r * scaleX;
        const py = Math.sin(th) * r * scaleY + offsetY;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
  }
      ctx.closePath();
  };

    // 1. Turquoise shallow water glow & soft coastal shelves
    traceContour(1.24, 1.24, 4);
    ctx.fillStyle = pal.waterDeep;
    ctx.globalAlpha = 0.45;
    ctx.fill();

    traceContour(1.13, 1.13, 2);
    ctx.fillStyle = pal.waterShallow;
    ctx.globalAlpha = 0.72;
    ctx.fill();
    ctx.globalAlpha = 1;

    // 2. Crisp white anime coastal foam ring
    traceContour(1.045, 1.045, 2);
    ctx.strokeStyle = pal.foam;
    ctx.lineWidth = 6.5;
    ctx.globalAlpha = 0.78;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // 3. Cel-shaded 2.5D cliff rim with darkened colored outline
    const cliffPal = celPalette(t.cliff);
    traceContour(1.01, 1.01, 14);
    ctx.fillStyle = cliffPal.shadow;
    ctx.fill();
    ctx.strokeStyle = cliffPal.outline;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // 4. Sand / Beach shoreline
    const sandPal = celPalette(pal.sand);
    traceContour(1.015, 1.015, 0);
    ctx.fillStyle = sandPal.base;
    ctx.fill();
    ctx.strokeStyle = sandPal.outline;
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // 5. Primary biome terrain (clipped for ground patches, grass tufts, flowers & pebbles)
    ctx.save();
    traceContour(0.955, 0.955, 0);
    ctx.clip();
    const gndPal = celPalette(pal.ground);
    ctx.fillStyle = gndPal.base;
    ctx.fillRect(-half, -half, worldSize, worldSize);

    // Soft darker-hue organic ground patches for painted variation
    for (let i = 0; i < 20; i++) {
      const a = rng() * Math.PI * 2;
      const dist = rng() * this.radius * 0.76;
      const gx = Math.cos(a) * dist;
      const gy = Math.sin(a) * dist;
      const gr = 34 + rng() * 64;
      ctx.fillStyle = pal.groundPatch;
      ctx.globalAlpha = 0.24;
      ctx.beginPath();
      ctx.ellipse(gx, gy, gr, gr * 0.65, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
  }
    ctx.globalAlpha = 1;

    if (t.landmarkStyle === 'concordia') {
      // Polished radial white-stone avenues & gold trim
      ctx.strokeStyle = '#c8bfaa';
      ctx.lineWidth = 18;
      for (const d of this.docks) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(d.landX - this.x, d.landY - this.y);
        ctx.stroke();
  }
      ctx.strokeStyle = '#f5f0e4';
      ctx.lineWidth = 12;
      for (const d of this.docks) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(d.landX - this.x, d.landY - this.y);
        ctx.stroke();
  }

      // Grand marble plaza with gold inlaid trim
      ctx.fillStyle = '#f7f3e8';
      ctx.beginPath();
      ctx.arc(0, 0, 122, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.trim;
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.strokeStyle = '#aba08b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 125, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle 2:1 iso paving lines inside plaza
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, 118, 0, Math.PI * 2);
      ctx.clip();
      ctx.strokeStyle = 'rgba(165, 148, 112, 0.24)';
      ctx.lineWidth = 1;
      for (let d = -240; d <= 240; d += 24) {
        ctx.beginPath();
        ctx.moveTo(d - 120, -60);
        ctx.lineTo(d + 120, 60);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(d + 120, -60);
        ctx.lineTo(d - 120, 60);
        ctx.stroke();
  }
      ctx.restore();
  }

    // Scatter grass tufts (3-blade fans), tiny wildflowers, and cel-shaded pebbles via Poisson-like sampling
    const detailPts = [];
    const detailTarget = t.landmarkStyle === 'concordia' ? 75 : 135;
    let dTries = 0;
    while (detailPts.length < detailTarget && dTries < 650) {
      dTries++;
      const a = rng() * Math.PI * 2;
      const dist = (0.14 + rng() * 0.78) * this.getRadiusAt(a);
      const dx = Math.cos(a) * dist;
      const dy = Math.sin(a) * dist;
      let ok = true;
      for (let j = 0; j < detailPts.length; j++) {
        if ((detailPts[j].x - dx) ** 2 + (detailPts[j].y - dy) ** 2 < 280) {
          ok = false;
          break;
    }
  }
      if (!ok) continue;
      detailPts.push({ x: dx, y: dy });

      const kind = rng();
      if (kind < 0.52) {
        // 3-blade grass fan
        const gc = celPalette(pal.grass);
        ctx.strokeStyle = gc.outline;
        ctx.lineWidth = 2.1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(dx, dy); ctx.lineTo(dx - 3.5, dy - 6);
        ctx.moveTo(dx, dy); ctx.lineTo(dx, dy - 7.5);
        ctx.moveTo(dx, dy); ctx.lineTo(dx + 3.5, dy - 6);
        ctx.stroke();

        ctx.strokeStyle = gc.base;
        ctx.lineWidth = 1.4;
        ctx.stroke();
  } else if (kind < 0.84) {
        // Tiny flower with lighter center
        const fc = pal.flower[Math.floor(rng() * pal.flower.length)];
        ctx.fillStyle = fc;
        ctx.beginPath();
        ctx.arc(dx - 2, dy, 2.0, 0, Math.PI * 2);
        ctx.arc(dx + 2, dy, 2.0, 0, Math.PI * 2);
        ctx.arc(dx, dy - 2, 2.0, 0, Math.PI * 2);
        ctx.arc(dx, dy + 2, 2.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fffbeb';
        ctx.beginPath();
        ctx.arc(dx, dy, 1.4, 0, Math.PI * 2);
        ctx.fill();
  } else {
        // Small cel-shaded pebble
        ctx.fillStyle = '#9aa5b1';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(dx, dy, 3.6, 2.3, rng() * 0.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
  }
  }

    ctx.restore(); // end biome ground clip

    // Colored outline around grass edge
    traceContour(0.955, 0.955, 0);
    ctx.strokeStyle = gndPal.outline;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.5;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // 6. Stylized Docks extending into shallow water
    for (const d of this.docks) {
      const lx0 = d.landX - this.x;
      const ly0 = d.landY - this.y;
      const lx1 = d.tipX - this.x;
      const ly1 = d.tipY - this.y;
      const dx = lx1 - lx0;
      const dy = ly1 - ly0;
      const len = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      const dockCol = celPalette(this.isHostile ? '#4f3a40' : this.isSanctuary ? '#dfd5c3' : '#96653d');

      ctx.save();
      ctx.translate(lx0, ly0);
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(18, 22, 48, 0.30)';
      ctx.beginPath();
      ctx.roundRect(0, -7, len + 4, 18, 3);
      ctx.fill();

      ctx.fillStyle = dockCol.base;
      ctx.strokeStyle = dockCol.outline;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(0, -9, len, 18, 3);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = dockCol.highlight;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(2, -7.2);
      ctx.lineTo(len - 2, -7.2);
      ctx.stroke();

      ctx.strokeStyle = dockCol.outline;
      ctx.lineWidth = 1;
      for (let px = 8; px < len - 4; px += 8) {
        ctx.beginPath();
        ctx.moveTo(px, -8.5);
        ctx.lineTo(px, 8.5);
        ctx.stroke();
  }
      // Mooring posts with warm brass lantern cap
      ctx.fillStyle = dockCol.shadow;
      ctx.fillRect(len - 7, -11, 5, 5);
      ctx.fillRect(len - 7, 6, 5, 5);
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(len - 4.5, -8.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
  }

    // 7. Depth-sorted landmarks + Poisson-disc Ghibli props
    const renderItems = [];
    for (const lm of this._landmarks) {
      renderItems.push({ kind: 'landmark', ySort: lm.y ?? 0, data: lm });
  }
    for (const pr of this._props) {
      renderItems.push({ kind: 'prop', ySort: pr.y, data: pr });
  }
    const flatTypes = new Set(['farmField', 'lagoon', 'lavaRivers', 'palisade', 'ropeBridge', 'millStream']);
    renderItems.sort((a, b) => {
      const aFlat = a.kind === 'landmark' && flatTypes.has(a.data.type);
      const bFlat = b.kind === 'landmark' && flatTypes.has(b.data.type);
      if (aFlat !== bFlat) return aFlat ? -1 : 1;
      return a.ySort - b.ySort;
  });

    for (const item of renderItems) {
      if (item.kind === 'landmark') {
        this._drawLandmark(ctx, item.data, pal);
  } else {
        this._drawProp(ctx, item.data, t.landmarkStyle, pal);
  }
  }

    // Concordia outer sanctuary circular wall ring + night street lamps
    if (t.landmarkStyle === 'concordia') {
      this._drawConcordiaWalls(ctx, pal);
  }

    // 8. Faint paper/canvas grain (tileable 256px soft-light at 8% alpha on High only)
    if (quality === 'high') {
      const texCanvas = getPaperGrainCanvas(createCanvasFn);
      const pat = ctx.createPattern(texCanvas, 'repeat');
      if (pat) {
        ctx.save();
        traceContour(1.02, 1.02, 0);
        ctx.clip();
        ctx.globalCompositeOperation = 'soft-light';
        ctx.globalAlpha = 0.08;
        ctx.fillStyle = pat;
        ctx.fillRect(-half, -half, worldSize, worldSize);
        ctx.restore();
  }
  }

    ctx.restore();
    this.canvas = canvas;
    this.canvasSize = worldSize;
    this.canvasHalf = half;

    // Pre-scaled 192px mipmap copy for fast far/overview blits
    const mipSize = 192;
    const mip = createCanvasFn(mipSize, mipSize);
    const mctx = mip.getContext('2d');
    mctx.drawImage(canvas, 0, 0, mipSize, mipSize);
    this.mipCanvas = mip;

    this.memoryBytes = (pxSize * pxSize + mipSize * mipSize) * 4;
    return canvas;
  }

  _drawConcordiaWalls(ctx, pal) {
    const r = this.radius * 0.84;
    const wallP = celPalette(pal.wall);
    const goldP = celPalette(pal.trim);
    ctx.save();
    for (let i = 0; i < 8; i++) {
      const a0 = i * (Math.PI / 4) + 0.14;
      const a1 = (i + 1) * (Math.PI / 4) - 0.14;
      ctx.strokeStyle = wallP.outline;
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.arc(0, 1, r, a0, a1);
      ctx.stroke();

      ctx.strokeStyle = wallP.base;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.arc(0, -1, r, a0, a1);
      ctx.stroke();

      ctx.strokeStyle = goldP.base;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -3, r, a0, a1);
      ctx.stroke();

      [a0, a1].forEach((ang) => {
        const tx = Math.cos(ang) * r;
        const ty = Math.sin(ang) * r;
        ctx.fillStyle = wallP.base;
        ctx.strokeStyle = wallP.outline;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(tx, ty, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = goldP.base;
        ctx.strokeStyle = goldP.outline;
        ctx.beginPath();
        ctx.arc(tx, ty - 3, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
  });
  }

    // Street lamp posts ringing the inner plaza
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.25;
      const lx = Math.cos(a) * 116;
      const ly = Math.sin(a) * 116;
      ctx.fillStyle = '#3f3b4a';
      ctx.fillRect(lx - 1.5, ly - 14, 3, 14);
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(lx, ly - 15, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
  }
    ctx.restore();
  }

  // Mediterranean-fantasy villa / cottage helper (terracotta roof, balustrade, arched windows, flower boxes, vines)
  _drawAnimeBuilding(ctx, opts) {
    drawMediterraneanVilla(ctx, {
      w: opts.w || 34,
      h: opts.h || 22,
      wallHex: opts.wallHex || '#f7f2e7',
      roofHex: opts.roofHex || '#c75a4c',
      trimHex: opts.trimHex || '#e2b54f',
      balcony: opts.w >= 30
  });
  }

  // Ghibli cloud-blob tree (5-9 overlapping cloud lobes with top-left highlight & lower-right shadow)
  _drawGhibliTree(ctx, foliageHex, scale = 1, blobs = 7) {
    const fol = celPalette(foliageHex);
    const trunk = celPalette('#70482e');
    ctx.save();
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(18, 22, 48, 0.22)';
    ctx.beginPath();
    ctx.ellipse(3, 8, 13, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bark trunk with highlight
    ctx.fillStyle = trunk.base;
    ctx.strokeStyle = trunk.outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-3.5, -4, 7, 13, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = trunk.highlight;
    ctx.fillRect(-2, -3, 1.8, 10);

    // 5-9 cloud canopy lobes
    const offsets = [
      [-9, -10, 7.5],
      [9, -10, 7.5],
      [-6, -18, 8.2],
      [6, -18, 8.2],
      [0, -23, 8.5],
      [-11, -15, 6.2],
      [11, -15, 6.2],
      [0, -13, 9.0]
    ].slice(0, blobs);

    // Outline pass
    ctx.fillStyle = fol.outline;
    for (const [bx, by, br] of offsets) {
      ctx.beginPath();
      ctx.arc(bx, by, br + 1.8, 0, Math.PI * 2);
      ctx.fill();
  }
    // Lower-right shadow blobs
    ctx.fillStyle = fol.shadow;
    for (const [bx, by, br] of offsets) {
      ctx.beginPath();
      ctx.arc(bx + 1.4, by + 1.2, br, 0, Math.PI * 2);
      ctx.fill();
  }
    // Base lobes
    ctx.fillStyle = fol.base;
    for (const [bx, by, br] of offsets) {
      ctx.beginPath();
      ctx.arc(bx - 0.5, by - 0.5, br * 0.92, 0, Math.PI * 2);
      ctx.fill();
  }
    // Top-left sunlit highlight blobs
    ctx.fillStyle = fol.highlight;
    for (let i = 0; i < Math.min(4, offsets.length); i++) {
      const [bx, by, br] = offsets[i];
      ctx.beginPath();
      ctx.arc(bx - 2.2, by - 2.2, br * 0.45, 0, Math.PI * 2);
      ctx.fill();
  }

    ctx.restore();
  }

  _drawLandmark(ctx, lm, pal) {
    ctx.save();
    const x = lm.x || 0;
    const y = lm.y || 0;

    switch (lm.type) {
      case 'farmField': {
        ctx.translate(x, y);
        const fPal = celPalette('#d9b64e');
        ctx.fillStyle = '#94743c';
        ctx.strokeStyle = fPal.outline;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-lm.w / 2, -lm.h / 2, lm.w, lm.h, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = fPal.base;
        for (let row = -lm.h / 2 + 7; row < lm.h / 2 - 5; row += 10) {
          ctx.fillRect(-lm.w / 2 + 6, row, lm.w - 12, 5.5);
          ctx.fillStyle = fPal.highlight;
          ctx.fillRect(-lm.w / 2 + 6, row, lm.w - 12, 2);
          ctx.fillStyle = fPal.base;
    }
        break;
  }
      case 'castle': {
        ctx.translate(x, y);
        const stone = celPalette('#b8c4d4');
        const blue = celPalette('#3c79b8');
        ctx.fillStyle = 'rgba(20, 22, 50, 0.28)';
        ctx.beginPath();
        ctx.ellipse(6, 14, 62, 38, 0, 0, Math.PI * 2);
        ctx.fill();

        // Keep with subtle sun-side gradient
        const kg = ctx.createLinearGradient(-46, -30, 46, 20);
        kg.addColorStop(0, stone.highlight);
        kg.addColorStop(0.65, stone.base);
        kg.addColorStop(1, stone.shadow);
        ctx.fillStyle = kg;
        ctx.strokeStyle = stone.outline;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(-46, -34, 92, 58, 4);
        ctx.fill();
        ctx.stroke();

        // Corner towers + curved conical anime roofs
        [[-45, -28], [45, -28], [-45, 18], [45, 18]].forEach(([tx, ty]) => {
          ctx.fillStyle = stone.base;
          ctx.strokeStyle = stone.outline;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(tx, ty, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = blue.base;
          ctx.strokeStyle = blue.outline;
          ctx.beginPath();
          ctx.moveTo(tx - 15, ty - 3);
          ctx.quadraticCurveTo(tx, ty - 34, tx + 15, ty - 3);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
    });

        // Grand central spire + warm windows
        ctx.fillStyle = blue.base;
        ctx.strokeStyle = blue.outline;
        ctx.beginPath();
        ctx.moveTo(-20, -28);
        ctx.quadraticCurveTo(0, -76, 20, -28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(-18, -10, 8, 12);
        ctx.fillRect(10, -10, 8, 12);
        break;
  }
      case 'windmillBase': {
        ctx.translate(x, y);
        const wPal = celPalette('#efe6d5');
        const rPal = celPalette('#b06238');
        ctx.fillStyle = 'rgba(20, 22, 50, 0.24)';
        ctx.beginPath();
        ctx.ellipse(4, 11, 21, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = wPal.base;
        ctx.strokeStyle = wPal.outline;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-14, 10);
        ctx.lineTo(-10, -24);
        ctx.lineTo(10, -24);
        ctx.lineTo(14, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = rPal.base;
        ctx.strokeStyle = rPal.outline;
        ctx.beginPath();
        ctx.arc(0, -24, 11.5, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(0, -8, 3.2, 0, Math.PI * 2);
        ctx.fill();
        break;
  }
      case 'cottage': {
        ctx.translate(x, y);
        this._drawAnimeBuilding(ctx, {
          w: 32,
          h: 20,
          wallHex: pal.wall,
          roofHex: lm.roof || pal.roof[0],
          trimHex: pal.trim
    });
        break;
  }
      case 'greatTree': {
        ctx.translate(x, y);
        const trunk = celPalette('#6e4a35');
        const fol = celPalette('#4cb07c');
        ctx.fillStyle = 'rgba(18, 22, 48, 0.28)';
        ctx.beginPath();
        ctx.ellipse(8, 26, 74, 42, 0, 0, Math.PI * 2);
        ctx.fill();

        // Luminous roots & trunk
        ctx.fillStyle = trunk.base;
        ctx.strokeStyle = trunk.outline;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-24, 28);
        ctx.quadraticCurveTo(-10, -6, -15, -38);
        ctx.lineTo(15, -38);
        ctx.quadraticCurveTo(10, -6, 24, 28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Glowing heartwood glyph
        ctx.fillStyle = '#a7f3d0';
        ctx.beginPath();
        ctx.ellipse(0, 6, 4.5, 9, 0, 0, Math.PI * 2);
        ctx.fill();

        // 11 lush Ghibli cloud-blob canopy tiers
        const lobes = [
          [-34, -32, 30, fol.shadow],
          [34, -30, 30, fol.shadow],
          [-22, -52, 32, fol.base],
          [22, -52, 32, fol.base],
          [0, -64, 38, fol.base],
          [0, -34, 34, fol.base],
          [-16, -66, 18, fol.highlight],
          [12, -58, 16, fol.highlight],
          [-36, -42, 14, fol.highlight]
        ];
        ctx.strokeStyle = fol.outline;
        ctx.lineWidth = 2.4;
        for (const [cx, cy, cr, col] of lobes) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(cx, cy, cr, 0, Math.PI * 2);
          ctx.fill();
          if (col !== fol.highlight) ctx.stroke();
    }
        // Hanging glowing vines & blossom petals
        ctx.strokeStyle = '#6ee7b7';
        ctx.lineWidth = 1.6;
        [[-28, -14], [-14, -10], [16, -12], [30, -16]].forEach(([vx, vy]) => {
          ctx.beginPath();
          ctx.moveTo(vx, vy);
          ctx.quadraticCurveTo(vx - 3, vy + 12, vx + 1, vy + 22);
          ctx.stroke();
    });
        ctx.fillStyle = '#fbcfe8';
        [[-18, -50], [18, -44], [0, -72], [-30, -34], [24, -62]].forEach(([px, py]) => {
          ctx.beginPath();
          ctx.arc(px, py, 2.8, 0, Math.PI * 2);
          ctx.fill();
    });
        break;
  }
      case 'elvenSpire': {
        ctx.translate(x, y);
        const s = lm.scale || 1;
        ctx.scale(s, s);
        const ivory = celPalette('#f2f7f3');
        const teal = celPalette('#3caea3');
        ctx.fillStyle = 'rgba(20, 22, 50, 0.22)';
        ctx.beginPath();
        ctx.ellipse(4, 12, 22, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = ivory.base;
        ctx.strokeStyle = ivory.outline;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-12, -26, 24, 38, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = teal.base;
        ctx.strokeStyle = teal.outline;
        ctx.beginPath();
        ctx.moveTo(-16, -24);
        ctx.quadraticCurveTo(0, -64, 16, -24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#a7f3d0';
        ctx.beginPath();
        ctx.roundRect(-3.5, -12, 7, 14, [3.5, 3.5, 0, 0]);
        ctx.fill();
        break;
  }
      case 'waterfallLedge': {
        ctx.translate(x, y);
        const rock = celPalette('#64748b');
        ctx.fillStyle = rock.base;
        ctx.strokeStyle = rock.outline;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, -10, 42, 24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#4cc4d4';
        ctx.beginPath();
        ctx.ellipse(0, 26, 36, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
  }
      case 'palisade': {
        const palCol = celPalette('#7c5234');
        ctx.strokeStyle = palCol.outline;
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.arc(0, 0, lm.r, 0.25, Math.PI * 2 - 0.25);
        ctx.stroke();
        ctx.strokeStyle = palCol.base;
        ctx.lineWidth = 6.5;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, lm.r, 0.25, Math.PI * 2 - 0.25);
        ctx.stroke();
        ctx.setLineDash([]);
        break;
  }
      case 'bonfirePit': {
        ctx.translate(x, y);
        ctx.fillStyle = '#4b5563';
        ctx.strokeStyle = '#1f2937';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#5c2808';
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        break;
  }
      case 'watchtower': {
        ctx.translate(x, y);
        const wPal = celPalette('#7c5234');
        ctx.fillStyle = 'rgba(20, 22, 50, 0.28)';
        ctx.fillRect(-12, -2, 28, 20);
        ctx.fillStyle = wPal.base;
        ctx.strokeStyle = wPal.outline;
        ctx.lineWidth = 2;
        ctx.fillRect(-12, -24, 24, 34);
        ctx.strokeRect(-12, -24, 24, 34);
        ctx.fillStyle = wPal.highlight;
        ctx.fillRect(-16, -33, 32, 12);
        ctx.strokeRect(-16, -33, 32, 12);
        break;
  }
      case 'orcHut': {
        ctx.translate(x, y);
        this._drawAnimeBuilding(ctx, {
          w: 32,
          h: 18,
          wallHex: '#9c714c',
          roofHex: '#6b4228',
          trimHex: '#e07a3d',
          chimney: false
    });
        break;
  }
      case 'ropeBridge': {
        ctx.strokeStyle = '#5c3c22';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(lm.x1, lm.y1);
        ctx.lineTo(lm.x2, lm.y2);
        ctx.stroke();
        ctx.strokeStyle = '#d49d5e';
        ctx.lineWidth = 4.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(lm.x1, lm.y1);
        ctx.lineTo(lm.x2, lm.y2);
        ctx.stroke();
        ctx.setLineDash([]);
        break;
  }
      case 'treehouse': {
        ctx.translate(x, y);
        const s = lm.big ? 1.25 : 1;
        ctx.scale(s, s);
        ctx.fillStyle = 'rgba(18, 22, 48, 0.25)';
        ctx.beginPath();
        ctx.ellipse(6, 16, 32, 20, 0, 0, Math.PI * 2);
        ctx.fill();
        this._drawGhibliTree(ctx, pal.treeFoliage[0], 1.55, 7);
        this._drawAnimeBuilding(ctx, {
          w: 24,
          h: 15,
          wallHex: '#b8824d',
          roofHex: '#6e944d',
          trimHex: '#fde047',
          chimney: false
    });
        break;
  }
      case 'giantMushroom': {
        ctx.translate(x, y);
        const r = lm.r;
        const mCap = celPalette(lm.cap);
        const stem = celPalette('#faecd8');
        ctx.fillStyle = 'rgba(20, 22, 50, 0.24)';
        ctx.beginPath();
        ctx.ellipse(5, 14, r * 0.85, r * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        // Glowing underside aura
        ctx.fillStyle = 'rgba(244, 168, 255, 0.35)';
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.25, r * 0.92, r * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = stem.base;
        ctx.strokeStyle = stem.outline;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-r * 0.22, -r * 0.28, r * 0.44, r * 0.58, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = mCap.base;
        ctx.strokeStyle = mCap.outline;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.36, r, r * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Top-left rim highlight
        ctx.fillStyle = mCap.highlight;
        ctx.beginPath();
        ctx.ellipse(-r * 0.26, -r * 0.54, r * 0.42, r * 0.2, -0.35, 0, Math.PI * 2);
        ctx.fill();

        // Cream spots
        ctx.fillStyle = '#fff5fb';
        [[-0.45, -0.42, 0.15], [0.35, -0.48, 0.14], [0.05, -0.22, 0.14], [-0.15, -0.60, 0.1]].forEach(([sx, sy, sr]) => {
          ctx.beginPath();
          ctx.arc(sx * r, sy * r, sr * r, 0, Math.PI * 2);
          ctx.fill();
    });
        break;
  }
      case 'fairyCottage': {
        ctx.translate(x, y);
        this._drawAnimeBuilding(ctx, {
          w: 28,
          h: 18,
          wallHex: '#fcf0fa',
          roofHex: '#b45ad9',
          trimHex: '#5eead4',
          chimney: true
    });
        break;
  }
      case 'snowPeak': {
        ctx.translate(x, y);
        const r = lm.r;
        const mtn = celPalette('#6b7785');
        ctx.fillStyle = 'rgba(20, 22, 50, 0.25)';
        ctx.beginPath();
        ctx.ellipse(8, 14, r * 0.9, r * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = mtn.base;
        ctx.strokeStyle = mtn.outline;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-r, 12);
        ctx.lineTo(-r * 0.1, -r * 0.95);
        ctx.lineTo(r, 12);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = mtn.shadow;
        ctx.beginPath();
        ctx.moveTo(-r * 0.1, -r * 0.95);
        ctx.lineTo(r, 12);
        ctx.lineTo(0, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-r * 0.45, -r * 0.35);
        ctx.lineTo(-r * 0.1, -r * 0.95);
        ctx.lineTo(r * 0.38, -r * 0.36);
        ctx.lineTo(r * 0.1, -r * 0.22);
        ctx.lineTo(-r * 0.18, -r * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
  }
      case 'dwarvenForge': {
        ctx.translate(x, y);
        const st = celPalette('#64605c');
        ctx.fillStyle = 'rgba(20, 22, 50, 0.28)';
        ctx.fillRect(-34, -8, 72, 42);
        ctx.fillStyle = st.base;
        ctx.strokeStyle = st.outline;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(-36, -18, 72, 42, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#292524';
        ctx.fillRect(-16, 4, 32, 20);
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(-10, 8, 20, 14);
        ctx.fillStyle = st.shadow;
        ctx.fillRect(10, -40, 18, 26);
        ctx.strokeRect(10, -40, 18, 26);
        break;
  }
      case 'mineEntrance': {
        ctx.translate(x, y);
        const st = celPalette('#64748b');
        ctx.fillStyle = st.base;
        ctx.strokeStyle = st.outline;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 24, Math.PI, 0);
        ctx.lineTo(24, 14);
        ctx.lineTo(-24, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(0, 4, 12, Math.PI, 0);
        ctx.lineTo(12, 14);
        ctx.lineTo(-12, 14);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-6, 12); ctx.lineTo(-6, 32);
        ctx.moveTo(6, 12); ctx.lineTo(6, 32);
        ctx.stroke();
        break;
  }
      case 'millStream': {
        ctx.translate(x, y);
        ctx.fillStyle = '#4cc4d4';
        ctx.fillRect(-16, -42, 32, 84);
        break;
  }
      case 'stoneHall': {
        ctx.translate(x, y);
        this._drawAnimeBuilding(ctx, {
          w: 40,
          h: 24,
          wallHex: pal.wall,
          roofHex: pal.roof[0],
          trimHex: pal.trim
    });
        break;
  }
      case 'lagoon': {
        ctx.translate(x, y);
        ctx.fillStyle = '#24b5c4';
        ctx.beginPath();
        ctx.ellipse(0, 0, lm.rx, lm.ry, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#7ef2fa';
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.ellipse(-8, -4, lm.rx * 0.72, lm.ry * 0.72, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        break;
  }
      case 'lighthouse': {
        ctx.translate(x, y);
        const lh = celPalette('#faf8f5');
        ctx.fillStyle = 'rgba(20, 22, 50, 0.24)';
        ctx.beginPath();
        ctx.ellipse(6, 12, 22, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = lh.base;
        ctx.strokeStyle = lh.outline;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-12, 10);
        ctx.lineTo(-7, -38);
        ctx.lineTo(7, -38);
        ctx.lineTo(12, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e85d75';
        ctx.fillRect(-10, -14, 20, 10);
        ctx.fillRect(-8, -32, 16, 8);
        ctx.fillStyle = '#fef08a';
        ctx.strokeStyle = '#d97706';
        ctx.beginPath();
        ctx.arc(0, -40, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
  }
      case 'shellHouse': {
        ctx.translate(x, y);
        const cols = ['#f2748b', '#4bb5d4', '#a77be0', '#f0b84f'];
        const sh = celPalette(cols[lm.hue % cols.length]);
        ctx.fillStyle = 'rgba(20, 22, 50, 0.22)';
        ctx.beginPath();
        ctx.ellipse(3, 10, 20, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = sh.base;
        ctx.strokeStyle = sh.outline;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 4, 18, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, -3, 3.2, 0, Math.PI * 2);
        ctx.fill();
        break;
  }
      case 'lavaRivers': {
        ctx.strokeStyle = '#7f1d1d';
        ctx.lineWidth = 24;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -120);
        ctx.quadraticCurveTo(30, 0, -145, 130);
        ctx.moveTo(10, -30);
        ctx.quadraticCurveTo(95, 45, 160, 110);
        ctx.stroke();
        ctx.strokeStyle = '#fb7124';
        ctx.lineWidth = 10;
        ctx.stroke();
        break;
  }
      case 'obsidianFortress': {
        ctx.translate(x, y);
        const ob = celPalette('#36283d');
        ctx.fillStyle = 'rgba(10, 8, 16, 0.42)';
        ctx.beginPath();
        ctx.ellipse(6, 14, 58, 34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = ob.base;
        ctx.strokeStyle = ob.outline;
        ctx.lineWidth = 2.4;
        ctx.fillRect(-44, -22, 88, 44);
        ctx.strokeRect(-44, -22, 88, 44);
        [[-38, -22, 48], [0, -28, 66], [38, -22, 48]].forEach(([sx, sy, h]) => {
          ctx.fillStyle = ob.shadow;
          ctx.beginPath();
          ctx.moveTo(sx - 14, sy + 14);
          ctx.lineTo(sx, sy - h);
          ctx.lineTo(sx + 14, sy + 14);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
    });
        ctx.fillStyle = '#fb7124';
        ctx.fillRect(-6, 0, 12, 22);
        break;
  }
      case 'obsidianSpire': {
        ctx.translate(x, y);
        const ob = celPalette('#36283d');
        ctx.fillStyle = ob.shadow;
        ctx.strokeStyle = ob.outline;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-14, 14);
        ctx.lineTo(0, -34);
        ctx.lineTo(14, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(-3, -2, 6, 12);
        break;
  }
      case 'marketStall': {
        ctx.translate(x, y);
        const aw = celPalette(lm.color || '#e11d48');
        ctx.fillStyle = 'rgba(20, 22, 50, 0.22)';
        ctx.fillRect(-14, -4, 32, 20);
        ctx.fillStyle = '#faf5ea';
        ctx.strokeStyle = aw.outline;
        ctx.lineWidth = 1.8;
        ctx.fillRect(-16, -8, 32, 18);
        ctx.strokeRect(-16, -8, 32, 18);

        ctx.fillStyle = aw.base;
        ctx.beginPath();
        ctx.roundRect(-19, -13, 38, 13, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fffbeb';
        ctx.fillRect(-11, -12, 6, 11);
        ctx.fillRect(5, -12, 6, 11);
        break;
  }
      case 'guildHall': {
        ctx.translate(x, y);
        this._drawAnimeBuilding(ctx, {
          w: 76,
          h: 36,
          wallHex: pal.wall,
          roofHex: pal.trim,
          trimHex: pal.roof[0],
          chimney: true,
          archedRoof: true
    });
        break;
  }
      case 'marbleHouse': {
        ctx.translate(x, y);
        this._drawAnimeBuilding(ctx, {
          w: 30,
          h: 19,
          wallHex: pal.wall,
          roofHex: pal.roof[lm.variant % pal.roof.length],
          trimHex: pal.trim
    });
        break;
  }
  }
    ctx.restore();
  }

  _drawProp(ctx, pr, style, pal) {
    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.scale(pr.scale, pr.scale);

    if (style === 'abyssal') {
      const rock = celPalette('#45343c');
      ctx.fillStyle = rock.base;
      ctx.strokeStyle = rock.outline;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-10, 6);
      ctx.lineTo(-4, -10);
      ctx.lineTo(8, -6);
      ctx.lineTo(12, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
  } else if (style === 'coralcrest') {
      const cols = ['#f2748b', '#e880b8', '#f0a64d'];
      const cPal = celPalette(cols[pr.variant % cols.length]);
      ctx.fillStyle = cPal.base;
      ctx.strokeStyle = cPal.outline;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(-4, 0, 6, 0, Math.PI * 2);
      ctx.arc(5, -2, 5, 0, Math.PI * 2);
      ctx.arc(0, -6, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
  } else if (style === 'feybloom') {
      const capC = celPalette(pr.variant === 0 ? '#d9579b' : '#4ab8b2');
      ctx.fillStyle = '#faeadd';
      ctx.strokeStyle = capC.outline;
      ctx.lineWidth = 1.4;
      ctx.fillRect(-2.5, -2, 5, 9);
      ctx.strokeRect(-2.5, -2, 5, 9);
      ctx.fillStyle = capC.base;
      ctx.beginPath();
      ctx.ellipse(0, -5, 10, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff5fb';
      ctx.beginPath();
      ctx.arc(-3, -6, 1.8, 0, Math.PI * 2);
      ctx.arc(3, -4, 1.5, 0, Math.PI * 2);
      ctx.fill();
  } else if (style === 'stonehammer') {
      if (pr.variant === 0) {
        const rk = celPalette('#7e8b99');
        ctx.fillStyle = rk.base;
        ctx.strokeStyle = rk.outline;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 2, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
  } else {
        this._drawGhibliTree(ctx, pal.treeFoliage[pr.variant % pal.treeFoliage.length], 0.95, 5);
  }
  } else if (style === 'gromgar') {
      if (pr.variant === 0) {
        const rk = celPalette('#755c47');
        ctx.fillStyle = rk.base;
        ctx.strokeStyle = rk.outline;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 2, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
  } else {
        this._drawGhibliTree(ctx, pal.treeFoliage[pr.variant % pal.treeFoliage.length], 0.9, 5);
  }
  } else {
      const fCol = pal.treeFoliage[pr.variant % pal.treeFoliage.length];
      this._drawGhibliTree(ctx, fCol, 1.0, 6 + (pr.variant % 3));
  }
    ctx.restore();
  }
}
