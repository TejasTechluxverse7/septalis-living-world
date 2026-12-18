// Kingdom & Ruler Autonomous Management: Daily Utility AI Decisions, Diplomacy, Banners, and Recovery

import { KINGDOMS_DATA, RULER_TRAITS, RULER_TRAIT_KEYS } from './data/kingdoms.js';
import { generateName } from './CharacterAI.js';

export class Kingdom {
  constructor(cfg) {
    this.id = cfg.id;
    this.islandId = cfg.islandId;
    this.name = cfg.name;
    this.rulerTitle = cfg.rulerTitle;
    this.species = cfg.species;
    this.color = cfg.color;
    this.accent = cfg.accent;
    this.emblem = cfg.emblem;
    this.isCouncil = Boolean(cfg.isCouncil);

    this.rulerId = null;
    this.rulerTraits = [];
    this.treasury = cfg.treasury;
    this.security = cfg.security;
    this.morale = cfg.morale;
    this.reputation = cfg.reputation;
    this.population = 0;
    this.army = cfg.army;
    this.relations = {};
    this.buildingsDamaged = []; // [{ x, y, hp, kind }]
    this.lastDecision = 'Maintaining peace across the realm.';
  }
}

export class KingdomManager {
  constructor(world) {
    this.world = world;
    this.kingdoms = KINGDOMS_DATA.map((cfg) => new Kingdom(cfg));
    this.kingdomsById = new Map(this.kingdoms.map((k) => [k.id, k]));
    this._lastDayProcessed = world.sun.day;
    this._recoverAccum = 0;

    // Pairwise relations (-100..100)
    for (const a of this.kingdoms) {
      for (const b of this.kingdoms) {
        if (a.id === b.id) continue;
        a.relations[b.id] = a.isCouncil || b.isCouncil ? 62 : a.id === 'gromgar' || b.id === 'gromgar' ? 22 : 42;
      }
    }

    this._spawnRulers();
    this._updatePopulations();
  }

  _spawnRulers() {
    for (let i = 0; i < this.kingdoms.length; i++) {
      const k = this.kingdoms[i];
      const cfg = KINGDOMS_DATA[i];
      const isl = this.world.islandsById.get(k.islandId);
      if (!isl) continue;

      const t1 = RULER_TRAIT_KEYS[i % RULER_TRAIT_KEYS.length];
      const t2 = RULER_TRAIT_KEYS[(i * 2 + 1) % RULER_TRAIT_KEYS.length];
      k.rulerTraits = t1 === t2 ? [t1, RULER_TRAIT_KEYS[(i + 2) % RULER_TRAIT_KEYS.length]] : [t1, t2];

      const rawName = cfg.fixedRulerName || generateName(k.species, Math.random);
      const fullName = `${k.rulerTitle} ${rawName}`;
      const thronePt = isl.getRandomPoi('plaza', Math.random);

      const ruler = this.world.addCharacterDirect({
        name: fullName,
        species: k.species,
        islandId: k.islandId,
        x: thronePt.x,
        y: thronePt.y,
        alignment: 'peaceful',
        role: 'Ruler',
        kingdomId: k.id,
        traits: k.rulerTraits,
        thought: `Overseeing ${k.name} from the throne seat.`
      });
      if (ruler) {
        k.rulerId = ruler.id;
      }
    }
  }

  getByIsland(islandId) {
    return this.kingdomsById.get(islandId) || null;
  }

  update(dt, world) {
    this._recoverAccum += dt;
    if (this._recoverAccum >= 3.0) {
      this._recoverAccum = 0;
      this._updatePopulations();
      this._recoverBuildingsAndTax(world);
    }

    // Daily ruler Utility AI decisions
    if (world.sun.day > this._lastDayProcessed) {
      this._lastDayProcessed = world.sun.day;
      for (let i = 0; i < this.kingdoms.length; i++) {
        this._makeRulerDecision(this.kingdoms[i], world);
      }
    }
  }

  _updatePopulations() {
    for (const k of this.kingdoms) {
      k.population = 0;
      k.army = 0;
    }
    for (let i = 0; i < this.world.characters.length; i++) {
      const c = this.world.characters[i];
      const k = this.kingdomsById.get(c.homeIslandId);
      if (k) {
        k.population++;
        if (c.role === 'Guard') k.army++;
      }
    }
  }

  _recoverBuildingsAndTax(world) {
    for (const k of this.kingdoms) {
      // Gentle tax income scaled by morale & population
      k.treasury = Math.min(2500, k.treasury + Math.round((k.population * 0.14 * (0.5 + k.morale / 200))));

      // Slow building repair when not actively under heavy siege
      if (k.buildingsDamaged.length > 0 && k.security > 45) {
        const b = k.buildingsDamaged[0];
        b.hp += 14;
        if (b.hp >= 100) {
          k.buildingsDamaged.shift();
          k.morale = Math.min(100, k.morale + 3);
        }
      } else if (k.security < 80) {
        k.security = Math.min(100, k.security + 0.6);
      }

      // Smoke particles over damaged buildings
      for (let i = 0; i < k.buildingsDamaged.length; i++) {
        const b = k.buildingsDamaged[i];
        world.particles.emit(
          b.x + (Math.random() - 0.5) * 14,
          b.y - 8,
          (Math.random() - 0.5) * 8,
          -18 - Math.random() * 10,
          1.4,
          5,
          14,
          Math.random() < 0.25 ? '#f97316' : '#52525b',
          0.55,
          0
        );
      }
    }
  }

  _makeRulerDecision(k, world) {
    const ruler = world.charactersById.get(k.rulerId);
    const isl = world.islandsById.get(k.islandId);
    if (!isl) return;

    const actions = ['PostQuest', 'RaiseGuards', 'SendAid', 'SignPact', 'DeclareFestival', 'RequestHelp', 'RewardHeroes'];
    let bestAction = 'PostQuest';
    let bestScore = -1;

    for (const act of actions) {
      let base = 0.25;
      if (act === 'PostQuest') base = k.treasury >= 60 ? 0.65 + (100 - k.security) * 0.008 : 0.05;
      else if (act === 'RaiseGuards') base = k.treasury >= 80 && k.army < 10 ? 0.4 + (100 - k.security) * 0.01 : 0.05;
      else if (act === 'SendAid') base = k.treasury >= 120 ? 0.35 : 0.02;
      else if (act === 'SignPact') base = 0.45;
      else if (act === 'DeclareFestival') base = k.treasury >= 110 && k.morale < 75 ? 0.6 : 0.15;
      else if (act === 'RequestHelp') base = k.security < 40 && !k.isCouncil ? 1.85 : 0.04;
      else if (act === 'RewardHeroes') base = k.treasury >= 90 ? 0.42 : 0.05;

      let mult = 1;
      for (const tr of k.rulerTraits) {
        const w = RULER_TRAITS[tr]?.weights[act];
        if (w) mult *= w;
      }
      const score = base * mult + Math.random() * 0.18;
      if (score > bestScore) {
        bestScore = score;
        bestAction = act;
      }
    }

    const rName = ruler ? ruler.name : `${k.rulerTitle} of ${isl.name}`;
    let logMsg = '';

    switch (bestAction) {
      case 'PostQuest': {
        k.treasury = Math.max(0, k.treasury - 55);
        if (world.quests) {
          const q = world.quests.postRulerQuest(k, isl);
          logMsg = `${rName} funded a royal quest from ${k.name}'s treasury: "${q ? q.title : 'Border Patrol'}".`;
        } else {
          logMsg = `${rName} offered a royal bounty to protect ${isl.name}.`;
        }
        break;
      }
      case 'RaiseGuards': {
        k.treasury = Math.max(0, k.treasury - 75);
        k.security = Math.min(100, k.security + 8);
        const guard = world.addCharacterDirect({
          species: k.species,
          islandId: k.islandId,
          role: 'Guard',
          alignment: 'peaceful',
          thought: `Sworn into ${k.name}'s royal watch by ${rName}!`
        });
        k.army++;
        logMsg = `${rName} enlisted ${guard ? guard.name : 'a new watchman'} to bolster ${k.name}'s defenses.`;
        break;
      }
      case 'SendAid': {
        const needy = this.kingdoms.filter((o) => o.id !== k.id).sort((a, b) => a.security - b.security)[0];
        if (needy) {
          k.treasury = Math.max(0, k.treasury - 80);
          needy.treasury += 80;
          needy.morale = Math.min(100, needy.morale + 6);
          k.relations[needy.id] = Math.min(100, (k.relations[needy.id] || 40) + 12);
          needy.relations[k.id] = Math.min(100, (needy.relations[k.id] || 40) + 12);
          logMsg = `${rName} sent 80g of royal relief aid from ${isl.name} to ${needy.name}.`;
        }
        break;
      }
      case 'SignPact': {
        const partner = this.kingdoms.filter((o) => o.id !== k.id)[Math.floor(Math.random() * (this.kingdoms.length - 1))];
        if (partner) {
          k.relations[partner.id] = Math.min(100, (k.relations[partner.id] || 40) + 14);
          partner.relations[k.id] = Math.min(100, (partner.relations[k.id] || 40) + 14);
          k.treasury += 40;
          partner.treasury += 40;
          logMsg = `${rName} signed a trade & friendship pact between ${k.name} and ${partner.name}.`;
        }
        break;
      }
      case 'DeclareFestival': {
        k.treasury = Math.max(0, k.treasury - 95);
        k.morale = Math.min(100, k.morale + 16);
        if (k.islandId === 'concordia') world.triggerFestival();
        logMsg = `${rName} declared a joyful festival in ${isl.name}, raising morale to ${Math.round(k.morale)}%!`;
        break;
      }
      case 'RequestHelp': {
        const conc = this.kingdomsById.get('concordia');
        if (conc) {
          conc.relations[k.id] = Math.min(100, (conc.relations[k.id] || 50) + 8);
          k.security = Math.min(100, k.security + 6);
        }
        if (world.quests) world.quests.postRulerQuest(k, isl, 'DefendVillage');
        logMsg = `${rName} sent an urgent plea to Concordia for defense reinforcements in ${isl.name}!`;
        break;
      }
      case 'RewardHeroes': {
        k.treasury = Math.max(0, k.treasury - 65);
        k.reputation = Math.min(100, k.reputation + 5);
        k.morale = Math.min(100, k.morale + 6);
        const advs = world.characters.filter((c) => c.adv && (c.currentIslandId === k.islandId || c.isHero));
        const champ = advs[0];
        if (champ && champ.adv) {
          champ.adv.gold += 65;
          champ.adv.renown += 12;
        }
        logMsg = `${rName} honored ${champ ? champ.name : 'local defenders'} with 65g and royal acclaim in ${isl.name}.`;
        break;
      }
    }

    if (logMsg) {
      k.lastDecision = logMsg;
      if (ruler) {
        ruler.thought = logMsg;
        ruler.setIcon('crown', 3);
      }
      world.logEvent({
        type: 'trade',
        text: logMsg,
        charId: ruler ? ruler.id : null,
        islandId: k.islandId
      });
    }
  }

  blessKingdom(kingdomId) {
    const k = this.kingdomsById.get(kingdomId);
    if (!k) return;
    k.security = 100;
    k.morale = 100;
    k.treasury += 250;
    k.buildingsDamaged.length = 0;
    this.world.logEvent({
      type: 'festival',
      text: `Divine Blessing! ${k.name} flourishes with restored walls, full security, and overflowing treasury.`,
      islandId: k.islandId
    });
  }

  curseKingdom(kingdomId) {
    const k = this.kingdomsById.get(kingdomId);
    if (!k) return;
    k.security = Math.max(15, k.security - 35);
    k.morale = Math.max(15, k.morale - 30);
    const isl = this.world.islandsById.get(k.islandId);
    if (isl) {
      k.buildingsDamaged.push({ x: isl.x + 25, y: isl.y - 20, hp: 35, kind: 'curse' });
    }
    this.world.logEvent({
      type: 'incursion',
      text: `Dark Omen! ${k.name} trembles as morale and defenses plummet!`,
      islandId: k.islandId
    });
  }

  serialize() {
    return this.kingdoms.map((k) => ({
      id: k.id,
      treasury: k.treasury,
      security: k.security,
      morale: k.morale,
      reputation: k.reputation,
      relations: k.relations,
      buildingsDamaged: k.buildingsDamaged,
      lastDecision: k.lastDecision
    }));
  }

  deserialize(list) {
    if (!Array.isArray(list)) return;
    for (const saved of list) {
      const k = this.kingdomsById.get(saved.id);
      if (!k) continue;
      k.treasury = saved.treasury ?? k.treasury;
      k.security = saved.security ?? k.security;
      k.morale = saved.morale ?? k.morale;
      k.reputation = saved.reputation ?? k.reputation;
      if (saved.relations) k.relations = { ...saved.relations };
      if (Array.isArray(saved.buildingsDamaged)) k.buildingsDamaged = saved.buildingsDamaged;
      if (saved.lastDecision) k.lastDecision = saved.lastDecision;
    }
  }
}
