// Monster Entities, Camps (cap 12 camps, 60 live monsters), and Time-of-Day MonsterAI

import { CAMP_TEMPLATES, MONSTERS } from './data/monsters.js';

let nextMonsterId = 1;
let nextCampId = 1;

export const MAX_MONSTERS = 40;
export const MAX_CAMPS = 12;
const _monPtScratch = { x: 0, y: 0 };

export class Monster {
  constructor({ kind, x, y, islandId, campId = null, isRaider = false }) {
    const def = MONSTERS[kind] || MONSTERS.Goblin;
    this.id = nextMonsterId++;
    this.kind = kind;
    this.name = def.name;
    this.tier = def.tier;
    this.boss = Boolean(def.boss);
    this.flying = Boolean(def.flying);
    this.ranged = Boolean(def.ranged);
    this.projColor = def.projColor || '#f97316';

    this.maxHp = def.hp;
    this.hp = def.hp;
    this.atk = def.atk;
    this.def = def.def;
    this.spd = def.spd;
    this.range = def.range;
    this.xp = def.xp;
    this.gold = def.gold;
    this.drops = def.drops;

    this.islandId = islandId;
    this.campId = campId;
    this.isRaider = isRaider;

    this.x = x;
    this.y = y;
    this.prevX = x;
    this.prevY = y;
    this.homeX = x;
    this.homeY = y;
    this.targetX = x;
    this.targetY = y;
    this.facing = 1;
    this.state = 'Idle'; // Idle | GuardCamp | Patrol | Hunt | Raid | Telegraph | Dive | Attack | Stagger | Retreat
    this.attackStyle = def.attackStyle || (def.ranged ? 'archer' : 'swarm');
    this.telegraphSec = def.telegraphSec || 0.45;
    this.windupSound = def.windupSound || 'goblin_cackle';
    this.telegraphTimer = 0;
    this.telegraphTargetId = null;
    this.telegraphAngle = 0;
    this.diveTimer = 0;
    this.hopPhase = Math.random() * Math.PI * 2;
    this.attackAnimTimer = 0;
    this.backOffTimer = 0;
    this.questTagId = null;

    this.state = isRaider ? 'Raid' : 'Patrol'; // Idle | Patrol | Hunt | Raid | Retreat | GuardCamp
    this.cooldown = 0;
    this.hitFlash = 0;
    this.status = { burn: 0, poison: 0, stun: 0 };
    this.aiTimer = Math.random() * 2;
    this.targetCharId = null;
    this.raidBoat = null;
  }
}

export class MonsterManager {
  constructor(world) {
    this.world = world;
    this.monsters = [];
    this.camps = [];
    this._spawnAccum = 0;

    this._seedInitialCamps();
  }

  _seedInitialCamps() {
    // Seed 5 initial monster camps around outer edges & abyssal approach
    const spots = [
      { islandId: 'valoria', tpl: 'goblin_camp', angle: -2.4 },
      { islandId: 'wildwood', tpl: 'goblin_camp', angle: 0.7 },
      { islandId: 'stonehammer', tpl: 'wyvern_roost', angle: 1.9 },
      { islandId: 'gromgar', tpl: 'orc_outpost', angle: -0.9 },
      { islandId: 'abyssal', tpl: 'abyssal_rift', angle: 2.3 }
    ];
    for (const s of spots) {
      this.spawnCamp(s.islandId, s.tpl, s.angle);
    }
  }

  spawnCamp(islandId, templateId = 'goblin_camp', angle = null) {
    if (this.camps.length >= MAX_CAMPS) return null;
    const isl = this.world.islandsById.get(islandId);
    if (!isl) return null;
    const tpl = CAMP_TEMPLATES.find((t) => t.id === templateId) || CAMP_TEMPLATES[0];
    const th = angle !== null ? angle : Math.random() * Math.PI * 2;
    const r = isl.getRadiusAt(th) * 0.74;
    const x = isl.x + Math.cos(th) * r;
    const y = isl.y + Math.sin(th) * r;

    const camp = {
      id: nextCampId++,
      name: tpl.name,
      templateId: tpl.id,
      islandId,
      x,
      y,
      bossKind: tpl.bossKind,
      color: tpl.color,
      hp: 100
    };
    this.camps.push(camp);

    // Spawn 2-3 guards for the camp immediately
    for (let i = 0; i < 3; i++) {
      const kind = i === 0 ? tpl.bossKind : tpl.monsterPool[i % tpl.monsterPool.length];
      this.spawnMonster({
        kind,
        islandId,
        x: x + (Math.random() - 0.5) * 38,
        y: y + (Math.random() - 0.5) * 38,
        campId: camp.id
      });
    }
    return camp;
  }

  spawnMonster(opts) {
    if (this.monsters.length >= MAX_MONSTERS) return null;
    const m = new Monster(opts);
    this.monsters.push(m);
    return m;
  }

  findNearestMonster(x, y, maxRadius = 260, islandId = null) {
    let best = null;
    let bestD2 = maxRadius * maxRadius;
    for (let i = 0; i < this.monsters.length; i++) {
      const m = this.monsters[i];
      if (m.hp <= 0) continue;
      if (islandId && m.islandId !== islandId && !m.flying) continue;
      const d2 = (m.x - x) ** 2 + (m.y - y) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = m;
      }
    }
    return best;
  }

  update(dt, world) {
    // Periodic camp spawning + cleanup (far camps only check every ~5s, staggered)
    this._spawnAccum += dt;
    if (this._spawnAccum >= 5.0) {
      this._spawnAccum = 0;
      const fx = world.cameraFocus.x;
      const fy = world.cameraFocus.y;
      for (let i = this.camps.length - 1; i >= 0; i--) {
        const camp = this.camps[i];
        const nearCam = (camp.x - fx) ** 2 + (camp.y - fy) ** 2 <= 1400 * 1400;
        if (!nearCam && (world.tickCount + camp.id) % 3 !== 0) continue;
        let aliveNear = 0;
        for (let k = 0; k < this.monsters.length; k++) {
          const mm = this.monsters[k];
          if (mm.campId === camp.id && mm.hp > 0) aliveNear++;
        }
        if (aliveNear === 0 && camp.hp <= 0) {
          this.camps.splice(i, 1);
          continue;
        }
        if (aliveNear < 3 && this.monsters.length < MAX_MONSTERS && Math.random() < 0.25) {
          const tpl = CAMP_TEMPLATES.find((t) => t.id === camp.templateId) || CAMP_TEMPLATES[0];
          const kind = tpl.monsterPool[Math.floor(Math.random() * tpl.monsterPool.length)];
          this.spawnMonster({
            kind,
            islandId: camp.islandId,
            x: camp.x + (Math.random() - 0.5) * 32,
            y: camp.y + (Math.random() - 0.5) * 32,
            campId: camp.id
          });
        }
      }
    }

    const sun = world.sun;
    const isDusk = sun.t > 0.65 && sun.t < 0.85;
    const isNight = sun.isNight;
    const isOddTick = (world.tickCount & 1) === 1;

    // Update live monsters with distance LOD (10 Hz off-screen, full combat <= 900u)
    for (let i = this.monsters.length - 1; i >= 0; i--) {
      const m = this.monsters[i];
      if (m.hp <= 0) {
        this._onMonsterDefeated(m, world);
        this.monsters.splice(i, 1);
        continue;
      }

      const camD2 = (m.x - world.cameraFocus.x) ** 2 + (m.y - world.cameraFocus.y) ** 2;
      const isNear = camD2 <= 900 * 900;
      if (!isNear && isOddTick) continue;
      const mDt = isNear ? dt : dt * 2;

      m.prevX = m.x;
      m.prevY = m.y;
      if (m.cooldown > 0) m.cooldown = Math.max(0, m.cooldown - mDt);
      if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - mDt);
      if (m.attackAnimTimer > 0) m.attackAnimTimer = Math.max(0, m.attackAnimTimer - mDt);
      if (m.backOffTimer > 0) m.backOffTimer = Math.max(0, m.backOffTimer - mDt);
      if (m.diveTimer > 0) m.diveTimer = Math.max(0, m.diveTimer - mDt);
      if (isNear && m.kind === 'Slime') m.hopPhase += mDt * (m.state === 'Hunt' ? 7.5 : 4.5);

      // Tick status effects (burn/poison/stun)
      if (m.status.burn > 0) {
        m.status.burn -= mDt;
        m.hp -= mDt * 5;
      }
      if (m.status.poison > 0) {
        m.status.poison -= mDt;
        m.hp -= mDt * 4;
      }
      if (m.status.stun > 0) {
        m.status.stun -= mDt;
        m.state = 'Stagger';
        m.telegraphTimer = 0;
        continue;
      }

      // Freeze advance during attack telegraph windup
      if (m.telegraphTimer > 0) {
        m.state = 'Telegraph';
        continue;
      }

      m.aiTimer -= mDt;
      if (m.aiTimer <= 0) {
        m.aiTimer = isNear ? 0.45 : 3.2;
        this._decideMonster(m, world, isDusk, isNight);
      }

      // Back off cleanly when hero is knocked out
      if (m.backOffTimer > 0) {
        m.state = 'Retreat';
        const dxB = m.homeX - m.x;
        const dyB = m.homeY - m.y;
        const dB = Math.hypot(dxB, dyB) || 1;
        m.x += (dxB / dB) * m.spd * 0.8 * dt;
        m.y += (dyB / dB) * m.spd * 0.8 * dt;
        continue;
      }

      // Move monster toward target (GoblinArcher stops at ideal bow range; Wyvern dives when striking)
      const dx = m.targetX - m.x;
      const dy = m.targetY - m.y;
      const dist = Math.hypot(dx, dy);
      const stopDist = m.attackStyle === 'archer' ? m.range * 0.85 : m.range * 0.72;
      if (dist > stopDist) {
        const def = MONSTERS[m.kind] || MONSTERS.Goblin;
        let nightMult = 1.0;
        if (isNight && def.nightBias > 1.2) nightMult = 1.18;
        if (isDusk && def.duskBias > 1.3) nightMult = 1.18;
        if (m.kind === 'Slime') nightMult *= (0.45 + 0.9 * Math.abs(Math.sin(m.hopPhase)));
        const step = Math.min(dist, m.spd * nightMult * dt);
        m.x += (dx / dist) * step;
        m.y += (dy / dist) * step;
        if (Math.abs(dx) > 0.5) m.facing = dx >= 0 ? 1 : -1;

        if (!m.flying && m.islandId) {
          const isl = world.islandsById.get(m.islandId);
          if (isl) {
            isl.clampPoint(m.x, m.y, 18, _monPtScratch);
            m.x = _monPtScratch.x;
            m.y = _monPtScratch.y;
          }
        }
      } else if (m.attackStyle === 'archer' && dist < 56) {
        // Archer steps backward to maintain bow spacing
        const bx = m.x - (dx / (dist || 1)) * m.spd * 0.6 * dt;
        const by = m.y - (dy / (dist || 1)) * m.spd * 0.6 * dt;
        m.x = bx;
        m.y = by;
      }
    }
  }

  _decideMonster(m, world, isDusk, isNight) {
    // Low HP retreat for non-bosses
    if (!m.boss && m.hp < m.maxHp * 0.25 && m.campId) {
      m.state = 'Retreat';
      m.targetX = m.homeX;
      m.targetY = m.homeY;
      return;
    }

    // Look for nearest hero, adventurer, or guard
    let target = null;
    let bestD2 = (m.isRaider || m.flying ? 340 : 190) ** 2;
    for (let i = 0; i < world.characters.length; i++) {
      const c = world.characters[i];
      if (c.state === 'Sailing' || c.knockedOutTimer > 0) continue;
      if (c.alignment === 'harmful') continue;
      const d2 = (c.x - m.x) ** 2 + (c.y - m.y) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        target = c;
      }
    }

    if (target) {
      m.state = 'Hunt';
      m.targetCharId = target.id;
      m.targetX = target.x;
      m.targetY = target.y;
      return;
    }

    const isl = world.islandsById.get(m.islandId);
    if (m.isRaider && isl) {
      m.state = 'Raid';
      const pt = isl.getRandomPoi('plaza', Math.random);
      m.targetX = pt.x;
      m.targetY = pt.y;
      // Raiders damage island buildings if unopposed
      if (Math.hypot(m.x - pt.x, m.y - pt.y) < 48 && world.invasions) {
        world.invasions.damageIslandBuilding(m.islandId, m.x, m.y);
      }
    } else if (isDusk && (m.kind === 'Goblin' || m.kind === 'GoblinChief') && isl) {
      m.state = 'Raid';
      const pt = isl.getRandomPoi('work', Math.random);
      m.targetX = pt.x;
      m.targetY = pt.y;
    } else {
      m.state = m.campId ? 'GuardCamp' : 'Patrol';
      m.targetX = m.homeX + (Math.random() - 0.5) * 110;
      m.targetY = m.homeY + (Math.random() - 0.5) * 110;
    }
  }

  _onMonsterDefeated(m, world) {
    if (m.campId) {
      let camp = null;
      for (let k = 0; k < this.camps.length; k++) {
        if (this.camps[k].id === m.campId) { camp = this.camps[k]; break; }
      }
      if (camp) {
        camp.hp = Math.max(0, camp.hp - 34);
        if (camp.hp <= 0) {
          world.logEvent({
            type: 'incursion',
            text: `${camp.name} on ${world.islandsById.get(camp.islandId)?.name} has been cleared!`,
            islandId: camp.islandId
          });
          // Update any ClearCamp quest
          if (world.quests) {
            for (const q of world.quests.openQuests) {
              if (q.campId === camp.id) world.quests.recordProgress(q, q.targetCount);
            }
          }
        }
      }
    }

    if (world.questRunner) {
      world.questRunner.onMonsterKilled(m);
    }
    if (world.quests) {
      for (const q of world.quests.openQuests) {
        if ((q.type === 'HuntMonsters' || q.type === 'DefendVillage' || q.type === 'SlayBoss' || q.type === 'ClearCamp') &&
            (q.islandId === m.islandId || q.targetKind === m.kind || q.id === m.questTagId) &&
            (q.assignedPartyId || q.assignedToHero)) {
          world.quests.recordProgress(q, 1);
        }
      }
    }

    if (world.invasions) {
      world.invasions.threatLevel = Math.max(0, world.invasions.threatLevel - (m.boss ? 12 : 1.8));
    }
  }

  serialize() {
    return {
      camps: this.camps.map((c) => ({ ...c })),
      monsters: this.monsters.slice(0, MAX_MONSTERS).map((m) => ({
        kind: m.kind, x: m.x, y: m.y, hp: m.hp, islandId: m.islandId, campId: m.campId, isRaider: m.isRaider
      }))
    };
  }

  deserialize(data) {
    if (!data) return;
    if (Array.isArray(data.camps)) {
      this.camps = data.camps.slice(0, MAX_CAMPS).map((c) => ({ ...c }));
    }
    if (Array.isArray(data.monsters)) {
      this.monsters = [];
      for (const sm of data.monsters.slice(0, MAX_MONSTERS)) {
        const m = this.spawnMonster(sm);
        if (m) m.hp = sm.hp ?? m.maxHp;
      }
    }
  }
}
