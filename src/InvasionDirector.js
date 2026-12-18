// Escalating Monster Waves, Flying Wyverns / Raid Boats, Building Damage, and Council Stability Safeguard

import { Boat } from './Boat.js';

export class InvasionDirector {
  constructor(world) {
    this.world = world;
    this.threatLevel = 14; // 0..100
    this.waveCount = 0;
    this.alertBanner = null; // { text, islandId, timer }
    this.pulsingIslands = new Map(); // islandId -> timer

    this._waveTimer = 38;
    this._highThreatTimer = 0;
    this._damageCooldown = new Map();
  }

  get waveStage() {
    if (this.threatLevel < 28) return 'Scouts';
    if (this.threatLevel < 55) return 'Raids';
    if (this.threatLevel < 80) return 'Siege';
    return 'General Assault';
  }

  update(dt, world) {
    // Threat grows steadily with story progression
    this.threatLevel = Math.min(100, this.threatLevel + dt * 0.22);

    if (this.alertBanner) {
      this.alertBanner.timer -= dt;
      if (this.alertBanner.timer <= 0) this.alertBanner = null;
    }

    for (const [islId, t] of this.pulsingIslands) {
      if (t - dt <= 0) this.pulsingIslands.delete(islId);
      else this.pulsingIslands.set(islId, t - dt);
    }

    for (const [k, cd] of this._damageCooldown) {
      if (cd - dt <= 0) this._damageCooldown.delete(k);
      else this._damageCooldown.set(k, cd - dt);
    }

    // Periodic wave trigger
    this._waveTimer -= dt;
    if (this._waveTimer <= 0) {
      this._waveTimer = Math.max(26, 60 - this.threatLevel * 0.3);
      this._launchAdaptiveWave(world);
    }

    // Stability Safeguard: if threat stays > 85 too long, Concordia Council sends reinforcements!
    if (this.threatLevel > 85) {
      this._highThreatTimer += dt;
      if (this._highThreatTimer > 45) {
        this._highThreatTimer = 0;
        this.threatLevel = 60;
        world.logEvent({
          type: 'festival',
          text: 'Concordia Council dispatched the Sanctuary Vanguard! High threat repelled across the seas.',
          islandId: 'concordia'
        });
        this.alertBanner = {
          text: 'Sanctuary Vanguard deployed by Concordia Council to stabilize Septalis!',
          islandId: 'concordia',
          timer: 6
        };
        // Heal kingdoms slightly
        if (world.kingdoms) {
          for (const k of world.kingdoms.kingdoms) {
            k.security = Math.min(100, k.security + 12);
          }
        }
      }
    } else {
      this._highThreatTimer = Math.max(0, this._highThreatTimer - dt);
    }
  }

  _pickTargetKingdom() {
    if (!this.world.kingdoms) return this.world.islands[1];
    // Weighted toward lower-security outer islands
    const list = this.world.kingdoms.kingdoms.filter((k) => k.islandId !== 'concordia');
    let totalW = 0;
    const weights = list.map((k) => {
      const w = Math.max(5, 110 - k.security);
      totalW += w;
      return w;
    });
    let r = Math.random() * totalW;
    for (let i = 0; i < list.length; i++) {
      r -= weights[i];
      if (r <= 0) return this.world.islandsById.get(list[i].islandId);
    }
    return this.world.islandsById.get('valoria');
  }

  _launchAdaptiveWave(world) {
    if (!world.monsters) return;
    const targetIsl = this._pickTargetKingdom();
    if (!targetIsl) return;

    this.waveCount++;
    const stage = this.waveStage;
    const count = stage === 'Scouts' ? 2 : stage === 'Raids' ? 3 : stage === 'Siege' ? 4 : 5;

    if (stage === 'Raids' || stage === 'Siege' || Math.random() < 0.4) {
      // Launch flying Wyverns across the ocean toward target island!
      this.triggerWyvernRaid(targetIsl.id, Math.min(3, count));
      return;
    }

    // Coastal scout / raider wave spawning from dark skiff
    const abyssal = world.islandsById.get('abyssal');
    const path = world.seaNetwork.findPath('abyssal', targetIsl.id);
    if (path && abyssal) {
      const boat = new Boat({ fromId: 'abyssal', toId: targetIsl.id, path, kind: 'abyssal', speed: 112 });
      world.boats.push(boat);
    }

    // Spawn raiders near target shore
    for (let i = 0; i < count; i++) {
      const kind = stage === 'General Assault' && i === 0 ? 'DemonGeneral' : i % 2 === 0 ? 'Goblin' : 'HostileOrc';
      const th = Math.random() * Math.PI * 2;
      const r = targetIsl.getRadiusAt(th) * 0.85;
      world.monsters.spawnMonster({
        kind,
        islandId: targetIsl.id,
        x: targetIsl.x + Math.cos(th) * r,
        y: targetIsl.y + Math.sin(th) * r,
        isRaider: true
      });
    }

    this._raiseAlert(targetIsl, `${stage} Alert! Hostile raiders sighted on ${targetIsl.name}!`);
  }

  triggerWyvernRaid(islandId = null, count = 2) {
    const targetIsl = islandId ? this.world.islandsById.get(islandId) : this._pickTargetKingdom();
    const abyssal = this.world.islandsById.get('abyssal');
    if (!targetIsl || !abyssal || !this.world.monsters) return;

    for (let i = 0; i < count; i++) {
      const m = this.world.monsters.spawnMonster({
        kind: 'Wyvern',
        islandId: targetIsl.id,
        x: abyssal.x + (Math.random() - 0.5) * 90,
        y: abyssal.y + (Math.random() - 0.5) * 90,
        isRaider: true
      });
      if (m) {
        m.targetX = targetIsl.x + (Math.random() - 0.5) * 80;
        m.targetY = targetIsl.y + (Math.random() - 0.5) * 80;
      }
    }

    this._raiseAlert(targetIsl, `Wyvern Raid! Storm Wyverns soar across the sea toward ${targetIsl.name}!`);
  }

  _raiseAlert(targetIsl, msg) {
    this.alertBanner = { text: msg, islandId: targetIsl.id, timer: 6.5 };
    this.pulsingIslands.set(targetIsl.id, 22);
    this.world.logEvent({ type: 'incursion', text: msg, islandId: targetIsl.id });

    // Villagers flee & hide indoors; Ruler posts DefendVillage
    for (const c of this.world.characters) {
      if (c.currentIslandId === targetIsl.id && c.role === 'Villager' && c.alignment === 'peaceful') {
        c.hidingTimer = 10;
        c.state = 'Hiding';
        c.thought = 'Raiders spotted! Taking shelter indoors until guards clear the coast!';
      }
    }
    const k = this.world.kingdoms?.getByIsland(targetIsl.id);
    if (k && this.world.quests) {
      this.world.quests.postRulerQuest(k, targetIsl, 'DefendVillage');
    }
  }

  damageIslandBuilding(islandId, x, y) {
    if (this._damageCooldown.has(islandId)) return;
    this._damageCooldown.set(islandId, 8);
    const k = this.world.kingdoms?.getByIsland(islandId);
    if (!k) return;

    k.security = Math.max(10, k.security - 5);
    k.morale = Math.max(10, k.morale - 4);
    k.treasury = Math.max(0, k.treasury - 15);
    if (k.buildingsDamaged.length < 4) {
      k.buildingsDamaged.push({ x, y, hp: 40, kind: 'raid' });
    }
  }

  serialize() {
    return { threatLevel: this.threatLevel, waveCount: this.waveCount };
  }

  deserialize(data) {
    if (!data) return;
    this.threatLevel = data.threatLevel ?? this.threatLevel;
    this.waveCount = data.waveCount ?? this.waveCount;
  }
}
