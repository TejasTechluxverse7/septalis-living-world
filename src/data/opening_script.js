// Data-driven Opening Script for "The World of Septalis"
// Every line has { id, speaker, text, emotion, camera } for VoiceDirector & OpeningSequence.

export const OPENING_LINES = [
  // 1. Cold Open (Dawn over Sea)
  {
    id: 'cold_open_1',
    speaker: 'Narrator',
    text: 'Before the first lantern was lit, there was only the endless sea and one golden sun above it. Septalis is an ocean world of nine islands, ruled by one sun that never lies.',
    emotion: 'neutral',
    camera: { type: 'sky_descend', x: 3000, y: 2000, zoom: 0.34 }
  },
  {
    id: 'cold_open_2',
    speaker: 'Narrator',
    text: 'Every dawn it rises over the horizon, and the peoples of the sea wake with it to chart their own fate.',
    emotion: 'smile',
    camera: { type: 'pan', x: 3000, y: 2000, zoom: 0.44 }
  },

  // 2. World Intro
  {
    id: 'world_overview_1',
    speaker: 'Narrator',
    text: 'Across these waters lie nine distinct territories, connected by tall-masted ships and ancient sea routes. Every soul you see here acts by their own will—foraging, crafting, trading, and sailing wherever curiosity leads.',
    emotion: 'neutral',
    camera: { type: 'orbit_wide', x: 3000, y: 2000, zoom: 0.38 }
  },

  // 3. Valoria (Human) + Aldric Sol
  {
    id: 'valoria_narr',
    speaker: 'Narrator',
    text: 'In the south lies Valoria, a fertile human kingdom of golden wheat fields, turning windmills, busy timber docks, and a proud white-stone castle. Here the king keeps watch alongside the Adventurers Guild.',
    emotion: 'smile',
    camera: { type: 'fly', islandId: 'valoria', zoom: 1.45 }
  },
  {
    id: 'aldric_intro',
    speaker: 'Aldric Sol',
    text: 'The sun shines kindly on our fields and stone towers today. Travelers from every shore are welcome inside Valoria, so long as their blades serve peace!',
    emotion: 'determined',
    camera: { type: 'focus_char', speaker: 'Aldric Sol', islandId: 'valoria', species: 'Human', role: 'Ruler', zoom: 2.3 }
  },

  // 4. Sylvanis (Elf) + Lyra Silverleaf
  {
    id: 'sylvanis_narr',
    speaker: 'Narrator',
    text: 'To the northwest rise the emerald glades of Sylvanis, home to the elves. Waterfalls spill past ivory spires, all sheltered beneath the Great Tree that remembers every age.',
    emotion: 'neutral',
    camera: { type: 'fly', islandId: 'sylvanis', zoom: 1.5 }
  },
  {
    id: 'lyra_intro',
    speaker: 'Lyra Silverleaf',
    text: 'Listen closely to the wind through the silver leaves. The Great Tree remembers every arrow loosed in mercy and every promise kept beneath its boughs.',
    emotion: 'smile',
    camera: { type: 'focus_char', speaker: 'Lyra Silverleaf', islandId: 'sylvanis', species: 'Elf', role: 'Archer', zoom: 2.35 }
  },

  // 5. Grom'gar (Orc) + Krag Ironjaw
  {
    id: 'gromgar_narr',
    speaker: 'Narrator',
    text: 'Along the eastern cliffs stands Grom’gar, ringed by timber palisades, watchtowers, and roaring bonfires. This orc clan were raiders once, yet honor turned them into proud guardians of stone and hearth.',
    emotion: 'determined',
    camera: { type: 'fly', islandId: 'gromgar', zoom: 1.45 }
  },
  {
    id: 'krag_intro',
    speaker: 'Krag Ironjaw',
    text: 'We were raiders once; now we guard our walls and forge our own honor! Step near our fires as a friend, and our axes stand beside yours.',
    emotion: 'smirk',
    camera: { type: 'focus_char', speaker: 'Krag Ironjaw', islandId: 'gromgar', species: 'Orc', role: 'Warrior', zoom: 2.3 }
  },

  // 6. Wildwood (Demihuman) + Rina Kitsune
  {
    id: 'wildwood_narr',
    speaker: 'Narrator',
    text: 'Farther north lies Wildwood, a canopy maze of swaying rope bridges and lofty treehouses. Animal-eared demihuman nomads leap from branch to branch and scout the northern sea.',
    emotion: 'smile',
    camera: { type: 'fly', islandId: 'wildwood', zoom: 1.5 }
  },
  {
    id: 'rina_intro',
    speaker: 'Rina Kitsune',
    text: 'Ooh, are you charting the islands too? I already marked three secret shortcuts across the canopy—come race me across the bridges!',
    emotion: 'laugh',
    camera: { type: 'focus_char', speaker: 'Rina Kitsune', islandId: 'wildwood', species: 'Demihuman', role: 'Scout', zoom: 2.35 }
  },

  // 7. Feybloom (Fairy) + Lumi Dewpetal
  {
    id: 'feybloom_narr',
    speaker: 'Narrator',
    text: 'West across sparkling tides shimmers Feybloom, a twilight grove of giant spotted mushrooms and gentle magic. Fairies weave drifting sparkles that bloom brightest once night falls.',
    emotion: 'smile',
    camera: { type: 'fly', islandId: 'feybloom', zoom: 1.65 }
  },
  {
    id: 'lumi_intro',
    speaker: 'Lumi Dewpetal',
    text: 'Teehee! Watch the mushroom caps light up when we twirl! Sprinkle a pinch of moon-dew, and even tired travelers feel light as petals!',
    emotion: 'laugh',
    camera: { type: 'focus_char', speaker: 'Lumi Dewpetal', islandId: 'feybloom', species: 'Fairy', role: 'Sprite', zoom: 2.45 }
  },

  // 8. Stonehammer (Dwarf) + Bram Forgeheart
  {
    id: 'stonehammer_narr',
    speaker: 'Narrator',
    text: 'High among frosted crags sits Stonehammer, where snow-capped peaks feed roaring waterwheels and deep iron mines. Day and night, dwarven smiths hammer glowing steel inside their mountain forges.',
    emotion: 'determined',
    camera: { type: 'fly', islandId: 'stonehammer', zoom: 1.48 }
  },
  {
    id: 'bram_intro',
    speaker: 'Bram Forgeheart',
    text: 'Hmph! Keep your boots dry and step clear of the anvil sparks! Good steel needs cold mountain water, steady bellows, and zero slackers!',
    emotion: 'smirk',
    camera: { type: 'focus_char', speaker: 'Bram Forgeheart', islandId: 'stonehammer', species: 'Dwarf', role: 'Smith', zoom: 2.35 }
  },

  // 9. Coralcrest (Merfolk) + Nerida Pearlshell
  {
    id: 'coralcrest_narr',
    speaker: 'Narrator',
    text: 'To the south gleams Coralcrest, a turquoise tropical lagoon ringed by living coral reefs and white beaches. At the harbor headland, a tall coastal lighthouse guides ships safely through the shoals.',
    emotion: 'smile',
    camera: { type: 'fly', islandId: 'coralcrest', zoom: 1.5 }
  },
  {
    id: 'nerida_intro',
    speaker: 'Nerida Pearlshell',
    text: 'The tide brings stories from every corner of Septalis. As long as our lighthouse beam turns over the lagoon, no honest sailor will ever lose the way home.',
    emotion: 'smile',
    camera: { type: 'focus_char', speaker: 'Nerida Pearlshell', islandId: 'coralcrest', species: 'Merfolk', role: 'Fisher', zoom: 2.35 }
  },

  // 10. Concordia (City of Harmony) + Pip Crankbolt (Goblin Tinkerer)
  {
    id: 'concordia_narr',
    speaker: 'Narrator',
    text: 'And at the heart of the ocean rises Concordia, the walled white-stone City of Harmony. Here, every peaceful soul—human, elf, orc, fairy, dwarf, merfolk, and even reformed goblins—may trade, settle, and live together.',
    emotion: 'smile',
    camera: { type: 'fly', islandId: 'concordia', zoom: 1.5 }
  },
  {
    id: 'pip_intro',
    speaker: 'Pip Crankbolt',
    text: 'Hold on, check out this brass compass—calibrated it myself! Three gears, zero explosions today, and it always points straight to Concordia market stalls!',
    emotion: 'grin',
    camera: { type: 'focus_char', speaker: 'Pip Crankbolt', islandId: 'concordia', species: 'Goblin', role: 'Tinkerer', zoom: 2.4 }
  },

  // 11. "Everyone Else" Townsfolk Montage
  {
    id: 'montage_narr',
    speaker: 'Narrator',
    text: 'Beyond legends and banners beats the quiet rhythm of everyday life. Farmers sow wheat at sunrise, smiths temper blades, fishers haul bright nets, guards walk the ramparts, merchants bargain beneath awnings, and children chase seagulls along the docks.',
    emotion: 'smile',
    camera: { type: 'pan_crowd', islandId: 'concordia', zoom: 1.25 }
  },

  // 12. Abyssal Reach (Threat + Raiders + Vexil + Demon King Malakor)
  {
    id: 'abyssal_narr',
    speaker: 'Narrator',
    text: 'Yet across dark waters in the southeast smolders Abyssal Reach. Beneath ash clouds and glowing lava rivers stands an obsidian fortress where demons, flying wyverns, and goblin hordes gather strength for war.',
    emotion: 'worried',
    camera: { type: 'fly', islandId: 'abyssal', zoom: 1.38 }
  },
  {
    id: 'snarl_intro',
    speaker: 'Snarl Fangtooth',
    text: 'Heh heh! Shiny merchant ships sailing nice and slow... tonight we snatch the cargo and burn the sails!',
    emotion: 'angry',
    camera: { type: 'focus_char', speaker: 'Snarl Fangtooth', islandId: 'abyssal', species: 'Goblin', role: 'Raider', zoom: 2.2 }
  },
  {
    id: 'ruk_intro',
    speaker: 'Ruk Bloodaxe',
    text: 'Soft southern castles crumble fast beneath iron! Let the bells ring—my raiders march at moonrise!',
    emotion: 'angry',
    camera: { type: 'focus_char', speaker: 'Ruk Bloodaxe', islandId: 'abyssal', species: 'Orc', role: 'Brute', zoom: 2.2 }
  },
  {
    id: 'vexil_intro',
    speaker: 'Vexil Abyssborne',
    text: 'Let the Council light all the beacons they wish. Every ward across Septalis breaks cleanly when you know which fracture to strike.',
    emotion: 'smirk',
    camera: { type: 'focus_char', speaker: 'Vexil Abyssborne', islandId: 'abyssal', species: 'Demon', role: 'Mage', zoom: 2.25 }
  },
  {
    id: 'malakor_monologue',
    speaker: 'Demon King Malakor',
    text: 'So the sun-blessed kingdoms still cling to fragile treaties across calm seas. Enjoy your bright markets while twilight still lingers in the east. When the long shadow falls, we shall see whose will truly governs Septalis.',
    emotion: 'cold',
    camera: { type: 'focus_char', speaker: 'Demon King Malakor', islandId: 'abyssal', species: 'DemonKing', role: 'Ruler', zoom: 2.4 }
  },

  // 13. The Prophecy & Summoning
  {
    id: 'prophecy_narr',
    speaker: 'Narrator',
    text: 'Ancient scrolls speak of a turning tide: when darkness rises from Abyssal Reach, heroes will be called from beyond another world to stand beside Septalis.',
    emotion: 'determined',
    camera: { type: 'fly', islandId: 'concordia', zoom: 1.55 }
  },
  {
    id: 'guildmaster_intro',
    speaker: 'Guildmaster',
    text: 'The quest boards are posted and beacons are lit! When our summoned champions arrive in Concordia Plaza, the Grand Guild stands ready to test their mettle.',
    emotion: 'determined',
    camera: { type: 'focus_char', speaker: 'Guildmaster', islandId: 'concordia', species: 'Human', role: 'Guildmaster', zoom: 2.25 }
  },
  {
    id: 'courtmage_intro',
    speaker: 'Court Mage',
    text: 'Hold steady as the astral circle aligns with the Sun of Septalis... Crossing the veil between worlds now—step forth, travelers from beyond!',
    emotion: 'surprised',
    camera: { type: 'focus_char', speaker: 'Court Mage', islandId: 'concordia', species: 'Elf', role: 'Mage', zoom: 2.3 }
  }
];

export const OPENING_LINES_BY_ID = Object.fromEntries(OPENING_LINES.map((l) => [l.id, l]));

export const OPENING_BEATS = [
  {
    id: 'cold_open',
    title: 'Prologue — Beneath One Sun',
    caption: 'Look toward the horizon as dawn breaks over Septalis...',
    subtitleStyle: 'cinematic_whisper',
    mood: 'dawn_calm',
    sunTime: 0.24,
    fadeBlackStart: 0.96,
    fadeBlackEnd: 0.0,
    minDuration: 6.5,
    camera: { x: 3000, y: 2000, zoom: 0.34, move: 'descend' },
    lineIds: ['cold_open_1', 'cold_open_2']
  },
  {
    id: 'world_intro',
    title: 'The Ocean World of Septalis',
    caption: 'Nine island realms connected by sea routes & free will',
    subtitleStyle: 'standard',
    mood: 'ocean_morning',
    sunTime: 0.33,
    minDuration: 6.5,
    camera: { x: 3000, y: 2000, zoom: 0.39, move: 'pan' },
    lineIds: ['world_overview_1']
  },
  {
    id: 'valoria',
    title: 'Valoria — Human Kingdom',
    caption: 'Farmland · Windmills · Docks · Royal Castle',
    subtitleStyle: 'island',
    mood: 'pastoral',
    islandId: 'valoria',
    featuredCharacter: { speaker: 'Aldric Sol', species: 'Human', role: 'Ruler', alignment: 'peaceful' },
    sunTime: 0.37,
    minDuration: 7.5,
    camera: { zoom: 1.45, move: 'fly' },
    lineIds: ['valoria_narr', 'aldric_intro']
  },
  {
    id: 'sylvanis',
    title: 'Sylvanis — Elven Glades',
    caption: 'The Great Tree · Waterfalls · Ivory Spires',
    subtitleStyle: 'island',
    mood: 'mystic_forest',
    islandId: 'sylvanis',
    featuredCharacter: { speaker: 'Lyra Silverleaf', species: 'Elf', role: 'Archer', adv: { classKey: 'Archer', rank: 'A' }, alignment: 'peaceful' },
    sunTime: 0.41,
    minDuration: 7.5,
    camera: { zoom: 1.5, move: 'fly' },
    lineIds: ['sylvanis_narr', 'lyra_intro']
  },
  {
    id: 'gromgar',
    title: "Grom'gar — Proud Orcish Palisade",
    caption: 'Timber Fortress · Bonfires · Watchtowers',
    subtitleStyle: 'island',
    mood: 'hearth_drums',
    islandId: 'gromgar',
    featuredCharacter: { speaker: 'Krag Ironjaw', species: 'Orc', role: 'Warrior', alignment: 'peaceful' },
    sunTime: 0.44,
    minDuration: 7.5,
    camera: { zoom: 1.45, move: 'fly' },
    lineIds: ['gromgar_narr', 'krag_intro']
  },
  {
    id: 'wildwood',
    title: 'Wildwood — Treehouse Nomads',
    caption: 'Canopy Treehouses · Rope Bridges · Demihuman Scouts',
    subtitleStyle: 'island',
    mood: 'forest_wind',
    islandId: 'wildwood',
    featuredCharacter: { speaker: 'Rina Kitsune', species: 'Demihuman', role: 'Scout', adv: { classKey: 'Rogue', rank: 'C' }, alignment: 'peaceful' },
    sunTime: 0.47,
    minDuration: 7.5,
    camera: { zoom: 1.5, move: 'fly' },
    lineIds: ['wildwood_narr', 'rina_intro']
  },
  {
    id: 'feybloom',
    title: 'Feybloom — Twilight Mushroom Grove',
    caption: 'Giant Glowing Mushrooms · Fairy Magic',
    subtitleStyle: 'island',
    mood: 'chimes',
    islandId: 'feybloom',
    featuredCharacter: { speaker: 'Lumi Dewpetal', species: 'Fairy', role: 'Sprite', alignment: 'peaceful' },
    sunTime: 0.68,
    minDuration: 7.5,
    camera: { zoom: 1.65, move: 'fly' },
    lineIds: ['feybloom_narr', 'lumi_intro']
  },
  {
    id: 'stonehammer',
    title: 'Stonehammer — Mountain Forges',
    caption: 'Snow Peaks · Mines · Waterwheels · Dwarven Anvils',
    subtitleStyle: 'island',
    mood: 'forge',
    islandId: 'stonehammer',
    featuredCharacter: { speaker: 'Bram Forgeheart', species: 'Dwarf', role: 'Smith', alignment: 'peaceful' },
    sunTime: 0.42,
    minDuration: 7.5,
    camera: { zoom: 1.48, move: 'fly' },
    lineIds: ['stonehammer_narr', 'bram_intro']
  },
  {
    id: 'coralcrest',
    title: 'Coralcrest — Lagoon & Lighthouse',
    caption: 'Coral Reefs · Turquoise Shoals · Merfolk Shores',
    subtitleStyle: 'island',
    mood: 'lagoon',
    islandId: 'coralcrest',
    featuredCharacter: { speaker: 'Nerida Pearlshell', species: 'Merfolk', role: 'Fisher', alignment: 'peaceful' },
    sunTime: 0.40,
    minDuration: 7.5,
    camera: { zoom: 1.5, move: 'fly' },
    lineIds: ['coralcrest_narr', 'nerida_intro']
  },
  {
    id: 'concordia',
    title: 'Concordia — The City of Harmony',
    caption: 'White-Stone Sanctuary · Grand Market · All Species Together',
    subtitleStyle: 'island',
    mood: 'bustling_plaza',
    islandId: 'concordia',
    featuredCharacter: { speaker: 'Pip Crankbolt', species: 'Goblin', role: 'Tinkerer', alignment: 'peaceful' },
    sunTime: 0.45,
    minDuration: 8.0,
    camera: { zoom: 1.52, move: 'fly' },
    lineIds: ['concordia_narr', 'pip_intro']
  },
  {
    id: 'montage',
    title: 'Everyday Life Across the Sea',
    caption: 'Farmers · Smiths · Fishers · Guards · Merchants · Children',
    subtitleStyle: 'montage',
    mood: 'bustling_plaza',
    islandId: 'concordia',
    sunTime: 0.50,
    minDuration: 7.0,
    camera: { zoom: 1.25, move: 'pan_crowd' },
    lineIds: ['montage_narr']
  },
  {
    id: 'abyssal_threat',
    title: 'Abyssal Reach — Shadow in the East',
    caption: '[ominous drums · distant thunder & obsidian flames]',
    subtitleStyle: 'dramatic',
    mood: 'abyssal',
    islandId: 'abyssal',
    dramatic: true,
    featuredCharacter: { speaker: 'Demon King Malakor', species: 'DemonKing', role: 'Ruler', alignment: 'harmful', isDemonKing: true },
    extraCast: [
      { speaker: 'Snarl Fangtooth', species: 'Goblin', role: 'Raider', alignment: 'harmful', kind: 'Goblin' },
      { speaker: 'Ruk Bloodaxe', species: 'Orc', role: 'Brute', alignment: 'harmful', kind: 'HostileOrc' },
      { speaker: 'Vexil Abyssborne', species: 'Demon', role: 'Mage', alignment: 'harmful', adv: { classKey: 'Mage', rank: 'A' } }
    ],
    sunTime: 0.80,
    minDuration: 11.0,
    camera: { zoom: 1.38, move: 'fly' },
    lineIds: ['abyssal_narr', 'snarl_intro', 'ruk_intro', 'vexil_intro', 'malakor_monologue']
  },
  {
    id: 'summoning_prophecy',
    title: 'The Astral Prophecy & Summoning',
    caption: 'Concordia Plaza · Answering the Call Across Worlds',
    subtitleStyle: 'ceremony',
    mood: 'ceremony',
    islandId: 'concordia',
    featuredCharacter: { speaker: 'Court Mage', species: 'Elf', role: 'Mage', adv: { classKey: 'Mage', rank: 'S' }, alignment: 'peaceful' },
    extraCast: [
      { speaker: 'Guildmaster', species: 'Human', role: 'Guildmaster', alignment: 'peaceful' }
    ],
    sunTime: 0.34,
    minDuration: 8.5,
    camera: { zoom: 1.55, move: 'fly' },
    lineIds: ['prophecy_narr', 'guildmaster_intro', 'courtmage_intro']
  }
];
