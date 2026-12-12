import fs from 'node:fs';
import { buildTimeline } from './src/timeline.mjs';
import { computeCamera } from './src/engine/camera.js';
import { synthesize } from './src/voice.mjs';

const story = JSON.parse(fs.readFileSync('story/pilot.json', 'utf8'));
const voices = await synthesize(story, './work/the-golden-box/voice');
const tl0 = buildTimeline(story, voices);
console.log(tl0.shots.map(s => `${s.index} ${s.start.toFixed(2)}+${s.duration.toFixed(2)} ${s.cam.type}`).join('\n'));
const t = Number(process.argv[2] || 7.9);
const shot = [...tl0.shots].reverse().find((s) => t >= s.start);
const k = Math.min(1, (t - shot.start) / shot.duration);
const e = k * k * (3 - 2 * k);
const actors = {};
for (const [name, s] of Object.entries(shot.cast)) {
  const x = s.from[0] + (s.to[0] - s.from[0]) * e;
  const z = s.from[1] + (s.to[1] - s.from[1]) * e;
  actors[name] = { x, z, y0: s.y0 || 0, h: 1, yaw: s.yawFrom + (s.yawTo - s.yawFrom) * e };
}
const cam = computeCamera(shot.cam, actors, k, t);
console.log('shot', shot.index, 'k', k.toFixed(2), 'type', shot.cam.type);
console.log('actors', JSON.stringify(actors));
console.log('cam pos', cam.pos.map((v) => v.toFixed(2)), 'target', cam.target.map((v) => v.toFixed(2)), 'fov', cam.fov);
const pitch = Math.atan2(cam.target[1] - cam.pos[1], Math.hypot(cam.target[0] - cam.pos[0], cam.target[2] - cam.pos[2])) * 180 / Math.PI;
console.log('pitch up', pitch.toFixed(1), 'deg');
