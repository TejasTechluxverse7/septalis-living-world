// Data-driven Quest Templates mapped to live world state triggers

export const MAX_OPEN_QUESTS = 20;

export const QUEST_TEMPLATES = {
  HuntMonsters: {
    type: 'HuntMonsters',
    titles: ['Cull Coastal Slimes', 'Wolf Pack on the Ridge', 'Thinning the Imp Swarm'],
    desc: 'Local scouts report aggressive monsters roaming the outskirts of {island}.',
    baseGold: 45,
    baseXp: 38,
    baseRep: 5,
    deadlineDays: 3
  },
  ClearCamp: {
    type: 'ClearCamp',
    titles: ['Clear the {camp}', 'Shatter {camp}', 'Purge {camp}'],
    desc: 'A fortified {camp} threatens nearby villagers on {island}. Clear out its raiders.',
    baseGold: 95,
    baseXp: 75,
    baseRep: 10,
    deadlineDays: 4
  },
  EscortCaravan: {
    type: 'EscortCaravan',
    titles: ['Escort {island} Trade Vessel', 'Guard Merchant Crossing to {target}'],
    desc: 'Protect vital supply shipments sailing between {island} and {target}.',
    baseGold: 75,
    baseXp: 55,
    baseRep: 8,
    deadlineDays: 3
  },
  GatherHerbs: {
    type: 'GatherHerbs',
    titles: ['Silverleaf Harvest for {island}', 'Moon-Dew Apothecary Order'],
    desc: 'The {island} apothecary needs fresh healing herbs gathered across the glades.',
    baseGold: 35,
    baseXp: 28,
    baseRep: 4,
    deadlineDays: 3
  },
  DeliverItem: {
    type: 'DeliverItem',
    titles: ['Urgent Dispatch to {target}', 'Royal Sealed Parcel for {target}'],
    desc: 'Carry sealed diplomatic supplies swiftly from {island} to {target}.',
    baseGold: 55,
    baseXp: 40,
    baseRep: 6,
    deadlineDays: 3
  },
  ScoutRuins: {
    type: 'ScoutRuins',
    titles: ['Chart Ancient Stones of {island}', 'Survey Coastal Watchpoints'],
    desc: 'Survey strange mana tremors near old ruins on {island} and report back.',
    baseGold: 60,
    baseXp: 48,
    baseRep: 6,
    deadlineDays: 4
  },
  DefendVillage: {
    type: 'DefendVillage',
    titles: ['Defend {island} Against Raiders!', 'Hold the Harbor of {island}!'],
    desc: 'Hostile raiders are striking {island}! Drive back the invaders to protect the town.',
    baseGold: 120,
    baseXp: 95,
    baseRep: 14,
    deadlineDays: 2
  },
  RescueVillager: {
    type: 'RescueVillager',
    titles: ['Rescue Stranded Traveler in {island}', 'Missing Scout Near the Shore'],
    desc: 'A frightened villager was cut off by monsters on {island}. Reach them safely.',
    baseGold: 70,
    baseXp: 58,
    baseRep: 9,
    deadlineDays: 3
  },
  DungeonRun: {
    type: 'DungeonRun',
    titles: ['Delve the {island} Cavern', 'Purge the Forgotten Crypt'],
    desc: 'Brave a multi-chamber subterranean lair near {island} and defeat its guardian.',
    baseGold: 155,
    baseXp: 130,
    baseRep: 16,
    deadlineDays: 5
  },
  SlayBoss: {
    type: 'SlayBoss',
    titles: ['Bounty: {boss} Threatening {island}', 'Slay {boss}!'],
    desc: 'A fearsome boss monster has appeared near {island}. Only seasoned fighters should apply.',
    baseGold: 220,
    baseXp: 185,
    baseRep: 22,
    deadlineDays: 4
  },
  Investigate: {
    type: 'Investigate',
    titles: ['Investigate Ominous Signs on {island}', 'Strange Signals at Dusk'],
    desc: 'Witnesses report eerie lights and tracks along {island}. Uncover the cause.',
    baseGold: 65,
    baseXp: 52,
    baseRep: 7,
    deadlineDays: 4
  }
};

export const DIFFICULTY_MULTS = {
  F: { gold: 1.0, xp: 1.0, rankIdx: 0 },
  E: { gold: 1.25, xp: 1.25, rankIdx: 1 },
  D: { gold: 1.6, xp: 1.55, rankIdx: 2 },
  C: { gold: 2.1, xp: 2.0, rankIdx: 3 },
  B: { gold: 2.8, xp: 2.6, rankIdx: 4 },
  A: { gold: 3.6, xp: 3.4, rankIdx: 5 },
  S: { gold: 4.8, xp: 4.5, rankIdx: 6 }
};
