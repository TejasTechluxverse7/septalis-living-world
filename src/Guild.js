// Adventurer Guilds (Concordia Main + 4 Branches), Autonomous Guildmasters, Parties, and Rank-Up Exams

import { BRANCH_GUILD_ISLANDS } from './data/kingdoms.js';
import { CLASSES, RANKS, RANK_THRESHOLDS } from './data/skills.js';
import { ARCHETYPE_NPCS } from './data/story.js';
import { generateName } from './CharacterAI.js';

let nextPartyId = 1;
const CLASS_KEYS = Object.keys(CLASSES);

export class GuildManager {
  constructor(world) {
    this.world = world;
    this.guilds = new Map(); // islandId -> { islandId, name, isMain, reputation, masterId, x, y }
    this.parties = new Map(); // partyId -> { id, leaderId, memberIds, questId, state, targetX, targetY }
    this._partyAccum = 0;

    this._initGuilds();
    this._convertInitialAdventurers();
  }

  _initGuilds() {
    for (const islId of BRANCH_GUILD_ISLANDS) {
      const isl = this.world.islandsById.get(islId);
      if (!isl) continue;
      const isMain = islId === 'concordia';
      const hallPt = isl.getRandomPoi('work', Math.random);

      const mentorDef = isMain ? ARCHETYPE_NPCS.find((a) => a.key === 'mentor') : null;
      const master = this.world.addCharacterDirect({
        name: mentorDef ? mentorDef.name : `Guildmaster ${generateName(isl.species || 'Human', Math.random)}`,
        species: isl.species || 'Human',
        islandId: islId,
        x: hallPt.x,
        y: hallPt.y,
        role: 'Guildmaster',
        guildId: islId,
        traits: mentorDef ? mentorDef.traits : ['wise', 'brave'],
        thought: `Managing quest contracts at the ${isl.name} Adventurer Guild.`
      });

      this.guilds.set(islId, {
        islandId: islId,
        name: isMain ? 'Concordia Grand Guild' : `${isl.name} Guild Hall`,
        isMain,
        reputation: isMain ? 95 : 70,
        masterId: master ? master.id : null,
        x: hallPt.x,
        y: hallPt.y
      });
    }
  }

  _convertInitialAdventurers() {
    // Convert ~32 peaceful residents across the world into Adventurers
    let count = 0;
    for (let i = 0; i < this.world.characters.length && count < 34; i++) {
      const c = this.world.characters[i];
      if (c.alignment !== 'peaceful' || c.role === 'Ruler' || c.role === 'Guildmaster') continue;
      const onGuildIsle = this.guilds.has(c.homeIslandId);
      if ((onGuildIsle && i % 3 === 0) || i % 6 === 0) {
        this.promoteToAdventurer(c, CLASS_KEYS[count % CLASS_KEYS.length], count < 6 ? 'D' : count < 14 ? 'E' : 'F');
        count++;
      }
    }
  }

  promoteToAdventurer(char, classKey = 'Warrior', rank = 'F') {
    const cls = CLASSES[classKey] || CLASSES.Warrior;
    const rankIdx = Math.max(0, RANKS.indexOf(rank));
    const lvl = 1 + rankIdx * 2;
    char.role = 'Adventurer';
    char.adv = {
      classKey,
      rank,
      level: lvl,
      xp: 0,
      hp: cls.baseHp + rankIdx * 24,
      maxHp: cls.baseHp + rankIdx * 24,
      mp: cls.baseMp + rankIdx * 10,
      maxMp: cls.baseMp + rankIdx * 10,
      attack: cls.baseAtk + rankIdx * 4,
      defense: cls.baseDef + rankIdx * 2,
      gold: 35 + rankIdx * 45,
      equipment: { weapon: null, armor: null, accessory: null },
      partyId: null,
      renown: rankIdx * 25,
      questPoints: RANK_THRESHOLDS[rank] || 0,
      activeQuestId: null,
      kills: 0
    };
    char.thought = `Rank ${rank} ${classKey}, ready to check the Guild Quest Board!`;
    return char.adv;
  }

  update(dt, world) {
    this._partyAccum += dt;
    if (this._partyAccum < 1.5) return;
    this._partyAccum = 0;

    // Clean up dissolved or finished parties (in-place without .filter array churn)
    for (const [pid, party] of this.parties) {
      for (let k = party.memberIds.length - 1; k >= 0; k--) {
        const m = world.charactersById.get(party.memberIds[k]);
        if (!m || !m.adv || m.adv.partyId !== pid || m.isPlayerControlled) {
          party.memberIds.splice(k, 1);
        }
      }
      if (party.memberIds.length === 0) {
        this.parties.delete(pid);
        continue;
      }
      if (!party.memberIds.includes(party.leaderId)) {
        party.leaderId = party.memberIds[0];
      }
      const q = world.quests?.getQuest(party.questId);
      if (!q || q.status === 'Completed' || q.status === 'Expired' || q.status === 'Failed') {
        for (const id of party.memberIds) {
          const m = world.charactersById.get(id);
          if (m && m.adv) {
            m.adv.partyId = null;
            m.adv.activeQuestId = null;
          }
        }
        this.parties.delete(pid);
      }
    }
  }

  // Adventurer Utility AI hook called from CharacterAI.decide()
  decideAdventurer(c, world) {
    if (!c.adv) return false;
    const adv = c.adv;

    // 1. Heal / Rest at Tavern if injured or exhausted
    if (adv.hp < adv.maxHp * 0.45 || c.needs.energy < 0.24) {
      const guild = this.guilds.get(c.currentIslandId) || this.guilds.get('concordia');
      c.goal = 'RestAtTavern';
      c.goalLabel = 'Resting at Guild Tavern';
      c.thought = `HP is low (${Math.round(adv.hp)}/${adv.maxHp})—resting at the Guild Tavern to recover.`;
      c.targetX = guild.x + (Math.random() - 0.5) * 35;
      c.targetY = guild.y + (Math.random() - 0.5) * 35;
      c.state = 'Walking';
      c.actionTimer = 8;
      c.commitUntil = world.time + 8;
      adv.hp = Math.min(adv.maxHp, adv.hp + adv.maxHp * 0.35);
      adv.mp = adv.maxMp;
      return true;
    }

    // 2. Rank-Up Exam if questPoints passed next rank threshold!
    const currRankIdx = RANKS.indexOf(adv.rank);
    if (currRankIdx >= 0 && currRankIdx < RANKS.length - 1) {
      const nextRank = RANKS[currRankIdx + 1];
      if (adv.questPoints >= RANK_THRESHOLDS[nextRank]) {
        const guild = this.guilds.get(c.currentIslandId);
        if (guild) {
          adv.rank = nextRank;
          adv.level += 1;
          adv.maxHp += 22;
          adv.hp = adv.maxHp;
          adv.attack += 4;
          adv.defense += 2;
          c.goal = 'RankExam';
          c.goalLabel = `Passed Rank ${nextRank} Exam!`;
          c.thought = `Passed the Guildmaster's trial! Promoted to Rank ${nextRank} ${adv.classKey}!`;
          c.targetX = guild.x;
          c.targetY = guild.y + 18;
          c.state = 'Doing';
          c.actionTimer = 5;
          c.commitUntil = world.time + 6;
          c.setIcon('heart', 3);
          world.logEvent({
            type: 'migration',
            text: `${c.name} (${adv.classKey}) passed the Guild exam and rose to Rank ${nextRank}!`,
            charId: c.id,
            islandId: c.currentIslandId
          });
          return true;
        }
      }
    }

    // 3. Shop gear upgrade if holding enough gold
    if (adv.gold >= 90 && !adv.equipment.weapon && Math.random() < 0.35) {
      adv.gold -= 65;
      adv.equipment.weapon = 'iron_blade';
      adv.attack += 7;
      c.goal = 'Shop';
      c.goalLabel = 'Buying new equipment';
      c.thought = `Saved ${adv.gold + 65}g from quests—upgraded my gear at the Guild quartermaster!`;
      c.state = 'Doing';
      c.actionTimer = 5;
      c.commitUntil = world.time + 5;
      return true;
    }

    // 4. Execute Active Quest if assigned
    if (adv.activeQuestId && world.quests) {
      const q = world.quests.getQuest(adv.activeQuestId);
      if (!q || q.status === 'Completed' || q.status === 'Failed' || q.status === 'Expired') {
        adv.activeQuestId = null;
        adv.partyId = null;
      } else {
        return this._pursueQuest(c, q, world);
      }
    }

    // 5. Check Guild Quest Board & Form Party!
    if (world.quests && Math.random() < 0.72) {
      const boardQuests = world.quests.getPostedForBoard();
      if (boardQuests.length > 0) {
        const myRankIdx = RANKS.indexOf(adv.rank);
        const ambitious = c.hasTrait('ambitious');
        const brave = c.hasTrait('aggressive') || c.hasTrait('wanderer');

        let bestQ = null;
        let bestScore = -1;
        for (const q of boardQuests) {
          const qRankIdx = RANKS.indexOf(q.difficulty);
          if (qRankIdx > myRankIdx + (ambitious ? 1 : 0)) continue;
          let score = q.reward.gold * 0.02 + (q.islandId === c.currentIslandId ? 1.5 : 0.4);
          if (ambitious) score *= 1 + qRankIdx * 0.25;
          if (brave && (q.type === 'ClearCamp' || q.type === 'DefendVillage' || q.type === 'SlayBoss')) score *= 1.55;
          if (!brave && (q.type === 'GatherHerbs' || q.type === 'DeliverItem')) score *= 1.4;
          score += Math.random() * 0.4;
          if (score > bestScore) {
            bestScore = score;
            bestQ = q;
          }
        }

        if (bestQ) {
          const party = this._formPartyForQuest(c, bestQ, world);
          world.quests.assignToParty(bestQ, party.id);
          const why = ambitious
            ? `ambitious for higher pay (${bestQ.reward.gold}g)`
            : brave
            ? 'eager to battle threats'
            : 'seeking steady guild renown';
          c.goal = 'AcceptQuest';
          c.goalLabel = `Quest: ${bestQ.title}`;
          c.thought = `Rank ${adv.rank}, ${why}, picked "${bestQ.title}" with a ${party.memberIds.length}-member party!`;
          c.commitUntil = world.time + 2;
          return true;
        }
      }
    }

    // 6. Occasional Guild Training
    if (Math.random() < 0.22 && this.guilds.has(c.currentIslandId)) {
      const guild = this.guilds.get(c.currentIslandId);
      c.goal = 'Train';
      c.goalLabel = 'Training at Guild yard';
      c.thought = `Sparring at the ${guild.name} yard to sharpen my ${adv.classKey} skills.`;
      c.targetX = guild.x + (Math.random() - 0.5) * 40;
      c.targetY = guild.y + 24 + (Math.random() - 0.5) * 20;
      c.state = 'Walking';
      c.actionTimer = 7;
      c.commitUntil = world.time + 8;
      adv.xp += 8;
      return true;
    }

    return false;
  }

  _formPartyForQuest(leader, quest, world) {
    const pid = nextPartyId++;
    const memberIds = [leader.id];
    leader.adv.partyId = pid;
    leader.adv.activeQuestId = quest.id;

    // Recruit 1-3 free nearby adventurers with complementary classes (indexed scan, zero .filter/.sort)
    if (!this._partyCandBuf) this._partyCandBuf = [];
    const candidates = this._partyCandBuf;
    candidates.length = 0;
    const usedClasses = new Set([leader.adv.classKey]);
    for (let i = 0; i < world.characters.length; i++) {
      const o = world.characters[i];
      if (
        o.id !== leader.id &&
        o.adv &&
        !o.adv.activeQuestId &&
        !o.adv.partyId &&
        !o.isPlayerControlled &&
        o.currentIslandId === leader.currentIslandId &&
        o.state !== 'Sailing'
      ) {
        if (!usedClasses.has(o.adv.classKey)) candidates.unshift(o);
        else candidates.push(o);
      }
    }

    for (let i = 0; i < candidates.length && memberIds.length < 3; i++) {
      const m = candidates[i];
      usedClasses.add(m.adv.classKey);
      m.adv.partyId = pid;
      m.adv.activeQuestId = quest.id;
      m.goal = 'FormParty';
      m.goalLabel = `Party with ${leader.name}`;
      m.thought = `Teaming up with ${leader.name} (${leader.adv.rank}-Rank) for "${quest.title}"!`;
      m.commitUntil = world.time + 4;
      memberIds.push(m.id);
    }

    const party = {
      id: pid,
      leaderId: leader.id,
      memberIds,
      questId: quest.id,
      state: 'Travel'
    };
    this.parties.set(pid, party);
    return party;
  }

  _pursueQuest(c, q, world) {
    const party = this.parties.get(c.adv.partyId);
    const isLeader = !party || party.leaderId === c.id;
    const leader = party ? world.charactersById.get(party.leaderId) : c;

    // If quest is ready to report -> return to nearest Guild Hall
    if (q.progress >= q.targetCount) {
      const guild = this.guilds.get(c.currentIslandId) || this.guilds.get('concordia');
      if (c.currentIslandId !== guild.islandId) {
        c._startSeaTrip(world, guild.islandId, 'quest', `Quest objective complete! Sailing to ${guild.name} to collect our reward.`);
        return true;
      }
      const d = Math.hypot(c.x - guild.x, c.y - guild.y);
      if (d < 46) {
        if (!this._memberBuf) this._memberBuf = [];
        const members = this._memberBuf;
        members.length = 0;
        if (party) {
          for (let k = 0; k < party.memberIds.length; k++) {
            const mem = world.charactersById.get(party.memberIds[k]);
            if (mem) members.push(mem);
          }
        } else {
          members.push(c);
        }
        world.quests.completeQuest(q, members, false);
        c.goal = 'ReturnAndReport';
        c.goalLabel = 'Reported Quest Success!';
        c.thought = `Collected ${q.reward.gold}g reward from the Guild for "${q.title}"!`;
        c.setIcon('heart', 3);
        c.commitUntil = world.time + 4;
        return true;
      }
      c.goal = 'ReturnAndReport';
      c.goalLabel = 'Returning to Guild';
      c.thought = `Objective done! Heading back to ${guild.name} to claim our bounty.`;
      c.targetX = guild.x;
      c.targetY = guild.y;
      c.state = 'Walking';
      c.commitUntil = world.time + 5;
      return true;
    }

    // Need to sail to quest target island?
    const destId = q.targetIslandId || q.islandId;
    if (c.currentIslandId !== destId) {
      c._startSeaTrip(world, destId, 'quest', `Sailing to ${world.islandsById.get(destId)?.name} to carry out "${q.title}".`);
      return true;
    }

    // On target island: follow leader in formation OR fight nearby monsters / complete objective
    if (!isLeader && leader && leader.currentIslandId === c.currentIslandId && leader.state !== 'Sailing') {
      const idx = party.memberIds.indexOf(c.id);
      const offsets = [[-22, 16], [22, 16], [0, 28]];
      const off = offsets[(idx - 1) % offsets.length] || [20, 15];
      c.goal = 'TravelToQuest';
      c.goalLabel = `Following ${leader.name}`;
      c.thought = `Advancing in formation with ${leader.name} on "${q.title}".`;
      c.targetX = leader.x + off[0];
      c.targetY = leader.y + off[1];
      c.state = 'Walking';
      c.commitUntil = world.time + 2;
      return true;
    }

    // Look for monster targets if combat quest
    if (world.monsters && (q.type === 'HuntMonsters' || q.type === 'ClearCamp' || q.type === 'DefendVillage' || q.type === 'SlayBoss' || q.type === 'DungeonRun')) {
      const nearM = world.monsters.findNearestMonster(c.x, c.y, 380, q.islandId);
      if (nearM) {
        c.goal = 'FightMonsters';
        c.goalLabel = `Fighting ${nearM.name}`;
        c.thought = `Engaging ${nearM.name} to complete "${q.title}"!`;
        c.targetX = nearM.x;
        c.targetY = nearM.y;
        c.state = 'Walking';
        c.commitUntil = world.time + 2.5;
        return true;
      }
    }

    // Non-combat quest or approaching target waypoint
    const dist = Math.hypot(c.x - q.targetX, c.y - q.targetY);
    if (dist < 42) {
      world.quests.recordProgress(q, 1);
      c.goal = 'Doing';
      c.goalLabel = `Completing ${q.type}`;
      c.thought = `Making progress on "${q.title}" (${q.progress}/${q.targetCount})!`;
      c.state = 'Doing';
      c.actionTimer = 4;
      c.commitUntil = world.time + 4;
    } else {
      c.goal = 'TravelToQuest';
      c.goalLabel = `Heading to ${q.title}`;
      c.thought = `Traveling toward the objective for "${q.title}".`;
      c.targetX = q.targetX;
      c.targetY = q.targetY;
      c.state = 'Walking';
      c.commitUntil = world.time + 4;
    }
    return true;
  }

  tickAdventurer(c, dt, world) {
    // Passive MP regen and smooth quest engagement when near target monster
    if (c.adv.mp < c.adv.maxMp) {
      c.adv.mp = Math.min(c.adv.maxMp, c.adv.mp + dt * 2.5);
    }
    if (c.goal === 'FightMonsters' && world.monsters) {
      const m = world.monsters.findNearestMonster(c.x, c.y, 260, c.currentIslandId);
      if (m) {
        c.targetX = m.x;
        c.targetY = m.y;
      }
    }
  }

  serialize() {
    const guildData = [];
    for (const [id, g] of this.guilds) {
      guildData.push({ islandId: id, reputation: g.reputation });
    }
    return { guilds: guildData };
  }

  deserialize(data) {
    if (!data || !Array.isArray(data.guilds)) return;
    for (const gd of data.guilds) {
      const g = this.guilds.get(gd.islandId);
      if (g) g.reputation = gd.reputation ?? g.reputation;
    }
  }
}
