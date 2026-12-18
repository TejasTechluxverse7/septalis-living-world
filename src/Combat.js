// Real-Time Action Combat + 900-Unit Camera LOD Abstraction + Pooled Projectiles/Damage Text/FX

import { CLASSES, SKILLS } from './data/skills.js';

export const MAX_PROJECTILES = 30;
export const MAX_FLOAT_TEXTS = 20;
export const MAX_SLASH_ARCS = 16;

export class CombatEngine {
  constructor(world) {
    this.world = world;
    this.screenShake = 0;
    this.impactFlash = 0;
    this.hitStopTimer = 0;
    this._abstractAccum = 0;
    this._npcAtkTimers = new Map();
    this._preyBuf = [];

    // Pre-allocated projectile pool (cap 40)
    this.projectiles = new Array(MAX_PROJECTILES);
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      this.projectiles[i] = {
        active: false, x: 0, y: 0, vx: 0, vy: 0, radius: 7,
        dmg: 10, color: '#fff', ownerType: 'hero', ownerId: 0,
        life: 0, status: null, crit: false
      };
    }
    this._projCursor = 0;

    // Pre-allocated floating damage number pool (cap 30)
    this.floatTexts = new Array(MAX_FLOAT_TEXTS);
    for (let i = 0; i < MAX_FLOAT_TEXTS; i++) {
      this.floatTexts[i] = {
        active: false, x: 0, y: 0, vy: -28, text: '', color: '#fff', life: 0, maxLife: 0.85, scale: 1
      };
    }
    this._textCursor = 0;

    // Pre-allocated slash/shockwave effect pool (cap 16)
    this.slashArcs = new Array(MAX_SLASH_ARCS);
    for (let i = 0; i < MAX_SLASH_ARCS; i++) {
      this.slashArcs[i] = {
        active: false, x: 0, y: 0, angle: 0, radius: 44, color: '#fff', life: 0, maxLife: 0.24, kind: 'slash'
      };
    }
    this._slashCursor = 0;
  }

  spawnProjectile(opts) {
    let p = null;
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      const idx = (this._projCursor + i) % MAX_PROJECTILES;
      if (!this.projectiles[idx].active) {
        p = this.projectiles[idx];
        this._projCursor = (idx + 1) % MAX_PROJECTILES;
        break;
      }
    }
    if (!p) {
      p = this.projectiles[this._projCursor];
      this._projCursor = (this._projCursor + 1) % MAX_PROJECTILES;
    }
    p.active = true;
    p.x = opts.x; p.y = opts.y;
    p.vx = opts.vx; p.vy = opts.vy;
    p.radius = opts.radius || 7;
    p.dmg = opts.dmg || 12;
    p.color = opts.color || '#fde047';
    p.ownerType = opts.ownerType || 'hero';
    p.ownerId = opts.ownerId || 0;
    p.life = opts.life || 1.2;
    p.status = opts.status || null;
    p.crit = Boolean(opts.crit);
  }

  spawnFloatText(x, y, text, color = '#ffffff', scale = 1.0) {
    let f = null;
    for (let i = 0; i < MAX_FLOAT_TEXTS; i++) {
      const idx = (this._textCursor + i) % MAX_FLOAT_TEXTS;
      if (!this.floatTexts[idx].active) {
        f = this.floatTexts[idx];
        this._textCursor = (idx + 1) % MAX_FLOAT_TEXTS;
        break;
      }
    }
    if (!f) {
      f = this.floatTexts[this._textCursor];
      this._textCursor = (this._textCursor + 1) % MAX_FLOAT_TEXTS;
    }
    f.active = true;
    f.x = x + (Math.random() - 0.5) * 12;
    f.y = y - 16;
    f.vy = -30;
    f.text = String(text);
    f.color = color;
    f.life = 0;
    f.maxLife = 0.85;
    f.scale = scale;
  }

  spawnSlashArc(x, y, angle, radius, color = '#fde047', kind = 'slash') {
    let s = null;
    for (let i = 0; i < MAX_SLASH_ARCS; i++) {
      const idx = (this._slashCursor + i) % MAX_SLASH_ARCS;
      if (!this.slashArcs[idx].active) {
        s = this.slashArcs[idx];
        this._slashCursor = (idx + 1) % MAX_SLASH_ARCS;
        break;
      }
    }
    if (!s) {
      s = this.slashArcs[this._slashCursor];
      this._slashCursor = (this._slashCursor + 1) % MAX_SLASH_ARCS;
    }
    s.active = true;
    s.x = x; s.y = y;
    s.angle = angle;
    s.radius = radius;
    s.color = color;
    s.life = 0;
    s.maxLife = kind === 'ring' ? 0.34 : 0.22;
    s.kind = kind;
  }

  update(dt, world) {
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 28);
    if (this.impactFlash > 0) this.impactFlash = Math.max(0, this.impactFlash - dt);
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return;
    }

    // Update FX pools
    for (let i = 0; i < MAX_FLOAT_TEXTS; i++) {
      const f = this.floatTexts[i];
      if (!f.active) continue;
      f.life += dt;
      f.y += f.vy * dt;
      f.vy *= 0.94;
      if (f.life >= f.maxLife) f.active = false;
    }
    for (let i = 0; i < MAX_SLASH_ARCS; i++) {
      const s = this.slashArcs[i];
      if (!s.active) continue;
      s.life += dt;
      if (s.life >= s.maxLife) s.active = false;
    }

    // Update pooled projectiles
    this._updateProjectiles(dt, world);

    // Near-camera real-time combat (<= 900 units from cameraFocus)
    const camX = world.cameraFocus.x;
    const camY = world.cameraFocus.y;
    const nearD2 = 900 * 900;

    if (world.monsters) {
      this._updateNearMonstersCombat(dt, world, camX, camY, nearD2);
      this._updateNearNpcCombat(dt, world, camX, camY, nearD2);
    }

    // Far-away fights (> 900 units): statistical resolution every 2.5s
    this._abstractAccum += dt;
    if (this._abstractAccum >= 2.5) {
      this._abstractAccum = 0;
      this._resolveAbstractFarFights(world, camX, camY, nearD2);
    }
  }

  _updateProjectiles(dt, world) {
    const monsters = world.monsters ? world.monsters.monsters : [];
    const heroChar = world.hero?.character;

    for (let i = 0; i < MAX_PROJECTILES; i++) {
      const p = this.projectiles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.ownerType === 'monster') {
        // Hit hero or nearby allied adventurer/guard
        if (heroChar && heroChar.isPlayerControlled && Math.hypot(heroChar.x - p.x, heroChar.y - 12 - p.y) < p.radius + 14) {
          this.damageCharacter(heroChar, p.dmg, p.x, p.y, world);
          p.active = false;
          continue;
        }
        for (let cIdx = 0; cIdx < world.characters.length; cIdx++) {
          const c = world.characters[cIdx];
          if (c.state === 'Sailing' || c.knockedOutTimer > 0 || c.alignment === 'harmful') continue;
          if (Math.hypot(c.x - p.x, c.y - 12 - p.y) < p.radius + 12) {
            this.damageCharacter(c, p.dmg, p.x, p.y, world);
            p.active = false;
            break;
          }
        }
      } else {
        // Hero or friendly adventurer projectile hitting monsters
        for (let mIdx = 0; mIdx < monsters.length; mIdx++) {
          const m = monsters[mIdx];
          if (m.hp <= 0) continue;
          if (Math.hypot(m.x - p.x, m.y - 10 - p.y) < p.radius + (m.boss ? 24 : 15)) {
            this.damageMonster(m, p.dmg, p.x, p.y, {
              crit: p.crit,
              status: p.status,
              byHero: p.ownerType === 'hero'
            });
            p.active = false;
            break;
          }
        }
      }
    }
  }

  _updateNearMonstersCombat(dt, world, camX, camY, nearD2) {
    const monsters = world.monsters.monsters;
    for (let i = 0; i < monsters.length; i++) {
      const m = monsters[i];
      if (m.hp <= 0 || m.status.stun > 0 || m.backOffTimer > 0) continue;
      if ((m.x - camX) ** 2 + (m.y - camY) ** 2 > nearD2) continue;

      // Active windup telegraph counting down to real strike
      if (m.telegraphTimer > 0) {
        m.telegraphTimer -= dt;
        m.hitFlash = Math.max(m.hitFlash, 0.08);
        if (m.telegraphTimer <= 0) {
          this._executeMonsterStrike(m, world);
        }
        continue;
      }

      if (m.cooldown > 0) continue;

      let target = m.targetCharId ? world.charactersById.get(m.targetCharId) : null;
      if (!target || target.knockedOutTimer > 0 || target.state === 'Sailing') {
        target = this._findNearestPrey(m.x, m.y, m.range + 52, world);
      }
      if (!target) continue;

      const d = Math.hypot(target.x - m.x, target.y - m.y);
      if (d <= m.range + 12) {
        // Enter visible Telegraph phase (red flash + exclamation + audio warning!)
        m.telegraphTimer = m.telegraphSec || 0.45;
        m.telegraphTargetId = target.id;
        m.telegraphAngle = Math.atan2(target.y - m.y, target.x - m.x);
        m.facing = target.x >= m.x ? 1 : -1;
        m.state = 'Telegraph';
        m.hitFlash = Math.min(0.28, m.telegraphTimer);
        if (m.attackStyle === 'dive_breath') {
          m.diveTimer = m.telegraphTimer + 0.3;
          world.audio?.playSpatial('wyvern_wing', m.x, m.y, world, { gain: 0.9 });
        }
        world.audio?.playSpatial(m.windupSound || 'goblin_cackle', m.x, m.y, world, { gain: 0.85 });
      }
    }
  }

  _executeMonsterStrike(m, world) {
    const target = m.telegraphTargetId ? world.charactersById.get(m.telegraphTargetId) : this._findNearestPrey(m.x, m.y, m.range + 60, world);
    m.cooldown = m.attackStyle === 'heavy' ? 1.95 : m.ranged ? 1.75 : 1.3;
    m.state = 'Attack';
    m.attackAnimTimer = 0.28;
    if (!target || target.knockedOutTimer > 0 || target.state === 'Sailing') return;

    const ang = Math.atan2(target.y - m.y, target.x - m.x);
    const dist = Math.hypot(target.x - m.x, target.y - m.y);

    if (m.attackStyle === 'dive_breath') {
      // Wyvern dive lunge + breath flame cone/particles
      m.x += Math.cos(ang) * Math.min(34, dist * 0.45);
      m.y += Math.sin(ang) * Math.min(34, dist * 0.45);
      this.spawnSlashArc(m.x, m.y - 10, ang, 78, '#f97316', 'slash');
      for (let i = 0; i < 10; i++) {
        const a = ang + (Math.random() - 0.5) * 0.7;
        const spd = 85 + Math.random() * 90;
        world.particles.emit(m.x, m.y - 10, Math.cos(a) * spd, Math.sin(a) * spd, 0.55, 4, 0.6, i % 2 ? '#fb923c' : '#ef4444', 0.9, 1);
      }
      world.audio?.playSpatial('fireball_hit', m.x, m.y, world, { gain: 0.9 });
      if (dist <= m.range + 20) {
        this.damageCharacter(target, m.atk, m.x, m.y, world, m);
      }
    } else if (m.ranged) {
      const spd = m.attackStyle === 'archer' ? 275 : 210;
      this.spawnProjectile({
        x: m.x,
        y: m.y - 12,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        dmg: m.atk,
        color: m.projColor,
        ownerType: 'monster',
        ownerId: m.id
      });
      world.audio?.playSpatial(m.attackStyle === 'archer' ? 'arrow' : 'fireball_cast', m.x, m.y, world, { gain: 0.85 });
    } else {
      // Lunge slightly on melee/slime hop
      m.x += Math.cos(ang) * 10;
      m.y += Math.sin(ang) * 10;
      const isHeavy = m.attackStyle === 'heavy';
      this.spawnSlashArc(m.x, m.y - 10, ang, isHeavy ? 46 : 34, isHeavy ? '#ef4444' : '#f87171', 'slash');
      world.audio?.playSpatial('sword_swing', m.x, m.y, world, { gain: isHeavy ? 0.95 : 0.7 });
      if (dist <= m.range + (isHeavy ? 26 : 18)) {
        this.damageCharacter(target, m.atk, m.x, m.y, world, m);
      }
    }
  }

  _updateNearNpcCombat(dt, world, camX, camY, nearD2) {
    const monsters = world.monsters.monsters;
    if (monsters.length === 0) return;

    for (let i = 0; i < world.characters.length; i++) {
      const c = world.characters[i];
      if (c.isPlayerControlled || c.knockedOutTimer > 0 || c.state === 'Sailing') continue;
      if (!c.adv && c.role !== 'Guard') continue;
      if ((c.x - camX) ** 2 + (c.y - camY) ** 2 > nearD2) continue;

      const cd = (this._npcAtkTimers.get(c.id) || 0) - dt;
      if (cd > 0) {
        this._npcAtkTimers.set(c.id, cd);
        continue;
      }

      // Healer NPC party heal check (spatial query instead of full 187-char scan)
      if (c.adv && c.adv.classKey === 'Healer' && c.adv.mp >= 15) {
        let hurtAlly = null;
        if (world.spatialHash) {
          const nearby = world.spatialHash.query(c.x, c.y, 160, this._preyBuf);
          for (let k = 0; k < nearby.length; k++) {
            const o = nearby[k];
            if (o.adv && o.adv.partyId === c.adv.partyId && o.adv.hp < o.adv.maxHp * 0.72 && Math.hypot(o.x - c.x, o.y - c.y) < 160) {
              hurtAlly = o;
              break;
            }
          }
        }
        if (hurtAlly) {
          c.adv.mp -= 15;
          hurtAlly.adv.hp = Math.min(hurtAlly.adv.maxHp, hurtAlly.adv.hp + 38);
          c.animState = 'skillCast';
          c.animTimer = 0.45;
          this.spawnFloatText(hurtAlly.x, hurtAlly.y, '+38', '#5eead4', 1.0);
          world.audio?.playSpatial('heal_chime', c.x, c.y, world, { gain: 0.75 });
          this._npcAtkTimers.set(c.id, 3.0);
          continue;
        }
      }

      // Find nearby monster
      const cls = c.adv ? CLASSES[c.adv.classKey] : null;
      const isRanged = cls && (c.adv.classKey === 'Mage' || c.adv.classKey === 'Archer');
      const range = isRanged ? 190 : 48;
      const m = world.monsters.findNearestMonster(c.x, c.y, range, c.currentIslandId);
      if (!m) continue;

      this._npcAtkTimers.set(c.id, isRanged ? 1.45 : 1.15);
      const atk = c.adv ? c.adv.attack : 15;
      const ang = Math.atan2(m.y - c.y, m.x - c.x);
      c.facing = m.x >= c.x ? 1 : -1;

      if (isRanged) {
        c.animState = c.adv.classKey === 'Archer' ? 'bowDraw' : 'skillCast';
        c.animTimer = 0.42;
        const sk = SKILLS[cls.skills[0]];
        this.spawnProjectile({
          x: c.x, y: c.y - 14,
          vx: Math.cos(ang) * 280, vy: Math.sin(ang) * 280,
          dmg: atk, color: sk ? sk.color : '#93c5fd',
          ownerType: 'npc', ownerId: c.id
        });
        world.audio?.playSpatial(c.adv.classKey === 'Archer' ? 'bow_twang' : 'fireball_cast', c.x, c.y, world, { gain: 0.6 });
      } else {
        c.animState = (c.id + world.tickCount) % 2 ? 'attack1' : 'attack2';
        c.animTimer = 0.36;
        this.spawnSlashArc(c.x, c.y - 12, ang, 34, cls ? cls.color : '#facc15', 'slash');
        world.audio?.playSpatial('sword_swing', c.x, c.y, world, { gain: 0.55 });
        this.damageMonster(m, atk, c.x, c.y, { crit: Math.random() < 0.15, byChar: c });
      }
    }
  }

  _resolveAbstractFarFights(world, camX, camY, nearD2) {
    const monsters = world.monsters.monsters;
    for (let i = 0; i < monsters.length; i++) {
      const m = monsters[i];
      if (m.hp <= 0) continue;
      if ((m.x - camX) ** 2 + (m.y - camY) ** 2 <= nearD2) continue;

      let fighter = null;
      if (world.spatialHash) {
        const nearby = world.spatialHash.query(m.x, m.y, 95, this._preyBuf);
        for (let k = 0; k < nearby.length; k++) {
          const c = nearby[k];
          if (!c.isPlayerControlled && c.knockedOutTimer <= 0 && c.state !== 'Sailing' && (c.adv || c.role === 'Guard') && (c.x - m.x) ** 2 + (c.y - m.y) ** 2 < 95 * 95) {
            fighter = c;
            break;
          }
        }
      }
      if (!fighter) continue;

      const npcPower = fighter.adv ? fighter.adv.attack + fighter.adv.level * 2 : 18;
      const dmgToM = Math.max(8, Math.round(npcPower * (0.9 + Math.random() * 0.5) - m.def * 0.4));
      m.hp -= dmgToM;
      if (m.hp <= 0 && fighter.adv) {
        fighter.adv.xp += m.xp;
        fighter.adv.gold += m.gold;
        fighter.adv.kills++;
      } else if (fighter.adv) {
        const dmgToNpc = Math.max(2, Math.round(m.atk * 0.8 - fighter.adv.defense * 0.5));
        fighter.adv.hp -= dmgToNpc;
        if (fighter.adv.hp <= 0) {
          fighter.adv.hp = 1;
          fighter.knockedOutTimer = 14;
        }
      }
    }
  }

  _findNearestPrey(mx, my, maxR, world) {
    let best = null;
    let bestD2 = maxR * maxR;
    const pool = world.spatialHash ? world.spatialHash.query(mx, my, maxR, this._preyBuf) : world.characters;
    for (let i = 0; i < pool.length; i++) {
      const c = pool[i];
      if (c.state === 'Sailing' || c.knockedOutTimer > 0 || c.alignment === 'harmful') continue;
      const d2 = (c.x - mx) ** 2 + (c.y - my) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = c;
      }
    }
    return best;
  }

  damageMonster(m, rawAtk, srcX, srcY, opts = {}) {
    if (m.hp <= 0) return 0;
    const mult = opts.crit ? 1.6 : 1.0;
    const dmg = Math.max(1, Math.round(rawAtk * mult - m.def * 0.45));
    m.hp -= dmg;
    m.hitFlash = 0.16;

    // Knockback
    const dx = m.x - srcX;
    const dy = m.y - srcY;
    const len = Math.hypot(dx, dy) || 1;
    m.x += (dx / len) * (opts.knockback || 10);
    m.y += (dy / len) * (opts.knockback || 10);

    if (opts.status === 'burn') m.status.burn = 4.5;
    if (opts.status === 'poison') m.status.poison = 5.5;
    if (opts.status === 'stun') m.status.stun = 1.6;

    // Only emit float text, sparkles, hit-stop & sound near camera
    const camDist2 = (m.x - this.world.cameraFocus.x) ** 2 + (m.y - this.world.cameraFocus.y) ** 2;
    if (camDist2 <= 950 * 950) {
      this.spawnFloatText(m.x, m.y, opts.crit ? `${dmg}!` : `${dmg}`, opts.crit ? '#fde047' : '#ffffff', opts.crit ? 1.28 : 1.0);
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * Math.PI * 2;
        this.world.particles.emit(m.x, m.y - 10, Math.cos(a) * 58, Math.sin(a) * 58, 0.34, 3.2, 0.55, opts.crit ? '#fde047' : '#fb923c', 0.92, 1);
      }
      this.world.audio?.playSpatial(opts.crit || opts.heavy ? 'hit_heavy' : 'hit_light', m.x, m.y, this.world, { gain: opts.byHero ? 1.0 : 0.65 });
      if (opts.byHero && (opts.crit || opts.heavy || dmg >= 22)) {
        this.screenShake = Math.min(9, this.screenShake + (opts.crit || opts.heavy ? 5.2 : 2.8));
        this.hitStopTimer = opts.heavy ? 0.065 : 0.045; // 45-65ms hit-stop
      }
    }

    if (opts.byHero && this.world.hero) {
      this.world.hero.addResonance(opts.crit ? 12 : 8);
    }

    if (m.hp <= 0) {
      this.world.audio?.playSpatial('enemy_death', m.x, m.y, this.world, { gain: 0.9 });
      if (opts.byHero && this.world.hero) {
        this.world.hero.onMonsterKilled(m);
      } else if (opts.byChar && opts.byChar.adv) {
        opts.byChar.adv.xp += m.xp;
        opts.byChar.adv.gold += m.gold;
        opts.byChar.adv.kills++;
      }
    }
    return dmg;
  }

  damageCharacter(c, rawAtk, srcX, srcY, world, attackerMonster = null) {
    if (c.isPlayerControlled && world.hero) {
      world.hero.takeDamage(rawAtk, srcX, srcY, attackerMonster);
      return;
    }

    const def = c.adv ? c.adv.defense : 5;
    const dmg = Math.max(1, Math.round(rawAtk - def * 0.45));
    c.hitFlash = 0.16;
    c.animState = 'hurt';
    c.animTimer = 0.25;

    if ((c.x - world.cameraFocus.x) ** 2 + (c.y - world.cameraFocus.y) ** 2 <= 950 * 950) {
      this.spawnFloatText(c.x, c.y, `-${dmg}`, '#fca5a5', 0.92);
      world.audio?.playSpatial('hurt', c.x, c.y, world, { gain: 0.5 });
    }

    if (c.adv) {
      c.adv.hp -= dmg;
      if (c.adv.hp <= 0) {
        if (world.permadeath && !c.isHero) {
          c.adv.hp = 0;
          c.knockedOutTimer = 99999; // Disabled permanently when permadeath ON
        } else {
          c.adv.hp = 1;
          c.knockedOutTimer = 15;
          c.animState = 'knockedOut';
          c.thought = 'Knocked down! Catching my breath before standing back up...';
        }
      }
    }
  }
}
