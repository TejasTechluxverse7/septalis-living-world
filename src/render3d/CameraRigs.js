// CameraRigs: God Mode Orbit/Pan Rig, Third-Person Chase Cam (Collision Spring-Arm + FOV Kick + Z Lock-On), and Opening Splines

import * as THREE from 'three';
import { WORLD_H, WORLD_W } from '../data.js';
import { WORLD_VISTAS } from '../art/WorldArt.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export class CameraRigs {
  constructor(world, terrain) {
    this.world = world;
    this.terrain = terrain;

    this.camera = new THREE.PerspectiveCamera(50, 16 / 9, 1.5, 9000);
    this.targetFov = 50;

    // God-mode focus & orbit state (kept mapped cleanly to 2D-compatible cam proxy)
    this.focusX = 3000;
    this.focusZ = 2000;
    this.focusY = 8;
    this.godYaw = 0;          // radians around vertical Y
    this.godPitch = 0.72;     // 15° (0.26) to 80° (1.38)
    this.distance = 240;
    this.targetDistance = 240;

    this.panGoalX = null;
    this.panGoalZ = null;
    this.panGoalDist = null;

    // Compatibility cam proxy expected by UI.js, Minimap & OpeningSequence
    const self = this;
    this.camProxy = {
      get x() { return self.focusX; },
      set x(v) { self.focusX = clamp(v, -200, WORLD_W + 200); },
      get y() { return self.focusZ; },
      set y(v) { self.focusZ = clamp(v, -200, WORLD_H + 200); },
      get zoom() { return clamp(170 / Math.max(24, self.distance), 0.25, 4.0); },
      set zoom(z) { self.distance = clamp(170 / Math.max(0.25, z), 38, 1200); },
      get targetZoom() { return clamp(170 / Math.max(24, self.targetDistance), 0.25, 4.0); },
      set targetZoom(z) { self.targetDistance = clamp(170 / Math.max(0.25, z), 38, 1200); },
      vx: 0,
      vy: 0,
      get panGoalX() { return self.panGoalX; },
      set panGoalX(v) { self.panGoalX = v; },
      get panGoalY() { return self.panGoalZ; },
      set panGoalY(v) { self.panGoalZ = v; }
    };

    // Third-person chase camera state
    this.chaseYaw = 0;
    this.chasePitch = 0.36;
    this.chaseDist = 42;
    this.currentSpringDist = 42;

    this.followId = null;
    this.selectedId = null;
    this.currentVistaId = null;
    this._reducedMotion = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);

    this._lookVec = new THREE.Vector3();
    this._desiredPos = new THREE.Vector3();
  }

  resize(w, h) {
    this.camera.aspect = Math.max(0.1, w / Math.max(1, h));
    this.camera.updateProjectionMatrix();
  }

  panTo(wx, wz, zoom = null) {
    if (this._reducedMotion) {
      this.focusX = clamp(wx, -200, WORLD_W + 200);
      this.focusZ = clamp(wz, -200, WORLD_H + 200);
      if (zoom !== null) this.distance = this.targetDistance = clamp(170 / Math.max(0.25, zoom), 38, 1200);
      this.panGoalX = null;
      this.panGoalZ = null;
      return;
    }
    this.panGoalX = clamp(wx, -200, WORLD_W + 200);
    this.panGoalZ = clamp(wz, -200, WORLD_H + 200);
    if (zoom !== null) {
      this.panGoalDist = clamp(170 / Math.max(0.25, zoom), 38, 1200);
    } else {
      this.panGoalDist = null;
    }
  }

  zoomBy(factor) {
    this.panGoalDist = null;
    if (this.world.hero?.character?.isPlayerControlled && this.followId === this.world.hero.character.id) {
      this.chaseDist = clamp(this.chaseDist / factor, 18, 95);
    } else {
      this.targetDistance = clamp(this.targetDistance / factor, 36, 1300);
    }
  }

  panByScreenDelta(dx, dy) {
    this.panGoalX = null;
    this.panGoalZ = null;
    const scale = (this.distance / 520) * 1.1;
    const cy = Math.cos(this.godYaw);
    const sy = Math.sin(this.godYaw);
    this.focusX = clamp(this.focusX - (dx * cy + dy * sy) * scale, -200, WORLD_W + 200);
    this.focusZ = clamp(this.focusZ - (-dx * sy + dy * cy) * scale, -200, WORLD_H + 200);
  }

  orbitByDelta(dx, dy) {
    if (this.world.hero?.character?.isPlayerControlled && this.followId === this.world.hero.character.id) {
      this.chaseYaw -= dx * 0.0065;
      this.chasePitch = clamp(this.chasePitch + dy * 0.0055, 0.14, 1.15);
    } else {
      this.godYaw -= dx * 0.006;
      this.godPitch = clamp(this.godPitch + dy * 0.005, 0.26, 1.38); // 15° to 80°
    }
  }

  setVista(vistaId) {
    const v = WORLD_VISTAS.find((x) => x.id === vistaId);
    if (!v) return null;
    this.currentVistaId = v.id;
    this.followId = null;
    const targetDist = clamp(170 / Math.max(0.25, v.zoom || 1.3), 85, 320);
    // Cut smoothly across long distances so slow GPUs/headsets still frame the scenic vista immediately
    const jumpDist = Math.hypot(v.x - this.focusX, v.y - this.focusZ);
    if (jumpDist > 420 || this._reducedMotion) {
      this.focusX = clamp(v.x - 40, -200, WORLD_W + 200);
      this.focusZ = clamp(v.y + 40, -200, WORLD_H + 200);
      this.distance = targetDist * 1.15;
    }
    this.godPitch = 0.40;
    this.targetDistance = targetDist;
    this.panTo(v.x, v.y, v.zoom);
    return v;
  }

  startFollow(charId) {
    this.selectedId = charId;
    this.followId = charId;
    this.panGoalX = null;
    this.panGoalZ = null;
    this.targetDistance = 58;
  }

  stopFollow() {
    this.followId = null;
    this.targetDistance = Math.max(this.distance, 180);
  }

  update(dt, alpha) {
    const heroCtrl = this.world.hero;
    const heroChar = heroCtrl?.character;
    const isPlayerChase = Boolean(
      heroChar &&
      heroChar.isPlayerControlled &&
      this.followId === heroChar.id &&
      !this.world.cinematic?.active
    );

    if (isPlayerChase) {
      const hx = heroChar.prevX + (heroChar.x - heroChar.prevX) * alpha;
      const hz = heroChar.prevY + (heroChar.y - heroChar.prevY) * alpha;
      const hy = Math.max(0, this.terrain.getHeightAt(hx, hz));

      // Lock-on camera framing (Z key)
      if (heroCtrl.lockedMonsterId && this.world.monsters) {
        const m = this.world.monsters.monsters.find((mm) => mm.id === heroCtrl.lockedMonsterId && mm.hp > 0);
        if (m) {
          const desiredYaw = Math.atan2(hx - m.x, hz - m.y);
          let diff = desiredYaw - this.chaseYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.chaseYaw += diff * Math.min(1, dt * 6);
        }
      }

      // Sync WASD camera-relative heading into HeroController seamlessly!
      heroCtrl.cameraYaw = this.chaseYaw;
      this.focusX = hx;
      this.focusZ = hz;
      this.focusY = hy + 6.5;

      // Soft FOV kick during Sprint or Resonance Form
      const sprinting = Boolean((heroCtrl.keys?.ShiftLeft || heroCtrl.keys?.ShiftRight) && heroChar.isMoving);
      const nextFov = heroChar.resonanceTimer > 0 ? 57 : sprinting ? 55 : 50;
      this.targetFov += (nextFov - this.targetFov) * Math.min(1, dt * 7);
      if (Math.abs(this.camera.fov - this.targetFov) > 0.05) {
        this.camera.fov = this.targetFov;
        this.camera.updateProjectionMatrix();
      }

      // Spring-arm terrain collision check along 5 probe steps
      const cosP = Math.cos(this.chasePitch);
      const sinP = Math.sin(this.chasePitch);
      const dirX = Math.sin(this.chaseYaw) * cosP;
      const dirY = sinP;
      const dirZ = Math.cos(this.chaseYaw) * cosP;

      let safeDist = this.chaseDist;
      for (let s = 1; s <= 5; s++) {
        const tDist = (s / 5) * this.chaseDist;
        const sx = hx + dirX * tDist;
        const sz = hz + dirZ * tDist;
        const sy = this.focusY + dirY * tDist;
        const terrainY = Math.max(0, this.terrain.getHeightAt(sx, sz)) + 4.5;
        if (sy < terrainY) {
          safeDist = Math.min(safeDist, Math.max(12, tDist * 0.88));
        }
      }
      this.currentSpringDist += (safeDist - this.currentSpringDist) * Math.min(1, dt * 12);

      this._desiredPos.set(
        hx + dirX * this.currentSpringDist,
        Math.max(4, this.focusY + dirY * this.currentSpringDist),
        hz + dirZ * this.currentSpringDist
      );
      this._lookVec.set(hx, hy + 7.2, hz);
    } else {
      // Clear hero cameraYaw fallback so 2D / God follow doesn't fight
      if (heroCtrl) heroCtrl.cameraYaw = null;
      if (Math.abs(this.camera.fov - 50) > 0.05) {
        this.camera.fov += (50 - this.camera.fov) * Math.min(1, dt * 6);
        this.camera.updateProjectionMatrix();
      }

      const safeDt = Math.min(Math.max(dt, 0.008), 0.25);
      const smooth = 1 - Math.exp(-safeDt * 8.0);
      if (this.followId !== null) {
        const target = this.world.charactersById.get(this.followId);
        if (target) {
          const tx = target.prevX + (target.x - target.prevX) * alpha;
          const tz = target.prevY + (target.y - target.prevY) * alpha;
          this.focusX += (tx - this.focusX) * smooth;
          this.focusZ += (tz - this.focusZ) * smooth;
        } else {
          this.followId = null;
        }
      } else if (this.panGoalX !== null) {
        const panSmooth = 1 - Math.exp(-safeDt * 6.5);
        this.focusX += (this.panGoalX - this.focusX) * panSmooth;
        this.focusZ += (this.panGoalZ - this.focusZ) * panSmooth;
        if (this.panGoalDist !== null) {
          this.targetDistance = this.panGoalDist;
        }
        if (Math.hypot(this.panGoalX - this.focusX, this.panGoalZ - this.focusZ) < 4) {
          this.panGoalX = null;
          this.panGoalZ = null;
          this.panGoalDist = null;
        }
      } else {
        // Inertia glide
        if (Math.abs(this.camProxy.vx) > 0.05 || Math.abs(this.camProxy.vy) > 0.05) {
          this.panByScreenDelta(-this.camProxy.vx, -this.camProxy.vy);
          this.camProxy.vx *= 0.88;
          this.camProxy.vy *= 0.88;
        }
      }

      this.distance += (this.targetDistance - this.distance) * smooth;
      const groundH = Math.max(0, this.terrain.getHeightAt(this.focusX, this.focusZ));
      this.focusY += ((groundH + 4) - this.focusY) * smooth;

      const cosP = Math.cos(this.godPitch);
      const sinP = Math.sin(this.godPitch);
      const cx = this.focusX + Math.sin(this.godYaw) * cosP * this.distance;
      const cz = this.focusZ + Math.cos(this.godYaw) * cosP * this.distance;
      const minCamY = Math.max(12, this.terrain.getHeightAt(cx, cz) + 10);
      const cy = Math.max(minCamY, this.focusY + sinP * this.distance);

      this._desiredPos.set(cx, cy, cz);
      this._lookVec.set(this.focusX, this.focusY, this.focusZ);
    }

    // Apply heavy-hit Combat screen shake
    const shake = this.world.combat?.screenShake || 0;
    if (shake > 0.05) {
      const sh = Math.min(2.8, shake * 0.25);
      this._desiredPos.x += (Math.random() - 0.5) * sh;
      this._desiredPos.y += (Math.random() - 0.5) * sh;
    }

    this.camera.position.copy(this._desiredPos);
    this.camera.lookAt(this._lookVec);
  }
}
