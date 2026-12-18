// SkySystem: Gradient Sky Dome, Distance Atmospheric Fog, Ornate Sun + Rays + God Rays, Moon, Stars & Billboarding Ghibli Clouds

import * as THREE from 'three';
import { WORLD_H, WORLD_W } from '../data.js';
import { bakeOrnateSunFiligree, bakeVolumetricCloud } from '../art/WorldArt.js';

function createCanvasFn(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export class SkySystem {
  constructor(scene) {
    this.scene = scene;
    this.horizonColor = new THREE.Color('#a5d8f3');
    this.zenithColor = new THREE.Color('#2d70b8');
    this.fogColor = new THREE.Color('#9cd1ec');

    scene.fog = new THREE.Fog(this.fogColor, 1750, 8600);

    // 1. Gradient Sky Dome Sphere
    this.skyUniforms = {
      uTopColor: { value: this.zenithColor },
      uHorizonColor: { value: this.horizonColor },
      uDuskBand: { value: new THREE.Color('#ff9d78') },
      uDuskWeight: { value: 0 }
    };
    this.skyGeo = new THREE.SphereGeometry(7800, 24, 16);
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vLocalDir;
        void main() {
          vLocalDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uDuskBand;
        uniform float uDuskWeight;
        varying vec3 vLocalDir;
        void main() {
          float h = clamp(vLocalDir.y, 0.0, 1.0);
          vec3 sky = mix(uHorizonColor, uTopColor, pow(h, 0.55));
          float band = exp(-h * 6.5) * uDuskWeight;
          sky = mix(sky, uDuskBand, clamp(band, 0.0, 0.82));
          gl_FragColor = vec4(sky, 1.0);
        }
      `
    });
    this.skyDome = new THREE.Mesh(this.skyGeo, this.skyMat);
    this.skyDome.renderOrder = -10;
    scene.add(this.skyDome);

    // 2. Ornate Sun Billboard + Rotating Rays + Additive God Rays
    const sunCanvas = bakeOrnateSunFiligree(createCanvasFn);
    this.sunTex = new THREE.CanvasTexture(sunCanvas);
    this.sunTex.colorSpace = THREE.SRGBColorSpace;
    this.sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.sunTex,
      transparent: true,
      depthWrite: false,
      fog: false
    }));
    this.sunSprite.scale.set(620, 620, 1);
    scene.add(this.sunSprite);

    const rayTex = this._bakeSunRayTexture();
    this.sunRayTex = rayTex;
    this.sunRaySprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: rayTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false
    }));
    this.sunRaySprite.scale.set(960, 960, 1);
    scene.add(this.sunRaySprite);

    // Subtle volumetric God-Ray cones visible near dawn/dusk (High/Medium quality)
    this.godRays = [];
    const coneGeo = new THREE.ConeGeometry(280, 2600, 12, 1, true);
    coneGeo.translate(0, -1300, 0);
    this.godRayGeo = coneGeo;
    this.godRayMat = new THREE.MeshBasicMaterial({
      color: '#ffe5a3',
      transparent: true,
      opacity: 0.08,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false
    });
    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(coneGeo, this.godRayMat);
      mesh.rotation.z = (i - 1.5) * 0.24;
      mesh.rotation.x = 0.16;
      scene.add(mesh);
      this.godRays.push(mesh);
    }

    // 3. Crescent Moon Billboard
    this.moonTex = this._bakeMoonTexture();
    this.moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.moonTex,
      transparent: true,
      depthWrite: false,
      fog: false
    }));
    this.moonSprite.scale.set(280, 280, 1);
    scene.add(this.moonSprite);

    // 4. Night Stars Points Field
    const starCount = 320;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = ((i * 2311 + 17) % 1000) / 1000 * Math.PI * 2;
      const phi = 0.12 + (((i * 4129 + 83) % 1000) / 1000) * 1.15;
      const r = 6400;
      starPos[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
      starPos[i * 3 + 1] = Math.sin(phi) * r;
      starPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
    }
    this.starGeo = new THREE.BufferGeometry();
    this.starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({
      color: '#fefce8',
      size: 28,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false
    });
    this.stars = new THREE.Points(this.starGeo, this.starMat);
    scene.add(this.stars);

    // 5. Drifting Ghibli Volumetric Clouds (10 sprites across 2 parallax speeds)
    this.cloudTextures = [];
    this.cloudMats = [];
    this.clouds = [];
    for (let v = 0; v < 3; v++) {
      const cDay = new THREE.CanvasTexture(bakeVolumetricCloud(createCanvasFn, v, 'day'));
      cDay.colorSpace = THREE.SRGBColorSpace;
      this.cloudTextures.push(cDay);
      const mat = new THREE.SpriteMaterial({
        map: cDay,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        fog: true
      });
      this.cloudMats.push(mat);
    }
    for (let i = 0; i < 10; i++) {
      const sp = new THREE.Sprite(this.cloudMats[i % 3]);
      const baseScale = 340 + (i % 4) * 95;
      sp.scale.set(baseScale * 1.9, baseScale * 0.95, 1);
      const cx = (i / 10) * (WORLD_W + 1200) - 400;
      const cz = 350 + ((i * 733) % (WORLD_H - 700));
      const cy = 540 + (i % 3) * 95;
      sp.position.set(cx, cy, cz);
      scene.add(sp);
      this.clouds.push({ sprite: sp, speed: (i % 2 === 0 ? 18 : 29), cz, cy });
    }
  }

  _bakeSunRayTexture() {
    const c = createCanvasFn(256, 256);
    const ctx = c.getContext('2d');
    ctx.translate(128, 128);
    for (let i = 0; i < 20; i++) {
      ctx.rotate((Math.PI * 2) / 20);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 240, 170, 0.42)' : 'rgba(255, 215, 120, 0.24)';
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(122, 0);
      ctx.lineTo(0, 5);
      ctx.closePath();
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _bakeMoonTexture() {
    const c = createCanvasFn(128, 128);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 18, 64, 64, 62);
    g.addColorStop(0, 'rgba(220, 235, 255, 0.92)');
    g.addColorStop(0.55, 'rgba(180, 205, 255, 0.35)');
    g.addColorStop(1, 'rgba(150, 180, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#eef5ff';
    ctx.beginPath();
    ctx.arc(64, 64, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(74, 58, 20, 0, Math.PI * 2);
    ctx.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  update(dt, animTime, camPos, world, quality) {
    this.skyDome.position.copy(camPos);
    this.stars.position.copy(camPos);

    const sun = world.sun;
    const daylight = sun.daylight;
    const night = sun.nightStrength;
    const t = sun.t;
    const duskWeight = sun.isDawnOrDusk ? Math.max(0, 1 - Math.abs(daylight - 0.5) * 2.2) : 0;

    // Sky colors + matching atmospheric haze fog
    this.zenithColor.set('#0b1332').lerp(new THREE.Color('#276cb5'), daylight);
    this.horizonColor.set('#182a59').lerp(new THREE.Color('#a4d8f2'), daylight);
    const duskTone = new THREE.Color(t < 0.5 ? '#ff9f76' : '#f2726b');
    this.horizonColor.lerp(duskTone, duskWeight * 0.62);
    this.fogColor.copy(this.horizonColor);
    if (this.scene.fog) {
      this.scene.fog.color.copy(this.fogColor);
    }

    this.skyUniforms.uTopColor.value.copy(this.zenithColor);
    this.skyUniforms.uHorizonColor.value.copy(this.horizonColor);
    this.skyUniforms.uDuskBand.value.copy(duskTone);
    this.skyUniforms.uDuskWeight.value = duskWeight;

    // Position Sun & Moon relative to camera dome
    const sunX = -Math.cos(sun.angle) * 5200;
    const sunY = sun.height * 4600;
    const sunZ = -2600;
    const sunVis = sun.height > -0.18;
    this.sunSprite.visible = sunVis;
    this.sunRaySprite.visible = sunVis;
    if (sunVis) {
      this.sunSprite.position.set(camPos.x + sunX, sunY, camPos.z + sunZ);
      this.sunRaySprite.position.copy(this.sunSprite.position);
      this.sunRaySprite.material.rotation = animTime * 0.14;
      const sAlpha = Math.max(0, Math.min(1, (sun.height + 0.18) / 0.28));
      this.sunSprite.material.opacity = sAlpha;
      this.sunRaySprite.material.opacity = sAlpha * 0.65;
    }

    const showGodRays = quality !== 'low' && sunVis && duskWeight > 0.12;
    this.godRayMat.opacity = showGodRays ? duskWeight * 0.095 : 0;
    for (let i = 0; i < this.godRays.length; i++) {
      const m = this.godRays[i];
      m.visible = showGodRays;
      if (showGodRays) {
        m.position.set(camPos.x + sunX * 0.45 + (i - 1.5) * 260, Math.max(550, sunY * 0.45), camPos.z + sunZ * 0.45);
      }
    }

    const moonVis = night > 0.15;
    this.moonSprite.visible = moonVis;
    if (moonVis) {
      this.moonSprite.position.set(camPos.x - sunX * 0.85, Math.max(380, -sunY * 0.72), camPos.z - 2800);
      this.moonSprite.material.opacity = Math.min(1, (night - 0.15) * 1.4);
    }

    this.stars.visible = night > 0.18;
    this.starMat.opacity = Math.max(0, (night - 0.18) * 1.1);

    // Clouds drift and tint with sun phase
    const cTint = new THREE.Color('#ffffff');
    if (night > 0.3) cTint.lerp(new THREE.Color('#3b4e82'), night * 0.85);
    if (duskWeight > 0.05) cTint.lerp(new THREE.Color('#ffbfa8'), duskWeight * 0.75);
    const maxClouds = quality === 'low' ? 5 : this.clouds.length;
    for (let i = 0; i < this.cloudMats.length; i++) {
      this.cloudMats[i].color.copy(cTint);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.sprite.visible = i < maxClouds;
      if (!c.sprite.visible) continue;
      c.sprite.position.x += c.speed * dt;
      if (c.sprite.position.x > WORLD_W + 1000) c.sprite.position.x = -900;
    }
  }

  dispose() {
    this.skyGeo.dispose();
    this.skyMat.dispose();
    this.sunTex.dispose();
    this.sunRayTex.dispose();
    this.moonTex.dispose();
    this.starGeo.dispose();
    this.starMat.dispose();
    this.godRayGeo.dispose();
    this.godRayMat.dispose();
    for (const t of this.cloudTextures) t.dispose();
    for (const m of this.cloudMats) m.dispose();
  }
}
