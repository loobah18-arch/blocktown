// PROTOTYPE branch (proto/canvas2d): the same blocktown timeline/voice/
// caption pipeline drawn in pure 2D canvas (flat-shaded boxes projected by
// hand, painter's algorithm). No WebGL at all — the fastest possible render,
// at the cost of true 3D depth cues. Characters are billboarded front-facing
// sprites built from the same proportions and animation formulas as the
// three.js engine.
import { computeCamera } from './camera.js';

const S = {};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const TAU = Math.PI * 2;
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const lerpAngle = (a, b, t) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return a + d * t;
};
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return `rgb(${r},${g},${b})`;
}

// ---- tiny perspective projector (camera pos/target/fov from camera.js) ----
function makeProjector(camPos, camTarget, fovDeg, W, H) {
  let fx = camTarget[0] - camPos[0], fy = camTarget[1] - camPos[1], fz = camTarget[2] - camPos[2];
  const fl = Math.hypot(fx, fy, fz) || 1;
  fx /= fl; fy /= fl; fz /= fl;
  // right = normalize(cross(forward, worldUp)) = (-fz, 0, fx)
  let rx = -fz;
  let ry = fz * 0 - fx * 0;
  let rz = fx * 1 - fy * 0;
  const rl = Math.hypot(rx, ry, rz) || 1;
  rx /= rl; ry /= rl; rz /= rl;
  if (rl < 1e-6) { rx = 1; ry = 0; rz = 0; }
  // up = cross(right, forward)
  const ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx;
  const focal = (H / 2) / Math.tan((fovDeg * Math.PI / 180) / 2);
  const toCam = (x, y, z) => {
    const dx = x - camPos[0], dy = y - camPos[1], dz = z - camPos[2];
    return [dx * rx + dy * ry + dz * rz, dx * ux + dy * uy + dz * uz, dx * fx + dy * fy + dz * fz];
  };
  return {
    toCam,
    pCam(cx, cy, cz) {
      if (cz <= 0.05) return null;
      return { x: W / 2 + (cx / cz) * focal, y: H / 2 - (cy / cz) * focal, s: focal / cz, z: cz };
    },
    p(x, y, z) {
      const [cx, cy, cz] = toCam(x, y, z);
      return this.pCam(cx, cy, cz);
    },
  };
}

function drawBox(ctx, P, cx, cy, cz, w, h, d, rotY, colors) {
  // 8 corners, faces: front(+z local), top, right(+x local) — the three a plaza camera sees
  const c = Math.cos(rotY || 0), s = Math.sin(rotY || 0);
  const corn = (lx, ly, lz) => [cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c];
  const hw = w / 2, hh = h / 2, hd = d / 2;
  const pts = {
    flb: corn(-hw, -hh, hd), frb: corn(hw, -hh, hd), frt: corn(hw, hh, hd), flt: corn(-hw, hh, hd),
    blb: corn(-hw, -hh, -hd), brb: corn(hw, -hh, -hd), brt: corn(hw, hh, -hd), blt: corn(-hw, hh, -hd),
  };
  const proj = {};
  for (const [k, v] of Object.entries(pts)) proj[k] = P.p(v[0], v[1], v[2]);
  const faces = [
    ['front', ['flb', 'frb', 'frt', 'flt'], colors.front || colors.main],
    ['top', ['flt', 'frt', 'brt', 'blt'], colors.top || shade(colors.main, 1.18)],
    ['right', ['frb', 'brb', 'brt', 'frt'], colors.side || shade(colors.main, 0.82)],
    ['left', ['blb', 'flb', 'flt', 'blt'], colors.side || shade(colors.main, 0.9)],
  ];
  let depth = 0;
  for (const [, keys] of faces) for (const k of keys) if (proj[k]) depth += proj[k].z;
  for (const [kind, keys, col] of faces) {
    if (!keys.every((k) => proj[k])) continue;
    ctx.fillStyle = col;
    ctx.beginPath();
    keys.forEach((k, i) => (i ? ctx.lineTo(proj[k].x, proj[k].y) : ctx.moveTo(proj[k].x, proj[k].y)));
    ctx.closePath();
    ctx.fill();
  }
  return depth / 12;
}

function polyClipped(ctx, P, points3d, col) {
  let verts = points3d.map((v) => P.toCam(v[0], v[1], v[2]));
  const clip = (verts, inside, intersect) => {
    const out = [];
    for (let i = 0; i < verts.length; i++) {
      const cur = verts[i], prev = verts[(i + verts.length - 1) % verts.length];
      const curIn = inside(cur), prevIn = inside(prev);
      if (curIn) {
        if (!prevIn) out.push(intersect(prev, cur));
        out.push(cur);
      } else if (prevIn) out.push(intersect(prev, cur));
    }
    return out;
  };
  const at = (a, b) => {
    const t = (0.6 - a[2]) / (b[2] - a[2] || 1e-9);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0.6];
  };
  verts = clip(verts, (v) => v[2] >= 0.6, at);
  if (verts.length < 3) return;
  ctx.fillStyle = col;
  ctx.beginPath();
  verts.forEach((v, i) => {
    const q = P.pCam(v[0], v[1], v[2]);
    if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y);
  });
  ctx.closePath();
  ctx.fill();
}

function poly(ctx, P, points2d3d, col) {
  const ps = points2d3d.map((v) => P.p(v[0], v[1], v[2]));
  if (ps.some((q) => !q)) return;
  ctx.fillStyle = col;
  ctx.beginPath();
  ps.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
  ctx.closePath();
  ctx.fill();
}

const PASTEL = ['#ffe0a8', '#bfe4bb', '#ffccb3', '#d6c9f0', '#f5f1e2', '#b9e0f0', '#ffd2dd'];
const ROOFS = ['#b9503a', '#7f4530', '#3a6280', '#6d5280', '#a84a35'];
const HOUSES = [
  [-14.5, -2.5, 9, 7.2, 9, 0, 0.16], [16, -1.5, 8.5, 6.4, 9, 3, -0.12],
  [-19, -21, 9, 6.4, 8, 0, 0], [-9, -22, 8, 5.6, 7, 1, 0], [0.5, -23, 8.5, 7, 7.5, 2, 0],
  [10, -21.5, 9, 5.8, 8, 3, 0], [20, -20, 8, 5.2, 7, 4, 0],
  [7.8, -1, 6, 3.55, 6, -1, 0],
];
const TREES = [[-8.5, -6.5, 1.05], [8.5, -6.8, 1.0], [-19, 3, 1.15], [17.5, 3.5, 1.1], [-4.5, 6.8, 0.9]];

function drawCharacter(ctx, P, a, t, mode, phase, talking) {
  const feet = P.p(a.x, a.y0, a.z);
  if (!feet) return;
  const u = feet.s; // pixels per metre
  const sc = (a.h || 2.9) / 2.9;
  const p = phase + t;
  let swing = 0, armSwing = 0, bounce = 0, lean = 0, armLift = [0, 0], armOut = [0, 0];
  if (mode === 'walk') { const sn = Math.sin(p * 6.4); swing = sn * 0.62; armSwing = Math.sin(p * 6.4 - 0.7) * 0.45; bounce = Math.abs(sn) * 0.035; }
  else if (mode === 'run') { const sn = Math.sin(p * 10); swing = sn * 0.9; armSwing = Math.sin(p * 10 - 0.8) * 0.85; bounce = Math.abs(sn) * 0.07; lean = 0.14; }
  else if (mode === 'jump') { swing = -0.5; armLift = [-0.9, -0.9]; }
  else if (mode === 'point') { armLift = [0, -1.55 + Math.sin(p * 3.2) * 0.07]; armOut = [0, 0.25]; armSwing = Math.sin(p * 1.2) * 0.05; }
  else if (mode === 'shrug') { armOut = [-0.55, 0.55]; armLift = [-0.35, -0.35]; }
  else if (mode === 'cheer') {
    armLift = [-2.5 + Math.sin(p * 7) * 0.3, -2.5 + Math.sin(p * 7 + 1.4) * 0.3];
    bounce = Math.abs(Math.sin(p * 7)) * 0.06;
  } else if (mode === 'cower') { lean = 0.22; armLift = [-2.1, -2.1]; swing = 0.15; }
  else { bounce = Math.sin(p * 1.6) * 0.008; armSwing = Math.sin(p * 1.2) * 0.05; }
  if (talking) bounce += Math.sin(p * 9) * 0.012;

  const def = a.def;
  const baseY = feet.y - bounce * u;
  // blob shadow
  ctx.fillStyle = 'rgba(30,25,20,0.28)';
  ctx.beginPath();
  ctx.ellipse(feet.x, feet.y + 0.03 * u, 0.55 * u * sc, 0.16 * u * sc, 0, 0, TAU);
  ctx.fill();

  const legW = 0.32 * u * sc, legH = 0.8 * u * sc;
  const hipY = baseY - 0.8 * u * sc;
  ctx.save();
  ctx.translate(feet.x, baseY);
  ctx.rotate(lean * 0.5);
  // legs (swing shifts them fore/aft on screen as a sideways stride offset)
  for (const side of [-1, 1]) {
    const off = (side < 0 ? swing : -swing) * 0.16 * u * sc;
    ctx.fillStyle = def.pants || '#2b2f3a';
    ctx.fillRect(side * 0.19 * u * sc - legW / 2 + off, -legH, legW, legH);
    ctx.fillStyle = '#22242b';
    ctx.fillRect(side * 0.19 * u * sc - legW / 2 + off, -0.14 * u * sc, legW * 1.06, 0.14 * u * sc);
  }
  // torso
  const torsoW = 0.92 * u * sc, torsoH = 0.95 * u * sc;
  ctx.fillStyle = def.shirt || '#3a6ea5';
  ctx.beginPath();
  ctx.roundRect(-torsoW / 2, hipY - baseY - torsoH, torsoW, torsoH, 0.08 * u * sc);
  ctx.fill();
  if (def.jacket) {
    ctx.fillStyle = def.jacket;
    ctx.fillRect(-torsoW / 2, hipY - baseY - torsoH, 0.2 * u * sc, torsoH);
    ctx.fillRect(torsoW / 2 - 0.2 * u * sc, hipY - baseY - torsoH, 0.2 * u * sc, torsoH);
  }
  if (def.undershirt) {
    ctx.fillStyle = def.undershirt;
    ctx.fillRect(-0.15 * u * sc, hipY - baseY - torsoH, 0.3 * u * sc, torsoH * 0.9);
  }
  // arms: shoulder pivots, screen-plane rotation from the same angles as 3D
  for (const side of [-1, 1]) {
    const sx = side * 0.58 * u * sc, sy = hipY - baseY - 0.09 * u * sc;
    const ang = (side < 0 ? armSwing + armLift[0] : -armSwing + armLift[1]) * 0.55 + (side < 0 ? -1 : 1) * Math.abs(armOut[side < 0 ? 0 : 1]) * 0.4;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ang * (side < 0 ? -1 : 1) * -1);
    ctx.fillStyle = def.shirt || '#3a6ea5';
    ctx.fillRect(-0.13 * u * sc, 0, 0.26 * u * sc, 0.5 * u * sc);
    ctx.fillStyle = def.skin || '#f3c9a4';
    ctx.fillRect(-0.12 * u * sc, 0.5 * u * sc, 0.24 * u * sc, 0.42 * u * sc);
    ctx.restore();
  }
  // head
  const headW = 0.66 * u * sc;
  const headX = -headW / 2, headY = hipY - baseY - torsoH - headW + 0.12 * u * sc;
  ctx.fillStyle = def.skin || '#f3c9a4';
  ctx.beginPath();
  ctx.roundRect(headX, headY, headW, headW, 0.12 * u * sc);
  ctx.fill();
  drawFace2D(ctx, headX, headY, headW, a.faceState, talking ? Math.floor(p * 9) % 3 : 0, t, a.blinkSeed);
  // hair / hat silhouettes
  const hc = def.hair || '#3b2a1e';
  ctx.fillStyle = hc;
  const style = def.hairStyle || 'bob';
  if (style === 'cap') {
    ctx.fillRect(headX - 0.03 * u * sc, headY - 0.02 * u * sc, headW + 0.06 * u * sc, 0.2 * u * sc);
    ctx.fillRect(headX, headY + 0.16 * u * sc, headW, 0.07 * u * sc);
  } else if (style === 'tophat') {
    ctx.fillRect(headX + headW * 0.18, headY - 0.52 * u * sc, headW * 0.64, 0.5 * u * sc);
    ctx.fillRect(headX - headW * 0.16, headY - 0.05 * u * sc, headW * 1.32, 0.07 * u * sc);
    ctx.fillStyle = '#c9a227';
    ctx.fillRect(headX + headW * 0.18, headY - 0.14 * u * sc, headW * 0.64, 0.09 * u * sc);
  } else if (style === 'spiky') {
    ctx.fillRect(headX, headY - 0.04 * u * sc, headW, 0.16 * u * sc);
    ctx.fillStyle = hc;
    for (let i = 0; i < 5; i++) {
      const bx = headX + (i / 4) * headW * 0.85;
      ctx.beginPath();
      ctx.moveTo(bx, headY);
      ctx.lineTo(bx + 0.09 * u * sc, headY - 0.24 * u * sc);
      ctx.lineTo(bx + 0.18 * u * sc, headY);
      ctx.fill();
    }
  } else if (style === 'bun') {
    ctx.fillRect(headX, headY - 0.03 * u * sc, headW, 0.16 * u * sc);
    ctx.beginPath(); ctx.arc(headX + headW / 2, headY - 0.1 * u * sc, 0.17 * u * sc, 0, TAU); ctx.fill();
  } else if (style === 'mohawk') {
    for (let i = 0; i < 5; i++) ctx.fillRect(headX + headW * (0.42 + (i - 2) * 0.04), headY - 0.26 * u * sc + Math.abs(i - 2) * 0.03 * u * sc, 0.1 * u * sc, 0.28 * u * sc);
  } else if (style === 'hood') {
    ctx.fillRect(headX - 0.05 * u * sc, headY - 0.05 * u * sc, headW + 0.1 * u * sc, 0.12 * u * sc);
    ctx.fillRect(headX - 0.05 * u * sc, headY, 0.09 * u * sc, headW * 0.8);
    ctx.fillRect(headX + headW - 0.04 * u * sc, headY, 0.09 * u * sc, headW * 0.8);
  } else {
    ctx.fillRect(headX, headY - 0.03 * u * sc, headW, 0.14 * u * sc);
    ctx.fillRect(headX, headY, 0.07 * u * sc, headW * 0.55);
    ctx.fillRect(headX + headW - 0.07 * u * sc, headY, 0.07 * u * sc, headW * 0.55);
  }
  if (def.accessory === 'glasses' || def.accessory === 'monocle') {
    ctx.strokeStyle = '#2a2a33';
    ctx.lineWidth = Math.max(2, 0.03 * u * sc);
    const ey = headY + headW * 0.42;
    const ring = (cx) => { ctx.beginPath(); ctx.arc(cx, ey, headW * 0.17, 0, TAU); ctx.stroke(); };
    if (def.accessory === 'glasses') { ring(headX + headW * 0.3); ring(headX + headW * 0.7); }
    else ring(headX + headW * 0.68);
  }
  ctx.restore();
  return feet.z;
}

function drawFace2D(ctx, x, y, w, expr, talkFrame, t, blinkSeed) {
  const u = w / 0.66;
  const blink = ((t + blinkSeed) % 3.1) > 2.98;
  ctx.fillStyle = '#241a12';
  ctx.strokeStyle = '#241a12';
  ctx.lineCap = 'round';
  const eyeY = y + w * 0.45;
  if (blink) {
    ctx.lineWidth = Math.max(2, 0.035 * u);
    for (const ex of [0.32, 0.68]) {
      ctx.beginPath(); ctx.moveTo(x + w * (ex - 0.07), eyeY); ctx.lineTo(x + w * (ex + 0.07), eyeY); ctx.stroke();
    }
  } else {
    for (const ex of [0.32, 0.68]) {
      ctx.beginPath(); ctx.ellipse(x + w * ex, eyeY, w * 0.065, w * 0.085, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x + w * ex - w * 0.02, eyeY - w * 0.03, w * 0.02, 0, TAU); ctx.fill();
      ctx.fillStyle = '#241a12';
    }
  }
  ctx.lineWidth = Math.max(2, 0.045 * u);
  if (expr === 'angry') {
    ctx.beginPath(); ctx.moveTo(x + w * 0.22, y + w * 0.3); ctx.lineTo(x + w * 0.42, y + w * 0.36); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + w * 0.78, y + w * 0.3); ctx.lineTo(x + w * 0.58, y + w * 0.36); ctx.stroke();
  } else if (expr === 'smug') {
    ctx.beginPath(); ctx.moveTo(x + w * 0.22, y + w * 0.36); ctx.lineTo(x + w * 0.42, y + w * 0.33); ctx.stroke();
  }
  const my = y + w * 0.72;
  if (talkFrame > 0) {
    const hh = w * (0.05 + talkFrame * 0.055);
    ctx.beginPath(); ctx.ellipse(x + w / 2, my, w * 0.11, hh, 0, 0, TAU); ctx.fill();
    return;
  }
  ctx.lineWidth = Math.max(2, 0.05 * u);
  switch (expr) {
    case 'angry': ctx.beginPath(); ctx.arc(x + w / 2, my + w * 0.06, w * 0.13, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); break;
    case 'shock': ctx.beginPath(); ctx.ellipse(x + w / 2, my, w * 0.08, w * 0.1, 0, 0, TAU); ctx.fill(); break;
    case 'grin':
      ctx.beginPath(); ctx.moveTo(x + w * 0.34, my - w * 0.04);
      ctx.quadraticCurveTo(x + w / 2, my + w * 0.22, x + w * 0.66, my - w * 0.04);
      ctx.quadraticCurveTo(x + w / 2, my + w * 0.08, x + w * 0.34, my - w * 0.04); ctx.fill(); break;
    case 'flat': ctx.beginPath(); ctx.moveTo(x + w * 0.39, my); ctx.lineTo(x + w * 0.61, my); ctx.stroke(); break;
    case 'smug':
      ctx.beginPath(); ctx.moveTo(x + w * 0.38, my);
      ctx.quadraticCurveTo(x + w * 0.52, my + w * 0.1, x + w * 0.64, my - w * 0.04); ctx.stroke(); break;
    default: ctx.beginPath(); ctx.arc(x + w / 2, my - w * 0.04, w * 0.16, Math.PI * 0.18, Math.PI * 0.82); ctx.stroke();
  }
}

function shotAt(t) {
  const shots = S.tl.shots;
  for (let i = shots.length - 1; i >= 0; i--) if (t >= shots[i].start) return shots[i];
  return shots[0];
}
const shotK = (shot, t) => clamp((t - shot.start) / shot.duration, 0, 1);
function captionAt(shot, t) {
  for (let i = (shot.captions || []).length - 1; i >= 0; i--) {
    if (t >= shot.captions[i].start) return t <= shot.captions[i].end ? shot.captions[i] : null;
  }
  return null;
}
const lerpAngle2 = lerpAngle;

window.studio = {
  async init({ story, timeline }) {
    S.story = story;
    S.tl = timeline;
    S.W = timeline.width;
    S.H = timeline.height;
    S.actors = {};
    for (const [name, def] of Object.entries(story.cast || {})) {
      let ph = 0;
      for (const ch of name) ph = (ph * 31 + ch.charCodeAt(0)) % 997;
      S.actors[name] = {
        def, x: 0, z: 0, y0: 0, yaw: 0, h: 2.9 * (def.height || 1),
        faceState: def.face || 'smile', phaseOff: (ph % 100) / 10, blinkSeed: (ph % 200) / 100,
      };
    }
    S.rng = mulberry32(story.seed || 7);
    S.clouds = Array.from({ length: 9 }, () => ({
      x: -50 + S.rng() * 100, y: 17 + S.rng() * 10, z: -48 + S.rng() * 24, sp: 0.25 + S.rng() * 0.3, s: 1.6 + S.rng() * 1.4,
    }));
    try {
      const face = new FontFace('Anton', 'url(/assets/Anton-Regular.ttf)');
      await face.load();
      document.fonts.add(face);
    } catch (e) { /* Impact fallback */ }
    const c = document.createElement('canvas');
    c.width = S.W; c.height = S.H;
    S.canvas = c;
    S.ctx = c.getContext('2d');
    this.frame(0);
    return true;
  },

  frame(t) {
    const { ctx, W, H } = S;
    const shot = shotAt(t);
    const k = shotK(shot, t);
    const e = smooth(k);

    // --- staging (positions/anims per actor for this instant) ---
    const cap = captionAt(shot, t);
    const names = Object.keys(shot.cast || {});
    const speaker = names.includes(shot.cam?.a) ? shot.cam.a : names[0];
    const speaking = !!cap && cap.words.some((w) => t >= w.start - 0.05 && t <= w.end + 0.08);
    const staged = [];
    for (const a of Object.values(S.actors)) a.visible = false;
    for (const [name, sp] of Object.entries(shot.cast || {})) {
      const a = S.actors[name];
      if (!a) continue;
      a.visible = true;
      a.x = lerp(sp.from[0], sp.to[0], e);
      a.z = lerp(sp.from[1], sp.to[1], e);
      const dist = Math.hypot(sp.to[0] - sp.from[0], sp.to[1] - sp.from[1]);
      a.y0 = (sp.y0 || 0) + (sp.jump ? Math.sin(k * Math.PI) * 0.85 : 0);
      a.yaw = lerpAngle2(sp.yawFrom, sp.yawTo, e);
      if (sp.face) a.faceState = sp.face;
      let mode = sp.anim || (dist > 0.15 ? 'walk' : 'idle');
      if (sp.anim === 'auto') mode = dist > 0.15 ? 'walk' : 'idle';
      staged.push({ a, mode, phase: dist > 0.15 ? e * dist * 1.9 : a.phaseOff, talking: speaking && name === speaker });
    }
    const snap = {};
    for (const [name, a] of Object.entries(S.actors)) if (a.visible) snap[name] = a;
    const cam = computeCamera(shot.cam, snap, k, t);
    const P = makeProjector(cam.pos, cam.target, cam.fov, W, H);
    if (cam.shake) { /* handled by camera drift terms in computeCamera */ }

    // --- sky ---
    const dusk = S.story.env?.lighting === 'dusk';
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    if (dusk) {
      sky.addColorStop(0, '#6673b8'); sky.addColorStop(0.55, '#c97e7a'); sky.addColorStop(0.8, '#f2a56b'); sky.addColorStop(1, '#ffd9a3');
    } else {
      sky.addColorStop(0, '#3aa3e8'); sky.addColorStop(0.55, '#8fd0f5'); sky.addColorStop(1, '#e6f4fb');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const drawables = [];
    const pushD = (zOrder, fn) => drawables.push([zOrder, fn]);

    // clouds
    for (const c of S.clouds) {
      const cx = ((((c.x + t * c.sp + 50) % 100) + 100) % 100) - 50;
      const q = P.p(cx, c.y, c.z);
      if (!q) continue;
      pushD(q.z, () => {
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.ellipse(q.x + (i - 1) * 1.1 * c.s * q.s, q.y + (i % 2) * 0.3 * c.s * q.s, c.s * q.s, c.s * q.s * 0.55, 0, 0, TAU);
          ctx.fill();
        }
      });
    }
    // hills
    for (let i = 0; i < 7; i++) {
      const hx = -90 + i * 30, hy = -9, hz = -86 - (i % 3) * 10, hr = 16 + (i % 4) * 3;
      const q = P.p(hx, hy + hr * 0.4, hz);
      if (q) pushD(q.z, () => {
        ctx.fillStyle = '#6fae66';
        ctx.beginPath(); ctx.ellipse(q.x, q.y, hr * q.s, hr * 0.55 * q.s, 0, Math.PI, TAU); ctx.fill();
      });
    }
    // ground + plaza + road
    const groundFn = () => {
      polyClipped(ctx, P, [[-150, 0, -150], [150, 0, -150], [150, 0, 150], [-150, 0, 150]], '#79b457');
      polyClipped(ctx, P, [[-55, 0.02, -18], [55, 0.02, -18], [55, 0.02, 9], [-55, 0.02, 9]], '#4f525b');
      polyClipped(ctx, P, [[-13, 0.03, -12], [13, 0.03, -12], [13, 0.03, 8], [-13, 0.03, 8]], '#d9d2c3');
      ctx.strokeStyle = 'rgba(150,142,124,0.55)';
      ctx.lineWidth = 1.5;
      for (let gx = -12; gx <= 12; gx += 2) {
        const a1 = P.p(gx, 0.04, -12), a2 = P.p(gx, 0.04, 8);
        if (a1 && a2) { ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(a2.x, a2.y); ctx.stroke(); }
      }
      for (let gz = -12; gz <= 8; gz += 2) {
        const a1 = P.p(-13, 0.04, gz), a2 = P.p(13, 0.04, gz);
        if (a1 && a2) { ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(a2.x, a2.y); ctx.stroke(); }
      }
    };
    // houses (body + prism roof front slopes)
    for (let hi = 0; hi < HOUSES.length; hi++) {
      const [hx, hz, hw, hh, hd, rc, rot] = HOUSES[hi];
      const body = hi === HOUSES.length - 1 ? '#f3dcbc' : PASTEL[(hi + 2) % PASTEL.length];
      const roofC = rc < 0 ? '#c9705a' : ROOFS[rc % ROOFS.length];
      pushD(Math.hypot(hx - cam.pos[0], hz - cam.pos[2]), () => {
        if (rc < 0) {
          drawBox(ctx, P, hx, hh / 2, hz, hw, hh, hd, rot, { main: body });
          drawBox(ctx, P, hx, hh + 0.15, hz, hw + 0.35, 0.3, hd + 0.35, rot, { main: '#c9705a' });
          return;
        }
        drawBox(ctx, P, hx, hh / 2, hz, hw, hh, hd, rot, { main: body });
        const cs = Math.cos(rot), sn = Math.sin(rot);
        const pt = (lx, ly, lz) => [hx + lx * cs + lz * sn, ly, hz - lx * sn + lz * cs];
        poly(ctx, P, [pt(-hw * 0.57, hh, hd * 0.57), pt(hw * 0.57, hh, hd * 0.57), pt(0, hh * 1.5, hd * 0.57)], roofC);
        poly(ctx, P, [pt(-hw * 0.57, hh, -hd * 0.57), pt(hw * 0.57, hh, -hd * 0.57), pt(0, hh * 1.5, -hd * 0.57)], shade(roofC, 0.8));
      });
    }
    // arch + sign
    pushD(Math.hypot(0 - cam.pos[0], -10.2 - cam.pos[2]), () => {
      for (const sx of [-1, 1]) drawBox(ctx, P, sx * 4.1, 2.7, -10.2, 0.8, 5.4, 0.8, 0, { main: '#f2e8d2' });
      drawBox(ctx, P, 0, 4.1, -10.2, 7.6, 1.9, 0.36, 0, { main: '#f7efdc' });
      const a = P.p(-3.4, 4.1, -9.95), b = P.p(3.4, 4.1, -9.95);
      if (a && b) {
        const hgt = 1.5 * a.s;
        ctx.fillStyle = '#2a2118';
        ctx.font = `${Math.round(hgt * 0.52)}px Anton, Impact, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('IN THIS TOWN', (a.x + b.x) / 2, a.y);
      }
    });
    // trees
    for (const [tx, tz, ts] of TREES) {
      pushD(Math.hypot(tx - cam.pos[0], tz - cam.pos[2]), () => {
        const base = P.p(tx, 0, tz);
        if (!base) return;
        const sway = Math.sin(t * 1.2 + tx) * 0.03;
        ctx.fillStyle = '#8b6142';
        ctx.fillRect(base.x - 0.16 * ts * base.s, base.y - 2.4 * ts * base.s, 0.32 * ts * base.s, 2.4 * ts * base.s);
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = i % 2 ? '#62b356' : '#4f9c48';
          ctx.beginPath();
          ctx.arc(base.x + sway * base.s * (i + 1) * 6, base.y - (2.9 + i * 0.95) * ts * base.s, (1.55 - i * 0.28) * ts * base.s, 0, TAU);
          ctx.fill();
        }
      });
    }
    // lamps (pole + glowing bulb dot)
    for (const [lx, lz] of [[-5.2, 2.6], [5.2, 3.4], [-11.5, -7.5], [11.5, -7.5]]) {
      pushD(Math.hypot(lx - cam.pos[0], lz - cam.pos[2]), () => {
        const base = P.p(lx, 0, lz);
        if (!base) return;
        ctx.fillStyle = '#3d4450';
        ctx.fillRect(base.x - 0.05 * base.s, base.y - 4.2 * base.s, 0.1 * base.s, 4.2 * base.s);
        ctx.beginPath();
        ctx.arc(base.x + 0.8 * base.s, base.y - 4.0 * base.s, 0.22 * base.s, 0, TAU);
        ctx.fillStyle = dusk ? '#ffe9a8' : '#fff6cf';
        ctx.fill();
      });
    }
    // benches + planters
    for (const [bx, bz] of [[-3.4, 1.4], [2.6, 1.2]]) {
      pushD(Math.hypot(bx - cam.pos[0], bz - cam.pos[2]), () => {
        drawBox(ctx, P, bx, 0.55, bz, 2, 0.12, 0.7, 0, { main: '#b1764c' });
        drawBox(ctx, P, bx, 0.9, bz - 0.3, 2, 0.5, 0.12, 0, { main: '#b1764c' });
      });
    }
    // props from the shot spec
    for (const [name, pp] of Object.entries(shot.props || {})) {
      if (pp.show === false) continue;
      const tt = pp.fall ? k * k : smooth(k);
      const from = pp.from || pp.at, to = pp.at || pp.from;
      if (!from || !to) continue;
      const x = lerp(from[0], to[0], tt), y = lerp(from[1], to[1], tt), z = lerp(from[2], to[2], tt);
      pushD(Math.hypot(x - cam.pos[0], z - cam.pos[2]), () => {
        if (name === 'ball') {
          const q = P.p(x, y, z);
          if (!q) return;
          ctx.fillStyle = '#e8474b';
          ctx.beginPath(); ctx.arc(q.x, q.y, 0.34 * q.s, 0, TAU); ctx.fill();
        } else if (name === 'chest') {
          drawBox(ctx, P, x, y + 0.38, z, 1.2, 0.75, 0.9, 0, { main: '#f2b632' });
          drawBox(ctx, P, x, y + 0.82, z, 1.26, 0.18, 0.96, 0, { main: '#ffd25e' });
        } else if (name === 'tile') {
          drawBox(ctx, P, x, y, z, 0.75, 0.16, 0.6, k * (pp.spin || 0), { main: '#b5563f' });
        }
      });
    }
    // cast (sorted with the rest by camera distance)
    for (const st of staged) {
      pushD(Math.hypot(st.a.x - cam.pos[0], st.a.z - cam.pos[2]) - 0.01, () => {
        drawCharacter(ctx, P, st.a, t, st.mode, st.phase, st.talking);
      });
    }

    groundFn(); // floor first: everything else stands on it
    drawables.sort((a, b) => b[0] - a[0]);
    for (const [, fn] of drawables) fn();

    // --- captions (same painter as the other engines) ---
    const pop = cap ? 1 + 0.16 * Math.exp(-(t - cap.start) * 18) : 1;
    let words = [];
    if (cap) {
      let active = 0;
      for (let i = 0; i < cap.words.length; i++) if (t >= cap.words[i].start) active = i;
      words = cap.words.map((w, i) => ({ text: w.text, active: i === active }));
    }
    if (words.length) {
      const size = Math.round(H * 0.052);
      const gap = size * 0.26;
      const maxWidth = W * 0.86;
      ctx.font = `${size}px Anton, Impact, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lines = [[]];
      let lineW = 0;
      for (const word of words) {
        const wt = ctx.measureText(word.text.toUpperCase()).width;
        if (lineW + wt + gap > maxWidth && lines[lines.length - 1].length) { lines.push([]); lineW = 0; }
        lines[lines.length - 1].push({ ...word, w: wt });
        lineW += wt + gap;
      }
      if (lines.length > 2) lines.splice(1, lines.length - 1, lines.slice(1).flat());
      const lineH = size * 1.05;
      const y0 = H * 0.79 - ((lines.length - 1) * lineH) / 2;
      ctx.save();
      if (pop !== 1) { ctx.translate(W / 2, y0); ctx.scale(pop, pop); ctx.translate(-W / 2, -y0); }
      lines.forEach((line, li) => {
        const total = line.reduce((a, b) => a + b.w, 0) + gap * (line.length - 1);
        let x = W / 2 - total / 2;
        const y = y0 + li * lineH;
        for (const word of line) {
          ctx.save();
          ctx.translate(x + word.w / 2, y);
          ctx.lineJoin = 'round';
          ctx.miterLimit = 2;
          ctx.lineWidth = size * 0.17;
          ctx.strokeStyle = '#120d08';
          ctx.fillStyle = word.active ? '#ffd21f' : '#ffffff';
          ctx.shadowColor = 'rgba(0,0,0,0.5)';
          ctx.shadowBlur = size * 0.22;
          ctx.shadowOffsetY = size * 0.05;
          const text = word.text.toUpperCase();
          ctx.strokeText(text, 0, 0);
          ctx.shadowColor = 'transparent';
          ctx.fillText(text, 0, 0);
          ctx.restore();
          x += word.w + gap;
        }
      });
      ctx.restore();
    }
    return S.canvas.toDataURL('image/png');
  },
};
