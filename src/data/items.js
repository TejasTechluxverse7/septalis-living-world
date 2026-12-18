// Data-driven items, equipment, tavern recipes, materials, and companion familiars

export const ITEMS = {
  // Weapons
  iron_blade: { id: 'iron_blade', name: 'Iron Broadsword', slot: 'weapon', atk: 7, price: 45, rarity: 'common', desc: 'A reliable adventurer blade forged in Valoria.' },
  elven_bow: { id: 'elven_bow', name: 'Silverleaf Longbow', slot: 'weapon', atk: 9, spd: 4, price: 75, rarity: 'uncommon', desc: 'Graceful yew bow carved by Sylvanis rangers.' },
  mage_staff: { id: 'mage_staff', name: 'Starlight Staff', slot: 'weapon', atk: 10, mp: 18, price: 80, rarity: 'uncommon', desc: 'Channels astral mana into crisp bolts.' },
  dwarf_hammer: { id: 'dwarf_hammer', name: 'Stonehammer Greathammer', slot: 'weapon', atk: 15, def: 3, price: 160, rarity: 'rare', desc: 'Runic smithwork crafted by master dwarves.' },
  harmony_edge: { id: 'harmony_edge', name: 'Blade of Harmony', slot: 'weapon', atk: 24, mp: 20, luck: 6, price: 320, rarity: 'legendary', desc: 'Forged with blessings from all eight peaceful realms.' },

  // Armor
  traveler_coat: { id: 'traveler_coat', name: "Traveler's Tunic", slot: 'armor', def: 4, hp: 15, price: 40, rarity: 'common', desc: 'Sturdy layered cloth favored by Rank F newcomers.' },
  knight_plate: { id: 'knight_plate', name: 'Valorian Half-Plate', slot: 'armor', def: 10, hp: 40, price: 130, rarity: 'uncommon', desc: 'Polished steel pauldrons embossed with Valoria crests.' },
  fey_mantle: { id: 'fey_mantle', name: 'Feyweave Cloak', slot: 'armor', def: 7, mp: 25, spd: 5, price: 125, rarity: 'uncommon', desc: 'Shimmering iridescent cloak woven from moon-dew silk.' },
  obsidian_mail: { id: 'obsidian_mail', name: 'Aegis of Concordia', slot: 'armor', def: 18, hp: 85, price: 290, rarity: 'legendary', desc: 'Radiant sanctuary armor forged against Abyssal flames.' },

  // Accessories
  lucky_charm: { id: 'lucky_charm', name: 'Four-Leaf Charm', slot: 'accessory', luck: 6, price: 50, rarity: 'common', desc: 'Brings modest fortune in loot and crits.' },
  coral_pearl: { id: 'coral_pearl', name: 'Coralcrest Pearl', slot: 'accessory', mp: 22, hp: 20, price: 110, rarity: 'uncommon', desc: 'Hums with soothing ocean tides.' },
  sun_crest_ring: { id: 'sun_crest_ring', name: 'Sun-Crest Signet', slot: 'accessory', atk: 5, def: 5, luck: 5, price: 220, rarity: 'rare', desc: 'Token of high royal favor across Septalis.' },

  // Consumables & Meals
  herb_potion: { id: 'herb_potion', name: 'Silverleaf Draught', slot: 'consumable', healHp: 55, price: 18, desc: 'Restores 55 HP with crisp elven herbs.' },
  mana_elixir: { id: 'mana_elixir', name: 'Moon-Dew Vial', slot: 'consumable', healMp: 45, price: 22, desc: 'Restores 45 MP with glowing Feybloom nectar.' },
  honey_bread: { id: 'honey_bread', name: 'Valoria Honey Loaf', slot: 'meal', healHp: 45, buffAtk: 4, buffDur: 90, price: 25, desc: 'Warm baked loaf (+4 ATK for 90s).' },
  seafood_stew: { id: 'seafood_stew', name: 'Lagoon Chowder', slot: 'meal', healHp: 65, healMp: 25, buffDef: 5, buffDur: 110, price: 38, desc: 'Savory Coralcrest chowder (+5 DEF for 110s).' },
  orc_skewer: { id: 'orc_skewer', name: "Grom'gar Flame Skewer", slot: 'meal', healHp: 60, buffAtk: 7, buffSpd: 6, buffDur: 100, price: 42, desc: 'Spiced war-bonfire roast (+7 ATK, +6 SPD).' },

  // Materials & Quest Goods
  silver_herb: { id: 'silver_herb', name: 'Silverleaf Herb', slot: 'material', price: 12, desc: 'Fragrant medicinal leaf prized by apothecaries.' },
  goblin_ear: { id: 'goblin_ear', name: 'Goblin Token', slot: 'material', price: 10, desc: 'Proof of defeating a Goblin raider.' },
  wyvern_scale: { id: 'wyvern_scale', name: 'Wyvern Scale', slot: 'material', price: 35, desc: 'Heat-resistant scale sought by dwarven smiths.' },
  demon_core: { id: 'demon_core', name: 'Abyssal Emberstone', slot: 'material', price: 65, desc: 'Smoldering crystal dropped by strong Abyssal foes.' }
};

export const COOKING_RECIPES = [
  { id: 'honey_bread', name: 'Valoria Honey Loaf', ingredients: { silver_herb: 1 }, cost: 10, result: 'honey_bread' },
  { id: 'seafood_stew', name: 'Lagoon Chowder', ingredients: { silver_herb: 1 }, cost: 18, result: 'seafood_stew' },
  { id: 'orc_skewer', name: "Grom'gar Flame Skewer", ingredients: { wyvern_scale: 1 }, cost: 15, result: 'orc_skewer' }
];

export const FAMILIARS = {
  baby_slime: {
    id: 'baby_slime',
    name: 'Pip the Dew Slime',
    color: '#5eead4',
    accent: '#ccfbf1',
    buff: { def: 3, hp: 20 },
    desc: 'A bouncy, translucent baby slime that cushions blows.'
  },
  fox_spirit: {
    id: 'fox_spirit',
    name: 'Kitsune Ember',
    color: '#fb923c',
    accent: '#fef08a',
    buff: { atk: 4, spd: 5, luck: 4 },
    desc: 'A mischievous Wildwood fox spirit boosting swiftness and luck.'
  }
};
