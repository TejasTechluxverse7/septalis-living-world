// Save/Load System via localStorage (versioned format, autosave every 2 real minutes + manual save)

const SAVE_KEY = 'septalis_save_v1';
const SAVE_VERSION = 1;

export class SaveSystem {
  constructor(world) {
    this.world = world;
    this.autosaveTimer = 0;
    this.lastSavedMsg = '';
  }

  hasSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      return parsed && parsed.version === SAVE_VERSION;
    } catch {
      return false;
    }
  }

  save(reason = 'manual') {
    try {
      const w = this.world;
      const payload = {
        version: SAVE_VERSION,
        savedAt: Date.now(),
        time: w.time,
        sun: { t: w.sun.t, day: w.sun.day, reverse: w.sun.reverse },
        permadeath: w.permadeath,
        kingdoms: w.kingdoms ? w.kingdoms.serialize() : null,
        guilds: w.guilds ? w.guilds.serialize() : null,
        quests: w.quests ? w.quests.serialize() : null,
        monsters: w.monsters ? w.monsters.serialize() : null,
        invasions: w.invasions ? w.invasions.serialize() : null,
        story: w.story ? w.story.serialize() : null,
        hero: w.hero ? w.hero.serialize() : null,
        characters: w.characters.map((c) => ({
          id: c.id,
          name: c.name,
          species: c.species,
          originIslandId: c.originIslandId,
          homeIslandId: c.homeIslandId,
          currentIslandId: c.currentIslandId,
          x: Math.round(c.x),
          y: Math.round(c.y),
          alignment: c.alignment,
          reformed: c.reformed,
          role: c.role,
          traits: c.traits,
          modernOutfit: c.modernOutfit,
          isHero: c.isHero,
          kingdomId: c.kingdomId,
          guildId: c.guildId,
          friends: [...c.friends],
          adv: c.adv
        })),
        chronicle: w.chronicle.slice(0, 40)
      };

      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      this.lastSavedMsg = reason === 'auto' ? 'Autosaved' : 'Saved!';
      return true;
    } catch {
      return false;
    }
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!data || data.version !== SAVE_VERSION) return false;

      const w = this.world;
      w.time = data.time ?? w.time;
      w.permadeath = Boolean(data.permadeath);
      if (data.sun) {
        w.sun.t = data.sun.t ?? w.sun.t;
        w.sun.day = data.sun.day ?? w.sun.day;
        w.sun.reverse = Boolean(data.sun.reverse);
      }

      // Match or restore characters compactly by id/name
      if (Array.isArray(data.characters)) {
        for (const sc of data.characters) {
          let c = w.charactersById.get(sc.id) || w.characters.find((x) => x.name === sc.name && x.species === sc.species);
          if (!c) {
            c = w.addCharacterDirect({
              name: sc.name,
              species: sc.species,
              islandId: sc.homeIslandId || 'concordia',
              originIslandId: sc.originIslandId,
              x: sc.x,
              y: sc.y,
              alignment: sc.alignment,
              reformed: sc.reformed,
              role: sc.role,
              traits: sc.traits,
              modernOutfit: sc.modernOutfit,
              isHero: sc.isHero,
              kingdomId: sc.kingdomId,
              guildId: sc.guildId
            });
          }
          if (c) {
            c.homeIslandId = sc.homeIslandId || c.homeIslandId;
            c.currentIslandId = sc.currentIslandId || c.currentIslandId;
            c.x = sc.x ?? c.x;
            c.y = sc.y ?? c.y;
            c.prevX = c.x;
            c.prevY = c.y;
            c.alignment = sc.alignment || c.alignment;
            c.reformed = Boolean(sc.reformed);
            c.role = sc.role || c.role;
            c.adv = sc.adv || c.adv;
            c.friends = new Set(sc.friends || []);
          }
        }
      }

      if (w.kingdoms && data.kingdoms) w.kingdoms.deserialize(data.kingdoms);
      if (w.guilds && data.guilds) w.guilds.deserialize(data.guilds);
      if (w.quests && data.quests) w.quests.deserialize(data.quests);
      if (w.monsters && data.monsters) w.monsters.deserialize(data.monsters);
      if (w.invasions && data.invasions) w.invasions.deserialize(data.invasions);
      if (w.story && data.story) w.story.deserialize(data.story);
      if (w.hero && data.hero) w.hero.deserialize(data.hero);
      if (Array.isArray(data.chronicle)) w.chronicle = data.chronicle;

      w.logEvent({
        type: 'spawn',
        text: `Loaded saved world (Day ${w.sun.day}, ${w.sun.phaseName}).`,
        islandId: 'concordia'
      });
      return true;
    } catch {
      return false;
    }
  }

  clearSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
  }

  update(realDtSec) {
    this.autosaveTimer += realDtSec;
    if (this.autosaveTimer >= 120) {
      this.autosaveTimer = 0;
      this.save('auto');
    }
  }
}
