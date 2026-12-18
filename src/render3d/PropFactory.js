// PropFactory: Instanced Island Flora/Rocks/Grass, Merged Mediterranean/Biome Landmarks, Animated Mills/Beams, Ships & 40 Seagull Boids

import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { WORLD_H, WORLD_W } from '../data.js';
import { KINGDOMS_DATA } from '../data/kingdoms.js';

function mergeParts(parts) {
  const prepped = parts.map((g) => {
    const nonIdx = g.index ? g.toNonIndexed() : g;
    nonIdx.deleteAttribute('uv');
    return nonIdx;
  });
  const merged = BufferGeometryUtils.mergeGeometries(prepped, false);
  for (const g of prepped) g.dispose();
  merged.computeVertexNormals();
  return merged;
}

function tintGeometry(geom, hex) {
  const c = new THREE.Color(hex);
  const pos = geom.getAttribute('position');
  const cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  geom.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geom;
}

const _m4 = new THREE.Matrix4();
const _vPos = new THREE.Vector3();
const _vScale = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();

export class PropFactory {
  constructor(scene, world, terrain, lighting) {
    this.scene = scene;
    this.world = world;
    this.terrain = terrain;
    this.lighting = lighting;

    this.toonMat = lighting.createToonMaterial({ vertexColors: true });
    this.nightWindowMat = lighting.createToonMaterial({
      color: '#2c3040',
      emissive: '#ffb84d',
      emissiveIntensity: 0
    });
    this.emissiveLavaMat = new THREE.MeshBasicMaterial({ color: '#ff5c1a' });
    this.feyGlowMat = new THREE.MeshBasicMaterial({ color: '#f0abfc', transparent: true, opacity: 0.78 });
    this.waterFallMat = new THREE.MeshBasicMaterial({ color: '#8be9fd', transparent: true, opacity: 0.85, side: THREE.DoubleSide });

    this.instancedBatches = []; // { mesh, points: [{ x, y, z, scale }], maxDist }
    this.islandStaticGroups = []; // { island, group }
    this.animatedItems = []; // { kind, mesh, basePos, phase, speed }
    this.lighthouseBeams = [];

    this._shipMeshPool = [];
    this._boatGeo = null;
    this._gullInst = null;
    this._gullData = [];

    this._buildIslandArchitectureAndProps();
    this._buildShipsAndGulls();
  }

  _buildTreeGeometry(style) {
    const parts = [];
    const trunkHex = style === 'sylvanis' ? '#d6d3d1' : style === 'feybloom' ? '#70587c' : '#6b472b';
    const leafHex =
      style === 'sylvanis' ? '#2d8a68'
      : style === 'feybloom' ? '#c026d3'
      : style === 'wildwood' ? '#2e6f40'
      : style === 'coralcrest' ? '#4ca864'
      : style === 'abyssal' ? '#2c2530'
      : '#569446';

    const trunk = tintGeometry(new THREE.CylinderGeometry(1.4, 2.2, 11, 6), trunkHex);
    trunk.translate(0, 5.5, 0);
    parts.push(trunk);

    if (style === 'abyssal') {
      // Jagged basalt shard instead of foliage
      const shard = tintGeometry(new THREE.ConeGeometry(4.5, 16, 5), '#2b2433');
      shard.translate(0, 8, 0);
      parts.push(shard);
    } else if (style === 'feybloom') {
      // Bioluminescent mushroom tree
      const cap = tintGeometry(new THREE.SphereGeometry(7.2, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), leafHex);
      cap.translate(0, 10, 0);
      parts.push(cap);
    } else {
      // Ghibli cloud-cluster canopy blobs
      const puffs = [[0, 15, 0, 6.8], [-4.2, 12.5, 2.5, 5.0], [4.0, 13.0, -2.2, 5.2], [1.2, 17.5, 1.5, 4.5]];
      for (const [px, py, pz, pr] of puffs) {
        const s = tintGeometry(new THREE.IcosahedronGeometry(pr, 1), leafHex);
        s.translate(px, py, pz);
        parts.push(s);
      }
    }
    return mergeParts(parts);
  }

  _buildBuildingGeometry(kind, roofHex = '#c75a4c', bannerHex = '#3b6ea5') {
    const parts = [];
    const add = (geom, hex, tx = 0, ty = 0, tz = 0, ry = 0) => {
      if (ry) geom.rotateY(ry);
      geom.translate(tx, ty, tz);
      parts.push(tintGeometry(geom, hex));
    };

    if (kind === 'cottage' || kind === 'marbleHouse' || kind === 'fairyCottage' || kind === 'stoneHall') {
      const w = kind === 'marbleHouse' ? 22 : 18;
      const h = kind === 'marbleHouse' ? 16 : 13;
      const d = kind === 'marbleHouse' ? 20 : 16;
      const wallC = kind === 'stoneHall' ? '#78716c' : kind === 'fairyCottage' ? '#fce7f3' : '#f4efe6';
      const rCol = kind === 'marbleHouse' ? '#d4745a' : kind === 'fairyCottage' ? '#a855f7' : kind === 'stoneHall' ? '#475569' : roofHex;
      add(new THREE.BoxGeometry(w, h, d), wallC, 0, h * 0.5, 0);
      add(new THREE.ConeGeometry(w * 0.85, 11, 4), rCol, 0, h + 5.2, 0, Math.PI * 0.25);
      add(new THREE.BoxGeometry(4, 6.5, 1), '#5c3c28', 0, 3.25, d * 0.5 + 0.2);
      if (kind === 'marbleHouse') {
        add(new THREE.BoxGeometry(w + 1.5, 1.5, d + 1.5), '#e2b54f', 0, h + 0.2, 0);
      }
    } else if (kind === 'castle' || kind === 'guildHall' || kind === 'obsidianFortress') {
      const isObs = kind === 'obsidianFortress';
      const isGuild = kind === 'guildHall';
      const wallC = isObs ? '#241d2e' : isGuild ? '#efeae0' : '#94a3b8';
      const roofC = isObs ? '#b91c1c' : isGuild ? '#d97706' : '#2563eb';
      add(new THREE.BoxGeometry(52, 26, 42), wallC, 0, 13, 0);
      // Corner turrets
      [[-25, -20], [25, -20], [-25, 20], [25, 20]].forEach(([tx, tz]) => {
        add(new THREE.CylinderGeometry(6.5, 7.5, 36, 8), wallC, tx, 18, tz);
        add(new THREE.ConeGeometry(8.5, 15, 8), roofC, tx, 42, tz);
      });
      // Center keep spire + gold banner trim
      add(new THREE.BoxGeometry(24, 38, 22), wallC, 0, 19, -4);
      add(new THREE.ConeGeometry(16, 18, 4), bannerHex, 0, 46, -4, Math.PI * 0.25);
      add(new THREE.BoxGeometry(10, 12, 2), isObs ? '#ff4818' : '#3d2817', 0, 6, 21.2);
    } else if (kind === 'elvenSpire') {
      add(new THREE.CylinderGeometry(4.5, 7.5, 34, 8), '#f8fafc', 0, 17, 0);
      add(new THREE.ConeGeometry(6.5, 18, 8), '#2dd4bf', 0, 43, 0);
      add(new THREE.CylinderGeometry(9, 9, 2, 10), '#e2b54f', 0, 18, 0);
    } else if (kind === 'greatTree') {
      add(new THREE.CylinderGeometry(11, 18, 38, 8), '#6b472b', 0, 19, 0);
      [[0, 48, 0, 30], [-22, 38, 8, 20], [22, 40, -10, 22], [0, 35, 20, 18]].forEach(([x, y, z, r]) => {
        add(new THREE.IcosahedronGeometry(r, 1), '#1f7a5c', x, y, z);
      });
    } else if (kind === 'windmillBase') {
      add(new THREE.CylinderGeometry(7, 11, 30, 8), '#f5efe6', 0, 15, 0);
      add(new THREE.ConeGeometry(9.5, 11, 8), '#b94a3e', 0, 35, 0);
    } else if (kind === 'watchtower' || kind === 'obsidianSpire') {
      const col = kind === 'obsidianSpire' ? '#1f1826' : '#785032';
      add(new THREE.CylinderGeometry(5, 7.5, 30, 6), col, 0, 15, 0);
      if (kind === 'obsidianSpire') add(new THREE.ConeGeometry(6, 16, 6), '#ea580c', 0, 38, 0);
      else add(new THREE.BoxGeometry(15, 4, 15), '#92400e', 0, 29, 0);
    } else if (kind === 'orcHut') {
      add(new THREE.ConeGeometry(16, 19, 7), '#7c4d2b', 0, 9.5, 0);
      add(new THREE.BoxGeometry(6, 8, 2), '#291c14', 0, 4, 11);
    } else if (kind === 'treehouse') {
      add(new THREE.CylinderGeometry(7, 11, 24, 7), '#5e3c23', 0, 12, 0);
      add(new THREE.CylinderGeometry(17, 17, 2.5, 8), '#9a6b3f', 0, 23, 0);
      add(new THREE.BoxGeometry(16, 12, 14), '#85583a', 0, 30, 0);
      add(new THREE.ConeGeometry(14, 10, 4), '#2e6f40', 0, 41, 0, Math.PI * 0.25);
    } else if (kind === 'giantMushroom') {
      add(new THREE.CylinderGeometry(7, 10, 26, 7), '#e9d5ff', 0, 13, 0);
      add(new THREE.SphereGeometry(22, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.52), roofHex, 0, 25, 0);
    } else if (kind === 'dwarvenForge') {
      add(new THREE.BoxGeometry(36, 20, 28), '#57534e', 0, 10, 0);
      add(new THREE.CylinderGeometry(5, 6, 36, 6), '#44403c', 12, 20, -6); // Smokestack
      add(new THREE.BoxGeometry(10, 9, 4), '#f97316', -8, 4.5, 14.2); // Glowing forge hearth
    } else if (kind === 'lighthouse') {
      add(new THREE.CylinderGeometry(6, 10, 46, 10), '#f8fafc', 0, 23, 0);
      add(new THREE.CylinderGeometry(7, 7, 6, 10), '#ef4444', 0, 18, 0);
      add(new THREE.CylinderGeometry(5.5, 5.5, 7, 8), '#fef08a', 0, 48, 0);
      add(new THREE.ConeGeometry(8, 9, 8), '#1e293b', 0, 56, 0);
    } else if (kind === 'shellHouse') {
      add(new THREE.SphereGeometry(14, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), roofHex, 0, 2, 0);
      add(new THREE.CylinderGeometry(13, 14, 3, 10), '#fde68a', 0, 1.5, 0);
    } else if (kind === 'marketStall') {
      add(new THREE.BoxGeometry(20, 3, 14), '#85583a', 0, 4, 0);
      add(new THREE.BoxGeometry(22, 2, 16), roofHex, 0, 14, 0);
      [[-9, -6], [9, -6], [-9, 6], [9, 6]].forEach(([px, pz]) => add(new THREE.CylinderGeometry(0.7, 0.7, 13, 5), '#5c3c28', px, 6.5, pz));
    } else {
      add(new THREE.BoxGeometry(14, 12, 14), '#cbd5e1', 0, 6, 0);
    }

    return mergeParts(parts);
  }

  _buildIslandArchitectureAndProps() {
    const grassGeo = tintGeometry(new THREE.ConeGeometry(1.8, 4.5, 4), '#65a30d');
    grassGeo.translate(0, 2.25, 0);
    const rockGeo = tintGeometry(new THREE.DodecahedronGeometry(4.2, 0), '#78716c');
    rockGeo.translate(0, 2.2, 0);
    const dockGeo = tintGeometry(new THREE.BoxGeometry(14, 3, 38), '#85583a');
    const torchGeo = tintGeometry(new THREE.CylinderGeometry(0.7, 1.0, 10, 5), '#4b3621');
    torchGeo.translate(0, 5, 0);

    const grassPoints = [];
    const rockPoints = [];
    const dockInstances = [];
    const torchInstances = [];

    for (let i = 0; i < this.world.islands.length; i++) {
      const isl = this.world.islands[i];
      const style = isl.theme.landmarkStyle;
      const kd = KINGDOMS_DATA.find((k) => k.islandId === isl.id);
      const bannerHex = kd?.color || '#d9a441';

      const islGroup = new THREE.Group();
      islGroup.position.set(0, 0, 0);
      this.scene.add(islGroup);
      this.islandStaticGroups.push({ island: isl, group: islGroup });

      // 1. Landmarks (merged cleanly per building)
      const lmGeos = [];
      for (const lm of isl._landmarks) {
        if (lm.type === 'farmField' || lm.type === 'lagoon' || lm.type === 'lavaRivers' || lm.type === 'millStream') continue;
        if (lm.type === 'ropeBridge') {
          const x1 = isl.x + lm.x1, z1 = isl.y + lm.y1;
          const x2 = isl.x + lm.x2, z2 = isl.y + lm.y2;
          const dist = Math.hypot(x2 - x1, z2 - z1);
          const ang = Math.atan2(x2 - x1, z2 - z1);
          const h1 = this.terrain.getHeightAt(x1, z1) + 22;
          const bGeo = tintGeometry(new THREE.BoxGeometry(4.5, 1.2, dist), '#85583a');
          bGeo.rotateY(ang);
          bGeo.translate((x1 + x2) * 0.5, h1, (z1 + z2) * 0.5);
          lmGeos.push(bGeo);
          continue;
        }
        if (lm.type === 'palisade') {
          const wallParts = [];
          const count = 32;
          for (let w = 0; w < count; w++) {
            if (w % 16 === 4) continue; // Gateways north & south
            const a = (w / count) * Math.PI * 2;
            const px = isl.x + Math.cos(a) * (lm.r || 190);
            const pz = isl.y + Math.sin(a) * (lm.r || 190);
            const py = this.terrain.getHeightAt(px, pz);
            const log = tintGeometry(new THREE.BoxGeometry(12, 16, 4.5), '#6b4226');
            log.rotateY(-a + Math.PI * 0.5);
            log.translate(px, py + 7, pz);
            wallParts.push(log);
          }
          lmGeos.push(...wallParts);
          continue;
        }

        const wx = isl.x + lm.x;
        const wz = isl.y + lm.y;
        const wy = this.terrain.getHeightAt(wx, wz);
        const roofHex = lm.cap || lm.color || lm.roof || (lm.hue !== undefined ? ['#fb7185', '#38bdf8', '#a78bfa', '#34d399'][lm.hue % 4] : '#c75a4c');
        const g = this._buildBuildingGeometry(lm.type, roofHex, bannerHex);
        g.translate(wx, wy, wz);
        lmGeos.push(g);

        if (lm.type === 'giantMushroom') {
          const glowRing = new THREE.Mesh(new THREE.TorusGeometry(15, 3.2, 6, 12), this.feyGlowMat);
          glowRing.rotation.x = Math.PI * 0.5;
          glowRing.position.set(wx, wy + 22, wz);
          islGroup.add(glowRing);
        }
      }

      // Concordia walled white stone ring parapet + 4 gate towers + fountain
      if (style === 'concordia') {
        const ringR = 320;
        const segs = 28;
        for (let s = 0; s < segs; s++) {
          if (s % 7 === 0) continue; // 4 main cardinal gateways
          const a = (s / segs) * Math.PI * 2;
          const px = isl.x + Math.cos(a) * ringR;
          const pz = isl.y + Math.sin(a) * ringR;
          const py = this.terrain.getHeightAt(px, pz);
          const wallSeg = tintGeometry(new THREE.BoxGeometry(58, 18, 9), '#ebe6da');
          wallSeg.rotateY(-a + Math.PI * 0.5);
          wallSeg.translate(px, py + 7, pz);
          lmGeos.push(wallSeg);
          const trim = tintGeometry(new THREE.BoxGeometry(58, 2.2, 10), '#e2b54f');
          trim.rotateY(-a + Math.PI * 0.5);
          trim.translate(px, py + 16.5, pz);
          lmGeos.push(trim);
        }
        // Central fountain
        const fY = this.terrain.getHeightAt(isl.x, isl.y);
        const fBasin = tintGeometry(new THREE.CylinderGeometry(20, 22, 6, 12), '#e5e0d4');
        fBasin.translate(isl.x, fY + 2, isl.y);
        lmGeos.push(fBasin);
        const spout = new THREE.Mesh(new THREE.ConeGeometry(4, 15, 8), this.waterFallMat);
        spout.position.set(isl.x, fY + 11, isl.y);
        islGroup.add(spout);
        this.animatedItems.push({ kind: 'fountain', mesh: spout, basePos: spout.position.clone() });
      }

      // Abyssal Reach molten glowing lava caldera & winding rivers
      if (style === 'abyssal') {
        for (let rIdx = 0; rIdx < 3; rIdx++) {
          const baseAng = rIdx * ((Math.PI * 2) / 3) + 0.4;
          for (let seg = 1; seg <= 6; seg++) {
            const dist = 48 + seg * 56;
            const ang = baseAng + Math.sin(seg * 0.65) * 0.14;
            const lx = isl.x + Math.cos(ang) * dist;
            const lz = isl.y + Math.sin(ang) * dist;
            const ly = this.terrain.getHeightAt(lx, lz);
            const stream = new THREE.Mesh(
              new THREE.PlaneGeometry(18 + seg * 1.4, 62),
              this.emissiveLavaMat
            );
            stream.rotation.order = 'YXZ';
            stream.rotation.x = -Math.PI * 0.5;
            stream.rotation.y = -ang + Math.PI * 0.5;
            stream.position.set(lx, ly + 0.9, lz);
            islGroup.add(stream);
          }
        }
      }

      if (lmGeos.length > 0) {
        const mergedLm = mergeParts(lmGeos);
        const lmMesh = new THREE.Mesh(mergedLm, this.toonMat);
        lmMesh.castShadow = true;
        lmMesh.receiveShadow = true;
        lmMesh.matrixAutoUpdate = false;
        islGroup.add(lmMesh);
      }

      // 2. Island Instanced Trees
      if (isl._props.length > 0) {
        const treeGeo = this._buildTreeGeometry(style);
        const treeInst = new THREE.InstancedMesh(treeGeo, this.toonMat, isl._props.length);
        treeInst.castShadow = true;
        treeInst.receiveShadow = true;
        for (let p = 0; p < isl._props.length; p++) {
          const pr = isl._props[p];
          const wx = isl.x + pr.x;
          const wz = isl.y + pr.y;
          const wy = this.terrain.getHeightAt(wx, wz);
          _vPos.set(wx, wy, wz);
          _euler.set(0, p * 1.9, 0);
          _quat.setFromEuler(_euler);
          const sc = (pr.scale || 1) * 1.35;
          _vScale.set(sc, sc, sc);
          _m4.compose(_vPos, _quat, _vScale);
          treeInst.setMatrixAt(p, _m4);

          if (p % 2 === 0) grassPoints.push({ x: wx + 8, z: wz + 6, y: this.terrain.getHeightAt(wx + 8, wz + 6), scale: 1.0 + (p % 3) * 0.3 });
          if (p % 3 === 0) rockPoints.push({ x: wx - 9, z: wz + 4, y: this.terrain.getHeightAt(wx - 9, wz + 4), scale: 0.9 + (p % 4) * 0.25 });
        }
        treeInst.instanceMatrix.needsUpdate = true;
        islGroup.add(treeInst);
        this.instancedBatches.push({ kind: 'trees', mesh: treeInst, island: isl, maxDist: 1400 });
      }

      // 3. Docks & Lights / Torches
      for (const dk of isl.docks) {
        dockInstances.push({
          x: (dk.landX + dk.tipX) * 0.5,
          y: 1.8,
          z: (dk.landY + dk.tipY) * 0.5,
          rotY: -dk.angle + Math.PI * 0.5
        });
      }
      for (const lt of isl.lights) {
        torchInstances.push({
          x: lt.x,
          y: Math.max(2, this.terrain.getHeightAt(lt.x, lt.y)),
          z: lt.y,
          color: lt.color
        });
      }

      // 4. Island Animated Props (Windmills, Waterfall, Lighthouse Beam, Waterwheel, Kingdom Banner)
      for (const ap of isl.animatedProps) {
        if (ap.type === 'windmill') {
          const hub = new THREE.Group();
          const hY = this.terrain.getHeightAt(ap.x, ap.y);
          hub.position.set(ap.x, hY + 28, ap.y + 10);
          const bladeMat = this.toonMat;
          for (let b = 0; b < 4; b++) {
            const blade = new THREE.Mesh(tintGeometry(new THREE.BoxGeometry(3.2, 22, 0.8), '#fef9e7'), bladeMat);
            blade.rotation.z = (b * Math.PI) * 0.5;
            blade.position.set(Math.sin(blade.rotation.z) * -11, Math.cos(blade.rotation.z) * 11, 0);
            hub.add(blade);
          }
          islGroup.add(hub);
          this.animatedItems.push({ kind: 'windmill', mesh: hub, speed: ap.speed || 1.1 });
        } else if (ap.type === 'lighthouseBeam') {
          const beamGeo = new THREE.ConeGeometry(34, 240, 12, 1, true);
          beamGeo.rotateZ(Math.PI * 0.5);
          beamGeo.translate(120, 0, 0);
          const beamMat = new THREE.MeshBasicMaterial({
            color: '#fef08a',
            transparent: true,
            opacity: 0.25,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            depthWrite: false
          });
          const beam = new THREE.Mesh(beamGeo, beamMat);
          const bY = this.terrain.getHeightAt(ap.x, ap.y);
          beam.position.set(ap.x, bY + 48, ap.y);
          islGroup.add(beam);
          this.animatedItems.push({ kind: 'lighthouseBeam', mesh: beam, mat: beamMat });
        } else if (ap.type === 'waterfall') {
          const wfY = this.terrain.getHeightAt(ap.x, ap.y);
          const wf = new THREE.Mesh(new THREE.PlaneGeometry(24, 34), this.waterFallMat);
          wf.position.set(ap.x + 12, wfY - 8, ap.y + 8);
          wf.rotation.x = -0.35;
          islGroup.add(wf);
          this.animatedItems.push({ kind: 'waterfall', mesh: wf, basePos: wf.position.clone() });
        } else if (ap.type === 'waterwheel') {
          const wy = this.terrain.getHeightAt(ap.x, ap.y);
          const wheel = new THREE.Mesh(tintGeometry(new THREE.TorusGeometry(12, 2.2, 6, 12), '#785032'), this.toonMat);
          wheel.position.set(ap.x, wy + 12, ap.y);
          islGroup.add(wheel);
          this.animatedItems.push({ kind: 'waterwheel', mesh: wheel });
        } else if (ap.type === 'banner') {
          const wy = this.terrain.getHeightAt(ap.x, ap.y);
          const flag = new THREE.Mesh(tintGeometry(new THREE.BoxGeometry(8, 5, 0.8), bannerHex), this.toonMat);
          flag.position.set(ap.x, wy + 20, ap.y);
          islGroup.add(flag);
          this.animatedItems.push({ kind: 'banner', mesh: flag, phase: ap.phase || 0 });
        }
      }
    }

    // Build shared cross-island instanced props (Rocks, Grass tufts, Docks, Lamp/Torch bulbs)
    this._buildGlobalInstanced(grassGeo, grassPoints, 120);
    this._buildGlobalInstanced(rockGeo, rockPoints, 350);

    if (dockInstances.length) {
      const dockMesh = new THREE.InstancedMesh(dockGeo, this.toonMat, dockInstances.length);
      dockMesh.receiveShadow = true;
      dockInstances.forEach((d, idx) => {
        _vPos.set(d.x, d.y, d.z);
        _euler.set(0, d.rotY, 0);
        _quat.setFromEuler(_euler);
        _vScale.set(1, 1, 1);
        _m4.compose(_vPos, _quat, _vScale);
        dockMesh.setMatrixAt(idx, _m4);
      });
      dockMesh.instanceMatrix.needsUpdate = true;
      this.scene.add(dockMesh);
    }

    if (torchInstances.length) {
      const postMesh = new THREE.InstancedMesh(torchGeo, this.toonMat, torchInstances.length);
      const bulbGeo = new THREE.SphereGeometry(2.4, 6, 5);
      const bulbMesh = new THREE.InstancedMesh(bulbGeo, this.nightWindowMat, torchInstances.length);
      torchInstances.forEach((t, idx) => {
        _vPos.set(t.x, t.y, t.z);
        _quat.identity();
        _vScale.set(1, 1, 1);
        _m4.compose(_vPos, _quat, _vScale);
        postMesh.setMatrixAt(idx, _m4);

        _vPos.set(t.x, t.y + 11, t.z);
        _m4.compose(_vPos, _quat, _vScale);
        bulbMesh.setMatrixAt(idx, _m4);
      });
      postMesh.instanceMatrix.needsUpdate = true;
      bulbMesh.instanceMatrix.needsUpdate = true;
      this.scene.add(postMesh, bulbMesh);
    }
  }

  _buildGlobalInstanced(geo, points, maxDist) {
    if (!points.length) return;
    const mesh = new THREE.InstancedMesh(geo, this.toonMat, points.length);
    for (let i = 0; i < points.length; i++) {
      const pt = points[i];
      _vPos.set(pt.x, pt.y, pt.z);
      _euler.set(0, i * 1.3, 0);
      _quat.setFromEuler(_euler);
      _vScale.set(pt.scale, pt.scale, pt.scale);
      _m4.compose(_vPos, _quat, _vScale);
      mesh.setMatrixAt(i, _m4);
    }
    mesh.instanceMatrix.needsUpdate = true;
    this.scene.add(mesh);
    this.instancedBatches.push({ kind: 'detail', mesh, points, maxDist });
  }

  _buildShipsAndGulls() {
    // Low-poly stylized sailing boat with cream sail & kingdom pennant
    const hull = tintGeometry(new THREE.BoxGeometry(10, 5, 22), '#7c4a2d');
    hull.translate(0, 1.5, 0);
    const mast = tintGeometry(new THREE.CylinderGeometry(0.6, 0.8, 18, 5), '#5c3c28');
    mast.translate(0, 10, 0);
    const sail = tintGeometry(new THREE.BoxGeometry(11, 11, 1.0), '#fff9eb');
    sail.translate(0, 11, 2);
    this._boatGeo = mergeParts([hull, mast, sail]);

    const flagGeo = tintGeometry(new THREE.BoxGeometry(4, 2.5, 0.5), '#fde047');
    const cap = 20;
    for (let i = 0; i < cap; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(this._boatGeo, this.toonMat);
      body.castShadow = true;
      const flag = new THREE.Mesh(flagGeo, this.toonMat);
      flag.position.set(0, 18, -1.5);
      g.add(body, flag);
      g.visible = false;
      this.scene.add(g);
      this._shipMeshPool.push({ group: g, flag });
    }

    // Seagull boids (max 40, instanced)
    const wingL = tintGeometry(new THREE.BoxGeometry(4.5, 0.5, 1.6), '#ffffff');
    wingL.translate(-2.2, 0, 0);
    const wingR = tintGeometry(new THREE.BoxGeometry(4.5, 0.5, 1.6), '#ffffff');
    wingR.translate(2.2, 0, 0);
    const gullGeo = mergeParts([wingL, wingR]);
    const gullCount = 40;
    this._gullInst = new THREE.InstancedMesh(gullGeo, this.toonMat, gullCount);
    for (let i = 0; i < gullCount; i++) {
      const isl = this.world.islands[i % this.world.islands.length];
      this._gullData.push({
        cx: isl.x,
        cz: isl.y,
        r: isl.radius * (0.75 + (i % 4) * 0.14),
        ang: (i / gullCount) * Math.PI * 2,
        spd: 0.18 + (i % 3) * 0.06,
        y: 62 + (i % 5) * 14
      });
    }
    this.scene.add(this._gullInst);
  }

  update(animTime, camX, camZ, quality) {
    const night = this.world.sun.nightStrength;
    this.nightWindowMat.emissiveIntensity = night > 0.1 ? night * 2.5 : 0;
    this.feyGlowMat.opacity = 0.45 + night * 0.52;

    // 1. Distance-cull per-island trees & detail props cleanly
    for (let i = 0; i < this.islandStaticGroups.length; i++) {
      const st = this.islandStaticGroups[i];
      const d = Math.hypot(st.island.x - camX, st.island.y - camZ);
      st.group.visible = d < 3600;
    }
    for (let i = 0; i < this.instancedBatches.length; i++) {
      const b = this.instancedBatches[i];
      if (b.island) {
        const d = Math.hypot(b.island.x - camX, b.island.y - camZ);
        b.mesh.visible = d < b.maxDist;
      } else {
        b.mesh.visible = quality !== 'low';
      }
    }

    // 2. Animate Windmills, Beams, Waterwheel, Waterfall, Fountains & Banners
    for (let i = 0; i < this.animatedItems.length; i++) {
      const it = this.animatedItems[i];
      if (!it.mesh.parent?.visible) continue;
      if (it.kind === 'windmill') {
        it.mesh.rotation.z = -animTime * it.speed;
      } else if (it.kind === 'waterwheel') {
        it.mesh.rotation.z = animTime * 1.3;
      } else if (it.kind === 'lighthouseBeam') {
        it.mesh.rotation.y = animTime * 0.85;
        it.mat.opacity = 0.08 + night * 0.34;
      } else if (it.kind === 'banner') {
        it.mesh.rotation.y = Math.sin(animTime * 4 + it.phase) * 0.28;
      } else if (it.kind === 'fountain') {
        it.mesh.scale.set(1, 0.88 + Math.sin(animTime * 7) * 0.14, 1);
      } else if (it.kind === 'waterfall') {
        it.mesh.position.y = it.basePos.y + Math.sin(animTime * 8) * 1.2;
      }
    }

    // 3. Sync active Sea Ships
    const boats = this.world.boats || [];
    for (let i = 0; i < this._shipMeshPool.length; i++) {
      const slot = this._shipMeshPool[i];
      if (i < boats.length) {
        const b = boats[i];
        slot.group.visible = true;
        const bobY = Math.sin(animTime * 2.5 + b.id) * 0.9;
        slot.group.position.set(b.x, 0.6 + bobY, b.y);
        const h = b.heading || 0;
        slot.group.rotation.set(Math.sin(animTime * 2.1 + b.id) * 0.05, -h + Math.PI * 0.5, Math.cos(animTime * 1.8 + b.id) * 0.06);
        slot.flag.rotation.y = Math.sin(animTime * 5 + b.id) * 0.25;
      } else {
        slot.group.visible = false;
      }
    }

    // 4. Update up to 40 circling Seagull Boids
    if (quality === 'low') {
      this._gullInst.visible = false;
    } else {
      this._gullInst.visible = true;
      for (let i = 0; i < this._gullData.length; i++) {
        const g = this._gullData[i];
        const a = g.ang + animTime * g.spd;
        _vPos.set(g.cx + Math.cos(a) * g.r, g.y + Math.sin(animTime * 2.8 + i) * 3, g.cz + Math.sin(a) * g.r);
        _euler.set(0, -a, Math.sin(animTime * 7 + i) * 0.14);
        _quat.setFromEuler(_euler);
        _vScale.set(1, 1 + Math.sin(animTime * 9 + i) * 0.35, 1);
        _m4.compose(_vPos, _quat, _vScale);
        this._gullInst.setMatrixAt(i, _m4);
      }
      this._gullInst.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    this.toonMat.dispose();
    this.nightWindowMat.dispose();
    this.emissiveLavaMat.dispose();
    this.feyGlowMat.dispose();
    this.waterFallMat.dispose();
    this._boatGeo?.dispose();
    this._gullInst?.geometry.dispose();
    for (const s of this.islandStaticGroups) {
      s.group.traverse((o) => {
        if (o.isMesh && o.geometry) o.geometry.dispose();
      });
    }
  }
}
