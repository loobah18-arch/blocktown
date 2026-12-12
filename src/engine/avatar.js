import * as THREE from 'three';
import { canvasTexture, box } from './util.js';

const SKIN_DEFAULT = '#f3c9a4';

function drawFace(expr, blink = false, talk = 0) {
  return canvasTexture(256, 256, (ctx, w) => {
    ctx.clearRect(0, 0, w, w);
    ctx.fillStyle = '#241a12';
    ctx.strokeStyle = '#241a12';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const eye = (x, y, rx, ry) => {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    const brow = (x1, y1, x2, y2) => {
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };
    if (blink) {
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(68, 118); ctx.lineTo(100, 118); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(156, 118); ctx.lineTo(188, 118); ctx.stroke();
    } else {
      eye(84, 118, 17, 22);
      eye(172, 118, 17, 22);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(78, 110, 5, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(166, 110, 5, 0, 7); ctx.fill();
      ctx.fillStyle = '#241a12';
    }

    // the brows carry the expression; the mouth belongs to the line being said
    if (expr === 'angry') {
      brow(60, 84, 108, 98);
      brow(196, 84, 148, 98);
    }
    if (expr === 'smug') brow(60, 96, 108, 92);

    if (talk > 0) {
      // open mouth, teeth on top: enough to read as talking at short-video size
      const h = 8 + talk * 18;
      ctx.beginPath();
      ctx.ellipse(128, 184, 30, h, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f7f3e8';
      ctx.beginPath();
      ctx.ellipse(128, 184 - h * 0.6, 22, 4 + talk * 3, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    switch (expr) {
      case 'angry':
        ctx.lineWidth = 13;
        ctx.beginPath(); ctx.arc(128, 196, 34, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
        break;
      case 'shock':
        ctx.beginPath(); ctx.ellipse(128, 196, 20, 26, 0, 0, 7); ctx.fill();
        break;
      case 'grin':
        ctx.beginPath();
        ctx.moveTo(88, 172);
        ctx.quadraticCurveTo(128, 232, 168, 172);
        ctx.quadraticCurveTo(128, 196, 88, 172);
        ctx.fill();
        break;
      case 'flat':
        ctx.lineWidth = 12;
        ctx.beginPath(); ctx.moveTo(100, 190); ctx.lineTo(156, 190); ctx.stroke();
        break;
      case 'smug':
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(96, 188);
        ctx.quadraticCurveTo(132, 214, 166, 180);
        ctx.stroke();
        break;
      default: // smile
        ctx.lineWidth = 13;
        ctx.beginPath(); ctx.arc(128, 168, 40, Math.PI * 0.18, Math.PI * 0.82); ctx.stroke();
    }
  });
}

const HAIR = {
  spiky(g, color) {
    const m = new THREE.MeshLambertMaterial({ color: new THREE.Color(color) });
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.16, 0.7), m);
    top.position.y = 0.4;
    g.add(top);
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.26, 4), m);
      s.position.set(-0.24 + i * 0.12, 0.58, i % 2 ? 0.12 : -0.1);
      s.rotation.z = (i - 2) * 0.18;
      g.add(s);
    }
  },
  cap(g, color) {
    const m = new THREE.MeshLambertMaterial({ color: new THREE.Color(color) });
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.2, 0.72), m);
    c.position.y = 0.4;
    g.add(c);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.07, 0.34), m);
    brim.position.set(0, 0.32, 0.42);
    g.add(brim);
  },
  tophat(g, color) {
    const m = new THREE.MeshLambertMaterial({ color: new THREE.Color(color) });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.06, 20), m);
    brim.position.y = 0.36;
    g.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.5, 20), m);
    crown.position.y = 0.64;
    g.add(crown);
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.33, 0.33, 0.09, 20),
      new THREE.MeshLambertMaterial({ color: new THREE.Color('#c9a227') })
    );
    band.position.y = 0.45;
    g.add(band);
  },
  bun(g, color) {
    const m = new THREE.MeshLambertMaterial({ color: new THREE.Color(color) });
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.71, 0.16, 0.71), m);
    top.position.y = 0.38;
    g.add(top);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), m);
    b.position.set(0, 0.5, -0.28);
    g.add(b);
  },
  bob(g, color) {
    const m = new THREE.MeshLambertMaterial({ color: new THREE.Color(color) });
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.1, 0.74), m);
    top.position.y = 0.39;
    g.add(top);
    for (const s of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.7), m);
      side.position.set(s * 0.35, 0.22, 0);
      g.add(side);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.07), m);
    back.position.set(0, 0.22, -0.35);
    g.add(back);
  },
};

// A blocky, Roblox-proportioned character built from boxes.
export function makeAvatar(def = {}) {
  const s = def.height || 1;
  const shirt = def.shirt || '#3a6ea5';
  const pants = def.pants || '#2b2f3a';
  const skin = def.skin || SKIN_DEFAULT;
  const group = new THREE.Group();

  const limbMat = new THREE.MeshLambertMaterial({ color: new THREE.Color(skin) });
  const shirtMat = new THREE.MeshLambertMaterial({ color: new THREE.Color(shirt) });
  const pantsMat = new THREE.MeshLambertMaterial({ color: new THREE.Color(pants) });

  const body = new THREE.Group();
  group.add(body);

  const legs = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.19, 0.8, 0);
    const l = box(0.32, 0.8, 0.34, pants, 0, -0.4, 0, { material: pantsMat });
    pivot.add(l);
    const shoe = box(0.34, 0.14, 0.42, '#22242b', 0, -0.75, 0.03);
    pivot.add(shoe);
    body.add(pivot);
    legs.push(pivot);
  }

  const torso = box(0.92, 0.95, 0.44, shirt, 0, 1.275, 0, { material: shirtMat });
  body.add(torso);

  if (def.jacket) {
    const jm = new THREE.MeshLambertMaterial({ color: new THREE.Color(def.jacket) });
    for (const side of [-1, 1]) {
      body.add(box(0.2, 0.9, 0.47, def.jacket, side * 0.36, 1.29, 0, { material: jm }));
    }
  }
  if (def.undershirt) {
    body.add(box(0.3, 0.6, 0.02, def.undershirt, 0, 1.3, 0.23));
  }

  const arms = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.58, 1.66, 0);
    const upper = box(0.26, 0.5, 0.3, shirt, 0, -0.25, 0, { material: shirtMat });
    const lower = box(0.24, 0.42, 0.28, skin, 0, -0.68, 0, { material: limbMat });
    pivot.add(upper, lower);
    body.add(pivot);
    arms.push(pivot);
  }

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.72, 0);
  const head = box(0.66, 0.66, 0.66, skin, 0, 0.33, 0, { material: limbMat });
  headPivot.add(head);
  const faces = {};
  const blinks = {};
  const talks = {};
  const exprList = ['smile', 'grin', 'angry', 'shock', 'flat', 'smug'];
  for (const e of exprList) {
    faces[e] = drawFace(e);
    blinks[e] = drawFace(e, true);
    talks[e] = [faces[e], drawFace(e, false, 0.5), drawFace(e, false, 1)];
  }
  const faceMat = new THREE.MeshLambertMaterial({
    map: faces[def.face || 'smile'],
    transparent: true,
    depthWrite: false,
  });
  const faceMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.64), faceMat);
  faceMesh.position.set(0, 0.33, 0.331);
  headPivot.add(faceMesh);

  const hairGroup = new THREE.Group();
  hairGroup.position.y = 0.33;
  (HAIR[def.hairStyle] || HAIR.bob)(hairGroup, def.hair || '#3b2a1e');
  headPivot.add(hairGroup);
  body.add(headPivot);

  const anchors = {
    head: new THREE.Object3D(),
    handR: new THREE.Object3D(),
  };
  anchors.head.position.set(0, 0.33, 0);
  headPivot.add(anchors.head);
  anchors.handR.position.set(0, -0.9, 0);
  arms[1].add(anchors.handR);

  group.scale.setScalar(s);
  const bounds = new THREE.Box3().setFromObject(group);

  const state = { face: def.face || 'smile' };

  // deterministic blink rhythm, so a character looks the same on every machine
  let seed = 0;
  for (const ch of String(def.skin || def.shirt || '')) seed = (seed * 31 + ch.charCodeAt(0)) % 997;
  const blinkPeriod = 2.4 + (seed % 120) / 100;

  function update(t, mode = 'idle', phase = 0, talking = false) {
    const p = phase + t;
    const blinking = (t + (seed % 200) / 100) % blinkPeriod > blinkPeriod - 0.12;
    let map = blinking ? blinks[state.face] : faces[state.face];
    if (talking && !blinking) map = talks[state.face][Math.floor(p * 9) % 3];
    if (faceMat.map !== map) faceMat.map = map;

    let swing = 0, armSwing = 0, bounce = 0, lean = 0, armOut = [0, 0], armLift = [0, 0];
    if (mode === 'walk') {
      swing = Math.sin(p * 6.4) * 0.62;
      armSwing = -Math.sin(p * 6.4) * 0.5;
      bounce = Math.abs(Math.sin(p * 6.4)) * 0.035;
    } else if (mode === 'run') {
      swing = Math.sin(p * 10) * 0.9;
      armSwing = -Math.sin(p * 10) * 0.9;
      bounce = Math.abs(Math.sin(p * 10)) * 0.07;
      lean = 0.14;
    } else if (mode === 'jump') {
      swing = -0.5;
      armLift = [-0.9, -0.9];
    } else if (mode === 'point') {
      armLift = [0, -1.55];
      armOut = [0, 0.25];
    } else if (mode === 'shrug') {
      armOut = [-0.55, 0.55];
      armLift = [-0.35, -0.35];
    } else if (mode === 'cheer') {
      armLift = [-2.5, -2.5];
      armOut = [-0.2, 0.2];
    } else if (mode === 'cower') {
      lean = 0.22;
      armLift = [-2.1, -2.1];
      swing = 0.15;
    } else {
      // idle breathing
      bounce = Math.sin(t * 1.6) * 0.008;
      armSwing = Math.sin(t * 1.2) * 0.05;
    }
    legs[0].rotation.x = swing;
    legs[1].rotation.x = -swing;
    arms[0].rotation.x = armSwing + armLift[0];
    arms[1].rotation.x = -armSwing + armLift[1];
    arms[0].rotation.z = armOut[0];
    arms[1].rotation.z = -armOut[1];
    body.position.y = bounce;
    torso.rotation.x = lean;
    headPivot.rotation.x = -lean * 0.5;
    headPivot.rotation.y = Math.sin(t * 0.9) * 0.06;
    if (talking) {
      // a small nod on every syllable, so the line feels performed
      bounce += Math.sin(p * 9) * 0.012;
      headPivot.rotation.x += Math.sin(p * 9) * 0.05;
    }
  }

  return {
    group,
    height: bounds.max.y - bounds.min.y,
    parts: { body, torso, headPivot, arms, legs },
    anchors,
    update,
    setFace(name) {
      // just remember it: update() picks the right mouth and blink on top
      state.face = faces[name] ? name : 'smile';
    },
  };
}
