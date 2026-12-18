// Renderer3D: Three.js WebGL Anime/Ghibli Renderer Implementing Unified Interface & Strict Perf Budget

import * as THREE from 'three';
import { WORLD_H, WORLD_W } from '../data.js';
import { WORLD_VISTAS } from '../art/WorldArt.js';
import { TerrainBuilder } from './TerrainBuilder.js';
import { LightingRig } from './LightingRig.js';
import { SkySystem } from './SkySystem.js';
import { WaterSystem } from './WaterSystem.js';
import { PropFactory } from './PropFactory.js';
import { FaceTextureAtlas } from './FaceTexture.js';
import { CharacterFactory } from './CharacterFactory.js';
import { CrowdInstancer } from './CrowdInstancer.js';
import { MonsterFactory } from './MonsterFactory.js';
import { VFX3D } from './VFX3D.js';
import { CameraRigs } from './CameraRigs.js';
import { Picking3D } from './Picking.js';
import { PostFX } from './PostFX.js';
import { RendererBridge } from './RendererBridge.js';

export class Renderer3D {
  constructor(canvas, world, options = {}) {
    this.canvas = canvas;
    this.world = world;
    this.is3D = true;

    this.width = 1280;
    this.height = 720;
    this.dpr = 1;
    this.renderScale = 1.0;

    // Level 1-4 Quality Ladder (L4=High+PostFX, L3=High no bloom/grain/godrays, L2=0.85 scale+close shadows, L1=0.75 scale+no ambient)
    this.spriteFactory = { procedural: null };
    this.qualityMode = 'auto';        // 'auto' | 'low' | 'medium' | 'high'
    this.effectiveQuality = 'high';   // 'high' | 'medium' | 'low'
    this.qualityLevel = 4;            // 4 | 3 | 2 | 1
    this.fps = 60;
    this.animTime = 0;
    this.bakeReady = true;
    this.bakeProgress = 1;
    this._bakeStepIdx = 99;
    this._totalBakeSteps = 99;

    // Frame timing & adaptive performance ladder
    this._frameSamples = new Float32Array(60);
    this._frameCursor = 0;
    this._frameSum = 0;
    this._framesMeasured = 0;
    this._overBudgetSec = 0;
    this._underBudgetSec = 0;
    this._scaleOverSec = 0;
    this._scaleUnderSec = 0;
    this._unfocusedAccum = 0;

    // Per-section CPU profiling (ms) for F2 Performance Overlay
    this.cpuTimings = { worldSimMs: 0, bridgeMs: 0, envMs: 0, renderMs: 0, totalMs: 0 };

    // Initialize WebGLRenderer (antialias false by default per perf rules)
    this.webgl = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false
    });
    this.webgl.outputColorSpace = THREE.SRGBColorSpace;
    this.webgl.toneMapping = THREE.ACESFilmicToneMapping;
    this.webgl.toneMappingExposure = 0.98;
    this.webgl.shadowMap.enabled = true;
    this.webgl.shadowMap.type = THREE.PCFShadowMap;
    this.webgl.info.autoReset = false;

    this.scene = new THREE.Scene();

    // Instantiate modular 3D subsystems
    this.lighting = new LightingRig(this.scene, world);
    this.terrain = new TerrainBuilder(world);
    this.terrain.buildAll(this.scene, this.lighting);
    this.sky = new SkySystem(this.scene);
    this.water = new WaterSystem(this.scene, this.terrain);
    this.props = new PropFactory(this.scene, world, this.terrain, this.lighting);
    this.faceAtlas = new FaceTextureAtlas(this.lighting);
    this.charFactory = new CharacterFactory(this.scene, this.lighting, this.faceAtlas);
    this.crowd = new CrowdInstancer(this.scene, this.lighting);
    this.monsters = new MonsterFactory(this.scene, this.lighting);
    this.vfx = new VFX3D(this.scene, this.terrain);
    this.cameraRigs = new CameraRigs(world, this.terrain);
    this.picking = new Picking3D(world, this.terrain);
    this.postFX = new PostFX(this.webgl, this.scene, this.cameraRigs.camera);
    this.bridge = new RendererBridge(world, this.terrain, this.charFactory, this.crowd, this.monsters, this.vfx);

    // Cold-open / Lightning visual scrim synced seamlessly with OpeningSequence
    this._overlayMat = new THREE.MeshBasicMaterial({
      color: '#060916',
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false
    });
    this._overlayQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this._overlayMat);
    this._overlayQuad.frustumCulled = false;
    this._overlayQuad.renderOrder = 9999;

    this.init(options);
    this.resize();
  }

  init() {
    this.setQuality(this.qualityMode);
    this.panTo(3000, 2000, 0.72);
  }

  // Compatibility getters/setters matching 2D Renderer API
  get cam() { return this.cameraRigs.camProxy; }
  get selectedId() { return this.cameraRigs.selectedId; }
  set selectedId(v) { this.cameraRigs.selectedId = v; }
  get followId() { return this.cameraRigs.followId; }
  set followId(v) { this.cameraRigs.followId = v; }
  get currentVistaId() { return this.cameraRigs.currentVistaId; }
  set currentVistaId(v) { this.cameraRigs.currentVistaId = v; }

  stepBake() { return true; }
  bakeAllSync() { return true; }

  setQuality(mode) {
    this.setQualityMode(mode);
  }

  setQualityMode(mode) {
    this.qualityMode = mode || 'auto';
    if (this.qualityMode === 'low') {
      this.qualityLevel = 1;
      this.effectiveQuality = 'low';
      this.renderScale = 0.75;
    } else if (this.qualityMode === 'medium') {
      this.qualityLevel = 2;
      this.effectiveQuality = 'medium';
      this.renderScale = 0.85;
    } else if (this.qualityMode === 'high') {
      this.qualityLevel = 4;
      this.effectiveQuality = 'high';
      this.renderScale = 1.0;
    } else {
      this.qualityLevel = 4;
      this.effectiveQuality = 'high';
    }

    this.lighting.setQuality(this.effectiveQuality, this.webgl);
    this.resize();
  }

  setQualityLevel(level) {
    const lv = Math.max(1, Math.min(4, level | 0));
    this.qualityLevel = lv;
    this.effectiveQuality = lv >= 3 ? 'high' : lv === 2 ? 'medium' : 'low';
    this.renderScale = lv === 1 ? 0.75 : lv === 2 ? 0.85 : 1.0;
    if (this.perf) this.perf.qualityLevel = lv;
    this.lighting.setQuality(this.effectiveQuality, this.webgl);
    this.resize();
  }

  resize() {
    const W = Math.max(320, (typeof window !== 'undefined' ? window.innerWidth : 1280) | 0);
    const H = Math.max(240, (typeof window !== 'undefined' ? window.innerHeight : 720) | 0);
    this.width = W;
    this.height = H;

    const maxDpr = this.effectiveQuality === 'low' ? 1.0 : this.effectiveQuality === 'medium' ? 1.15 : 1.25;
    const baseDpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    this.dpr = Math.min(baseDpr, maxDpr) * this.renderScale;

    this.webgl.setPixelRatio(this.dpr);
    this.webgl.setSize(W, H, false);
    this.cameraRigs.resize(W, H);
    this.postFX.resize(W, H, this.dpr);
  }

  panTo(wx, wy, zoom = null) {
    this.cameraRigs.panTo(wx, wy, zoom);
  }

  zoomAt(factor, sx, sy) {
    // Cursor-aware zoom toward ground intersection only when zooming in near focus (never fling away on zoom-out)
    if (factor > 1 && sx !== undefined && sy !== undefined && !this.cameraRigs.followId) {
      const hit = this.screenToWorld(sx, sy);
      if (hit) {
        const dx = hit.x - this.cameraRigs.focusX;
        const dz = hit.y - this.cameraRigs.focusZ;
        if (dx * dx + dz * dz < 1440000) {
          this.cameraRigs.focusX = Math.max(0, Math.min(WORLD_W, this.cameraRigs.focusX + dx * 0.14));
          this.cameraRigs.focusZ = Math.max(0, Math.min(WORLD_H, this.cameraRigs.focusZ + dz * 0.14));
        }
      }
    }
    this.cameraRigs.zoomBy(factor);
  }

  screenToWorld(sx, sy) {
    return this.picking.screenToWorld(sx, sy, this.width, this.height, this.cameraRigs.camera);
  }

  pick(sx, sy) {
    return this.pickCharacterAt(sx, sy);
  }

  pickCharacterAt(sx, sy) {
    return this.picking.pickCharacterAt(
      sx, sy, this.width, this.height, this.cameraRigs.camera, this.cameraRigs.focusX, this.cameraRigs.focusZ
    );
  }

  follow(charId) {
    this.startFollow(charId);
  }

  startFollow(charId) {
    this.cameraRigs.startFollow(charId);
  }

  stopFollow() {
    this.cameraRigs.stopFollow();
  }

  getVistas() {
    return WORLD_VISTAS;
  }

  setVista(id) {
    return this.cameraRigs.setVista(id);
  }

  _updateQualityLadder(frameMs, dt) {
    this._frameSum -= this._frameSamples[this._frameCursor];
    this._frameSamples[this._frameCursor] = frameMs;
    this._frameSum += frameMs;
    this._frameCursor = (this._frameCursor + 1) % 60;
    if (this._framesMeasured < 60) this._framesMeasured++;
    const avgMs = this._frameSum / this._framesMeasured;
    this.fps = Math.min(60, Math.round(1000 / Math.max(8, avgMs)));

    if (this.qualityMode !== 'auto' || this._framesMeasured < 30) return;

    // Adaptive resolution scale (0.75..1.0) when > 20 ms for 2 s + Level 4 -> 3 -> 2 -> 1 ladder (>20ms/3s down, <12ms/15s up)
    if (avgMs > 20) {
      this._scaleOverSec += dt;
      this._scaleUnderSec = 0;
      this._overBudgetSec += dt;
      this._underBudgetSec = 0;
      if (this._scaleOverSec > 2.0 && this.renderScale > 0.76) {
        this._scaleOverSec = 0;
        this.renderScale = Math.max(0.75, +(this.renderScale - 0.1).toFixed(2));
        this.resize();
      }
      if (this._overBudgetSec > 3.0) {
        this._overBudgetSec = 0;
        if (this.qualityLevel > 1) {
          this.setQualityLevel(this.qualityLevel - 1);
          this.world.questRunner?.showToast(`Quality Auto-Scaled to Level ${this.qualityLevel}`, '#38bdf8');
        }
      }
    } else if (avgMs < 12) {
      this._scaleUnderSec += dt;
      this._scaleOverSec = 0;
      this._underBudgetSec += dt;
      this._overBudgetSec = 0;
      if (this._scaleUnderSec > 8.0 && this.renderScale < 1.0) {
        this._scaleUnderSec = 0;
        this.renderScale = Math.min(1.0, +(this.renderScale + 0.1).toFixed(2));
        this.resize();
      }
      if (this._underBudgetSec > 15.0) {
        this._underBudgetSec = 0;
        if (this.qualityLevel < 4) {
          this.setQualityLevel(this.qualityLevel + 1);
          this.world.questRunner?.showToast(`Quality Restored to Level ${this.qualityLevel}`, '#34d399');
        }
      }
    } else {
      this._overBudgetSec = Math.max(0, this._overBudgetSec - dt * 0.5);
      this._scaleOverSec = Math.max(0, this._scaleOverSec - dt * 0.5);
      this._underBudgetSec = 0;
      this._scaleUnderSec = 0;
    }
  }

  draw(frameDtSec, alpha = 1) {
    if (typeof document !== 'undefined' && document.hidden) return;
    // Cap unfocused window to ~30 FPS cleanly
    if (typeof document !== 'undefined' && document.hasFocus && !document.hasFocus()) {
      this._unfocusedAccum += frameDtSec;
      if (this._unfocusedAccum < 1 / 30) return;
      frameDtSec = this._unfocusedAccum;
      this._unfocusedAccum = 0;
    }

    const tStart = performance.now();
    this.animTime += frameDtSec;

    // 1. Update camera & focus
    this.cameraRigs.update(frameDtSec, alpha);
    const camPos = this.cameraRigs.camera.position;
    const fx = this.cameraRigs.focusX;
    const fz = this.cameraRigs.focusZ;
    this.world.cameraFocus.x = fx;
    this.world.cameraFocus.y = fz;
    this.world.selectedId = this.selectedId;
    this.world.followId = this.followId;
    const vr = Math.min(1800, Math.max(320, this.cameraRigs.distance * 2.2));
    this.world.viewBounds.l = fx - vr;
    this.world.viewBounds.r = fx + vr;
    this.world.viewBounds.t = fz - vr;
    this.world.viewBounds.b = fz + vr;

    // 2. Environment (Sky, Ocean, Terrain LOD, Lighting, Props, Ships)
    const tEnv0 = performance.now();
    const tIsl0 = tEnv0;
    this.terrain.updateLOD(camPos.x, camPos.z);
    const tIsl1 = performance.now();
    const tLight0 = tIsl1;
    this.lighting.update(fx, fz, this.terrain, this.effectiveQuality, this.animTime);
    const tLight1 = performance.now();
    this.sky.update(frameDtSec, this.animTime, camPos, this.world, this.effectiveQuality);
    const tOcean0 = performance.now();
    this.water.update(this.animTime, camPos.x, camPos.z, this.world, this.sky, this.effectiveQuality);
    const tOcean1 = performance.now();
    const tBld0 = tOcean1;
    this.props.update(this.animTime, camPos.x, camPos.z, this.effectiveQuality);
    const tEnv1 = performance.now();

    // 3. Bridge Sim -> 3D Entities & VFX
    const tBridge0 = performance.now();
    this.bridge.syncFrame(
      this.cameraRigs.camera, fx, fz, this.animTime, alpha,
      this.selectedId, this.followId, this.effectiveQuality
    );
    const tBridge1 = performance.now();

    // Update screen fade/flash scrim cleanly (cold-open fade, lightning, KO respawn fade)
    if (typeof document !== 'undefined') {
      const scrim = document.getElementById('world-fade-scrim');
      if (scrim) {
        const black = Math.max(
          this.world.hero ? this.world.hero.koRespawnFade : 0,
          this.world.cinematic ? (this.world.cinematic.fadeBlackAlpha || 0) : 0
        );
        const flash = Math.max(
          this.world.combat ? this.world.combat.impactFlash * 2.5 : 0,
          this.world.cinematic ? (this.world.cinematic.lightningAlpha || 0) * 0.55 : 0
        );
        if (flash > 0.03) {
          scrim.style.background = '#ffffff';
          scrim.style.opacity = String(Math.min(0.65, flash).toFixed(2));
        } else {
          scrim.style.background = '#060916';
          scrim.style.opacity = String(Math.min(0.96, black).toFixed(2));
        }
      }
    }

    // 4. Render Scene (EffectComposer PostFX only on Level 4 High quality; L1-L3 use crisp direct render)
    const tRen0 = performance.now();
    this.webgl.info.reset();
    this.postFX.render(this.qualityLevel >= 4 ? 'high' : 'medium', this.width, this.height, this.dpr, this.followId !== null);
    const tRen1 = performance.now();

    const totalMs = tRen1 - tStart;
    this.cpuTimings.envMs = +(tEnv1 - tEnv0).toFixed(2);
    this.cpuTimings.bridgeMs = +(tBridge1 - tBridge0).toFixed(2);
    this.cpuTimings.renderMs = +(tRen1 - tRen0).toFixed(2);
    this.cpuTimings.totalMs = +totalMs.toFixed(2);

    if (this.perf) {
      this.perf.renderMs = this.cpuTimings.totalMs;
      this.perf.drawCalls = this.webgl.info.render.calls;
      this.perf.visibleCharacters = this.charFactory.activeById.size + this.crowd.midCount + this.crowd.farCount;
      this.perf.sections.islands = +(tIsl1 - tIsl0).toFixed(2);
      this.perf.sections.lighting = +(tLight1 - tLight0).toFixed(2);
      this.perf.sections.ocean = +(tOcean1 - tOcean0).toFixed(2);
      this.perf.sections.buildings = +(tEnv1 - tBld0).toFixed(2);
      this.perf.sections.characters = +(this.bridge.lastTimings?.characters || 0).toFixed(2);
      this.perf.sections.monsters = +(this.bridge.lastTimings?.monsters || 0).toFixed(2);
      this.perf.sections.particles = +(this.bridge.lastTimings?.particles || 0).toFixed(2);
    }

    this._updateQualityLadder(Math.max(frameDtSec * 1000, totalMs), frameDtSec);
  }

  getPerfStats() {
    const info = this.webgl.info;
    // Estimate GPU VRAM from baked CanvasTextures / DataTextures (< 64 MB budget)
    const texCount = info.memory.textures;
    const estTexMB = +(
      0.25 + // paperGrain 256x256
      0.38 + // shoreDistance 384x256
      4.00 + // FaceRig atlas 1024x1024
      3.50 + // Sun, moon, clouds, blob shadow, sprites
      (this.effectiveQuality === 'high' ? 16.0 : this.effectiveQuality === 'medium' ? 4.0 : 0) // shadow map + composer targets
    ).toFixed(2);

    return {
      calls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: texCount,
      estTextureMB: estTexMB,
      quality: this.effectiveQuality,
      qualityMode: this.qualityMode,
      renderScale: this.renderScale,
      fps: this.fps,
      cpu: this.cpuTimings
    };
  }

  getMemoryReport() {
    const p = this.getPerfStats();
    return {
      portraitsMB: 0,
      closeMB: 0,
      midMB: 0,
      atlasMB: p.estTextureMB,
      spriteTotalMB: p.estTextureMB,
      totalMB: p.estTextureMB
    };
  }

  getBakedMemoryMB() {
    return this.getPerfStats().estTextureMB;
  }

  dispose() {
    this.terrain.dispose();
    this.lighting.dispose();
    this.sky.dispose();
    this.water.dispose();
    this.props.dispose();
    this.faceAtlas.dispose();
    this.charFactory.dispose();
    this.crowd.dispose();
    this.monsters.dispose();
    this.vfx.dispose();
    this.postFX.dispose();
    this._overlayMat.dispose();
    this._overlayQuad.geometry.dispose();
    this.webgl.dispose();
  }
}
