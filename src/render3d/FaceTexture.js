// FaceTexture: Shared 1024x1024 FaceRig Atlas (4x4 Expression Tiles per Family, Runtime UV-Offset Swapping Only)

import * as THREE from 'three';
import { drawAnimeFace, EXPRESSIONS, mapCharacterExpression } from '../art/FaceRig.js';

const CELL_KEYS = [...EXPRESSIONS, 'talking1', 'blink']; // Exact 16 slots = 4x4 grid!
const ATLAS_PX = 1024;
const FAMILY_BLOCK_PX = 256; // 4x4 blocks of 256px across 1024x1024 -> up to 16 face families
const CELL_PX = 64;          // 64x64 crisp FaceRig per expression

export class FaceTextureAtlas {
  constructor(lightingRig) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = ATLAS_PX;
    this.canvas.height = ATLAS_PX;
    this.ctx = this.canvas.getContext('2d');
    this.ctx.clearRect(0, 0, ATLAS_PX, ATLAS_PX);

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.generateMipmaps = false;

    this.material = lightingRig.createToonMaterial({
      map: this.texture,
      transparent: true,
      alphaTest: 0.08,
      depthWrite: false
    });

    this.families = new Map(); // fk -> blockIndex (0..15)
    this._nextBlock = 0;
  }

  ensureFamily(recipe) {
    const fk = `${recipe.species}|${recipe.skinTone}|${recipe.eyeColor}`;
    if (this.families.has(fk)) return this.families.get(fk);

    const blockIdx = this._nextBlock < 16 ? this._nextBlock++ : (this._hashKey(fk) % 16);
    if (this.families.size < 16) {
      this._bakeBlock(blockIdx, recipe);
      this.families.set(fk, blockIdx);
    } else if (!this.families.has(fk)) {
      this.families.set(fk, blockIdx);
    }
    return blockIdx;
  }

  _hashKey(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return Math.abs(h);
  }

  _bakeBlock(blockIdx, recipe) {
    const bx = (blockIdx % 4) * FAMILY_BLOCK_PX;
    const by = Math.floor(blockIdx / 4) * FAMILY_BLOCK_PX;
    const ctx = this.ctx;
    ctx.clearRect(bx, by, FAMILY_BLOCK_PX, FAMILY_BLOCK_PX);

    const r = recipe.proportions.headR;
    const scale = (CELL_PX * 0.42) / r;

    for (let i = 0; i < 16; i++) {
      const key = CELL_KEYS[i];
      const cx = bx + (i % 4) * CELL_PX + CELL_PX * 0.5;
      const cy = by + Math.floor(i / 4) * CELL_PX + CELL_PX * 0.52;
      const exprName = key === 'blink' ? 'neutral' : key === 'talking1' ? 'talking' : key;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      drawAnimeFace(ctx, recipe, {
        expression: exprName,
        blinking: key === 'blink',
        talkingFrame: key === 'talking1' ? 1 : 0,
        lookX: 0
      }, r, 'high');
      ctx.restore();
    }
    this.texture.needsUpdate = true;
  }

  resolveCellIndex(entity, animTime) {
    const state = mapCharacterExpression(entity, animTime);
    if (state.blinking) return CELL_KEYS.indexOf('blink');
    if (state.expression === 'talking' && state.talkingFrame === 1) return CELL_KEYS.indexOf('talking1');
    const idx = CELL_KEYS.indexOf(state.expression);
    return idx >= 0 ? idx : 0;
  }

  // Write exact UV coordinates directly into a character's 4-vert face quad without allocating materials/textures
  applyFaceUV(uvAttr, blockIdx, cellIdx) {
    const bx = (blockIdx % 4) * FAMILY_BLOCK_PX;
    const by = Math.floor(blockIdx / 4) * FAMILY_BLOCK_PX;
    const lx = (cellIdx % 4) * CELL_PX;
    const ly = Math.floor(cellIdx / 4) * CELL_PX;

    const pad = 2; // prevent bleeding from neighbor cells
    const u0 = (bx + lx + pad) / ATLAS_PX;
    const u1 = (bx + lx + CELL_PX - pad) / ATLAS_PX;
    // Canvas Y is top-down while Three Texture flipY=true maps bottom=0, top=1
    const vTop = 1 - (by + ly + pad) / ATLAS_PX;
    const vBot = 1 - (by + ly + CELL_PX - pad) / ATLAS_PX;

    const arr = uvAttr.array;
    // PlaneGeometry standard order: top-left, top-right, bottom-left, bottom-right
    arr[0] = u0; arr[1] = vTop;
    arr[2] = u1; arr[3] = vTop;
    arr[4] = u0; arr[5] = vBot;
    arr[6] = u1; arr[7] = vBot;
    uvAttr.needsUpdate = true;
  }

  dispose() {
    this.texture.dispose();
    this.material.dispose();
  }
}
