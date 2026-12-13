// Composite PixelFX effects INTO the blocktown three.js story footage:
//   ground-slam dust where the tile lands, poof where the chest appears,
//   confetti at the twist. Effect frames come from PixelFX's own renderFrames
//   (transparent "clear" layer); beat times are parsed from the build log.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { canvas, loadEffect, renderFrames } from '../../vendor/pixelfx/tools/lib/fxlib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const outDir = path.join(root, 'raw-out');
fs.mkdirSync(outDir, { recursive: true });

const FX = [
  { id: 'impacts/ground-slam', key: 'slam', scale: 360, x: 90, y: 300 },
  { id: 'spawn/poof', key: 'poof', scale: 240, x: 190, y: 360 },
  { id: 'ui/confetti', key: 'confetti', scale: 320, x: 110, y: 280 },
];
const fxInfo = {};
for (const f of FX) {
  const fx = await loadEffect(f.id);
  const r = renderFrames(fx, { fps: 30, bg: 'none', seed: 7 });
  const dir = path.join(outDir, 'fx', f.key);
  fs.mkdirSync(dir, { recursive: true });
  r.frames.forEach((fr, i) => {
    const c = canvas(r.w, r.h, [0, 0, 0, 0]);
    c.paste(fr.clear, r.w, r.h, 0, 0);
    fs.writeFileSync(path.join(dir, `f_${String(i).padStart(4, '0')}.png`), c.png());
  });
  fxInfo[f.key] = { dur: r.frames.length / r.fps, ...f };
  console.log(f.key, r.frames.length, 'frames', (r.frames.length / r.fps).toFixed(2) + 's');
}

// beat times from the blocktown build log (workflow redirects it to build.log)
function parseTimes() {
  const fallback = { slam: 19.4, poof: 30.9, confetti: 33.6 };
  try {
    const text = fs.readFileSync(path.join(root, 'build.log'), 'utf8');
    const shots = [];
    for (const line of text.split('\n')) {
      const m = line.match(/(\d+\.\d+)s \+([\d.]+)s\s+(\w+)\s+(.*)/);
      if (m) shots.push({ start: parseFloat(m[1]), dur: parseFloat(m[2]), cap: m[4].toLowerCase() });
    }
    const find = (re) => shots.find((s) => re.test(s.cap));
    const tile = find(/fell|down it came|it fell/);
    const chest = find(/chest on the ground|set a chest|put an empty chest/);
    const twist = find(/own rule|ground made it his/);
    console.log('parsed shots:', shots.length, { tile, chest, twist });
    return {
      slam: tile ? tile.start + tile.dur * 0.72 : fallback.slam,
      poof: chest ? chest.start : fallback.poof,
      confetti: twist ? Math.max(0, twist.start - 0.2) : fallback.confetti,
    };
  } catch (e) {
    console.log('times fallback:', e.message);
    return fallback;
  }
}
const T = parseTimes();
console.log('overlay times:', T);

// story preview mp4 from the blocktown build (out/*.mp4)
const story = fs.readdirSync(path.join(root, 'out')).filter((f) => f.endsWith('.mp4'))[0];
if (!story) throw new Error('no story mp4 in out/');
const storyPath = path.join(root, 'out', story);
console.log('story:', storyPath);

const inputs = [storyPath];
const filters = [];
FX.forEach((f, i) => {
  inputs.push(path.join(outDir, 'fx', f.key, 'f_%04d.png'));
  filters.push(`[${i + 1}:v]scale=${f.scale}:-1,format=rgba,setpts=PTS-STARTPTS+${T[f.key]}/TB[fx${i}]`);
});
let prev = '[0:v]';
FX.forEach((f, i) => {
  const t0 = T[f.key];
  const t1 = t0 + fxInfo[f.key].dur;
  filters.push(`${prev}[fx${i}]overlay=x=${f.x}:y=${f.y}:enable='between(t,${t0.toFixed(2)},${t1.toFixed(2)})'[v${i}]`);
  prev = `[v${i}]`;
});
const out = path.join(outDir, 'pixelfx-story2.mp4');
const args = ['-y', '-v', 'error'];
for (const inp of inputs) {
  if (inp.endsWith('.png')) args.push('-framerate', '30', '-i', inp);
  else args.push('-i', inp);
}
args.push('-filter_complex', filters.join(';'), '-map', prev, '-map', '0:a', '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', out);
const res = spawnSync('ffmpeg', args, { stdio: 'inherit' });
if (res.status !== 0) throw new Error(`ffmpeg composite failed (${res.status})`);
console.log('WROTE', out);
