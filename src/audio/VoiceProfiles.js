// Data-driven Voice Profiles for Narrator, Main Cast, and Septalis Species (editable table)

export const VOICE_PROFILES = {
  Narrator: {
    speaker: 'Narrator',
    voiceHint: 'any',
    pitch: 0.95,
    rate: 0.92,
    volume: 1.0,
    accentSfx: null,
    species: 'Narrator',
    color: '#fde68a'
  },
  'Pip Crankbolt': {
    speaker: 'Pip Crankbolt',
    voiceHint: 'male',
    pitch: 1.7,
    rate: 1.25,
    volume: 0.96,
    accentSfx: 'goblin_chirp',
    species: 'Goblin',
    role: 'Tinkerer',
    alignment: 'peaceful',
    color: '#86efac'
  },
  'Snarl Fangtooth': {
    speaker: 'Snarl Fangtooth',
    voiceHint: 'male',
    pitch: 1.4,
    rate: 1.1,
    volume: 0.96,
    accentSfx: 'goblin_chirp',
    species: 'Goblin',
    role: 'Raider',
    alignment: 'harmful',
    color: '#fca5a5'
  },
  'Krag Ironjaw': {
    speaker: 'Krag Ironjaw',
    voiceHint: 'male',
    pitch: 0.4,
    rate: 0.8,
    volume: 1.0,
    accentSfx: 'orc_rumble',
    species: 'Orc',
    role: 'Warrior',
    alignment: 'peaceful',
    color: '#6ee7b7'
  },
  'Ruk Bloodaxe': {
    speaker: 'Ruk Bloodaxe',
    voiceHint: 'male',
    pitch: 0.3,
    rate: 0.85,
    volume: 1.0,
    accentSfx: 'orc_rumble',
    species: 'Orc',
    role: 'Brute',
    alignment: 'harmful',
    color: '#f87171'
  },
  'Rina Kitsune': {
    speaker: 'Rina Kitsune',
    voiceHint: 'female',
    pitch: 1.4,
    rate: 1.2,
    volume: 0.96,
    accentSfx: 'fox_chime',
    species: 'Demihuman',
    role: 'Scout',
    alignment: 'peaceful',
    color: '#fdba74'
  },
  'Aldric Sol': {
    speaker: 'Aldric Sol',
    voiceHint: 'male',
    pitch: 0.9,
    rate: 0.95,
    volume: 1.0,
    accentSfx: 'noble_brass',
    species: 'Human',
    role: 'Ruler',
    alignment: 'peaceful',
    color: '#93c5fd'
  },
  'Lyra Silverleaf': {
    speaker: 'Lyra Silverleaf',
    voiceHint: 'female',
    pitch: 1.15,
    rate: 0.88,
    volume: 0.95,
    accentSfx: 'elf_chime',
    species: 'Elf',
    role: 'Archer',
    alignment: 'peaceful',
    color: '#a7f3d0'
  },
  'Lumi Dewpetal': {
    speaker: 'Lumi Dewpetal',
    voiceHint: 'female',
    pitch: 1.9,
    rate: 1.3,
    volume: 0.94,
    accentSfx: 'fairy_chime',
    species: 'Fairy',
    role: 'Sprite',
    alignment: 'peaceful',
    color: '#f9a8d4'
  },
  'Bram Forgeheart': {
    speaker: 'Bram Forgeheart',
    voiceHint: 'male',
    pitch: 0.55,
    rate: 0.9,
    volume: 1.0,
    accentSfx: 'forge_clink',
    species: 'Dwarf',
    role: 'Smith',
    alignment: 'peaceful',
    color: '#cbd5e1'
  },
  'Nerida Pearlshell': {
    speaker: 'Nerida Pearlshell',
    voiceHint: 'female',
    pitch: 1.25,
    rate: 0.9,
    volume: 0.95,
    accentSfx: 'water_chime',
    species: 'Merfolk',
    role: 'Fisher',
    alignment: 'peaceful',
    color: '#67e8f9'
  },
  'Demon King Malakor': {
    speaker: 'Demon King Malakor',
    voiceHint: 'male',
    pitch: 0.2,
    rate: 0.75,
    volume: 1.0,
    accentSfx: 'demon_drone',
    species: 'DemonKing',
    role: 'Ruler',
    alignment: 'harmful',
    isDemonKing: true,
    color: '#e879f9'
  },
  'Vexil Abyssborne': {
    speaker: 'Vexil Abyssborne',
    voiceHint: 'male',
    pitch: 0.7,
    rate: 1.0,
    volume: 0.96,
    accentSfx: 'demon_drone',
    species: 'Demon',
    role: 'Mage',
    alignment: 'harmful',
    color: '#c084fc'
  },
  Guildmaster: {
    speaker: 'Guildmaster',
    voiceHint: 'male',
    pitch: 0.82,
    rate: 0.98,
    volume: 0.98,
    accentSfx: 'noble_brass',
    species: 'Human',
    role: 'Guildmaster',
    alignment: 'peaceful',
    color: '#fcd34d'
  },
  'Court Mage': {
    speaker: 'Court Mage',
    voiceHint: 'female',
    pitch: 1.18,
    rate: 0.94,
    volume: 0.96,
    accentSfx: 'magic_shimmer',
    species: 'Elf',
    role: 'Mage',
    alignment: 'peaceful',
    color: '#c4b5fd'
  },
  'Council Delegate': {
    speaker: 'Council Delegate',
    voiceHint: 'any',
    pitch: 1.04,
    rate: 0.96,
    volume: 0.95,
    accentSfx: 'magic_shimmer',
    species: 'Human',
    role: 'Ruler',
    alignment: 'peaceful',
    color: '#e2e8f0'
  }
};

export const SPECIES_VOICE_FALLBACK = {
  Human:     { voiceHint: 'any',    pitch: 1.00, rate: 0.98, volume: 0.95, accentSfx: null,          color: '#93c5fd' },
  Elf:       { voiceHint: 'female', pitch: 1.15, rate: 0.90, volume: 0.95, accentSfx: 'elf_chime',   color: '#a7f3d0' },
  Orc:       { voiceHint: 'male',   pitch: 0.42, rate: 0.82, volume: 1.00, accentSfx: 'orc_rumble',  color: '#6ee7b7' },
  Goblin:    { voiceHint: 'male',   pitch: 1.62, rate: 1.22, volume: 0.95, accentSfx: 'goblin_chirp',color: '#86efac' },
  Demihuman: { voiceHint: 'female', pitch: 1.35, rate: 1.16, volume: 0.95, accentSfx: 'fox_chime',   color: '#fdba74' },
  Fairy:     { voiceHint: 'female', pitch: 1.85, rate: 1.28, volume: 0.92, accentSfx: 'fairy_chime', color: '#f9a8d4' },
  Dwarf:     { voiceHint: 'male',   pitch: 0.56, rate: 0.90, volume: 1.00, accentSfx: 'forge_clink', color: '#cbd5e1' },
  Merfolk:   { voiceHint: 'female', pitch: 1.24, rate: 0.90, volume: 0.95, accentSfx: 'water_chime', color: '#67e8f9' },
  Demon:     { voiceHint: 'male',   pitch: 0.68, rate: 0.96, volume: 0.96, accentSfx: 'demon_drone', color: '#c084fc' },
  DemonKing: { voiceHint: 'male',   pitch: 0.20, rate: 0.75, volume: 1.00, accentSfx: 'demon_drone', color: '#e879f9' }
};

export function clampVoicePitch(p) {
  return Math.max(0.1, Math.min(2.0, Number(p) || 1.0));
}

export function clampVoiceRate(r) {
  return Math.max(0.5, Math.min(1.6, Number(r) || 1.0));
}

export function getVoiceProfile(speakerOrKey, fallbackSpecies = 'Human') {
  if (!speakerOrKey) return VOICE_PROFILES.Narrator;
  if (typeof speakerOrKey === 'object' && speakerOrKey.speaker && VOICE_PROFILES[speakerOrKey.speaker]) {
    return { ...VOICE_PROFILES[speakerOrKey.speaker], ...speakerOrKey };
  }
  const key = String(speakerOrKey);
  if (VOICE_PROFILES[key]) return VOICE_PROFILES[key];
  // Partial match (e.g. "King Aldric Sol" -> "Aldric Sol")
  for (const name of Object.keys(VOICE_PROFILES)) {
    if (key.includes(name) || name.includes(key)) {
      return VOICE_PROFILES[name];
    }
  }
  const sp = SPECIES_VOICE_FALLBACK[key] || SPECIES_VOICE_FALLBACK[fallbackSpecies] || SPECIES_VOICE_FALLBACK.Human;
  return { speaker: key, ...sp, species: fallbackSpecies || key };
}
