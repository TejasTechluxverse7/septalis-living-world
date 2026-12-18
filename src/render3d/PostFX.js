// PostFX: High-Quality-Only EffectComposer (Bloom + FXAA + Atmospheric Vignette), Zero Overhead on Medium/Low

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';

const VignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    uIntensity: { value: 0.24 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uIntensity;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float d = distance(vUv, vec2(0.5));
      float vig = smoothstep(0.38, 0.92, d) * uIntensity;
      c.rgb *= (1.0 - vig);
      gl_FragColor = c;
    }
  `
};

export class PostFX {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.enabled = false;
    this.composer = null;
    this.bloomPass = null;
    this.fxaaPass = null;
    this.vignettePass = null;
  }

  _ensureComposer(w, h, dpr) {
    if (this.composer) return;
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);

    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    // Subtle Ghibli bloom strictly for HDR Sun, Fairy mushrooms, Abyssal lava & Night lanterns
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.22, 0.36, 0.96);
    this.composer.addPass(this.bloomPass);

    this.vignettePass = new ShaderPass(VignetteShader);
    this.composer.addPass(this.vignettePass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    this.fxaaPass = new ShaderPass(FXAAShader);
    this.fxaaPass.material.uniforms.resolution.value.set(1 / (w * dpr), 1 / (h * dpr));
    this.composer.addPass(this.fxaaPass);
  }

  resize(w, h, dpr) {
    if (!this.composer) return;
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    if (this.fxaaPass) {
      this.fxaaPass.material.uniforms.resolution.value.set(1 / Math.max(1, w * dpr), 1 / Math.max(1, h * dpr));
    }
  }

  render(quality, w, h, dpr, isFollowed = false) {
    if (quality === 'high') {
      this._ensureComposer(w, h, dpr);
      this.vignettePass.uniforms.uIntensity.value = isFollowed ? 0.34 : 0.20;
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  dispose() {
    this.composer?.dispose();
  }
}
