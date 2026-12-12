import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTimeline, chunkWords } from '../src/timeline.mjs';

const story = {
  title: 't',
  fps: 30,
  size: { final: [1080, 1920], preview: [540, 960] },
  voice: { lead: 0.2, tail: 0.3 },
  start: { a: [0, 0], b: [2, 0] },
  shots: [
    { line: 'one two three', cast: { a: { at: [1, 1], yaw: 90 } } },
    { line: 'four five', cast: { b: { at: [3, 1] } }, props: { box: { at: [1, 2, 3] } } },
    { line: 'six', cast: { a: { at: [4, 4], y0: 2 } } },
  ],
};

const voices = [
  { duration: 2.0, words: [{ text: 'one', start: 0, end: 0.4 }, { text: 'two', start: 0.5, end: 0.9 }, { text: 'three', start: 1.0, end: 1.5 }] },
  { duration: 1.6, words: [{ text: 'four', start: 0, end: 0.4 }, { text: 'five', start: 0.5, end: 1.1 }] },
  { duration: 1.0, words: [] },
];

test('shot durations come from voice length plus lead and tail', () => {
  const tl = buildTimeline(story, voices);
  assert.equal(tl.shots[0].duration, 2.5);
  assert.equal(tl.shots[1].duration, 2.1);
  assert.equal(tl.shots[0].start, 0);
  assert.equal(tl.shots[1].start, 2.5);
  assert.ok(Math.abs(tl.duration - 2.5 - 2.1 - 1.5) < 1e-9);
  assert.equal(tl.frames, Math.round(tl.duration * 30));
});

test('short lines still get a minimum readable duration and fall back to estimated words', () => {
  const tl = buildTimeline(story, voices);
  assert.equal(tl.shots[2].duration, 1.5);
  assert.equal(tl.shots[2].captions.length, 1);
  assert.equal(tl.shots[2].captions[0].words[0].text, 'six');
});

test('cast stands where the shot puts them, and walks only when given a from', () => {
  const tl = buildTimeline(story, voices);
  const s0 = tl.shots[0].cast.a;
  assert.deepEqual(s0.from, [1, 1]);
  assert.deepEqual(s0.to, [1, 1]);
  const s2 = tl.shots[2].cast.a;
  assert.deepEqual(s2.from, [4, 4]);
  assert.equal(s2.y0, 2);
  assert.deepEqual(tl.shots[1].cast.b.from, [3, 1]);

  const walking = buildTimeline(
    { ...story, shots: [{ line: 'hi', cast: { a: { from: [0, 0], at: [2, 0] } } }] },
    [{ duration: 1, words: [] }]
  );
  assert.deepEqual(walking.shots[0].cast.a.from, [0, 0]);
  assert.deepEqual(walking.shots[0].cast.a.to, [2, 0]);
});

test('captions break at the end of a sentence, not in the middle of a phrase', () => {
  const w = (text, t, extra = {}) => ({ text, start: t, end: t + 0.3, ...extra });
  const words = [
    w('Every', 0), w('coin', 0.3, { hard: true }),
    w('Every', 0.6), w('ball', 0.9, { hard: true }),
    w('Every', 1.2), w('shoe', 1.5, { hard: true }),
  ];
  assert.deepEqual(
    chunkWords(words).map((c) => c.map((x) => x.text).join(' ')),
    ['Every coin', 'Every ball', 'Every shoe']
  );
});

test('a one word tail is folded back so no caption is a single word', () => {
  const words = "But Neo didn't run".split(' ').map((text, i) => ({ text, start: i, end: i + 0.5, hard: i === 3 }));
  const chunks = chunkWords(words).map((c) => c.map((x) => x.text).join(' '));
  assert.deepEqual(chunks, ["But Neo didn't run"]);
});

test('written punctuation decides caption breaks even when the voice drops it', () => {
  const one = {
    ...story,
    shots: [{ line: 'Every coin. Every ball. Every shoe.', cast: {} }],
  };
  const voice = [{
    duration: 2,
    words: ['Every', 'coin', 'Every', 'ball', 'Every', 'shoe'].map((text, i) => ({
      text, start: i * 0.3, end: i * 0.3 + 0.25,
    })),
  }];
  const tl = buildTimeline(one, voice);
  assert.deepEqual(
    tl.shots[0].captions.map((c) => c.words.map((w) => w.text).join(' ')),
    ['Every coin', 'Every ball', 'Every shoe']
  );
});

test('captions are timed on the narration and sit inside the shot', () => {
  const tl = buildTimeline(story, voices);
  const caps = tl.shots[0].captions;
  assert.equal(caps[0].start, 0.2);
  assert.ok(caps[0].end <= 2.5);
  assert.equal(caps[0].words[0].text, 'one');
});

test('chunking keeps captions short', () => {
  const words = 'a bb ccc dddd eeeee ffffff'.split(' ').map((text) => ({ text }));
  const chunks = chunkWords(words, 3, 17);
  for (const c of chunks) assert.ok(c.length <= 3, `chunk too long: ${c.length}`);
  assert.equal(chunks.flat().length, words.length);
});

test('preview renders at the smaller size', () => {
  const tl = buildTimeline(story, voices, { preview: true });
  assert.deepEqual([tl.width, tl.height], [540, 960]);
});
