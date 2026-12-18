// VFX3D: Pooled 450 Particles, 40 Instanced Projectiles, 16 Crescent Slash Arcs, 30 Float Damage Numbers, Quest Waypoints & 15 Nameplates

import * as THREE from 'three';

const MAX_PARTICLES = 450;
const MAX_PROJECTILES = 40;
const MAX_SLASHES = 16;
const MAX_TEXTS = 20;
const MAX_NAMEPLATES = 15;

const _m4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _col = new THREE.Color();

export class VFX3D {
  constructor(scene, terrain) {
    this.scene = scene;
    this.terrain = terrain;

    // 1. Pooled Particle Cloud (450 particles max)
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 32; pCanvas.height = 32;
    const pCtx = pCanvas.getContext('2d');
    const g = pCtx.createRadialGradient(16, 16, 2, 16, 16, 15);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.6)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    pCtx.fillStyle = g;
    pCtx.fillRect(0, 0, 32, 32);
    this.particleTex = new THREE.CanvasTexture(pCanvas);

    this.particlePositions = new Float32Array(MAX_PARTICLES * 3);
    this.particleColors = new Float32Array(MAX_PARTICLES * 3);
    this.particleGeo = new THREE.BufferGeometry();
    this.particleGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    this.particleGeo.setAttribute('color', new THREE.BufferAttribute(this.particleColors, 3));
    this.particleMat = new THREE.PointsMaterial({
      size: 3.4,
      map: this.particleTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.particlePoints = new THREE.Points(this.particleGeo, this.particleMat);
    this.particlePoints.frustumCulled = false;
    scene.add(this.particlePoints);

    // 2. Pooled Projectiles (InstancedMesh, cap 40)
    this.projGeo = new THREE.SphereGeometry(1.15, 7, 6);
    this.projMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    this.projMesh = new THREE.InstancedMesh(this.projGeo, this.projMat, MAX_PROJECTILES);
    this.projMesh.frustumCulled = false;
    this.projMesh.count = 0;
    scene.add(this.projMesh);

    // 3. Pooled Crescent Slash Arcs (16 additive rings)
    this.slashGeo = new THREE.RingGeometry(4.2, 7.6, 14, 1, -0.9, 1.8);
    this.slashGeo.rotateX(-Math.PI * 0.5);
    this.slashPool = [];
    for (let i = 0; i < MAX_SLASHES; i++) {
      const m = new THREE.Mesh(this.slashGeo, new THREE.MeshBasicMaterial({
        color: '#fef08a',
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
      }));
      m.visible = false;
      scene.add(m);
      this.slashPool.push(m);
    }

    // 4. Pooled Floating Damage Number Sprites backed by shared LRU Texture Cache (avoids per-frame texImage2D uploads!)
    this.dmgTexCache = new Map(); // key -> THREE.CanvasTexture (capped at 64)
    this.textPool = [];
    for (let i = 0; i < MAX_TEXTS; i++) {
      const mat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false });
      const sp = new THREE.Sprite(mat);
      sp.scale.set(9.5, 3.6, 1);
      sp.visible = false;
      scene.add(sp);
      this.textPool.push({ sprite: sp, key: '' });
    }

    // 5. Nameplates + Guild Rank Badges (15 closest / selected / party)
    this.namePool = [];
    for (let i = 0; i < MAX_NAMEPLATES; i++) {
      const cv = document.createElement('canvas');
      cv.width = 256; cv.height = 48;
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
      const sp = new THREE.Sprite(mat);
      sp.scale.set(11.0, 2.05, 1);
      sp.visible = false;
      scene.add(sp);
      this.namePool.push({ sprite: sp, canvas: cv, ctx: cv.getContext('2d'), tex, key: '' });
    }

    // 6. Active Quest Gold Beacon + Summoning Circle Decal
    this.questBeacon = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(7.5, 10.2, 24);
    ringGeo.rotateX(-Math.PI * 0.5);
    const beaconRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
      color: '#fde047', transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false
    }));
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 3.2, 95, 10, 1, true), new THREE.MeshBasicMaterial({
      color: '#fde047', transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
    }));
    pillar.position.y = 47.5;
    this.questBeacon.add(beaconRing, pillar);
    this.questBeacon.visible = false;
    scene.add(this.questBeacon);

    this.summonCircle = new THREE.Mesh(
      new THREE.RingGeometry(24, 32, 32).rotateX(-Math.PI * 0.5),
      new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })
    );
    this.summonCircle.visible = false;
    scene.add(this.summonCircle);
  }

  _getDamageTexture(text, color) {
    const key = `${text}|${color}`;
    let tex = this.dmgTexCache.get(key);
    if (tex) {
      this.dmgTexCache.delete(key);
      this.dmgTexCache.set(key, tex);
      return tex;
    }
    if (this.dmgTexCache.size >= 64) {
      const oldKey = this.dmgTexCache.keys().next().value;
      const oldTex = this.dmgTexCache.get(oldKey);
      this.dmgTexCache.delete(oldKey);
      oldTex?.dispose();
    }
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 48;
    const ctx = cv.getContext('2d');
    ctx.font = '900 28px Georgia, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    ctx.strokeText(text, 64, 24);
    ctx.fillStyle = color || '#ffffff';
    ctx.fillText(text, 64, 24);
    tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    this.dmgTexCache.set(key, tex);
    return tex;
  }

  _drawDamageTextSlot(slot, text, color) {
    const key = `${text}|${color}`;
    if (slot.key === key) return;
    slot.key = key;
    slot.sprite.material.map = this._getDamageTexture(text, color);
  }

  _drawNameplateSlot(slot, char, isSelected) {
    const rank = char.adv ? char.adv.rank : '';
    const key = `${char.id}|${char.name}|${rank}|${isSelected ? 1 : 0}`;
    if (slot.key === key) return;
    slot.key = key;
    const ctx = slot.ctx;
    ctx.clearRect(0, 0, 256, 48);
    const label = rank ? `[${rank}] ${char.name}` : char.name;
    ctx.font = '700 18px "Segoe UI", sans-serif';
    const w = Math.min(242, Math.max(88, ctx.measureText(label).width + 26));
    const x0 = (256 - w) * 0.5;
    ctx.fillStyle = isSelected ? 'rgba(30, 58, 138, 0.90)' : 'rgba(15, 23, 42, 0.78)';
    ctx.strokeStyle = isSelected ? '#fde047' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = isSelected ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.roundRect(x0, 8, w, 32, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isSelected ? '#fef08a' : '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 24);
    slot.tex.needsUpdate = true;
  }

  update(world, animTime, nameplateCandidates, selectedId, quality) {
    // 1. Sync world Particles pool (capped dynamically on Low quality)
    const pool = world.particles?.pool || [];
    const maxP = quality === 'low' ? 160 : MAX_PARTICLES;
    let pCount = 0;
    for (let i = 0; i < pool.length && pCount < maxP; i++) {
      const p = pool[i];
      if (!p.active) continue;
      const gY = this.terrain.getHeightAt(p.x, p.y);
      this.particlePositions[pCount * 3] = p.x;
      this.particlePositions[pCount * 3 + 1] = Math.max(1.0, gY + 3.5 + (p.z || 0));
      this.particlePositions[pCount * 3 + 2] = p.y;
      _col.set(p.color || '#ffffff');
      this.particleColors[pCount * 3] = _col.r;
      this.particleColors[pCount * 3 + 1] = _col.g;
      this.particleColors[pCount * 3 + 2] = _col.b;
      pCount++;
    }
    this.particleGeo.setDrawRange(0, pCount);
    this.particleGeo.attributes.position.needsUpdate = true;
    this.particleGeo.attributes.color.needsUpdate = true;

    // 2. Combat Projectiles (40 cap)
    const combat = world.combat;
    let prCount = 0;
    if (combat?.projectiles) {
      for (let i = 0; i < combat.projectiles.length && prCount < MAX_PROJECTILES; i++) {
        const pr = combat.projectiles[i];
        if (!pr.active) continue;
        const gY = this.terrain.getHeightAt(pr.x, pr.y);
        _pos.set(pr.x, gY + 4.8, pr.y);
        _quat.identity();
        const r = Math.max(0.7, (pr.radius || 7) * 0.18);
        _scale.set(r, r, r * 1.6);
        _m4.compose(_pos, _quat, _scale);
        this.projMesh.setMatrixAt(prCount, _m4);
        _col.set(pr.color || '#fde047');
        this.projMesh.setColorAt(prCount, _col);
        prCount++;
      }
    }
    this.projMesh.count = prCount;
    this.projMesh.instanceMatrix.needsUpdate = true;
    if (this.projMesh.instanceColor) this.projMesh.instanceColor.needsUpdate = true;

    // 3. Crescent Slash Arcs (16 cap)
    if (combat?.slashArcs) {
      for (let i = 0; i < MAX_SLASHES; i++) {
        const s = combat.slashArcs[i];
        const mesh = this.slashPool[i];
        if (!s || !s.active) {
          mesh.visible = false;
          continue;
        }
        mesh.visible = true;
        const gY = this.terrain.getHeightAt(s.x, s.y);
        mesh.position.set(s.x, gY + 4.2, s.y);
        mesh.rotation.y = -(s.angle || 0) + Math.PI * 0.5;
        const progress = 1 - Math.max(0, s.life / (s.maxLife || 0.24));
        const sc = ((s.radius || 44) / 7.6) * (0.7 + progress * 0.55);
        mesh.scale.set(sc, 1, sc);
        mesh.material.color.set(s.color || '#fde047');
        mesh.material.opacity = Math.max(0, 1 - progress);
      }
    }

    // 4. Floating Damage Numbers (30 cap)
    if (combat?.floatTexts) {
      for (let i = 0; i < MAX_TEXTS; i++) {
        const ft = combat.floatTexts[i];
        const slot = this.textPool[i];
        if (!ft || !ft.active) {
          slot.sprite.visible = false;
          continue;
        }
        slot.sprite.visible = true;
        this._drawDamageTextSlot(slot, ft.text, ft.color);
        const gY = this.terrain.getHeightAt(ft.x, ft.y);
        const rise = (1 - Math.max(0, ft.life / (ft.maxLife || 0.85))) * 8.5;
        slot.sprite.position.set(ft.x, gY + 11.5 + rise, ft.y);
        slot.sprite.material.opacity = Math.min(1, ft.life * 2.5);
      }
    }

    // 5. Top 15 Nameplates
    for (let i = 0; i < MAX_NAMEPLATES; i++) {
      const slot = this.namePool[i];
      if (i < nameplateCandidates.length) {
        const cand = nameplateCandidates[i];
        slot.sprite.visible = true;
        this._drawNameplateSlot(slot, cand.entity, cand.entity.id === selectedId);
        slot.sprite.position.set(cand.wx, cand.wy + 10.6, cand.wz);
      } else {
        slot.sprite.visible = false;
      }
    }

    // 6. Active Quest Waypoint Gold Beacon & Summoning Circle
    const qr = world.questRunner;
    const h = world.hero;
    let showBeacon = false;
    if (h?.activeQuestId && world.quests) {
      const q = world.quests.getQuest(h.activeQuestId);
      if (q && qr) {
        const wp = qr.waypoint || (typeof qr.getWaypoint === 'function' ? qr.getWaypoint(q, h.character) : null);
        if (wp) {
          showBeacon = true;
          const by = this.terrain.getHeightAt(wp.x, wp.y);
          this.questBeacon.position.set(wp.x, by + 0.4, wp.y);
          this.questBeacon.rotation.y = animTime * 1.4;
        }
      }
    }
    this.questBeacon.visible = showBeacon;

    const showSummon = Boolean(world.cinematic?.active && world.cinematic?.currentStop?.id === 'summoning_prophecy');
    this.summonCircle.visible = showSummon;
    if (showSummon) {
      const cy = this.terrain.getHeightAt(3000, 2000);
      this.summonCircle.position.set(3000, cy + 0.6, 2000);
      this.summonCircle.rotation.z = animTime * 0.8;
      this.summonCircle.material.opacity = 0.55 + Math.sin(animTime * 4) * 0.25;
    }
  }

  dispose() {
    this.particleTex.dispose();
    this.particleGeo.dispose();
    this.particleMat.dispose();
    this.projGeo.dispose();
    this.projMat.dispose();
    this.slashGeo.dispose();
    this.slashPool.forEach((m) => m.material.dispose());
    this.textPool.forEach((t) => t.sprite.material.dispose());
    for (const tex of this.dmgTexCache.values()) tex.dispose();
    this.dmgTexCache.clear();
    this.namePool.forEach((n) => { n.tex.dispose(); n.sprite.material.dispose(); });
    this.questBeacon.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    this.summonCircle.geometry.dispose();
    this.summonCircle.material.dispose();
  }
}
