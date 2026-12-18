// World-State-Driven Quest System (cap 20 open quests, shared by NPC adventurers and Player)

import { DIFFICULTY_MULTS, MAX_OPEN_QUESTS, QUEST_TEMPLATES } from './data/quests.js';
import { RANKS } from './data/skills.js';

let nextQuestId = 1;

export class QuestSystem {
  constructor(world) {
    this.world = world;
    this.quests = []; // all open + recently completed
    this._scanAccum = 0;

    // Seed initial quests based on starting world state
    this.refreshWorldQuests();
  }

  get openQuests() {
    return this.quests.filter((q) => q.status === 'Posted' || q.status === 'Accepted' || q.status === 'InProgress');
  }

  getPostedForBoard() {
    return this.quests.filter((q) => q.status === 'Posted');
  }

  getQuest(id) {
    return this.quests.find((q) => q.id === id) || null;
  }

  update(dt, world) {
    this._scanAccum += dt;
    if (this._scanAccum < 3.0) return;
    this._scanAccum = 0;

    // Expire overdue quests & penalize kingdom morale
    const day = world.sun.day;
    for (let i = 0; i < this.quests.length; i++) {
      const q = this.quests[i];
      if ((q.status === 'Posted' || q.status === 'Accepted' || q.status === 'InProgress') && day > q.deadlineDay && !q.storyFlag) {
        q.status = 'Expired';
        const k = world.kingdoms?.getByIsland(q.islandId);
        if (k) k.morale = Math.max(10, k.morale - 5);
        if (world.invasions) world.invasions.threatLevel = Math.min(100, world.invasions.threatLevel + 2);
        world.logEvent({
          type: 'incursion',
          text: `Quest expired: "${q.title}" in ${world.islandsById.get(q.islandId)?.name}—morale slipped.`,
          islandId: q.islandId
        });
      }
    }

    // Prune old archived quests to keep list compact
    if (this.quests.length > 48) {
      this.quests = this.quests.filter((q) => q.status === 'Posted' || q.status === 'Accepted' || q.status === 'InProgress').slice(0, 20);
    }

    this.refreshWorldQuests();
  }

  refreshWorldQuests() {
    const open = this.openQuests;
    if (open.length >= MAX_OPEN_QUESTS) return;

    const world = this.world;

    // 1. Check active monster camps -> ClearCamp quest
    if (world.monsters && world.monsters.camps.length > 0) {
      for (const camp of world.monsters.camps) {
        if (this.openQuests.length >= MAX_OPEN_QUESTS) break;
        const already = this.openQuests.some((q) => q.campId === camp.id);
        if (!already) {
          this.createQuest({
            type: 'ClearCamp',
            islandId: camp.islandId,
            targetIslandId: camp.islandId,
            targetX: camp.x,
            targetY: camp.y,
            campId: camp.id,
            targetKind: camp.bossKind || 'Goblin',
            targetCount: 3,
            difficulty: camp.bossKind === 'DemonKnight' ? 'B' : camp.bossKind === 'Wyvern' ? 'B' : 'D',
            giver: 'guild',
            giverName: 'Guild Board',
            customTitle: `Clear ${camp.name}`
          });
        }
      }
    }

    // 2. Check besieged / low-security kingdoms -> DefendVillage quest
    if (world.kingdoms) {
      for (const k of world.kingdoms.kingdoms) {
        if (this.openQuests.length >= MAX_OPEN_QUESTS) break;
        if (k.security < 64) {
          const already = this.openQuests.some((q) => q.type === 'DefendVillage' && q.islandId === k.islandId);
          if (!already) {
            this.postRulerQuest(k, world.islandsById.get(k.islandId), 'DefendVillage');
          }
        }
      }
    }

    // 3. Check roaming bosses -> SlayBoss
    if (world.monsters) {
      for (const m of world.monsters.monsters) {
        if (this.openQuests.length >= MAX_OPEN_QUESTS) break;
        if (m.boss && m.hp > 0) {
          const already = this.openQuests.some((q) => q.monsterId === m.id);
          if (!already) {
            this.createQuest({
              type: 'SlayBoss',
              islandId: m.islandId || 'concordia',
              targetIslandId: m.islandId || 'concordia',
              targetX: m.x,
              targetY: m.y,
              monsterId: m.id,
              targetKind: m.kind,
              targetCount: 1,
              difficulty: 'S',
              giver: 'ruler',
              giverName: 'Council Decree',
              customTitle: `Slay ${m.name}!`
            });
          }
        }
      }
    }

    // 4. Fill remaining open board slots from organic island needs (GatherHerbs, DeliverItem, EscortCaravan, ScoutRuins, HuntMonsters, DungeonRun)
    const fallbackTypes = ['HuntMonsters', 'GatherHerbs', 'DeliverItem', 'EscortCaravan', 'ScoutRuins', 'RescueVillager', 'DungeonRun', 'Investigate'];
    const peacefulIsles = world.islands.filter((isl) => !isl.isHostile);
    let safety = 0;
    while (this.openQuests.length < 10 && safety < 24) {
      safety++;
      const isl = peacefulIsles[Math.floor(Math.random() * peacefulIsles.length)];
      const dest = peacefulIsles[Math.floor(Math.random() * peacefulIsles.length)];
      const type = fallbackTypes[Math.floor(Math.random() * fallbackTypes.length)];
      const diffPool = type === 'DungeonRun' ? ['C', 'B'] : type === 'GatherHerbs' || type === 'DeliverItem' ? ['F', 'E'] : ['F', 'E', 'D', 'C'];
      const difficulty = diffPool[Math.floor(Math.random() * diffPool.length)];
      const pt = isl.getRandomPoi('explore', Math.random);

      this.createQuest({
        type,
        islandId: isl.id,
        targetIslandId: type === 'DeliverItem' || type === 'EscortCaravan' ? dest.id : isl.id,
        targetX: pt.x,
        targetY: pt.y,
        targetKind: type === 'HuntMonsters' ? (Math.random() < 0.5 ? 'Slime' : 'Goblin') : null,
        targetCount: type === 'HuntMonsters' ? 3 : type === 'GatherHerbs' ? 3 : 1,
        difficulty,
        giver: Math.random() < 0.4 ? 'villager' : 'guild',
        giverName: Math.random() < 0.4 ? `${isl.name} Merchant` : 'Adventurer Guild'
      });
    }
  }

  postRulerQuest(kingdom, isl, forceType = null) {
    if (this.openQuests.length >= MAX_OPEN_QUESTS || !isl) return null;
    const type = forceType || (kingdom.security < 58 ? 'DefendVillage' : Math.random() < 0.5 ? 'HuntMonsters' : 'GatherHerbs');
    const pt = isl.getRandomPoi('plaza', Math.random);
    return this.createQuest({
      type,
      islandId: isl.id,
      targetIslandId: isl.id,
      targetX: pt.x,
      targetY: pt.y,
      targetKind: type === 'DefendVillage' ? 'Goblin' : 'DireWolf',
      targetCount: type === 'DefendVillage' ? 3 : 2,
      difficulty: type === 'DefendVillage' ? 'C' : 'D',
      giver: 'ruler',
      giverName: kingdom.name
    });
  }

  createQuest({
    type,
    islandId,
    targetIslandId = null,
    targetX,
    targetY,
    targetKind = null,
    targetCount = 1,
    difficulty = 'F',
    giver = 'guild',
    giverName = 'Guild Board',
    customTitle = null,
    storyFlag = null,
    campId = null,
    monsterId = null
  }) {
    if (this.openQuests.length >= MAX_OPEN_QUESTS && !storyFlag) return null;

    const tmpl = QUEST_TEMPLATES[type] || QUEST_TEMPLATES.HuntMonsters;
    const isl = this.world.islandsById.get(islandId);
    const dest = this.world.islandsById.get(targetIslandId || islandId);
    const mult = DIFFICULTY_MULTS[difficulty] || DIFFICULTY_MULTS.F;

    const rawTitle = customTitle || tmpl.titles[Math.floor(Math.random() * tmpl.titles.length)];
    const title = rawTitle
      .replace('{island}', isl ? isl.name : islandId)
      .replace('{target}', dest ? dest.name : 'Concordia')
      .replace('{camp}', 'Monster Camp')
      .replace('{boss}', targetKind || 'Boss');

    const desc = tmpl.desc
      .replace('{island}', isl ? isl.name : islandId)
      .replace('{target}', dest ? dest.name : 'Concordia')
      .replace('{camp}', 'raider camp');

    const rewardItems = ['herb_potion', 'mana_elixir', 'honey_bread', 'iron_blade', 'lucky_charm'];
    const quest = {
      id: nextQuestId++,
      title,
      type,
      giver,
      giverName,
      islandId,
      targetIslandId: targetIslandId || islandId,
      targetX: targetX ?? (dest ? dest.x : 3000),
      targetY: targetY ?? (dest ? dest.y : 2000),
      targetKind,
      targetCount,
      progress: 0,
      difficulty,
      reward: {
        gold: Math.round(tmpl.baseGold * mult.gold),
        xp: Math.round(tmpl.baseXp * mult.xp),
        item: mult.rankIdx >= 2 || Math.random() < 0.45 ? rewardItems[Math.floor(Math.random() * rewardItems.length)] : null,
        reputation: tmpl.baseRep + mult.rankIdx * 2
      },
      deadlineDay: this.world.sun.day + tmpl.deadlineDays,
      status: 'Posted', // Posted | Accepted | InProgress | Completed | Failed | Expired
      assignedPartyId: null,
      assignedToHero: false,
      description: desc,
      storyFlag,
      campId,
      monsterId
    };

    this.quests.unshift(quest);
    return quest;
  }

  assignToParty(quest, partyId) {
    if (!quest || quest.status !== 'Posted') return false;
    quest.status = 'Accepted';
    quest.assignedPartyId = partyId;
    return true;
  }

  assignToHero(quest) {
    if (!quest || quest.status !== 'Posted') return false;
    quest.status = 'InProgress';
    quest.assignedToHero = true;
    return true;
  }

  recordProgress(quest, amt = 1) {
    if (!quest || quest.status === 'Completed' || quest.status === 'Failed') return;
    quest.status = 'InProgress';
    quest.progress = Math.min(quest.targetCount, quest.progress + amt);
  }

  completeQuest(quest, partyMembers = [], isHero = false) {
    if (!quest || quest.status === 'Completed') return;
    quest.status = 'Completed';
    quest.progress = quest.targetCount;

    const k = this.world.kingdoms?.getByIsland(quest.islandId);
    if (k) {
      k.morale = Math.min(100, k.morale + 5);
      k.security = Math.min(100, k.security + 6);
      k.reputation = Math.min(100, k.reputation + 4);
    }

    if (this.world.invasions) {
      this.world.invasions.threatLevel = Math.max(0, this.world.invasions.threatLevel - 4);
    }

    if (quest.storyFlag && this.world.story) {
      this.world.story.setFlag(quest.storyFlag, true);
    }

    if (isHero && this.world.hero) {
      this.world.hero.grantQuestReward(quest);
    } else if (partyMembers.length > 0) {
      const splitGold = Math.max(5, Math.round(quest.reward.gold / partyMembers.length));
      const splitXp = Math.max(8, Math.round(quest.reward.xp / partyMembers.length));
      const qp = (RANKS.indexOf(quest.difficulty) + 1) * 14;
      for (const m of partyMembers) {
        if (!m.adv) continue;
        m.adv.gold += splitGold;
        m.adv.xp += splitXp;
        m.adv.questPoints += qp;
        m.adv.renown += quest.reward.reputation;
        m.adv.activeQuestId = null;
        m.adv.partyId = null;
        // Level up NPC adventurers too!
        if (m.adv.xp >= m.adv.level * 50) {
          m.adv.xp -= m.adv.level * 50;
          m.adv.level++;
          m.adv.maxHp += 14;
          m.adv.hp = m.adv.maxHp;
          m.adv.attack += 3;
          m.adv.defense += 1;
        }
      }
      // Grow friendships within the party!
      for (let i = 0; i < partyMembers.length; i++) {
        for (let j = i + 1; j < partyMembers.length; j++) {
          partyMembers[i].friends.add(partyMembers[j].id);
          partyMembers[j].friends.add(partyMembers[i].id);
        }
      }
    }

    this.world.logEvent({
      type: 'trade',
      text: `Quest Complete: "${quest.title}"! Paid ${quest.reward.gold}g (${quest.difficulty}-Rank).`,
      charId: isHero ? this.world.hero?.character?.id : partyMembers[0]?.id,
      islandId: quest.islandId
    });
  }

  serialize() {
    return this.openQuests.slice(0, MAX_OPEN_QUESTS);
  }

  deserialize(saved) {
    if (!Array.isArray(saved)) return;
    this.quests = saved.map((q) => ({ ...q }));
  }
}
