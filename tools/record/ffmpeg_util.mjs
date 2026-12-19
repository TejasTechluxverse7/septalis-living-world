import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import ffmpegStatic from 'ffmpeg-static';

export function resolveFFmpegBins() {
  const candidates = [];
  if (process.env.LOCALAPPDATA) {
    const wingetPkgDir = path.join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Packages');
    if (fs.existsSync(wingetPkgDir)) {
      const stack = [wingetPkgDir];
      while (stack.length) {
        const cur = stack.pop();
        for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
          const full = path.join(cur, ent.name);
          if (ent.isDirectory()) {
            if (ent.name.toLowerCase().includes('ffmpeg') || cur === wingetPkgDir) stack.push(full);
          } else if (ent.name.toLowerCase() === 'ffmpeg.exe') {
            candidates.push(full);
          }
        }
      }
    }
  }
  candidates.push('ffmpeg');
  if (ffmpegStatic) candidates.push(ffmpegStatic);

  let ffmpegBin = null;
  let ffprobeBin = null;
  for (const bin of candidates) {
    try {
      execFileSync(bin, ['-version'], { stdio: 'ignore' });
      ffmpegBin = bin;
      const probeCandidate = bin.replace(/ffmpeg(\.exe)?$/i, 'ffprobe$1');
      if (probeCandidate !== bin) {
        try {
          execFileSync(probeCandidate, ['-version'], { stdio: 'ignore' });
          ffprobeBin = probeCandidate;
        } catch {}
      }
      break;
    } catch {}
  }
  if (!ffprobeBin) {
    try {
      execFileSync('ffprobe', ['-version'], { stdio: 'ignore' });
      ffprobeBin = 'ffprobe';
    } catch {}
  }
  if (!ffmpegBin) {
    throw new Error('Could not find ffmpeg or ffmpeg-static executable.');
  }
  return { ffmpegBin, ffprobeBin };
}

export function probeDuration(ffprobeBin, ffmpegBin, filePath) {
  if (ffprobeBin) {
    const out = execFileSync(
      ffprobeBin,
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
      { encoding: 'utf8' }
    ).trim();
    const val = parseFloat(out);
    if (Number.isFinite(val)) return val;
  }
  let stderr = '';
  try {
    execFileSync(ffmpegBin, ['-i', filePath], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    stderr = String(e.stderr || '');
  }
  const m = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!m) throw new Error(`Could not measure duration of ${filePath}`);
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

export function probeStreams(ffprobeBin, filePath) {
  if (!ffprobeBin) throw new Error('ffprobe executable is required for stream JSON inspection.');
  const raw = execFileSync(
    ffprobeBin,
    ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', filePath],
    { encoding: 'utf8' }
  );
  return JSON.parse(raw);
}
