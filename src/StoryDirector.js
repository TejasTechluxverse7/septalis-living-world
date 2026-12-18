// StoryDirector: Summoning Ritual (3 Other-World Heroes), Chapters 1-10, Episode Title Cards, and Endless Arcs

import { ARCHETYPE_NPCS, ENDLESS_ARC_TEMPLATES, STORY_CHAPTERS, SUMMONED_HERO_PRESETS } from './data/story.js';

export class StoryDirector {
  constructor(world) {
    this.world = world;
    this.flags = new Set();
    this.completedChapters = new Set();
    this.currentChapterId = 0;
    this.endlessArcCount = 0;
    this.summonedPool = []; // The 3 summoned heroes created during ritual
    this.summonRitualTimer = 0;
    this.episodeCard = null; // { title, teaser, timer }
    this.tournamentState = null;

    this._checkAccum = 0;
    this._endlessTimer = 45;

    // UI callbacks wired by HUD/ModeManager
    this.onStartDialogue = null;
    this.onOpenSummonPicker = null;
    this.onOpenStatusWindow = null;
    this.onEpisodeCard = null;

    this._spawnArchetypeStranger();
  }

  _spawnArchetypeStranger() {
    const str = ARCHETYPE_NPCS.find((a) => a.key === 'stranger');
    if (!str) return;
    const conc = this.world.islandsById.get('concordia');
    if (!conc) return;
    const pt = conc.getRandomPoi('plaza', Math.random);
    const c = this.world.addCharacterDirect({
      name: str.name,
      species: str.species,
      islandId: 'concordia',
      x: pt.x,
      y: pt.y,
      alignment: 'peaceful',
      reformed: true,
      role: 'Adventurer',
      traits: str.traits,
      thought: 'Keeping quiet watch over Concordia, waiting for the summoned traveler...'
    });
    if (c && this.world.guilds) {
      this.world.guilds.promoteToAdventurer(c, str.classKey || 'Rogue', 'B');
    }
  }

  setFlag(flag, val = true) {
    if (val) this.flags.add(flag);
    else this.flags.delete(flag);
  }

  hasFlag(flag) {
    return this.flags.has(flag);
  }

  // Trigger Summoning Ritual in Concordia Plaza -> spawns 3 modern-clad heroes -> opens picker
  beginSummoningRitual() {
    const conc = this.world.islandsById.get('concordia');
    if (!conc) return;

    this.summonRitualTimer = 4.5;
    this.world.sun.setTimeFraction(0.46);

    // Emit radiant summoning beams & sparkles
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      this.world.particles.emit(
        conc.x + Math.cos(a) * 42,
        conc.y + Math.sin(a) * 42,
        0,
        -30 - Math.random() * 25,
        1.8,
        4,
        1,
        i % 2 === 0 ? '#7dd3fc' : '#fde047',
        0.95,
        1
      );
    }

    if (this.summonedPool.length === 0) {
      this.summonedPool = SUMMONED_HERO_PRESETS.map((preset, idx) => {
        const angle = (idx / 3) * Math.PI * 2 - Math.PI * 0.5;
        const hx = conc.x + Math.cos(angle) * 32;
        const hy = conc.y + Math.sin(angle) * 26 + 20;
        return this.world.addCharacterDirect({
          name: preset.name,
          species: preset.species,
          islandId: 'concordia',
          x: hx,
          y: hy,
          alignment: 'peaceful',
          role: 'Adventurer',
          modernOutfit: preset.modernOutfit,
          isHero: true,
          traits: preset.traits,
          thought: `Summoned to Septalis in my ${preset.outfitName}! What is this glowing Status Window?!`
        });
      }).filter(Boolean);
    }

    this.world.logEvent({
      type: 'festival',
      text: 'The Concordia Summoning Ritual succeeded! Three other-world heroes arrived in Concordia Plaza!',
      islandId: 'concordia'
    });

    if (this.onOpenSummonPicker) {
      this.onOpenSummonPicker(this.summonedPool, SUMMONED_HERO_PRESETS);
    }
  }

  chooseSummonedHero(presetIdx, chosenClass) {
    const heroChar = this.summonedPool[presetIdx] || this.summonedPool[0];
    if (!heroChar) return;
    const allies = this.summonedPool.filter((c) => c.id !== heroChar.id);

    // Promote the other two summoned heroes into autonomous Rival & Ally NPC adventurers!
    allies.forEach((ally, idx) => {
      const p = SUMMONED_HERO_PRESETS.find((x) => x.name === ally.name);
      if (this.world.guilds) {
        this.world.guilds.promoteToAdventurer(ally, p ? p.defaultClass : idx === 0 ? 'Mage' : 'Archer', 'F');
      }
      ally.thought = idx === 0
        ? `Let's see which of us hits Rank A first, ${heroChar.name}!`
        : `I'll explore Concordia and back you up anytime, ${heroChar.name}!`;
    });

    if (this.world.hero) {
      this.world.hero.bindHero(heroChar, chosenClass, allies);
    }

    this.setFlag('summoned_hero_chosen', true);
    this.world.logEvent({
      type: 'spawn',
      text: `${heroChar.name} awakened as a ${chosenClass} under the Hero's Blessing!`,
      charId: heroChar.id,
      islandId: 'concordia'
    });

    if (this.onOpenStatusWindow) {
      this.onOpenStatusWindow();
    }
  }

  update(dt, world) {
    if (this.summonRitualTimer > 0) {
      this.summonRitualTimer = Math.max(0, this.summonRitualTimer - dt);
    }
    if (this.episodeCard) {
      this.episodeCard.timer -= dt;
      if (this.episodeCard.timer <= 0) this.episodeCard = null;
    }

    this._checkAccum += dt;
    if (this._checkAccum < 1.5) return;
    this._checkAccum = 0;

    if (world.dialogue?.active || world.cinematic?.active) return;

    // Check next main story chapter triggers
    for (let i = 0; i < STORY_CHAPTERS.length; i++) {
      const ch = STORY_CHAPTERS[i];
      if (this.completedChapters.has(ch.id)) continue;
      if (!this._isChapterReady(ch, world)) break; // Sequential chapter progression

      this.playChapter(ch);
      break;
    }

    // Endless generated story arcs after Chapter 10 completes!
    if (this.hasFlag('main_story_complete')) {
      this._endlessTimer -= 1.5;
      if (this._endlessTimer <= 0) {
        this._endlessTimer = 65;
        this._triggerEndlessArc(world);
      }
    }
  }

  _isChapterReady(ch, world) {
    const trig = ch.trigger || {};
    if (trig.flag && !this.hasFlag(trig.flag)) return false;
    if (trig.minHeroLevel && (world.hero?.level || 1) < trig.minHeroLevel) return false;
    return true;
  }

  playChapter(ch) {
    this.completedChapters.add(ch.id);
    this.currentChapterId = ch.id;

    if (worldHasEpisodeCards(this.world)) {
      this.episodeCard = { title: ch.episode, teaser: ch.teaser, timer: 4.5 };
      if (this.onEpisodeCard) this.onEpisodeCard(this.episodeCard);
    }

    const runBody = () => {
      if (ch.questSpec && this.world.quests) {
        const isl = this.world.islandsById.get(ch.questSpec.islandId);
        const q = this.world.quests.createQuest({
          ...ch.questSpec,
          targetX: isl ? isl.x + 40 : 3000,
          targetY: isl ? isl.y + 30 : 2000,
          storyFlag: ch.reward?.unlockFlag
        });
        if (q && this.world.hero) {
          if (this.world.questRunner) {
            this.world.questRunner.acceptQuest(q);
          } else {
            this.world.quests.assignToHero(q);
          }
          this.world.hero.activeQuestId = q.id;
        }
      }

      if (ch.reward) {
        if (ch.reward.xp && this.world.hero) this.world.hero.gainXp(ch.reward.xp);
        if (ch.reward.gold && this.world.hero) this.world.hero.gold += ch.reward.gold;
        if (ch.reward.item && this.world.hero) this.world.hero.addItem(ch.reward.item, 1);
        if (ch.reward.triggerTournament) this.runTournamentArc();
        if (ch.reward.unlockFlag && !ch.questSpec) this.setFlag(ch.reward.unlockFlag, true);
      }

      if (this.hasFlag('ending_redeemed')) {
        this._applyRedeemedEnding();
      }
    };

    if (this.onStartDialogue && ch.dialogue) {
      this.onStartDialogue(ch.dialogue, runBody);
    } else {
      runBody();
    }
  }

  advanceChapterDebug() {
    const next = STORY_CHAPTERS.find((c) => !this.completedChapters.has(c.id));
    if (next) {
      this.playChapter(next);
    } else {
      this._triggerEndlessArc(this.world);
    }
  }

  runTournamentArc() {
    const heroName = this.world.hero?.character?.name || 'Hero';
    const rivalName = this.summonedPool[1]?.name || 'Rival';
    this.tournamentState = {
      round: 'Finals',
      bracket: [`${heroName} vs ${rivalName}`, 'Vespera vs Knight Captain'],
      commentator: `Commentator: "Incredible clash in Concordia Arena! ${heroName} unleashes a dazzling finisher!"`
    };
    this.world.triggerFestival();
    this.world.logEvent({
      type: 'festival',
      text: `Concordia Grand Tournament: ${heroName} faced ${rivalName} before roaring crowds!`,
      islandId: 'concordia'
    });
  }

  triggerHotSpringOrBeachEpisode(islandId = 'coralcrest') {
    const isBeach = islandId === 'coralcrest';
    const title = isBeach ? 'Coralcrest Lagoon Beach Episode' : 'Stonehammer Volcanic Hot Spring Episode';
    if (this.world.hero?.character) {
      this.world.hero.heal(this.world.hero.maxHp);
      for (const id of this.world.hero.partyIds) {
        const ally = this.world.charactersById.get(id);
        if (ally) this.world.hero.raiseBond(ally);
      }
    }
    this.world.logEvent({
      type: 'friendship',
      text: `${title}: Hero and allies relaxed peacefully, deepening their party bonds!`,
      islandId
    });
    if (this.onStartDialogue) {
      this.onStartDialogue([
        { speaker: 'Hero', expr: 'happy', text: isBeach ? 'The turquoise tide at Coralcrest is so warm! Even our familiar looks thrilled.' : 'Soaking in Stonehammer’s mineral springs melts every battle ache away!' }
      ]);
    }
  }

  _applyRedeemedEnding() {
    for (const c of this.world.characters) {
      if (c.species === 'Demon' && c.alignment === 'harmful') {
        c.alignment = 'peaceful';
        c.reformed = true;
        c.thought = 'The Abyssal haze lifted—at last, peace between Abyssal Reach and Concordia!';
      }
    }
    this.world.logEvent({
      type: 'festival',
      text: 'The Sun Core of Abyssal Reach is purified! Demons and all peaceful nations celebrate an era of harmony!',
      islandId: 'abyssal'
    });
  }

  _triggerEndlessArc(world) {
    this.endlessArcCount++;
    const tpl = ENDLESS_ARC_TEMPLATES[(this.endlessArcCount - 1) % ENDLESS_ARC_TEMPLATES.length];
    if (worldHasEpisodeCards(world)) {
      this.episodeCard = { title: `${tpl.episode} (#${this.endlessArcCount})`, teaser: tpl.teaser, timer: 4.5 };
      if (this.onEpisodeCard) this.onEpisodeCard(this.episodeCard);
    }
    const isl = world.islandsById.get(tpl.islandId);
    if (world.quests && isl) {
      world.quests.createQuest({
        type: tpl.questType,
        islandId: isl.id,
        targetIslandId: isl.id,
        targetX: isl.x + (Math.random() - 0.5) * 90,
        targetY: isl.y + (Math.random() - 0.5) * 90,
        difficulty: tpl.difficulty,
        giver: 'guild',
        giverName: 'Endless Chronicles'
      });
    }
    world.logEvent({
      type: 'festival',
      text: `New Story Arc: ${tpl.episode} — ${tpl.line}`,
      islandId: tpl.islandId
    });
  }

  serialize() {
    return {
      flags: [...this.flags],
      completedChapters: [...this.completedChapters],
      currentChapterId: this.currentChapterId,
      endlessArcCount: this.endlessArcCount,
      summonedIds: this.summonedPool.map((c) => c.id)
    };
  }

  deserialize(data) {
    if (!data) return;
    this.flags = new Set(data.flags || []);
    this.completedChapters = new Set(data.completedChapters || []);
    this.currentChapterId = data.currentChapterId || 0;
    this.endlessArcCount = data.endlessArcCount || 0;
    this.summonedPool = (data.summonedIds || []).map((id) => this.world.charactersById.get(id)).filter(Boolean);
  }
}

function worldHasEpisodeCards(world) {
  return world.hero ? world.hero.settings.episodeCards !== false : true;
}
