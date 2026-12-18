// CharacterFactory: Procedural 3D Anime Toon Characters from CharacterRecipe + ArtBible Proportions + Full Animation Set + Optional glTF Override

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { generateCharacterRecipe } from '../art/CharacterRecipe.js';

const RIG_TO_WORLD = 0.072; // Maps 136.5u Human -> ~9.8u tall cleanly alongside 20u cottages/trees

function colorGeom(geom, hex) {
  const c = new THREE.Color(hex);
  const pos = geom.getAttribute('position');
  const cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  geom.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geom;
}

function mergeColored(parts) {
  const clean = parts.map((g) => {
    const ni = g.index ? g.toNonIndexed() : g;
    ni.deleteAttribute('uv');
    return ni;
  });
  const m = BufferGeometryUtils.mergeGeometries(clean, false);
  for (const g of clean) g.dispose();
  m.computeVertexNormals();
  return m;
}

export class CharacterFactory {
  constructor(scene, lighting, faceAtlas) {
    this.scene = scene;
    this.lighting = lighting;
    this.faceAtlas = faceAtlas;

    this.toonMat = lighting.createToonMaterial({ vertexColors: true });
    this.wingMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide
    });
    this.outlineMat = new THREE.MeshBasicMaterial({
      color: '#1e162e',
      side: THREE.BackSide
    });
    this.bossOutlineMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      side: THREE.BackSide
    });
    this.heroAuraMat = new THREE.MeshBasicMaterial({
      color: '#fde047',
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.demonAuraMat = new THREE.MeshBasicMaterial({
      color: '#a855f7',
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    this.meshPool = [];      // Reusable NEAR character slot pool (<= 36)
    this.activeById = new Map();
    this._gltfCache = new Map(); // optional ./assets/characters/<species>_<role>/model.glb cache
    this._gltfLoader = new GLTFLoader();
  }

  _probeOptionalGLTF(recipe) {
    if (typeof fetch === 'undefined') return null;
    const k = `${recipe.species}_${recipe.role || 'Villager'}`;
    if (this._gltfCache.has(k)) return this._gltfCache.get(k);
    const entry = { status: 'loading', scene: null };
    this._gltfCache.set(k, entry);
    const url = `./assets/characters/${k}/model.glb`;
    fetch(url, { method: 'HEAD' }).then((res) => {
      if (!res.ok) { entry.status = 'missing'; return; }
      this._gltfLoader.load(url, (gltf) => {
        entry.status = 'ready';
        entry.scene = gltf.scene;
      }, undefined, () => { entry.status = 'missing'; });
    }).catch(() => { entry.status = 'missing'; });
    return entry;
  }

  _buildCharacterRig(recipe) {
    const p = recipe.proportions;
    const S = RIG_TO_WORLD;
    const legH = p.legH * S;
    const torsoH = p.torsoH * S;
    const headR = p.headR * S;
    const shW = p.shoulderW * S;
    const hipW = p.hipW * S;
    const sp = recipe.species;

    const skinHex = recipe.skinTone;
    const primHex = recipe.outfitColors.primary;
    const secHex = recipe.outfitColors.secondary;
    const accHex = recipe.outfitColors.accent;
    const hairHex = recipe.hairColor;

    const root = new THREE.Group();
    const hips = new THREE.Group();
    hips.position.y = legH;
    root.add(hips);

    // 1. Torso + Outfit + Armor Pauldrons + Necklace/Strap
    const torsoParts = [];
    const torsoColor = sp === 'Orc' && !recipe.isHostile ? skinHex : primHex;
    const chest = colorGeom(new THREE.CylinderGeometry(shW * 0.44, hipW * 0.48, torsoH, 8), torsoColor);
    chest.scale(1, 1, 0.56);
    chest.translate(0, torsoH * 0.5, 0);
    torsoParts.push(chest);

    // Belt + buckle
    const belt = colorGeom(new THREE.CylinderGeometry(hipW * 0.51, hipW * 0.51, torsoH * 0.14, 8), '#5c3c28');
    belt.scale(1, 1, 0.58);
    belt.translate(0, torsoH * 0.12, 0);
    torsoParts.push(belt);

    if (recipe.armorPieces.includes('plate_pauldron') || recipe.armorPieces.includes('spiked_pauldron') || recipe.armorPieces.includes('rusty_pauldron')) {
      const pCol = recipe.armorPieces.includes('rusty_pauldron') ? '#7c4c3c' : recipe.isDemonKing ? '#3a3442' : '#c0cad8';
      const sides = sp === 'Orc' ? [-1] : [-1, 1];
      for (const s of sides) {
        const paul = colorGeom(new THREE.SphereGeometry(shW * 0.24, 8, 6), pCol);
        paul.translate(s * shW * 0.48, torsoH * 0.92, 0);
        torsoParts.push(paul);
        if (sp === 'Orc') {
          const spike = colorGeom(new THREE.ConeGeometry(0.28, 1.1, 5), pCol);
          spike.rotateZ(0.45 * s);
          spike.translate(s * shW * 0.58, torsoH * 1.05, 0);
          torsoParts.push(spike);
        }
      }
    }
    if (recipe.outfitFamily === 'demon_king_coat') {
      const collar = colorGeom(new THREE.CylinderGeometry(headR * 1.25, headR * 0.9, torsoH * 0.28, 8, 1, true), '#7a1f36');
      collar.translate(0, torsoH * 1.02, -0.1);
      torsoParts.push(collar);
    }

    const torsoGeo = mergeColored(torsoParts);
    const torsoMesh = new THREE.Mesh(torsoGeo, this.toonMat);
    torsoMesh.castShadow = true;
    hips.add(torsoMesh);

    // 2. Cape pivot (optional coat/cloak)
    let cape = null;
    if (recipe.capeStyle) {
      const capeHex = recipe.isDemonKing ? '#21182c' : secHex;
      const cGeo = colorGeom(new THREE.BoxGeometry(shW * 0.85, torsoH + legH * 0.65, 0.25), capeHex);
      cGeo.translate(0, -(torsoH + legH * 0.65) * 0.5, -shW * 0.25);
      cape = new THREE.Mesh(cGeo, this.toonMat);
      cape.position.set(0, torsoH * 0.95, -0.2);
      hips.add(cape);
    }

    // 3. Tail pivot (Demihuman 3-part sway, Demon/DemonKing barbed tail, Merfolk fish tail)
    let tailPivot = null;
    if (recipe.tailVariant && recipe.tailVariant !== 'fish') {
      tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.2, -hipW * 0.3);
      if (recipe.tailVariant === 'barbed') {
        const tGeo = mergeColored([
          colorGeom(new THREE.CylinderGeometry(0.14, 0.22, torsoH * 0.95, 5), '#2b1e30'),
          colorGeom(new THREE.ConeGeometry(0.45, 0.9, 4), accHex)
        ]);
        const tm = new THREE.Mesh(tGeo, this.toonMat);
        tm.rotation.x = -Math.PI * 0.35;
        tm.position.set(0, 0.4, -torsoH * 0.38);
        tailPivot.add(tm);
      } else {
        const segParts = [];
        for (let s = 0; s < 3; s++) {
          const b = colorGeom(new THREE.SphereGeometry(0.55 - s * 0.08, 6, 5), s === 2 ? '#fffaf0' : hairHex);
          b.translate(0, 0.3 + s * 0.45, -0.45 - s * 0.65);
          segParts.push(b);
        }
        tailPivot.add(new THREE.Mesh(mergeColored(segParts), this.toonMat));
      }
      hips.add(tailPivot);
    }

    // 4. Wings pivot (Fairy iridescent translucent / Demon bat wings)
    let wingsGroup = null;
    if (recipe.wingVariant) {
      wingsGroup = new THREE.Group();
      wingsGroup.position.set(0, torsoH * 0.80, -shW * 0.28);
      const isFairy = recipe.wingVariant === 'dragonfly';
      const wPartsL = [], wPartsR = [];
      const wColor = isFairy ? '#e0bbff' : '#3b1c2e';
      const wGeoL = colorGeom(new THREE.BoxGeometry(isFairy ? 2.8 : 2.2, isFairy ? 1.5 : 1.8, 0.12), wColor);
      wGeoL.translate(-1.5, 0.3, 0);
      wPartsL.push(wGeoL);
      const wGeoR = colorGeom(new THREE.BoxGeometry(isFairy ? 2.8 : 2.2, isFairy ? 1.5 : 1.8, 0.12), wColor);
      wGeoR.translate(1.5, 0.3, 0);
      wPartsR.push(wGeoR);
      const lWing = new THREE.Mesh(mergeColored(wPartsL), isFairy ? this.wingMat : this.toonMat);
      const rWing = new THREE.Mesh(mergeColored(wPartsR), isFairy ? this.wingMat : this.toonMat);
      wingsGroup.add(lWing, rWing);
      hips.add(wingsGroup);
    }

    // 5. Head + 5-8 Hair Locks + Species Ears/Horns/Beard/Headgear + UV-swapped FaceRig Front Plane
    const headGroup = new THREE.Group();
    headGroup.position.set(0, torsoH + headR * 0.95, 0);
    hips.add(headGroup);

    const headParts = [];
    // Head silhouette
    const skull = colorGeom(new THREE.SphereGeometry(headR, 12, 10), skinHex);
    skull.scale(0.95, 1.05, 0.92);
    headParts.push(skull);

    // Tapered anime hair locks (6 locks + shine crest band)
    const lockCount = 6;
    for (let l = 0; l < lockCount; l++) {
      const ang = (l / lockCount) * Math.PI * 1.4 - Math.PI * 0.7;
      const lx = Math.sin(ang) * headR * 0.85;
      const lz = -Math.cos(ang) * headR * 0.78 - 0.1;
      const lockLen = recipe.hairStyle.includes('long') ? headR * 2.5 : headR * 1.35;
      const lk = colorGeom(new THREE.ConeGeometry(headR * 0.36, lockLen, 5), hairHex);
      lk.rotateX(Math.PI);
      lk.translate(lx, headR * 0.45 - lockLen * 0.35, lz);
      headParts.push(lk);
    }
    const hairTop = colorGeom(new THREE.SphereGeometry(headR * 1.07, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), hairHex);
    hairTop.translate(0, headR * 0.08, -headR * 0.05);
    headParts.push(hairTop);
    // Crisp forehead bangs strip framing the upper FaceRig brow
    const bangs = colorGeom(new THREE.BoxGeometry(headR * 1.45, headR * 0.36, headR * 0.42), hairHex);
    bangs.translate(0, headR * 0.56, headR * 0.80);
    headParts.push(bangs);

    // Species ears, headgear, beard, horns
    if (sp === 'Elf' || sp === 'Goblin' || sp === 'Fairy') {
      const eLen = sp === 'Goblin' ? headR * 1.45 : headR * 1.0;
      [-1, 1].forEach((s) => {
        const ear = colorGeom(new THREE.ConeGeometry(headR * 0.25, eLen, 4), skinHex);
        ear.rotateZ(-s * 1.25);
        ear.translate(s * (headR * 0.95 + eLen * 0.35), headR * 0.1, 0);
        headParts.push(ear);
      });
    } else if (sp === 'Demihuman') {
      [-1, 1].forEach((s) => {
        const ear = colorGeom(new THREE.ConeGeometry(headR * 0.34, headR * 0.95, 4), hairHex);
        ear.rotateZ(-s * 0.22);
        ear.translate(s * headR * 0.55, headR * 1.15, 0);
        headParts.push(ear);
      });
    }

    if (sp === 'Dwarf' || sp === 'Orc') {
      if (sp === 'Dwarf') {
        const beard = colorGeom(new THREE.ConeGeometry(headR * 0.72, headR * 1.8, 6), hairHex);
        beard.rotateX(Math.PI);
        beard.translate(0, -headR * 0.85, headR * 0.55);
        headParts.push(beard);
      } else {
        // Upward ivory tusks on Orc
        [-1, 1].forEach((s) => {
          const tusk = colorGeom(new THREE.ConeGeometry(0.11, 0.45, 4), '#fefce8');
          tusk.translate(s * headR * 0.42, -headR * 0.45, headR * 0.92);
          headParts.push(tusk);
        });
      }
    }

    if (recipe.headgear === 'crown') {
      const cr = colorGeom(new THREE.CylinderGeometry(headR * 0.75, headR * 0.65, headR * 0.55, 6), '#fbbf24');
      cr.translate(0, headR * 1.05, 0);
      headParts.push(cr);
    } else if (recipe.headgear === 'aviator_cap' || recipe.headgear === 'goggles' || recipe.headgear === 'iron_helm' || recipe.headgear === 'rusty_helm') {
      const capCol = recipe.headgear === 'iron_helm' ? '#94a3b8' : recipe.headgear === 'rusty_helm' ? '#7c4c3c' : '#6e472b';
      const helm = colorGeom(new THREE.SphereGeometry(headR * 1.08, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.52), capCol);
      helm.translate(0, headR * 0.16, 0);
      headParts.push(helm);
    } else if (recipe.headgear === 'flower') {
      const fl = colorGeom(new THREE.SphereGeometry(headR * 0.34, 6, 5), '#f43f5e');
      fl.translate(headR * 0.65, headR * 0.85, headR * 0.35);
      headParts.push(fl);
    }

    if (recipe.hornVariant) {
      const hLen = recipe.hornVariant === 'gold_tipped' ? headR * 1.75 : headR * 1.1;
      [-1, 1].forEach((s) => {
        const horn = colorGeom(new THREE.ConeGeometry(headR * 0.22, hLen, 5), '#261e2b');
        horn.rotateZ(-s * 0.42);
        horn.translate(s * headR * 0.62, headR * 1.15, 0);
        headParts.push(horn);
        if (recipe.hornVariant === 'gold_tipped') {
          const tip = colorGeom(new THREE.SphereGeometry(headR * 0.16, 5, 4), '#fbbf24');
          tip.translate(s * (headR * 0.62 + hLen * 0.18), headR * 1.15 + hLen * 0.42, 0);
          headParts.push(tip);
        }
      });
    }

    const headMesh = new THREE.Mesh(mergeColored(headParts), this.toonMat);
    headMesh.castShadow = true;
    headGroup.add(headMesh);

    // Anime Face Plane in front of head using FaceTextureAtlas UV offsets
    const faceGeo = new THREE.PlaneGeometry(headR * 1.72, headR * 1.72);
    const faceMesh = new THREE.Mesh(faceGeo, this.faceAtlas.material);
    faceMesh.position.set(0, -headR * 0.04, headR * 0.95);
    headGroup.add(faceMesh);

    const familyIdx = this.faceAtlas.ensureFamily(recipe);
    this.faceAtlas.applyFaceUV(faceGeo.getAttribute('uv'), familyIdx, 0);

    // 6. Arms & Legs + Held Weapon
    const armW = Math.max(0.56, shW * 0.28);
    const armLen = torsoH * 0.72;
    const legW = Math.max(0.68, hipW * 0.44);

    const makeLimb = (w, len, hex, bootHex = null) => {
      const lParts = [];
      const top = colorGeom(new THREE.CylinderGeometry(w * 0.58, w * 0.52, len + 0.25, 6), hex);
      top.translate(0, -len * 0.48, 0);
      lParts.push(top);
      if (bootHex) {
        const boot = colorGeom(new THREE.BoxGeometry(w * 1.32, len * 0.44, w * 1.5), bootHex);
        boot.translate(0, -len * 0.78, w * 0.2);
        lParts.push(boot);
      } else {
        const hand = colorGeom(new THREE.SphereGeometry(w * 0.62, 6, 5), skinHex);
        hand.translate(0, -len - w * 0.16, 0);
        lParts.push(hand);
      }
      const m = new THREE.Mesh(mergeColored(lParts), this.toonMat);
      m.castShadow = true;
      return m;
    };

    const armHex = sp === 'Orc' ? skinHex : primHex;
    const lArm = new THREE.Group();
    lArm.position.set(-shW * 0.47, torsoH * 0.88, 0);
    lArm.add(makeLimb(armW, armLen, armHex));
    hips.add(lArm);

    const rArm = new THREE.Group();
    rArm.position.set(shW * 0.47, torsoH * 0.88, 0);
    rArm.add(makeLimb(armW, armLen, armHex));
    if (recipe.weapon) {
      const wCol = recipe.weapon === 'halberd' ? '#e0b44c' : recipe.weapon === 'staff' ? '#7dd3fc' : '#cbd5e1';
      const wpGeo = mergeColored([
        colorGeom(new THREE.BoxGeometry(0.28, armLen * 1.6, 0.28), '#6b4226'),
        colorGeom(new THREE.BoxGeometry(0.55, armLen * 1.2, 0.18), wCol)
      ]);
      const wpMesh = new THREE.Mesh(wpGeo, this.toonMat);
      wpMesh.rotation.x = Math.PI * 0.42;
      wpMesh.position.set(0, -armLen, 0.9);
      rArm.add(wpMesh);
    }
    hips.add(rArm);

    const lLeg = new THREE.Group();
    lLeg.position.set(-hipW * 0.27, 0, 0);
    const rLeg = new THREE.Group();
    rLeg.position.set(hipW * 0.27, 0, 0);
    if (sp === 'Merfolk' && recipe.outfitFamily !== 'sea_wrapped') {
      const mTail = colorGeom(new THREE.ConeGeometry(hipW * 0.55, legH * 1.05, 7), primHex);
      mTail.rotateX(Math.PI);
      mTail.translate(0, -legH * 0.5, 0);
      lLeg.add(new THREE.Mesh(mTail, this.toonMat));
      hips.add(lLeg, rLeg);
    } else {
      lLeg.add(makeLimb(legW, legH, secHex, '#4d3629'));
      rLeg.add(makeLimb(legW, legH, secHex, '#4d3629'));
      hips.add(lLeg, rLeg);
    }

    // 7. Optional Inverted-Hull Outline + Resonance/DemonKing Aura (activated only for Hero/Selected/Bosses)
    const outlineGroup = new THREE.Group();
    const outTorso = new THREE.Mesh(torsoGeo, recipe.isDemonKing ? this.bossOutlineMat : this.outlineMat);
    outTorso.scale.set(1.09, 1.05, 1.12);
    outlineGroup.add(outTorso);
    const outHead = new THREE.Mesh(headMesh.geometry, recipe.isDemonKing ? this.bossOutlineMat : this.outlineMat);
    outHead.position.copy(headGroup.position);
    outHead.scale.set(1.07, 1.07, 1.07);
    outlineGroup.add(outHead);
    outlineGroup.visible = false;
    hips.add(outlineGroup);

    const auraMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(shW * 0.8, shW * 1.0, legH + torsoH + headR * 2, 10, 1, true),
      recipe.isDemonKing ? this.demonAuraMat : this.heroAuraMat
    );
    auraMesh.position.y = (legH + torsoH + headR * 2) * 0.5;
    auraMesh.visible = false;
    root.add(auraMesh);

    return {
      root,
      hips,
      headGroup,
      lArm,
      rArm,
      lLeg,
      rLeg,
      cape,
      tailPivot,
      wingsGroup,
      outlineGroup,
      auraMesh,
      faceMesh,
      faceGeo,
      familyIdx,
      lastCellIdx: -1,
      legH,
      recipeKey: recipe.key
    };
  }

  acquireForEntity(entity, world = null) {
    const recipe = generateCharacterRecipe(entity, world);
    this._probeOptionalGLTF(recipe);

    let inst = this.activeById.get(entity.id);
    if (inst && inst.recipeKey === recipe.key) {
      return inst;
    }
    if (inst) {
      this.releaseEntity(entity.id);
    }

    // Reuse matching inactive pool slot or build fresh rig
    const reuseIdx = this.meshPool.findIndex((p) => !p.inUse && p.recipeKey === recipe.key);
    if (reuseIdx >= 0) {
      inst = this.meshPool[reuseIdx];
      inst.inUse = true;
      inst.root.visible = true;
    } else {
      if (this.meshPool.length >= 42) {
        // Reclaim oldest unused rig cleanly
        const freeIdx = this.meshPool.findIndex((p) => !p.inUse);
        if (freeIdx >= 0) {
          const old = this.meshPool.splice(freeIdx, 1)[0];
          this.scene.remove(old.root);
          old.faceGeo.dispose();
        }
      }
      inst = this._buildCharacterRig(recipe);
      inst.inUse = true;
      this.scene.add(inst.root);
      this.meshPool.push(inst);
    }

    this.activeById.set(entity.id, inst);
    return inst;
  }

  releaseEntity(id) {
    const inst = this.activeById.get(id);
    if (!inst) return;
    inst.inUse = false;
    inst.root.visible = false;
    this.activeById.delete(id);
  }

  animateRig(inst, entity, animTime, isHighlighted) {
    // Update UV expression & blink cell ONLY when changed
    const cellIdx = this.faceAtlas.resolveCellIndex(entity, animTime);
    if (cellIdx !== inst.lastCellIdx) {
      inst.lastCellIdx = cellIdx;
      this.faceAtlas.applyFaceUV(inst.faceGeo.getAttribute('uv'), inst.familyIdx, cellIdx);
    }

    inst.outlineGroup.visible = Boolean(isHighlighted || entity.isDemonKing);
    inst.auraMesh.visible = Boolean(entity.resonanceTimer > 0 || entity.isDemonKing);
    if (inst.auraMesh.visible) {
      inst.auraMesh.rotation.y = animTime * 3.5;
    }

    const st = entity.animState || (entity.state === 'Sailing' ? 'sailing' : entity.goal === 'Rest' && entity.state === 'Doing' ? 'sleep' : entity.isMoving ? 'walk' : 'idle');
    const idPhase = (entity.id || 1) * 0.7;
    const t = animTime;

    // Reset transforms cleanly
    inst.hips.position.y = inst.legH;
    inst.hips.rotation.set(0, 0, 0);
    inst.headGroup.rotation.set(0, 0, 0);
    inst.lArm.rotation.set(0, 0, 0.14);
    inst.rArm.rotation.set(0, 0, -0.14);
    inst.lLeg.rotation.set(0, 0, 0);
    inst.rLeg.rotation.set(0, 0, 0);

    if (st === 'walk' || st === 'run') {
      const spd = st === 'run' ? 13.5 : 8.5;
      const amp = st === 'run' ? 0.78 : 0.48;
      const sw = Math.sin(t * spd + idPhase);
      inst.lLeg.rotation.x = sw * amp;
      inst.rLeg.rotation.x = -sw * amp;
      inst.lArm.rotation.x = -sw * amp * 0.9;
      inst.rArm.rotation.x = sw * amp * 0.9;
      inst.hips.position.y = inst.legH + Math.abs(Math.cos(t * spd + idPhase)) * (st === 'run' ? 0.7 : 0.35);
      inst.hips.rotation.x = st === 'run' ? 0.16 : 0.05;
    } else if (st === 'attack1' || st === 'attack2' || st === 'attack3' || st === 'skillSlash') {
      const slash = Math.sin(t * 20);
      inst.hips.rotation.y = slash * 0.5;
      inst.rArm.rotation.x = -1.7 + slash * 1.4;
      inst.lArm.rotation.x = 0.45;
      inst.hips.rotation.x = 0.22;
    } else if (st === 'guard') {
      inst.lArm.rotation.set(-1.1, 0.5, 0.4);
      inst.rArm.rotation.set(-1.0, -0.5, -0.3);
      inst.hips.rotation.x = -0.06;
    } else if (st === 'dodgeRoll') {
      inst.hips.rotation.x = t * 18;
      inst.hips.position.y = inst.legH * 0.65;
    } else if (st === 'hurt') {
      inst.hips.rotation.x = -0.32;
      inst.lArm.rotation.z = 0.85;
      inst.rArm.rotation.z = -0.85;
    } else if (st === 'sleep' || st === 'knockedOut') {
      inst.hips.rotation.x = -Math.PI * 0.46;
      inst.hips.position.y = 1.2;
    } else if (st === 'mine' || st === 'chop' || st === 'craft' || st === 'gather' || st === 'cook' || st === 'fish') {
      const sw = Math.sin(t * 10);
      inst.hips.rotation.x = 0.22 + sw * 0.08;
      inst.rArm.rotation.x = -1.2 + sw * 0.75;
    } else if (st === 'skillCast' || st === 'resonanceTransform' || st === 'victory' || st === 'levelUp' || st === 'emote_cheer') {
      inst.rArm.rotation.z = -2.4;
      inst.lArm.rotation.z = 2.4;
      inst.hips.position.y = inst.legH + Math.abs(Math.sin(t * 6)) * 0.55;
    } else if (st === 'sit' || st === 'sailing') {
      inst.lLeg.rotation.x = -1.25;
      inst.rLeg.rotation.x = -1.25;
      inst.hips.position.y = inst.legH * 0.52;
    } else {
      // Living breathing + idle variants (look, stretch, yawn)
      const br = Math.sin(t * 2.3 + idPhase);
      inst.hips.position.y = inst.legH + br * 0.14;
      if (st === 'idle_look') inst.headGroup.rotation.y = Math.sin(t * 2.0) * 0.35;
      else if (st === 'idle_stretch') { inst.lArm.rotation.z = 2.1; inst.rArm.rotation.z = -2.1; }
      else if (st === 'talk' || st === 'interact' || st === 'emote_wave') inst.rArm.rotation.x = -1.4 + Math.sin(t * 8) * 0.3;
    }

    if (inst.cape) inst.cape.rotation.x = 0.15 + Math.sin(t * 4.2 + idPhase) * 0.14;
    if (inst.tailPivot) inst.tailPivot.rotation.y = Math.sin(t * 5.0 + idPhase) * 0.42;
    if (inst.wingsGroup) inst.wingsGroup.rotation.y = Math.sin(t * 22 + idPhase) * 0.32;
  }

  dispose() {
    this.toonMat.dispose();
    this.wingMat.dispose();
    this.outlineMat.dispose();
    this.bossOutlineMat.dispose();
    this.heroAuraMat.dispose();
    this.demonAuraMat.dispose();
    for (const p of this.meshPool) {
      p.root.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    }
  }
}
