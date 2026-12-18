// CrowdInstancer: MID (60-220u, Vertex-Shader Walk Bob + Species Silhouette) & FAR (220-700u) InstancedMesh + Baked Blob Shadows

import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { SPECIES } from '../data.js';
import { generateCharacterRecipe } from '../art/CharacterRecipe.js';

const MAX_CROWD = 320;
const _m4 = new THREE.Matrix4();
const _vPos = new THREE.Vector3();
const _vScale = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _col = new THREE.Color();

export class CrowdInstancer {
  constructor(scene, lightingRig) {
    this.scene = scene;
    this.lighting = lightingRig;

    // Build shared stylized anime MID humanoid geometry (~220 tris)
    const legs = new THREE.CylinderGeometry(0.9, 1.0, 4.2, 5);
    legs.translate(0, 2.1, 0);
    const torso = new THREE.CylinderGeometry(1.5, 1.1, 3.8, 6);
    torso.translate(0, 6.0, 0);
    const head = new THREE.SphereGeometry(1.35, 7, 6);
    head.translate(0, 8.8, 0);
    this.midGeo = BufferGeometryUtils.mergeGeometries([legs, torso, head], false);
    this.midGeo.computeVertexNormals();
    legs.dispose(); torso.dispose(); head.dispose();

    // Per-instance walk animation attribute: vec2(phase, speedScale)
    this.midAnimData = new Float32Array(MAX_CROWD * 2);
    this.midAnimAttr = new THREE.InstancedBufferAttribute(this.midAnimData, 2);
    this.midAnimAttr.setUsage(THREE.DynamicDrawUsage);
    this.midGeo.setAttribute('aCrowdAnim', this.midAnimAttr);

    this.uCrowdTime = { value: 0 };
    this.midMat = lightingRig.createToonMaterial({ color: '#ffffff' });
    const oldCompile = this.midMat.onBeforeCompile;
    const uTimeRef = this.uCrowdTime;
    this.midMat.customProgramCacheKey = () => 'septalis_mid_crowd_v1';
    this.midMat.onBeforeCompile = (shader) => {
      if (oldCompile) oldCompile(shader);
      shader.uniforms.uCrowdTime = uTimeRef;
      shader.vertexShader =
        `attribute vec2 aCrowdAnim;\nuniform float uCrowdTime;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float cPhase = aCrowdAnim.x;
          float cSpd = aCrowdAnim.y;
          float walkOsc = sin(uCrowdTime * (6.0 + cSpd * 3.0) + cPhase);
          transformed.y += abs(walkOsc) * 0.42 * cSpd;
          transformed.z += walkOsc * 0.35 * step(0.1, position.y) * cSpd;
          `
        );
    };

    this.midMesh = new THREE.InstancedMesh(this.midGeo, this.midMat, MAX_CROWD);
    this.midMesh.frustumCulled = false;
    this.midMesh.count = 0;
    scene.add(this.midMesh);

    // FAR (220-700u): Minimal colored capsule prism
    this.farGeo = new THREE.CylinderGeometry(1.1, 1.3, 8.5, 5);
    this.farGeo.translate(0, 4.25, 0);
    this.farMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    this.farMesh = new THREE.InstancedMesh(this.farGeo, this.farMat, MAX_CROWD);
    this.farMesh.frustumCulled = false;
    this.farMesh.count = 0;
    scene.add(this.farMesh);

    // Shared baked blob shadow quads underneath MID/FAR characters
    const shCanvas = document.createElement('canvas');
    shCanvas.width = 64; shCanvas.height = 64;
    const sctx = shCanvas.getContext('2d');
    const sg = sctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    sg.addColorStop(0, 'rgba(15, 18, 42, 0.58)');
    sg.addColorStop(1, 'rgba(15, 18, 42, 0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 64, 64);
    this.shadowTex = new THREE.CanvasTexture(shCanvas);
    this.shadowGeo = new THREE.PlaneGeometry(4.4, 4.4);
    this.shadowGeo.rotateX(-Math.PI * 0.5);
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      depthWrite: false
    });
    this.shadowMesh = new THREE.InstancedMesh(this.shadowGeo, this.shadowMat, MAX_CROWD * 2);
    this.shadowMesh.frustumCulled = false;
    this.shadowMesh.count = 0;
    scene.add(this.shadowMesh);

    this.midCount = 0;
    this.farCount = 0;
    this.shadowCount = 0;
  }

  beginFrame(animTime) {
    this.uCrowdTime.value = animTime;
    this.midCount = 0;
    this.farCount = 0;
    this.shadowCount = 0;
  }

  pushMid(entity, wx, wy, wz, headingYaw) {
    if (this.midCount >= MAX_CROWD) return;
    const idx = this.midCount++;
    const rec = generateCharacterRecipe(entity);
    const sc = (rec.proportions.heightScale || 1) * (entity.sizeScale || 1);

    _vPos.set(wx, wy, wz);
    _euler.set(0, headingYaw, 0);
    _quat.setFromEuler(_euler);
    _vScale.set(rec.species === 'Orc' ? sc * 1.35 : sc, sc, sc);
    _m4.compose(_vPos, _quat, _vScale);
    this.midMesh.setMatrixAt(idx, _m4);

    const hex = rec.outfitColors?.primary || SPECIES[entity.species]?.dotColor || '#60a5fa';
    _col.set(hex);
    this.midMesh.setColorAt(idx, _col);

    this.midAnimData[idx * 2] = (entity.id || 1) * 1.37;
    this.midAnimData[idx * 2 + 1] = entity.isMoving ? 1.0 : 0.0;

    this._pushShadow(wx, wy, wz, sc);
  }

  pushFar(entity, wx, wy, wz) {
    if (this.farCount >= MAX_CROWD) return;
    const idx = this.farCount++;
    const rec = generateCharacterRecipe(entity);
    const sc = (rec.proportions.heightScale || 1) * (entity.sizeScale || 1);
    _vPos.set(wx, wy, wz);
    _quat.identity();
    _vScale.set(sc, sc, sc);
    _m4.compose(_vPos, _quat, _vScale);
    this.farMesh.setMatrixAt(idx, _m4);

    _col.set(rec.outfitColors?.primary || SPECIES[entity.species]?.dotColor || '#fde047');
    this.farMesh.setColorAt(idx, _col);

    this._pushShadow(wx, wy, wz, sc);
  }

  _pushShadow(wx, wy, wz, sc) {
    if (this.shadowCount >= MAX_CROWD * 2) return;
    const idx = this.shadowCount++;
    _vPos.set(wx, wy + 0.14, wz);
    _quat.identity();
    _vScale.set(sc, 1, sc);
    _m4.compose(_vPos, _quat, _vScale);
    this.shadowMesh.setMatrixAt(idx, _m4);
  }

  endFrame() {
    this.midMesh.count = this.midCount;
    this.midMesh.instanceMatrix.needsUpdate = true;
    this.midAnimAttr.needsUpdate = true;
    if (this.midMesh.instanceColor) this.midMesh.instanceColor.needsUpdate = true;

    this.farMesh.count = this.farCount;
    this.farMesh.instanceMatrix.needsUpdate = true;
    if (this.farMesh.instanceColor) this.farMesh.instanceColor.needsUpdate = true;

    this.shadowMesh.count = this.shadowCount;
    this.shadowMesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.midGeo.dispose();
    this.midMat.dispose();
    this.farGeo.dispose();
    this.farMat.dispose();
    this.shadowGeo.dispose();
    this.shadowMat.dispose();
    this.shadowTex.dispose();
  }
}
