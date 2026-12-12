import { spawn } from 'node:child_process';

// Lay the narration lines at their exact timeline offsets, bed them under the
// music, and mux with the silent picture.
export function mixAudio({ timeline, voices, video, music, out }) {
  const input = ['-y', '-v', 'error', '-i', video];
  const uses = [];
  let idx = 1;
  timeline.shots.forEach((shot, i) => {
    const v = voices[i];
    if (!v || !v.mp3) return;
    input.push('-i', v.mp3);
    uses.push({ i, idx: idx++, at: shot.start + timeline.lead });
  });
  if (music) input.push('-i', music);

  const filters = [];
  const labels = [];
  for (const u of uses) {
    const ms = Math.round(u.at * 1000);
    filters.push(
      `[${u.idx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,adelay=${ms}|${ms}[v${u.i}]`
    );
    labels.push(`[v${u.i}]`);
  }
  if (music) {
    filters.push(`[${idx}:a]volume=0.8[m]`);
    labels.push('[m]');
  }

  if (!labels.length) {
    return run(['-y', '-v', 'error', '-i', video, '-c', 'copy', out]);
  }

  filters.push(
    `${labels.join('')}amix=inputs=${labels.length}:normalize=0:duration=longest,alimiter=limit=0.95,loudnorm=I=-14:TP=-1.5:LRA=11[aout]`
  );
  return run([
    ...input,
    '-filter_complex', filters.join(';'),
    '-map', '0:v', '-map', '[aout]',
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000',
    '-t', timeline.duration.toFixed(3),
    '-movflags', '+faststart',
    out,
  ]);
}

function run(args) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', args, { stdio: 'inherit' });
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`))));
  });
}
