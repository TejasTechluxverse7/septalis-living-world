// StateValidator: Dev-mode Assertion Checking the "NO SILENT STATES" Rule
// Every Hero/NPC/Monster state must declare: (1) visible animation, (2) real gameplay effect, (3) WebAudio sound recipe.

import { KNOWN_SFX } from './AudioManager.js';

export const HERO_AND_NPC_STATES = {
  idle:               { anim: 'idle',               effect: 'Passive regen & readiness',                    sound: 'ui_hover' },
  idle_look:          { anim: 'idle_look',          effect: 'Situational alertness after idle wait',        sound: 'step_grass' },
  idle_stretch:       { anim: 'idle_stretch',       effect: 'Restores small stamina puff',                  sound: 'gather_rustle' },
  idle_adjust:        { anim: 'idle_adjust',        effect: 'Refreshes gear poise & sheath check',          sound: 'block' },
  idle_yawn:          { anim: 'idle_yawn',          effect: 'Expresses fatigue / calm downtime',            sound: 'idle_yawn' },
  walk:               { anim: 'walk',               effect: 'Moves character across island/dock',           sound: 'step_grass' },
  run:                { anim: 'run',                effect: 'Sprints (+48% speed, drains stamina)',         sound: 'step_run' },
  dodgeRoll:          { anim: 'dodgeRoll',          effect: 'Evades with i-frames + forward burst',         sound: 'dodge' },
  jump:               { anim: 'jump',               effect: 'Hops excitedly / vaults minor slope',          sound: 'jump' },
  guard:              { anim: 'guard',              effect: 'Reduces damage; 0.2s timing parries',          sound: 'block' },
  hurt:               { anim: 'hurt',               effect: 'Applies knockback & 0.5s i-frames',            sound: 'hurt' },
  knockedOut:         { anim: 'knockedOut',         effect: 'Triggers temporary incapacitation + respawn',  sound: 'ko' },
  attack1:            { anim: 'attack1',            effect: 'Combo slash 1 hitbox & resonance gain',        sound: 'sword_swing' },
  attack2:            { anim: 'attack2',            effect: 'Combo slash 2 hitbox & forward lunge',         sound: 'sword_swing' },
  attack3:            { anim: 'attack3',            effect: 'Heavy combo finisher (1.45x dmg + shake)',     sound: 'hit_heavy' },
  skillCast:          { anim: 'skillCast',          effect: 'Spends MP to unleash spell/buff/heal',         sound: 'fireball_cast' },
  skillSlash:         { anim: 'skillSlash',         effect: 'Whirling AoE/dash weapon skill impact',        sound: 'cutin_whoosh' },
  bowDraw:            { anim: 'bowDraw',            effect: 'Fires ranged arrow projectile',                sound: 'bow_twang' },
  gather:             { anim: 'gather',             effect: 'Harvests herbs/crops into inventory',          sound: 'gather_rustle' },
  mine:               { anim: 'mine',               effect: 'Mines ore veins for gold & XP',                sound: 'pickaxe_clink' },
  chop:               { anim: 'chop',               effect: 'Chops timber logs for gold & XP',              sound: 'axe_chop' },
  fish:               { anim: 'fish',               effect: 'Catches dock fish & meals',                    sound: 'fishing_splash' },
  cook:               { anim: 'cook',               effect: 'Cooks tavern buffs & meals',                   sound: 'cooking_sizzle' },
  craft:              { anim: 'craft',              effect: 'Forges anvil commissions for gold & XP',       sound: 'anvil_hammer' },
  talk:               { anim: 'talk',               effect: 'Advances dialogue / social bond boost',        sound: 'page_turn' },
  interact:           { anim: 'interact',           effect: 'Triggers quest clue / delivery / board',       sound: 'status_ping' },
  eat:                { anim: 'eat',                effect: 'Consumes meal for HP/stat buff',               sound: 'eat_munch' },
  sit:                { anim: 'sit',                effect: 'Rests in town / bench',                        sound: 'gather_rustle' },
  sleep:              { anim: 'sleep',              effect: 'Night sleep energy recovery',                  sound: 'sleep_snore' },
  sailing:            { anim: 'sailing',            effect: 'Travels over sea routes between islands',      sound: 'boat_sail' },
  emote_wave:         { anim: 'emote_wave',         effect: 'Friendly greeting boosts bond near hero',      sound: 'emote_wave' },
  emote_cheer:        { anim: 'emote_cheer',        effect: 'Victory celebration raises island morale',     sound: 'emote_cheer' },
  emote_bow:          { anim: 'emote_bow',          effect: 'Respectful salute / duel honor',             sound: 'emote_bow' },
  emote_laugh:        { anim: 'emote_laugh',        effect: 'Comedic tavern/festival joy response',         sound: 'emote_laugh' },
  victory:            { anim: 'victory',            effect: 'Celebrates quest / boss triumph',              sound: 'quest_complete' },
  levelUp:            { anim: 'levelUp',            effect: 'Raises Hero stats & refills HP/MP',            sound: 'level_up' },
  resonanceTransform: { anim: 'resonanceTransform', effect: 'Ignites Resonance (+30% SPD / +40% DMG 15s)', sound: 'resonance_ignite' }
};

export const MONSTER_STATES = {
  Idle:      { anim: 'idle',      effect: 'Lurks near spawn or nest',                  sound: 'slime_squelch' },
  GuardCamp: { anim: 'guard',     effect: 'Defends camp perimeter',                    sound: 'goblin_cackle' },
  Patrol:    { anim: 'walk',      effect: 'Searches island outskirts for targets',     sound: 'step_grass' },
  Hunt:      { anim: 'run',       effect: 'Pursues nearest hero/adventurer/villager',  sound: 'orc_grunt' },
  Raid:      { anim: 'run',       effect: 'Advances to damage village buildings',      sound: 'wyvern_wing' },
  Telegraph: { anim: 'telegraph', effect: 'Red windup telegraph before real attack',   sound: 'goblin_cackle' },
  Dive:      { anim: 'dive',      effect: 'Wyvern aerial swoop & flame cone',          sound: 'wyvern_screech' },
  Attack:    { anim: 'attack',    effect: 'Executes melee / arrow / breath strike',    sound: 'hit_light' },
  Stagger:   { anim: 'hurt',      effect: 'Parried or stunned unable to strike',       sound: 'parry' },
  Retreat:   { anim: 'walk',      effect: 'Withdraws at low HP or upon Hero KO',       sound: 'enemy_death' }
};

export function validateNoSilentStates(supportedAnimSet = null) {
  const issues = [];
  const checkTable = (groupName, table) => {
    for (const [stateName, cfg] of Object.entries(table)) {
      if (!cfg.anim) issues.push(`${groupName}.${stateName}: missing animation`);
      else if (supportedAnimSet && !supportedAnimSet.has(cfg.anim)) {
        issues.push(`${groupName}.${stateName}: unsupported anim key '${cfg.anim}'`);
      }
      if (!cfg.effect) issues.push(`${groupName}.${stateName}: missing gameplay effect`);
      if (!cfg.sound || !KNOWN_SFX.has(cfg.sound)) {
        issues.push(`${groupName}.${stateName}: missing or unknown sound '${cfg.sound}'`);
      }
    }
  };

  checkTable('HeroNPC', HERO_AND_NPC_STATES);
  checkTable('Monster', MONSTER_STATES);

  return {
    passed: issues.length === 0,
    totalChecked: Object.keys(HERO_AND_NPC_STATES).length + Object.keys(MONSTER_STATES).length,
    issues
  };
}
