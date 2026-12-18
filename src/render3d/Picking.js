// Picking: Cheap Screen-Space Projected Picking for Characters (Zero InstancedMesh Raycast) + Fast Terrain Ray-Height Hit

import * as THREE from 'three';
import { WORLD_H, WORLD_W } from '../data.js';

const _vProj = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();

export class Picking3D {
  constructor(world, terrain) {
    this.world = world;
    this.terrain = terrain;
  }

  // Click selects characters by projecting visible candidates to screen space and choosing nearest within radius
  pickCharacterAt(sx, sy, viewportW, viewportH, camera, camFocusX, camFocusZ) {
    const chars = this.world.characters;
    let best = null;
    let bestD2 = 34 * 34;

    for (let i = 0; i < chars.length; i++) {
      const c = chars[i];
      if (c.state === 'Sailing') continue;
      // Skip distant characters outside interactive picking range
      if ((c.x - camFocusX) ** 2 + (c.y - camFocusZ) ** 2 > 900 * 900) continue;

      const gy = Math.max(0, this.terrain.getHeightAt(c.x, c.y));
      _vProj.set(c.x, gy + 5.0, c.y);
      _vProj.project(camera);
      if (_vProj.z < -1 || _vProj.z > 1) continue;

      const px = (_vProj.x * 0.5 + 0.5) * viewportW;
      const py = (-_vProj.y * 0.5 + 0.5) * viewportH;
      const d2 = (px - sx) ** 2 + (py - sy) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = c;
      }
    }
    return best;
  }

  // Fast terrain raycast / ground intersection for click-to-move and aiming
  screenToWorld(sx, sy, viewportW, viewportH, camera) {
    _ndc.set((sx / Math.max(1, viewportW)) * 2 - 1, -(sy / Math.max(1, viewportH)) * 2 + 1);
    _raycaster.setFromCamera(_ndc, camera);
    _rayOrigin.copy(_raycaster.ray.origin);
    _rayDir.copy(_raycaster.ray.direction);

    if (_rayDir.y >= -0.01) {
      return { x: Math.max(0, Math.min(WORLD_W, _rayOrigin.x + _rayDir.x * 300)), y: Math.max(0, Math.min(WORLD_H, _rayOrigin.z + _rayDir.z * 300)) };
    }

    // Coarse march then binary refine against continuous TerrainBuilder heightmap
    const maxT = Math.min(3500, -_rayOrigin.y / _rayDir.y + 120);
    let prevT = 0;
    let t = Math.max(10, (-_rayOrigin.y / _rayDir.y) * 0.5);
    const steps = 16;
    const stepLen = Math.max(8, (maxT - t) / steps);

    for (let s = 0; s <= steps; s++) {
      const rx = _rayOrigin.x + _rayDir.x * t;
      const ry = _rayOrigin.y + _rayDir.y * t;
      const rz = _rayOrigin.z + _rayDir.z * t;
      const gh = Math.max(0, this.terrain.getHeightAt(rx, rz));
      if (ry <= gh) {
        // Binary refine 4 iterations
        let lo = prevT;
        let hi = t;
        for (let b = 0; b < 4; b++) {
          const mid = (lo + hi) * 0.5;
          const mx = _rayOrigin.x + _rayDir.x * mid;
          const my = _rayOrigin.y + _rayDir.y * mid;
          const mz = _rayOrigin.z + _rayDir.z * mid;
          if (my <= Math.max(0, this.terrain.getHeightAt(mx, mz))) hi = mid;
          else lo = mid;
        }
        const ft = (lo + hi) * 0.5;
        return { x: _rayOrigin.x + _rayDir.x * ft, y: _rayOrigin.z + _rayDir.z * ft };
      }
      prevT = t;
      t += stepLen;
    }

    // Ground/ocean plane fallback
    const planeT = -_rayOrigin.y / _rayDir.y;
    return { x: _rayOrigin.x + _rayDir.x * planeT, y: _rayOrigin.z + _rayDir.z * planeT };
  }
}
