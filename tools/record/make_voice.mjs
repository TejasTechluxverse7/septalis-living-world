import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { resolveFFmpegBins, probeDuration } from './ffmpeg_util.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHOTS_PATH = path.join(__dirname, 'shots.json');
const NARRATION_PATH = path.join(__dirname, 'narration.json');
const VOICE_DIR = path.join(__dirname, 'audio', 'voice');
const VOICE_TRACK_PATH = path.join(__dirname, 'audio', 'voice_track.wav');
const MANIFEST_PATH = path.join(__dirname, 'audio', 'voice_manifest.json');

const REQUESTED_ENGINE = (process.env.VOICE_ENGINE || 'auto').toLowerCase();
const REQUESTED_VOICE = (process.env.NARRATOR_VOICE || '').trim();

function hasPythonModule(mod) {
  try {
    execFileSync('python', ['-m', mod, '--version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function findPiperModel() {
  const envModel = process.env.PIPER_MODEL;
  if (envModel && fs.existsSync(envModel)) return envModel;
  const dirs = [path.join(__dirname, 'voices'), path.join(__dirname, 'audio', 'voices')];
  for (const d of dirs) {
    if (!fs.existsSync(d)) continue;
    const onnx = fs.readdirSync(d).find((f) => f.endsWith('.onnx'));
    if (onnx) return path.join(d, onnx);
  }
  return null;
}

function hasPiper() {
  const model = findPiperModel();
  if (!model) return null;
  try {
    execFileSync('piper', ['--help'], { stdio: 'ignore' });
    return { exe: 'piper', model };
  } catch {
    return null;
  }
}

function listWindowsSapiVoices() {
  try {
    const ps = "Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).GetInstalledVoices() | ForEach-Object { $v=$_.VoiceInfo; \"$($v.Name)|$($v.Culture)|$($v.Gender)\" }";
    const out = execFileSync('powershell', ['-NoProfile', '-Command', ps], { encoding: 'utf8' });
    return out
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const [name, culture, gender] = l.split('|');
        return { name, culture, gender };
      })
      .filter((v) => String(v.culture).toLowerCase().startsWith('en'));
  } catch {
    return [];
  }
}

function synthesizeEdge(text, voice, outMediaPath) {
  execFileSync(
    'python',
    ['-m', 'edge_tts', '--voice', voice, '--rate=-18%', '--text', text, '--write-media', outMediaPath],
    { stdio: 'pipe' }
  );
}

function synthesizePiper(piperInfo, text, outWavPath) {
  execFileSync(
    piperInfo.exe,
    ['--model', piperInfo.model, '--output_file', outWavPath],
    { input: text, stdio: ['pipe', 'pipe', 'pipe'] }
  );
}

function synthesizeWindowsSapi(text, voiceName, outWavPath) {
  const safeText = text.replace(/'/g, "''");
  const safeVoice = voiceName.replace(/'/g, "''");
  const safePath = outWavPath.replace(/'/g, "''");
  const ps = [
    'Add-Type -AssemblyName System.Speech;',
    '$s = New-Object System.Speech.Synthesis.SpeechSynthesizer;',
    `$s.SelectVoice('${safeVoice}');`,
    '$s.Rate = -1;',
    `$s.SetOutputToWaveFile('${safePath}');`,
    `$s.Speak('${safeText}');`,
    '$s.Dispose();'
  ].join(' ');
  execFileSync('powershell', ['-NoProfile', '-Command', ps], { stdio: 'pipe' });
}

function shortenTextGradually(text) {
  // Trim secondary clause without dropping items from an enumeration
  const dashSplit = text.split(/\s+—\s+/);
  if (dashSplit.length > 1) return dashSplit[0].replace(/[,;:\s]+$/, '') + '.';
  const words = text.replace(/[.!?]+$/, '').trim().split(/\s+/);
  if (words.length > 6) {
    return `${words.slice(0, Math.max(5, Math.floor(words.length * 0.8))).join(' ')}.`;
  }
  return text;
}

function detectEngine() {
  const order = REQUESTED_ENGINE === 'auto'
    ? ['edge', 'piper', 'windows']
    : [REQUESTED_ENGINE];

  for (const candidate of order) {
    if (candidate === 'edge' && hasPythonModule('edge_tts')) {
      const probeMp3 = path.join(VOICE_DIR, '_edge_probe.mp3');
      const testVoice = REQUESTED_VOICE || 'en-US-GuyNeural';
      try {
        synthesizeEdge('Septalis voice test.', testVoice, probeMp3);
        const ok = fs.existsSync(probeMp3) && fs.statSync(probeMp3).size > 512;
        fs.rmSync(probeMp3, { force: true });
        if (ok) {
          return {
            engine: 'edge',
            onlineService: "Microsoft Edge Neural TTS (online service via edge-tts)",
            narratorVoice: REQUESTED_VOICE || 'en-US-GuyNeural',
            demonVoice: 'en-US-ChristopherNeural'
          };
        }
      } catch {
        fs.rmSync(probeMp3, { force: true });
      }
    }
    if (candidate === 'piper') {
      const pInfo = hasPiper();
      if (pInfo) {
        return {
          engine: 'piper',
          onlineService: null,
          narratorVoice: path.basename(pInfo.model),
          demonVoice: path.basename(pInfo.model),
          piperInfo: pInfo
        };
      }
    }
    if (candidate === 'windows') {
      const sapiVoices = listWindowsSapiVoices();
      if (sapiVoices.length) {
        const male = sapiVoices.find((v) => v.gender.toLowerCase() === 'male') || sapiVoices[0];
        const chosen = REQUESTED_VOICE && sapiVoices.some((v) => v.name === REQUESTED_VOICE)
          ? REQUESTED_VOICE
          : male.name;
        return {
          engine: 'windows',
          onlineService: null,
          narratorVoice: chosen,
          demonVoice: male.name
        };
      }
    }
  }
  throw new Error(`No usable TTS engine detected (requested=${REQUESTED_ENGINE}).`);
}

function renderRawSpeech(engineCfg, text, speaker, outRawPath) {
  const voice = speaker === 'demon_king' ? engineCfg.demonVoice : engineCfg.narratorVoice;
  if (engineCfg.engine === 'edge') {
    synthesizeEdge(text, voice, outRawPath);
  } else if (engineCfg.engine === 'piper') {
    synthesizePiper(engineCfg.piperInfo, text, outRawPath);
  } else {
    synthesizeWindowsSapi(text, voice, outRawPath);
  }
  return voice;
}

function processLineAudio(ffmpegBin, ffprobeBin, rawPath, outWav, { speaker, atempo = 1.0 }) {
  // Trim ONLY leading silence + trailing silence without stripping mid-sentence pauses
  const filters = [
    'aformat=sample_rates=48000:channel_layouts=mono',
    'silenceremove=start_periods=1:start_threshold=-45dB',
    'areverse',
    'silenceremove=start_periods=1:start_threshold=-45dB',
    'areverse'
  ];

  if (speaker === 'demon_king') {
    // Pitch down ~3 semitones (2^(-3/12) = 0.840896) + compensate tempo + dark cavernous echo
    const pitchFactor = 0.8409;
    const tempoComp = +(1.14 * atempo).toFixed(4);
    filters.push(`asetrate=${Math.round(48000 * pitchFactor)}`, 'aresample=48000', `atempo=${Math.min(1.5, tempoComp)}`);
    filters.push('aecho=0.85:0.78:48|96:0.28|0.14');
  } else if (Math.abs(atempo - 1.0) > 0.005) {
    filters.push(`atempo=${atempo.toFixed(4)}`);
  }

  const tmpTrimmed = outWav.replace(/\.wav$/i, '_trim.wav');
  execFileSync(ffmpegBin, ['-y', '-i', rawPath, '-af', filters.join(','), '-ar', '48000', '-ac', '1', tmpTrimmed], { stdio: 'pipe' });

  const dur = probeDuration(ffprobeBin, ffmpegBin, tmpTrimmed);
  const fadeOutSt = Math.max(0, dur - 0.02).toFixed(4);
  const postFilters = [
    'afade=t=in:st=0:d=0.02',
    `afade=t=out:st=${fadeOutSt}:d=0.02`,
    'loudnorm=I=-16:TP=-2.0:LRA=7'
  ].join(',');

  execFileSync(ffmpegBin, ['-y', '-i', tmpTrimmed, '-af', postFilters, '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', outWav], { stdio: 'pipe' });
  fs.rmSync(tmpTrimmed, { force: true });
  return probeDuration(ffprobeBin, ffmpegBin, outWav);
}

function main() {
  fs.mkdirSync(VOICE_DIR, { recursive: true });
  const { ffmpegBin, ffprobeBin } = resolveFFmpegBins();
  const shotsData = JSON.parse(fs.readFileSync(SHOTS_PATH, 'utf8'));
  const narrationData = JSON.parse(fs.readFileSync(NARRATION_PATH, 'utf8'));
  const shotsById = new Map(shotsData.shots.map((s) => [s.id, s]));

  const engineCfg = detectEngine();
  console.log('[voice] Active TTS engine:', engineCfg.engine, '| Narrator:', engineCfg.narratorVoice, '| Demon King:', engineCfg.demonVoice);
  if (engineCfg.onlineService) console.log('[voice] Note:', engineCfg.onlineService);

  const rawExt = engineCfg.engine === 'edge' ? 'mp3' : 'wav';
  const results = [];
  const shortenedLines = [];

  for (const line of narrationData.lines) {
    let curText = line.text;
    let voiceUsed = '';
    const outWav = path.join(VOICE_DIR, `${line.id}.wav`);
    const rawFile = path.join(VOICE_DIR, `${line.id}_raw.${rawExt}`);

    voiceUsed = renderRawSpeech(engineCfg, curText, line.speaker, rawFile);
    let dur = processLineAudio(ffmpegBin, ffprobeBin, rawFile, outWav, { speaker: line.speaker, atempo: 1.0 });
    let speedApplied = 1.0;

    // 1. Speed up slightly up to 1.15x if line exceeds maxDuration
    if (dur > line.maxDuration) {
      speedApplied = Math.min(1.15, +((dur + 0.04) / line.maxDuration).toFixed(4));
      dur = processLineAudio(ffmpegBin, ffprobeBin, rawFile, outWav, { speaker: line.speaker, atempo: speedApplied });
    }

    // 2. If still too long, shorten text cleanly and re-render
    let attempts = 0;
    while (dur > line.maxDuration && attempts < 3) {
      attempts++;
      const shorter = shortenTextGradually(curText);
      if (shorter === curText) break;
      curText = shorter;
      renderRawSpeech(engineCfg, curText, line.speaker, rawFile);
      dur = processLineAudio(ffmpegBin, ffprobeBin, rawFile, outWav, { speaker: line.speaker, atempo: 1.08 });
      speedApplied = 1.08;
    }
    fs.rmSync(rawFile, { force: true });

    if (curText !== line.text) {
      shortenedLines.push({ id: line.id, original: line.text, shortened: curText, finalDur: +dur.toFixed(3), maxDuration: line.maxDuration });
    }

    const wordCount = curText.trim().split(/\s+/).filter(Boolean).length;
    const shot = shotsById.get(line.shotId);
    const end = +(line.start + dur).toFixed(3);
    results.push({
      id: line.id,
      shotId: line.shotId,
      shotTitle: shot?.title || line.shotId,
      shotStart: shot?.start ?? 0,
      shotEnd: shot?.end ?? shotsData.durationSec,
      speaker: line.speaker,
      voice: voiceUsed,
      start: line.start,
      duration: +dur.toFixed(3),
      end,
      maxDuration: line.maxDuration,
      speedApplied,
      words: wordCount,
      wordsPerSec: +(wordCount / Math.max(0.1, dur)).toFixed(2),
      text: curText,
      wavPath: outWav
    });
  }

  // Compute overlap against next line
  for (let i = 0; i < results.length; i++) {
    const cur = results[i];
    const next = results[i + 1];
    cur.overlapNextSec = next ? +Math.max(0, cur.end - next.start).toFixed(3) : 0;
    cur.fitsShot = cur.start >= cur.shotStart && cur.end <= cur.shotEnd + 0.001;
  }

  // Build synchronized 70.00s 48kHz mono voice_track.wav via adelay + amix (normalize=0)
  const inputs = [];
  const filterParts = [];
  results.forEach((r, idx) => {
    inputs.push('-i', r.wavPath);
    const delayMs = Math.max(0, Math.round(r.start * 1000));
    filterParts.push(`[${idx}:a]adelay=${delayMs}|${delayMs},aformat=sample_rates=48000:channel_layouts=mono[v${idx}]`);
  });
  const mixTags = results.map((_, idx) => `[v${idx}]`).join('');
  filterParts.push(
    `${mixTags}amix=inputs=${results.length}:normalize=0:duration=longest,apad=whole_dur=${shotsData.durationSec},atrim=0:${shotsData.durationSec}[vout]`
  );

  execFileSync(
    ffmpegBin,
    ['-y', ...inputs, '-filter_complex', filterParts.join(';'), '-map', '[vout]', '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', VOICE_TRACK_PATH],
    { stdio: 'pipe' }
  );

  const manifest = {
    engine: engineCfg.engine,
    onlineService: engineCfg.onlineService,
    narratorVoice: engineCfg.narratorVoice,
    demonVoice: engineCfg.demonVoice,
    shortenedLines,
    voiceTrackDurationSec: +probeDuration(ffprobeBin, ffmpegBin, VOICE_TRACK_PATH).toFixed(3),
    lines: results.map(({ wavPath, ...rest }) => rest)
  };
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  console.log('[voice] Built voice_track.wav cleanly. Shortened lines:', shortenedLines.length);
  console.table(results.map((r) => ({
    id: r.id,
    start: r.start,
    end: r.end,
    dur: r.duration,
    max: r.maxDuration,
    wps: r.wordsPerSec,
    spd: r.speedApplied,
    overlap: r.overlapNextSec,
    fitsShot: r.fitsShot
  })));
}

main();
