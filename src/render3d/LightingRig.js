// LightingRig: Sun DirectionalLight, Shadows (Quality-scaled), Hemisphere Ambient, 16-PointLight Pool & Shared Toon Rim Shader

import * as THREE from 'three';

const MAX_POINT_LIGHTS = 16;

const _cDawn = new THREE.Color('#ff9d6e');
const _cNoon = new THREE.Color('#fff9ed');
const _cDusk = new THREE.Color('#ff6e42');
const _cNight = new THREE.Color('#6f8ce0');

const _skyDawn = new THREE.Color('#fda47e');
const _skyNoon = new THREE.Color('#9bd8ff');
const _skyDusk = new THREE.Color('#a86c9e');
const _skyNight = new THREE.Color('#1a2859');

const _gndDay = new THREE.Color('#476b48');
const _gndNight = new THREE.Color('#141c38');

export class LightingRig {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;

    this.gradientMap = this._create3StepGradientMap();
    this.sharedRimUniforms = {
      uRimColor: { value: new THREE.Color('#fff4cc') },
      uRimStrength: { value: 0.48 },
      uCoolShadow: { value: new THREE.Color('#1e2450') }
    };

    // Main Sun / Moon Directional Light (ONE dynamic shadow map tracking view focus)
    this.sunLight = new THREE.DirectionalLight('#fff8eb', 2.1);
    this.sunLight.position.set(1200, 1400, 600);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 100;
    this.sunLight.shadow.camera.far = 3600;
    const frust = 340;
    this.sunLight.shadow.camera.left = -frust;
    this.sunLight.shadow.camera.right = frust;
    this.sunLight.shadow.camera.top = frust;
    this.sunLight.shadow.camera.bottom = -frust;
    this.sunLight.shadow.bias = -0.0007;
    this.sunLight.shadow.normalBias = 0.035;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // Ambient sky/ground light
    this.hemiLight = new THREE.HemisphereLight('#9bd8ff', '#476b48', 0.92);
    scene.add(this.hemiLight);

    // Pooled max 16 dynamic PointLights for nearest night lanterns / fires / lava / mushrooms
    this.pointLights = [];
    for (let i = 0; i < MAX_POINT_LIGHTS; i++) {
      const pl = new THREE.PointLight('#ffd97d', 0, 165, 1.45);
      pl.castShadow = false;
      pl.visible = false;
      scene.add(pl);
      this.pointLights.push(pl);
    }

    this._trackedLights = [];
    this._collectAllStaticWorldLights();
  }

  _collectAllStaticWorldLights() {
    for (let i = 0; i < this.world.islands.length; i++) {
      const isl = this.world.islands[i];
      for (let j = 0; j < isl.lights.length; j++) {
        const l = isl.lights[j];
        this._trackedLights.push({
          x: l.x,
          z: l.y,
          radius: l.radius || 80,
          color: new THREE.Color(l.color || '#ffd97d'),
          alwaysOn: Boolean(l.alwaysOn),
          islandId: isl.id
        });
      }
    }
  }

  _create3StepGradientMap() {
    // 3-step anime cel band: Shadow (78) | Midtone (166) | Lit (255)
    const data = new Uint8Array([
      82, 82, 102, 255,
      170, 170, 176, 255,
      255, 252, 244, 255
    ]);
    const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }

  // Create a shared MeshToonMaterial enhanced cleanly with Fresnel Rim Light on sun side + cool shadow
  createToonMaterial(options = {}) {
    const mat = new THREE.MeshToonMaterial({
      gradientMap: this.gradientMap,
      ...options
    });
    const shared = this.sharedRimUniforms;
    mat.customProgramCacheKey = () => 'septalis_anime_toon_v1';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRimColor = shared.uRimColor;
      shader.uniforms.uRimStrength = shared.uRimStrength;
      shader.uniforms.uCoolShadow = shared.uCoolShadow;
      shader.fragmentShader =
        `uniform vec3 uRimColor;\nuniform float uRimStrength;\nuniform vec3 uCoolShadow;\n` +
        shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `
          float rimDot = 1.0 - max(dot(normalize(normal), normalize(vViewPosition)), 0.0);
          float rimStep = smoothstep(0.58, 0.86, rimDot) * uRimStrength;
          gl_FragColor.rgb += uRimColor * rimStep;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb + uCoolShadow * 0.10, 0.18);
          #include <dithering_fragment>
          `
        );
    };
    return mat;
  }

  setQuality(quality, renderer = null) {
    if (quality === 'low') {
      this.sunLight.castShadow = false;
    } else if (quality === 'medium') {
      this.sunLight.castShadow = true;
      if (this.sunLight.shadow.mapSize.x !== 1024) {
        this.sunLight.shadow.mapSize.set(1024, 1024);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
    } else {
      this.sunLight.castShadow = true;
      if (this.sunLight.shadow.mapSize.x !== 2048) {
        this.sunLight.shadow.mapSize.set(2048, 2048);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
    }
    if (renderer) {
      renderer.shadowMap.enabled = quality !== 'low';
    }
  }

  update(focusX, focusZ, terrainBuilder, quality, animTime) {
    const sun = this.world.sun;
    const t = sun.t;
    const h = sun.height;
    const daylight = sun.daylight;
    const night = sun.nightStrength;
    const horiz = -Math.cos(sun.angle);

    // Position Sun directional light smoothly above view focus
    const dirY = h > -0.05 ? Math.max(0.24, Math.abs(Math.sin(sun.angle))) : Math.max(0.25, Math.abs(Math.sin(sun.angle)));
    const sx = h > -0.05 ? horiz * 950 : -horiz * 850;
    const sy = dirY * 1150;
    const sz = 460;

    // Snap target gently to 8-unit texel grid to stop shadow crawl
    const tx = Math.round(focusX / 8) * 8;
    const tz = Math.round(focusZ / 8) * 8;
    this.sunLight.target.position.set(tx, 0, tz);
    this.sunLight.target.updateMatrixWorld();
    this.sunLight.position.set(tx + sx, sy, tz + sz);

    // Tint DirectionalLight by dawn / noon / dusk / night
    if (night > 0.5) {
      this.sunLight.color.copy(_cNight);
      this.sunLight.intensity = 0.72 + 0.18 * (1 - night);
      this.sharedRimUniforms.uRimColor.value.set('#9ec5ff');
      this.sharedRimUniforms.uRimStrength.value = 0.34;
    } else if (t >= 0.18 && t < 0.36) {
      const k = Math.max(0, Math.min(1, (t - 0.18) / 0.18));
      this.sunLight.color.copy(_cDawn).lerp(_cNoon, k);
      this.sunLight.intensity = 1.45 + k * 0.75;
      this.sharedRimUniforms.uRimColor.value.set('#ffd0a6');
      this.sharedRimUniforms.uRimStrength.value = 0.56;
    } else if (t >= 0.65 && t < 0.84) {
      const k = Math.max(0, Math.min(1, (t - 0.65) / 0.19));
      this.sunLight.color.copy(_cNoon).lerp(_cDusk, k);
      this.sunLight.intensity = 2.15 - k * 0.75;
      this.sharedRimUniforms.uRimColor.value.set('#ff9b66');
      this.sharedRimUniforms.uRimStrength.value = 0.62;
    } else {
      this.sunLight.color.copy(_cNoon);
      this.sunLight.intensity = 1.62;
      this.sharedRimUniforms.uRimColor.value.set('#fff4cc');
      this.sharedRimUniforms.uRimStrength.value = 0.28;
    }

    // Hemisphere ambient lighting
    const duskMix = sun.isDawnOrDusk ? Math.max(0, 1 - Math.abs(daylight - 0.5) * 2.2) : 0;
    this.hemiLight.color.copy(_skyNight).lerp(_skyNoon, daylight).lerp(t < 0.5 ? _skyDawn : _skyDusk, duskMix * 0.55);
    this.hemiLight.groundColor.copy(_gndNight).lerp(_gndDay, daylight);
    this.hemiLight.intensity = 0.58 + daylight * 0.46;

    // Assign pooled PointLights to up to 16 nearest active lit sources (disabled on Low quality)
    const allowPt = quality !== 'low';
    if (!allowPt || (night <= 0.05 && Math.hypot(focusX - 5150, focusZ - 3200) > 1000)) {
      for (let i = 0; i < MAX_POINT_LIGHTS; i++) {
        this.pointLights[i].visible = false;
      }
      return;
    }

    // Partial selection scan for nearest 16 lights around camera focus
    const chosen = [];
    const maxDistSq = 920 * 920;
    for (let i = 0; i < this._trackedLights.length; i++) {
      const l = this._trackedLights[i];
      if (!l.alwaysOn && night <= 0.06) continue;
      const dx = l.x - focusX;
      const dz = l.z - focusZ;
      const d2 = dx * dx + dz * dz;
      if (d2 > maxDistSq) continue;
      if (chosen.length < MAX_POINT_LIGHTS) {
        chosen.push({ l, d2 });
        chosen.sort((a, b) => b.d2 - a.d2);
      } else if (d2 < chosen[0].d2) {
        chosen[0] = { l, d2 };
        chosen.sort((a, b) => b.d2 - a.d2);
      }
    }

    for (let i = 0; i < MAX_POINT_LIGHTS; i++) {
      const pl = this.pointLights[i];
      if (i < chosen.length) {
        const { l } = chosen[i];
        const flicker = l.alwaysOn ? (0.88 + Math.sin(animTime * 5 + i) * 0.12) : 1.0;
        const strength = (l.alwaysOn ? (0.75 + night * 0.9) : night * 1.35) * flicker;
        const groundY = terrainBuilder ? terrainBuilder.getHeightAt(l.x, l.z) : 8;
        pl.visible = strength > 0.05;
        pl.position.set(l.x, Math.max(4, groundY + 12), l.z);
        pl.color.copy(l.color);
        pl.distance = Math.max(120, l.radius * 2.1);
        pl.intensity = strength * 35;
      } else {
        pl.visible = false;
      }
    }
  }

  dispose() {
    this.gradientMap?.dispose();
  }
}
