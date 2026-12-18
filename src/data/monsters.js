// Data-driven Monster definitions, stats, time-of-day weights, sprite recipes, and drops

export const MONSTERS = {
  Slime: {
    id: 'Slime',
    name: 'Dew Slime',
    tier: 'F',
    hp: 42, atk: 7, def: 2, spd: 34, range: 26,
    xp: 14, gold: 8,
    flying: false,
    nightBias: 0.9, duskBias: 1.1,
    color: '#5eead4', accent: '#ccfbf1', eyeColor: '#0f172a',
    attackStyle: 'hop', telegraphSec: 0.42, windupSound: 'slime_squelch',
    petVariantChance: 0.14,
    drops: ['silver_herb', 'herb_potion'],
    desc: 'Bouncy coastal slime; rare glowing ones can be befriended.'
  },
  Goblin: {
    id: 'Goblin',
    name: 'Goblin Raider',
    tier: 'F',
    hp: 58, atk: 11, def: 3, spd: 52, range: 28,
    xp: 20, gold: 14,
    flying: false,
    nightBias: 1.25, duskBias: 1.75,
    color: '#65a30d', accent: '#92400e', eyeColor: '#fde047',
    attackStyle: 'swarm', telegraphSec: 0.42, windupSound: 'goblin_cackle',
    drops: ['goblin_ear', 'herb_potion'],
    desc: 'Cunning pack scavenger that loves raiding farms at dusk.'
  },
  GoblinArcher: {
    id: 'GoblinArcher',
    name: 'Goblin Bowscout',
    tier: 'E',
    hp: 46, atk: 10, def: 2, spd: 46, range: 165,
    xp: 22, gold: 16,
    flying: false, ranged: true, projColor: '#bef264',
    nightBias: 1.25, duskBias: 1.6,
    color: '#84cc16', accent: '#713f12', eyeColor: '#fef08a',
    attackStyle: 'archer', telegraphSec: 0.50, windupSound: 'bow_twang',
    drops: ['goblin_ear', 'herb_potion'],
    desc: 'Skirmisher goblin firing jagged bone arrows from behind the pack.'
  },
  GoblinChief: {
    id: 'GoblinChief',
    name: 'Goblin Warchief',
    tier: 'D',
    hp: 135, atk: 18, def: 6, spd: 46, range: 34,
    xp: 55, gold: 45,
    flying: false,
    nightBias: 1.3, duskBias: 1.6,
    color: '#4d7c0f', accent: '#dc2626', eyeColor: '#fbbf24',
    attackStyle: 'heavy', telegraphSec: 0.60, windupSound: 'goblin_cackle',
    drops: ['goblin_ear', 'iron_blade', 'lucky_charm'],
    desc: 'Crowned brute commanding goblin camps.'
  },
  DireWolf: {
    id: 'DireWolf',
    name: 'Dire Wolf',
    tier: 'E',
    hp: 82, atk: 15, def: 4, spd: 62, range: 30,
    xp: 28, gold: 16,
    flying: false,
    nightBias: 1.4, duskBias: 1.3,
    color: '#64748b', accent: '#cbd5e1', eyeColor: '#f97316',
    attackStyle: 'swarm', telegraphSec: 0.40, windupSound: 'orc_grunt',
    drops: ['silver_herb', 'traveler_coat'],
    desc: 'Swift nocturnal pack hunter.'
  },
  HostileOrc: {
    id: 'HostileOrc',
    name: 'Bloodtusk Marauder',
    tier: 'C',
    hp: 155, atk: 24, def: 9, spd: 42, range: 38,
    xp: 65, gold: 48,
    flying: false,
    nightBias: 1.2, duskBias: 1.3,
    color: '#991b1b', accent: '#f59e0b', eyeColor: '#fef08a',
    attackStyle: 'heavy', telegraphSec: 0.72, windupSound: 'orc_grunt',
    drops: ['iron_blade', 'knight_plate'],
    desc: 'Crimson-armored rogue orc marauder (enemy of peaceful Grom’gar clans).'
  },
  Imp: {
    id: 'Imp',
    name: 'Abyssal Imp',
    tier: 'E',
    hp: 64, atk: 14, def: 4, spd: 54, range: 130,
    xp: 26, gold: 20,
    flying: true, ranged: true, projColor: '#fb7185',
    nightBias: 1.6, duskBias: 1.2,
    color: '#be123c', accent: '#fb923c', eyeColor: '#fde047',
    attackStyle: 'cast', telegraphSec: 0.48, windupSound: 'demon_rumble',
    drops: ['demon_core', 'mana_elixir'],
    desc: 'Winged mischief demon hurling ember sparks.'
  },
  Wyvern: {
    id: 'Wyvern',
    name: 'Storm Wyvern',
    tier: 'B',
    hp: 210, atk: 26, def: 10, spd: 68, range: 150,
    xp: 95, gold: 75,
    flying: true, ranged: true, projColor: '#f97316',
    nightBias: 1.15, duskBias: 1.15,
    color: '#7e22ce', accent: '#fb923c', eyeColor: '#fde047',
    attackStyle: 'dive_breath', telegraphSec: 0.65, windupSound: 'wyvern_screech',
    drops: ['wyvern_scale', 'elven_bow'],
    desc: 'Soaring winged drake crossing oceans to breathe fire on coastal towns.'
  },
  DemonKnight: {
    id: 'DemonKnight',
    name: 'Abyssal Knight',
    tier: 'A',
    hp: 290, atk: 32, def: 14, spd: 46, range: 40,
    xp: 145, gold: 120,
    flying: false,
    nightBias: 1.8, duskBias: 1.3,
    color: '#3b1d36', accent: '#ef4444', eyeColor: '#fb923c',
    attackStyle: 'heavy', telegraphSec: 0.62, windupSound: 'demon_rumble',
    drops: ['demon_core', 'knight_plate'],
    desc: 'Obsidian-plated champion empowered by darkness.'
  },
  DemonGeneral: {
    id: 'DemonGeneral',
    name: 'General Malakor',
    tier: 'S',
    hp: 520, atk: 40, def: 16, spd: 50, range: 120,
    xp: 320, gold: 280,
    boss: true, flying: false, ranged: true, projColor: '#ef4444',
    nightBias: 1.7, duskBias: 1.4,
    color: '#581c87', accent: '#f97316', eyeColor: '#fef08a',
    attackStyle: 'heavy', telegraphSec: 0.68, windupSound: 'demon_rumble',
    drops: ['demon_core', 'dwarf_hammer', 'sun_crest_ring'],
    desc: 'Commander of Abyssal Reach’s siege legions.'
  },
  AbyssalDragon: {
    id: 'AbyssalDragon',
    name: 'Ignis, Abyssal Wyrm',
    tier: 'S',
    hp: 820, atk: 48, def: 20, spd: 58, range: 185,
    boss: true, flying: true, ranged: true, projColor: '#fb923c',
    nightBias: 1.4, duskBias: 1.3,
    color: '#7f1d1d', accent: '#fbbf24', eyeColor: '#fef08a',
    attackStyle: 'dive_breath', telegraphSec: 0.72, windupSound: 'wyvern_screech',
    drops: ['harmony_edge', 'obsidian_mail'],
    desc: 'Ancient volcanic dragon bound to the Abyssal Lord.'
  }
};

export const CAMP_TEMPLATES = [
  { id: 'goblin_camp', name: 'Goblin Raiders Camp', monsterPool: ['Goblin', 'GoblinArcher', 'DireWolf'], bossKind: 'GoblinChief', color: '#84cc16' },
  { id: 'orc_outpost', name: 'Marauder Outpost', monsterPool: ['HostileOrc', 'Goblin', 'DireWolf'], bossKind: 'HostileOrc', color: '#dc2626' },
  { id: 'wyvern_roost', name: 'Wyvern Cliff Roost', monsterPool: ['Wyvern', 'Imp'], bossKind: 'Wyvern', color: '#9333ea' },
  { id: 'abyssal_rift', name: 'Abyssal Rift Gate', monsterPool: ['Imp', 'DemonKnight'], bossKind: 'DemonKnight', color: '#f97316' }
];
