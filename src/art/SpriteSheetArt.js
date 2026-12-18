// SpriteSheetArt: Optional PNG Sprite-Sheet & Portrait Loader with Automatic Fallback to ProceduralArt

import { ArtProvider, parseHex } from './ArtBible.js';
import { generateCharacterRecipe } from './CharacterRecipe.js';
import { ProceduralArt } from './PaperDoll.js';
import { drawPortraitBust } from './PortraitRenderer.js';

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export class SpriteSheetArt extends ArtProvider {
  constructor(proceduralFallback = null) {
    super();
    this.procedural = proceduralFallback || new ProceduralArt(200);
    this.sheets = new Map(); // key -> { status: 'loading'|'ready'|'missing', img, meta, frames, recolors: Map }
    this.portraits = new Map(); // key -> { status: 'loading'|'ready'|'missing', img }
    this.worldAssets = new Map(); // name -> { status, img }
    this.assetsBase = './assets';
    this._probedKeys = new Set();
  }

  getRouteStats() {
    let loaded = 0;
    let fallback = 0;
    for (const v of this.sheets.values()) {
      if (v.status === 'ready') loaded++;
      else if (v.status === 'missing') fallback++;
    }
    let portraitsLoaded = 0;
    for (const p of this.portraits.values()) {
      if (p.status === 'ready') portraitsLoaded++;
      else if (p.status === 'missing') fallback++;
    }
    for (const w of this.worldAssets.values()) {
      if (w.status === 'missing') fallback++;
    }
    return { sheetsLoaded: loaded, portraitsLoaded, fallbackProcedural: fallback, fallbackCount: fallback };
  }

  preloadOptionalAssets() {
    // Probe common optional world & character sheet paths silently without throwing on 404
    for (const name of ['building', 'tree', 'cloud', 'sun', 'ship']) {
      this._probeWorldImage(name);
    }
    for (const mName of ['Goblin', 'Orc', 'Wyvern', 'DemonGeneral', 'Slime']) {
      this.probeMonsterSheet(mName);
    }
  }

  _probeWorldImage(name) {
    if (typeof Image === 'undefined' || typeof fetch === 'undefined') {
      this.worldAssets.set(name, { status: 'missing', img: null });
      return;
    }
    const url = `${this.assetsBase}/world/${name}.png`;
    this.worldAssets.set(name, { status: 'loading', img: null });
    this._loadImageSafe(url).then((img) => {
      this.worldAssets.set(name, img ? { status: 'ready', img } : { status: 'missing', img: null });
    });
  }

  probeCharacterSheet(entity) {
    const key = `char_${entity.id}`;
    if (this.sheets.has(key)) return this.sheets.get(key);
    const sharedKey = `shared_${entity.species}_${entity.role || 'Villager'}`;

    if (typeof fetch === 'undefined' || typeof Image === 'undefined') {
      const miss = { status: 'missing' };
      this.sheets.set(key, miss);
      return miss;
    }

    const entry = { status: 'loading', img: null, meta: null, frames: null, recolors: new Map() };
    this.sheets.set(key, entry);

    const urlJson = `${this.assetsBase}/characters/${entity.id}/sheet.json`;
    const urlPng = `${this.assetsBase}/characters/${entity.id}/sheet.png`;
    this._loadSheetPair(urlJson, urlPng).then((res) => {
      if (res) {
        Object.assign(entry, { status: 'ready', ...res });
      } else {
        // Fallback probe to shared species_role sheet if available
        const sUrlJson = `${this.assetsBase}/characters/${entity.species}_${entity.role || 'Villager'}_0/sheet.json`;
        const sUrlPng = `${this.assetsBase}/characters/${entity.species}_${entity.role || 'Villager'}_0/sheet.png`;
        this._loadSheetPair(sUrlJson, sUrlPng).then((sRes) => {
          if (sRes) Object.assign(entry, { status: 'ready', ...sRes, sharedKey });
          else entry.status = 'missing';
        });
      }
    });
    return entry;
  }

  probeMonsterSheet(name) {
    const key = `mon_${name}`;
    if (this.sheets.has(key)) return this.sheets.get(key);
    if (typeof fetch === 'undefined' || typeof Image === 'undefined') {
      const miss = { status: 'missing' };
      this.sheets.set(key, miss);
      return miss;
    }
    const entry = { status: 'loading', img: null, meta: null, frames: null };
    this.sheets.set(key, entry);
    this._loadSheetPair(`${this.assetsBase}/monsters/${name}/sheet.json`, `${this.assetsBase}/monsters/${name}/sheet.png`)
      .then((res) => {
        if (res) Object.assign(entry, { status: 'ready', ...res });
        else entry.status = 'missing';
      });
    return entry;
  }

  async _loadSheetPair(jsonUrl, pngUrl) {
    try {
      const resp = await fetch(jsonUrl);
      if (!resp.ok) return null;
      const meta = await resp.json();
      const img = await this._loadImageSafe(pngUrl);
      if (!img) return null;
      const frames = meta.frames || {};
      return { img, meta, frames };
    } catch {
      return null;
    }
  }

  _loadImageSafe(url) {
    return new Promise((resolve) => {
      try {
        fetch(url, { method: 'HEAD' })
          .then((r) => {
            if (!r.ok) { resolve(null); return; }
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = url;
          })
          .catch(() => resolve(null));
      } catch {
        resolve(null);
      }
    });
  }

  // Palette-swap masked recoloring at bake time (for shared sheets serving multiple NPCs)
  _getRecoloredSheet(entry, recipe) {
    const rk = recipe.outfitColors.primary;
    if (entry.recolors.has(rk)) return entry.recolors.get(rk);

    const c = makeCanvas(entry.img.width, entry.img.height);
    const ctx = c.getContext('2d');
    ctx.drawImage(entry.img, 0, 0);

    // Optional light pixel palette tint on bake (only runs once per variant, never per frame)
    try {
      const [tr, tg, tb] = parseHex(rk);
      const idata = ctx.getImageData(0, 0, c.width, c.height);
      const d = idata.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] > 20 && d[i + 2] > d[i] + 35) {
          // Blue-masked armor/cloth zone recolored toward target primary
          d[i] = Math.min(255, (d[i] * 0.3 + tr * 0.7) | 0);
          d[i + 1] = Math.min(255, (d[i + 1] * 0.3 + tg * 0.7) | 0);
          d[i + 2] = Math.min(255, (d[i + 2] * 0.3 + tb * 0.7) | 0);
        }
      }
      ctx.putImageData(idata, 0, 0);
    } catch {
      // Safe fallback if canvas tainted or mock
    }

    entry.recolors.set(rk, c);
    return c;
  }

  _probePortrait(entity, expression) {
    const rec = generateCharacterRecipe(entity);
    const pKey = `${rec.species}_${entity.role || 'Villager'}_${entity.id % 4}_${expression}`;
    if (this.portraits.has(pKey)) return this.portraits.get(pKey);
    if (typeof fetch === 'undefined' || typeof Image === 'undefined') {
      const miss = { status: 'missing' };
      this.portraits.set(pKey, miss);
      return miss;
    }
    const entry = { status: 'loading', img: null };
    this.portraits.set(pKey, entry);
    const url = `${this.assetsBase}/characters/${rec.species}_${entity.role || 'Villager'}_${entity.id % 4}/portrait_${expression}.png`;
    this._loadImageSafe(url).then((img) => {
      if (img) { entry.status = 'ready'; entry.img = img; }
      else entry.status = 'missing';
    });
    return entry;
  }

  drawCharacter(ctx, entity, x, y, animTime, sunHoriz, sunHeight, isNight, tier, world = null) {
    const sheet = this.probeCharacterSheet(entity);
    if (sheet.status === 'ready' && sheet.frames) {
      const frameList = entity.isMoving ? ['walk_0', 'walk_1', 'walk_2', 'walk_3', 'walk_4', 'walk_5', 'walk_6', 'walk_7'] : ['idle_0', 'idle_1', 'idle_2', 'idle_3'];
      const fIdx = ((animTime * 8) | 0) % frameList.length;
      const rect = sheet.frames[frameList[fIdx]] || sheet.frames.idle_0 || Object.values(sheet.frames)[0];
      if (rect) {
        const src = sheet.sharedKey ? this._getRecoloredSheet(sheet, generateCharacterRecipe(entity, world)) : sheet.img;
        const hTarget = tier === 'close' ? 62 : 52;
        const wTarget = hTarget * (rect.w / (rect.h || 1));
        ctx.save();
        ctx.translate(x, y);
        if ((entity.facing || 1) < 0) ctx.scale(-1, 1);
        ctx.drawImage(src, rect.x, rect.y, rect.w, rect.h, -wTarget * 0.5, -hTarget, wTarget, hTarget);
        ctx.restore();
        return;
      }
    }

    // Automatic fallback to ProceduralArt (PaperDoll)
    this.procedural.drawCharacter(ctx, entity, x, y, animTime, sunHoriz, sunHeight, isNight, tier, world);
  }

  drawMonster(ctx, m, x, y, animTime, sunHoriz, isNight) {
    const sheet = this.probeMonsterSheet(m.kind);
    if (sheet.status === 'ready' && sheet.frames) {
      const rect = Object.values(sheet.frames)[0];
      if (rect) {
        ctx.save();
        ctx.translate(x, y);
        if ((m.facing || 1) < 0) ctx.scale(-1, 1);
        ctx.drawImage(sheet.img, rect.x, rect.y, rect.w, rect.h, -28, -56, 56, 56);
        ctx.restore();
        return;
      }
    }
    this.procedural.drawMonster(ctx, m, x, y, animTime, sunHoriz, isNight);
  }

  drawPortrait(ctx, entity, animTime, size = 256, options = {}) {
    const expr = options.forcedExpression || 'neutral';
    const port = this._probePortrait(entity, expr);
    if (port.status === 'ready' && port.img) {
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(port.img, 0, 0, size, size);
      return;
    }
    drawPortraitBust(ctx, entity, animTime, size, options);
  }
}
