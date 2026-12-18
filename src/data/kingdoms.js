// Data-driven Kingdoms, Rulers, Traits, Procedural Emblems, and Daily Ruler Decisions

export const RULER_TRAITS = {
  wise: { label: 'Wise', weights: { SignPact: 1.4, PostQuest: 1.25, SendAid: 1.25, RequestHelp: 1.2 } },
  greedy: { label: 'Greedy', weights: { SignPact: 1.35, PostQuest: 0.75, SendAid: 0.35, DeclareFestival: 0.55, RaiseGuards: 0.85 } },
  brave: { label: 'Brave', weights: { RaiseGuards: 1.45, PostQuest: 1.35, RewardHeroes: 1.3, RequestHelp: 0.7 } },
  cautious: { label: 'Cautious', weights: { RaiseGuards: 1.4, RequestHelp: 1.5, SignPact: 1.2, DeclareFestival: 0.7 } },
  generous: { label: 'Generous', weights: { SendAid: 1.65, DeclareFestival: 1.45, RewardHeroes: 1.5, PostQuest: 1.2 } }
};

export const RULER_TRAIT_KEYS = Object.keys(RULER_TRAITS);

export const KINGDOMS_DATA = [
  {
    id: 'concordia',
    islandId: 'concordia',
    name: 'Council of Harmony',
    rulerTitle: 'High Chancellor',
    fixedRulerName: null,
    species: 'Human',
    color: '#d9a441',
    accent: '#fff9e6',
    emblem: { shape: 'circle', symbol: 'balance' },
    treasury: 650,
    security: 88,
    morale: 85,
    reputation: 90,
    army: 8,
    isCouncil: true
  },
  {
    id: 'valoria',
    islandId: 'valoria',
    name: 'Kingdom of Valoria',
    rulerTitle: 'King',
    fixedRulerName: 'Aldric',
    species: 'Human',
    color: '#3b6ea5',
    accent: '#fde047',
    emblem: { shape: 'shield', symbol: 'crown' },
    treasury: 480,
    security: 72,
    morale: 76,
    reputation: 70,
    army: 6
  },
  {
    id: 'sylvanis',
    islandId: 'sylvanis',
    name: 'Sylvanis Court',
    rulerTitle: 'Queen',
    fixedRulerName: null,
    species: 'Elf',
    color: '#2d936c',
    accent: '#a7f3d0',
    emblem: { shape: 'banner', symbol: 'leaf' },
    treasury: 420,
    security: 78,
    morale: 82,
    reputation: 75,
    army: 5
  },
  {
    id: 'stonehammer',
    islandId: 'stonehammer',
    name: 'Stonehammer Hold',
    rulerTitle: 'King',
    fixedRulerName: null,
    species: 'Dwarf',
    color: '#d97706',
    accent: '#e2e8f0',
    emblem: { shape: 'shield', symbol: 'hammer' },
    treasury: 520,
    security: 80,
    morale: 75,
    reputation: 72,
    army: 7
  },
  {
    id: 'wildwood',
    islandId: 'wildwood',
    name: 'Wildwood Tribes',
    rulerTitle: 'Beast Chieftain',
    fixedRulerName: null,
    species: 'Demihuman',
    color: '#8b5e34',
    accent: '#facc15',
    emblem: { shape: 'circle', symbol: 'paw' },
    treasury: 310,
    security: 70,
    morale: 78,
    reputation: 64,
    army: 5
  },
  {
    id: 'feybloom',
    islandId: 'feybloom',
    name: 'Feybloom Glade',
    rulerTitle: 'Fairy Queen',
    fixedRulerName: null,
    species: 'Fairy',
    color: '#d946ef',
    accent: '#5eead4',
    emblem: { shape: 'circle', symbol: 'star' },
    treasury: 360,
    security: 68,
    morale: 86,
    reputation: 74,
    army: 4
  },
  {
    id: 'coralcrest',
    islandId: 'coralcrest',
    name: 'Coralcrest Reef',
    rulerTitle: 'Princess',
    fixedRulerName: null,
    species: 'Merfolk',
    color: '#0891b2',
    accent: '#fda4af',
    emblem: { shape: 'banner', symbol: 'wave' },
    treasury: 410,
    security: 74,
    morale: 80,
    reputation: 71,
    army: 5
  },
  {
    id: 'gromgar',
    islandId: 'gromgar',
    name: "Grom'gar Clan",
    rulerTitle: 'Warchief',
    fixedRulerName: null,
    species: 'Orc',
    color: '#4d7c3f',
    accent: '#fb923c',
    emblem: { shape: 'shield', symbol: 'fang' },
    treasury: 340,
    security: 82,
    morale: 74,
    reputation: 60,
    army: 7
  }
];

export const BRANCH_GUILD_ISLANDS = ['concordia', 'valoria', 'stonehammer', 'gromgar', 'coralcrest'];
