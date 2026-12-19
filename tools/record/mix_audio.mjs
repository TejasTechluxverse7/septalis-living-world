import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { resolveFFmpegBins, probeStreams } from './ffmpeg_util.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');

const VOICE_TRACK = path.join(__dirname, 'audio', 'voice_track.wav');
const SFX_TRACK = path.join(__dirname, 'audio', 'sfx_track.wav');
const AMB_TRACK = path.join(__dirname, 'audio', 'ambience_track.wav');
const MUSIC_BED = path.join(__dirname, 'audio', 'music_bed.wav');
const VOICE_MANIFEST = path.join(__dirname, 'audio', 'voice_manifest.json');

const OUT_DIR = path.join(__dirname, 'out');
const SILENT_MP4 = path.join(OUT_DIR, 'demo_silent.mp4');
const PRE_NORM_WAV = path.join(__dirname, 'audio', 'pre_norm_mix.wav');
const FINAL_MIX_WAV = path.join(OUT_DIR, 'final_mix.wav');
const DEMO_MP4 = path.join(REPO_ROOT, 'docs', 'assets', 'demo.mp4');
const DEMO_SRT = path.join(OUT_DIR, 'demo.srt');
const DEMO_SUBS_MP4 = path.join(OUT_DIR, 'demo_subs.mp4');
const MIX_REPORT = path.join(OUT_DIR, 'mix_report.json');

function fmtSrtTime(sec) {
  const msTotal = Math.max(0, Math.round(sec * 1000));
  const ms = msTotal % 1000;
  const sTotal = Math.floor(msTotal / 1000);
  const s = sTotal % 60;
  const mTotal = Math.floor(sTotal / 60);
  const m = mTotal % 60;
  const h = Math.floor(mTotal / 60);
  const pad = (v, n = 2) => String(v).padStart(n, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`;
}

function writeSrtFromManifest(manifestPath, outSrtPath) {
  const mf = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const blocks = mf.lines.map((ln, idx) => {
    const label = ln.speaker === 'demon_king' ? `[Demon King Malakor] ${ln.text}` : ln.text;
    return `${idx + 1}\n${fmtSrtTime(ln.start)} --> ${fmtSrtTime(ln.end)}\n${label}`;
  });
  fs.writeFileSync(outSrtPath, blocks.join('\n\n') + '\n', 'utf8');
}

function parseLoudnormJson(ffmpegBin, inputPath) {
  const res = spawnSync(
    ffmpegBin,
    ['-hide_banner', '-i', inputPath, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'],
    { encoding: 'utf8' }
  );
  const stderr = String(res.stderr || '');
  const m = stderr.match(/\{[\s\S]*"input_i"[\s\S]*?\}/);
  if (!m) throw new Error('Failed to parse loudnorm pass-1 JSON stats from ffmpeg stderr:\n' + stderr.slice(-800));
  return JSON.parse(m[0]);
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const { ffmpegBin, ffprobeBin } = resolveFFmpegBins();

  // Preserve original silent video cleanly in tools/record/out/demo_silent.mp4
  if (!fs.existsSync(SILENT_MP4)) {
    const info = probeStreams(ffprobeBin, DEMO_MP4);
    const hasAudio = info.streams.some((s) => s.codec_type === 'audio');
    if (hasAudio) {
      console.log('[mix] Stripping existing audio to archive demo_silent.mp4...');
      execFileSync(ffmpegBin, ['-y', '-i', DEMO_MP4, '-c:v', 'copy', '-an', SILENT_MP4], { stdio: 'pipe' });
    } else {
      console.log('[mix] Archiving original silent video -> tools/record/out/demo_silent.mp4');
      fs.copyFileSync(DEMO_MP4, SILENT_MP4);
    }
  }

  // Step 1 & 2: Mix stems (narration 0 dB, SFX -12 dB, ambience -22 dB, music -20 dB) + sidechaincompress ducking
  console.log('[mix] Mixing stems with sidechain ducking...');
  const mixGraph = [
    '[0:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=0dB,asplit=2[voice_main][voice_sc]',
    '[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=-12dB[sfx_bus]',
    '[2:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=-22dB[amb_bus]',
    '[3:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=-20dB[mus_bus]',
    '[amb_bus][mus_bus]amix=inputs=2:normalize=0:duration=first[bg_raw]',
    '[bg_raw][voice_sc]sidechaincompress=threshold=0.05:ratio=6:attack=20:release=400[bg_ducked]',
    '[voice_main][bg_ducked][sfx_bus]amix=inputs=3:normalize=0:duration=first[mixed]'
  ].join(';');

  execFileSync(
    ffmpegBin,
    [
      '-y',
      '-i', VOICE_TRACK,
      '-i', SFX_TRACK,
      '-i', AMB_TRACK,
      '-i', MUSIC_BED,
      '-filter_complex', mixGraph,
      '-map', '[mixed]',
      '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le',
      PRE_NORM_WAV
    ],
    { stdio: 'pipe' }
  );

  // Step 3: Two-pass loudnorm to -16 LUFS integrated, TP -1.5 dB + alimiter safety ceiling
  console.log('[mix] Running two-pass loudnorm (-16 LUFS, TP -1.5 dB) + alimiter...');
  const pass1 = parseLoudnormJson(ffmpegBin, PRE_NORM_WAV);
  const useLinear = pass1.normalization_type === 'linear';
  const normFilter = [
    `loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=${pass1.input_i}:measured_TP=${pass1.input_tp}:measured_LRA=${pass1.input_lra}:measured_thresh=${pass1.input_thresh}:offset=${pass1.target_offset}:linear=${useLinear ? 'true' : 'false'}`,
    'alimiter=level_in=1:level_out=1:limit=0.8414:attack=2:release=50'
  ].join(',');

  execFileSync(
    ffmpegBin,
    ['-y', '-i', PRE_NORM_WAV, '-af', normFilter, '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', FINAL_MIX_WAV],
    { stdio: 'pipe' }
  );
  fs.rmSync(PRE_NORM_WAV, { force: true });

  // Step 4: Mux cleanly into docs/assets/demo.mp4 without re-encoding video (-c:v copy)
  console.log('[mix] Muxing final_mix.wav + demo_silent.mp4 -> docs/assets/demo.mp4...');
  execFileSync(
    ffmpegBin,
    [
      '-y', '-i', SILENT_MP4, '-i', FINAL_MIX_WAV,
      '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
      '-shortest', '-movflags', '+faststart',
      DEMO_MP4
    ],
    { stdio: 'pipe' }
  );

  const mp4Mb = +(fs.statSync(DEMO_MP4).size / (1024 * 1024)).toFixed(2);
  if (mp4Mb >= 60) {
    throw new Error(`Muxed docs/assets/demo.mp4 exceeded 60 MB budget (${mp4Mb} MB).`);
  }

  // Step 5: Export SRT subtitles + optional soft-subtitled copy demo_subs.mp4
  writeSrtFromManifest(VOICE_MANIFEST, DEMO_SRT);
  execFileSync(
    ffmpegBin,
    ['-y', '-i', DEMO_MP4, '-i', DEMO_SRT, '-c:v', 'copy', '-c:a', 'copy', '-c:s', 'mov_text', '-metadata:s:s:0', 'language=eng', DEMO_SUBS_MP4],
    { stdio: 'pipe' }
  );

  const report = {
    levelsDb: { narration: 0, sfx: -12, ambience: -22, music: -20 },
    ducking: 'sidechaincompress=threshold=0.05:ratio=6:attack=20:release=400',
    loudnormPass1: pass1,
    demoMp4Mb: mp4Mb,
    demoSrt: DEMO_SRT,
    demoSubsMp4Mb: +(fs.statSync(DEMO_SUBS_MP4).size / (1024 * 1024)).toFixed(2)
  };
  fs.writeFileSync(MIX_REPORT, JSON.stringify(report, null, 2));
  console.log('[mix] Complete! docs/assets/demo.mp4:', mp4Mb, 'MB | demo.srt & demo_subs.mp4 written.');
}

main();
