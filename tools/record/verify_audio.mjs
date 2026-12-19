import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { resolveFFmpegBins, probeStreams } from './ffmpeg_util.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');
const DEMO_MP4 = path.join(REPO_ROOT, 'docs', 'assets', 'demo.mp4');
const DEMO_SRT = path.join(__dirname, 'out', 'demo.srt');
const VOICE_MANIFEST = path.join(__dirname, 'audio', 'voice_manifest.json');
const CLIPS_DIR = path.join(__dirname, 'audio', 'verify_clips');
const REPORT_PATH = path.join(__dirname, 'out', 'verify_report.json');

function runFilterStderr(ffmpegBin, filePath, filterStr, extraIn = []) {
  const res = spawnSync(
    ffmpegBin,
    ['-hide_banner', ...extraIn, '-i', filePath, '-af', filterStr, '-f', 'null', '-'],
    { encoding: 'utf8' }
  );
  return String(res.stderr || '') + '\n' + String(res.stdout || '');
}

function main() {
  const { ffmpegBin, ffprobeBin } = resolveFFmpegBins();
  const info = probeStreams(ffprobeBin, DEMO_MP4);
  const vStream = info.streams.find((s) => s.codec_type === 'video');
  const aStream = info.streams.find((s) => s.codec_type === 'audio');

  if (!vStream) throw new Error('Missing video stream in docs/assets/demo.mp4');
  if (!aStream) throw new Error('Missing audio stream in docs/assets/demo.mp4');

  const vDur = parseFloat(vStream.duration || info.format.duration);
  const aDur = parseFloat(aStream.duration || info.format.duration);
  const durDiff = Math.abs(vDur - aDur);
  const sizeMb = +(Number(info.format.size) / (1024 * 1024)).toFixed(2);

  if (durDiff > 0.1) {
    throw new Error(`Audio/Video duration mismatch: video=${vDur}s audio=${aDur}s diff=${durDiff}s (> 0.1s)`);
  }
  if (sizeMb >= 60) {
    throw new Error(`docs/assets/demo.mp4 size (${sizeMb} MB) >= 60 MB limit.`);
  }

  // volumedetect
  const volOut = runFilterStderr(ffmpegBin, DEMO_MP4, 'volumedetect');
  const meanMatch = volOut.match(/mean_volume:\s*([-\d.]+)\s*dB/);
  const maxMatch = volOut.match(/max_volume:\s*([-\d.]+)\s*dB/);
  const meanDb = meanMatch ? parseFloat(meanMatch[1]) : null;
  const maxDb = maxMatch ? parseFloat(maxMatch[1]) : null;
  if (maxDb === null || maxDb >= 0) {
    throw new Error(`Audio clipping detected or unreadable max_volume: ${maxDb} dB`);
  }

  // ebur128
  const ebOut = runFilterStderr(ffmpegBin, DEMO_MP4, 'ebur128=peak=true');
  const iMatch = ebOut.match(/Integrated loudness:[\s\S]*?I:\s*([-\d.]+)\s*LUFS/);
  const lraMatch = ebOut.match(/Loudness range:[\s\S]*?LRA:\s*([-\d.]+)\s*LU/);
  const tpMatch = ebOut.match(/True peak:[\s\S]*?Peak:\s*([-\d.]+)\s*dBFS/);
  const lufs = iMatch ? parseFloat(iMatch[1]) : null;
  const lra = lraMatch ? parseFloat(lraMatch[1]) : null;
  const truePeak = tpMatch ? parseFloat(tpMatch[1]) : null;
  if (truePeak === null || truePeak >= -0.1) {
    throw new Error(`True peak clipping risk or unreadable: ${truePeak} dBFS`);
  }

  // Line timing table check
  const manifest = JSON.parse(fs.readFileSync(VOICE_MANIFEST, 'utf8'));
  const lineErrors = [];
  for (const ln of manifest.lines) {
    if (!ln.fitsShot) lineErrors.push(`Line ${ln.id} exceeds shot window (${ln.end} > ${ln.shotEnd})`);
    if (ln.overlapNextSec > 0) lineErrors.push(`Line ${ln.id} overlaps next line by ${ln.overlapNextSec}s`);
    if (ln.wordsPerSec > 2.7) lineErrors.push(`Line ${ln.id} too fast (${ln.wordsPerSec} wps > 2.7)`);
  }
  if (lineErrors.length) {
    throw new Error('Narration timing verification failed:\n' + lineErrors.join('\n'));
  }

  // Extract 3 short narration audio clips and verify none are silent
  fs.mkdirSync(CLIPS_DIR, { recursive: true });
  const clipSpecs = [
    { id: 'clip_01_intro', start: 0.25, dur: 3.5 },
    { id: 'clip_02_inspector', start: 25.25, dur: 4.5 },
    { id: 'clip_03_combat', start: 40.25, dur: 5.0 }
  ];
  const clipStats = [];
  for (const cs of clipSpecs) {
    const outClip = path.join(CLIPS_DIR, `${cs.id}.wav`);
    execFileSync(
      ffmpegBin,
      ['-y', '-ss', String(cs.start), '-t', String(cs.dur), '-i', DEMO_MP4, '-vn', '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', outClip],
      { stdio: 'pipe' }
    );
    const cv = runFilterStderr(ffmpegBin, outClip, 'volumedetect');
    const cMean = parseFloat((cv.match(/mean_volume:\s*([-\d.]+)\s*dB/) || [])[1] || '-99');
    const cMax = parseFloat((cv.match(/max_volume:\s*([-\d.]+)\s*dB/) || [])[1] || '-99');
    if (cMean <= -45 || cMax <= -30) {
      throw new Error(`Verification clip ${cs.id} appears silent (mean=${cMean} dB, max=${cMax} dB)!`);
    }
    clipStats.push({ ...cs, meanDb: cMean, maxDb: cMax, nonSilent: true });
  }

  const srtExists = fs.existsSync(DEMO_SRT) && fs.statSync(DEMO_SRT).size > 50;
  if (!srtExists) throw new Error('Missing or empty tools/record/out/demo.srt');

  const summary = {
    videoCodec: vStream.codec_name,
    videoRes: `${vStream.width}x${vStream.height}`,
    audioCodec: aStream.codec_name,
    audioSampleRate: Number(aStream.sample_rate),
    audioChannels: aStream.channels,
    videoDurationSec: +vDur.toFixed(3),
    audioDurationSec: +aDur.toFixed(3),
    durationDeltaSec: +durDiff.toFixed(4),
    finalMp4Mb: sizeMb,
    meanVolumeDb: meanDb,
    maxVolumeDb: maxDb,
    integratedLufs: lufs,
    loudnessRangeLu: lra,
    truePeakDbfs: truePeak,
    clippingDetected: maxDb >= 0 || truePeak >= 0,
    srtBytes: fs.statSync(DEMO_SRT).size,
    clipSilenceChecks: clipStats
  };
  fs.writeFileSync(REPORT_PATH, JSON.stringify(summary, null, 2));

  console.log('\n[verify] === AUDIO VERIFICATION PASS ===');
  console.log(JSON.stringify(summary, null, 2));
  console.log('\n[verify] Narration Line Timing Table:');
  console.table(manifest.lines.map((l) => ({
    id: l.id,
    start: l.start,
    end: l.end,
    shot: `${l.shotId} [${l.shotStart}-${l.shotEnd}]`,
    overlapNext: l.overlapNextSec,
    wps: l.wordsPerSec,
    spd: l.speedApplied
  })));
}

main();
