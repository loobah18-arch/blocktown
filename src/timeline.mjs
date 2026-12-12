// Turns a story + measured narration into a flat, absolute timeline.
// Pure function: no I/O, so it can be unit tested.

const DEFAULT_TAIL = 0.32;
const DEFAULT_LEAD = 0.22;

export function chunkWords(words, maxWords = 3, maxChars = 17) {
  const chunks = [];
  let cur = [];
  let chars = 0;
  const flush = () => {
    if (cur.length) {
      chunks.push(cur);
      cur = [];
      chars = 0;
    }
  };
  for (const w of words) {
    const len = w.text.length;
    if (cur.length && (cur.length >= maxWords || chars + len > maxChars)) flush();
    cur.push(w);
    chars += len;
    // a full stop or a comma is where a caption is allowed to break
    if (w.hard || w.soft) flush();
  }
  flush();
  // a lone word on screen reads badly; fold it back into the chunk before it
  for (let i = chunks.length - 1; i > 0; i--) {
    if (chunks[i].length === 1) chunks[i - 1].push(...chunks.splice(i, 1)[0]);
  }
  return chunks;
}

function estimateWords(line, duration) {
  const raw = line.split(/\s+/).filter(Boolean);
  const step = duration / Math.max(1, raw.length);
  return raw.map((text, i) => ({ text, start: i * step, end: (i + 1) * step }));
}

export function buildTimeline(story, voices, { preview = false } = {}) {
  const fps = story.fps || 30;
  const size = story.size || {};
  const [width, height] = preview ? size.preview || [540, 960] : size.final || [1080, 1920];
  const lead = story.voice?.lead ?? DEFAULT_LEAD;
  const tail = story.voice?.tail ?? DEFAULT_TAIL;

  const pos = {};
  const yaw = {};
  for (const [name, at] of Object.entries(story.start || {})) pos[name] = at.slice();
  const propState = {};

  const shots = [];
  let clock = 0;

  story.shots.forEach((shot, index) => {
    const v = voices[index] || { duration: 2, words: [] };
    const duration = Math.max(1.1, lead + v.duration + tail);
    const start = clock;
    clock += duration;

    const tokens = (shot.line || '').match(/\S+/g) || [];
    const marks = tokens.map((t) => ({
      hard: /[.!?…]["')\]]*$/.test(t),
      soft: /[,;:]["')\]]*$/.test(t),
    }));
    const voiced = v.words && v.words.length ? v.words : estimateWords(shot.line || '', v.duration);
    // the speech service drops punctuation, so align it back on from the written line
    const aligned = marks.length === voiced.length;
    const words = voiced.map((w, i) => ({
      text: w.text.replace(/[.,!?;:"]+$/g, '').replace(/^["“]+/, ''),
      start: start + lead + w.start,
      end: start + lead + w.end,
      hard: aligned ? marks[i].hard : /[.!?…]$/.test(w.text.trim()),
      soft: aligned ? marks[i].soft : /[,;:]$/.test(w.text.trim()),
    }));

    const captions = chunkWords(words).map((chunk) => ({
      start: chunk[0].start,
      end: chunk[chunk.length - 1].end + 0.12,
      words: chunk.map((w) => ({ text: w.text, start: w.start, end: w.end })),
    }));
    // keep the caption up until the next one arrives, so nothing flickers
    captions.forEach((cap, i) => {
      if (i < captions.length - 1) cap.end = Math.max(cap.end, captions[i + 1].start - 0.02);
    });

    const cast = {};
    for (const [name, spec] of Object.entries(shot.cast || {})) {
      const prev = pos[name] || story.start?.[name] || [0, 0];
      const to = (spec.at || prev).slice();
      // people stand where the shot says; add `from` to walk them in
      const from = (spec.from || to).slice();
      const yawFrom = yaw[name] ?? deg(spec.yaw ?? 0);
      const yawTo = spec.yaw === undefined ? yawFrom : deg(spec.yaw);
      cast[name] = {
        from,
        to,
        yawFrom,
        yawTo,
        y0: spec.y0 ?? 0,
        anim: spec.anim,
        face: spec.face,
        jump: !!spec.jump,
      };
      pos[name] = to;
      yaw[name] = yawTo;
    }

    const props = {};
    for (const [name, spec] of Object.entries(shot.props || {})) {
      const prev = propState[name] || spec.from || spec.at || [0, 0, 0];
      props[name] = {
        from: (spec.from || prev).slice(),
        to: (spec.at || prev).slice(),
        show: spec.show !== false,
        fall: !!spec.fall,
        spin: spec.spin || 0,
        rot: spec.rot,
      };
      propState[name] = props[name].to;
    }

    shots.push({
      index,
      start,
      duration,
      end: clock,
      cav: undefined,
      cam: shot.cam || { type: 'medium' },
      cast,
      props,
      captions,
      line: shot.line || '',
    });
  });

  return {
    fps,
    width,
    height,
    lead,
    duration: clock,
    frames: Math.round(clock * fps),
    shots,
  };
}

function deg(d) {
  return (d * Math.PI) / 180;
}
