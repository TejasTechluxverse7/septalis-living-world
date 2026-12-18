// MonsterFactory: 3D Toon Cel-Shaded Monsters (Slime, Goblin, Bowscout, Chief, Orc, Wolf, Imp, DemonKnight, General, Wyvern, AbyssalDragon)

import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { MONSTERS } from '../data/monsters.js';

function cPart(geom, hex) {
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

function mergeC(parts) {
  const ni = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  ni.forEach((g) => g.deleteAttribute('uv'));
  const m = BufferGeometryUtils.mergeGeometries(ni, false);
  ni.forEach((g) => g.dispose());
  m.computeVertexNormals();
  return m;
}

export class MonsterFactory {
  constructor(scene, lightingRig) {
    this.scene = scene;
    this.lighting = lightingRig;
    this.toonMat = lightingRig.createToonMaterial({ vertexColors: true });
    this.slimeMat = lightingRig.createToonMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.85
    });
    this.outlineMat = new THREE.MeshBasicMaterial({ color: '#1a1126', side: THREE.BackSide });
    this.telegraphMat = new THREE.MeshBasicMaterial({
      color: '#ef4444',
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    this.pool = new Map(); // monsterId -> { group, lWing, rWing, tail, bodyMesh, teleRing, kind }
    this.sharedGeos = {};
  }

  _buildKindRig(kind) {
    const def = MONSTERS[kind] || MONSTERS.Goblin;
    const g = new THREE.Group();
    const parts = [];
    let lWing = null;
    let rWing = null;
    let tail = null;

    if (kind === 'Slime') {
      const dome = cPart(new THREE.SphereGeometry(2.6, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), def.color);
      dome.scale(1.15, 0.9, 1.15);
      dome.translate(0, 1.4, 0);
      const eyeL = cPart(new THREE.SphereGeometry(0.32, 6, 5), '#0f172a');
      eyeL.translate(-0.9, 1.8, 2.3);
      const eyeR = cPart(new THREE.SphereGeometry(0.32, 6, 5), '#0f172a');
      eyeR.translate(0.9, 1.8, 2.3);
      const bodyMesh = new THREE.Mesh(mergeC([dome, eyeL, eyeR]), this.slimeMat);
      bodyMesh.castShadow = true;
      g.add(bodyMesh);
      return { group: g, bodyMesh, lWing, rWing, tail };
    }

    if (kind === 'DireWolf') {
      parts.push(cPart(new THREE.BoxGeometry(2.6, 2.6, 5.4), def.color).translate(0, 2.8, 0));
      parts.push(cPart(new THREE.BoxGeometry(2.1, 2.1, 2.6), def.color).translate(0, 4.0, 2.8));
      parts.push(cPart(new THREE.ConeGeometry(0.5, 1.5, 4), def.accent).translate(-0.7, 5.4, 2.5));
      parts.push(cPart(new THREE.ConeGeometry(0.5, 1.5, 4), def.accent).translate(0.7, 5.4, 2.5));
      [[-1.1, 1.5], [1.1, 1.5], [-1.1, -1.8], [1.1, -1.8]].forEach(([lx, lz]) => {
        parts.push(cPart(new THREE.CylinderGeometry(0.38, 0.35, 2.4, 5), def.accent).translate(lx, 1.2, lz));
      });
      const tailGeo = cPart(new THREE.ConeGeometry(0.55, 2.8, 5), def.accent);
      tailGeo.rotateX(-1.1);
      tail = new THREE.Mesh(tailGeo, this.toonMat);
      tail.position.set(0, 3.2, -3.0);
      g.add(tail);
    } else if (kind === 'Wyvern' || kind === 'AbyssalDragon') {
      const sc = kind === 'AbyssalDragon' ? 1.55 : 1.05;
      parts.push(cPart(new THREE.SphereGeometry(2.8 * sc, 9, 7), def.color).scale(0.85, 0.85, 1.5).translate(0, 4.2, 0));
      parts.push(cPart(new THREE.CylinderGeometry(0.8 * sc, 1.3 * sc, 3.8 * sc, 6), def.color).rotateX(0.5).translate(0, 6.2, 3.8 * sc));
      parts.push(cPart(new THREE.BoxGeometry(2.2 * sc, 1.8 * sc, 3.0 * sc), def.color).translate(0, 7.6, 5.2 * sc));
      parts.push(cPart(new THREE.SphereGeometry(0.35 * sc, 5, 4), '#fef08a').translate(-0.7 * sc, 7.9, 6.4 * sc));
      parts.push(cPart(new THREE.SphereGeometry(0.35 * sc, 5, 4), '#fef08a').translate(0.7 * sc, 7.9, 6.4 * sc));
      // Translucent orange/violet wing membranes
      const wLGeo = cPart(new THREE.BoxGeometry(9.5 * sc, 0.35, 5.2 * sc), def.accent).translate(-5.0 * sc, 0, -0.8);
      const wRGeo = cPart(new THREE.BoxGeometry(9.5 * sc, 0.35, 5.2 * sc), def.accent).translate(5.0 * sc, 0, -0.8);
      lWing = new THREE.Mesh(wLGeo, this.toonMat);
      rWing = new THREE.Mesh(wRGeo, this.toonMat);
      lWing.position.set(-1.5 * sc, 5.2, 0.6);
      rWing.position.set(1.5 * sc, 5.2, 0.6);
      g.add(lWing, rWing);

      const tGeo = cPart(new THREE.ConeGeometry(1.1 * sc, 6.5 * sc, 5), def.color).rotateX(-1.35);
      tail = new THREE.Mesh(tGeo, this.toonMat);
      tail.position.set(0, 3.8, -5.2 * sc);
      g.add(tail);
    } else {
      // Goblin, Bowscout, GoblinChief, HostileOrc, Imp, DemonKnight, DemonGeneral
      const big = kind === 'DemonGeneral' ? 1.45 : kind === 'HostileOrc' ? 1.25 : kind === 'GoblinChief' ? 1.05 : 0.78;
      parts.push(cPart(new THREE.CylinderGeometry(1.3 * big, 1.0 * big, 3.6 * big, 6), def.accent).translate(0, 4.4 * big, 0));
      parts.push(cPart(new THREE.SphereGeometry(1.25 * big, 8, 6), def.color).translate(0, 7.2 * big, 0));
      parts.push(cPart(new THREE.SphereGeometry(0.24 * big, 5, 4), def.eyeColor).translate(-0.45 * big, 7.4 * big, 1.15 * big));
      parts.push(cPart(new THREE.SphereGeometry(0.24 * big, 5, 4), def.eyeColor).translate(0.45 * big, 7.4 * big, 1.15 * big));
      // Weapon
      parts.push(cPart(new THREE.BoxGeometry(0.4 * big, 3.2 * big, 0.4 * big), '#94a3b8').rotateX(0.7).translate(1.8 * big, 4.8 * big, 1.4 * big));
      // Legs
      parts.push(cPart(new THREE.CylinderGeometry(0.42 * big, 0.36 * big, 2.8 * big, 5), '#3b281c').translate(-0.65 * big, 1.4 * big, 0));
      parts.push(cPart(new THREE.CylinderGeometry(0.42 * big, 0.36 * big, 2.8 * big, 5), '#3b281c').translate(0.65 * big, 1.4 * big, 0));
      if (kind.includes('Goblin')) {
        parts.push(cPart(new THREE.ConeGeometry(0.32 * big, 1.6 * big, 4), def.color).rotateZ(1.1).translate(-1.6 * big, 7.4 * big, 0));
        parts.push(cPart(new THREE.ConeGeometry(0.32 * big, 1.6 * big, 4), def.color).rotateZ(-1.1).translate(1.6 * big, 7.4 * big, 0));
      } else if (kind.includes('Demon') || kind === 'Imp') {
        parts.push(cPart(new THREE.ConeGeometry(0.28 * big, 1.9 * big, 4), '#1f1526').rotateZ(0.4).translate(-0.7 * big, 8.7 * big, 0));
        parts.push(cPart(new THREE.ConeGeometry(0.28 * big, 1.9 * big, 4), '#1f1526').rotateZ(-0.4).translate(0.7 * big, 8.7 * big, 0));
      }
    }

    const bodyMesh = new THREE.Mesh(mergeC(parts), this.toonMat);
    bodyMesh.castShadow = true;
    g.add(bodyMesh);

    if (def.boss || kind === 'GoblinChief') {
      const outline = new THREE.Mesh(bodyMesh.geometry, this.outlineMat);
      outline.scale.set(1.07, 1.07, 1.07);
      g.add(outline);
    }

    // Telegraph warning crimson ring at feet
    const teleRing = new THREE.Mesh(new THREE.RingGeometry(3.2, 4.4, 16), this.telegraphMat);
    teleRing.rotation.x = -Math.PI * 0.5;
    teleRing.position.y = 0.2;
    teleRing.visible = false;
    g.add(teleRing);

    return { group: g, bodyMesh, lWing, rWing, tail, teleRing };
  }

  acquire(m) {
    let rig = this.pool.get(m.id);
    if (!rig) {
      rig = this._buildKindRig(m.kind);
      rig.kind = m.kind;
      this.scene.add(rig.group);
      this.pool.set(m.id, rig);
    }
    rig.group.visible = true;
    return rig;
  }

  syncMonster(m, wx, groundY, wz, animTime) {
    const rig = this.acquire(m);
    let y = groundY;
    if (m.flying) {
      const diveOff = m.diveTimer > 0 ? -9 : 0;
      y = groundY + 14 + diveOff + Math.sin(animTime * 4 + m.id) * 2.5;
    } else if (m.kind === 'Slime') {
      const hop = Math.abs(Math.sin(m.hopPhase || animTime * 5));
      y = groundY + hop * 2.8;
      rig.bodyMesh.scale.set(1 + (1 - hop) * 0.22, 0.8 + hop * 0.35, 1 + (1 - hop) * 0.22);
    }

    rig.group.position.set(wx, y, wz);
    const angle = Math.atan2(m.targetX - m.x, m.targetY - m.y);
    if (!Number.isNaN(angle) && Math.hypot(m.targetX - m.x, m.targetY - m.y) > 1) {
      rig.group.rotation.y = angle;
    } else {
      rig.group.rotation.y = (m.facing || 1) >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    }

    if (rig.lWing && rig.rWing) {
      const flap = Math.sin(animTime * 11 + m.id) * 0.58;
      rig.lWing.rotation.z = flap;
      rig.rWing.rotation.z = -flap;
    }
    if (rig.tail) {
      rig.tail.rotation.y = Math.sin(animTime * 6 + m.id) * 0.35;
    }
    if (rig.teleRing) {
      rig.teleRing.visible = m.telegraphTimer > 0;
      if (rig.teleRing.visible) {
        const s = 1 + Math.sin(animTime * 25) * 0.16;
        rig.teleRing.scale.set(s, s, 1);
      }
    }
  }

  hideAllExcept(activeIds) {
    for (const [id, rig] of this.pool.entries()) {
      if (!activeIds.has(id)) rig.group.visible = false;
    }
  }

  dispose() {
    this.toonMat.dispose();
    this.slimeMat.dispose();
    this.outlineMat.dispose();
    this.telegraphMat.dispose();
    for (const rig of this.pool.values()) {
      rig.group.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    }
  }
}
