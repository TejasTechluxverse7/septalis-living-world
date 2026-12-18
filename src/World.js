// World simulation state: owns islands, characters, boats, spatial hash, particles, sun, and Chronicle

import { ISLANDS_DATA, MAX_POPULATION, SPECIES, WORLD_W, WORLD_H } from './data.js';
import { Island } from './Island.js';
import { SeaNetwork, Boat } from './Boat.js';
import { Character, generateName, pickTraits } from './CharacterAI.js';
import { SpatialHash } from './SpatialHash.js';
import { SunSystem } from './SunSystem.js';
import { ParticlePool } from './Particles.js';

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class World {
  constructor() {
    this.width = WORLD_W;
    this.height = WORLD_H;
    this.time = 0; // Total simulation seconds
    this.tickCount = 0;
    this.speed = 1; // 0 = paused, 1, 2, 5
    this.paused = false;

    this.sun = new SunSystem();
    this.particles = new ParticlePool(450);
    this.spatialHash = new SpatialHash(WORLD_W, WORLD_H, 60);

    this.islands = ISLANDS_DATA.map((cfg) => new Island(cfg));
    this.islandsById = new Map(this.islands.map((isl) => [isl.id, isl]));
    this.seaNetwork = new SeaNetwork(this.islandsById);

    this.characters = [];
    this.charactersById = new Map();
    this.boats = [];
    this.chronicle = []; // Capped at 100 entries backed by fixed ring pool
    this._chroniclePool = Array.from({ length: 100 }, () => ({
      id: '', day: 1, clock: '', phase: '', type: 'info', text: '', charId: null, islandId: null
    }));
    this._chronicleHead = 0;
    this.onChronicleUpdate = null;

    this.festivalTimer = 0;
    this._queryBuf = [];
    this._emitterAccum = 0;

    // Optional RPG/Story/Combat subsystems attached via attachSystems()
    this.kingdoms = null;
    this.guilds = null;
    this.quests = null;
    this.monsters = null;
    this.invasions = null;
    this.combat = null;
    this.story = null;
    this.hero = null;
    this.cameraFocus = { x: 3000, y: 2000 };
    this.viewBounds = { l: 2100, r: 3900, t: 1300, b: 2700 };
    this._tierAccum = 0.5;
    this.permadeath = false;
    this._sceneEventTimer = 14;
    this.lastSceneNotice = null;

    this._seedInitialPopulation();
    this._seedAmbientBoats();
    for (let i = 0; i < this.characters.length; i++) {
      this.spatialHash.insert(this.characters[i]);
    }
    this._recomputeCharacterTiers();

    this.logEvent({
      type: 'festival',
      text: 'The World of Septalis awakens beneath the morning sun. Nine island realms stir to life.',
      islandId: 'concordia'
    });
  }

  _seedInitialPopulation() {
    const rng = createRng(424242);
    const peacefulSpecies = ['Human', 'Elf', 'Demihuman', 'Fairy', 'Dwarf', 'Merfolk'];

    for (const isl of this.islands) {
      for (let i = 0; i < isl.initialPop; i++) {
        let spKey = isl.species;
        let alignment = 'peaceful';
        let reformed = false;

        if (isl.isSanctuary) {
          // Concordia houses an integrated mix of every peaceful species + rare settled Orc/Demon
          const roll = rng();
          if (roll < 0.08) spKey = 'Orc';
          else if (roll < 0.13) {
            spKey = 'Demon';
            reformed = true;
          } else {
            spKey = peacefulSpecies[Math.floor(rng() * peacefulSpecies.length)];
          }
        } else if (spKey === 'Demon') {
          if (rng() < SPECIES.Demon.reformedChance) {
            alignment = 'peaceful';
            reformed = true;
          } else {
            alignment = 'harmful';
          }
        } else if (spKey === 'Orc') {
          if (rng() < SPECIES.Orc.reformedChance) {
            reformed = true;
          }
        }

        const originId =
          isl.isSanctuary && spKey !== 'Human' && rng() < 0.7
            ? SPECIES[spKey].homeIsland
            : isl.id;

        const pt = isl.randomLandPoint(rng, 0.15, 0.76);
        const traits = pickTraits(spKey, alignment, rng);
        let role = 'Villager';
        if (alignment === 'peaceful') {
          if (traits.includes('aggressive') || ((spKey === 'Human' || spKey === 'Orc' || spKey === 'Dwarf') && rng() < 0.22)) {
            role = 'Guard';
          } else if (traits.includes('ambitious') && rng() < 0.35) {
            role = 'Trader';
          } else if (traits.includes('industrious') && rng() < 0.4) {
            role = 'Artisan';
          }
        }

        const char = new Character({
          name: generateName(spKey, rng),
          species: spKey,
          originIslandId: originId,
          homeIslandId: isl.id,
          x: pt.x,
          y: pt.y,
          alignment,
          reformed,
          role,
          traits,
          rng
        });

        char.currentIslandId = isl.id;
        char.commitUntil = rng() * 3;
        this.characters.push(char);
        this.charactersById.set(char.id, char);
      }
    }
  }

  _seedAmbientBoats() {
    // Launch a few initial merchant/passenger boats on sea routes so the ocean starts alive
    const starterRoutes = [
      ['valoria', 'concordia', 'merchant'],
      ['sylvanis', 'concordia', 'passenger'],
      ['coralcrest', 'concordia', 'merchant'],
      ['stonehammer', 'gromgar', 'merchant']
    ];
    for (const [a, b, kind] of starterRoutes) {
      const path = this.seaNetwork.findPath(a, b);
      if (path) {
        const boat = new Boat({ fromId: a, toId: b, path, kind, speed: 92 });
        // Advance boat partway along route
        boat.x = (path[0].x + path[1].x) * 0.5;
        boat.y = (path[0].y + path[1].y) * 0.5;
        this.boats.push(boat);
      }
    }
  }

  attachSystems(systems) {
    Object.assign(this, systems);
  }

  addCharacterDirect(opts) {
    if (this.characters.length >= MAX_POPULATION) return null;
    const isl = this.islandsById.get(opts.islandId) || this.islands[0];
    const rng = Math.random;
    const pt = opts.x !== undefined ? { x: opts.x, y: opts.y } : isl.randomLandPoint(rng, 0.12, 0.55);
    const c = new Character({
      name: opts.name || generateName(opts.species, rng),
      species: opts.species,
      originIslandId: opts.originIslandId || isl.id,
      homeIslandId: isl.id,
      x: pt.x,
      y: pt.y,
      alignment: opts.alignment || 'peaceful',
      reformed: Boolean(opts.reformed),
      role: opts.role || 'Villager',
      traits: opts.traits || pickTraits(opts.species, opts.alignment || 'peaceful', rng),
      rng
    });
    if (opts.modernOutfit) c.modernOutfit = opts.modernOutfit;
    if (opts.isHero) c.isHero = true;
    if (opts.kingdomId) c.kingdomId = opts.kingdomId;
    if (opts.guildId) c.guildId = opts.guildId;
    if (opts.thought) c.thought = opts.thought;
    this.characters.push(c);
    this.charactersById.set(c.id, c);
    return c;
  }

  spawnCharacter({ species, islandId, alignmentMode = 'default' }) {
    if (this.characters.length >= MAX_POPULATION) return null;
    const isl = this.islandsById.get(islandId) || this.islands[0];
    const rng = Math.random;
    const sp = SPECIES[species] || SPECIES.Human;

    let alignment = sp.defaultAlignment;
    let reformed = false;
    if (alignmentMode === 'peaceful') {
      alignment = 'peaceful';
      if (species === 'Demon' || species === 'Orc') reformed = true;
    } else if (alignmentMode === 'harmful') {
      alignment = 'harmful';
      reformed = false;
    } else if (species === 'Demon' && rng() < sp.reformedChance) {
      alignment = 'peaceful';
      reformed = true;
    }

    const pt = isl.randomLandPoint(rng, 0.15, 0.65);
    const traits = pickTraits(species, alignment, rng);
    const role = alignment === 'peaceful' && traits.includes('aggressive') ? 'Guard' : 'Villager';

    const char = new Character({
      name: generateName(species, rng),
      species,
      originIslandId: isl.id,
      homeIslandId: isl.id,
      x: pt.x,
      y: pt.y,
      alignment,
      reformed,
      role,
      traits,
      rng
    });
    char.thought = `Newly arrived on ${isl.name}! Taking in my surroundings.`;
    this.characters.push(char);
    this.charactersById.set(char.id, char);

    this.logEvent({
      type: 'spawn',
      text: `${char.name} (${char.species}${reformed ? ', Reformed' : ''}) appeared in ${isl.name}.`,
      charId: char.id,
      islandId: isl.id
    });
    return char;
  }

  triggerFestival() {
    this.festivalTimer = 42;
    const conc = this.islandsById.get('concordia');
    // Immediately rally Concordia residents toward the plaza
    for (const c of this.characters) {
      if (c.currentIslandId === 'concordia' && c.alignment === 'peaceful' && c.state !== 'Sailing') {
        c.commitUntil = 0; // Let them switch to Festival on next tick
      }
    }
    this.logEvent({
      type: 'festival',
      text: 'The Grand Harmony Festival has begun in Concordia! Lanterns and fireworks light the plaza!',
      islandId: 'concordia'
    });
    // Burst initial celebration fireworks
    this._emitFireworks(conc.x, conc.y);
  }

  triggerDemonIncursion() {
    const abyssal = this.islandsById.get('abyssal');
    const targets = ['coralcrest', 'gromgar', 'valoria', 'feybloom', 'concordia'];
    const destId = targets[Math.floor(Math.random() * targets.length)];
    const dest = this.islandsById.get(destId);

    const raiders = this.characters.filter(
      (c) => c.alignment === 'harmful' && c.currentIslandId === 'abyssal' && c.state !== 'Sailing'
    );
    // Pick up to 3 raiders (or spawn 2 if few on island)
    let squad = raiders.slice(0, 3);
    while (squad.length < 2 && this.characters.length < MAX_POPULATION) {
      const d = this.spawnCharacter({ species: 'Demon', islandId: 'abyssal', alignmentMode: 'harmful' });
      if (d) squad.push(d);
      else break;
    }

    const path = this.seaNetwork.findPath('abyssal', destId);
    if (path && squad.length > 0) {
      const boat = new Boat({
        fromId: 'abyssal',
        toId: destId,
        path,
        kind: 'abyssal',
        speed: 118
      });
      for (const d of squad) {
        d.state = 'Sailing';
        d.goal = 'Raid';
        d.goalLabel = `Raiding ${dest.name}`;
        d.travelTargetIslandId = destId;
        d.travelReason = 'raid';
        d.boat = boat;
        d.thought = `A dark warband sets sail from Abyssal Reach to strike ${dest.name}!`;
        boat.board(d);
      }
      this.boats.push(boat);
      this.logEvent({
        type: 'incursion',
        text: `Demon Incursion! ${squad.map((s) => s.name).join(' & ')} launched an obsidian skiff toward ${dest.name}!`,
        charId: squad[0].id,
        islandId: destId
      });
    }
  }

  requestBoatFor(character) {
    const fromId = character.currentIslandId;
    const toId = character.travelTargetIslandId;
    if (!fromId || !toId || fromId === toId) {
      character.state = 'Idle';
      character.travelTargetIslandId = null;
      return;
    }

    // Check if an already-departing boat near dock is heading to same destination
    const kind = character.travelReason === 'raid' || character.alignment === 'harmful' ? 'abyssal' : character.travelReason === 'trade' ? 'merchant' : 'passenger';
    for (let i = 0; i < this.boats.length; i++) {
      const b = this.boats[i];
      if (
        b.state === 'Sailing' &&
        b.fromId === fromId &&
        b.toId === toId &&
        b.kind === kind &&
        b.passengers.length < 4 &&
        Math.hypot(b.x - character.x, b.y - character.y) < 120
      ) {
        this._boardCharacter(character, b);
        return;
      }
    }

    // Spawn a boat on this sea path
    const path = this.seaNetwork.findPath(fromId, toId);
    if (!path) {
      character.state = 'Idle';
      character.travelTargetIslandId = null;
      return;
    }

    const boat = new Boat({
      fromId,
      toId,
      path,
      kind,
      speed: kind === 'abyssal' ? 112 : 95
    });
    this.boats.push(boat);
    this._boardCharacter(character, boat);
  }

  _boardCharacter(character, boat) {
    character.state = 'Sailing';
    character.boat = boat;
    character.waitingDock = null;
    character.waitBoatTimer = 0;
    boat.board(character);
  }

  resolveClash(defender, demon) {
    defender.confrontTarget = null;
    defender.state = 'Idle';
    defender.goal = 'Patrol';
    defender.commitUntil = this.time + 8;
    defender.setIcon('clash', 2.5);
    defender.thought = `I stood firm and drove ${demon.name} back to the shore!`;

    // Emit clash sparks
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * 55;
      this.particles.emit(demon.x, demon.y - 6, Math.cos(a) * spd, Math.sin(a) * spd, 0.55, 3, 0.5, '#fbbf24', 0.95, 1);
    }

    // Demon retreats back to Abyssal Reach
    demon.goal = 'Retreat';
    demon.goalLabel = 'Retreating to Abyssal Reach';
    demon.setIcon('alert', 3);
    demon._startSeaTrip(
      this,
      'abyssal',
      'retreat',
      `${defender.name} forced me back! Returning to Abyssal Reach to lick my wounds.`
    );

    const isl = this.islandsById.get(defender.currentIslandId);
    this.logEvent({
      type: 'incursion',
      text: `${defender.name} (${defender.species}) drove off Demon ${demon.name} at ${isl ? isl.name : 'the coast'}!`,
      charId: defender.id,
      islandId: defender.currentIslandId
    });
  }

  logEvent({ type, text, charId = null, islandId = null }) {
    const entry = this._chroniclePool[this._chronicleHead];
    this._chronicleHead = (this._chronicleHead + 1) % 100;
    entry.id = `${this.tickCount}-${this._chronicleHead}`;
    entry.day = this.sun.day;
    entry.clock = this.sun.formattedClock;
    entry.phase = this.sun.phaseName;
    entry.type = type;
    entry.text = text;
    entry.charId = charId;
    entry.islandId = islandId;

    // Shift in place without growing beyond 100 elements
    const lim = Math.min(99, this.chronicle.length);
    for (let i = lim; i > 0; i--) {
      this.chronicle[i] = this.chronicle[i - 1];
    }
    this.chronicle[0] = entry;
    if (this.onChronicleUpdate) {
      this.onChronicleUpdate(entry);
    }
  }

  _recomputeCharacterTiers() {
    const fx = this.cameraFocus.x;
    const fy = this.cameraFocus.y;
    const vb = this.viewBounds;
    const lv = this.perf?.qualityLevel ?? 4;
    const distScale = lv <= 1 ? 0.65 : lv === 2 ? 0.75 : 1.0;
    const t0Sq = (500 * distScale) ** 2;
    const t2Sq = (1650 * distScale) ** 2;
    const selId = this.selectedId;
    const folId = this.followId;

    for (let i = 0; i < this.characters.length; i++) {
      const c = this.characters[i];
      const prevTier = c.simTier;
      const isImportant = c.isPlayerControlled || c.isHero || c.inParty || c.isDemonKing || c.role === 'Ruler' || c.role === 'Guildmaster' || c.id === selId || c.id === folId;
      let nextTier = 3;
      if (isImportant) {
        nextTier = 0;
      } else {
        const dx = c.x - fx;
        const dy = c.y - fy;
        const d2 = dx * dx + dy * dy;
        if (d2 <= t0Sq) {
          nextTier = 0;
        } else if (c.x >= vb.l && c.x <= vb.r && c.y >= vb.t && c.y <= vb.b) {
          nextTier = 1;
        } else if (d2 <= t2Sq) {
          nextTier = 2;
        } else {
          nextTier = 3;
        }
      }
      // Seamless position projection when promoting out of abstract Tier 3
      if (prevTier === 3 && nextTier < 3) {
        const elapsed = Math.min(12, Math.max(0, this.time - (c._lastSimAt || this.time)));
        if (elapsed > 0.25) c.updateAbstract(elapsed, this);
      }
      c.simTier = nextTier;
    }
  }

  update(dt, skipLowTiers = false) {
    this.time += dt;
    this.tickCount++;
    this.sun.update(dt);

    if (this.festivalTimer > 0) {
      this.festivalTimer = Math.max(0, this.festivalTimer - dt);
      if (this.tickCount % 16 === 0) {
        const conc = this.islandsById.get('concordia');
        this._emitFireworks(conc.x + (Math.random() - 0.5) * 180, conc.y + (Math.random() - 0.5) * 120);
      }
    }

    // Recompute agent LOD Tiers 0..3 every 0.5 s
    this._tierAccum += dt;
    if (this._tierAccum >= 0.5) {
      this._tierAccum = 0;
      this._recomputeCharacterTiers();
    }

    // 1. Rebuild spatial hash for all landed agents (encounter logic remains gated to simTier <= 1)
    this.spatialHash.clear();
    for (let i = 0; i < this.characters.length; i++) {
      const c = this.characters[i];
      if (c.state !== 'Sailing') {
        this.spatialHash.insert(c);
      }
    }

    // 2. Update boats and disembark arrivals
    for (let i = this.boats.length - 1; i >= 0; i--) {
      const b = this.boats[i];
      b.update(dt, this);
      if (b.state === 'Arrived') {
        this._handleBoatArrival(b);
        this.boats.splice(i, 1);
      }
    }

    // 3. Staggered Tiered Character Updates:
    // Tier 0: 20 Hz move + 1.5s AI + encounters
    // Tier 1: 20 Hz move + 1.0s AI (10 Hz heavy state logic)
    // Tier 2: 10 Hz straight-line move + 3.0s AI, no encounters
    // Tier 3: Abstract formula update once every ~6s (id % 120 === tick % 120)
    const len = this.characters.length;
    const tick = this.tickCount;
    const isEvenTick = (tick & 1) === 0;
    const slot0 = tick % 30;
    const slot1 = tick % 20;
    const slot2 = tick % 60;
    const slot3 = tick % 120;
    const encounterSlot = tick % 6;

    for (let i = 0; i < len; i++) {
      const c = this.characters[i];
      const tier = c.simTier;

      if (tier === 0) {
        c.updateTick(dt, this);
        if (i % 30 === slot0) c.decide(this);
        if (i % 6 === encounterSlot && c.state !== 'Sailing') this._checkEncounters(c);
      } else if (tier === 1) {
        c.updateTick(dt, this);
        if (i % 20 === slot1) c.decide(this);
        if (i % 6 === encounterSlot && c.state !== 'Sailing') this._checkEncounters(c);
      } else if (tier === 2) {
        if (skipLowTiers) continue;
        if (isEvenTick) c.updateTick(dt * 2, this);
        if (i % 60 === slot2) c.decide(this);
      } else {
        if (skipLowTiers) continue;
        if (i % 120 === slot3) {
          c.updateAbstract(6.0, this);
        }
      }
    }

    // 4. Island ambient particle emitters & pooled particle update
    this._emitIslandParticles(dt);
    this.particles.update(dt);

    // 5. Optional RPG / Story / Invasion / Combat / QuestRunner subsystems (20 Hz)
    if (this.kingdoms) this.kingdoms.update(dt, this);
    if (this.quests) this.quests.update(dt, this);
    if (this.questRunner) this.questRunner.update(dt);
    if (this.guilds) this.guilds.update(dt, this);
    if (this.monsters) this.monsters.update(dt, this);
    if (this.invasions) this.invasions.update(dt, this);
    if (this.combat) this.combat.update(dt, this);
    if (this.hero) this.hero.update(dt, this);
    if (this.story) this.story.update(dt, this);

    this._updateLivingWorldScenes(dt);
  }

  _updateLivingWorldScenes(dt) {
    // 1. Proximity hero reactions & monster warning point-outs
    const hc = this.hero?.character;
    if (hc && hc.isPlayerControlled && this.tickCount % 12 === 0) {
      const nearM = this.monsters?.findNearestMonster(hc.x, hc.y, 170, hc.currentIslandId);
      const nearChars = this.spatialHash.query(hc.x, hc.y, 115, this._queryBuf);
      for (let i = 0; i < nearChars.length; i++) {
        const o = nearChars[i];
        if (o.id === hc.id || o.isPlayerControlled || o.alignment !== 'peaceful') continue;
        if (nearM && Math.hypot(o.x - nearM.x, o.y - nearM.y) < 160 && !o.encounterIcon) {
          o.facing = nearM.x >= o.x ? 1 : -1;
          o.setIcon('alert', 2.2);
          o.thought = `Look out, ${hc.name}! A ${nearM.name} is nearby!`;
        } else if (!o._heroGreeted && !o.isMoving) {
          o._heroGreeted = true;
          o.facing = hc.x >= o.x ? 1 : -1;
          o.animState = 'emote_wave';
          o.animTimer = 1.1;
          o.setIcon('chat', 2.0);
          o.thought = `Hail, ${hc.name}! May the sun of Septalis bless your journey.`;
          this.audio?.playSpatial('emote_wave', o.x, o.y, this, { gain: 0.4 });
        }
      }
    }

    // 2. Ambient Living World Micro-Scenes near the hero/camera every ~18s
    this._sceneEventTimer -= dt;
    if (this._sceneEventTimer <= 0) {
      this._sceneEventTimer = 18 + Math.random() * 10;
      const focus = hc?.isPlayerControlled ? hc : this.cameraFocus;
      const near = this.spatialHash.query(focus.x, focus.y, 260, this._queryBuf);
      let actor = null;
      let partner = null;
      for (let i = 0; i < near.length; i++) {
        const c = near[i];
        if (c.alignment === 'peaceful' && c.state !== 'Sailing' && !c.isPlayerControlled) {
          if (!actor) actor = c;
          else { partner = c; break; }
        }
      }
      if (!actor || !partner) return;

      const sceneIdx = Math.floor(Math.random() * 4);
      if (sceneIdx === 0) {
        // Street Performer song + crowd cheer
        actor.animState = 'emote_laugh'; actor.animTimer = 2.4; actor.setIcon('music', 3.0);
        actor.thought = 'Strumming a lively tavern ballad for passersby!';
        partner.animState = 'emote_cheer'; partner.animTimer = 2.0; partner.setIcon('heart', 2.5);
        this.audio?.playSpatial('emote_cheer', actor.x, actor.y, this, { gain: 0.55 });
      } else if (sceneIdx === 1) {
        // Comic Tavern Brawl (friendly scuffle with zero harm)
        actor.animState = 'attack1'; actor.animTimer = 1.2; actor.setIcon('clash', 2.0);
        partner.animState = 'guard'; partner.animTimer = 1.2; partner.setIcon('emote_laugh', 2.0);
        actor.thought = 'A good-humored sparring wager in the square!';
        this.audio?.playSpatial('sword_swing', actor.x, actor.y, this, { gain: 0.45 });
      } else if (sceneIdx === 2) {
        // Market Bargaining
        actor.animState = 'talk'; actor.animTimer = 2.4; actor.setIcon('trade', 2.6);
        partner.animState = 'emote_bow'; partner.animTimer = 1.6;
        actor.thought = 'Bargaining over fresh spices from Coralcrest!';
        this.audio?.playSpatial('coin', actor.x, actor.y, this, { gain: 0.45 });
      } else {
        // Town Guards / Adventurers sparring drill
        actor.animState = 'attack2'; actor.animTimer = 1.2;
        partner.animState = 'emote_bow'; partner.animTimer = 1.2;
        actor.thought = 'Practicing sword forms to stay sharp!';
        this.audio?.playSpatial('block', actor.x, actor.y, this, { gain: 0.45 });
      }
    }
  }

  _handleBoatArrival(boat) {
    const destIsl = this.islandsById.get(boat.toId);
    if (!destIsl) return;
    const lastWp = boat.path[boat.path.length - 1];
    const dock = (lastWp && lastWp.dock) || destIsl.docks[0];

    for (const c of boat.passengers) {
      c.boat = null;
      c.currentIslandId = destIsl.id;
      c.x = dock.landX + (Math.random() - 0.5) * 14;
      c.y = dock.landY + (Math.random() - 0.5) * 14;
      c.prevX = c.x;
      c.prevY = c.y;
      c.state = 'Idle';

      const reason = c.travelReason;
      c.travelReason = null;
      c.travelTargetIslandId = null;

      if (c.isPlayerControlled) {
        c.goal = 'Explore';
        c.goalLabel = `Arrived at ${destIsl.name}`;
        c.thought = `Disembarked onto the harbor of ${destIsl.name}.`;
        continue;
      }

      if (reason === 'quest' && c.adv && c.adv.activeQuestId) {
        c.stayAwayUntil = this.time + 120;
        c.goal = 'TravelToQuest';
        c.commitUntil = this.time;
        c.thought = `Landed at ${destIsl.name}! Heading straight for our quest objective.`;
        continue;
      }

      if (reason === 'migrate' && destIsl.id === 'concordia') {
        const settleChance =
          0.32 +
          (c.hasTrait('ambitious') ? 0.16 : 0) +
          (c.hasTrait('curious') ? 0.1 : 0) +
          (c.reformed ? 0.3 : 0);

        if (Math.random() < settleChance) {
          const oldHome = this.islandsById.get(c.homeIslandId)?.name || c.homeIslandId;
          c.homeIslandId = 'concordia';
          c.migrationDesire = 0;
          c.thought = `Concordia feels like home! I've decided to settle permanently here.`;
          c._enterGoal(this, destIsl, 'Socialize', 'plaza', 10, 'heart', c.thought, 'Settling in Concordia');
          this.logEvent({
            type: 'migration',
            text: `${c.name} (${c.species}${c.reformed ? ', Reformed' : ''}) migrated from ${oldHome} and settled permanently in Concordia!`,
            charId: c.id,
            islandId: 'concordia'
          });
          continue;
        } else {
          // Visiting / trading
          c.stayAwayUntil = this.time + 90 + Math.random() * 80;
          c.thought = `Arrived safely at Concordia's harbor! Excited to visit the plaza markets.`;
          c._enterGoal(this, destIsl, 'Trade', 'plaza', 11, 'trade', c.thought, 'Visiting Concordia Market');
          this.logEvent({
            type: 'trade',
            text: `${c.name} (${c.species}) sailed from ${this.islandsById.get(boat.fromId)?.name} to Concordia to trade.`,
            charId: c.id,
            islandId: 'concordia'
          });
          continue;
        }
      }

      if (reason === 'trade') {
        c.stayAwayUntil = this.time + 75 + Math.random() * 65;
        c.thought = `Made landfall at ${destIsl.name}! Heading toward the market to trade.`;
        c._enterGoal(this, destIsl, 'Trade', 'work', 10, 'trade', c.thought, `Trading at ${destIsl.name}`);
        this.logEvent({
          type: 'trade',
          text: `${c.name} (${c.species}) sailed from ${this.islandsById.get(boat.fromId)?.name} to ${destIsl.name} to trade.`,
          charId: c.id,
          islandId: destIsl.id
        });
      } else if (reason === 'raid') {
        c.stayAwayUntil = this.time + 55;
        c.thought = `Stepped ashore on ${destIsl.name}! Seeking havoc before dawn breaks!`;
        c._enterGoal(this, destIsl, 'Patrol', 'plaza', 14, 'alert', c.thought, `Raiding ${destIsl.name}`);
        this.logEvent({
          type: 'incursion',
          text: `Demon ${c.name} landed on the shores of ${destIsl.name}!`,
          charId: c.id,
          islandId: destIsl.id
        });
      } else if (reason === 'retreat') {
        c.thought = `Back within the dark sanctuary of Abyssal Reach.`;
        c._enterGoal(this, destIsl, 'Rest', 'homes', 12, null, c.thought, 'Recovering in Abyssal Reach');
      } else {
        c.thought = `Glad to set foot back home on ${destIsl.name}.`;
        c._enterGoal(this, destIsl, 'Wander', 'plaza', 7, null, c.thought, `Home in ${destIsl.name}`);
      }
    }
  }

  _checkEncounters(c) {
    const queryRadius = c.alignment === 'peaceful' ? 140 : 60;
    const neighbors = this.spatialHash.query(c.x, c.y, queryRadius, this._queryBuf);

    for (let i = 0; i < neighbors.length; i++) {
      const other = neighbors[i];
      if (other.id === c.id || other.currentIslandId !== c.currentIslandId) continue;

      const d2 = (other.x - c.x) ** 2 + (other.y - c.y) ** 2;

      // Peaceful meets Harmful Demon
      if (c.alignment === 'peaceful' && other.alignment === 'harmful' && other.goal !== 'Retreat') {
        if (c.role === 'Guard' || c.hasTrait('aggressive')) {
          if (d2 < 145 * 145 && c.goal !== 'Confront') {
            c.triggerConfront(other, this);
            return;
          }
        } else if (d2 < 120 * 120 && c.state !== 'Fleeing') {
          c.triggerFlee(other, this);
          return;
        }
      }

      // Peaceful meets Peaceful chat/friendship
      if (c.alignment === 'peaceful' && other.alignment === 'peaceful' && d2 < 36 * 36) {
        const last = c.lastMet.get(other.id) || -999;
        if (this.time - last < 28) continue;
        if (c.state === 'Fleeing' || other.state === 'Fleeing') continue;

        c.lastMet.set(other.id, this.time);
        other.lastMet.set(c.id, this.time);

        const isFriend = c.friends.has(other.id);
        const shyPenalty = c.hasTrait('shy') || other.hasTrait('shy') ? 0.45 : 1;
        if (Math.random() > 0.72 * shyPenalty && !isFriend) continue;

        c.needs.social = Math.min(1, c.needs.social + 0.14);
        other.needs.social = Math.min(1, other.needs.social + 0.14);

        if (isFriend) {
          c.setIcon('heart', 2.4);
          other.setIcon('heart', 2.4);
          if (c.goal === 'Socialize' || c.goal === 'Wander') {
            c.thought = `Ran into my friend ${other.name} (${other.species})! Always wonderful to catch up.`;
          }
        } else {
          c.setIcon('chat', 2.2);
          other.setIcon('chat', 2.2);
          const bondChance = c.species !== other.species && this.islandsById.get(c.currentIslandId)?.isSanctuary ? 0.42 : 0.25;
          if (Math.random() < bondChance) {
            c.friends.add(other.id);
            other.friends.add(c.id);
            c.setIcon('heart', 2.8);
            other.setIcon('heart', 2.8);
            c.thought = `Met ${other.name} (${other.species}) and struck up a genuine friendship!`;
            const shouldLog =
              (c.species !== other.species && c.friends.size <= 3 && Math.random() < 0.12) ||
              Math.random() < 0.025;
            if (shouldLog) {
              this.logEvent({
                type: 'friendship',
                text: `${c.name} (${c.species}) and ${other.name} (${other.species}) became friends in ${this.islandsById.get(c.currentIslandId)?.name}!`,
                charId: c.id,
                islandId: c.currentIslandId
              });
            }
          } else {
            c.thought = `Exchanged friendly words with ${other.name} (${other.species}).`;
          }
        }
        break;
      }
    }
  }

  _emitIslandParticles(dt) {
    this._emitterAccum += dt;
    if (this._emitterAccum < 0.18) return;
    this._emitterAccum = 0;

    const isNight = this.sun.nightStrength > 0.35;
    const vb = this.viewBounds;
    const lv = this.perf?.qualityLevel ?? 4;
    if (lv <= 1 && this.particles.activeCount > 150) return;
    if (lv <= 3 && this.particles.activeCount > 300) return;
    for (let i = 0; i < this.islands.length; i++) {
      const isl = this.islands[i];
      if (vb && (isl.x + isl.radius + 200 < vb.l || isl.x - isl.radius - 200 > vb.r || isl.y + isl.radius + 200 < vb.t || isl.y - isl.radius - 200 > vb.b)) {
        continue;
      }
      for (let j = 0; j < isl.emitters.length; j++) {
        const em = isl.emitters[j];
        if (em.type === 'volcanoSmoke') {
          this.particles.emit(
            em.x + (Math.random() - 0.5) * 18,
            em.y - 10,
            (Math.random() - 0.5) * 10,
            -18 - Math.random() * 14,
            2.6,
            6,
            18,
            Math.random() < 0.25 ? '#ea580c' : '#3f3f46',
            0.52,
            0
          );
        } else if (em.type === 'forgeSmoke') {
          this.particles.emit(
            em.x + (Math.random() - 0.5) * 6,
            em.y - 24,
            4 + Math.random() * 6,
            -16 - Math.random() * 10,
            2.2,
            4,
            13,
            '#94a3b8',
            0.45,
            0
          );
        } else if (em.type === 'sparkle') {
          const rad = 140 * Math.random();
          const ang = Math.random() * Math.PI * 2;
          this.particles.emit(
            em.x + Math.cos(ang) * rad,
            em.y + Math.sin(ang) * rad,
            (Math.random() - 0.5) * 8,
            -6 - Math.random() * 8,
            1.6,
            2.5,
            0.5,
            Math.random() < 0.5 ? '#f472b6' : '#5eead4',
            isNight ? 0.95 : 0.65,
            1
          );
        } else if (em.type === 'ember') {
          this.particles.emit(
            em.x + (Math.random() - 0.5) * 12,
            em.y - 6,
            (Math.random() - 0.5) * 10,
            -22 - Math.random() * 12,
            1.1,
            2.5,
            0.5,
            '#fb923c',
            0.85,
            1
          );
        } else if (em.type === 'mist') {
          this.particles.emit(
            em.x + (Math.random() - 0.5) * 18,
            em.y,
            (Math.random() - 0.5) * 12,
            6 + Math.random() * 8,
            1.0,
            3,
            8,
            '#e0f2fe',
            0.5,
            0
          );
        } else if (em.type === 'firefly' && isNight) {
          const rad = 160 * Math.random();
          const ang = Math.random() * Math.PI * 2;
          this.particles.emit(
            em.x + Math.cos(ang) * rad,
            em.y + Math.sin(ang) * rad,
            (Math.random() - 0.5) * 12,
            (Math.random() - 0.5) * 12,
            1.9,
            2.2,
            0.4,
            '#fde047',
            0.85,
            1
          );
        }
      }
    }
  }

  _emitFireworks(wx, wy) {
    const colors = ['#f43f5e', '#f59e0b', '#38bdf8', '#a855f7', '#34d399'];
    const col = colors[Math.floor(Math.random() * colors.length)];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + Math.random() * 0.2;
      const spd = 25 + Math.random() * 45;
      this.particles.emit(wx, wy - 40, Math.cos(a) * spd, Math.sin(a) * spd, 1.3, 3.5, 0.4, col, 0.95, 1);
    }
  }
}
