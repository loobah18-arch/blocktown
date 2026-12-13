// A tiny Roblox-style story acted out with PixelFX's own act system:
//   1. earth-stomp  — the hero stomps the loose roof tile
//   2. ground-slam  — the tile lands; the keeper claims the ground
//   3. poof         — an empty chest appears on the ground
//   4. confetti     — by his own rule, the empty chest is his
// Voice lines are generated with edge-tts and timed to the segments.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEffect, renderAct, renderFrames, writeVideo } from '../../vendor/pixelfx/tools/lib/fxlib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const outDir = path.join(root, 'raw-out');
fs.mkdirSync(outDir, { recursive: true });

const BEATS = [
  { id: 'moves/earth-stomp', mode: 'act', line: "In this town, anything that hits the ground belongs to Mister Buck." },
  { id: 'impacts/ground-slam', mode: 'act', line: 'Then a roof tile fell. Right in front of him.' },
  { id: 'spawn/poof', mode: 'frames', line: 'So I put an empty chest on the ground.' },
  { id: 'ui/confetti', mode: 'frames', line: 'By his own rule, it was his. He got nothing.' },
];

function probeDur(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' });
  return parseFloat((r.stdout || '0').trim()) || 0;
}

const segs = [];
for (let i = 0; i < BEATS.length; i++) {
  const beat = BEATS[i];
  const fx = await loadEffect(beat.id);
  const r = beat.mode === 'act' ? renderAct(fx, { fps: 30 }) : renderFrames(fx, { fps: 30 });
  const k = Math.max(2, Math.min(8, Math.floor(1080 / Math.max(r.w, r.h))));
  const segMp4 = path.join(outDir, `seg${i}.mp4`);
  if (!writeVideo(segMp4, r, k)) throw new Error(`writeVideo failed (ffmpeg missing?) for ${beat.id}`);
  const segDur = r.frames.length / r.fps;
  const voiceMp3 = path.join(outDir, `line${i}.mp3`);
  execFileSync('edge-tts', ['--voice', 'en-US-GuyNeural', '--rate', '+10%', '--text', beat.line, '--write-media', voiceMp3], { stdio: 'inherit' });
  const voiceDur = probeDur(voiceMp3);
  const total = Math.max(segDur, voiceDur) + 0.35;
  const pad = Math.max(0, total - segDur);
  const normMp4 = path.join(outDir, `norm${i}.mp4`);
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', segMp4,
    '-vf', `tpad=stop_mode=clone:stop_duration=${pad.toFixed(3)},scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=0x141019,fps=30,setsar=1`,
    '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', normMp4], { stdio: 'inherit' });
  const wrappedLines = beat.line.toUpperCase().split(/(.{1,26})(?=\s|$)/).filter(Boolean).map((t) => t.trim()).filter(Boolean);
  wrappedLines.forEach((ln, j) => fs.writeFileSync(path.join(outDir, `cap${i}_${j}.txt`), ln));
  beat.wrappedLines = wrappedLines;
  segs.push({ normMp4, voiceMp3, start: segs.reduce((a, s) => a + s.total, 0), total });
  console.log(`beat ${i}: ${beat.id} video=${segDur.toFixed(2)}s voice=${voiceDur.toFixed(2)}s -> slot ${total.toFixed(2)}s`);
}

const font = path.join(root, 'assets', 'Anton-Regular.ttf');
const args = ['-y', '-v', 'error'];
for (const s of segs) args.push('-i', s.normMp4);
for (const s of segs) args.push('-i', s.voiceMp3);
let fc = '';
segs.forEach((s, i) => { fc += `[${segs.length + i}:a]adelay=${Math.round(s.start * 1000)}|${Math.round(s.start * 1000)}[a${i}];`; });
fc += segs.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${segs.length}:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[a];`;
fc += segs.map((_, i) => `[${i}:v]`).join('') + `concat=n=${segs.length}:v=1:a=0[v0];`;
let prev = 'v0';
segs.forEach((s, i) => {
  BEATS[i].wrappedLines.forEach((_, j) => {
    const y = 0.80 + j * 0.036;
    fc += `[${prev}]drawtext=textfile=${path.join(outDir, `cap${i}_${j}.txt`)}:fontfile=${font}:fontsize=52:fontcolor=white:borderw=7:bordercolor=black:x=(w-text_w)/2:y=h*${y.toFixed(3)}:enable='between(t,${s.start.toFixed(2)},${(s.start + s.total).toFixed(2)})'[v${i}${j}];`;
    prev = `v${i}${j}`;
  });
});
fc = fc.slice(0, -1);
args.push('-filter_complex', fc, '-map', `[${prev}]`, '-map', '[a]', '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(outDir, 'pixelfx-story.mp4'));
execFileSync('ffmpeg', args, { stdio: 'inherit' });
console.log('WROTE', path.join(outDir, 'pixelfx-story.mp4'));
