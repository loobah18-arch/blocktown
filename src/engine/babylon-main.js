// PROTOTYPE branch (proto/babylon): the same blocktown timeline/voice/caption
// pipeline rendered with Babylon.js instead of three.js, to compare engines
// on identical stories. Scene scope is deliberately the core set:
// plaza, arch, houses, roof house, trees/lamps/benches/clouds, props, cast.
import * as BABYLON from '@babylonjs/core';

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
const dirFromYaw = (yaw) => [Math.sin(yaw), Math.cos(yaw)];

function stdMat(scene, name, hex, opts = {}) {
  const m = new BABYLON.StandardMaterial(name, scene);
  m.diffuseColor = BABYLON.Color3.FromHexString(hex);
  m.specularColor = BABYLON.Color3.Black();
  if (opts.emissive) m.emissiveColor = BABYLON.Color3.FromHexString(opts.emissive);
  if (opts.disableLighting) m.disableLighting = true;
  return m;
}
function box(scene, name, w, h, d, hex, x = 0, y = 0, z = 0, parent = null) {
  const m = BABYLON.MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
  m.material = stdMat(scene, name + 'Mat', hex);
  m.position.set(x, y, z);
  m.parent = parent;
  m.receiveShadows = true;
  return m;
}
function dynTex(scene, name, w, h, draw) {
  const tex = new BABYLON.DynamicTexture(name, { width: w, height: h }, scene, false);
  const ctx = tex.getContext();
  draw(ctx, w, h);
  tex.update();
  tex.hasAlpha = true;
  return tex;
}

// ---- faces (same painted style as the three.js engine) ----
function drawFace(ctx, expr, blink = false, talk = 0) {
  const w = 256, h = 256;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#241a12';
  ctx.strokeStyle = '#241a12';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const eye = (x, y, rx, ry) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); };
  const brow = (x1, y1, x2, y2) => {
    ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  };
  if (blink) {
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(68, 118); ctx.lineTo(100, 118); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(156, 118); ctx.lineTo(188, 118); ctx.stroke();
  } else {
    eye(84, 118, 17, 22); eye(172, 118, 17, 22);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(78, 110, 5, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(166, 110, 5, 0, 7); ctx.fill();
    ctx.fillStyle = '#241a12';
  }
  if (expr === 'angry') { brow(60, 84, 108, 98); brow(196, 84, 148, 98); }
  if (expr === 'smug') brow(60, 96, 108, 92);
  if (talk > 0) {
    const hh = 8 + talk * 18;
    ctx.beginPath(); ctx.ellipse(128, 184, 30, hh, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f7f7f8';
    ctx.beginPath(); ctx.ellipse(128, 184 - hh * 0.6, 22, 4 + talk * 3, 0, 0, Math.PI * 2); ctx.fill();
    return;
  }
  switch (expr) {
    case 'angry':
      ctx.lineWidth = 13; ctx.beginPath(); ctx.arc(128, 196, 34, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); break;
    case 'shock':
      ctx.beginPath(); ctx.ellipse(128, 196, 20, 26, 0, 0, 7); ctx.fill(); break;
    case 'grin':
      ctx.beginPath(); ctx.moveTo(88, 172); ctx.quadraticCurveTo(128, 232, 168, 172);
      ctx.quadraticCurveTo(128, 196, 88, 172); ctx.fill(); break;
    case 'flat':
      ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(100, 190); ctx.lineTo(156, 190); ctx.stroke(); break;
    case 'smug':
      ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(96, 188); ctx.quadraticCurveTo(132, 214, 166, 180); ctx.stroke(); break;
    default:
      ctx.lineWidth = 13; ctx.beginPath(); ctx.arc(128, 168, 40, Math.PI * 0.18, Math.PI * 0.82); ctx.stroke();
  }
}

function buildActor(scene, def, idx) {
  const s = def.height || 1;
  const root = new BABYLON.TransformNode('actor' + idx, scene);
  const body = new BABYLON.TransformNode('body' + idx, scene);
  body.parent = root;
  const limbMat = stdMat(scene, 'limb' + idx, def.skin || '#f3c9a4');
  const shirtMat = stdMat(scene, 'shirt' + idx, def.shirt || '#3a6ea5');
  const pantsMat = stdMat(scene, 'pants' + idx, def.pants || '#2b2f3a');

  function part(parent, name, w, h, d, mat, x, y, z) {
    const m = BABYLON.MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
    m.material = mat;
    m.position.set(x, y, z);
    m.parent = parent;
    m.receiveShadows = true;
    return m;
  }
  const legs = [];
  for (const side of [-1, 1]) {
    const piv = new BABYLON.TransformNode('legP' + idx + side, scene);
    piv.position.set(side * 0.19, 0.8, 0);
    piv.parent = body;
    part(piv, 'leg' + idx + side, 0.32, 0.8, 0.34, pantsMat, 0, -0.4, 0);
    part(piv, 'shoe' + idx + side, 0.34, 0.14, 0.42, stdMat(scene, 'shoe' + idx + side, '#22242b'), 0, -0.75, 0.03);
    legs.push(piv);
  }
  const torso = part(body, 'torso' + idx, 0.92, 0.95, 0.44, shirtMat, 0, 1.275, 0);
  if (def.jacket) for (const side of [-1, 1]) part(body, 'jacket' + idx + side, 0.2, 0.9, 0.47, stdMat(scene, 'jm' + idx + side, def.jacket), side * 0.36, 1.29, 0);
  if (def.undershirt) part(body, 'under' + idx, 0.3, 0.6, 0.02, stdMat(scene, 'us' + idx, def.undershirt), 0, 1.3, 0.23);
  const arms = [];
  for (const side of [-1, 1]) {
    const piv = new BABYLON.TransformNode('armP' + idx + side, scene);
    piv.position.set(side * 0.58, 1.66, 0);
    piv.parent = body;
    part(piv, 'upArm' + idx + side, 0.26, 0.5, 0.3, shirtMat, 0, -0.25, 0);
    part(piv, 'loArm' + idx + side, 0.24, 0.42, 0.28, limbMat, 0, -0.68, 0);
    arms.push(piv);
  }
  const headPivot = new BABYLON.TransformNode('headP' + idx, scene);
  headPivot.position.set(0, 1.72, 0);
  headPivot.parent = body;
  part(headPivot, 'head' + idx, 0.66, 0.66, 0.66, limbMat, 0, 0.33, 0);

  const faces = {}, blinks = {}, talks = {};
  for (const e of ['smile', 'grin', 'angry', 'shock', 'flat', 'smug']) {
    faces[e] = dynTex(scene, `face${idx}${e}`, 256, 256, (c) => drawFace(c, e));
    blinks[e] = dynTex(scene, `blink${idx}${e}`, 256, 256, (c) => drawFace(c, e, true));
    talks[e] = [faces[e],
      dynTex(scene, `talkA${idx}${e}`, 256, 256, (c) => drawFace(c, e, false, 0.5)),
      dynTex(scene, `talkB${idx}${e}`, 256, 256, (c) => drawFace(c, e, false, 1))];
  }
  const faceMat = new BABYLON.StandardMaterial('faceMat' + idx, scene);
  faceMat.diffuseTexture = faces[def.face || 'smile'];
  faceMat.useAlphaFromDiffuseTexture = true;
  faceMat.disableLighting = true;
  faceMat.backFaceCulling = false;
  faceMat.specularColor = BABYLON.Color3.Black();
  const faceMesh = BABYLON.MeshBuilder.CreatePlane('face' + idx, { width: 0.64, height: 0.64 }, scene);
  faceMesh.material = faceMat;
  faceMesh.position.set(0, 0.33, 0.331);
  faceMesh.parent = headPivot;

  const hairGroup = new BABYLON.TransformNode('hair' + idx, scene);
  hairGroup.position.y = 0.33;
  hairGroup.parent = headPivot;
  const hairMat = stdMat(scene, 'hairMat' + idx, def.hair || '#3b2a1e');
  const style = def.hairStyle || 'bob';
  if (style === 'cap') {
    part(hairGroup, 'cap' + idx, 0.72, 0.2, 0.72, hairMat, 0, 0.4, 0);
    part(hairGroup, 'brim' + idx, 0.6, 0.07, 0.34, hairMat, 0, 0.32, 0.42);
  } else if (style === 'tophat') {
    const brim = BABYLON.MeshBuilder.CreateCylinder('hatBrim' + idx, { diameter: 1.04, height: 0.06, tessellation: 20 }, scene);
    brim.material = hairMat; brim.position.y = 0.36; brim.parent = hairGroup;
    const crown = BABYLON.MeshBuilder.CreateCylinder('hatCrown' + idx, { diameter: 0.64, height: 0.5, tessellation: 20 }, scene);
    crown.material = hairMat; crown.position.y = 0.64; crown.parent = hairGroup;
    const band = BABYLON.MeshBuilder.CreateCylinder('hatBand' + idx, { diameter: 0.66, height: 0.09, tessellation: 20 }, scene);
    band.material = stdMat(scene, 'band' + idx, '#c9a227'); band.position.y = 0.45; band.parent = hairGroup;
  } else if (style === 'spiky') {
    part(hairGroup, 'spkTop' + idx, 0.7, 0.16, 0.7, hairMat, 0, 0.4, 0);
    for (let i = 0; i < 5; i++) {
      const cone = BABYLON.MeshBuilder.CreateCylinder('spk' + idx + i, { diameterTop: 0, diameterBottom: 0.26, height: 0.26, tessellation: 4 }, scene);
      cone.material = hairMat;
      cone.position.set(-0.24 + i * 0.12, 0.58, i % 2 ? 0.12 : -0.1);
      cone.rotation.z = (i - 2) * 0.18;
      cone.parent = hairGroup;
    }
  } else if (style === 'bun') {
    part(hairGroup, 'bunTop' + idx, 0.71, 0.16, 0.71, hairMat, 0, 0.38, 0);
    const b = BABYLON.MeshBuilder.CreateSphere('bunBall' + idx, { diameter: 0.34 }, scene);
    b.material = hairMat; b.position.set(0, 0.5, -0.28); b.parent = hairGroup;
  } else if (style === 'mohawk') {
    for (let i = 0; i < 5; i++) {
      const m1 = part(hairGroup, 'mo' + idx + i, 0.09, 0.24, 0.13, hairMat, 0, 0.52, -0.26 + i * 0.13);
      m1.rotation.x = (i - 2) * -0.16;
    }
  } else if (style === 'hood') {
    part(hairGroup, 'hoodB' + idx, 0.74, 0.52, 0.1, hairMat, 0, 0.3, -0.32);
    for (const sx of [-1, 1]) part(hairGroup, 'hoodS' + idx + sx, 0.1, 0.46, 0.66, hairMat, sx * 0.33, 0.3, 0);
    part(hairGroup, 'hoodT' + idx, 0.74, 0.1, 0.72, hairMat, 0, 0.54, 0);
  } else { // bob and fallback
    part(hairGroup, 'bobTop' + idx, 0.72, 0.1, 0.74, hairMat, 0, 0.39, 0);
    for (const sx of [-1, 1]) part(hairGroup, 'bobS' + idx + sx, 0.07, 0.34, 0.7, hairMat, sx * 0.35, 0.22, 0);
    part(hairGroup, 'bobB' + idx, 0.68, 0.34, 0.07, hairMat, 0, 0.22, -0.35);
  }
  if (def.accessory === 'glasses' || def.accessory === 'monocle') {
    const gm = stdMat(scene, 'glassMat' + idx, '#2a2a33');
    const ring = (x) => {
      const r = BABYLON.MeshBuilder.CreateTorus('ring' + idx + x, { diameter: 0.23, thickness: 0.032 }, scene);
      r.material = gm; r.position.set(x, 0.41, 0.36); r.parent = headPivot;
    };
    if (def.accessory === 'glasses') {
      ring(-0.15); ring(0.15);
      part(headPivot, 'bridge' + idx, 0.13, 0.025, 0.02, gm, 0, 0.43, 0.36);
    } else ring(0.15);
  }
  root.scaling.setAll(s);
  const state = { face: def.face || 'smile' };
  let seed = 0;
  for (const ch of String(def.skin || def.shirt || '')) seed = (seed * 31 + ch.charCodeAt(0)) % 997;
  const blinkPeriod = 2.4 + (seed % 120) / 100;

  function update(t, mode = 'idle', phase = 0, talking = false) {
    const p = phase + t;
    const blinking = (t + (seed % 200) / 100) % blinkPeriod > blinkPeriod - 0.12;
    let tex = blinking ? blinks[state.face] : faces[state.face];
    if (talking && !blinking) tex = talks[state.face][Math.floor(p * 9) % 3];
    if (faceMat.diffuseTexture !== tex) faceMat.diffuseTexture = tex;
    let swing = 0, armSwing = 0, bounce = 0, lean = 0, twist = 0, armOut = [0, 0], armLift = [0, 0], hairLag = 0;
    if (mode === 'walk') {
      const sn = Math.sin(p * 6.4);
      swing = sn * 0.62; armSwing = Math.sin(p * 6.4 - 0.7) * 0.45;
      bounce = Math.abs(sn) * 0.035; twist = sn * 0.16; hairLag = Math.cos(p * 6.4) * 0.055;
    } else if (mode === 'run') {
      const sn = Math.sin(p * 10);
      swing = sn * 0.9; armSwing = Math.sin(p * 10 - 0.8) * 0.85;
      bounce = Math.abs(sn) * 0.07; lean = 0.14; twist = sn * 0.22; hairLag = Math.cos(p * 10) * 0.07;
    } else if (mode === 'jump') {
      swing = -0.5; armLift = [-0.9, -0.9]; hairLag = -0.16;
    } else if (mode === 'point') {
      armLift = [0, -1.55 + Math.sin(p * 3.2) * 0.07]; armOut = [0, 0.25]; armSwing = Math.sin(p * 1.2) * 0.05;
    } else if (mode === 'shrug') {
      const w = Math.sin(p * 2.4) * 0.06;
      armOut = [-0.55 + w, 0.55 - w]; armLift = [-0.35, -0.35];
    } else if (mode === 'cheer') {
      const w1 = Math.sin(p * 7), w2 = Math.sin(p * 7 + 1.4);
      armLift = [-2.5 + w1 * 0.3, -2.5 + w2 * 0.3];
      armOut = [-0.2 + w1 * 0.12, 0.2 + w2 * 0.12];
      bounce = Math.abs(Math.sin(p * 7)) * 0.06;
      hairLag = Math.sin(p * 7 - 0.9) * 0.07;
    } else if (mode === 'cower') {
      lean = 0.22 + Math.sin(p * 2.2) * 0.03; armLift = [-2.1, -2.1]; swing = 0.15; hairLag = 0.1;
    } else {
      bounce = Math.sin(p * 1.6) * 0.008; armSwing = Math.sin(p * 1.2) * 0.05;
    }
    legs[0].rotation.x = swing;
    legs[1].rotation.x = -swing;
    arms[0].rotation.x = armSwing + armLift[0];
    arms[1].rotation.x = -armSwing + armLift[1];
    arms[0].rotation.z = armOut[0];
    arms[1].rotation.z = armOut[1];
    body.position.y = bounce;
    torso.rotation.x = lean;
    torso.rotation.y = twist;
    headPivot.rotation.x = -lean * 0.5;
    headPivot.rotation.y = Math.sin(p * 0.9) * 0.06 - twist * 0.55;
    hairGroup.rotation.x = hairLag;
    hairGroup.rotation.z = Math.sin(p * 0.9 + 0.6) * 0.03;
    if (talking) {
      body.position.y += Math.sin(p * 9) * 0.012;
      headPivot.rotation.x += Math.sin(p * 9) * 0.05;
    }
  }
  return {
    root, height: 2.9 * s, update,
    setFace(name) { state.face = faces[name] ? name : 'smile'; },
  };
}

function buildTown(scene, seed) {
  const rng = mulberry32(seed);
  const shadowed = (m) => { m.receiveShadows = true; m.castShadow = true; return m; };
  const ground = BABYLON.MeshBuilder.CreateGround('grass', { width: 300, height: 300 }, scene);
  ground.material = stdMat(scene, 'grassMat', '#79b457');
  ground.receiveShadows = true;
  const pavingTex = dynTex(scene, 'paving', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#d9d2c3'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#c3bba9'; ctx.lineWidth = 3;
    for (let i = 0; i <= w; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = `rgba(120,112,98,${0.03 + rng() * 0.05})`;
      ctx.fillRect(rng() * w, rng() * h, 4 + rng() * 10, 4 + rng() * 10);
    }
  });
  pavingTex.wrapU = pavingTex.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
  pavingTex.uScale = 6; pavingTex.vScale = 5;
  const plaza = BABYLON.MeshBuilder.CreateGround('plaza', { width: 26, height: 20 }, scene);
  const plazaMat = stdMat(scene, 'plazaMat', '#ffffff');
  plazaMat.diffuseTexture = pavingTex;
  plaza.material = plazaMat;
  plaza.position.set(0, 0.01, -2);
  plaza.receiveShadows = true;
  const road = BABYLON.MeshBuilder.CreateGround('road', { width: 110, height: 9 }, scene);
  road.material = stdMat(scene, 'roadMat', '#4f525b');
  road.position.set(0, 0.02, -13.5);
  road.receiveShadows = true;

  const PASTEL = ['#ffe0a8', '#bfe4bb', '#ffccb3', '#d6c9f0', '#f5f1e2', '#b9e0f0', '#ffd2dd'];
  const ROOFS = ['#b9503a', '#7f4530', '#3a6280', '#6d5280', '#a84a35'];
  let hn = 0;
  function house(x, z, w, h, d, roofColor, bodyColor, rotY = 0) {
    const g = new BABYLON.TransformNode('house' + (hn++), scene);
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    shadowed(box(scene, 'hb' + hn, w, h, d, bodyColor, 0, h / 2, 0, g));
    // pitched roof from two slanted slabs (avoids the earcut-dependent polygon builder)
    const slabLen = Math.hypot(w * 0.57, h * 0.5);
    const ang = Math.atan2(h * 0.5, w * 0.57);
    for (const side of [-1, 1]) {
      const slab = BABYLON.MeshBuilder.CreateBox('roof' + hn + side, { width: slabLen, height: 0.18, depth: d * 1.14 }, scene);
      slab.material = stdMat(scene, 'rf' + hn + side, roofColor);
      slab.position.set(side * w * 0.285, h + h * 0.25, 0);
      slab.rotation.z = side * ang;
      slab.parent = g;
      shadowed(slab);
    }
    box(scene, 'door' + hn, w * 0.19, h * 0.44, 0.12, '#6b4a33', 0, h * 0.22, d / 2 + 0.04, g);
    for (const sx of [-1, 1]) box(scene, 'win' + hn + sx, w * 0.24, h * 0.26, 0.06, '#7fc6e8', sx * w * 0.3, h * 0.66, d / 2 + 0.03, g);
  }
  house(-14.5, -2.5, 9, 7.2, 9, ROOFS[0], PASTEL[0], 0.16);
  house(16, -1.5, 8.5, 6.4, 9, ROOFS[3], PASTEL[3], -0.12);
  [[-19, -21, 9, 6.4, 8], [-9, -22, 8, 5.6, 7], [0.5, -23, 8.5, 7, 7.5], [10, -21.5, 9, 5.8, 8], [20, -20, 8, 5.2, 7]]
    .forEach(([x, z, w, h, d], i) => house(x, z, w, h, d, ROOFS[i % 5], PASTEL[(i + 2) % 7], (rng() - 0.5) * 0.14));
  // roof house Neo stands on
  const RH = { x: 7.8, z: -1, w: 6, h: 3.55, d: 6 };
  const rhg = new BABYLON.TransformNode('roofHouse', scene);
  rhg.position.set(RH.x, 0, RH.z);
  shadowed(box(scene, 'rhBody', RH.w, RH.h, RH.d, '#f3dcbc', 0, RH.h / 2, 0, rhg));
  box(scene, 'rhTop', RH.w + 0.35, 0.3, RH.d + 0.35, '#c9705a', 0, RH.h + 0.05, 0, rhg);
  box(scene, 'rhDoor', RH.w * 0.2, 2.1, 0.12, '#6b4a33', -RH.w * 0.22, 1.05, RH.d / 2 + 0.03, rhg);
  box(scene, 'rhWin', 1.5, 1.2, 0.12, '#8fd4ef', RH.w * 0.22, 2.1, RH.d / 2 + 0.03, rhg);

  // arch + sign
  const arch = new BABYLON.TransformNode('arch', scene);
  arch.position.set(0, 0, -10.2);
  for (const sx of [-1, 1]) {
    box(scene, 'pillar' + sx, 0.8, 5.4, 0.8, '#f2e8d2', sx * 4.1, 2.7, 0, arch);
    box(scene, 'pillarTop' + sx, 1.05, 0.32, 1.05, '#d8c8a8', sx * 4.1, 5.25, 0, arch);
  }
  box(scene, 'board', 7.6, 1.9, 0.36, '#f7efdc', 0, 4.1, 0, arch);
  const signTex = dynTex(scene, 'sign', 1024, 232, (ctx, w, h) => {
    ctx.fillStyle = '#f7efdc'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2a2118'; ctx.font = '118px Anton, Impact, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('IN THIS TOWN', w / 2, h / 2);
  });
  const signMat = stdMat(scene, 'signMat', '#ffffff');
  signMat.diffuseTexture = signTex;
  signMat.backFaceCulling = false;
  signMat.disableLighting = true;
  const sign = BABYLON.MeshBuilder.CreatePlane('signPlane', { width: 7.6, height: 1.9 }, scene);
  sign.material = signMat;
  sign.position.set(0, 4.1, 0.19);
  sign.parent = arch;

  function tree(x, z, s = 1) {
    const g = new BABYLON.TransformNode('tree', scene);
    g.position.set(x, 0, z);
    const trunk = BABYLON.MeshBuilder.CreateCylinder('trunk', { diameterTop: 0.6, diameterBottom: 0.76, height: 2.4, tessellation: 7 }, scene);
    trunk.material = stdMat(scene, 'trunkMat', '#8b6142');
    trunk.position.y = 1.2;
    trunk.parent = g;
    shadowed(trunk);
    for (let i = 0; i < 3; i++) {
      const ball = BABYLON.MeshBuilder.CreateSphere('leaf', { diameter: (1.7 - i * 0.28) * 2 }, scene);
      ball.material = stdMat(scene, 'leafMat', i % 2 ? '#62b356' : '#4f9c48');
      ball.position.set((rng() - 0.5) * 0.7, 2.8 + i * 1.0, (rng() - 0.5) * 0.7);
      ball.parent = g;
      shadowed(ball);
    }
    g.scaling.setAll(s);
  }
  [[-8.5, -6.5, 1.05], [8.5, -6.8, 1.0], [-19, 3, 1.15], [17.5, 3.5, 1.1], [-4.5, 6.8, 0.9]].forEach(([x, z, s]) => tree(x, z, s));
  for (const [x, z] of [[-5.2, 2.6], [5.2, 3.4], [-11.5, -7.5], [11.5, -7.5]]) {
    const pole = BABYLON.MeshBuilder.CreateCylinder('lampPole', { diameterTop: 0.18, diameterBottom: 0.24, height: 4.2, tessellation: 6 }, scene);
    pole.material = stdMat(scene, 'poleMat', '#3d4450');
    pole.position.set(x, 2.1, z);
    const bulb = BABYLON.MeshBuilder.CreateSphere('lampBulb', { diameter: 0.44 }, scene);
    bulb.material = stdMat(scene, 'bulbMat', '#fff6cf', { emissive: '#ffe9a8' });
    bulb.position.set(x + 0.8, 4.0, z);
  }
  for (const [x, z, rot] of [[-3.4, 1.4, 0.1], [2.6, 1.2, -0.15]]) {
    const bg = new BABYLON.TransformNode('bench', scene);
    bg.position.set(x, 0, z);
    bg.rotation.y = rot;
    box(scene, 'benchSeat', 2, 0.12, 0.7, '#b1764c', 0, 0.55, 0, bg);
    box(scene, 'benchBack', 2, 0.55, 0.12, '#b1764c', 0, 0.85, -0.3, bg);
  }
  const clouds = [];
  for (let i = 0; i < 9; i++) {
    const g = new BABYLON.TransformNode('cloud', scene);
    for (let j = 0; j < 4; j++) {
      const b = BABYLON.MeshBuilder.CreateSphere('cloudBall', { diameter: 3 + rng() * 2.8 }, scene);
      const cm = stdMat(scene, 'cloudMat', '#ffffff', { emissive: '#eaf4ff' });
      cm.disableLighting = true;
      b.material = cm;
      b.position.set((j - 1.5) * 2.3 + rng(), rng() * 0.9, rng() * 1.5);
      b.scaling.y = 0.6;
      b.parent = g;
    }
    g.position.set(-50 + rng() * 100, 18 + rng() * 10, -50 + rng() * 26);
    g.metadata = { baseX: g.position.x, speed: 0.25 + rng() * 0.3 };
    clouds.push(g);
  }
  const props = {};
  const tile = box(scene, 'tile', 0.75, 0.16, 0.6, '#b5563f', RH.x - 0.6, RH.h + 0.4, RH.z + 2.4);
  props.tile = tile;
  const chest = new BABYLON.TransformNode('chest', scene);
  const gold = stdMat(scene, 'goldMat', '#f2b632', { emissive: '#7a5200' });
  const c1 = box(scene, 'chestBody', 1.2, 0.75, 0.9, '#f2b632', 0, 0.38, 0, chest); c1.material = gold;
  const c2 = box(scene, 'chestLid', 1.26, 0.18, 0.96, '#ffd25e', 0, 0.81, 0, chest); c2.material = gold;
  chest.scaling.setAll(0.78);
  chest.position.set(1.5, 0, 4.2);
  chest.setEnabled(false);
  props.chest = chest;
  const ball = BABYLON.MeshBuilder.CreateSphere('ball', { diameter: 0.68 }, scene);
  ball.material = stdMat(scene, 'ballMat', '#e8474b');
  ball.position.set(-1.5, 1.1, 3.2);
  ball.setEnabled(false);
  ball.castShadow = true;
  props.ball = ball;
  const defaults = {};
  for (const [name, obj] of Object.entries(props))
    defaults[name] = { p: obj.position.clone(), e: obj.rotation.clone(), show: obj.isEnabled() };
  function resetProps() {
    for (const [name, obj] of Object.entries(props)) {
      obj.position.copyFrom(defaults[name].p);
      obj.rotation.copyFrom(defaults[name].e);
      obj.setEnabled(defaults[name].show);
    }
  }
  function update(t) {
    for (const c of clouds)
      c.position.x = ((((c.metadata.baseX + t * c.metadata.speed + 50) % 100) + 100) % 100) - 50;
  }
  return { props, resetProps, update, roof: RH };
}

function computeCam(cam, actors, k, t) {
  const c = cam || {};
  const a = actors[c.a] || Object.values(actors)[0] || { x: 0, z: 0, y0: 0, h: 2.9, yaw: 0 };
  const b = actors[c.b];
  const base = a.y0 || 0, H = a.h || 2.9, head = base + H * 0.7;
  const [fx, fz] = dirFromYaw(a.yaw || 0);
  const drift = (n) => Math.sin(t * 0.7 + n) * 0.03 + Math.sin(t * 1.9 + n * 2) * 0.01;
  const push = 1 - 0.05 * k;
  let pos, target, fovDeg = c.fov || 44;
  switch (c.type) {
    case 'wide': {
      const at = c.at || [a.x * 0.25, base + H * 1.7, a.z + H * 4.4];
      pos = new BABYLON.Vector3(at[0] + drift(1), at[1] + drift(2), at[2] - 1.6 * k);
      target = new BABYLON.Vector3(...(c.target || [a.x * 0.5, head, a.z - 4]));
      fovDeg = c.fov || 50;
      break;
    }
    case 'two': {
      if (!b) { pos = new BABYLON.Vector3(a.x + fx * H * 1.9, base + H * 0.62, a.z + fz * H * 1.9); target = new BABYLON.Vector3(a.x, head, a.z); break; }
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
      const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
      const d = (c.dist || H * 2.0) * push;
      pos = new BABYLON.Vector3(mx + (-dz / len) * d, base + H * 0.6, mz + (dx / len) * d);
      target = new BABYLON.Vector3(mx, (head + (b.y0 || 0) + (b.h || 2.9) * 0.7) / 2, mz);
      fovDeg = c.fov || 42;
      break;
    }
    case 'orbit': {
      const d = (c.dist || H * 1.6) * push;
      const from = (c.from ?? -35) * Math.PI / 180, to = (c.to ?? 25) * Math.PI / 180;
      const ang = from + (to - from) * k;
      pos = new BABYLON.Vector3(a.x + Math.sin(ang) * d, base + (c.height ?? H * 0.55), a.z + Math.cos(ang) * d);
      target = new BABYLON.Vector3(a.x, head, a.z);
      fovDeg = c.fov || 44;
      break;
    }
    case 'low': {
      const d = (c.dist || H * 1.7) * push;
      pos = new BABYLON.Vector3(a.x + fx * d, c.height ?? 1.2, a.z + fz * d);
      target = new BABYLON.Vector3(a.x, head, a.z);
      fovDeg = c.fov || 42;
      break;
    }
    case 'close': {
      const d = (c.dist || H * 1.35) * push;
      pos = new BABYLON.Vector3(a.x + fx * d, head + H * 0.02 + drift(3) * 0.03, a.z + fz * d);
      target = new BABYLON.Vector3(a.x, head, a.z);
      fovDeg = c.fov || 38;
      break;
    }
    case 'crashzoom': {
      const u = clamp(k / 0.28, 0, 1), e = u * u * u;
      const d = lerp(c.dist || H * 3.0, c.distIn || H * 1.22, e);
      pos = new BABYLON.Vector3(a.x + fx * d, head + H * 0.02, a.z + fz * d);
      target = new BABYLON.Vector3(a.x, head, a.z);
      fovDeg = lerp(52, c.fov || 36, e);
      break;
    }
    case 'pullback': {
      const e = 1 - Math.pow(1 - k, 3);
      const dIn = c.distIn || H * 1.3;
      const cp = new BABYLON.Vector3(a.x + fx * dIn, head + H * 0.05, a.z + fz * dIn);
      const wp = c.at ? new BABYLON.Vector3(...c.at) : new BABYLON.Vector3(a.x * 0.25, base + H * 1.7, a.z + H * 4.4);
      const wt = c.target ? new BABYLON.Vector3(...c.target) : new BABYLON.Vector3(a.x * 0.5, head, a.z - 4);
      pos = new BABYLON.Vector3(lerp(cp.x, wp.x, e), lerp(cp.y, wp.y, e), lerp(cp.z, wp.z, e));
      target = new BABYLON.Vector3(lerp(a.x, wt.x, e), lerp(head, wt.y, e), lerp(a.z, wt.z, e));
      fovDeg = lerp(c.fovIn || 38, c.fov || 54, e);
      break;
    }
    default: { // medium / follow approximation
      const d = (c.dist || H * 1.9) * push;
      const back = c.type === 'follow' ? -1 : 1;
      pos = new BABYLON.Vector3(a.x + fx * d * back, base + (c.height ?? H * 0.62) + drift(8) * 0.02, a.z + fz * d * back);
      target = new BABYLON.Vector3(a.x + (c.type === 'follow' ? fx * 1.4 : 0), head, a.z + (c.type === 'follow' ? fz * 1.4 : 0));
      fovDeg = c.fov || 42;
    }
  }
  if (c.shake) {
    const jolt = Math.max(0, (k - 0.8) / 0.2);
    const j = (Math.sin(t * 63) * 0.05 + Math.sin(t * 41) * 0.03) * jolt;
    pos.x += j; pos.y += j * 0.6; pos.z += j * 0.4;
  }
  return { pos, target, fovDeg };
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

function applyShot(shot, t) {
  for (const a of Object.values(S.actors)) a.root.setEnabled(false);
  const k = shotK(shot, t);
  const e = smooth(k);
  const cap = captionAt(shot, t);
  const names = Object.keys(shot.cast || {});
  const speaker = names.includes(shot.cam?.a) ? shot.cam.a : names[0];
  const speaking = !!cap && cap.words.some((w) => t >= w.start - 0.05 && t <= w.end + 0.08);
  for (const [name, s] of Object.entries(shot.cast || {})) {
    const a = S.actors[name];
    if (!a) continue;
    a.root.setEnabled(true);
    const x = lerp(s.from[0], s.to[0], e);
    const z = lerp(s.from[1], s.to[1], e);
    const dist = Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1]);
    const jump = s.jump ? Math.sin(k * Math.PI) * 0.85 : 0;
    const y0 = (s.y0 || 0) + jump;
    a.root.position.set(x, y0, z);
    a.root.rotation.y = lerpAngle(s.yawFrom, s.yawTo, e);
    let mode = s.anim || (dist > 0.15 ? 'walk' : 'idle');
    if (s.anim === 'auto') mode = dist > 0.15 ? 'walk' : 'idle';
    if (s.face) a.setFace(s.face);
    a.update(t, mode, dist > 0.15 ? e * dist * 1.9 : (a.phaseOff || 0), speaking && name === speaker);
    a.x = x; a.z = z; a.y0 = y0; a.yaw = a.root.rotation.y;
  }
  S.town.resetProps();
  for (const [name, p] of Object.entries(shot.props || {})) {
    const obj = S.town.props[name];
    if (!obj) continue;
    obj.setEnabled(p.show !== false);
    const tt = p.fall ? k * k : smooth(k);
    obj.position.set(lerp(p.from[0], p.to[0], tt), lerp(p.from[1], p.to[1], tt), lerp(p.from[2], p.to[2], tt));
    if (p.spin) { obj.rotation.x = k * p.spin * 3; obj.rotation.y = k * p.spin * 2; obj.rotation.z = k * p.spin * 5; }
    else if (p.rot) { obj.rotation.x = p.rot[0]; obj.rotation.y = p.rot[1]; obj.rotation.z = p.rot[2]; }
  }
}

function paintCaptions(words, pop) {
  const { ctx, w, h } = S.capCtx;
  ctx.clearRect(0, 0, w, h);
  if (!words.length) return;
  const size = Math.round(h * 0.052);
  const gap = size * 0.26;
  const maxWidth = w * 0.86;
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
  const y0 = h * 0.79 - ((lines.length - 1) * lineH) / 2;
  ctx.save();
  if (pop !== 1) { ctx.translate(w / 2, y0); ctx.scale(pop, pop); ctx.translate(-w / 2, -y0); }
  lines.forEach((line, li) => {
    const total = line.reduce((a, b) => a + b.w, 0) + gap * (line.length - 1);
    let x = w / 2 - total / 2;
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

window.studio = {
  async init({ story, timeline }) {
    S.story = story;
    S.tl = timeline;
    const W = (S.W = timeline.width);
    const H = (S.H = timeline.height);
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    document.body.appendChild(canvas);
    const engine = new BABYLON.Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true });
    engine.setSize(W, H);
    S.engine = engine;
    S.canvas = canvas;
    const scene = new BABYLON.Scene(engine);
    S.scene = scene;
    scene.clearColor = new BABYLON.Color4(0.35, 0.65, 0.95, 1);
    const camera = new BABYLON.FreeCamera('cam', new BABYLON.Vector3(0, 5, 12), scene);
    camera.minZ = 0.1;
    camera.maxZ = 400;
    S.camera = camera;
    const sun = new BABYLON.DirectionalLight('sun', new BABYLON.Vector3(-0.45, -0.8, -0.35), scene);
    sun.position.set(14, 22, 11);
    sun.intensity = 0.85;
    S.sun = sun;
    const shadowGen = new BABYLON.ShadowGenerator(1024, sun);
    shadowGen.useBlurExponentialShadowMap = true;
    shadowGen.blurKernel = 16;
    shadowGen.setDarkness(0.35);
    S.shadowGen = shadowGen;
    const hemi = new BABYLON.HemisphericLight('hemi', new BABYLON.Vector3(0, 1, 0), scene);
    hemi.intensity = 0.45;
    hemi.groundColor = BABYLON.Color3.FromHexString('#cdbf9b');
    hemi.diffuseColor = BABYLON.Color3.FromHexString('#cdeaff');

    // wire shadows for named meshes lazily each frame is wrong; Babylon needs
    // renderables registered: register everything after build via getMeshes
    S.town = buildTown(scene, story.seed || 7);
    S.actors = {};
    let idx = 0;
    for (const [name, def] of Object.entries(story.cast || {})) {
      const av = buildActor(scene, def, idx++);
      let ph = 0;
      for (const ch of name) ph = (ph * 31 + ch.charCodeAt(0)) % 997;
      S.actors[name] = { ...av, y0: 0, yaw: 0, x: 0, z: 0, phaseOff: (ph % 100) / 10 };
    }
    if (BABYLON.Camera.FOVMODE_VERTICAL_FIXED !== undefined) camera.fovMode = BABYLON.Camera.FOVMODE_VERTICAL_FIXED;
    for (const m of scene.meshes) {
      m.alwaysSelectAsActiveMesh = true;
      m.receiveShadows = true;
      if (m.name && !m.name.startsWith('face') && !m.name.startsWith('sign')) m.castShadow = true;
    }

    const capCanvas = document.createElement('canvas');
    capCanvas.width = W; capCanvas.height = H;
    S.capCtx = { ctx: capCanvas.getContext('2d'), w: W, h: H };
    S.capCanvas = capCanvas;
    const comp = document.createElement('canvas');
    comp.width = W; comp.height = H;
    S.compCtx = comp.getContext('2d');
    S.compCanvas = comp;
    try {
      const face = new FontFace('Anton', 'url(/assets/Anton-Regular.ttf)');
      await face.load();
      document.fonts.add(face);
    } catch (e) { /* fall back to Impact */ }
    this.frame(0);
    return true;
  },

  frame(t) {
    const shot = shotAt(t);
    applyShot(shot, t);
    S.town.update(t);
    const snap = {};
    for (const [name, a] of Object.entries(S.actors)) snap[name] = a;
    const cam = computeCam(shot.cam, snap, shotK(shot, t), t);
    const _k = S.actors.keeper;
    const _wp = _k?.root?.getWorldPosition ? _k.root.getWorldPosition() : null;
    S.camDebug = `${shot.cam?.type} pos=${cam.pos.z.toFixed(1)} Kpos=${_k?.root?.position.x.toFixed(2)},${_k?.root?.position.y.toFixed(2)},${_k?.root?.position.z.toFixed(2)} Ken=${_k?.root?.isEnabled()} Kw=${_wp ? _wp.x.toFixed(2) + ',' + _wp.y.toFixed(2) + ',' + _wp.z.toFixed(2) : '?'} Kmesh=${_k?.root?.getChildMeshes ? _k.root.getChildMeshes().filter((m) => m.isEnabled()).length : '?'}`;
    S.camera.position.copyFrom(cam.pos);
    S.camera.setTarget(cam.target);
    S.camera.fov = cam.fovDeg * Math.PI / 180;
    S.scene.render();
    const cap = captionAt(shot, t);
    const pop = cap ? 1 + 0.16 * Math.exp(-(t - cap.start) * 18) : 1;
    let words = [];
    if (cap) {
      let active = 0;
      for (let i = 0; i < cap.words.length; i++) if (t >= cap.words[i].start) active = i;
      words = cap.words.map((w, i) => ({ text: w.text, active: i === active }));
    }
    paintCaptions(words, pop);
    S.compCtx.clearRect(0, 0, S.W, S.H);
    S.compCtx.drawImage(S.canvas, 0, 0, S.W, S.H);
    S.compCtx.drawImage(S.capCanvas, 0, 0);
    if (t < 1.2 && S.camDebug) {
      S.compCtx.fillStyle = '#ff0044';
      S.compCtx.font = '28px monospace';
      S.compCtx.fillText(S.camDebug, 20, 40);
    }
    return S.compCanvas.toDataURL('image/png');
  },
};
