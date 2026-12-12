import test from 'node:test';
import assert from 'node:assert/strict';
import { generateStory } from '../src/storygen.mjs';
import { buildTimeline } from '../src/timeline.mjs';

const lines = (story) => story.shots.map((s) => s.line).join(' ');

test('the same seed invents the same story', () => {
  assert.deepEqual(generateStory(1234), generateStory(1234));
});

test('a different run gets a different story', () => {
  const a = generateStory(11);
  const b = generateStory(12);
  assert.notEqual(a.title + lines(a), b.title + lines(b));
});

test('invented stories are complete and readable', () => {
  for (const seed of [1, 2, 3, 99, 4242, 777777]) {
    const story = generateStory(seed);
    assert.ok(story.title.length > 4);
    assert.ok(story.shots.length >= 9);
    for (const shot of story.shots) {
      assert.ok(shot.line.trim().length > 0);
      assert.doesNotMatch(shot.line, /[{}]/);
      assert.ok(shot.line.split(/\s+/).length <= 12);
      assert.ok(shot.cam && shot.cam.type);
      for (const [name, spec] of Object.entries(shot.cast || {})) {
        assert.ok(story.cast[name], `${name} is in the cast list`);
        assert.ok(Array.isArray(spec.at), `${name} has a position`);
      }
      for (const [name, spec] of Object.entries(shot.props || {})) {
        assert.ok(['tile', 'chest', 'ball'].includes(name));
        assert.ok(Array.isArray(spec.from) && Array.isArray(spec.at), `${name} moves from a to b`);
      }
    }
    // every acting shot must frame someone the story actually has
    for (const shot of story.shots) {
      const framed = shot.cam.a || shot.cam.b;
      if (framed) assert.ok(story.cast[framed], `${framed} exists`);
    }
  }
});

test('an invented story turns into a playable timeline', () => {
  const story = generateStory(2026);
  const voices = story.shots.map((shot) => ({
    mp3: 'voice.mp3',
    duration: 0.32 * shot.line.split(/\s+/).length + 0.4,
    words: [],
  }));
  const timeline = buildTimeline(story, voices);
  assert.ok(timeline.duration > 12);
  assert.equal(timeline.shots.length >= story.shots.length, true);
  for (const shot of timeline.shots) assert.ok(shot.duration > 0.2);
});
