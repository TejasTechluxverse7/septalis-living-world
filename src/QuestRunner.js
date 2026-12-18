// QuestRunner: Translates Accepted Quests into Ordered Runnable Steps, World Objective Spawns, Gather Nodes & Work Stations

import { RANKS } from './data/skills.js';

let nextNodeId = 1;

export class QuestRunner {
  constructor(world) {
    this.world = world;
    this.nodes = []; // Interactable gather nodes, clue shrines, and town work stations
    this.lastQuestError = null;
    this.toast = null; // { text, color, timer }
    this.waypoint = null; // { x, y, islandId, label, kind }

    this._seedIslandNodes();
  }

  _seedIslandNodes() {
    this.nodes = [];
    for (const isl of this.world.islands) {
      if (isl.isHostile) {
        this._addNode({ kind: 'OreVein', anim: 'mine', sound: 'pickaxe_clink', label: 'Obsidian Ore Vein', islandId: isl.id, x: isl.x - 45, y: isl.y + 52, rewardGold: 18, rewardXp: 15 });
        continue;
      }

      const dock = isl.docks[0];
      if (dock) {
        this._addNode({ kind: 'FishSpot', anim: 'fish', sound: 'fishing_splash', label: 'Cast Fishing Line', islandId: isl.id, x: dock.landX + 12, y: dock.landY - 10, rewardItem: 'honey_bread', rewardGold: 14, rewardXp: 14, persistent: true });
      }

      const wPoi = isl.pois.work[0] || { x: isl.x - 42, y: isl.y + 24 };
      const pPoi = isl.pois.plaza[0] || { x: isl.x + 28, y: isl.y + 18 };
      const ePoi = isl.pois.explore[0] || { x: isl.x + 70, y: isl.y - 45 };

      this._addNode({ kind: 'ForgeAnvil', anim: 'craft', sound: 'anvil_hammer', label: 'Blacksmith Anvil Work', islandId: isl.id, x: wPoi.x, y: wPoi.y, rewardGold: 18, rewardXp: 16, persistent: true });
      this._addNode({ kind: 'TavernStove', anim: 'cook', sound: 'cooking_sizzle', label: 'Cook Meal at Tavern', islandId: isl.id, x: pPoi.x, y: pPoi.y, rewardItem: 'honey_bread', rewardGold: 12, rewardXp: 14, persistent: true });

      // Ambient gatherables around island outskirts
      this._addNode({ kind: 'HerbPatch', anim: 'gather', sound: 'gather_rustle', label: 'Gather Silverleaf Herbs', islandId: isl.id, x: ePoi.x, y: ePoi.y, rewardItem: 'silver_herb', rewardXp: 10 });
      this._addNode({ kind: 'TimberLog', anim: 'chop', sound: 'axe_chop', label: 'Chop Timber', islandId: isl.id, x: ePoi.x - 48, y: ePoi.y + 32, rewardGold: 12, rewardXp: 12 });
      if (isl.id === 'stonehammer' || isl.id === 'gromgar') {
        this._addNode({ kind: 'OreVein', anim: 'mine', sound: 'pickaxe_clink', label: 'Mine Mithril Ore', islandId: isl.id, x: isl.x + 62, y: isl.y - 28, rewardGold: 22, rewardXp: 18 });
      }
      if (isl.id === 'valoria') {
        this._addNode({ kind: 'FarmCrop', anim: 'gather', sound: 'gather_rustle', label: 'Harvest Golden Wheat', islandId: isl.id, x: isl.x - 75, y: isl.y + 42, rewardItem: 'honey_bread', rewardGold: 15, rewardXp: 14, persistent: true });
      }
    }
  }

  _addNode(cfg) {
    if (this.nodes.length >= 90) return null;
    const isl = this.world.islandsById.get(cfg.islandId);
    const pos = isl ? isl.clampPoint(cfg.x, cfg.y, 20) : { x: cfg.x, y: cfg.y };
    const node = {
      id: nextNodeId++,
      kind: cfg.kind,
      anim: cfg.anim || 'gather',
      sound: cfg.sound || 'gather_rustle',
      label: cfg.label,
      islandId: cfg.islandId,
      x: pos.x,
      y: pos.y,
      rewardItem: cfg.rewardItem || null,
      rewardGold: cfg.rewardGold || 0,
      rewardXp: cfg.rewardXp || 12,
      questId: cfg.questId || null,
      persistent: Boolean(cfg.persistent),
      cooldown: 0,
      consumed: false
    };
    this.nodes.push(node);
    return node;
  }

  acceptQuest(quest) {
    this.lastQuestError = null;
    if (!quest) {
      this.lastQuestError = 'Accept failed: quest object missing';
      return false;
    }

    const isl = this.world.islandsById.get(quest.islandId);
    if (!isl) {
      this.lastQuestError = `Invalid quest island: ${quest.islandId}`;
      return false;
    }

    // Build ordered runnable steps for EVERY quest type
    const qx = Number.isFinite(quest.targetX) ? quest.targetX : isl.x + 55;
    const qy = Number.isFinite(quest.targetY) ? quest.targetY : isl.y + 35;
    const cl = isl.clampPoint(qx, qy, 28);
    quest.targetX = cl.x;
    quest.targetY = cl.y;
    quest.progress = 0;

    const destIsl = this.world.islandsById.get(quest.targetIslandId || quest.islandId) || isl;
    const guild = this.world.guilds?.guilds.get(quest.islandId) || this.world.guilds?.guilds.get('concordia');
    const reportX = guild ? guild.x : isl.x;
    const reportY = guild ? guild.y + 20 : isl.y + 20;
    const reportIsl = guild ? guild.islandId : quest.islandId;

    const steps = [];
    if (quest.type === 'HuntMonsters' || quest.type === 'ClearCamp') {
      const mKind = quest.targetKind || (quest.type === 'ClearCamp' ? 'Goblin' : 'Slime');
      steps.push({ kind: 'GoTo', label: `Travel to ${isl.name} objective`, islandId: isl.id, x: cl.x, y: cl.y, done: false });
      steps.push({ kind: 'Kill', monsterType: mKind, count: quest.targetCount || 3, progress: 0, label: `Defeat ${mKind}s`, islandId: isl.id, x: cl.x, y: cl.y, done: false });
      steps.push({ kind: 'Talk', label: `Report back to Guild Board (${reportIsl})`, islandId: reportIsl, x: reportX, y: reportY, done: false });
      this._spawnQuestMonsters(quest, isl, cl.x, cl.y, mKind, Math.max(quest.targetCount || 3, 3));
    } else if (quest.type === 'GatherHerbs') {
      steps.push({ kind: 'GoTo', label: `Head to ${isl.name} herb glade`, islandId: isl.id, x: cl.x, y: cl.y, done: false });
      steps.push({ kind: 'Gather', item: 'silver_herb', count: quest.targetCount || 3, progress: 0, label: 'Gather Silverleaf Herbs (Hold E)', islandId: isl.id, x: cl.x, y: cl.y, done: false });
      steps.push({ kind: 'Talk', label: `Deliver herbs to Guild (${reportIsl})`, islandId: reportIsl, x: reportX, y: reportY, done: false });
      this._spawnQuestGatherNodes(quest, isl, cl.x, cl.y, 'HerbPatch', 'silver_herb', Math.max(quest.targetCount || 3, 3));
    } else if (quest.type === 'DefendVillage') {
      const plaza = isl.pois.plaza[0] || { x: isl.x, y: isl.y };
      quest.targetX = plaza.x;
      quest.targetY = plaza.y;
      steps.push({ kind: 'GoTo', label: `Rush to ${isl.name} Square`, islandId: isl.id, x: plaza.x, y: plaza.y, done: false });
      steps.push({ kind: 'Defend', count: 14, progress: 0, label: `Defend ${isl.name} & repel raiders`, islandId: isl.id, x: plaza.x, y: plaza.y, done: false });
      this._spawnQuestMonsters(quest, isl, plaza.x, plaza.y, 'Goblin', 3);
    } else if (quest.type === 'SlayBoss' || quest.type === 'DungeonRun') {
      const bKind = quest.targetKind || (quest.difficulty === 'S' ? 'DemonGeneral' : 'GoblinChief');
      steps.push({ kind: 'GoTo', label: `Approach boss lair in ${isl.name}`, islandId: isl.id, x: cl.x, y: cl.y, done: false });
      steps.push({ kind: 'SlayBoss', monsterType: bKind, count: 1, progress: 0, label: `Slay ${bKind}`, islandId: isl.id, x: cl.x, y: cl.y, done: false });
      this._spawnQuestMonsters(quest, isl, cl.x, cl.y, bKind, 1);
    } else if (quest.type === 'DeliverItem' || quest.type === 'EscortCaravan') {
      const destPt = destIsl.pois.plaza[0] || { x: destIsl.x, y: destIsl.y };
      steps.push({ kind: quest.type === 'EscortCaravan' ? 'Escort' : 'Deliver', label: `${quest.type === 'EscortCaravan' ? 'Escort caravan' : 'Deliver parcel'} to ${destIsl.name}`, islandId: destIsl.id, x: destPt.x, y: destPt.y, done: false });
      this._addNode({ kind: 'DeliveryCrate', anim: 'interact', sound: 'coin', label: `Hand Over Parcel (${destIsl.name})`, islandId: destIsl.id, x: destPt.x, y: destPt.y, questId: quest.id, rewardGold: 15, rewardXp: 15 });
    } else if (quest.type === 'RescueVillager') {
      steps.push({ kind: 'GoTo', label: `Locate stranded villager in ${isl.name}`, islandId: isl.id, x: cl.x, y: cl.y, done: false });
      steps.push({ kind: 'Talk', label: 'Rescue stranded villager (Press E)', islandId: isl.id, x: cl.x, y: cl.y, done: false });
      this._addNode({ kind: 'StrandedVillager', anim: 'talk', sound: 'emote_cheer', label: 'Rescue Stranded Villager', islandId: isl.id, x: cl.x, y: cl.y, questId: quest.id });
      this._spawnQuestMonsters(quest, isl, cl.x + 28, cl.y - 14, 'Goblin', 2);
    } else {
      // ScoutRuins / Investigate / fallback
      steps.push({ kind: 'GoTo', label: `Travel to anomaly in ${isl.name}`, islandId: isl.id, x: cl.x, y: cl.y, done: false });
      steps.push({ kind: 'Investigate', count: 1, progress: 0, label: 'Investigate Runic Clue (Hold E)', islandId: isl.id, x: cl.x, y: cl.y, done: false });
      this._addNode({ kind: 'ScoutRune', anim: 'interact', sound: 'status_ping', label: 'Inspect Ancient Clue', islandId: isl.id, x: cl.x, y: cl.y, questId: quest.id });
    }

    if (steps.length === 0) {
      this.lastQuestError = `Quest "${quest.title}" generated 0 runnable steps!`;
      return false;
    }

    quest.steps = steps;
    quest.stepIdx = 0;
    quest.status = 'InProgress';
    quest.assignedToHero = true;
    if (this.world.hero) {
      this.world.hero.activeQuestId = quest.id;
    }

    this._syncWaypointToCurrentStep(quest);
    this.showToast(`Quest Accepted: ${quest.title}`, '#fde047');
    this.world.audio?.play('quest_accept');
    return true;
  }

  _spawnQuestMonsters(quest, isl, cx, cy, kind, count) {
    if (!this.world.monsters) return;
    // Count existing near-matching live quest monsters so we don't over-spawn
    const existing = this.world.monsters.monsters.filter((m) => m.hp > 0 && m.questTagId === quest.id).length;
    const needed = Math.max(0, count - existing);
    for (let i = 0; i < needed; i++) {
      const a = (i / Math.max(1, needed)) * Math.PI * 2;
      const pt = isl.clampPoint(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34, 20);
      const m = this.world.monsters.spawnMonster({
        kind: i === 1 && kind === 'Goblin' ? 'GoblinArcher' : kind,
        islandId: isl.id,
        x: pt.x,
        y: pt.y,
        isRaider: quest.type === 'DefendVillage'
      });
      if (m) m.questTagId = quest.id;
    }
  }

  _spawnQuestGatherNodes(quest, isl, cx, cy, nodeKind, item, count) {
    for (let i = 0; i < count + 1; i++) {
      const a = (i / (count + 1)) * Math.PI * 2;
      this._addNode({
        kind: nodeKind,
        anim: 'gather',
        sound: 'gather_rustle',
        label: 'Gather Silverleaf Herb',
        islandId: isl.id,
        x: cx + Math.cos(a) * 36,
        y: cy + Math.sin(a) * 32,
        rewardItem: item,
        rewardXp: 12,
        questId: quest.id
      });
    }
  }

  getActiveStep(quest) {
    if (!quest || !Array.isArray(quest.steps)) return null;
    return quest.steps[quest.stepIdx] || null;
  }

  getStepProgressText(quest) {
    const st = this.getActiveStep(quest);
    if (!st) return 'No valid objective step';
    if (st.count > 1 || st.kind === 'Kill' || st.kind === 'Gather' || st.kind === 'Defend') {
      const val = st.kind === 'Defend' ? `${Math.ceil(st.progress)}/${st.count}s` : `${Math.round(st.progress || 0)}/${st.count}`;
      return `${st.label}: ${val}`;
    }
    return st.label;
  }

  _syncWaypointToCurrentStep(quest) {
    const st = this.getActiveStep(quest);
    if (!st) {
      this.waypoint = null;
      return;
    }
    this.waypoint = { x: st.x, y: st.y, islandId: st.islandId, label: st.label, kind: st.kind };
    quest.targetX = st.x;
    quest.targetY = st.y;
    quest.targetIslandId = st.islandId;
  }

  advanceStep(quest) {
    const st = this.getActiveStep(quest);
    if (st) st.done = true;
    quest.stepIdx = (quest.stepIdx || 0) + 1;
    if (quest.stepIdx >= quest.steps.length) {
      this.world.quests?.completeQuest(quest, [], true);
      this.waypoint = null;
      this.nodes = this.nodes.filter((n) => n.questId !== quest.id);
      this.showToast(`Quest Complete: ${quest.title}!`, '#4ade80');
      this.world.audio?.play('quest_complete');
      return;
    }
    this._syncWaypointToCurrentStep(quest);
    const next = this.getActiveStep(quest);
    this.showToast(`Objective Updated: ${next.label}`, '#7dd3fc');
    this.world.audio?.play('step_complete');
  }

  showToast(text, color = '#fde047') {
    this.toast = { text, color, timer: 3.4 };
  }

  update(dt) {
    if (this.toast) {
      this.toast.timer -= dt;
      if (this.toast.timer <= 0) this.toast = null;
    }

    // Respawn persistent world nodes cleanly
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.cooldown > 0) {
        n.cooldown = Math.max(0, n.cooldown - dt);
        if (n.cooldown <= 0 && n.persistent) n.consumed = false;
      }
    }

    const hero = this.world.hero;
    const hc = hero?.character;
    if (!hc || !hero.activeQuestId || !this.world.quests) {
      if (this.waypoint) this.waypoint = null;
      return;
    }

    const q = this.world.quests.getQuest(hero.activeQuestId);
    if (!q || q.status === 'Completed' || q.status === 'Failed') {
      hero.activeQuestId = null;
      this.waypoint = null;
      return;
    }

    if (!q.steps || q.steps.length === 0) {
      this.acceptQuest(q); // Upgrade legacy/story-created quests cleanly
    }

    const st = this.getActiveStep(q);
    if (!st) {
      this.lastQuestError = `Quest "${q.title}" stalled: empty current step`;
      return;
    }
    this._syncWaypointToCurrentStep(q);

    // Evaluate spatial step progression
    const onIsland = hc.currentIslandId === st.islandId;
    const dist = onIsland ? Math.hypot(hc.x - st.x, hc.y - st.y) : Infinity;

    if (st.kind === 'GoTo' && dist < 56) {
      this.advanceStep(q);
    } else if (st.kind === 'Defend' && dist < 110) {
      st.progress = Math.min(st.count, (st.progress || 0) + dt);
      q.progress = Math.floor((st.progress / st.count) * (q.targetCount || 3));
      if (st.progress >= st.count) {
        // Clear any leftover raiders from this quest cleanly
        if (this.world.monsters) {
          for (const m of this.world.monsters.monsters) {
            if (m.questTagId === q.id && m.hp > 0) m.hp = 0;
          }
        }
        this.advanceStep(q);
      }
    } else if (st.kind === 'Talk' && dist < 58 && hero.autoAdventure) {
      this.advanceStep(q);
    }
  }

  onMonsterKilled(m) {
    const hero = this.world.hero;
    if (!hero?.activeQuestId || !this.world.quests) return;
    const q = this.world.quests.getQuest(hero.activeQuestId);
    if (!q || q.status !== 'InProgress') return;
    const st = this.getActiveStep(q);
    if (!st || (st.kind !== 'Kill' && st.kind !== 'SlayBoss')) return;
    if (m.questTagId === q.id || m.kind === st.monsterType || m.islandId === st.islandId) {
      st.progress = Math.min(st.count, (st.progress || 0) + 1);
      q.progress = st.progress;
      this.showToast(`${st.label}: ${st.progress}/${st.count}`, '#fde047');
      if (st.progress >= st.count) {
        this.advanceStep(q);
      }
    }
  }

  interactNode(node, hero) {
    if (!node || node.consumed) return false;
    node.consumed = true;
    node.cooldown = node.persistent ? 10 : 0;

    if (node.rewardItem) hero.addItem(node.rewardItem, 1);
    if (node.rewardGold) hero.gold += node.rewardGold;
    if (node.rewardXp) hero.gainXp(node.rewardXp);
    hero.addResonance(4);

    // Pickup sparkles + float text + SFX
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.world.particles.emit(node.x, node.y - 8, Math.cos(a) * 42, Math.sin(a) * 42 - 14, 0.45, 3, 0.5, '#fde047', 0.95, 1);
    }
    const bonusTxt = node.rewardGold ? `+${node.rewardGold}g` : `+${node.rewardItem || 'XP'}`;
    this.world.combat?.spawnFloatText(node.x, node.y - 12, bonusTxt, '#4ade80', 1.15);
    this.world.audio?.play(node.sound || 'item_pickup');

    // Progress matching active Gather/Investigate/Deliver/Talk quest step!
    if (hero.activeQuestId && this.world.quests) {
      const q = this.world.quests.getQuest(hero.activeQuestId);
      const st = this.getActiveStep(q);
      if (q && st && (node.questId === q.id || (st.kind === 'Gather' && node.rewardItem === st.item))) {
        st.progress = Math.min(st.count || 1, (st.progress || 0) + 1);
        q.progress = st.progress;
        this.showToast(`${st.label}: ${st.progress}/${st.count || 1}`, '#fde047');
        if (st.progress >= (st.count || 1)) {
          this.advanceStep(q);
        }
      }
    }

    if (!node.persistent) {
      this.nodes = this.nodes.filter((x) => x.id !== node.id);
    }
    return true;
  }

  findNearestNode(x, y, islandId, maxDist = 52) {
    let best = null;
    let bestD = maxDist;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.consumed || n.islandId !== islandId) continue;
      const d = Math.hypot(n.x - x, n.y - y);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }
}
