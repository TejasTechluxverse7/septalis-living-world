// Seeded Paper-Doll Character Recipe Generator (all 9 species, subtypes, class gear, kingdom badges)

import { ART_PALETTES, SPECIES_PROPORTIONS } from './ArtBible.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HAIR_STYLES_BY_SPECIES = {
  Human: ['swept', 'long', 'bob', 'ponytail', 'spiky', 'braided'],
  Elf: ['long_flowing', 'braided_crown', 'ponytail', 'long_flowing', 'swept'],
  Orc: ['braided_mohawk', 'dreadlocks', 'spiky', 'short_crop'],
  Goblin: ['tufts', 'aviator_tuck', 'spiky', 'swept'],
  Demihuman: ['wild_bob', 'long_flowing', 'ponytail', 'spiky', 'twin_tails'],
  Fairy: ['twin_tails', 'long_flowing', 'petal_bob', 'braided_crown'],
  Dwarf: ['short_crop', 'braided_crown', 'swept', 'spiky'],
  Merfolk: ['long_wavy', 'ponytail', 'twin_tails', 'swept'],
  Demon: ['swept_long', 'spiky', 'ponytail', 'long_flowing'],
  DemonKing: ['swept_long']
};

const DEMIHUMAN_SUBTYPES = ['fox', 'cat', 'wolf', 'rabbit', 'bear'];

const OUTFIT_BY_CLASS = {
  Warrior: { family: 'adventurer', armor: ['plate_pauldron', 'greaves'], weapon: 'sword' },
  Knight: { family: 'knight', armor: ['plate_pauldron', 'chest_plate', 'greaves'], weapon: 'sword', prop: 'shield' },
  Mage: { family: 'mage_robe', armor: [], weapon: 'staff' },
  Archer: { family: 'ranger', armor: ['leather_bracer'], weapon: 'longbow' },
  Healer: { family: 'priest', armor: [], weapon: 'staff' },
  Rogue: { family: 'rogue', armor: ['leather_bracer', 'thigh_straps'], weapon: 'dagger' }
};

export function generateCharacterRecipe(entity, world = null) {
  // Determine effective art species (supports Goblin peaceful/raider & DemonKing)
  let artSpecies = entity.species || 'Human';
  if (entity.isDemonKing || entity.kind === 'DemonGeneral' || entity.kind === 'AbyssalDragon') {
    artSpecies = 'DemonKing';
  }
  if (!ART_PALETTES[artSpecies]) artSpecies = 'Human';

  const isHostile = entity.alignment === 'harmful';
  const resolvedRole = entity.role || (
    artSpecies === 'DemonKing' || entity.kind === 'DemonGeneral' ? 'Ruler' :
    entity.adv ? entity.adv.classKey :
    isHostile
      ? (entity.kind === 'GoblinChief' || entity.kind === 'Boss' ? 'Ruler'
        : artSpecies === 'Orc' ? 'Brute'
        : ((entity.kind && String(entity.kind).toLowerCase().includes('scout')) || ((entity.id || 0) % 3 === 1)) ? 'Scout'
        : 'Raider')
      : (artSpecies === 'Goblin' ? 'Tinkerer'
        : artSpecies === 'Dwarf' ? 'Smith'
        : artSpecies === 'Fairy' ? 'Sprite'
        : artSpecies === 'Merfolk' ? 'Fisher'
        : artSpecies === 'Orc' ? 'Warrior'
        : 'Villager')
  );
  if (!entity.role) entity.role = resolvedRole;

  if (entity._recipe && entity._recipe.roleSnapshot === resolvedRole &&
      entity._recipe.classSnapshot === entity.adv?.classKey &&
      entity._recipe.alignSnapshot === entity.alignment) {
    return entity._recipe;
  }

  const pal = ART_PALETTES[artSpecies];
  const props = SPECIES_PROPORTIONS[artSpecies] || SPECIES_PROPORTIONS.Human;

  // Bucket non-hero NPCs into 3 visual variations per species+role so sprites share atlas sheets cleanly (< 40 MB)
  const idSeed = (entity.isPlayerHero || resolvedRole === 'Ruler' || artSpecies === 'DemonKing')
    ? (entity.id || 1)
    : ((entity.id || 1) % 3);
  const rng = mulberry32((idSeed + 1) * 7919 + artSpecies.charCodeAt(0) * 193);

  const hairPool = HAIR_STYLES_BY_SPECIES[artSpecies] || HAIR_STYLES_BY_SPECIES.Human;
  const hairStyle = hairPool[Math.floor(rng() * hairPool.length)];
  const skinTone = pal.skins[Math.floor(rng() * pal.skins.length)];
  const hairColor = pal.hairs[Math.floor(rng() * pal.hairs.length)];
  const eyeColor = pal.eyes[Math.floor(rng() * pal.eyes.length)];
  let primary = pal.primaries[Math.floor(rng() * pal.primaries.length)];
  let secondary = pal.secondaries[Math.floor(rng() * pal.secondaries.length)];
  let accent = pal.accents[Math.floor(rng() * pal.accents.length)];

  const subtype = artSpecies === 'Demihuman'
    ? DEMIHUMAN_SUBTYPES[idSeed % DEMIHUMAN_SUBTYPES.length]
    : artSpecies === 'Goblin'
    ? (isHostile ? 'raider' : 'tinkerer')
    : artSpecies === 'Orc'
    ? (isHostile ? 'raider' : 'warrior')
    : null;

  // Role & Class driven gear/outfits
  let outfitFamily = 'villager';
  let armorPieces = [];
  let weapon = null;
  let prop = null;
  let headgear = null;
  let capeStyle = null;
  const accessories = ['belt'];

  if (entity.modernOutfit) {
    outfitFamily = entity.modernOutfit; // hoodie, school_uniform, sports_gear, office_jacket
  } else if (artSpecies === 'DemonKing') {
    outfitFamily = 'demon_king_coat';
    armorPieces = ['segmented_plate', 'plate_pauldron', 'gauntlets', 'greaves'];
    capeStyle = 'long_coat';
    weapon = 'halberd';
    accessories.push('pouches', 'gold_buttons');
  } else if (artSpecies === 'Goblin') {
    if (isHostile) {
      outfitFamily = 'raider_rags';
      headgear = 'rusty_helm';
      weapon = 'club';
    } else {
      outfitFamily = 'tinkerer';
      headgear = 'aviator_cap';
      prop = idSeed % 2 === 0 ? 'compass' : 'lantern';
      accessories.push('pouches', 'satchel', 'goggles');
    }
  } else if (artSpecies === 'Orc') {
    outfitFamily = isHostile ? 'raider_plate' : 'orc_warrior';
    armorPieces = [isHostile ? 'rusty_pauldron' : 'spiked_pauldron', 'wrapped_bracers'];
    weapon = idSeed % 2 === 0 ? 'greataxe' : 'warhammer';
    accessories.push('fang_necklace');
  } else if (artSpecies === 'Elf') {
    outfitFamily = 'elven_robe';
    capeStyle = 'flowing_cape';
    headgear = 'circlet';
    weapon = idSeed % 2 === 0 ? 'longbow' : 'rapier';
  } else if (artSpecies === 'Fairy') {
    outfitFamily = 'petal_dress';
    headgear = 'flower';
    accessories.push('sparkle_aura');
  } else if (artSpecies === 'Dwarf') {
    outfitFamily = 'forge_apron';
    headgear = idSeed % 2 === 0 ? 'goggles' : 'iron_helm';
    weapon = idSeed % 2 === 0 ? 'warhammer' : 'pickaxe';
    accessories.push('tool_belt', 'beard_rings');
  } else if (artSpecies === 'Merfolk') {
    outfitFamily = 'sea_tunic';
    accessories.push('pearl_jewelry', 'shell_pin');
    if (entity.currentIslandId && entity.currentIslandId !== 'coralcrest') {
      outfitFamily = 'sea_wrapped'; // dry-land wrapped variant
    }
  } else if (artSpecies === 'Demihuman') {
    outfitFamily = 'nomad_fur';
    capeStyle = 'short_cape';
    accessories.push('thigh_straps', 'pouches', 'fingerless_gloves');
  }

  // Override class/role equipment cleanly for Adventurers, Guards, Rulers, Farmers, Merchants
  if (entity.role === 'Ruler') {
    headgear = 'crown';
    capeStyle = 'royal_cape';
    const k = world?.kingdoms?.getByIsland(entity.kingdomId || entity.homeIslandId);
    if (k) {
      primary = k.color;
      accent = k.accent;
    }
  } else if (entity.role === 'Guard') {
    outfitFamily = 'guard';
    armorPieces = ['plate_pauldron', 'greaves'];
    weapon = 'sword';
    prop = 'shield';
    if (!headgear) headgear = 'iron_helm';
  } else if (entity.adv) {
    const clsGear = OUTFIT_BY_CLASS[entity.adv.classKey];
    if (clsGear) {
      if (artSpecies === 'Human' || artSpecies === 'Demihuman' || artSpecies === 'Demon') {
        outfitFamily = clsGear.family;
      }
      armorPieces = [...new Set([...armorPieces, ...clsGear.armor])];
      weapon = clsGear.weapon;
      if (clsGear.prop) prop = clsGear.prop;
    }
  } else if (artSpecies === 'Human') {
    const jobPick = idSeed % 4;
    outfitFamily = jobPick === 0 ? 'farmer' : jobPick === 1 ? 'merchant' : jobPick === 2 ? 'villager' : 'priest';
    if (jobPick === 1) prop = 'map_tube';
  }

  const tailVariant = artSpecies === 'Demihuman' ? subtype : artSpecies === 'Merfolk' ? 'fish' : (artSpecies === 'Demon' || artSpecies === 'DemonKing') ? 'barbed' : null;
  const wingVariant = artSpecies === 'Fairy' ? 'dragonfly' : (artSpecies === 'Demon') ? 'bat' : null;
  const hornVariant = artSpecies === 'DemonKing' ? 'gold_tipped' : artSpecies === 'Demon' ? 'curved' : null;
  const earVariant = artSpecies === 'Demihuman' ? subtype : artSpecies;
  const scarsPaint = isHostile ? 'war_paint' : artSpecies === 'Orc' && idSeed % 2 === 0 ? 'tribal' : null;

  const key = [
    artSpecies, subtype || '-', hairStyle, hairColor, eyeColor, skinTone,
    outfitFamily, primary, headgear || '-', weapon || '-', capeStyle || '-', isHostile ? 'H' : 'P'
  ].join('|');

  entity._recipe = {
    key,
    role: resolvedRole,
    roleSnapshot: resolvedRole,
    classSnapshot: entity.adv?.classKey,
    alignSnapshot: entity.alignment,
    species: artSpecies,
    subtype,
    proportions: props,
    skinTone,
    hairStyle,
    hairColor,
    eyeColor,
    outfitFamily,
    outfitColors: { primary, secondary, accent },
    armorPieces,
    capeStyle,
    headgear,
    accessories,
    weapon,
    prop,
    tailVariant,
    wingVariant,
    hornVariant,
    earVariant,
    scarsPaint,
    isHostile,
    isDemonKing: artSpecies === 'DemonKing',
    roleBadge: entity.adv ? { rank: entity.adv.rank } : null
  };
  return entity._recipe;
}
