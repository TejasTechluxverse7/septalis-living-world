// TerrainBuilder: Pure Continuous Island Heightmap (shared Sim->3D), Multi-LOD Vertex-Colored Meshes & Shore-Distance Ocean Map

import * as THREE from 'three';
import { WORLD_H, WORLD_W } from '../data.js';
import { getPaperGrainCanvas } from '../art/ArtBible.js';

function hash2(x, y, seed) {
  let n = Math.sin(x * 0.031 + y * 0.047 + seed * 1.13) * 43758.5453;
  return n - Math.floor(n);
}

function fbm2D(x, y, seed) {
  const s1 = Math.sin(x * 0.017 + seed) * Math.cos(y * 0.019 - seed * 0.7);
  const s2 = Math.sin((x + y) * 0.034 + seed * 1.9) * 0.5;
  const s3 = Math.cos((x - y) * 0.062 - seed * 0.4) * 0.25;
  return (s1 + s2 + s3) / 1.75; // -1 .. 1
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1e-5)));
  return t * t * (3 - 2 * t);
}

const _tmpColorA = new THREE.Color();
const _tmpColorB = new THREE.Color();
const _tmpColorC = new THREE.Color();

export class TerrainBuilder {
  constructor(world) {
    this.world = world;
    this.islands = world.islands;
    this.islandGroups = []; // { island, group, lodHigh, lodMed, lodLow, currentLod }
    this.grainTexture = this._createPaperGrainTexture();
    this.shoreDistanceTexture = this._bakeShoreDistanceTexture();
    this.sharedMaterial = null;
    this.lowMaterial = null;
  }

  _createPaperGrainTexture() {
    // Multiplicative WebGL paper grain must stay bright (~0.94..1.0) instead of #808080 soft-light base
    const src = getPaperGrainCanvas((w, h) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return c;
    });
    const bright = document.createElement('canvas');
    bright.width = src.width;
    bright.height = src.height;
    const bctx = bright.getContext('2d');
    bctx.fillStyle = '#faf8f2';
    bctx.fillRect(0, 0, bright.width, bright.height);
    bctx.globalAlpha = 0.14;
    bctx.drawImage(src, 0, 0);
    bctx.globalAlpha = 1;

    const tex = new THREE.CanvasTexture(bright);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.repeat.set(9, 9);
    return tex;
  }

  // Pure function shared cleanly with RendererBridge, PropFactory, VFX3D & CameraRigs
  sampleIslandInfo(wx, wz) {
    let bestIsl = null;
    let bestRatio = 99;
    let bestDist = Infinity;
    let bestShoreR = 400;

    for (let i = 0; i < this.islands.length; i++) {
      const isl = this.islands[i];
      const dx = wx - isl.x;
      const dz = wz - isl.y;
      const maxBound = isl.radius * 1.45;
      if (dx > maxBound || dx < -maxBound || dz > maxBound || dz < -maxBound) continue;
      const dist = Math.hypot(dx, dz);
      const theta = Math.atan2(dz, dx);
      const shoreR = isl.getRadiusAt(theta);
      const ratio = dist / (shoreR || 1);
      if (ratio < bestRatio) {
        bestRatio = ratio;
        bestIsl = isl;
        bestDist = dist;
        bestShoreR = shoreR;
      }
    }

    return { isl: bestIsl, ratio: bestRatio, dist: bestDist, shoreR: bestShoreR };
  }

  isLavaAt(wx, wz, isl = null) {
    if (!isl) {
      const info = this.sampleIslandInfo(wx, wz);
      isl = info.isl;
      if (!isl) return false;
    }
    if (isl.theme.landmarkStyle !== 'abyssal') return false;
    const lx = wx - isl.x;
    const lz = wz - isl.y;
    const rCenter = Math.hypot(lx, lz);
    if (rCenter < 42) return true; // Central caldera pool
    // 3 winding lava branches matching Abyssal Reach layout
    const b1 = Math.abs(lz - Math.sin(lx * 0.025) * 28 - 55) < 12 && lx > -180 && lx < 160;
    const b2 = Math.abs(lx - Math.cos(lz * 0.028) * 26 - 20) < 11 && lz > 0 && lz < 210;
    const b3 = Math.abs(lx + lz * 0.7) < 10 && lx > -170 && lx < 20 && lz > 0;
    return b1 || b2 || b3;
  }

  getHeightAt(wx, wz) {
    const { isl, ratio } = this.sampleIslandInfo(wx, wz);
    if (!isl || ratio > 1.32) return -18;

    const lx = wx - isl.x;
    const lz = wz - isl.y;
    const style = isl.theme.landmarkStyle;

    // Seabed shelf -> beach slope -> inland height
    if (ratio > 1.04) {
      const t = smoothstep(1.32, 1.04, ratio);
      return -18 + t * 14.5; // -18 .. -3.5 seabed shelf
    }

    const landBlend = smoothstep(1.04, 0.88, ratio);
    let h = -3.5 + landBlend * 7.2; // -3.5 at reef up to +3.7 beach lip

    const inner = smoothstep(0.95, 0.35, ratio);
    const hill = fbm2D(wx, wz, isl.seed) * 6.5 * inner;

    if (style === 'concordia') {
      // Stepped white-stone terrace city flat plaza so markets/halls sit cleanly
      const centerFlat = smoothstep(0.65, 0.42, ratio);
      h = -3.5 + smoothstep(1.04, 0.82, ratio) * 9.0 + centerFlat * 2.2;
    } else if (style === 'stonehammer') {
      // Dramatic snow-capped northern crags + central dwarven forge terrace
      const peak1 = Math.max(0, 1 - Math.hypot(lx + 105, lz + 135) / 115) * 64;
      const peak2 = Math.max(0, 1 - Math.hypot(lx - 10, lz + 165) / 130) * 78;
      const peak3 = Math.max(0, 1 - Math.hypot(lx - 125, lz + 125) / 108) * 58;
      const forgeFlat = smoothstep(125, 65, Math.hypot(lx + 35, lz - 25));
      const baseMtn = Math.max(peak1, peak2, peak3);
      h += Math.max(0, hill) * 0.7 + inner * 6.0 + baseMtn * (1 - forgeFlat * 0.85);
    } else if (style === 'abyssal') {
      // Volcanic slopes + raised obsidian fortress bluff + sunken glowing caldera & lava channels
      const ridge = smoothstep(0.88, 0.25, ratio) * 24 + Math.max(0, fbm2D(wx, wz, isl.seed + 7)) * 12 * inner;
      h += ridge;
      const fortFlat = smoothstep(95, 45, Math.hypot(lx + 15, lz + 95));
      h = h * (1 - fortFlat) + 26 * fortFlat;
      if (this.isLavaAt(wx, wz, isl)) {
        h = 2.6; // Magma flowing through sunken volcanic trenches above waterline
      }
    } else if (style === 'sylvanis') {
      // Emerald Great Tree hill + eastern waterfall cliff bluff
      const treeMound = Math.max(0, 1 - Math.hypot(lx, lz + 20) / 140) * 14;
      const cliffMound = Math.max(0, 1 - Math.hypot(lx - 165, lz + 90) / 110) * 26;
      h += inner * 8.0 + hill + Math.max(treeMound, cliffMound);
    } else if (style === 'coralcrest') {
      // Inner turquoise lagoon carved cleanly below sea level + rocky northeast lighthouse cliff
      const lagDist = Math.hypot((lx + 20) / 115, (lz - 20) / 85);
      const lagoonDip = smoothstep(1.15, 0.45, lagDist) * 7.2;
      const lightBluff = Math.max(0, 1 - Math.hypot(lx - 140, lz + 115) / 88) * 16;
      h += inner * 4.2 + lightBluff - lagoonDip;
    } else {
      // Valoria, Grom'gar, Wildwood, Feybloom gentle hills
      h += inner * 8.5 + hill;
    }

    // Smooth flatten around docks so ships dock flush with coastline stairs
    for (let d = 0; d < isl.docks.length; d++) {
      const dk = isl.docks[d];
      const dd = Math.hypot(wx - dk.landX, wz - dk.landY);
      if (dd < 46) {
        const flatten = smoothstep(46, 16, dd);
        h = h * (1 - flatten) + 3.2 * flatten;
      }
    }

    return h;
  }

  _bakeShoreDistanceTexture() {
    const w = 384;
    const h = 256;
    const data = new Uint8Array(w * h * 4);
    for (let py = 0; py < h; py++) {
      const wz = (py / (h - 1)) * WORLD_H;
      for (let px = 0; px < w; px++) {
        const wx = (px / (w - 1)) * WORLD_W;
        const { isl, dist, shoreR } = this.sampleIslandInfo(wx, wz);
        const signedDist = isl ? (dist - shoreR) : 999; // <0 land, >0 ocean
        // R: coast proximity (1.0 at shoreline -> 0 at >=220u sea)
        const foamZone = 1 - smoothstep(-10, 150, signedDist);
        // G: turquoise shallow reef shelf
        const shallow = 1 - smoothstep(0, 260, signedDist);
        // B: lagoon / reef highlight
        const reef = isl?.id === 'coralcrest' || isl?.id === 'feybloom' ? 220 : 120;
        const idx = (py * w + px) * 4;
        data[idx] = Math.round(foamZone * 255);
        data[idx + 1] = Math.round(shallow * 255);
        data[idx + 2] = reef;
        data[idx + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return tex;
  }

  _buildIslandGeometry(isl, segs) {
    const halfSpan = isl.radius * 1.30;
    const size = halfSpan * 2;
    const vertsPerRow = segs + 1;
    const vertCount = vertsPerRow * vertsPerRow;

    const positions = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices = [];

    const sandC = _tmpColorA.set(isl.theme.sand || '#e6d8b8');
    const groundC = _tmpColorB.set(isl.theme.ground || '#6da34d');
    const accentC = _tmpColorC.set(isl.theme.groundAccent || '#52803e');
    const cliffC = new THREE.Color(isl.theme.cliff || '#6b5e4a');
    const snowC = new THREE.Color('#f1f5f9');
    const lavaC = new THREE.Color('#ff571a');
    const curC = new THREE.Color();
    const style = isl.theme.landmarkStyle;

    let vIdx = 0;
    for (let iz = 0; iz <= segs; iz++) {
      const fz = iz / segs;
      const lz = (fz - 0.5) * size;
      const wz = isl.y + lz;

      for (let ix = 0; ix <= segs; ix++) {
        const fx = ix / segs;
        const lx = (fx - 0.5) * size;
        const wx = isl.x + lx;

        const y = this.getHeightAt(wx, wz);
        const theta = Math.atan2(lz, lx);
        const ratio = Math.hypot(lx, lz) / (isl.getRadiusAt(theta) || 1);

        positions[vIdx * 3] = lx;
        positions[vIdx * 3 + 1] = y;
        positions[vIdx * 3 + 2] = lz;
        uvs[vIdx * 2] = fx * 4;
        uvs[vIdx * 2 + 1] = fz * 4;

        // Paint vertex colors matching island theme + height
        const nVal = fbm2D(wx * 1.4, wz * 1.4, isl.seed) * 0.5 + 0.5;
        if (this.isLavaAt(wx, wz, isl)) {
          curC.copy(lavaC);
        } else if (style === 'stonehammer' && y > 34) {
          curC.copy(cliffC).lerp(snowC, smoothstep(34, 48, y));
        } else if (y < 2.5 || ratio > 0.90) {
          curC.copy(sandC).lerp(cliffC, smoothstep(2.0, -5.0, y));
        } else {
          curC.copy(groundC).lerp(accentC, nVal * 0.65);
          if (style === 'concordia' && ratio < 0.56) {
            curC.set('#dcd5c4').lerp(accentC, nVal * 0.22);
          } else if (style === 'valoria' && lx < -15 && lz > 35) {
            curC.lerp(accentC, 0.7); // Golden wheat patchwork in southwest Valoria
          }
        }

        // Convert to linear space cleanly
        colors[vIdx * 3] = curC.r;
        colors[vIdx * 3 + 1] = curC.g;
        colors[vIdx * 3 + 2] = curC.b;
        vIdx++;
      }
    }

    for (let iz = 0; iz < segs; iz++) {
      for (let ix = 0; ix < segs; ix++) {
        const a = iz * vertsPerRow + ix;
        const b = a + 1;
        const c = a + vertsPerRow;
        const d = c + 1;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  }

  buildAll(scene, lightingRig) {
    this.sharedMaterial = lightingRig.createToonMaterial({
      vertexColors: true,
      map: this.grainTexture
    });
    this.lowMaterial = new THREE.MeshBasicMaterial({
      vertexColors: true
    });

    for (let i = 0; i < this.islands.length; i++) {
      const isl = this.islands[i];
      const group = new THREE.Group();
      group.position.set(isl.x, 0, isl.y);
      group.matrixAutoUpdate = false;
      group.updateMatrix();

      const meshHigh = new THREE.Mesh(this._buildIslandGeometry(isl, 84), this.sharedMaterial);
      meshHigh.receiveShadow = true;
      meshHigh.castShadow = false;
      meshHigh.matrixAutoUpdate = false;

      const meshMed = new THREE.Mesh(this._buildIslandGeometry(isl, 42), this.sharedMaterial);
      meshMed.receiveShadow = true;
      meshMed.visible = false;
      meshMed.matrixAutoUpdate = false;

      const meshLow = new THREE.Mesh(this._buildIslandGeometry(isl, 18), this.lowMaterial);
      meshLow.visible = false;
      meshLow.matrixAutoUpdate = false;

      group.add(meshHigh, meshMed, meshLow);
      scene.add(group);

      this.islandGroups.push({
        island: isl,
        group,
        meshHigh,
        meshMed,
        meshLow
      });
    }
  }

  updateLOD(camX, camZ) {
    for (let i = 0; i < this.islandGroups.length; i++) {
      const entry = this.islandGroups[i];
      const d = Math.hypot(entry.island.x - camX, entry.island.y - camZ);
      const useLow = d > 3100;
      const useMed = !useLow && d > 1650;
      entry.meshHigh.visible = !useLow && !useMed;
      entry.meshMed.visible = useMed;
      entry.meshLow.visible = useLow;
    }
  }

  dispose() {
    this.grainTexture?.dispose();
    this.shoreDistanceTexture?.dispose();
    this.sharedMaterial?.dispose();
    this.lowMaterial?.dispose();
    for (const g of this.islandGroups) {
      g.meshHigh.geometry.dispose();
      g.meshMed.geometry.dispose();
      g.meshLow.geometry.dispose();
    }
  }
}
