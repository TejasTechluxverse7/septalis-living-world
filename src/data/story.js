// Data-driven Opening Cinematic, Summoning Ritual, 10-Chapter Story Arc, Archetypes, and Endless Arcs

export const OPENING_CINEMATIC = [
  {
    id: 'ocean',
    title: 'The Sun of Septalis',
    target: { x: 3000, y: 2000, zoom: 0.42 },
    dwellSec: 5.5,
    lines: [
      'Across the endless azure sea of Septalis sails a single golden truth: the Sun that never lies.',
      'Beneath its arc, nine living islands breathe with villagers, sailors, and souls of every kind.'
    ]
  },
  {
    id: 'valoria',
    title: 'Valoria',
    islandId: 'valoria',
    zoom: 1.35,
    dwellSec: 5.5,
    lines: [
      'On golden southern meadows stands Valoria, where farmers tend wheat beneath turning windmills.',
      'Inside its stone castle, King Aldric and the branch Guild watch over merchants setting sail at dawn.'
    ]
  },
  {
    id: 'sylvanis',
    title: 'Sylvanis',
    islandId: 'sylvanis',
    zoom: 1.35,
    dwellSec: 5.0,
    lines: [
      'Northward across the misty narrows rises Sylvanis, cradled by the luminous Great Tree that remembers every song.',
      'Elven herbalists gather silverleaf beside ivory spires and singing waterfalls.'
    ]
  },
  {
    id: 'gromgar',
    title: "Grom'gar",
    islandId: 'gromgar',
    zoom: 1.35,
    dwellSec: 5.0,
    lines: [
      "Far to the east stand the timber palisades of Grom'gar, home to proud orc warriors.",
      'Once feared as raiders, their clan now honors oaths around crackling bonfires and protects the outer sea lanes.'
    ]
  },
  {
    id: 'wildwood',
    title: 'Wildwood',
    islandId: 'wildwood',
    zoom: 1.35,
    dwellSec: 4.5,
    lines: [
      'High above emerald ferns, the demihuman nomads of Wildwood lace canopy treehouses with rope bridges.',
      'Swift scouts leap across the boughs while fireflies drift through twilight glades.'
    ]
  },
  {
    id: 'feybloom',
    title: 'Feybloom',
    islandId: 'feybloom',
    zoom: 1.35,
    dwellSec: 4.5,
    lines: [
      'In the western twilight glow, giant spotted mushrooms illuminate the fairy sanctuary of Feybloom.',
      'Mischievous sprites bottle moon-dew nectar beneath swirling trails of starlight pollen.'
    ]
  },
  {
    id: 'stonehammer',
    title: 'Stonehammer',
    islandId: 'stonehammer',
    zoom: 1.35,
    dwellSec: 4.5,
    lines: [
      'Beneath snow-crowned peaks, dwarven smiths stoke roaring mountain forges in Stonehammer Hold.',
      'Waterwheels turn day and night, hammering runic steel for travelers across the sea.'
    ]
  },
  {
    id: 'coralcrest',
    title: 'Coralcrest',
    islandId: 'coralcrest',
    zoom: 1.35,
    dwellSec: 4.5,
    lines: [
      'South across warm turquoise lagoons, merfolk singers tend radiant reefs around the Coralcrest lighthouse.',
      'Its sweeping beacon guides every merchant vessel home before midnight falls.'
    ]
  },
  {
    id: 'concordia',
    title: 'Concordia, City of Harmony',
    islandId: 'concordia',
    zoom: 1.3,
    dwellSec: 5.5,
    lines: [
      'At the heart of Septalis gleams Concordia—walled in white marble and crowned with gold.',
      'Here every species meets in peace, trading beneath striped stalls around the Central Adventurer Guild.'
    ]
  },
  {
    id: 'abyssal',
    title: 'Abyssal Reach',
    islandId: 'abyssal',
    zoom: 1.55,
    dwellSec: 6.0,
    dramatic: true,
    caption: '[ominous drums]',
    lines: [
      'Yet far beyond the southern trench smolders Abyssal Reach under a bruised, crimson sky.',
      'Demons, storm wyverns, and goblin hordes stir around the Obsidian Fortress—forcing the Council to attempt a forbidden Summoning.'
    ]
  }
];

export const SUMMONED_HERO_PRESETS = [
  {
    id: 'ren',
    name: 'Ren Aoyama',
    species: 'Human',
    modernOutfit: 'hoodie',
    outfitName: 'Cobalt Street Hoodie',
    defaultClass: 'Warrior',
    traits: ['brave', 'curious'],
    bio: 'A calm high-school kendo captain pulled straight from an evening train platform.'
  },
  {
    id: 'sora',
    name: 'Sora Takahashi',
    species: 'Human',
    modernOutfit: 'school_uniform',
    outfitName: 'Academy Blazer',
    defaultClass: 'Mage',
    traits: ['wise', 'cheerful'],
    bio: 'A sharp astronomy club president clutching a notebook full of star charts.'
  },
  {
    id: 'kai',
    name: 'Kai Sato',
    species: 'Human',
    modernOutfit: 'sports_gear',
    outfitName: 'Track Windbreaker',
    defaultClass: 'Archer',
    traits: ['ambitious', 'wanderer'],
    bio: 'An agile track sprinter with quick reflexes and an unshakable competitive streak.'
  }
];

export const ARCHETYPE_NPCS = [
  { key: 'mentor', name: 'Guildmaster Vance', species: 'Human', islandId: 'concordia', role: 'Guildmaster', traits: ['wise', 'generous'], title: 'Veteran Mentor' },
  { key: 'stranger', name: 'Vespera', species: 'Demon', reformed: true, islandId: 'concordia', role: 'Adventurer', classKey: 'Rogue', traits: ['curious', 'cautious'], title: 'Mysterious Stranger' }
];

export const STORY_CHAPTERS = [
  {
    id: 1,
    episode: 'Episode 1: Blue Sky, Strange World',
    teaser: 'Next Episode: Herbs, Slimes, and a Guild Badge.',
    trigger: { flag: 'summoned_hero_chosen' },
    islandId: 'concordia',
    dialogue: [
      { speaker: 'Guildmaster Vance', expr: 'surprised', text: 'By the Sun of Septalis... the circle actually held! Three travelers from beyond the sky.' },
      { speaker: 'Hero', expr: 'surprised', text: 'Where am I? Wait—is that a floating translucent Status Window right in front of my eyes?!' },
      {
        speaker: 'Guildmaster Vance', expr: 'happy',
        text: 'That is the Hero’s Blessing, traveler. Tell me—how will you answer Concordia’s call?',
        choices: [
          { label: 'I’ll protect everyone who welcomed us.', setFlag: 'hero_oath_protect', moraleDelta: 5, reply: 'Spoken like a true shield of Septalis! Take your Rank F Guild crest.' },
          { label: 'I want to explore every island and grow stronger.', setFlag: 'hero_oath_explore', goldDelta: 30, reply: 'Curiosity keeps an adventurer alive. Here is 30 gold for supplies—register at my board!' },
          { label: 'First, tell me why demons are marching.', setFlag: 'hero_oath_truth', repDelta: 5, reply: 'Sharp mind. Prove yourself on a starter contract and I will share what our scouts saw.' }
        ]
      }
    ],
    reward: { xp: 40, gold: 50, unlockFlag: 'ch1_done' }
  },
  {
    id: 2,
    episode: 'Episode 2: Slimes & Silverleaf',
    teaser: 'Next Episode: Smoke Over Valoria’s Windmills.',
    trigger: { flag: 'ch1_done', minHeroLevel: 1 },
    islandId: 'concordia',
    questSpec: { type: 'HuntMonsters', title: 'Concordia Perimeter Trial', targetKind: 'Slime', targetCount: 3, difficulty: 'F', islandId: 'concordia' },
    dialogue: [
      { speaker: 'Guildmaster Vance', expr: 'neutral', text: 'Your first contract is live on the Guild Board: clear 3 Dew Slimes near the harbor.' },
      { speaker: 'Hero', expr: 'happy', text: 'Got it! Press Q anytime to track quests, or E at the Guild Board. Let’s move!' }
    ],
    reward: { xp: 60, gold: 65, item: 'herb_potion', unlockFlag: 'ch2_done' }
  },
  {
    id: 3,
    episode: 'Episode 3: The Goblins Who Came at Dusk',
    teaser: 'Next Episode: Wings Shadowing the Snow Peaks.',
    trigger: { flag: 'ch2_done' },
    islandId: 'valoria',
    dialogue: [
      { speaker: 'King Aldric', expr: 'angry', text: 'Hero of Concordia! Goblin raiders are swarming Valoria’s wheat fields as dusk falls!' },
      {
        speaker: 'King Aldric', expr: 'neutral',
        text: 'Drive them back from our farms and accept Valoria’s gratitude.',
        choices: [
          { label: 'Charge straight into the goblin pack!', setFlag: 'ch3_aggressive', reply: 'Courageous! My castle guards will flank alongside you!' },
          { label: 'Guard the cottages and evacuate villagers first.', setFlag: 'ch3_protective', moraleDelta: 8, reply: 'Wise and compassionate! The people will remember your mercy.' }
        ]
      }
    ],
    reward: { xp: 100, gold: 120, item: 'iron_blade', unlockFlag: 'ch3_done' }
  },
  {
    id: 4,
    episode: 'Episode 4: Forged Under Wyvern Skies',
    teaser: 'Next Episode: Four Crowns Across the Sea.',
    trigger: { flag: 'ch3_done' },
    islandId: 'stonehammer',
    dialogue: [
      { speaker: 'Stonehammer King', expr: 'angry', text: 'Storm Wyverns have swooped down from the east! Help us clear the skies and our master smith will forge your weapon!' },
      { speaker: 'Hero', expr: 'happy', text: 'Wyverns? Bring them on—this forge fire is heating up!' }
    ],
    reward: { xp: 150, gold: 160, item: 'dwarf_hammer', unlockFlag: 'ch4_done' }
  },
  {
    id: 5,
    episode: 'Episode 5: Allies of the Nine Seas',
    teaser: 'Next Episode: The Grand Concordia Tournament.',
    trigger: { flag: 'ch4_done' },
    islandId: 'sylvanis',
    dialogue: [
      { speaker: 'Vespera', expr: 'neutral', text: 'I have watched you from the shadows, summoner. Four realms still hesitate to join Concordia’s pact.' },
      {
        speaker: 'Vespera', expr: 'happy',
        text: 'Earn trust from Sylvanis, Wildwood, Feybloom, and Coralcrest—only united can Septalis endure.',
        choices: [
          { label: 'Why is a demon helping us?', setFlag: 'ch5_trusted_vespera', reply: 'Because not all born under Abyssal ash wish the world to burn. Remember that when you reach the Rift.' },
          { label: 'Actions speak louder than cloaks. We’ll earn their trust.', setFlag: 'ch5_focused', reply: 'Fair enough, Hero. Meet me at the Concordia Tournament once the banners rise.' }
        ]
      }
    ],
    reward: { xp: 200, gold: 200, item: 'fey_mantle', unlockFlag: 'ch5_done' }
  },
  {
    id: 6,
    episode: 'Episode 6: Clash of Banners in Concordia',
    teaser: 'Next Episode: Beyond the Southern Trench.',
    trigger: { flag: 'ch5_done' },
    islandId: 'concordia',
    dialogue: [
      { speaker: 'Guildmaster Vance', expr: 'happy', text: 'The Concordia Grand Tournament has begun! Every kingdom sends champions—and your summoned rival is waiting in the arena!' },
      { speaker: 'Hero', expr: 'surprised', text: 'Time to test everything we learned—and awaken our Resonance!' }
    ],
    reward: { xp: 240, gold: 250, item: 'coral_pearl', unlockFlag: 'ch6_done', triggerTournament: true }
  },
  {
    id: 7,
    episode: 'Episode 7: Gates of the Abyss',
    teaser: 'Next Episode: The General in Obsidian Armor.',
    trigger: { flag: 'ch6_done' },
    islandId: 'abyssal',
    dialogue: [
      { speaker: 'Vespera', expr: 'scared', text: 'The volcanic vents are erupting. General Malakor has sealed the Obsidian Gate with rift monsters.' },
      { speaker: 'Hero', expr: 'angry', text: 'We’re breaching the Rift Dungeon—stay close, everyone!' }
    ],
    reward: { xp: 300, gold: 300, item: 'sun_crest_ring', unlockFlag: 'ch7_done' }
  },
  {
    id: 8,
    episode: 'Episode 8: Where Resonance Awakens',
    teaser: 'Next Episode: Truth Beneath the Crimson Crown.',
    trigger: { flag: 'ch7_done' },
    islandId: 'abyssal',
    dialogue: [
      { speaker: 'General Malakor', expr: 'angry', text: 'Insect from another sky! You dare step onto Abyssal Reach?!' },
      { speaker: 'Hero', expr: 'angry', text: 'Your raids end tonight! Witness the Resonance of Septalis!' }
    ],
    reward: { xp: 380, gold: 350, item: 'obsidian_mail', unlockFlag: 'ch8_done' }
  },
  {
    id: 9,
    episode: 'Episode 9: The Truth of the Summoning',
    teaser: 'Next Episode: Dawn Over Every Shore.',
    trigger: { flag: 'ch8_done' },
    islandId: 'abyssal',
    dialogue: [
      { speaker: 'Vespera', expr: 'sad', text: 'Wait! The Abyssal Lord was never a tyrant—the fractured Sun Core beneath Abyssal Reach is poisoning demon minds with rage.' },
      {
        speaker: 'Ignis, Abyssal Wyrm', expr: 'angry',
        text: 'MORTAL! WILL YOU SHATTER THE CORE IN CONQUEST, OR PURIFY IT WITH CONCORDIA’S HARMONY?!',
        choices: [
          { label: 'Purify the Sun Core—redeem Abyssal Reach into peace!', setFlag: 'ending_redeemed', moraleDelta: 20, reply: 'The crimson haze clears! Reformed demons look toward Concordia in awe...' },
          { label: 'Strike down the Abyssal Wyrm and shatter the dark throne!', setFlag: 'ending_conquered', repDelta: 20, reply: 'With thunderous light, the Obsidian Fortress falls silent forever!' }
        ]
      }
    ],
    reward: { xp: 500, gold: 500, item: 'harmony_edge', unlockFlag: 'ch9_done' }
  },
  {
    id: 10,
    episode: 'Episode 10: Endless Horizons of Septalis',
    teaser: 'Free Play Unlocked: New Generated Story Arcs Await!',
    trigger: { flag: 'ch9_done' },
    islandId: 'concordia',
    dialogue: [
      { speaker: 'Guildmaster Vance', expr: 'happy', text: 'Peace shines across the nine islands! Yet new mysteries, festivals, and stray monsters will always call for adventurers like you.' },
      { speaker: 'Hero', expr: 'happy', text: 'Our story in Septalis has only just begun—let’s keep exploring together!' }
    ],
    reward: { xp: 400, gold: 400, unlockFlag: 'main_story_complete' }
  }
];

export const ENDLESS_ARC_TEMPLATES = [
  {
    episode: 'Bonus Episode: Mystery of the Sunken Star',
    teaser: 'Next Episode: Festival Winds Across the Lagoon.',
    islandId: 'coralcrest',
    line: 'Strange glowing pearls have washed onto Coralcrest Reef—investigate the lagoon ruins!',
    questType: 'ScoutRuins',
    difficulty: 'B'
  },
  {
    episode: 'Bonus Episode: Forge-Master’s Rivalry',
    teaser: 'Next Episode: Banners at High Noon.',
    islandId: 'stonehammer',
    line: 'A rogue wyvern brood circles Stonehammer Peaks—defend the dwarven mines!',
    questType: 'HuntMonsters',
    difficulty: 'A'
  },
  {
    episode: 'Bonus Episode: Shadows in the Enchanted Glade',
    teaser: 'Next Episode: Songs of the Great Tree.',
    islandId: 'feybloom',
    line: 'Mischievous imps are stealing glowing mushroom spores in Feybloom—drive them out!',
    questType: 'ClearCamp',
    difficulty: 'C'
  },
  {
    episode: 'Bonus Episode: The Harmony Cup',
    teaser: 'Next Episode: Echoes Across the Sea.',
    islandId: 'concordia',
    line: 'Concordia proclaims another friendly championship—prove your bond with your party!',
    questType: 'DefendVillage',
    difficulty: 'B'
  }
];
