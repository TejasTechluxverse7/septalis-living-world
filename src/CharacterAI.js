// Autonomous Character entity, Utility AI scoring, State Machine, and Thought Bubble generator

import { SPECIES, TRAITS, TRAIT_KEYS } from './data.js';

let nextCharId = 1;
const _ptScratch = { x: 0, y: 0 };

const MOOD_LABELS = {
  Frightened: 'Frightened',
  Fierce: 'Fierce',
  Exhausted: 'Exhausted',
  Tired: 'Tired',
  Lonely: 'Lonely',
  Restless: 'Restless',
  Joyful: 'Joyful',
  Inspired: 'Inspired',
  Content: 'Content'
};

export function generateName(speciesKey, rng) {
  const sp = SPECIES[speciesKey];
  const a = sp.syllablesA[Math.floor(rng() * sp.syllablesA.length)];
  const b = sp.syllablesB[Math.floor(rng() * sp.syllablesB.length)];
  return a + b;
}

export function pickTraits(speciesKey, alignment, rng) {
  const pool = TRAIT_KEYS.filter((t) => {
    if (alignment === 'peaceful' && speciesKey !== 'Orc' && t === 'aggressive') return rng() < 0.15;
    if (alignment === 'harmful' && t === 'peaceful') return false;
    return true;
  });
  const count = rng() < 0.5 ? 2 : 3;
  const chosen = [];
  let safety = 0;
  while (chosen.length < count && safety < 24) {
    safety++;
    const candidate = pool[Math.floor(rng() * pool.length)];
    if (chosen.includes(candidate)) continue;
    // Avoid direct contradictions
    if (candidate === 'peaceful' && chosen.includes('aggressive')) continue;
    if (candidate === 'aggressive' && chosen.includes('peaceful')) continue;
    if (candidate === 'shy' && chosen.includes('cheerful')) continue;
    if (candidate === 'cheerful' && chosen.includes('shy')) continue;
    chosen.push(candidate);
  }
  return chosen.length ? chosen : ['curious', 'peaceful'];
}

export class Character {
  constructor({
    name,
    species,
    originIslandId,
    homeIslandId,
    x,
    y,
    alignment,
    reformed = false,
    role = 'Villager',
    traits,
    rng
  }) {
    this.id = nextCharId++;
    this.name = name;
    this.species = species;
    this.originIslandId = originIslandId;
    this.homeIslandId = homeIslandId;
    this.currentIslandId = homeIslandId;

    this.alignment = alignment; // 'peaceful' | 'harmful'
    this.reformed = reformed;
    this.role = role;
    this.traits = traits;
    this.variant = Math.floor(rng() * 3);
    this.sizeScale = 0.93 + rng() * 0.14;

    this.x = x;
    this.y = y;
    this.prevX = x;
    this.prevY = y;
    this.targetX = x;
    this.targetY = y;
    this.facing = 1; // 1 = right, -1 = left
    this.walkPhase = rng() * 10;

    // Satisfaction needs in [0, 1] (0 = urgent need, 1 = satisfied)
    this.needs = {
      energy: 0.55 + rng() * 0.4,
      social: 0.45 + rng() * 0.45,
      curiosity: 0.45 + rng() * 0.45,
      purpose: 0.45 + rng() * 0.45,
      hunger: 0.55 + rng() * 0.4
    };

    this.mood = 'Content';
    this.goal = 'Wander'; // High-level action
    this.goalLabel = 'Strolling around';
    this.state = 'Idle'; // Idle | Walking | Doing | WaitingForBoat | Sailing | Fleeing
    this.thought = `Taking in the island breeze, deciding what to do next.`;

    this.commitUntil = 0;
    this.actionTimer = 0;
    this.waitBoatTimer = 0;
    this.stayAwayUntil = 0; // For temporary trade visits away from home

    // Travel state
    this.travelTargetIslandId = null;
    this.travelReason = null; // 'trade' | 'migrate' | 'return' | 'raid' | 'retreat'
    this.waitingDock = null;
    this.boat = null;

    // Social & Encounter memory
    this.friends = new Set();
    this.lastMet = new Map(); // charId -> worldTime
    this.encounterIcon = null; // 'chat' | 'heart' | 'trade' | 'alert' | 'clash' | 'music'
    this.encounterIconTimer = 0;
    this.fleeTimer = 0;
    this.confrontTarget = null;
    this.socialTarget = null;

    this.migrationDesire = 0;
    this.isMoving = false;

    // Additive Story / Guild / Combat / Player Mode fields
    this.adv = null;
    this.kingdomId = null;
    this.guildId = null;
    this.modernOutfit = null;
    this.isHero = false;
    this.isPlayerControlled = false;
    this.knockedOutTimer = 0;
    this.hidingTimer = 0;
    this.resonanceTimer = 0;
    this.hitFlash = 0;
    this.animState = 'idle';
    this.animTimer = 0;
    this._heroGreeted = false;
    this._workFxTimer = 0;
    this.bonds = new Map();
    this.simTier = 0;
    this._lastSimAt = 0;
    this._tierDecisionAccum = rng() * 1.5;
  }

  get baseSpeed() {
    const sp = SPECIES[this.species];
    let s = sp ? sp.speed : 44;
    if (this.state === 'Fleeing') s *= 1.48;
    if (this.goal === 'Confront') s *= 1.32;
    if (this.traits.includes('wanderer')) s *= 1.08;
    return s;
  }

  hasTrait(t) {
    return this.traits.includes(t);
  }

  setIcon(icon, duration = 2.5) {
    this.encounterIcon = icon;
    this.encounterIconTimer = duration;
  }

  // Update needs passively every tick
  updateNeeds(dt, sun) {
    const speedFactor = this.state === 'Doing' ? 1 : 0.75;
    // Energy drains slowly while awake, restores while resting
    if (this.goal === 'Rest' && this.state === 'Doing') {
      this.needs.energy = Math.min(1, this.needs.energy + dt * 0.055);
    } else {
      const drain = this.alignment === 'harmful' && !sun.isNight ? 0.002 : 0.0052;
      this.needs.energy = Math.max(0, this.needs.energy - dt * drain * speedFactor);
    }

    if (this.goal === 'Eat' && this.state === 'Doing') {
      this.needs.hunger = Math.min(1, this.needs.hunger + dt * 0.085);
    } else {
      this.needs.hunger = Math.max(0, this.needs.hunger - dt * 0.0042);
    }

    if ((this.goal === 'Socialize' || this.goal === 'Festival') && this.state === 'Doing') {
      this.needs.social = Math.min(1, this.needs.social + dt * 0.065);
    } else {
      const socialDrain = this.hasTrait('shy') ? 0.0022 : 0.005;
      this.needs.social = Math.max(0, this.needs.social - dt * socialDrain);
    }

    if ((this.goal === 'Explore' || this.goal === 'Migrate' || this.state === 'Sailing') && (this.state === 'Doing' || this.state === 'Sailing')) {
      this.needs.curiosity = Math.min(1, this.needs.curiosity + dt * 0.05);
    } else {
      const curDrain = this.hasTrait('curious') ? 0.0068 : 0.0038;
      this.needs.curiosity = Math.max(0, this.needs.curiosity - dt * curDrain);
    }

    if ((this.goal === 'Work' || this.goal === 'Trade' || this.goal === 'Patrol' || this.goal === 'Raid') && this.state === 'Doing') {
      this.needs.purpose = Math.min(1, this.needs.purpose + dt * 0.055);
    } else {
      const purDrain = this.hasTrait('industrious') ? 0.0065 : 0.004;
      this.needs.purpose = Math.max(0, this.needs.purpose - dt * purDrain);
    }

    // Build migration desire when outside Concordia
    if (this.alignment === 'peaceful' && this.homeIslandId !== 'concordia') {
      const amb = this.hasTrait('ambitious') || this.hasTrait('curious') || this.hasTrait('wanderer') ? 1.4 : 0.75;
      const refBoost = this.reformed ? 1.8 : 1;
      this.migrationDesire = Math.min(
        1,
        this.migrationDesire + dt * 0.0012 * amb * refBoost * (1.2 - this.needs.curiosity * 0.5)
      );
    } else {
      this.migrationDesire = Math.max(0, this.migrationDesire - dt * 0.01);
    }

    this._refreshMood();
  }

  _refreshMood() {
    if (this.state === 'Fleeing' || this.fleeTimer > 0) {
      this.mood = MOOD_LABELS.Frightened;
      return;
    }
    if (this.goal === 'Raid' || this.goal === 'Confront') {
      this.mood = MOOD_LABELS.Fierce;
      return;
    }
    if (this.needs.energy < 0.2) {
      this.mood = MOOD_LABELS.Exhausted;
      return;
    }
    if (this.needs.energy < 0.35) {
      this.mood = MOOD_LABELS.Tired;
      return;
    }
    if (this.needs.social < 0.28 && !this.hasTrait('shy')) {
      this.mood = MOOD_LABELS.Lonely;
      return;
    }
    if (this.needs.curiosity < 0.28) {
      this.mood = MOOD_LABELS.Restless;
      return;
    }
    const avg =
      (this.needs.energy + this.needs.social + this.needs.curiosity + this.needs.purpose + this.needs.hunger) / 5;
    if (this.goal === 'Festival' || avg > 0.82) {
      this.mood = MOOD_LABELS.Joyful;
    } else if (avg > 0.65 && (this.goal === 'Explore' || this.goal === 'Trade' || this.goal === 'Migrate')) {
      this.mood = MOOD_LABELS.Inspired;
    } else {
      this.mood = MOOD_LABELS.Content;
    }
  }

  // Staggered Utility AI decision step
  decide(world) {
    if (this.isPlayerControlled) return;
    if (this.knockedOutTimer > 0 || this.hidingTimer > 0) return;
    if (this.state === 'Sailing' || this.state === 'WaitingForBoat') return;
    if (this.state === 'Fleeing' || this.fleeTimer > 0) return;
    if (this.goal === 'Confront' && this.confrontTarget) return;
    if (this.goal === 'Retreat') return;
    if (world.time < this.commitUntil) return;

    // Adventurer Guild/Party/Quest Utility AI hook
    if (this.role === 'Adventurer' && world.guilds && world.guilds.decideAdventurer(this, world)) {
      return;
    }

    const sun = world.sun;
    const isl = world.islandsById.get(this.currentIslandId);
    if (!isl) return;

    // Return home if visiting abroad past stayAwayUntil
    if (
      this.currentIslandId !== this.homeIslandId &&
      world.time > this.stayAwayUntil &&
      this.alignment === 'peaceful'
    ) {
      this._startSeaTrip(world, this.homeIslandId, 'return', `My visit to ${isl.name} was memorable, so I'm heading back home.`);
      return;
    }

    // Concordia Festival pull for residents or nearby visitors
    if (world.festivalTimer > 0 && this.alignment === 'peaceful') {
      if (this.currentIslandId === 'concordia') {
        this._enterGoal(world, isl, 'Festival', 'plaza', 12, 'music',
          'Music and fireworks fill Concordia Plaza! I must join the Grand Harmony Festival!');
        return;
      } else if (Math.random() < 0.22 && this.needs.energy > 0.4) {
        this._startSeaTrip(world, 'concordia', 'trade',
          'Word has spread of a grand festival in Concordia—I must sail there at once!');
        return;
      }
    }

    const candidates = ['Rest', 'Work', 'Socialize', 'Explore', 'Eat', 'Wander'];
    if (this.alignment === 'peaceful') {
      if (this.role === 'Guard' || this.hasTrait('aggressive')) candidates.push('Patrol');
      if (this.needs.energy > 0.45 && this.needs.hunger > 0.35) {
        candidates.push('Trade');
        if (this.homeIslandId !== 'concordia' && this.currentIslandId === this.homeIslandId) {
          candidates.push('Migrate');
        }
      }
    } else {
      // Harmful Demon actions
      candidates.push('Patrol');
      if (this.currentIslandId === 'abyssal' && this.needs.energy > 0.45) {
        candidates.push('Raid');
      } else if (this.currentIslandId !== 'abyssal') {
        // Raiders want to prowl or head back when dawn approaches or raid finishes
        if (sun.daylight > 0.65 || world.time > this.stayAwayUntil) {
          this._startSeaTrip(world, 'abyssal', 'retreat',
            sun.daylight > 0.65
              ? 'The rising sun weakens me—retreating across the waves to Abyssal Reach.'
              : 'My raid is complete—sailing back to Abyssal Reach with spoils.');
          return;
        }
      }
    }

    let bestAction = 'Wander';
    let bestScore = -1;
    let bestReason = '';

    for (let i = 0; i < candidates.length; i++) {
      const action = candidates[i];
      const { score, reason } = this._scoreAction(action, sun, isl, world);
      if (score > bestScore) {
        bestScore = score;
        bestAction = action;
        bestReason = reason;
      }
    }

    this._executeChosenAction(bestAction, bestReason, world, isl);
  }

  _scoreAction(action, sun, isl, world) {
    const n = this.needs;
    const isDemon = this.alignment === 'harmful';
    let base = 0.2;
    let timeW = 1.0;
    let traitW = 1.0;
    let reason = 'need';

    switch (action) {
      case 'Rest': {
        base = (1 - n.energy) * 1.35;
        if (isDemon) {
          timeW = sun.daylight > 0.5 ? 1.75 : 0.4; // Demons rest in daylight
          reason = sun.daylight > 0.5 ? 'sunlight' : 'tired';
        } else {
          timeW = sun.isNight ? 2.15 : sun.isDawnOrDusk && n.energy < 0.5 ? 1.3 : 0.55;
          reason = sun.isNight ? 'nightfall' : 'tired';
        }
        break;
      }
      case 'Eat': {
        base = (1 - n.hunger) * 1.3;
        timeW = sun.t > 0.28 && sun.t < 0.78 ? 1.1 : 0.8;
        reason = 'hunger';
        break;
      }
      case 'Work': {
        base = (1 - n.purpose) * 0.95 + 0.22;
        if (isDemon) {
          timeW = sun.isNight ? 1.35 : 0.75;
        } else {
          timeW = sun.daylight > 0.45 ? 1.45 : 0.35;
        }
        reason = this.hasTrait('industrious') ? 'trait_industrious' : 'daylight_work';
        break;
      }
      case 'Socialize': {
        base = (1 - n.social) * 1.1 + 0.14;
        timeW = isDemon ? 0.5 : sun.daylight > 0.3 ? 1.3 : 0.5;
        if (isl.isSanctuary) base *= 1.25;
        reason = this.hasTrait('cheerful') ? 'trait_cheerful' : 'lonely';
        break;
      }
      case 'Explore': {
        base = (1 - n.curiosity) * 1.1 + 0.15;
        timeW = isDemon ? 1.1 : sun.daylight > 0.3 ? 1.2 : 0.45;
        reason = this.hasTrait('curious') || this.hasTrait('wanderer') ? 'trait_curious' : 'restless';
        break;
      }
      case 'Patrol': {
        base = this.role === 'Guard' ? 0.65 : 0.42;
        timeW = isDemon ? (sun.isNight ? 1.65 : 0.65) : 1.05;
        reason = isDemon ? 'abyssal_prowl' : 'guard_duty';
        break;
      }
      case 'Trade': {
        base = (1 - n.purpose) * 0.55 + (1 - n.social) * 0.25;
        if (this.role === 'Trader') base += 0.25;
        // Less likely if already at Concordia unless visiting another isle
        if (this.currentIslandId === 'concordia') base *= 0.45;
        timeW = sun.daylight > 0.45 && sun.t < 0.72 ? 1.2 : 0.15;
        if (world.boats.length > 26) base *= 0.3; // Prevent ocean congestion
        reason = 'trade';
        break;
      }
      case 'Migrate': {
        base = this.migrationDesire * 0.85;
        if (this.reformed) base += 0.3;
        if (this.migrationDesire < 0.68 && !this.reformed) base *= 0.1;
        // Keep outer villages lively once Concordia is bustling
        let concCount = 0;
        for (let k = 0; k < world.characters.length; k++) {
          if (world.characters[k].homeIslandId === 'concordia') concCount++;
        }
        if (concCount > world.characters.length * 0.38) base *= 0.2;
        timeW = sun.daylight > 0.4 ? 1.0 : 0.1;
        if (world.boats.length > 22) base *= 0.25;
        reason = this.reformed ? 'reformed_dream' : 'concordia_dream';
        break;
      }
      case 'Raid': {
        base = isDemon ? 0.58 + (this.hasTrait('aggressive') ? 0.32 : 0) : 0;
        timeW = sun.isNight ? 2.1 : 0.08;
        if (world.boats.length > 26) base *= 0.25;
        reason = 'night_raid';
        break;
      }
      case 'Wander':
      default: {
        base = 0.26;
        timeW = 1.0;
        reason = 'wander';
        break;
      }
    }

    for (let i = 0; i < this.traits.length; i++) {
      const tr = TRAITS[this.traits[i]];
      if (tr && tr.multipliers[action]) {
        traitW *= tr.multipliers[action];
      }
    }

    const noise = Math.random() * 0.1;
    return { score: base * timeW * traitW + noise, reason };
  }

  _executeChosenAction(action, reason, world, isl) {
    const sp = SPECIES[this.species];
    if (action === 'Trade') {
      const destId =
        this.currentIslandId === 'concordia'
          ? ['valoria', 'sylvanis', 'feybloom', 'stonehammer', 'coralcrest', 'wildwood'][Math.floor(Math.random() * 6)]
          : 'concordia';
      if (destId !== this.currentIslandId) {
        const destName = world.islandsById.get(destId).name;
        this._startSeaTrip(
          world,
          destId,
          'trade',
          `Sailing from ${isl.name} to ${destName} to trade goods and hear news from afar.`
        );
        return;
      }
    }

    if (action === 'Migrate') {
      const msg = this.reformed
        ? `Though born on ${isl.name}, my reformed heart seeks peace—I'm sailing to Concordia!`
        : `Curiosity and ambition call me onward; I'm boarding a ship to Concordia!`;
      this._startSeaTrip(world, 'concordia', 'migrate', msg);
      return;
    }

    if (action === 'Raid') {
      const targets = ['coralcrest', 'gromgar', 'valoria', 'feybloom', 'concordia'];
      const destId = targets[Math.floor(Math.random() * targets.length)];
      const destName = world.islandsById.get(destId).name;
      this._startSeaTrip(
        world,
        destId,
        'raid',
        `Darkness empowers Abyssal Reach! Launching a black skiff to raid ${destName}!`
      );
      return;
    }

    // Local island activities
    let poiCat = 'explore';
    let dur = 7 + Math.random() * 8;
    let icon = null;
    let label = 'Exploring';
    let thought = '';

    switch (action) {
      case 'Rest':
        poiCat = 'homes';
        dur = 10 + Math.random() * 9;
        label = 'Resting at home';
        thought =
          reason === 'nightfall'
            ? `Night has fallen across ${isl.name} and my energy is fading, so I'm returning home to sleep.`
            : reason === 'sunlight'
            ? `The daylight sun is too harsh—retreating into the obsidian shadows of ${isl.name}.`
            : `My limbs ache from today's efforts; time to rest and recover energy.`;
        break;
      case 'Eat':
        poiCat = Math.random() < 0.5 ? 'homes' : 'plaza';
        dur = 6 + Math.random() * 5;
        label = 'Having a meal';
        thought = `My stomach is rumbling—stopping for a warm meal in ${isl.name}.`;
        break;
      case 'Work': {
        poiCat = 'work';
        dur = 9 + Math.random() * 9;
        const acts = this.reformed && sp.reformedActivities ? sp.reformedActivities : sp.activities;
        const actText = acts[Math.floor(Math.random() * acts.length)];
        label = actText.charAt(0).toUpperCase() + actText.slice(1);
        thought =
          reason === 'trait_industrious'
            ? `My industrious drive keeps me busy—I'm ${actText} while the timing is right.`
            : `I feel a strong sense of purpose today, so I'll spend time ${actText}.`;
        break;
      }
      case 'Socialize':
        poiCat = 'plaza';
        dur = 7 + Math.random() * 6;
        icon = 'chat';
        label = 'Socializing';
        thought =
          reason === 'trait_cheerful'
            ? `Feeling cheerful and eager for company—heading to the ${isl.name} gathering square!`
            : `I've been feeling a bit lonely; going to find friendly faces in ${isl.name}.`;
        break;
      case 'Patrol':
        poiCat = 'explore';
        dur = 9 + Math.random() * 7;
        label = this.alignment === 'harmful' ? 'Prowling perimeter' : 'Patrolling shore';
        thought =
          this.alignment === 'harmful'
            ? `Shadowing the jagged ridges of ${isl.name}, watching for trespassers.`
            : `Keeping watch along the coastline of ${isl.name} to protect our neighbors.`;
        break;
      case 'Explore':
        poiCat = 'explore';
        dur = 8 + Math.random() * 7;
        label = 'Exploring coastline';
        thought =
          reason === 'trait_curious'
            ? `My curious nature tugs me toward the scenic cliffs and glades of ${isl.name}.`
            : `Seeking fresh sights around ${isl.name} to satisfy my restlessness.`;
        break;
      default:
        poiCat = Math.random() < 0.5 ? 'plaza' : 'explore';
        dur = 6 + Math.random() * 5;
        label = 'Wandering';
        thought = `Taking an unhurried stroll across ${isl.name}, enjoying the breeze.`;
        break;
    }

    this._enterGoal(world, isl, action, poiCat, dur, icon, thought, label);
  }

  _enterGoal(world, isl, action, poiCat, dur, icon, thought, label = action) {
    this.goal = action;
    this.goalLabel = label;
    this.thought = thought;
    this.actionTimer = dur;
    this.commitUntil = world.time + dur;
    const pt = isl.getRandomPoi(poiCat, Math.random);
    this.targetX = pt.x;
    this.targetY = pt.y;
    this.state = 'Walking';
    if (icon) this.setIcon(icon, 2.2);
  }

  _startSeaTrip(world, destIslandId, reason, thought) {
    const isl = world.islandsById.get(this.currentIslandId);
    const dest = world.islandsById.get(destIslandId);
    if (!isl || !dest) return;
    const dock = isl.getNearestDock(dest.x, dest.y);
    this.goal = reason === 'raid' ? 'Raid' : reason === 'migrate' ? 'Migrate' : reason === 'retreat' ? 'Retreat' : 'Trade';
    this.goalLabel =
      reason === 'raid'
        ? `Sailing to raid ${dest.name}`
        : reason === 'migrate'
        ? `Migrating to ${dest.name}`
        : reason === 'retreat'
        ? `Retreating to ${dest.name}`
        : `Sailing to ${dest.name}`;
    this.thought = thought;
    this.travelTargetIslandId = destIslandId;
    this.travelReason = reason;
    this.waitingDock = dock;
    this.targetX = dock.tipX;
    this.targetY = dock.tipY;
    this.state = 'Walking';
    this.commitUntil = world.time + 25;
  }

  // Trigger emergency flee away from threat
  triggerFlee(threat, world) {
    if (this.state === 'Sailing' || this.state === 'WaitingForBoat') return;
    const isl = world.islandsById.get(this.currentIslandId);
    if (!isl) return;

    this.goal = 'Flee';
    this.goalLabel = `Fleeing from ${threat.name}!`;
    this.state = 'Fleeing';
    this.fleeTimer = 5.5;
    this.commitUntil = world.time + 5.5;
    this.thought = `${threat.name} (hostile Demon) is close by! Running toward safety!`;
    this.setIcon('alert', 3.0);

    // Run opposite the threat, clamped inside island
    const dx = this.x - threat.x;
    const dy = this.y - threat.y;
    const len = Math.hypot(dx, dy) || 1;
    const escape = isl.clampPoint(this.x + (dx / len) * 180, this.y + (dy / len) * 180, 28);
    this.targetX = escape.x;
    this.targetY = escape.y;
  }

  // Guard / defender confronts hostile intruder
  triggerConfront(demon, world) {
    if (this.state === 'Sailing' || this.state === 'WaitingForBoat') return;
    this.goal = 'Confront';
    this.goalLabel = `Driving off ${demon.name}`;
    this.confrontTarget = demon;
    this.state = 'Walking';
    this.commitUntil = world.time + 8;
    this.targetX = demon.x;
    this.targetY = demon.y;
    this.thought = `A hostile demon (${demon.name}) threatens ${world.islandsById.get(this.currentIslandId).name}! Moving to drive them off!`;
    this.setIcon('clash', 2.5);
  }

  // Lightweight abstract update every ~6s for Tier 3 off-screen far agents (continuous schedule + teleport along path)
  updateAbstract(elapsedSec, world) {
    this._lastSimAt = world.time;
    this.updateNeeds(elapsedSec, world.sun);
    if (this.adv && world.guilds) {
      world.guilds.tickAdventurer(this, elapsedSec, world);
    }
    if (this.knockedOutTimer > 0) {
      this.knockedOutTimer = Math.max(0, this.knockedOutTimer - elapsedSec);
      if (this.knockedOutTimer <= 0) {
        this.state = 'Idle';
        this.goal = 'Rest';
        if (this.adv) this.adv.hp = this.adv.maxHp;
      }
      return;
    }
    if (this.state === 'Sailing') return;
    if (this.state === 'Walking' || this.state === 'Fleeing') {
      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const dist = Math.hypot(dx, dy);
      const step = this.baseSpeed * elapsedSec;
      if (dist <= step + 8) {
        this.x = this.targetX;
        this.y = this.targetY;
        this.isMoving = false;
        if (this.travelTargetIslandId && this.waitingDock) {
          this.state = 'WaitingForBoat';
          this.waitBoatTimer = 0;
          world.requestBoatFor(this);
        } else {
          this.state = 'Doing';
        }
      } else {
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
      }
      this.prevX = this.x;
      this.prevY = this.y;
    } else if (this.state === 'Doing') {
      this.actionTimer -= elapsedSec;
      if (this.actionTimer <= 0) {
        this.state = 'Idle';
      }
    }
    if (world.time >= this.commitUntil) {
      this.decide(world);
    }
  }

  // Movement & State Execution (called every tick for Tier 0/1, 10 Hz straight-line for Tier 2)
  updateTick(dt, world) {
    this._lastSimAt = world.time;
    const isTier2 = this.simTier >= 2;
    this.prevX = this.x;
    this.prevY = this.y;

    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.resonanceTimer > 0) this.resonanceTimer = Math.max(0, this.resonanceTimer - dt);
    if (!isTier2 && this.animTimer > 0) {
      this.animTimer = Math.max(0, this.animTimer - dt);
      if (this.animTimer <= 0) this.animState = 'idle';
    }

    if (this.encounterIconTimer > 0) {
      this.encounterIconTimer -= dt;
      if (this.encounterIconTimer <= 0) this.encounterIcon = null;
    }

    if (this.isPlayerControlled) {
      this.updateNeeds(dt, world.sun);
      return;
    }

    if (this.knockedOutTimer > 0) {
      this.knockedOutTimer -= dt;
      this.isMoving = false;
      this.state = 'KnockedOut';
      if (this.knockedOutTimer <= 0) {
        this.state = 'Idle';
        this.goal = 'Rest';
        if (this.adv) this.adv.hp = this.adv.maxHp;
        this.thought = 'Recovered my strength! Time to keep going.';
      }
      return;
    }

    if (this.hidingTimer > 0) {
      this.hidingTimer -= dt;
      if (this.hidingTimer <= 0 && this.state === 'Hiding') {
        this.state = 'Idle';
      }
    }

    if (this.fleeTimer > 0) {
      this.fleeTimer -= dt;
      if (this.fleeTimer <= 0 && this.state === 'Fleeing') {
        this.state = 'Idle';
        this.goal = 'Wander';
      }
    }

    this.updateNeeds(dt, world.sun);

    if (this.adv && world.guilds) {
      world.guilds.tickAdventurer(this, dt, world);
    }

    if (this.state === 'Sailing') {
      this.isMoving = false;
      return;
    }

    if (this.state === 'WaitingForBoat') {
      this.isMoving = false;
      this.waitBoatTimer += dt;
      // Timeout fallback if waiting too long
      if (this.waitBoatTimer > 35) {
        this.state = 'Idle';
        this.travelTargetIslandId = null;
        this.waitingDock = null;
        this.waitBoatTimer = 0;
      }
      return;
    }

    // Track moving confront target
    if (this.goal === 'Confront' && this.confrontTarget) {
      const target = this.confrontTarget;
      if (target.currentIslandId !== this.currentIslandId || target.state === 'Sailing' || target.goal === 'Retreat') {
        this.confrontTarget = null;
        this.state = 'Idle';
        this.goal = 'Patrol';
      } else {
        this.targetX = target.x;
        this.targetY = target.y;
        const d = Math.hypot(target.x - this.x, target.y - this.y);
        if (d < 24) {
          // Clash & drive off non-lethally!
          world.resolveClash(this, target);
          return;
        }
      }
    }

    if (this.state === 'Walking' || this.state === 'Fleeing') {
      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 8) {
        this.isMoving = false;
        if (this.travelTargetIslandId && this.waitingDock) {
          // Arrived at dock -> wait for / request boat
          this.state = 'WaitingForBoat';
          this.waitBoatTimer = 0;
          world.requestBoatFor(this);
        } else if (this.state !== 'Fleeing') {
          this.state = 'Doing';
        }
      } else {
        this.isMoving = true;
        if (!isTier2) {
          this.walkPhase += dt * 9;
          if (Math.abs(dx) > 0.5) this.facing = dx >= 0 ? 1 : -1;
        }
        const spd = this.baseSpeed;
        const step = Math.min(dist, spd * dt);
        let nx = this.x + (dx / dist) * step;
        let ny = this.y + (dy / dist) * step;

        // Clamp strictly for visible / near characters; Tier 2 walks clean straight lines inside POI bounds
        if (!isTier2 && !this.travelTargetIslandId) {
          const isl = world.islandsById.get(this.currentIslandId);
          if (isl) {
            isl.clampPoint(nx, ny, 22, _ptScratch);
            nx = _ptScratch.x;
            ny = _ptScratch.y;
          }
        }
        this.x = nx;
        this.y = ny;
      }
    } else if (this.state === 'Doing') {
      this.isMoving = false;
      this.actionTimer -= dt;
      // Assign visible animations & spatial SFX ONLY for Tier 0/1 (skip off-screen Tier 2/3)
      if (!isTier2) {
        if (this.animTimer <= 0) {
          if (this.goal === 'Rest') this.animState = 'sleep';
          else if (this.goal === 'Eat') this.animState = 'eat';
          else if (this.goal === 'Socialize' || this.goal === 'Trade' || this.goal === 'DiscussBoard') this.animState = 'talk';
          else if (this.goal === 'Festival') this.animState = 'emote_cheer';
          else if (this.goal === 'Work') {
            this.animState = this.role === 'Artisan' || this.role === 'Smith'
              ? (this.species === 'Dwarf' ? 'craft' : this.species === 'Merfolk' ? 'fish' : 'craft')
              : this.role === 'Trader'
              ? 'talk'
              : this.role === 'Guard'
              ? 'attack1'
              : this.species === 'Merfolk'
              ? 'fish'
              : 'gather';
          } else {
            this.animState = 'sit';
          }
        }
        this._workFxTimer -= dt;
        if (this._workFxTimer <= 0 && world.audio && this.simTier === 0) {
          this._workFxTimer = 3.2 + Math.random() * 2.5;
          if (this.animState === 'craft') world.audio.playSpatial('anvil_hammer', this.x, this.y, world, { gain: 0.35 });
          else if (this.animState === 'fish') world.audio.playSpatial('fishing_splash', this.x, this.y, world, { gain: 0.25 });
        }
      }
      if (this.actionTimer <= 0) {
        this.state = 'Idle';
        this.animState = 'idle';
      }
    } else if (!isTier2 && this.animTimer <= 0) {
      this.animState = this.state === 'Sailing' ? 'sailing' : this.isMoving ? 'walk' : 'idle';
    }
  }
}
