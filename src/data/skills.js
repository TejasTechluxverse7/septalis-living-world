// Data-driven Adventurer & Hero Classes, 4 Active Skills per class, and 3-Branch Skill Trees

export const RANKS = ['F', 'E', 'D', 'C', 'B', 'A', 'S'];
export const RANK_THRESHOLDS = { F: 0, E: 35, D: 90, C: 180, B: 310, A: 480, S: 700 };

export const CLASSES = {
  Warrior: {
    name: 'Warrior',
    color: '#e05a47',
    baseHp: 135, baseMp: 50, baseAtk: 16, baseDef: 8, baseSpd: 64,
    skills: ['slash_arc', 'whirl_cleave', 'war_cry', 'meteor_breaker'],
    weaponLabel: 'Greatsword'
  },
  Mage: {
    name: 'Mage',
    color: '#6366f1',
    baseHp: 95, baseMp: 110, baseAtk: 19, baseDef: 5, baseSpd: 62,
    skills: ['star_bolt', 'flame_orb', 'frost_nova', 'astral_comet'],
    weaponLabel: 'Staff'
  },
  Archer: {
    name: 'Archer',
    color: '#22c55e',
    baseHp: 110, baseMp: 70, baseAtk: 17, baseDef: 6, baseSpd: 72,
    skills: ['quick_arrow', 'piercing_shot', 'wind_step', 'arrow_rain'],
    weaponLabel: 'Longbow'
  },
  Healer: {
    name: 'Healer',
    color: '#38bdf8',
    baseHp: 115, baseMp: 105, baseAtk: 13, baseDef: 7, baseSpd: 64,
    skills: ['light_pulse', 'sanctuary_heal', 'holy_ward', 'radiant_dawn'],
    weaponLabel: 'Scepter'
  },
  Rogue: {
    name: 'Rogue',
    color: '#a855f7',
    baseHp: 108, baseMp: 65, baseAtk: 18, baseDef: 6, baseSpd: 78,
    skills: ['twin_fang', 'shadow_dash', 'venom_dart', 'phantom_flurry'],
    weaponLabel: 'Twin Daggers'
  },
  Knight: {
    name: 'Knight',
    color: '#eab308',
    baseHp: 155, baseMp: 60, baseAtk: 15, baseDef: 12, baseSpd: 60,
    skills: ['shield_bash', 'valor_lance', 'aegis_guard', 'royal_judgment'],
    weaponLabel: 'Lance & Shield'
  }
};

export const SKILLS = {
  // Basic / Slot 1-4 active skills
  slash_arc: { id: 'slash_arc', name: 'Crimson Crescent', mp: 6, cd: 2.2, mult: 1.45, range: 62, type: 'melee', color: '#fb7185', anim: 'slash', desc: 'Wide cel-shaded sword arc.' },
  whirl_cleave: { id: 'whirl_cleave', name: 'Gale Spin', mp: 14, cd: 5.0, mult: 1.75, range: 74, type: 'aoe', color: '#f97316', anim: 'spin', desc: 'Spinning cleave hitting all nearby foes.' },
  war_cry: { id: 'war_cry', name: "Hero's Blessing", mp: 16, cd: 12.0, mult: 0, range: 0, type: 'buff', buffAtk: 8, buffDur: 14, heal: 22, color: '#fde047', anim: 'aura', desc: 'Restores HP and empowers attacks.' },
  meteor_breaker: { id: 'meteor_breaker', name: 'Meteor Breaker', mp: 28, cd: 14.0, mult: 2.85, range: 85, type: 'ultimate', status: 'stun', color: '#ef4444', anim: 'cutin', desc: 'Ultimate leaping slam with shockwave.' },

  star_bolt: { id: 'star_bolt', name: 'Starlight Bolt', mp: 7, cd: 1.6, mult: 1.35, range: 230, type: 'projectile', projSpeed: 310, color: '#93c5fd', anim: 'cast', desc: 'Fast homing arcane bolt.' },
  flame_orb: { id: 'flame_orb', name: 'Solar Flare', mp: 15, cd: 4.5, mult: 1.85, range: 220, type: 'projectile', projSpeed: 240, status: 'burn', color: '#fb923c', anim: 'cast', desc: 'Blazing sphere that ignites enemies.' },
  frost_nova: { id: 'frost_nova', name: 'Glacial Ring', mp: 18, cd: 8.5, mult: 1.4, range: 95, type: 'aoe', status: 'stun', color: '#67e8f9', anim: 'aura', desc: 'Freezing burst around the caster.' },
  astral_comet: { id: 'astral_comet', name: 'Astral Requiem', mp: 32, cd: 15.0, mult: 3.0, range: 240, type: 'ultimate', status: 'burn', color: '#a855f7', anim: 'cutin', desc: 'Ultimate star-shower barrage.' },

  quick_arrow: { id: 'quick_arrow', name: 'Gale Arrow', mp: 5, cd: 1.4, mult: 1.3, range: 250, type: 'projectile', projSpeed: 360, color: '#86efac', anim: 'shoot', desc: 'Crisp high-velocity arrow.' },
  piercing_shot: { id: 'piercing_shot', name: 'Piercing Star', mp: 14, cd: 4.8, mult: 1.9, range: 280, type: 'projectile', projSpeed: 400, color: '#fde047', anim: 'shoot', desc: 'High-crit piercing shot.' },
  wind_step: { id: 'wind_step', name: 'Sylvan Gale', mp: 14, cd: 9.0, mult: 0, range: 0, type: 'buff', buffSpd: 18, buffAtk: 5, buffDur: 12, color: '#6ee7b7', anim: 'aura', desc: 'Swift wind aura increasing speed and damage.' },
  arrow_rain: { id: 'arrow_rain', name: 'Tempest Volley', mp: 26, cd: 13.0, mult: 2.6, range: 230, type: 'ultimate', color: '#34d399', anim: 'cutin', desc: 'Ultimate fan of emerald arrows.' },

  light_pulse: { id: 'light_pulse', name: 'Dawn Ray', mp: 7, cd: 1.9, mult: 1.25, range: 200, type: 'projectile', projSpeed: 280, color: '#fef08a', anim: 'cast', desc: 'Radiant bolt of pure daylight.' },
  sanctuary_heal: { id: 'sanctuary_heal', name: 'Harmony Mend', mp: 16, cd: 5.5, mult: 0, range: 150, type: 'heal_party', heal: 58, color: '#5eead4', anim: 'aura', desc: 'Heals hero and nearby party allies.' },
  holy_ward: { id: 'holy_ward', name: 'Luminous Ward', mp: 18, cd: 10.0, mult: 0, range: 0, type: 'buff', buffDef: 10, heal: 25, buffDur: 14, color: '#bae6fd', anim: 'aura', desc: 'Grants protective light shield.' },
  radiant_dawn: { id: 'radiant_dawn', name: 'Septalis Sunrise', mp: 30, cd: 15.0, mult: 2.6, range: 130, type: 'ultimate', heal: 70, color: '#fde047', anim: 'cutin', desc: 'Ultimate sunburst damaging foes and healing allies.' },

  twin_fang: { id: 'twin_fang', name: 'Twin Fang', mp: 6, cd: 1.6, mult: 1.5, range: 54, type: 'melee', color: '#c084fc', anim: 'slash', desc: 'Rapid double dagger strike.' },
  shadow_dash: { id: 'shadow_dash', name: 'Shadow Blink', mp: 12, cd: 4.5, mult: 1.65, range: 85, type: 'melee', color: '#818cf8', anim: 'spin', desc: 'Lunging strike with high crit chance.' },
  venom_dart: { id: 'venom_dart', name: 'Briar Dart', mp: 12, cd: 5.0, mult: 1.35, range: 210, type: 'projectile', projSpeed: 340, status: 'poison', color: '#4ade80', anim: 'shoot', desc: 'Poisons target over time.' },
  phantom_flurry: { id: 'phantom_flurry', name: 'Phantom Waltz', mp: 26, cd: 13.0, mult: 2.8, range: 78, type: 'ultimate', status: 'poison', color: '#d946ef', anim: 'cutin', desc: 'Ultimate shadow flurry across enemies.' },

  shield_bash: { id: 'shield_bash', name: 'Shield Bash', mp: 7, cd: 2.5, mult: 1.35, range: 54, type: 'melee', status: 'stun', color: '#fbbf24', anim: 'slash', desc: 'Stuns nearby enemy with a heavy shield.' },
  valor_lance: { id: 'valor_lance', name: 'Valor Thrust', mp: 14, cd: 4.8, mult: 1.8, range: 76, type: 'melee', color: '#f59e0b', anim: 'slash', desc: 'Long piercing knightly thrust.' },
  aegis_guard: { id: 'aegis_guard', name: 'Royal Aegis', mp: 16, cd: 11.0, mult: 0, range: 0, type: 'buff', buffDef: 14, heal: 28, buffDur: 15, color: '#fef08a', anim: 'aura', desc: 'Greatly raises defense and recovers HP.' },
  royal_judgment: { id: 'royal_judgment', name: 'Sovereign Judgment', mp: 28, cd: 14.0, mult: 2.75, range: 95, type: 'ultimate', status: 'stun', color: '#facc15', anim: 'cutin', desc: 'Ultimate golden shockwave crest.' }
};

export const SKILL_TREE_BRANCHES = [
  { id: 'valor', name: 'Valor (Offense)', maxPts: 5, bonusPerPt: { atk: 3 }, desc: '+3 ATK per rank' },
  { id: 'bastion', name: 'Bastion (Guard)', maxPts: 5, bonusPerPt: { def: 2, hp: 18 }, desc: '+2 DEF, +18 HP per rank' },
  { id: 'harmony', name: 'Harmony (Spirit)', maxPts: 5, bonusPerPt: { mp: 14, spd: 3, luck: 2 }, desc: '+14 MP, +3 SPD, +2 LUCK per rank' }
];
