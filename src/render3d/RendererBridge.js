// RendererBridge: Unidirectional Sim -> 3D View Sync (Enforces NEAR/MID/FAR/Hidden LOD & Pools; Sim Never Imports Three.js)

import * as THREE from 'three';

const NEAR_SQ = 95 * 95;
const MID_SQ = 260 * 260;
const FAR_SQ = 700 * 700;
const MONSTER_SQ = 820 * 820;

const _frustum = new THREE.Frustum();
const _projScreenMatrix = new THREE.Matrix4();
const _sphere = new THREE.Sphere();

export class RendererBridge {
  constructor(world, terrain, charFactory, crowd, monsters, vfx) {
    this.world = world;
    this.terrain = terrain;
    this.charFactory = charFactory;
    this.crowd = crowd;
    this.monsters = monsters;
    this.vfx = vfx;

    this._nearUsedIds = new Set();
    this._activeMonsterIds = new Set();
    this._charQueryBuf = [];
    this._nameCandPool = new Array(48);
    for (let i = 0; i < 48; i++) {
      this._nameCandPool[i] = { entity: null, wx: 0, wy: 0, wz: 0, d2: 0 };
    }
    this._nameplateCandidates = [];
    this.lastTimings = { characters: 0, monsters: 0, particles: 0 };
  }

  syncFrame(camera, camFocusX, camFocusZ, animTime, alpha, selectedId, followId, quality) {
    const tChar0 = performance.now();
    camera.updateMatrixWorld();
    _projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_projScreenMatrix);

    this.crowd.beginFrame(animTime);
    this._nearUsedIds.clear();
    this._activeMonsterIds.clear();
    this._nameplateCandidates.length = 0;

    // Spatial grid box query scaled cleanly with current view span
    const vbSpan = this.world.viewBounds ? (this.world.viewBounds.r - this.world.viewBounds.l) * 0.55 : 720;
    const queryRad = Math.min(1800, Math.max(720, vbSpan));
    const farSq = Math.max(FAR_SQ, queryRad * queryRad);
    const chars = this.world.spatialHash
      ? this.world.spatialHash.queryBox(camFocusX - queryRad, camFocusZ - queryRad, camFocusX + queryRad, camFocusZ + queryRad, this._charQueryBuf)
      : this.world.characters;
    const allowNear = quality !== 'low';
    let nearCount = 0;
    const maxNear = quality === 'high' ? 30 : quality === 'medium' ? 20 : 6;
    let candPoolIdx = 0;

    for (let i = 0; i < chars.length; i++) {
      const c = chars[i];
      if (c.state === 'Sailing') continue;

      const wx = c.prevX + (c.x - c.prevX) * alpha;
      const wz = c.prevY + (c.y - c.prevY) * alpha;
      const dx = wx - camFocusX;
      const dz = wz - camFocusZ;
      const d2 = dx * dx + dz * dz;

      if (d2 > farSq && c.id !== selectedId && c.id !== followId && !c.isPlayerControlled) continue;

      const gy = Math.max(0, this.terrain.getHeightAt(wx, wz));
      _sphere.center.set(wx, gy + 5, wz);
      _sphere.radius = 12;
      if (c.id !== followId && !_frustum.intersectsSphere(_sphere)) continue;

      const isImportant = c.id === selectedId || c.id === followId || c.isPlayerControlled || c.isDemonKing || c.inParty;
      const wantNear = isImportant || (allowNear && d2 <= NEAR_SQ && nearCount < maxNear);

      let yaw = (c.facing || 1) >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      if (c.isPlayerControlled && this.world.hero) {
        yaw = Math.atan2(Math.cos(this.world.hero.aimAngle), Math.sin(this.world.hero.aimAngle));
      } else {
        const vx = c.targetX - c.x;
        const vz = c.targetY - c.y;
        if (vx * vx + vz * vz > 4) {
          yaw = Math.atan2(vx, vz);
        }
      }

      if (wantNear) {
        nearCount++;
        this._nearUsedIds.add(c.id);
        const rig = this.charFactory.acquireForEntity(c, this.world);
        rig.root.position.set(wx, gy, wz);
        rig.root.rotation.y = yaw;
        const sc = c.sizeScale || 1;
        rig.root.scale.set(sc, sc, sc);
        this.charFactory.animateRig(rig, c, animTime, c.id === selectedId || c.id === followId);

        if ((isImportant || d2 < 140 * 140) && candPoolIdx < 48) {
          const slot = this._nameCandPool[candPoolIdx++];
          slot.entity = c; slot.wx = wx; slot.wy = gy; slot.wz = wz;
          slot.d2 = c.id === selectedId ? -1 : d2;
          this._nameplateCandidates.push(slot);
        }
      } else if (d2 <= MID_SQ) {
        this.crowd.pushMid(c, wx, gy, wz, yaw);
        if ((c.role === 'Ruler' || c.adv) && candPoolIdx < 48) {
          const slot = this._nameCandPool[candPoolIdx++];
          slot.entity = c; slot.wx = wx; slot.wy = gy; slot.wz = wz;
          slot.d2 = c.id === selectedId ? -1 : d2;
          this._nameplateCandidates.push(slot);
        }
      } else {
        this.crowd.pushFar(c, wx, gy, wz);
      }
    }

    // Ensure followed/selected hero still updates if outside local spatial box
    if (followId && !this._nearUsedIds.has(followId)) {
      const fc = this.world.charactersById.get(followId);
      if (fc && fc.state !== 'Sailing') {
        const wx = fc.prevX + (fc.x - fc.prevX) * alpha;
        const wz = fc.prevY + (fc.y - fc.prevY) * alpha;
        const gy = Math.max(0, this.terrain.getHeightAt(wx, wz));
        this._nearUsedIds.add(fc.id);
        const rig = this.charFactory.acquireForEntity(fc, this.world);
        rig.root.position.set(wx, gy, wz);
        this.charFactory.animateRig(rig, fc, animTime, true);
      }
    }

    // Release NEAR rigs that moved away cleanly
    for (const activeId of this.charFactory.activeById.keys()) {
      if (!this._nearUsedIds.has(activeId)) {
        this.charFactory.releaseEntity(activeId);
      }
    }

    this.crowd.endFrame();

    // Insertion-select top 15 closest nameplates in-place (zero closure, zero allocation)
    const cands = this._nameplateCandidates;
    const lim = Math.min(15, cands.length);
    for (let i = 0; i < lim; i++) {
      let bestIdx = i;
      let bestD = cands[i].d2;
      for (let j = i + 1; j < cands.length; j++) {
        if (cands[j].d2 < bestD) {
          bestD = cands[j].d2;
          bestIdx = j;
        }
      }
      if (bestIdx !== i) {
        const tmp = cands[i];
        cands[i] = cands[bestIdx];
        cands[bestIdx] = tmp;
      }
    }

    // Sync Monsters inside camera focus horizon
    const tMon0 = performance.now();
    const charMs = tMon0 - tChar0;
    const mList = this.world.monsters?.monsters || [];
    for (let i = 0; i < mList.length; i++) {
      const m = mList[i];
      if (m.hp <= 0) continue;
      const mx = m.prevX !== undefined ? m.prevX + (m.x - m.prevX) * alpha : m.x;
      const mz = m.prevY !== undefined ? m.prevY + (m.y - m.prevY) * alpha : m.y;
      const dx = mx - camFocusX;
      const dz = mz - camFocusZ;
      if (dx * dx + dz * dz > MONSTER_SQ) continue;
      const gy = Math.max(0, this.terrain.getHeightAt(mx, mz));
      _sphere.center.set(mx, gy + 6, mz);
      _sphere.radius = 16;
      if (!_frustum.intersectsSphere(_sphere)) continue;

      this._activeMonsterIds.add(m.id);
      this.monsters.syncMonster(m, mx, gy, mz, animTime);
    }
    this.monsters.hideAllExcept(this._activeMonsterIds);
    const tVfx0 = performance.now();

    // Sync Combat VFX, Particles, Waypoints & Top 15 Nameplates
    this.vfx.update(this.world, animTime, this._nameplateCandidates, selectedId, quality);
    const tVfx1 = performance.now();
    this.lastTimings.characters = charMs;
    this.lastTimings.monsters = tVfx0 - tMon0;
    this.lastTimings.particles = tVfx1 - tVfx0;
  }
}
