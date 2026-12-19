import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
import { resolveFFmpegBins, probeDuration } from './ffmpeg_util.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');
const SHOTS_PATH = path.join(__dirname, 'shots.json');
const SFX_DIR = path.join(__dirname, 'audio', 'sfx');
const SFX_TRACK_PATH = path.join(__dirname, 'audio', 'sfx_track.wav');
const AMB_TRACK_PATH = path.join(__dirname, 'audio', 'ambience_track.wav');
const MUSIC_BED_PATH = path.join(__dirname, 'audio', 'music_bed.wav');
const USER_MUSIC_PATH = path.join(__dirname, 'music.mp3');
const MANIFEST_PATH = path.join(__dirname, 'audio', 'sfx_manifest.json');

const SR = 48000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function encodeWavMono16(floatSamples, sampleRate = SR) {
  const n = floatSamples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); // PCM
  buf.writeUInt16LE(1, 20);  // linear PCM
  buf.writeUInt16LE(1, 22);  // mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, floatSamples[i]));
    buf.writeInt16LE(s < 0 ? Math.round(s * 32768) : Math.round(s * 32767), 44 + i * 2);
  }
  return buf;
}

async function startTempServer(port = 8089) {
  const proc = spawn('python', ['-m', 'http.server', String(port), '--directory', REPO_ROOT], {
    stdio: 'ignore',
    windowsHide: true
  });
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/src/AudioManager.js`);
      if (r.ok) return proc;
    } catch {}
    await sleep(150);
  }
  proc.kill();
  throw new Error('Could not start temp server to load AudioManager.js.');
}

async function renderClipsWithGameAudioManager(clipsSpec, musicDurationSec, renderMusicPad) {
  const port = 8089;
  const srv = await startTempServer(port);
  let browser = null;
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true });
  } catch {
    browser = await chromium.launch({ headless: true });
  }

  try {
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${port}/index.html?renderer=2d`, { waitUntil: 'domcontentloaded' });

    const rendered = await page.evaluate(async ({ clips, sr, totalDur, needPad }) => {
      const { AudioManager } = await import('/src/AudioManager.js');

      function attachOfflineContext(am, durSec) {
        const len = Math.ceil(sr * durSec);
        const off = new OfflineAudioContext(1, len, sr);
        Object.defineProperty(off, 'state', { get: () => 'running', configurable: true });
        am.ctx = off;
        am.unlocked = true;
        am.muted = false;
        const bus = off.createGain();
        bus.gain.value = 1.0;
        bus.connect(off.destination);
        am.buses = { master: bus, music: bus, sfx: bus, ambient: bus, voice: bus };
        am._buildSharedNoiseBuffer();
        return off;
      }

      const out = {};
      for (const spec of clips) {
        const am = new AudioManager();
        const off = attachOfflineContext(am, spec.duration);
        const master = am.buses.sfx;

        if (spec.kind === 'sfx') {
          if (spec.name === 'goblin_cackle') {
            am._chirp(620, 940, 0.09, 0.28, master);
            setTimeout(() => {}, 0);
            // Trigger second delayed cackle cleanly on offline timeline using gain delay trick via oscillator start offset
            const o = off.createOscillator();
            const g = off.createGain();
            o.type = 'sine';
            o.frequency.setValueAtTime(690, 0.095);
            o.frequency.exponentialRampToValueAtTime(1020, 0.175);
            g.gain.setValueAtTime(0.001, 0.095);
            g.gain.linearRampToValueAtTime(0.24, 0.105);
            g.gain.exponentialRampToValueAtTime(0.0001, 0.18);
            o.connect(g); g.connect(master);
            o.start(0.095); o.stop(0.20);
          } else if (spec.name === 'thunder') {
            am._noiseBurst(0.95, 130, 0.7, 0.42, master, 0);
            am._tone(72, 34, 0.85, 'sawtooth', 0.25, master);
          } else if (spec.name === 'summoning_whoosh') {
            am._noiseSweep(0.95, 220, 2600, 0.34, master);
            am._arpeggio([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.11, 0.28, 'sine', master);
          } else {
            am._synth(spec.name, master, spec.gain || 1.25, {});
          }
        } else if (spec.kind === 'amb') {
          const mkNoise = (type, freq, q, gainVal) => {
            const src = off.createBufferSource();
            src.buffer = am._noiseBuffer;
            src.loop = true;
            const flt = off.createBiquadFilter();
            flt.type = type;
            flt.frequency.value = freq;
            flt.Q.value = q;
            const g = off.createGain();
            g.gain.value = gainVal;
            src.connect(flt); flt.connect(g); g.connect(master);
            src.start(0);
          };
          if (spec.id === 'amb_ocean') {
            mkNoise('lowpass', 540, 0.75, 0.42);
            mkNoise('bandpass', 390, 0.9, 0.18);
          } else if (spec.id === 'amb_day_island') {
            mkNoise('bandpass', 440, 0.85, 0.22);
            mkNoise('lowpass', 520, 0.7, 0.18);
            // Sparse gentle coastal birds from AudioManager._chirp parameters
            for (const bt of [1.2, 3.8, 6.4, 8.2]) {
              const o = off.createOscillator();
              const g = off.createGain();
              o.type = 'sine';
              o.frequency.setValueAtTime(1920, bt);
              o.frequency.exponentialRampToValueAtTime(2420, bt + 0.12);
              g.gain.setValueAtTime(0.001, bt);
              g.gain.linearRampToValueAtTime(0.11, bt + 0.015);
              g.gain.exponentialRampToValueAtTime(0.0001, bt + 0.13);
              o.connect(g); g.connect(master);
              o.start(bt); o.stop(bt + 0.15);
            }
          } else if (spec.id === 'amb_night') {
            mkNoise('bandpass', 320, 1.0, 0.18);
            // Night crickets / owl hoots
            for (const ct of [0.9, 2.7, 5.1, 7.6]) {
              const o = off.createOscillator();
              const g = off.createGain();
              o.type = 'sine';
              o.frequency.setValueAtTime(420, ct);
              o.frequency.exponentialRampToValueAtTime(340, ct + 0.26);
              g.gain.setValueAtTime(0.001, ct);
              g.gain.linearRampToValueAtTime(0.12, ct + 0.02);
              g.gain.exponentialRampToValueAtTime(0.0001, ct + 0.28);
              o.connect(g); g.connect(master);
              o.start(ct); o.stop(ct + 0.30);
            }
          } else if (spec.id === 'amb_concordia') {
            mkNoise('bandpass', 460, 0.9, 0.18);
            for (const ct of [1.5, 4.6]) {
              const o = off.createOscillator();
              const g = off.createGain();
              o.type = 'sine';
              o.frequency.setValueAtTime(523.25, ct);
              g.gain.setValueAtTime(0.001, ct);
              g.gain.linearRampToValueAtTime(0.10, ct + 0.015);
              g.gain.exponentialRampToValueAtTime(0.0001, ct + 0.45);
              o.connect(g); g.connect(master);
              o.start(ct); o.stop(ct + 0.48);
            }
          } else if (spec.id === 'amb_abyssal') {
            mkNoise('lowpass', 145, 1.2, 0.48);
            mkNoise('bandpass', 320, 1.1, 0.16);
          }
        }

        const buf = await off.startRendering();
        const ch = buf.getChannelData(0);
        // Quantize to Int16 base64 string for compact transfer to Node
        const bytes = new Uint8Array(ch.length * 2);
        const view = new DataView(bytes.buffer);
        for (let i = 0; i < ch.length; i++) {
          const v = Math.max(-1, Math.min(1, ch[i]));
          view.setInt16(i * 2, v < 0 ? Math.round(v * 32768) : Math.round(v * 32767), true);
        }
        let bin = '';
        for (let i = 0; i < bytes.length; i += 8192) {
          bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
        }
        out[spec.id] = btoa(bin);
      }

      if (needPad) {
        const len = Math.ceil(sr * totalDur);
        const off = new OfflineAudioContext(1, len, sr);
        const lp = off.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 920;
        lp.connect(off.destination);

        // Simple warm Dorian fantasy chord progression (Dsus2 -> Cmaj7 -> G6 -> Am7), basic generated pad
        const prog = [
          [146.83, 220.00, 293.66, 329.63], // Dsus2
          [130.81, 196.00, 246.94, 329.63], // Cmaj7
          [196.00, 246.94, 293.66, 329.63], // G6
          [110.00, 164.81, 220.00, 261.63]  // Am7
        ];
        const barSec = 4.5;
        let t = 0;
        let bar = 0;
        while (t < totalDur) {
          const chord = prog[bar % prog.length];
          const dur = Math.min(barSec, totalDur - t);
          chord.forEach((freq, idx) => {
            const osc = off.createOscillator();
            const g = off.createGain();
            osc.type = idx === 0 ? 'triangle' : 'sine';
            osc.frequency.setValueAtTime(freq, t);
            const amp = idx === 0 ? 0.08 : 0.055;
            g.gain.setValueAtTime(0.0001, t);
            g.gain.linearRampToValueAtTime(amp, Math.min(totalDur, t + 1.1));
            g.gain.setValueAtTime(amp, Math.max(t + 1.1, t + dur - 1.1));
            g.gain.linearRampToValueAtTime(0.0001, Math.min(totalDur, t + dur + 0.05));
            osc.connect(g);
            g.connect(lp);
            osc.start(t);
            osc.stop(Math.min(totalDur, t + dur + 0.1));
          });
          t += barSec;
          bar++;
        }

        const pBuf = await off.startRendering();
        const ch = pBuf.getChannelData(0);
        const bytes = new Uint8Array(ch.length * 2);
        const view = new DataView(bytes.buffer);
        for (let i = 0; i < ch.length; i++) {
          const v = Math.max(-1, Math.min(1, ch[i]));
          view.setInt16(i * 2, v < 0 ? Math.round(v * 32768) : Math.round(v * 32767), true);
        }
        let bin = '';
        for (let i = 0; i < bytes.length; i += 8192) {
          bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
        }
        out.__music_pad = btoa(bin);
      }
      return out;
    }, { clips: clipsSpec, sr: SR, totalDur: musicDurationSec, needPad: renderMusicPad });

    return rendered;
  } finally {
    await browser.close().catch(() => {});
    srv.kill();
  }
}

function writePcmBase64ToWav(b64, outWavPath, sampleRate = SR) {
  const pcmBuf = Buffer.from(b64, 'base64');
  const hdr = Buffer.alloc(44);
  hdr.write('RIFF', 0);
  hdr.writeUInt32LE(36 + pcmBuf.length, 4);
  hdr.write('WAVE', 8);
  hdr.write('fmt ', 12);
  hdr.writeUInt32LE(16, 16);
  hdr.writeUInt16LE(1, 20);
  hdr.writeUInt16LE(1, 22);
  hdr.writeUInt32LE(sampleRate, 24);
  hdr.writeUInt32LE(sampleRate * 2, 28);
  hdr.writeUInt16LE(2, 32);
  hdr.writeUInt16LE(16, 34);
  hdr.write('data', 36);
  hdr.writeUInt32LE(pcmBuf.length, 40);
  fs.writeFileSync(outWavPath, Buffer.concat([hdr, pcmBuf]));
}

async function main() {
  fs.mkdirSync(SFX_DIR, { recursive: true });
  const { ffmpegBin, ffprobeBin } = resolveFFmpegBins();
  const shotsData = JSON.parse(fs.readFileSync(SHOTS_PATH, 'utf8'));
  const totalDur = shotsData.durationSec;

  const clipsSpec = [
    // Continuous ambience loops rendered from AudioManager noise/filter settings
    { id: 'amb_ocean', kind: 'amb', duration: 8.0 },
    { id: 'amb_day_island', kind: 'amb', duration: 10.0 },
    { id: 'amb_night', kind: 'amb', duration: 10.0 },
    { id: 'amb_concordia', kind: 'amb', duration: 8.0 },
    { id: 'amb_abyssal', kind: 'amb', duration: 8.0 },
    // SFX clips directly rendered via AudioManager._synth / OfflineAudioContext
    { id: 'sfx_ui_click', kind: 'sfx', name: 'ui_click', duration: 0.35, gain: 1.2 },
    { id: 'sfx_step_run', kind: 'sfx', name: 'step_run', duration: 0.35, gain: 1.2 },
    { id: 'sfx_sword_swing', kind: 'sfx', name: 'sword_swing', duration: 0.45, gain: 1.3 },
    { id: 'sfx_hit_light', kind: 'sfx', name: 'hit_light', duration: 0.45, gain: 1.35 },
    { id: 'sfx_hit_heavy', kind: 'sfx', name: 'hit_heavy', duration: 0.55, gain: 1.35 },
    { id: 'sfx_fireball_cast', kind: 'sfx', name: 'fireball_cast', duration: 0.65, gain: 1.3 },
    { id: 'sfx_fireball_hit', kind: 'sfx', name: 'fireball_hit', duration: 0.65, gain: 1.3 },
    { id: 'sfx_heal_chime', kind: 'sfx', name: 'heal_chime', duration: 0.85, gain: 1.2 },
    { id: 'sfx_resonance_ignite', kind: 'sfx', name: 'resonance_ignite', duration: 1.15, gain: 1.25 },
    { id: 'sfx_goblin_cackle', kind: 'sfx', name: 'goblin_cackle', duration: 0.60, gain: 1.2 },
    { id: 'sfx_wyvern_screech', kind: 'sfx', name: 'wyvern_screech', duration: 0.70, gain: 1.25 },
    { id: 'sfx_wyvern_wing', kind: 'sfx', name: 'wyvern_wing', duration: 0.60, gain: 1.2 },
    { id: 'sfx_quest_complete', kind: 'sfx', name: 'quest_complete', duration: 0.90, gain: 1.1 },
    { id: 'sfx_level_up', kind: 'sfx', name: 'level_up', duration: 0.95, gain: 1.15 },
    { id: 'sfx_demon_rumble', kind: 'sfx', name: 'demon_rumble', duration: 1.10, gain: 1.3 },
    { id: 'sfx_cutin_whoosh', kind: 'sfx', name: 'cutin_whoosh', duration: 0.85, gain: 1.3 },
    { id: 'sfx_thunder', kind: 'sfx', name: 'thunder', duration: 1.20, gain: 1.25 },
    { id: 'sfx_summoning_whoosh', kind: 'sfx', name: 'summoning_whoosh', duration: 1.25, gain: 1.2 }
  ];

  const hasUserMusic = fs.existsSync(USER_MUSIC_PATH);
  let sfxSource = 'Game AudioManager via OfflineAudioContext (Chrome)';
  let musicSource = '';

  try {
    const rendered = await renderClipsWithGameAudioManager(clipsSpec, totalDur, !hasUserMusic);
    for (const c of clipsSpec) {
      writePcmBase64ToWav(rendered[c.id], path.join(SFX_DIR, `${c.id}.wav`), SR);
    }
    if (!hasUserMusic && rendered.__music_pad) {
      const tmpPad = path.join(__dirname, 'audio', '_music_raw.wav');
      writePcmBase64ToWav(rendered.__music_pad, tmpPad, SR);
      execFileSync(ffmpegBin, [
        '-y', '-i', tmpPad,
        '-af', `afade=t=in:st=0:d=1.5,afade=t=out:st=${(totalDur - 2.5).toFixed(2)}:d=2.5,loudnorm=I=-18:TP=-2.0:LRA=6`,
        '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', MUSIC_BED_PATH
      ], { stdio: 'pipe' });
      fs.rmSync(tmpPad, { force: true });
      musicSource = 'Generated basic WebAudio ambient pad loop (Dsus2-Cmaj7-G6-Am7 sine/triangle chords, no music.mp3 provided)';
    }
  } catch (err) {
    sfxSource = `FFmpeg lavfi fallback (AudioManager offline failed: ${err.message})`;
    console.warn('[sfx] AudioManager offline render failed, falling back to ffmpeg lavfi:', err.message);
    for (const c of clipsSpec) {
      const p = path.join(SFX_DIR, `${c.id}.wav`);
      const expr = c.kind === 'amb'
        ? `anoisesrc=color=pink:amplitude=0.08:duration=${c.duration},lowpass=f=520`
        : `sine=frequency=440:duration=${c.duration},afade=t=out:st=0.05:d=${Math.max(0.1, c.duration - 0.05)}`;
      execFileSync(ffmpegBin, ['-y', '-f', 'lavfi', '-i', expr, '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', p], { stdio: 'pipe' });
    }
    if (!hasUserMusic) {
      execFileSync(ffmpegBin, [
        '-y', '-f', 'lavfi', '-i', `sine=frequency=146.83:duration=${totalDur},sine=frequency=220:duration=${totalDur}`,
        '-filter_complex', `[0:a][1:a]amix=inputs=2:normalize=0,volume=0.09,afade=t=in:st=0:d=1.5,afade=t=out:st=${(totalDur - 2.5).toFixed(2)}:d=2.5`,
        '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', MUSIC_BED_PATH
      ], { stdio: 'pipe' });
      musicSource = 'Generated basic FFmpeg lavfi drone pad (no music.mp3 provided)';
    }
  }

  if (hasUserMusic) {
    musicSource = 'User-provided tools/record/music.mp3 (looped/trimmed cleanly)';
    execFileSync(ffmpegBin, [
      '-y', '-stream_loop', '-1', '-i', USER_MUSIC_PATH,
      '-t', String(totalDur),
      '-af', `aformat=sample_rates=48000:channel_layouts=mono,afade=t=in:st=0:d=1.5,afade=t=out:st=${(totalDur - 2.5).toFixed(2)}:d=2.5`,
      '-c:a', 'pcm_s16le', MUSIC_BED_PATH
    ], { stdio: 'pipe' });
  }

  // Build ambience_track.wav from shots with 1s crossfades per scene
  const ambSegments = [
    { file: 'amb_ocean.wav', start: 0.0, dur: 5.5, vol: 0.85 },       // Shot 1
    { file: 'amb_day_island.wav', start: 4.5, dur: 11.0, vol: 0.80 }, // Shot 2
    { file: 'amb_day_island.wav', start: 14.5, dur: 7.5, vol: 0.72 }, // Shot 3a day/dusk
    { file: 'amb_night.wav', start: 21.0, dur: 4.5, vol: 0.90 },      // Shot 3b night crickets
    { file: 'amb_day_island.wav', start: 24.5, dur: 9.0, vol: 0.75 }, // Shot 4
    { file: 'amb_concordia.wav', start: 32.5, dur: 8.0, vol: 0.85 },  // Shot 5
    { file: 'amb_day_island.wav', start: 39.5, dur: 11.0, vol: 0.65 },// Shot 6
    { file: 'amb_night.wav', start: 49.5, dur: 8.0, vol: 0.85 },      // Shot 7
    { file: 'amb_concordia.wav', start: 56.5, dur: 4.8, vol: 0.80 },  // Shot 8a
    { file: 'amb_abyssal.wav', start: 60.2, dur: 5.3, vol: 0.95 },    // Shot 8b
    { file: 'amb_ocean.wav', start: 64.5, dur: 5.5, vol: 0.75 }       // Shot 9
  ];

  const ambInputs = [];
  const ambFilters = [];
  ambSegments.forEach((seg, idx) => {
    ambInputs.push('-stream_loop', '-1', '-t', String(seg.dur), '-i', path.join(SFX_DIR, seg.file));
    const dMs = Math.round(seg.start * 1000);
    const foSt = Math.max(0.1, seg.dur - 1.0).toFixed(2);
    ambFilters.push(
      `[${idx}:a]volume=${seg.vol},afade=t=in:st=0:d=1.0,afade=t=out:st=${foSt}:d=1.0,adelay=${dMs}|${dMs},aformat=sample_rates=48000:channel_layouts=mono[a${idx}]`
    );
  });
  const ambMixTags = ambSegments.map((_, i) => `[a${i}]`).join('');
  ambFilters.push(`${ambMixTags}amix=inputs=${ambSegments.length}:normalize=0:duration=longest,apad=whole_dur=${totalDur},atrim=0:${totalDur}[aout]`);
  execFileSync(
    ffmpegBin,
    ['-y', ...ambInputs, '-filter_complex', ambFilters.join(';'), '-map', '[aout]', '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', AMB_TRACK_PATH],
    { stdio: 'pipe' }
  );

  // Build sfx_track.wav synced strictly to shots.json event timestamps
  const sfxCueList = [
    { t: 2.20, file: 'sfx_ui_click.wav', vol: 0.85 },
    { t: 5.00, file: 'sfx_ui_click.wav', vol: 0.55 },
    { t: 6.10, file: 'sfx_ui_click.wav', vol: 0.55 },
    { t: 7.20, file: 'sfx_ui_click.wav', vol: 0.55 },
    { t: 8.30, file: 'sfx_ui_click.wav', vol: 0.55 },
    { t: 9.40, file: 'sfx_ui_click.wav', vol: 0.55 },
    { t: 10.50, file: 'sfx_ui_click.wav', vol: 0.55 },
    { t: 11.60, file: 'sfx_demon_rumble.wav', vol: 0.70 },
    { t: 12.70, file: 'sfx_ui_click.wav', vol: 0.55 },
    { t: 13.80, file: 'sfx_ui_click.wav', vol: 0.55 },
    { t: 25.00, file: 'sfx_ui_click.wav', vol: 0.90 },
    { t: 28.50, file: 'sfx_ui_click.wav', vol: 0.85 },
    { t: 35.50, file: 'sfx_quest_complete.wav', vol: 0.55 },
    { t: 40.00, file: 'sfx_goblin_cackle.wav', vol: 0.95 },
    { t: 40.15, file: 'sfx_step_run.wav', vol: 0.80 },
    { t: 40.38, file: 'sfx_step_run.wav', vol: 0.80 },
    { t: 40.60, file: 'sfx_sword_swing.wav', vol: 0.95 },
    { t: 40.66, file: 'sfx_hit_light.wav', vol: 0.95 },
    { t: 41.13, file: 'sfx_sword_swing.wav', vol: 0.95 },
    { t: 41.19, file: 'sfx_hit_light.wav', vol: 0.95 },
    { t: 41.67, file: 'sfx_sword_swing.wav', vol: 1.0 },
    { t: 41.73, file: 'sfx_hit_heavy.wav', vol: 0.95 },
    { t: 42.13, file: 'sfx_fireball_cast.wav', vol: 0.95 },
    { t: 43.00, file: 'sfx_sword_swing.wav', vol: 0.95 },
    { t: 43.06, file: 'sfx_hit_light.wav', vol: 0.95 },
    { t: 43.87, file: 'sfx_fireball_cast.wav', vol: 0.95 },
    { t: 44.05, file: 'sfx_fireball_hit.wav', vol: 0.95 },
    { t: 45.00, file: 'sfx_resonance_ignite.wav', vol: 1.05 },
    { t: 45.67, file: 'sfx_sword_swing.wav', vol: 1.0 },
    { t: 45.73, file: 'sfx_hit_heavy.wav', vol: 1.0 },
    { t: 46.83, file: 'sfx_heal_chime.wav', vol: 0.90 },
    { t: 48.17, file: 'sfx_sword_swing.wav', vol: 1.0 },
    { t: 48.23, file: 'sfx_hit_heavy.wav', vol: 1.0 },
    { t: 48.50, file: 'sfx_sword_swing.wav', vol: 0.95 },
    { t: 50.00, file: 'sfx_wyvern_screech.wav', vol: 1.0 },
    { t: 50.25, file: 'sfx_wyvern_wing.wav', vol: 0.90 },
    { t: 52.20, file: 'sfx_thunder.wav', vol: 0.95 },
    { t: 52.45, file: 'sfx_wyvern_screech.wav', vol: 0.80 },
    { t: 57.00, file: 'sfx_summoning_whoosh.wav', vol: 0.95 },
    { t: 60.67, file: 'sfx_demon_rumble.wav', vol: 1.0 },
    { t: 62.50, file: 'sfx_cutin_whoosh.wav', vol: 1.0 },
    { t: 65.00, file: 'sfx_level_up.wav', vol: 0.90 }
  ];

  // Filter unique files -> split reuse cleanly OR load directly (42 short inputs is tiny for FFmpeg)
  const sfxInputs = [];
  const sfxFilters = [];
  sfxCueList.forEach((cue, idx) => {
    sfxInputs.push('-i', path.join(SFX_DIR, cue.file));
    const dMs = Math.round(cue.t * 1000);
    sfxFilters.push(`[${idx}:a]volume=${cue.vol},adelay=${dMs}|${dMs},aformat=sample_rates=48000:channel_layouts=mono[s${idx}]`);
  });
  const sfxTags = sfxCueList.map((_, i) => `[s${i}]`).join('');
  sfxFilters.push(`${sfxTags}amix=inputs=${sfxCueList.length}:normalize=0:duration=longest,apad=whole_dur=${totalDur},atrim=0:${totalDur}[sout]`);
  execFileSync(
    ffmpegBin,
    ['-y', ...sfxInputs, '-filter_complex', sfxFilters.join(';'), '-map', '[sout]', '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', SFX_TRACK_PATH],
    { stdio: 'pipe' }
  );

  const manifest = {
    sfxSource,
    musicSource,
    sfxTrackDurationSec: +probeDuration(ffprobeBin, ffmpegBin, SFX_TRACK_PATH).toFixed(3),
    ambienceTrackDurationSec: +probeDuration(ffprobeBin, ffmpegBin, AMB_TRACK_PATH).toFixed(3),
    musicBedDurationSec: +probeDuration(ffprobeBin, ffmpegBin, MUSIC_BED_PATH).toFixed(3),
    sfxCuesCount: sfxCueList.length,
    ambienceSegmentsCount: ambSegments.length
  };
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  console.log('[sfx] Built sfx_track.wav, ambience_track.wav, music_bed.wav:', manifest);
}

main().catch((err) => {
  console.error('[sfx] Fatal error:', err);
  process.exit(1);
});
