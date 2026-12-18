// Playable Summoned Hero Controller: 8-Dir Physics, Collision, Full Animation State Machine, Combo/Parry, Resonance Meter & Auto-Adventure

import { FAMILIARS, ITEMS } from './data/items.js';
import { CLASSES, RANKS, RANK_THRESHOLDS, SKILLS, SKILL_TREE_BRANCHES } from './data/skills.js';

const IDLE_VARIANTS = ['idle_look', 'idle_stretch', 'idle_adjust', 'idle_yawn'];

export class HeroController {
  constructor(world) {
    this.world = world;
    this.character = null;
    this.summonedAllies = [];
    this.classKey = 'Warrior';

    // Stats & Progression
    this.level = 1;
    this.xp = 0;
    this.nextXp = 60;
    this.skillPoints = 1;
    this.gold = 80;
    this.rank = 'F';
    this.questPoints = 0;
    this.renown = 0;

    this.hp = 135;
    this.maxHp = 135;
    this.mp = 50;
    this.maxMp = 50;
    this.stamina = 100;
    this.maxStamina = 100;

    // Resonance Form Meter (0..100, NEVER triggers while idle!)
    this.resonanceMeter = 0;
    this.resonanceCooldown = 0;
    this.slowMoTimer = 0;

    this.skillTree = { valor: 0, bastion: 0, harmony: 0 };
    this.equipment = { weapon: null, armor: null, accessory: null };
    this.inventory = [
      { id: 'herb_potion', count: 2 },
      { id: 'honey_bread', count: 1 }
    ];
    this.unlockedRecipes = ['honey_bread', 'seafood_stew', 'orc_skewer'];
    this.familiarId = null;
    this.familiarPos = { x: 3000, y: 2000 };
    this.partyIds = [];
    this.activeQuestId = null;
    this.personalBoatUnlocked = false;
    this.titles = ['Otherworlder'];

    // Input, Physics & Collision State
    this.keys = Object.create(null);
    this.lastInputKey = 'None';
    this.vx = 0;
    this.vy = 0;
    this.aimAngle = 0;
    this.cameraYaw = null; // Set in 3D Third-Person Chase Cam for camera-relative WASD
    this.clickToMove = false;
    this.moveTarget = null; // { x, y, pulse }
    this.autoAdventure = false;
    this._stepAudioAccum = 0;

    // Full Hero Animation State Machine
    this.animState = 'idle';
    this.prevAnimState = 'idle';
    this.animTimer = 0;
    this.animDuration = 0;
    this.animBlend = 0; // ~80ms smooth blend between states
    this.idleTimer = 0;
    this.idleVariantIdx = 0;
    this.lockedAnimPriority = 0; // 0=locomotion/idle, 1=work/emote, 2=combat, 3=dodge/hurt/ko/transform

    // Combat, Dodge, Parry & Hold-Interact
    this.skillCooldowns = [0, 0, 0, 0];
    this.attackCooldown = 0;
    this.pendingComboHit = null; // { timer, range, dmg, crit, knockback, isFinisher }
    this.recoveryTimer = 0;
    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.dodgeTimer = 0;
    this.dodgeDir = { x: 1, y: 0 };
    this.guarding = false;
    this.guardStartTime = -99;
    this.invulnTimer = 0;
    this.koTimer = 0;
    this.koRespawnFade = 0;
    this.lockedMonsterId = null;
    this.holdInteractTimer = 0;
    this.holdInteractNodeId = null;

    this.activeMealBuff = null;
    this.activeSkillBuff = null;
    this.cutIn = null;
    this.questBanner = null;
    this.speedLinesTimer = 0;
    this.activeDungeon = null;

    this.settings = {
      permadeath: false,
      statusWindow: true,
      skillAwakening: true,
      rankExams: true,
      resonanceForm: true,
      cutIn: true,
      familiar: true,
      cooking: true,
      hotSpring: true,
      tournament: true,
      archetypes: true,
      dungeons: true,
      bonds: true,
      episodeCards: true,
      visualJuice: true
    };

    this.onOpenStatusWindow = null;
    this.onOpenInteractMenu = null;
    this.onPromptChange = null;
    this.currentPrompt = null;
  }

  releaseAllKeys() {
    for (const k of Object.keys(this.keys)) {
      this.keys[k] = false;
    }
    this.guarding = false;
    this.holdInteractTimer = 0;
    this.holdInteractNodeId = null;
  }

  setAnim(nextState, duration = 0, priority = 0, soundName = null) {
    if (this.animState === nextState && duration === 0) return;
    this.prevAnimState = this.animState;
    this.animState = nextState;
    this.animTimer = duration;
    this.animDuration = duration;
    this.animBlend = 0.08; // ~80 ms blend window
    this.lockedAnimPriority = priority;
    if (this.character) {
      this.character.animState = nextState;
      this.character.animTimer = duration;
    }
    if (soundName) {
      this.world.audio?.play(soundName);
    }
  }

  bindHero(char, classKey = 'Warrior', allies = []) {
    this.character = char;
    this.classKey = classKey;
    this.summonedAllies = allies;

    char.isHero = true;
    char.role = 'Adventurer';
    char.resonanceTimer = 0;
    this.resonanceMeter = 0;
    this.recalculateStats(true);

    char.adv = {
      classKey,
      rank: this.rank,
      level: this.level,
      xp: this.xp,
      hp: this.hp,
      maxHp: this.maxHp,
      mp: this.mp,
      maxMp: this.maxMp,
      attack: this.atk,
      defense: this.def,
      gold: this.gold,
      equipment: this.equipment,
      partyId: null,
      renown: this.renown,
      questPoints: this.questPoints,
      activeQuestId: null,
      kills: 0
    };
    this.familiarPos.x = char.x - 18;
    this.familiarPos.y = char.y + 10;
    this.setAnim('idle', 0, 0);
  }

  recalculateStats(fillVitals = false) {
    const cls = CLASSES[this.classKey] || CLASSES.Warrior;
    let hp = cls.baseHp + (this.level - 1) * 18 + this.skillTree.bastion * 18;
    let mp = cls.baseMp + (this.level - 1) * 8 + this.skillTree.harmony * 14;
    let atk = cls.baseAtk + (this.level - 1) * 3 + this.skillTree.valor * 3;
    let def = cls.baseDef + (this.level - 1) * 2 + this.skillTree.bastion * 2;
    let spd = cls.baseSpd + this.skillTree.harmony * 3;
    let luck = 5 + this.skillTree.harmony * 2;

    for (const slot of ['weapon', 'armor', 'accessory']) {
      const itId = this.equipment[slot];
      const it = itId ? ITEMS[itId] : null;
      if (!it) continue;
      if (it.hp) hp += it.hp;
      if (it.mp) mp += it.mp;
      if (it.atk) atk += it.atk;
      if (it.def) def += it.def;
      if (it.spd) spd += it.spd;
      if (it.luck) luck += it.luck;
    }

    if (this.familiarId && this.settings.familiar) {
      const fam = FAMILIARS[this.familiarId];
      if (fam?.buff) {
        hp += fam.buff.hp || 0;
        atk += fam.buff.atk || 0;
        def += fam.buff.def || 0;
        spd += fam.buff.spd || 0;
        luck += fam.buff.luck || 0;
      }
    }

    if (this.activeMealBuff) {
      atk += this.activeMealBuff.atk || 0;
      def += this.activeMealBuff.def || 0;
      spd += this.activeMealBuff.spd || 0;
    }
    if (this.activeSkillBuff) {
      atk += this.activeSkillBuff.atk || 0;
      def += this.activeSkillBuff.def || 0;
      spd += this.activeSkillBuff.spd || 0;
    }
    if (this.character && this.character.resonanceTimer > 0) {
      atk = Math.round(atk * 1.40); // +40% DMG
      spd = Math.round(spd * 1.30); // +30% SPD
    }

    this.maxHp = hp;
    this.maxMp = mp;
    this.atk = atk;
    this.def = def;
    this.spd = spd;
    this.luck = luck;

    if (fillVitals) {
      this.hp = this.maxHp;
      this.mp = this.maxMp;
    } else {
      this.hp = Math.min(this.hp, this.maxHp);
      this.mp = Math.min(this.mp, this.maxMp);
    }
    if (this.character?.adv) {
      this.character.adv.hp = this.hp;
      this.character.adv.maxHp = this.maxHp;
      this.character.adv.mp = this.mp;
      this.character.adv.maxMp = this.maxMp;
      this.character.adv.attack = this.atk;
      this.character.adv.defense = this.def;
      this.character.adv.level = this.level;
      this.character.adv.rank = this.rank;
    }
  }

  getActiveSkills() {
    const cls = CLASSES[this.classKey] || CLASSES.Warrior;
    return cls.skills.map((id) => SKILLS[id]);
  }

  addResonance(amount) {
    if (!this.character || !this.settings.resonanceForm) return;
    if (this.character.resonanceTimer > 0 || this.resonanceCooldown > 0) return;
    const prev = this.resonanceMeter;
    this.resonanceMeter = Math.min(100, this.resonanceMeter + amount);
    if (prev < 100 && this.resonanceMeter >= 100) {
      this.world.audio?.play('resonance_charge', { pitchBoost: 1 });
      this.world.combat?.spawnFloatText(this.character.x, this.character.y - 22, 'RESONANCE READY [R]!', '#fde047', 1.2);
    }
  }

  toggleAutoAdventure() {
    this.autoAdventure = !this.autoAdventure;
    if (this.character) {
      this.character.thought = this.autoAdventure
        ? 'Auto-Adventure engaged! Taking the lead like a true anime hero.'
        : 'Manual control resumed!';
    }
    this.world.audio?.play('ui_click');
    return this.autoAdventure;
  }

  update(dt, world) {
    const c = this.character;
    if (!c) return;

    // Cooldowns & timers
    for (let i = 0; i < 4; i++) {
      if (this.skillCooldowns[i] > 0) {
        const was = this.skillCooldowns[i];
        this.skillCooldowns[i] = Math.max(0, was - dt);
        if (was > 0 && this.skillCooldowns[i] === 0 && c.isPlayerControlled) {
          world.audio?.play('skill_ready', { gain: 0.45 });
        }
      }
    }
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.recoveryTimer > 0) this.recoveryTimer = Math.max(0, this.recoveryTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.resonanceCooldown > 0) this.resonanceCooldown = Math.max(0, this.resonanceCooldown - dt);
    if (this.slowMoTimer > 0) this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
    if (this.animBlend > 0) this.animBlend = Math.max(0, this.animBlend - dt);

    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboStep = 0;
    }
    if (this.cutIn) {
      this.cutIn.timer -= dt;
      if (this.cutIn.timer <= 0) this.cutIn = null;
    }
    if (this.questBanner) {
      this.questBanner.timer -= dt;
      if (this.questBanner.timer <= 0) this.questBanner = null;
    }
    if (this.speedLinesTimer > 0) this.speedLinesTimer = Math.max(0, this.speedLinesTimer - dt);

    // Delayed combo swing active hitbox window (windup -> active swing)
    if (this.pendingComboHit) {
      this.pendingComboHit.timer -= dt;
      if (this.pendingComboHit.timer <= 0) {
        const hitSpec = this.pendingComboHit;
        this.pendingComboHit = null;
        this._executeMeleeHitbox(hitSpec);
      }
    }

    if (this.activeMealBuff) {
      this.activeMealBuff.timer -= dt;
      if (this.activeMealBuff.timer <= 0) {
        this.activeMealBuff = null;
        this.recalculateStats(false);
      }
    }
    if (this.activeSkillBuff) {
      this.activeSkillBuff.timer -= dt;
      if (this.activeSkillBuff.timer <= 0) {
        this.activeSkillBuff = null;
        this.recalculateStats(false);
      }
    }

    // Resonance aura trails & expire cooldown
    if (c.resonanceTimer > 0) {
      if (Math.random() < 0.35) {
        world.particles.emit(c.x + (Math.random() - 0.5) * 18, c.y - 6, (Math.random() - 0.5) * 12, -26 - Math.random() * 14, 2.2, 2.4, 0.7, '#fde047', 0.9, 1);
      }
      if (c.resonanceTimer - dt <= 0) {
        this.resonanceCooldown = 14;
        this.recalculateStats(false);
      }
    }

    // Passive MP & Stamina regeneration
    this.mp = Math.min(this.maxMp, this.mp + dt * 3.0);
    if (!this.keys['ShiftLeft'] && !this.keys['ShiftRight']) {
      this.stamina = Math.min(this.maxStamina, this.stamina + dt * 24);
    }

    // Auto-Resonance ONLY when < 25% HP AND actively engaged with a nearby Boss (NEVER while idle!)
    if (this.settings.resonanceForm && c.resonanceTimer <= 0 && this.resonanceCooldown <= 0 && this.resonanceMeter >= 45 && this.hp < this.maxHp * 0.25 && c.isPlayerControlled && world.monsters) {
      const bossNear = world.monsters.monsters.some((m) => m.boss && m.hp > 0 && Math.hypot(m.x - c.x, m.y - c.y) < 320);
      if (bossNear) {
        this.activateResonance();
      }
    }

    // Companion familiar follow
    if (this.familiarId && this.settings.familiar) {
      const tx = c.x - c.facing * 20;
      const ty = c.y + 8;
      this.familiarPos.x += (tx - this.familiarPos.x) * Math.min(1, dt * 6);
      this.familiarPos.y += (ty - this.familiarPos.y) * Math.min(1, dt * 6);
    }

    this._updatePartyAllies(dt, world);

    if (!c.isPlayerControlled) return;

    // Knocked Out recovery sequence
    if (this.koTimer > 0) {
      this.koTimer -= dt;
      this.koRespawnFade = Math.min(1, (2.2 - this.koTimer) / 2.0);
      this.vx = 0;
      this.vy = 0;
      c.isMoving = false;
      this.setAnim('knockedOut', 0.2, 3);
      if (this.koTimer <= 0) {
        this._respawnAtGuild(world);
      }
      return;
    }
    if (this.koRespawnFade > 0) this.koRespawnFade = Math.max(0, this.koRespawnFade - dt * 2.5);

    if (c.state === 'Sailing') {
      this.setAnim('sailing', 0, 1);
      this.currentPrompt = null;
      return;
    }

    // Advance timed animation state (attack / skill / emote / gather / hurt / dodge)
    if (this.animTimer > 0) {
      this.animTimer -= dt;
      if (this.animTimer <= 0) {
        this.animTimer = 0;
        this.lockedAnimPriority = 0;
      }
    }

    // Hold-E Gathering / World Work Mini-Task Progression
    if (this.keys['KeyE'] && this.holdInteractNodeId && world.questRunner) {
      const node = world.questRunner.nodes.find((n) => n.id === this.holdInteractNodeId && !n.consumed);
      if (node && Math.hypot(node.x - c.x, node.y - c.y) < 58) {
        this.holdInteractTimer += dt;
        this.vx *= 0.7;
        this.vy *= 0.7;
        c.facing = node.x >= c.x ? 1 : -1;
        this.setAnim(node.anim || 'gather', 0.2, 1);
        if (Math.random() < 0.08) world.audio?.play(node.sound || 'gather_rustle', { gain: 0.45 });
        if (this.holdInteractTimer >= 0.85) {
          this.holdInteractTimer = 0;
          this.holdInteractNodeId = null;
          world.questRunner.interactNode(node, this);
        }
      } else {
        this.holdInteractTimer = 0;
        this.holdInteractNodeId = null;
      }
    } else if (!this.keys['KeyE']) {
      this.holdInteractTimer = 0;
      this.holdInteractNodeId = null;
    }

    // Check raw WASD input (cancels click-to-move and auto-adventure immediately so player always owns controls!)
    let ix = 0;
    let iy = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) iy -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) iy += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) ix -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) ix += 1;

    // Rotate WASD relative to 3D Chase Camera direction when cameraYaw is active
    if ((ix !== 0 || iy !== 0) && this.cameraYaw !== null && typeof this.cameraYaw === 'number') {
      const f = -iy; // +1 forward (W)
      const r = ix;  // +1 right (D)
      const cy = Math.cos(this.cameraYaw);
      const sy = Math.sin(this.cameraYaw);
      ix = r * cy - f * sy;
      iy = -r * sy - f * cy;
    }

    if (ix !== 0 || iy !== 0) {
      this.moveTarget = null;
      if (this.autoAdventure) {
        this.autoAdventure = false;
        c.thought = 'Manual movement active!';
      }
    }

    // Auto-Adventure Utility AI steers if enabled and no manual input
    let aiDir = null;
    if (this.autoAdventure && ix === 0 && iy === 0 && this.dodgeTimer <= 0) {
      aiDir = this._stepAutoAdventure(dt, world);
      if (aiDir) {
        ix = aiDir.mx;
        iy = aiDir.my;
      }
    } else if (this.moveTarget && ix === 0 && iy === 0) {
      // Optional Click-to-Move steering
      const dxM = this.moveTarget.x - c.x;
      const dyM = this.moveTarget.y - c.y;
      const dM = Math.hypot(dxM, dyM);
      if (dM < 10) {
        this.moveTarget = null;
      } else {
        ix = dxM / dM;
        iy = dyM / dM;
      }
    }

    // Apply Dodge Roll OR Acceleration Movement Physics
    if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
      this.vx = this.dodgeDir.x * this.spd * 2.5;
      this.vy = this.dodgeDir.y * this.spd * 2.5;
      this._moveHero(this.vx * dt, this.vy * dt, world);
      c.isMoving = true;
      c.state = 'Walking';
    } else {
      const sprinting = (this.keys['ShiftLeft'] || this.keys['ShiftRight'] || aiDir?.sprint) && this.stamina > 5;
      const hasMove = Math.abs(ix) > 0.01 || Math.abs(iy) > 0.01;
      if (hasMove && this.lockedAnimPriority < 2) {
        const len = Math.hypot(ix, iy) || 1;
        const nx = ix / len;
        const ny = iy / len;
        if (sprinting) this.stamina = Math.max(0, this.stamina - dt * 16);
        const maxSpd = this.spd * (sprinting ? 1.48 : this.guarding ? 0.45 : 1.0);
        const accel = maxSpd * 11;
        this.vx += (nx * maxSpd - this.vx) * Math.min(1, dt * 11);
        this.vy += (ny * maxSpd - this.vy) * Math.min(1, dt * 11);
        if (Math.hypot(this.vx, this.vy) > maxSpd) {
          const s = maxSpd / Math.hypot(this.vx, this.vy);
          this.vx *= s;
          this.vy *= s;
        }
        if (Math.abs(nx) > 0.1) c.facing = nx >= 0 ? 1 : -1;
        this.aimAngle = Math.atan2(ny, nx);
        this.idleTimer = 0;
        c.isMoving = true;
        c.state = 'Walking';
        c.walkPhase += dt * (sprinting ? 13.5 : 9.5);
        c.goal = sprinting ? 'Run' : 'Explore';
        c.goalLabel = sprinting ? 'Sprinting' : 'Exploring';

        if (!this.guarding) {
          this.setAnim(sprinting ? 'run' : 'walk', 0, 0);
        }

        // Spatial terrain-matched footstep audio
        this._stepAudioAccum += dt * (sprinting ? 1.55 : 1.0);
        if (this._stepAudioAccum >= 0.34) {
          this._stepAudioAccum = 0;
          const stepSfx = sprinting ? 'step_run' : this._footstepSoundForIsland(c.currentIslandId);
          world.audio?.play(stepSfx, { gain: 0.72 });
        }
      } else {
        // Friction damp
        const damp = Math.exp(-dt * 14);
        this.vx *= damp;
        this.vy *= damp;
        if (Math.hypot(this.vx, this.vy) < 1.5) {
          this.vx = 0;
          this.vy = 0;
        }
        c.isMoving = false;
        c.state = 'Idle';

        if (this.guarding) {
          this.setAnim('guard', 0, 1);
          this.idleTimer = 0;
          c.goal = 'Guard';
          c.goalLabel = 'Guarding';
        } else if (this.lockedAnimPriority === 0) {
          this.idleTimer += dt;
          if (this.idleTimer > 4.0) {
            if (!IDLE_VARIANTS.includes(this.animState)) {
              const v = IDLE_VARIANTS[this.idleVariantIdx % IDLE_VARIANTS.length];
              this.idleVariantIdx++;
              this.setAnim(v, 2.2, 0, v === 'idle_yawn' ? 'idle_yawn' : null);
              c.thought = v === 'idle_yawn' ? '*Yawn* Quiet breeze across the island...' : v === 'idle_stretch' ? 'Stretching shoulders and keeping limber.' : v === 'idle_look' ? 'Scanning the horizon for danger or quests.' : 'Checking straps and sharpening gear.';
            }
          } else {
            this.setAnim('idle', 0, 0);
          }
          c.goal = 'Idle';
          c.goalLabel = 'Ready';
        }
      }

      if (Math.abs(this.vx) > 0.2 || Math.abs(this.vy) > 0.2) {
        this._moveHero(this.vx * dt, this.vy * dt, world);
      }
    }

    // Update ground move marker ripple
    if (this.moveTarget) {
      this.moveTarget.pulse = (this.moveTarget.pulse || 0) + dt * 4;
    }

    // Lock-on angle tracking
    if (this.lockedMonsterId && world.monsters) {
      const m = world.monsters.monsters.find((mo) => mo.id === this.lockedMonsterId && mo.hp > 0);
      if (m) {
        this.aimAngle = Math.atan2(m.y - c.y, m.x - c.x);
        c.facing = m.x >= c.x ? 1 : -1;
      } else {
        this.lockedMonsterId = null;
      }
    }

    this._refreshContextPrompt(world);
  }

  _footstepSoundForIsland(islId) {
    if (islId === 'concordia' || islId === 'abyssal') return 'step_stone';
    if (islId === 'coralcrest') return 'step_sand';
    if (islId === 'stonehammer') return 'step_snow';
    return 'step_grass';
  }

  _moveHero(dx, dy, world) {
    const c = this.character;
    const isl = world.islandsById.get(c.currentIslandId);
    if (!isl) return;
    const resolved = isl.resolveCollision ? isl.resolveCollision(c.x + dx, c.y + dy, 9) : isl.clampPoint(c.x + dx, c.y + dy, 16);
    c.x = resolved.x;
    c.y = resolved.y;
  }

  _stepAutoAdventure(dt, world) {
    const c = this.character;
    if (!c) return null;

    // 1. Fight immediate monsters threatening hero
    if (world.monsters) {
      const enemy = world.monsters.findNearestMonster(c.x, c.y, 130, c.currentIslandId);
      if (enemy) {
        const d = Math.hypot(enemy.x - c.x, enemy.y - c.y);
        this.aimAngle = Math.atan2(enemy.y - c.y, enemy.x - c.x);
        c.facing = enemy.x >= c.x ? 1 : -1;
        c.thought = `[Auto-Adventure] Engaging ${enemy.name}!`;
        if (d < 54) {
          if (enemy.telegraphTimer > 0 && enemy.telegraphTimer < 0.22 && this.stamina >= 25) {
            this.dodgeRoll();
          } else if (this.skillCooldowns[0] <= 0 && this.mp >= 12) {
            this.useSkill(0);
          } else {
            this.basicAttack();
          }
          return { mx: 0, my: 0, sprint: false };
        }
        return { mx: enemy.x - c.x, my: enemy.y - c.y, sprint: true };
      }
    }

    // 2. Gather nearest quest node if close
    if (world.questRunner) {
      const activeQ = this.activeQuestId ? world.quests?.getQuest(this.activeQuestId) : null;
      const qNode = world.questRunner.nodes.find((n) => !n.consumed && n.islandId === c.currentIslandId && (!activeQ || n.questId === activeQ.id));
      if (qNode) {
        const dn = Math.hypot(qNode.x - c.x, qNode.y - c.y);
        if (dn < 34) {
          c.thought = `[Auto-Adventure] ${qNode.label}...`;
          this.setAnim(qNode.anim || 'gather', 0.35, 1);
          this._autoGatherAccum = (this._autoGatherAccum || 0) + dt;
          if (this._autoGatherAccum >= 0.8) {
            this._autoGatherAccum = 0;
            world.questRunner.interactNode(qNode, this);
          }
          return { mx: 0, my: 0, sprint: false };
        }
        if (activeQ) {
          return { mx: qNode.x - c.x, my: qNode.y - c.y, sprint: false };
        }
      }
    }

    // 3. Follow active QuestRunner waypoint across islands / targets
    const q = this.activeQuestId ? world.quests?.getQuest(this.activeQuestId) : null;
    if (q && world.questRunner) {
      const st = world.questRunner.getActiveStep(q);
      if (st) {
        c.thought = `[Auto-Adventure] ${world.questRunner.getStepProgressText(q)}`;
        if (st.islandId !== c.currentIslandId) {
          const dock = world.islandsById.get(c.currentIslandId)?.getNearestDock(c.x, c.y);
          if (dock && Math.hypot(c.x - dock.tipX, c.y - dock.tipY) < 42) {
            this.sailToIsland(st.islandId);
            return { mx: 0, my: 0, sprint: false };
          }
          if (dock) return { mx: dock.tipX - c.x, my: dock.tipY - c.y, sprint: true };
        }
        return { mx: st.x - c.x, my: st.y - c.y, sprint: true };
      }
    }

    // 4. Otherwise walk to nearest Guild and accept first available Posted quest!
    const g = world.guilds?.guilds.get(c.currentIslandId) || world.guilds?.guilds.get('concordia');
    if (g && world.quests) {
      if (g.islandId !== c.currentIslandId) {
        this.sailToIsland(g.islandId);
        return null;
      }
      const dg = Math.hypot(g.x - c.x, g.y - c.y);
      if (dg < 58) {
        const nextQ = world.quests.getPostedForBoard()[0];
        if (nextQ) {
          world.questRunner ? world.questRunner.acceptQuest(nextQ) : world.quests.assignToHero(nextQ);
          this.activeQuestId = nextQ.id;
        }
        return { mx: 0, my: 0, sprint: false };
      }
      c.thought = '[Auto-Adventure] Heading to the Guild Hall for a new quest!';
      return { mx: g.x - c.x, my: g.y - c.y, sprint: false };
    }
    return null;
  }

  _updatePartyAllies(dt, world) {
    const c = this.character;
    if (!c || this.partyIds.length === 0) return;
    const offsets = [[-26, 16], [26, 16], [0, 30]];
    for (let i = 0; i < this.partyIds.length; i++) {
      const ally = world.charactersById.get(this.partyIds[i]);
      if (!ally || ally.isPlayerControlled || ally.state === 'Sailing') continue;
      if (ally.currentIslandId !== c.currentIslandId) {
        if (c.currentIslandId && ally.state !== 'WaitingForBoat') {
          ally._startSeaTrip(world, c.currentIslandId, 'quest', `Sailing to reunite with ${c.name}!`);
        }
        continue;
      }
      const off = offsets[i % offsets.length];
      ally.targetX = c.x + off[0];
      ally.targetY = c.y + off[1];
      ally.state = 'Walking';
      ally.goal = 'FormParty';
      ally.goalLabel = `Party with ${c.name}`;
      ally.commitUntil = world.time + 2;
    }
  }

  _refreshContextPrompt(world) {
    const c = this.character;
    const isl = world.islandsById.get(c.currentIslandId);
    let next = null;

    if (world.questRunner) {
      const node = world.questRunner.findNearestNode(c.x, c.y, c.currentIslandId, 52);
      if (node) {
        next = { kind: 'node', label: `Hold E — ${node.label}`, node };
      }
    }

    if (!next && isl) {
      for (const d of isl.docks) {
        if (Math.hypot(c.x - d.tipX, c.y - d.tipY) < 42) {
          next = { kind: 'dock', label: 'E — Sail to another island', dock: d };
          break;
        }
      }
    }
    if (!next && world.guilds?.guilds.has(c.currentIslandId)) {
      const g = world.guilds.guilds.get(c.currentIslandId);
      if (Math.hypot(c.x - g.x, c.y - g.y) < 58) {
        next = { kind: 'guild', label: `E — ${g.name} (Quests / Exam / Tavern)`, guild: g };
      }
    }
    if (!next) {
      let bestNpc = null;
      let bestD = 48;
      for (let i = 0; i < world.characters.length; i++) {
        const o = world.characters[i];
        if (o.id === c.id || o.state === 'Sailing' || o.alignment === 'harmful') continue;
        const d = Math.hypot(o.x - c.x, o.y - c.y);
        if (d < bestD) {
          bestD = d;
          bestNpc = o;
        }
      }
      if (bestNpc) {
        next = { kind: 'npc', label: `E — Talk to ${bestNpc.name}`, npc: bestNpc };
      }
    }
    this.currentPrompt = next;
    if (this.onPromptChange) this.onPromptChange(next);
  }

  dodgeRoll() {
    const c = this.character;
    if (!c || !c.isPlayerControlled || this.koTimer > 0 || this.dodgeTimer > 0 || this.stamina < 20) return;
    // Allow cancelling attack recovery with dodge!
    this.pendingComboHit = null;
    this.recoveryTimer = 0;
    this.stamina -= 20;
    this.dodgeTimer = 0.28;
    this.invulnTimer = Math.max(this.invulnTimer, 0.30); // Real i-frames
    this.dodgeDir = { x: Math.cos(this.aimAngle), y: Math.sin(this.aimAngle) };
    c.facing = this.dodgeDir.x >= 0 ? 1 : -1;
    this.idleTimer = 0;
    this.setAnim('dodgeRoll', 0.28, 3, 'dodge');
    if (this.settings.visualJuice) this.speedLinesTimer = 0.28;
    for (let i = 0; i < 4; i++) {
      this.world.particles.emit(c.x, c.y, (Math.random() - 0.5) * 35, -10 - Math.random() * 15, 0.6, 3.2, 0.45, '#e2e8f0', 0.75, 1);
    }
  }

  startGuard() {
    if (!this.character || !this.character.isPlayerControlled || this.koTimer > 0) return;
    if (!this.guarding) {
      this.guardStartTime = this.world.time;
      this.guarding = true;
      this.idleTimer = 0;
      this.setAnim('guard', 0, 1, 'block');
    }
  }

  stopGuard() {
    this.guarding = false;
    if (this.animState === 'guard') {
      this.lockedAnimPriority = 0;
      this.setAnim('idle', 0, 0);
    }
  }

  triggerEmote(emoteName) {
    const c = this.character;
    if (!c || !c.isPlayerControlled || this.koTimer > 0) return;
    const valid = ['emote_wave', 'emote_cheer', 'emote_bow', 'emote_laugh'];
    const em = valid.includes(emoteName) ? emoteName : 'emote_wave';
    this.setAnim(em, 1.1, 1, em);
    c.setIcon(em === 'emote_laugh' ? 'heart' : 'music', 1.1);
  }

  basicAttack() {
    const c = this.character;
    if (!c || !c.isPlayerControlled || this.koTimer > 0 || this.dodgeTimer > 0 || this.attackCooldown > 0 || !this.world.combat) return;

    this.idleTimer = 0;
    this.comboStep = (this.comboStep % 3) + 1;
    this.comboResetTimer = 1.05;
    const isFinisher = this.comboStep === 3;
    this.attackCooldown = isFinisher ? 0.42 : 0.28;
    this.recoveryTimer = isFinisher ? 0.34 : 0.22;

    const mult = isFinisher ? 1.45 : 1.0;
    const cls = CLASSES[this.classKey] || CLASSES.Warrior;
    const isRanged = this.classKey === 'Mage' || this.classKey === 'Archer';

    // Forward lunge step on attack!
    this._moveHero(Math.cos(this.aimAngle) * (isFinisher ? 14 : 7), Math.sin(this.aimAngle) * (isFinisher ? 14 : 7), this.world);
    c.facing = Math.cos(this.aimAngle) >= 0 ? 1 : -1;

    if (isRanged) {
      this.setAnim(this.classKey === 'Archer' ? 'bowDraw' : 'skillCast', 0.32, 2, this.classKey === 'Archer' ? 'bow_twang' : 'fireball_cast');
      this.world.combat.spawnProjectile({
        x: c.x, y: c.y - 12,
        vx: Math.cos(this.aimAngle) * 335,
        vy: Math.sin(this.aimAngle) * 335,
        dmg: this.atk * mult,
        color: cls.color,
        ownerType: 'hero',
        ownerId: c.id,
        crit: isFinisher || Math.random() * 100 < this.luck
      });
      this.addResonance(4);
    } else {
      const animKey = this.comboStep === 1 ? 'attack1' : this.comboStep === 2 ? 'attack2' : 'attack3';
      this.setAnim(animKey, isFinisher ? 0.38 : 0.28, 2, 'sword_swing');
      // Brief 0.08s windup before active hitbox + slash arc!
      this.pendingComboHit = {
        timer: 0.075,
        range: isFinisher ? 72 : 58,
        dmg: this.atk * mult,
        color: isFinisher ? '#fde047' : cls.color,
        crit: isFinisher || Math.random() * 100 < this.luck,
        knockback: isFinisher ? 22 : 10,
        isFinisher
      };
    }
  }

  _executeMeleeHitbox(spec) {
    const c = this.character;
    if (!c || !this.world.combat) return;
    this.world.combat.spawnSlashArc(c.x, c.y - 12, this.aimAngle, spec.range, spec.color, 'slash');
    this._hitMonstersInCone(spec.range, spec.dmg, {
      crit: spec.crit,
      knockback: spec.knockback,
      heavy: spec.isFinisher
    });
  }

  useSkill(slotIdx) {
    const c = this.character;
    if (!c || !c.isPlayerControlled || this.koTimer > 0 || !this.world.combat) return false;
    const skills = this.getActiveSkills();
    const sk = skills[slotIdx];
    if (!sk || this.skillCooldowns[slotIdx] > 0 || this.mp < sk.mp) return false;

    this.idleTimer = 0;
    this.mp -= sk.mp;
    this.skillCooldowns[slotIdx] = sk.cd;

    if (sk.anim === 'cutin' && this.settings.cutIn) {
      this.cutIn = { skillName: sk.name, timer: 0.95, color: sk.color, entity: c };
      this.world.audio?.play('cutin_whoosh');
      if (this.settings.visualJuice) {
        this.speedLinesTimer = 0.65;
        this.world.combat.impactFlash = 0.16;
      }
    }

    if (sk.type === 'buff' || sk.type === 'heal_party') {
      this.setAnim('skillCast', 0.48, 2, 'heal_chime');
      if (sk.heal) this.heal(sk.heal);
      if (sk.buffAtk || sk.buffDef || sk.buffSpd) {
        this.activeSkillBuff = { atk: sk.buffAtk || 0, def: sk.buffDef || 0, spd: sk.buffSpd || 0, timer: sk.buffDur || 12 };
        this.recalculateStats(false);
      }
      this.world.combat.spawnSlashArc(c.x, c.y - 10, 0, 56, sk.color, 'ring');
      return true;
    }

    if (sk.type === 'projectile') {
      this.setAnim(sk.anim === 'shoot' ? 'bowDraw' : 'skillCast', 0.40, 2, sk.anim === 'shoot' ? 'bow_twang' : 'fireball_cast');
      this.world.combat.spawnProjectile({
        x: c.x, y: c.y - 12,
        vx: Math.cos(this.aimAngle) * (sk.projSpeed || 300),
        vy: Math.sin(this.aimAngle) * (sk.projSpeed || 300),
        dmg: this.atk * sk.mult,
        color: sk.color,
        ownerType: 'hero',
        ownerId: c.id,
        status: sk.status || null,
        crit: Math.random() * 100 < this.luck * 1.5
      });
    } else if (sk.type === 'aoe' || sk.type === 'ultimate') {
      this.setAnim('skillSlash', 0.52, 2, sk.type === 'ultimate' ? 'fireball_hit' : 'sword_swing');
      if (sk.heal) this.heal(sk.heal);
      this.world.combat.spawnSlashArc(c.x, c.y - 10, 0, sk.range, sk.color, 'ring');
      this._hitMonstersInRadius(sk.range, this.atk * sk.mult, {
        crit: sk.type === 'ultimate' || Math.random() * 100 < this.luck,
        status: sk.status || null,
        knockback: 24,
        heavy: true
      });
    } else {
      // Dash strike lunge + wide arc
      this._moveHero(Math.cos(this.aimAngle) * 26, Math.sin(this.aimAngle) * 26, this.world);
      this.setAnim('skillSlash', 0.40, 2, 'sword_swing');
      this.world.combat.spawnSlashArc(c.x, c.y - 12, this.aimAngle, sk.range, sk.color, 'slash');
      this._hitMonstersInCone(sk.range, this.atk * sk.mult, {
        crit: Math.random() * 100 < this.luck,
        status: sk.status || null,
        knockback: 16,
        heavy: true
      });
    }
    this.addResonance(8);
    return true;
  }

  _hitMonstersInCone(range, dmg, opts) {
    if (!this.world.monsters) return;
    const c = this.character;
    const monsters = this.world.monsters.monsters;
    for (let i = 0; i < monsters.length; i++) {
      const m = monsters[i];
      if (m.hp <= 0) continue;
      const dx = m.x - c.x;
      const dy = m.y - c.y;
      const dist = Math.hypot(dx, dy);
      if (dist > range + (m.boss ? 22 : 12)) continue;
      // Wide 140-degree front arc check (close overlap <= 26 always connects!)
      const angDiff = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - this.aimAngle), Math.cos(Math.atan2(dy, dx) - this.aimAngle)));
      if (dist <= 26 || angDiff <= 1.25) {
        this.world.combat.damageMonster(m, dmg, c.x, c.y, { ...opts, byHero: true });
      }
    }
  }

  _hitMonstersInRadius(radius, dmg, opts) {
    if (!this.world.monsters) return;
    const c = this.character;
    const monsters = this.world.monsters.monsters;
    for (let i = 0; i < monsters.length; i++) {
      const m = monsters[i];
      if (m.hp <= 0) continue;
      if (Math.hypot(m.x - c.x, m.y - c.y) <= radius + (m.boss ? 22 : 12)) {
        this.world.combat.damageMonster(m, dmg, c.x, c.y, { ...opts, byHero: true });
      }
    }
  }

  toggleLockOn() {
    if (!this.character || !this.world.monsters) return;
    if (this.lockedMonsterId) {
      this.lockedMonsterId = null;
      return;
    }
    const m = this.world.monsters.findNearestMonster(this.character.x, this.character.y, 420);
    if (m) {
      this.lockedMonsterId = m.id;
      this.world.audio?.play('ui_click');
    }
  }

  activateResonance(force = false) {
    const c = this.character;
    if (!c || !this.settings.resonanceForm) return false;
    if (!force && (this.resonanceMeter < 100 || this.resonanceCooldown > 0 || c.resonanceTimer > 0)) {
      if (c.isPlayerControlled && this.world.combat) {
        this.world.combat.spawnFloatText(c.x, c.y - 16, `Resonance ${Math.round(this.resonanceMeter)}%`, '#93c5fd', 0.9);
      }
      return false;
    }

    this.resonanceMeter = 0;
    c.resonanceTimer = 15.0; // +30% speed & +40% dmg for 15s
    this.slowMoTimer = 0.45;
    this.setAnim('resonanceTransform', 0.72, 3, 'resonance_ignite');
    this.recalculateStats(false);

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      this.world.particles.emit(c.x, c.y - 10, Math.cos(a) * 85, Math.sin(a) * 85 - 20, 1.5, 4.2, 0.85, '#fde047', 0.98, 1);
    }
    if (this.world.combat) {
      this.world.combat.spawnSlashArc(c.x, c.y - 12, 0, 86, '#fde047', 'ring');
      this.world.combat.spawnFloatText(c.x, c.y - 18, '⚡ RESONANCE FORM!', '#fde047', 1.4);
      this.world.combat.screenShake = 5.5;
    }
    if (this.settings.visualJuice) this.speedLinesTimer = 0.85;
    return true;
  }

  takeDamage(rawAtk, srcX, srcY, attackerMonster = null) {
    const c = this.character;
    if (!c || this.koTimer > 0) return;
    if (this.dodgeTimer > 0 || this.invulnTimer > 0) {
      this.world.combat?.spawnFloatText(c.x, c.y - 14, 'EVADE!', '#7dd3fc', 0.95);
      return;
    }

    // Perfect Guard / Parry window (<= 0.22s from pressing Guard)
    if (this.guarding && (this.world.time - this.guardStartTime) <= 0.22) {
      this.invulnTimer = 0.35;
      this.addResonance(22);
      if (attackerMonster) {
        attackerMonster.status.stun = 1.6;
        attackerMonster.hitFlash = 0.25;
      }
      this.world.combat?.spawnSlashArc(c.x, c.y - 12, 0, 48, '#fde047', 'ring');
      this.world.combat?.spawnFloatText(c.x, c.y - 18, 'PARRY!', '#fde047', 1.3);
      this.world.audio?.play('parry');
      return;
    }

    const mult = this.guarding ? 0.30 : 1.0;
    const dmg = Math.max(1, Math.round((rawAtk - this.def * 0.5) * mult));
    this.hp = Math.max(0, this.hp - dmg);
    c.hitFlash = 0.18;

    if (this.guarding) {
      this.stamina = Math.max(0, this.stamina - 10);
      this.world.combat?.spawnFloatText(c.x, c.y, `BLOCK ${dmg}`, '#93c5fd', 1.0);
      this.world.audio?.play('block');
      this.addResonance(5);
    } else {
      this.invulnTimer = 0.50; // 0.5 s i-frames
      this.setAnim('hurt', 0.28, 3, 'hurt');
      this.world.combat?.spawnFloatText(c.x, c.y, `-${dmg}`, '#f87171', 1.05);
      this.addResonance(10);
      // Small knockback
      const dx = c.x - srcX;
      const dy = c.y - srcY;
      const len = Math.hypot(dx, dy) || 1;
      this._moveHero((dx / len) * 10, (dy / len) * 10, this.world);
    }

    if (this.hp <= 0) {
      this.koTimer = 2.2;
      this.guarding = false;
      this.setAnim('knockedOut', 2.2, 3, 'ko');
      if (this.world.monsters) {
        for (const m of this.world.monsters.monsters) {
          if (Math.hypot(m.x - c.x, m.y - c.y) < 180) {
            m.backOffTimer = 3.5;
          }
        }
      }
    }
  }

  _respawnAtGuild(world) {
    const c = this.character;
    if (!c) return;
    this.hp = Math.round(this.maxHp * 0.75);
    this.mp = Math.round(this.maxMp * 0.75);
    this.invulnTimer = 1.5;
    const g = world.guilds?.guilds.get(c.currentIslandId) || world.guilds?.guilds.get('concordia');
    const isl = world.islandsById.get(g ? g.islandId : 'concordia');
    if (g) {
      c.currentIslandId = g.islandId;
      c.x = g.x;
      c.y = g.y + 26;
    } else if (isl) {
      c.currentIslandId = isl.id;
      c.x = isl.x;
      c.y = isl.y;
    }
    this.setAnim('idle', 0, 0, 'respawn');
    world.logEvent({
      type: 'incursion',
      text: `${c.name} recovered safely at the ${g ? g.name : 'Concordia Guild Hall'}.`,
      charId: c.id,
      islandId: c.currentIslandId
    });
  }

  heal(amt) {
    this.hp = Math.min(this.maxHp, this.hp + amt);
    if (this.character && this.world.combat) {
      this.world.combat.spawnFloatText(this.character.x, this.character.y, `+${amt}`, '#4ade80', 1.05);
    }
  }

  onMonsterKilled(m) {
    this.gainXp(m.xp);
    this.gold += m.gold;
    this.addResonance(8);
    if (m.drops && m.drops.length > 0 && Math.random() < 0.45) {
      const dropId = m.drops[Math.floor(Math.random() * m.drops.length)];
      this.addItem(dropId, 1);
    }
    if (m.kind === 'Slime' && !this.familiarId && Math.random() < 0.25) {
      this.familiarId = 'baby_slime';
      this.recalculateStats(false);
      this.world.logEvent({
        type: 'friendship',
        text: `${this.character?.name} befriended Pip the Dew Slime as a companion familiar!`,
        charId: this.character?.id
      });
    }
    // Nearby friendly NPCs cheer hero's victory!
    for (let i = 0; i < this.world.characters.length; i++) {
      const o = this.world.characters[i];
      if (!o.isPlayerControlled && o.alignment === 'peaceful' && Math.hypot(o.x - m.x, o.y - m.y) < 160) {
        o.animState = 'emote_cheer';
        o.animTimer = 1.2;
        o.setIcon('heart', 1.4);
      }
    }
  }

  gainXp(amt) {
    this.xp += amt;
    while (this.xp >= this.nextXp) {
      this.xp -= this.nextXp;
      this.level++;
      this.nextXp = Math.round(this.nextXp * 1.35 + 25);
      this.skillPoints++;
      this.recalculateStats(true);
      if (this.character) this.setAnim('levelUp', 1.2, 1, 'level_up');
      if (this.world.combat && this.character) {
        this.world.combat.spawnFloatText(this.character.x, this.character.y - 22, `LEVEL UP! Lv.${this.level}`, '#fde047', 1.35);
      }
      if (this.settings.statusWindow && this.onOpenStatusWindow) {
        this.onOpenStatusWindow();
      }
    }
  }

  grantQuestReward(quest) {
    this.gold += quest.reward.gold;
    this.gainXp(quest.reward.xp);
    this.renown += quest.reward.reputation;
    this.questPoints += (RANKS.indexOf(quest.difficulty) + 1) * 16;
    this.addResonance(25);
    if (quest.reward.item) this.addItem(quest.reward.item, 1);
    if (this.activeQuestId === quest.id) this.activeQuestId = null;
    if (this.character) this.setAnim('victory', 1.4, 1, 'quest_complete');
    if (this.settings.visualJuice) {
      this.questBanner = { title: quest.title, gold: quest.reward.gold, xp: quest.reward.xp, timer: 4.0 };
    }
  }

  // Debug 10-second verification fight: spawns 5 Goblins around hero!
  testFight() {
    const c = this.character;
    if (!c || !this.world.monsters) return 0;
    const isl = this.world.islandsById.get(c.currentIslandId);
    let spawned = 0;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const pt = isl ? isl.clampPoint(c.x + Math.cos(a) * 62, c.y + Math.sin(a) * 62, 18) : { x: c.x + Math.cos(a) * 62, y: c.y + Math.sin(a) * 62 };
      const m = this.world.monsters.spawnMonster({
        kind: i === 2 ? 'GoblinArcher' : 'Goblin',
        islandId: c.currentIslandId,
        x: pt.x,
        y: pt.y
      });
      if (m) spawned++;
    }
    this.world.audio?.play('goblin_cackle');
    return spawned;
  }

  addItem(itemId, count = 1) {
    if (!ITEMS[itemId]) return;
    const found = this.inventory.find((it) => it.id === itemId);
    if (found) found.count += count;
    else this.inventory.push({ id: itemId, count });
  }

  useOrEquipItem(itemId) {
    const it = ITEMS[itemId];
    if (!it) return false;
    const slot = this.inventory.find((x) => x.id === itemId);
    if (!slot || slot.count <= 0) return false;

    if (it.slot === 'consumable' || it.slot === 'meal') {
      if (it.healHp) this.heal(it.healHp);
      if (it.healMp) this.mp = Math.min(this.maxMp, this.mp + it.healMp);
      if (it.buffAtk || it.buffDef || it.buffSpd) {
        this.activeMealBuff = { name: it.name, atk: it.buffAtk || 0, def: it.buffDef || 0, spd: it.buffSpd || 0, timer: it.buffDur || 90 };
        this.recalculateStats(false);
      }
      this.setAnim('eat', 0.65, 1, 'eat_munch');
      slot.count--;
      if (slot.count <= 0) this.inventory = this.inventory.filter((x) => x.count > 0);
      return true;
    }

    if (it.slot === 'weapon' || it.slot === 'armor' || it.slot === 'accessory') {
      const prev = this.equipment[it.slot];
      this.equipment[it.slot] = itemId;
      slot.count--;
      if (slot.count <= 0) this.inventory = this.inventory.filter((x) => x.count > 0);
      if (prev) this.addItem(prev, 1);
      this.recalculateStats(false);
      this.world.audio?.play('item_pickup');
      return true;
    }
    return false;
  }

  cookRecipe(recipe) {
    if (this.gold < recipe.cost) return false;
    for (const [ingId, req] of Object.entries(recipe.ingredients)) {
      const slot = this.inventory.find((x) => x.id === ingId);
      if (!slot || slot.count < req) return false;
    }
    this.gold -= recipe.cost;
    for (const [ingId, req] of Object.entries(recipe.ingredients)) {
      const slot = this.inventory.find((x) => x.id === ingId);
      slot.count -= req;
    }
    this.inventory = this.inventory.filter((x) => x.count > 0);
    this.addItem(recipe.result, 1);
    this.setAnim('cook', 0.9, 1, 'cooking_sizzle');
    return true;
  }

  spendSkillPoint(branchId) {
    const branch = SKILL_TREE_BRANCHES.find((b) => b.id === branchId);
    if (!branch || this.skillPoints <= 0 || this.skillTree[branchId] >= branch.maxPts) return false;
    this.skillPoints--;
    this.skillTree[branchId]++;
    this.recalculateStats(true);
    this.world.audio?.play('status_ping');
    return true;
  }

  canTakeRankExam() {
    const idx = RANKS.indexOf(this.rank);
    if (idx < 0 || idx >= RANKS.length - 1) return false;
    const nextRank = RANKS[idx + 1];
    return this.questPoints >= RANK_THRESHOLDS[nextRank];
  }

  passRankExam() {
    if (!this.canTakeRankExam()) return false;
    const idx = RANKS.indexOf(this.rank);
    this.rank = RANKS[idx + 1];
    this.titles.push(`Rank ${this.rank} Adventurer`);
    this.recalculateStats(true);
    if (this.character) this.setAnim('victory', 1.2, 1, 'rank_up');
    this.world.logEvent({
      type: 'migration',
      text: `${this.character?.name} passed the Guild Rank-Up Exam and attained Rank ${this.rank}!`,
      charId: this.character?.id
    });
    return true;
  }

  raiseBond(npc) {
    if (!this.character || !npc || !this.settings.bonds) return 1;
    const curr = this.character.bonds.get(npc.id) || 0;
    const next = Math.min(5, curr + 1);
    this.character.bonds.set(npc.id, next);
    this.character.friends.add(npc.id);
    this.setAnim('talk', 0.7, 1, 'emote_wave');
    npc.animState = 'emote_wave';
    npc.animTimer = 0.9;
    return next;
  }

  sailToIsland(destIslandId) {
    const c = this.character;
    if (!c || c.currentIslandId === destIslandId || c.state === 'Sailing') return false;
    const isl = this.world.islandsById.get(c.currentIslandId);
    const dest = this.world.islandsById.get(destIslandId);
    if (!isl || !dest) return false;
    c.travelTargetIslandId = destIslandId;
    c.travelReason = 'hero_voyage';
    this.world.requestBoatFor(c);
    this.world.audio?.play('boat_sail');
    return true;
  }

  generateDungeon(islandId, difficulty = 'C') {
    const count = 5 + Math.floor(Math.random() * 4);
    const themes = { abyssal: 'Demon Crypt', stonehammer: 'Ancient Mine', concordia: 'Sunken Vault' };
    const theme = themes[islandId] || 'Forgotten Ruin';
    const roomTypes = ['combat', 'trap', 'treasure', 'shrine'];
    const rooms = [{ idx: 0, type: 'entrance', cleared: true, title: `${theme} Entrance` }];
    for (let i = 1; i < count - 1; i++) {
      const rt = roomTypes[(i + Math.floor(Math.random() * 2)) % roomTypes.length];
      rooms.push({
        idx: i,
        type: rt,
        cleared: false,
        title: rt === 'combat' ? 'Guardian Chamber' : rt === 'trap' ? 'Spike Corridor' : rt === 'treasure' ? 'Gilded Vault' : 'Mana Shrine'
      });
    }
    rooms.push({ idx: count - 1, type: 'boss', cleared: false, title: `${theme} Sanctum (Boss)` });
    this.activeDungeon = { islandId, difficulty, theme, rooms, currentIdx: 0, completed: false };
    return this.activeDungeon;
  }

  serialize() {
    return {
      heroCharId: this.character ? this.character.id : null,
      allyIds: this.summonedAllies.map((a) => a.id),
      classKey: this.classKey,
      level: this.level,
      xp: this.xp,
      nextXp: this.nextXp,
      skillPoints: this.skillPoints,
      gold: this.gold,
      rank: this.rank,
      questPoints: this.questPoints,
      renown: this.renown,
      hp: this.hp,
      mp: this.mp,
      resonanceMeter: this.resonanceMeter,
      skillTree: this.skillTree,
      equipment: this.equipment,
      inventory: this.inventory,
      familiarId: this.familiarId,
      partyIds: this.partyIds,
      activeQuestId: this.activeQuestId,
      titles: this.titles,
      personalBoatUnlocked: this.personalBoatUnlocked,
      settings: this.settings
    };
  }

  deserialize(data) {
    if (!data) return;
    Object.assign(this, {
      classKey: data.classKey || this.classKey,
      level: data.level ?? this.level,
      xp: data.xp ?? this.xp,
      nextXp: data.nextXp ?? this.nextXp,
      skillPoints: data.skillPoints ?? this.skillPoints,
      gold: data.gold ?? this.gold,
      rank: data.rank || this.rank,
      questPoints: data.questPoints ?? this.questPoints,
      renown: data.renown ?? this.renown,
      resonanceMeter: data.resonanceMeter ?? this.resonanceMeter,
      skillTree: data.skillTree || this.skillTree,
      equipment: data.equipment || this.equipment,
      inventory: Array.isArray(data.inventory) ? data.inventory : this.inventory,
      familiarId: data.familiarId ?? this.familiarId,
      partyIds: Array.isArray(data.partyIds) ? data.partyIds : [],
      activeQuestId: data.activeQuestId ?? null,
      titles: Array.isArray(data.titles) ? data.titles : this.titles,
      personalBoatUnlocked: Boolean(data.personalBoatUnlocked)
    });
    if (data.settings) Object.assign(this.settings, data.settings);
    const hc = data.heroCharId ? this.world.charactersById.get(data.heroCharId) : null;
    if (hc) {
      const allies = (data.allyIds || []).map((id) => this.world.charactersById.get(id)).filter(Boolean);
      this.bindHero(hc, this.classKey, allies);
      this.hp = Math.min(this.maxHp, data.hp ?? this.maxHp);
      this.mp = Math.min(this.maxMp, data.mp ?? this.maxMp);
      this.resonanceMeter = data.resonanceMeter ?? 0;
    }
  }
}
