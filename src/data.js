// Core configuration, species, traits, island layouts, and sea routes for The World of Septalis

export const WORLD_W = 6000;
export const WORLD_H = 4000;
export const DAY_LEN = 240; // seconds per full day at 1x speed
export const MAX_POPULATION = 300;
export const SIM_STEP = 1 / 20; // 20 Hz simulation tick

export const SPECIES = {
  Human: {
    name: 'Human',
    homeIsland: 'valoria',
    bodyColor: '#3b6ea5',
    accentColor: '#e5b869',
    skinColor: '#f2c9a0',
    dotColor: '#60a5fa',
    speed: 44,
    defaultAlignment: 'peaceful',
    reformedChance: 0,
    harmfulChance: 0,
    syllablesA: ['Al', 'Br', 'Ced', 'El', 'Gar', 'Hen', 'Jul', 'Mar', 'Row', 'Ser', 'Val', 'Wil'],
    syllablesB: ['an', 'ric', 'ia', 'en', 'or', 'wyn', 'et', 'is', 'ard', 'on', 'yn', 'as'],
    activities: ['harvesting golden wheat', 'milling flour at the windmill', 'repairing castle masonry', 'patrolling Valoria docks'],
    workTags: ['farm', 'mill', 'craft']
  },
  Elf: {
    name: 'Elf',
    homeIsland: 'sylvanis',
    bodyColor: '#2d7a5e',
    accentColor: '#a7f3d0',
    skinColor: '#fbe4d4',
    dotColor: '#34d399',
    speed: 50,
    defaultAlignment: 'peaceful',
    reformedChance: 0,
    harmfulChance: 0,
    syllablesA: ['Lyr', 'Syl', 'Ael', 'Thal', 'Fae', 'Elow', 'Cal', 'Vael', 'Nim', 'Syr', 'Ar', 'Gal'],
    syllablesB: ['a', 'wen', 'iel', 'orn', 'is', 'ion', 'eth', 'ara', 'yn', 'ath', 'el', 'ir'],
    activities: ['tending the Great Tree', 'gathering silverleaf herbs', 'composing songs by the falls', 'carving ivory spire runes'],
    workTags: ['grove', 'spire', 'herb']
  },
  Orc: {
    name: 'Orc',
    homeIsland: 'gromgar',
    bodyColor: '#4d7c3f',
    accentColor: '#b45309',
    skinColor: '#6a944d',
    dotColor: '#84cc16',
    speed: 43,
    defaultAlignment: 'peaceful', // Territorial defenders, mostly non-evil; rare peaceful travelers
    reformedChance: 0.18,
    harmfulChance: 0,
    syllablesA: ['Kr', 'Gr', 'Gor', 'Thok', 'Drak', 'Mog', 'Zug', 'Brak', 'Urg', 'Skar', 'Rok', 'Nar'],
    syllablesB: ['ag', 'ruk', 'gor', 'ash', 'mak', 'gul', 'tar', 'uk', 'ok', 'za', 'osh', 'dur'],
    activities: ['sharpening axes at the palisade', 'stoking the war-bonfire', 'standing watch on the tower', 'carving clan totems'],
    workTags: ['forge', 'watch', 'hunt']
  },
  Demihuman: {
    name: 'Demihuman',
    homeIsland: 'wildwood',
    bodyColor: '#8b5e34',
    accentColor: '#eab308',
    skinColor: '#e2b488',
    dotColor: '#f59e0b',
    speed: 52,
    defaultAlignment: 'peaceful',
    reformedChance: 0,
    harmfulChance: 0,
    syllablesA: ['Fen', 'Kit', 'Lup', 'Ryn', 'Tal', 'Bram', 'Kip', 'Vex', 'Sora', 'Nox', 'Pip', 'Ash'],
    syllablesB: ['rik', 'ra', 'en', 'paw', 'is', 'lyn', 'ar', 'o', 'ia', 'el', 'in', 'a'],
    activities: ['checking rope bridge knots', 'foraging forest berries', 'scouting canopy paths', 'weaving leaf-cloth'],
    workTags: ['forage', 'scout', 'weave']
  },
  Fairy: {
    name: 'Fairy',
    homeIsland: 'feybloom',
    bodyColor: '#d946ef',
    accentColor: '#5eead4',
    skinColor: '#fde8f3',
    dotColor: '#f472b6',
    speed: 56,
    defaultAlignment: 'peaceful',
    reformedChance: 0,
    harmfulChance: 0,
    syllablesA: ['Lumi', 'Pip', 'Twil', 'Pix', 'Dew', 'Glim', 'Bree', 'Flit', 'Zeph', 'Star', 'Fae', 'Blos'],
    syllablesB: ['na', 'ette', 'bell', 'la', 'wink', 'spark', 'sy', 'ia', 'glow', 'fern', 'mist', 'ry'],
    activities: ['dusting giant mushroom caps', 'bottling moon-dew nectar', 'weaving luminescent pollen', 'dancing in fairy rings'],
    workTags: ['nectar', 'pollen', 'glow']
  },
  Dwarf: {
    name: 'Dwarf',
    homeIsland: 'stonehammer',
    bodyColor: '#78716c',
    accentColor: '#f97316',
    skinColor: '#e7bca0',
    dotColor: '#fb923c',
    speed: 38,
    defaultAlignment: 'peaceful',
    reformedChance: 0,
    harmfulChance: 0,
    syllablesA: ['Thor', 'Bram', 'Dur', 'Gim', 'Bor', 'Krag', 'Dain', 'Bal', 'Or', 'Snor', 'Hjol', 'Grun'],
    syllablesB: ['ek', 'in', 'li', 'gar', 'rin', 'mir', 'ok', 'din', 'vik', 'grim', 'rik', 'bur'],
    activities: ['smelting iron at the great forge', 'hauling ore from the mountain mines', 'oiling the stone waterwheel', 'hammering runic shields'],
    workTags: ['mine', 'forge', 'stone']
  },
  Merfolk: {
    name: 'Merfolk',
    homeIsland: 'coralcrest',
    bodyColor: '#0891b2',
    accentColor: '#fb7185',
    skinColor: '#bfe3e8',
    dotColor: '#22d3ee',
    speed: 48,
    defaultAlignment: 'peaceful',
    reformedChance: 0,
    harmfulChance: 0,
    syllablesA: ['Cor', 'Ner', 'Mar', 'Thal', 'Pel', 'Sir', 'Ocea', 'Kai', 'Vey', 'Lir', 'Aqual', 'Ond'],
    syllablesB: ['a', 'is', 'ia', 'ina', 'or', 'lyn', 'en', 'us', 'ana', 'ee', 'ara', 'os'],
    activities: ['cultivating coral reefs', 'polishing the coastal lighthouse lens', 'gathering lagoon pearls', 'singing tide hymns'],
    workTags: ['reef', 'pearl', 'beacon']
  },
  Demon: {
    name: 'Demon',
    homeIsland: 'abyssal',
    bodyColor: '#991b1b',
    accentColor: '#fb923c',
    skinColor: '#b91c1c',
    dotColor: '#ef4444',
    speed: 47,
    defaultAlignment: 'harmful',
    reformedChance: 0.12, // ~12% rare reformed peaceful demons
    harmfulChance: 0.88,
    syllablesA: ['Mal', 'Vex', 'Az', 'Zar', 'Mor', 'Kael', 'Ign', 'Bael', 'Xar', 'Vor', 'Rath', 'Neth'],
    syllablesB: ['akor', 'eth', 'ar', 'oth', 'ius', 'rax', 'on', 'is', 'gor', 'ael', 'ok', 'ix'],
    activities: ['forging obsidian blades', 'stoking volcanic vents', 'patrolling the charred spires', 'plotting night raids'],
    reformedActivities: ['meditating beside cooled basalt', 'studying ancient star charts', 'preparing quiet peace offerings', 'sketching distant Concordia'],
    workTags: ['obsidian', 'lava', 'prowl']
  }
};

export const TRAITS = {
  curious: {
    label: 'Curious',
    multipliers: { Explore: 1.5, Migrate: 1.35, Trade: 1.15, Work: 0.9 }
  },
  peaceful: {
    label: 'Peaceful',
    multipliers: { Socialize: 1.25, Trade: 1.2, Migrate: 1.25, Raid: 0.1, Patrol: 0.7 }
  },
  ambitious: {
    label: 'Ambitious',
    multipliers: { Work: 1.3, Trade: 1.4, Migrate: 1.4, Rest: 0.85 }
  },
  shy: {
    label: 'Shy',
    multipliers: { Socialize: 0.45, Explore: 1.2, Wander: 1.25, Trade: 0.8 }
  },
  aggressive: {
    label: 'Aggressive',
    multipliers: { Patrol: 1.45, Raid: 1.45, Socialize: 0.65, Flee: 0.7 }
  },
  industrious: {
    label: 'Industrious',
    multipliers: { Work: 1.55, Trade: 1.2, Wander: 0.7 }
  },
  cheerful: {
    label: 'Cheerful',
    multipliers: { Socialize: 1.45, Trade: 1.2, Explore: 1.1 }
  },
  wanderer: {
    label: 'Wanderer',
    multipliers: { Explore: 1.45, Wander: 1.35, Migrate: 1.35, Work: 0.85 }
  }
};

export const TRAIT_KEYS = Object.keys(TRAITS);

export const ISLANDS_DATA = [
  {
    id: 'concordia',
    name: 'Concordia',
    subtitle: 'The City of Harmony',
    species: null, // cosmopolitan sanctuary
    x: 3000,
    y: 2000,
    radius: 455,
    seed: 101,
    initialPop: 22,
    isSanctuary: true,
    docks: [
      { id: 'n', angle: -Math.PI * 0.5 },
      { id: 's', angle: Math.PI * 0.5 },
      { id: 'w', angle: Math.PI },
      { id: 'e', angle: 0 },
      { id: 'nw', angle: -Math.PI * 0.75 },
      { id: 'ne', angle: -Math.PI * 0.25 },
      { id: 'sw', angle: Math.PI * 0.75 },
      { id: 'se', angle: Math.PI * 0.25 }
    ],
    theme: {
      deepShore: '#1a5c7a',
      shallow: '#3899b8',
      sand: '#e6d8b8',
      ground: '#d8d4c8',
      groundAccent: '#c4bfb0',
      cliff: '#7e796d',
      lightColor: '#ffd97d',
      lightRadius: 95,
      animated: ['banners', 'fountain'],
      landmarkStyle: 'concordia'
    }
  },
  {
    id: 'valoria',
    name: 'Valoria',
    subtitle: 'Human Kingdom',
    species: 'Human',
    x: 1450,
    y: 3100,
    radius: 430,
    seed: 202,
    initialPop: 22,
    docks: [{ id: 'ne', angle: -Math.PI * 0.25 }],
    theme: {
      deepShore: '#175473',
      shallow: '#2c84a8',
      sand: '#e2cf9e',
      ground: '#6da34d',
      groundAccent: '#c9a94b',
      cliff: '#6b5e4a',
      lightColor: '#ffb347',
      lightRadius: 72,
      animated: ['windmill'],
      landmarkStyle: 'valoria'
    }
  },
  {
    id: 'sylvanis',
    name: 'Sylvanis',
    subtitle: 'Elven Glades',
    species: 'Elf',
    x: 1400,
    y: 950,
    radius: 415,
    seed: 303,
    initialPop: 20,
    docks: [{ id: 'se', angle: Math.PI * 0.22 }],
    theme: {
      deepShore: '#144e69',
      shallow: '#2b869e',
      sand: '#cfc9a9',
      ground: '#2d6e4e',
      groundAccent: '#48996e',
      cliff: '#4a5a4e',
      lightColor: '#7af5d0',
      lightRadius: 80,
      animated: ['waterfall'],
      landmarkStyle: 'sylvanis'
    }
  },
  {
    id: 'gromgar',
    name: "Grom'gar",
    subtitle: 'Orcish Stronghold',
    species: 'Orc',
    x: 4700,
    y: 1950,
    radius: 405,
    seed: 404,
    initialPop: 18,
    docks: [{ id: 'w', angle: Math.PI * 0.98 }],
    theme: {
      deepShore: '#1b475c',
      shallow: '#357387',
      sand: '#b59d79',
      ground: '#876342',
      groundAccent: '#6b4d33',
      cliff: '#4e3929',
      lightColor: '#ff7033',
      lightRadius: 85,
      animated: ['bonfire'],
      landmarkStyle: 'gromgar'
    }
  },
  {
    id: 'wildwood',
    name: 'Wildwood',
    subtitle: 'Demihuman Canopy',
    species: 'Demihuman',
    x: 3000,
    y: 780,
    radius: 405,
    seed: 505,
    initialPop: 18,
    docks: [{ id: 's', angle: Math.PI * 0.5 }],
    theme: {
      deepShore: '#154b63',
      shallow: '#297a8e',
      sand: '#c9b78e',
      ground: '#265c36',
      groundAccent: '#3d7a47',
      cliff: '#483c2c',
      lightColor: '#ffc86b',
      lightRadius: 72,
      animated: ['fireflies'],
      landmarkStyle: 'wildwood'
    }
  },
  {
    id: 'feybloom',
    name: 'Feybloom',
    subtitle: 'Enchanted Mushroom Isles',
    species: 'Fairy',
    x: 1150,
    y: 2000,
    radius: 385,
    seed: 606,
    initialPop: 18,
    docks: [{ id: 'e', angle: 0 }],
    theme: {
      deepShore: '#1b5075',
      shallow: '#3e92b5',
      sand: '#d9c5d8',
      ground: '#347d78',
      groundAccent: '#9d4d8e',
      cliff: '#4d4166',
      lightColor: '#f48cff',
      lightRadius: 105, // strongest luminescence
      animated: ['sparkles'],
      landmarkStyle: 'feybloom'
    }
  },
  {
    id: 'stonehammer',
    name: 'Stonehammer',
    subtitle: 'Dwarven Peaks',
    species: 'Dwarf',
    x: 4600,
    y: 950,
    radius: 415,
    seed: 707,
    initialPop: 18,
    docks: [{ id: 'sw', angle: Math.PI * 0.78 }],
    theme: {
      deepShore: '#16465e',
      shallow: '#2f6d85',
      sand: '#a7adb3',
      ground: '#6f7782',
      groundAccent: '#dce6f2',
      cliff: '#454b54',
      lightColor: '#ff7b29',
      lightRadius: 85,
      animated: ['waterwheel', 'forgeSmoke'],
      landmarkStyle: 'stonehammer'
    }
  },
  {
    id: 'coralcrest',
    name: 'Coralcrest',
    subtitle: 'Merfolk Lagoon',
    species: 'Merfolk',
    x: 3000,
    y: 3220,
    radius: 395,
    seed: 808,
    initialPop: 18,
    docks: [{ id: 'n', angle: -Math.PI * 0.5 }],
    theme: {
      deepShore: '#125978',
      shallow: '#24b5c4',
      sand: '#f2e0ae',
      ground: '#e6d39c',
      groundAccent: '#36c2ba',
      cliff: '#a38d65',
      lightColor: '#fef08a',
      lightRadius: 80,
      animated: ['lighthouse', 'lagoonShimmer'],
      landmarkStyle: 'coralcrest'
    }
  },
  {
    id: 'abyssal',
    name: 'Abyssal Reach',
    subtitle: 'Obsidian Demon Wastes',
    species: 'Demon',
    x: 5220,
    y: 3320,
    radius: 425,
    seed: 909,
    initialPop: 16,
    isHostile: true,
    docks: [{ id: 'nw', angle: -Math.PI * 0.78 }],
    theme: {
      deepShore: '#211524',
      shallow: '#451d24',
      sand: '#423638',
      ground: '#261e22',
      groundAccent: '#e0421b',
      cliff: '#171114',
      lightColor: '#ff4818',
      lightRadius: 115,
      animated: ['lava', 'volcanoSmoke'],
      landmarkStyle: 'abyssal'
    }
  }
];

// Explicit sea route polylines (island id pairs + curved safe waypoints in open ocean)
export const SEA_ROUTES = [
  // Spokes into Concordia
  { a: 'valoria', dockA: 'ne', b: 'concordia', dockB: 'sw', waypoints: [[2150, 2600]] },
  { a: 'feybloom', dockA: 'e', b: 'concordia', dockB: 'w', waypoints: [[2050, 2000]] },
  { a: 'sylvanis', dockA: 'se', b: 'concordia', dockB: 'nw', waypoints: [[2180, 1450]] },
  { a: 'wildwood', dockA: 's', b: 'concordia', dockB: 'n', waypoints: [[3000, 1380]] },
  { a: 'stonehammer', dockA: 'sw', b: 'concordia', dockB: 'ne', waypoints: [[3850, 1460]] },
  { a: 'gromgar', dockA: 'w', b: 'concordia', dockB: 'e', waypoints: [[3880, 1980]] },
  { a: 'coralcrest', dockA: 'n', b: 'concordia', dockB: 's', waypoints: [[3000, 2620]] },

  // Outer peaceful ring lanes
  { a: 'valoria', dockA: 'ne', b: 'feybloom', dockB: 'e', waypoints: [[1820, 2550]] },
  { a: 'feybloom', dockA: 'e', b: 'sylvanis', dockB: 'se', waypoints: [[1820, 1480]] },
  { a: 'sylvanis', dockA: 'se', b: 'wildwood', dockB: 's', waypoints: [[2220, 1200]] },
  { a: 'wildwood', dockA: 's', b: 'stonehammer', dockB: 'sw', waypoints: [[3780, 1200]] },
  { a: 'stonehammer', dockA: 'sw', b: 'gromgar', dockB: 'w', waypoints: [[4150, 1520]] },
  { a: 'valoria', dockA: 'ne', b: 'coralcrest', dockB: 'n', waypoints: [[2280, 2850]] },
  { a: 'coralcrest', dockA: 'n', b: 'gromgar', dockB: 'w', waypoints: [[3950, 2450]] },

  // Long Abyssal Reach sea lanes (distant southeast edge!)
  { a: 'abyssal', dockA: 'nw', b: 'gromgar', dockB: 'w', waypoints: [[4620, 2850], [4120, 2320]] },
  { a: 'abyssal', dockA: 'nw', b: 'coralcrest', dockB: 'n', waypoints: [[4220, 3260], [3420, 2720]] },
  { a: 'abyssal', dockA: 'nw', b: 'concordia', dockB: 'se', waypoints: [[4320, 2840], [3620, 2440]] }
];

// Studio-Ghibli / Anime visual palettes per species & island (visual-only data)
export const HAIR_STYLES = ['short', 'long', 'twin-tails', 'ponytail', 'spiky', 'braided'];

export const SPECIES_PALETTES = {
  Human: {
    skins: ['#ffe1c6', '#f7cbb0', '#e5b18c'],
    hairs: ['#7b4b32', '#d99a4a', '#43557a', '#b8544b', '#5d4761'],
    eyes: ['#4c7dc4', '#5c946e', '#9c6844', '#6d5ca6'],
    outfits: ['#4b7bb5', '#c85e54', '#5f9468', '#c48f45'],
    accents: ['#f6d47d', '#f5ece0', '#e28f83'],
    accessories: ['ribbon', 'scarf', 'hat', 'pin'],
    rimColor: '#fff5d6',
    blush: 'rgba(244, 128, 134, 0.45)'
  },
  Elf: {
    skins: ['#fff0e3', '#fde6d6', '#f6dbc9'],
    hairs: ['#dce7ec', '#f1d685', '#78ba9b', '#a8c8b6', '#e6e8f4'],
    eyes: ['#4cb89f', '#64a5d8', '#b894e0', '#d4ad55'],
    outfits: ['#eff5ed', '#4c9477', '#6a9e8b', '#dfd8c3'],
    accents: ['#8be3c2', '#e8c76d', '#c3ebe0'],
    accessories: ['circlet', 'leafPin', 'brooch', 'ribbon'],
    rimColor: '#e8fff7',
    blush: 'rgba(247, 150, 158, 0.38)'
  },
  Orc: {
    skins: ['#80a862', '#6e9453', '#848f87'],
    hairs: ['#3b333a', '#6e3f32', '#524b44', '#8f5236'],
    eyes: ['#d97b38', '#cf4e44', '#d4ad42', '#7da852'],
    outfits: ['#7c5840', '#5c4e48', '#8f4738', '#68734d'],
    accents: ['#d69952', '#c9baa5', '#b8533b'],
    accessories: ['pauldron', 'bandana', 'bonePin', 'scar'],
    rimColor: '#ffe4bd',
    blush: 'rgba(218, 114, 102, 0.32)'
  },
  Demihuman: {
    skins: ['#f8d2b2', '#ecc19b', '#dfb086'],
    hairs: ['#c96c3e', '#6f798a', '#e6c08a', '#785038', '#a65c52'],
    eyes: ['#e0963d', '#5aa67e', '#6298d4', '#c95d6c'],
    outfits: ['#966740', '#5a8052', '#bd7a42', '#78624d'],
    accents: ['#f2c566', '#f2e6cf', '#e08955'],
    accessories: ['bell', 'bandana', 'feather', 'leafPin'],
    rimColor: '#ffeed1',
    blush: 'rgba(244, 134, 126, 0.48)'
  },
  Fairy: {
    skins: ['#fff0f6', '#fde8f2', '#f7e4f8'],
    hairs: ['#f299cb', '#8ce0d2', '#b99af2', '#ffe082', '#9cd4f5'],
    eyes: ['#d463b8', '#4dc7bd', '#7c7cf0', '#e387a6'],
    outfits: ['#e073ba', '#6bc9be', '#9f82e0', '#f09782'],
    accents: ['#fff3c4', '#b8fff3', '#ffd4ec'],
    accessories: ['flower', 'halo', 'starPin', 'ribbon'],
    rimColor: '#ffe8fb',
    blush: 'rgba(255, 135, 178, 0.52)'
  },
  Dwarf: {
    skins: ['#f2cbb0', '#e3b393', '#d9a484'],
    hairs: ['#b85e32', '#524b4a', '#c99352', '#8c4c3a', '#adb5bd'],
    eyes: ['#5d8cc4', '#bf7a3e', '#589c78', '#8f6b56'],
    outfits: ['#6e6a6e', '#944f38', '#4e6880', '#7c6244'],
    accents: ['#f29c3d', '#d6d3cb', '#e8b95b'],
    accessories: ['goggles', 'helmet', 'lampPin', 'beads'],
    rimColor: '#ffe4c4',
    blush: 'rgba(235, 128, 118, 0.42)'
  },
  Merfolk: {
    skins: ['#d6eff5', '#c5e6ef', '#e3f4f7'],
    hairs: ['#5bc2d6', '#ee88a2', '#7d98e0', '#8ae6c8', '#d9a6e8'],
    eyes: ['#30a8c9', '#e66c8e', '#557ce0', '#48c4a6'],
    outfits: ['#3b9cb8', '#e37b92', '#527dc9', '#4bb5a6'],
    accents: ['#fff3de', '#ffd1dc', '#a6f4ff'],
    accessories: ['pearl', 'coralPin', 'shellCrown', 'ribbon'],
    rimColor: '#dffbff',
    blush: 'rgba(245, 132, 162, 0.42)'
  },
  Demon: {
    skins: ['#c86b72', '#a86c87', '#9c6368', '#d4827d'],
    hairs: ['#38283b', '#8c2d45', '#6e4e8c', '#c9d1db', '#59333b'],
    eyes: ['#f04c42', '#e07a24', '#c95ce6', '#f2bd38'],
    outfits: ['#453042', '#6b2a3b', '#332d42', '#523836'],
    accents: ['#f27b4b', '#e0587c', '#f2b857'],
    accessories: ['hornRing', 'capePin', 'emberGem', 'scar'],
    rimColor: '#ffd4c2',
    blush: 'rgba(235, 96, 112, 0.36)'
  }
};

export const ISLAND_PALETTES = {
  concordia: {
    waterDeep: '#1d698f',
    waterShallow: '#4cc4d4',
    foam: '#f7fbfc',
    sand: '#ede0c2',
    ground: '#e6dfd1',
    groundPatch: '#cfc5b2',
    grass: '#7ab05d',
    flower: ['#f48fb1', '#ffe082', '#90caf9'],
    treeFoliage: ['#6ca64f', '#89bc5e', '#f5aac6'],
    roof: ['#3c79b8', '#2a9d8f', '#d98a36'],
    wall: '#f7f2e7',
    trim: '#e2b54f'
  },
  valoria: {
    waterDeep: '#1a6285',
    waterShallow: '#42b3c9',
    foam: '#f5fafb',
    sand: '#ead8ad',
    ground: '#7cb35b',
    groundPatch: '#649948',
    grass: '#598d3d',
    flower: ['#fff176', '#f48fb1', '#ffffff'],
    treeFoliage: ['#4d8c45', '#6ca853', '#85ba5d'],
    roof: ['#c75a4c', '#b06d41', '#4472a8'],
    wall: '#f5ebd9',
    trim: '#d4a652'
  },
  sylvanis: {
    waterDeep: '#185b7d',
    waterShallow: '#43b8bd',
    foam: '#eefcf9',
    sand: '#d8d4b4',
    ground: '#3f8a66',
    groundPatch: '#2f7052',
    grass: '#56a67b',
    flower: ['#a7f3d0', '#f9a8d4', '#e0f2fe'],
    treeFoliage: ['#2e7d5a', '#44a076', '#72cfa0'],
    roof: ['#36a69a', '#64b8b0', '#7094c9'],
    wall: '#f3f7f4',
    trim: '#8ee3c8'
  },
  gromgar: {
    waterDeep: '#1f536b',
    waterShallow: '#458ca1',
    foam: '#edf5f5',
    sand: '#c2aa84',
    ground: '#967150',
    groundPatch: '#78583c',
    grass: '#756e3f',
    flower: ['#e07a3d', '#d9a441'],
    treeFoliage: ['#666b3c', '#7a7041', '#545c36'],
    roof: ['#7c4b32', '#613c2b', '#8f5939'],
    wall: '#a37b54',
    trim: '#d97a38'
  },
  wildwood: {
    waterDeep: '#175470',
    waterShallow: '#3996a3',
    foam: '#eff8f7',
    sand: '#cfb991',
    ground: '#397049',
    groundPatch: '#2a5738',
    grass: '#4c8f59',
    flower: ['#fde047', '#fb923c', '#f5d0fe'],
    treeFoliage: ['#2d663c', '#3d824d', '#549e5d'],
    roof: ['#9c663b', '#82512d', '#b88248'],
    wall: '#ad7a49',
    trim: '#f0b859'
  },
  feybloom: {
    waterDeep: '#1e5b82',
    waterShallow: '#54b7cc',
    foam: '#f7f2fc',
    sand: '#e3cfe0',
    ground: '#4a918b',
    groundPatch: '#6b6594',
    grass: '#66b5ab',
    flower: ['#f472b6', '#c084fc', '#5eead4'],
    treeFoliage: ['#8c5bb8', '#db5ea3', '#3db5a8'],
    roof: ['#b45ad9', '#d9579b', '#4ab8b2'],
    wall: '#fcf0fa',
    trim: '#f4a8ff'
  },
  stonehammer: {
    waterDeep: '#184e69',
    waterShallow: '#428aa1',
    foam: '#f2f7fa',
    sand: '#b7bec4',
    ground: '#7e8691',
    groundPatch: '#646c78',
    grass: '#5e7869',
    flower: ['#bae6fd', '#fde68a'],
    treeFoliage: ['#345e4c', '#457560', '#dbe7f2'],
    roof: ['#525b69', '#6c7787', '#9c5c3e'],
    wall: '#8c949e',
    trim: '#f59e42'
  },
  coralcrest: {
    waterDeep: '#146285',
    waterShallow: '#38cad4',
    foam: '#f7feff',
    sand: '#f5e4b5',
    ground: '#ebd7a2',
    groundPatch: '#d4be87',
    grass: '#45b8a8',
    flower: ['#fb7185', '#f472b6', '#38bdf8'],
    treeFoliage: ['#36a888', '#4dc29d', '#70d6b3'],
    roof: ['#e8687f', '#38a8c7', '#a676db'],
    wall: '#faf3e3',
    trim: '#ffd88a'
  },
  abyssal: {
    waterDeep: '#26182b',
    waterShallow: '#59262f',
    foam: '#b8766c',
    sand: '#4f3f42',
    ground: '#362a30',
    groundPatch: '#261d22',
    grass: '#6b3532',
    flower: ['#f97316', '#ef4444'],
    treeFoliage: ['#4d2c36', '#613338', '#3d252e'],
    roof: ['#261b26', '#4a212b', '#382236'],
    wall: '#3b2c36',
    trim: '#f26429'
  }
};

