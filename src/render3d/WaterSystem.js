// WaterSystem: Stylized Ghibli Toon Ocean Shader (Depth Bands, Dual Wave Layers, Coastal Foam & Sun Glitter)

import * as THREE from 'three';
import { WORLD_H, WORLD_W } from '../data.js';

export class WaterSystem {
  constructor(scene, terrainBuilder) {
    this.scene = scene;
    this.terrain = terrainBuilder;

    this.uniforms = {
      uTime: { value: 0 },
      uWorldSize: { value: new THREE.Vector2(WORLD_W, WORLD_H) },
      uShoreTex: { value: terrainBuilder.shoreDistanceTexture },
      uDeepColor: { value: new THREE.Color('#134b7a') },
      uShallowColor: { value: new THREE.Color('#2ba4c4') },
      uReefColor: { value: new THREE.Color('#47d1c6') },
      uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() },
      uSunColor: { value: new THREE.Color('#fff4c4') },
      uSkyColor: { value: new THREE.Color('#8ecae6') },
      uFogColor: { value: new THREE.Color('#8ecae6') },
      uFogNear: { value: 1900 },
      uFogFar: { value: 8600 },
      uDaylight: { value: 1.0 },
      uQualityLevel: { value: 2.0 }
    };

    const vertexShader = `
      uniform float uTime;
      uniform float uQualityLevel;
      varying vec2 vWorldXZ;
      varying vec3 vViewPos;
      varying float vFogDepth;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        if (uQualityLevel > 0.5) {
          float w = sin(worldPos.x * 0.022 + uTime * 1.4) * cos(worldPos.z * 0.025 + uTime * 1.1);
          worldPos.y += w * 0.42;
        }
        vWorldXZ = worldPos.xz;
        vec4 mvPos = viewMatrix * worldPos;
        vViewPos = -mvPos.xyz;
        vFogDepth = -mvPos.z;
        gl_Position = projectionMatrix * mvPos;
      }
    `;

    const fragmentShader = `
      uniform float uTime;
      uniform vec2 uWorldSize;
      uniform sampler2D uShoreTex;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uReefColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uFogColor;
      uniform float uFogNear;
      uniform float uFogFar;
      uniform float uDaylight;
      uniform float uQualityLevel;

      varying vec2 vWorldXZ;
      varying vec3 vViewPos;
      varying float vFogDepth;

      void main() {
        vec2 shoreUv = clamp(vWorldXZ / uWorldSize, 0.002, 0.998);
        vec4 shoreSample = texture2D(uShoreTex, shoreUv);
        float foamProx = shoreSample.r;
        float shallowMask = shoreSample.g;
        float reefStrength = shoreSample.b;

        // 1. Depth-based anime water color (deep cobalt -> emerald -> turquoise reef)
        vec3 col = mix(uDeepColor, uShallowColor, smoothstep(0.05, 0.88, shallowMask));
        col = mix(col, uReefColor, smoothstep(0.55, 0.98, shallowMask) * reefStrength * 0.62);

        // 2. Two scrolling stylized wave highlight layers (stepped cel bands)
        vec2 uvA = vWorldXZ * 0.017 + vec2(uTime * 0.16, uTime * 0.10);
        float wA = sin(uvA.x + cos(uvA.y * 1.3)) * 0.5 + 0.5;
        float waveBand = smoothstep(0.76, 0.84, wA);
        if (uQualityLevel > 0.5) {
          vec2 uvB = vWorldXZ * 0.029 - vec2(uTime * 0.12, -uTime * 0.14);
          float wB = sin(uvB.y + sin(uvB.x * 1.1)) * 0.5 + 0.5;
          waveBand = max(waveBand, smoothstep(0.80, 0.88, wB) * 0.72);
        }
        col += vec3(0.16, 0.24, 0.28) * waveBand * (0.45 + 0.55 * uDaylight);

        // 3. Pulsing coastal white foam rings hugging island beaches
        float pulse = sin(foamProx * 18.0 - uTime * 2.6) * 0.5 + 0.5;
        float foamLine = smoothstep(0.55, 0.94, foamProx) * smoothstep(0.45, 0.82, pulse + foamProx * 0.45);
        col = mix(col, vec3(0.95, 0.99, 1.0), foamLine * 0.75);

        // 4. Fresnel sky tint + Sun Glitter sparkles
        vec3 V = normalize(vViewPos);
        vec3 N = normalize(vec3(
          cos(vWorldXZ.x * 0.04 + uTime * 1.8) * 0.09,
          1.0,
          sin(vWorldXZ.y * 0.04 - uTime * 1.5) * 0.09
        ));
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
        col = mix(col, uSkyColor, fresnel * 0.44);

        vec3 H = normalize(normalize(uSunDir) + V);
        float spec = pow(max(dot(N, H), 0.0), 52.0);
        float glitter = smoothstep(0.32, 0.65, spec);
        col += uSunColor * glitter * (0.4 + 0.6 * uDaylight);

        // 5. Distance atmospheric haze fog
        float fogFactor = smoothstep(uFogNear, uFogFar, vFogDepth);
        col = mix(col, uFogColor, fogFactor);

        gl_FragColor = vec4(col, 1.0);
      }
    `;

    this.geometry = new THREE.PlaneGeometry(16000, 16000, 36, 36);
    this.geometry.rotateX(-Math.PI * 0.5);
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader,
      fragmentShader,
      depthWrite: true
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.position.set(3000, 0, 2000);
    this.mesh.renderOrder = -2;
    scene.add(this.mesh);
  }

  update(animTime, camX, camZ, world, skySystem, quality) {
    // Snap ocean plane loosely in 200-unit increments around camera so sea is infinite with 0 popping
    this.mesh.position.x = Math.round(camX / 200) * 200;
    this.mesh.position.z = Math.round(camZ / 200) * 200;

    const sun = world.sun;
    const daylight = sun.daylight;
    const night = sun.nightStrength;
    const horiz = -Math.cos(sun.angle);

    this.uniforms.uTime.value = animTime;
    this.uniforms.uDaylight.value = daylight;
    this.uniforms.uQualityLevel.value = quality === 'low' ? 0.0 : quality === 'medium' ? 1.0 : 2.0;

    this.uniforms.uDeepColor.value.set('#0b1a40').lerp(new THREE.Color('#135285'), daylight);
    this.uniforms.uShallowColor.value.set('#143963').lerp(new THREE.Color('#2ba4c4'), daylight);
    this.uniforms.uReefColor.value.set('#1b5e73').lerp(new THREE.Color('#47d1c6'), daylight);

    this.uniforms.uSunDir.value.set(horiz * 0.85, Math.max(0.16, Math.abs(sun.height)), 0.38).normalize();
    this.uniforms.uSunColor.value.set(night > 0.4 ? '#9ab6f5' : sun.isDawnOrDusk ? '#ffba7a' : '#fff6d1');
    if (skySystem) {
      this.uniforms.uSkyColor.value.copy(skySystem.horizonColor);
      this.uniforms.uFogColor.value.copy(skySystem.fogColor);
    }
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
