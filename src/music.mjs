import fs from 'node:fs';

// Tiny warm pad bed so the voice is not sitting on dead silence.
// No samples, no licences: just three detuned sine voices per chord.
export function makeMusic(file, duration, { bpm = 76, level = 0.16 } = {}) {
  const sr = 44100;
  const n = Math.ceil(duration * sr);
  const out = new Float32Array(n * 2);
  const bar = (60 / bpm) * 4;

  const progression = [
    [146.83, 220.0, 293.66], // D
    [123.47, 185.0, 246.94], // Bm
    [98.0, 146.83, 196.0], // G
    [110.0, 164.81, 220.0], // A
  ];

  const partials = [
    [1.0, 0.5],
    [1.003, 0.4],
    [2.0, 0.12],
  ];

  for (let barIndex = 0; barIndex * bar < duration; barIndex++) {
    const chord = progression[barIndex % progression.length];
    const t0 = barIndex * bar;
    const len = Math.min(bar * 1.15, duration - t0);
    const start = Math.floor(t0 * sr);
    const count = Math.floor(len * sr);
    for (let i = 0; i < count; i++) {
      const t = i / sr;
      const attack = Math.min(1, t / 0.55);
      const release = Math.min(1, (len - t) / 0.9);
      const env = Math.pow(Math.max(0, Math.min(attack, release)), 1.6);
      let sample = 0;
      chord.forEach((f, ci) => {
        const amp = ci === 0 ? 0.5 : 0.32;
        partials.forEach(([mult, pAmp]) => {
          sample += Math.sin(2 * Math.PI * f * mult * t) * pAmp * amp;
        });
      });
      const idx = (start + i) * 2;
      if (idx + 1 >= out.length) break;
      const v = sample * env * level;
      out[idx] += v;
      out[idx + 1] += v;
    }
  }

  const pcm = Buffer.alloc(out.length * 2);
  for (let i = 0; i < out.length; i++) {
    const v = Math.max(-1, Math.min(1, out[i] * 0.7));
    pcm.writeInt16LE((v * 32767) | 0, i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(2, 22);
  header.writeUInt32LE(sr, 24);
  header.writeUInt32LE(sr * 4, 28);
  header.writeUInt16LE(4, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(file, Buffer.concat([header, pcm]));
  return file;
}
