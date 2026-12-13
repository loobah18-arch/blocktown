// "The Empty Chest" — a 20s brick-toy style mini film in Opuscar's demo format:
// window.render(t) is a pure function of time; core/render/video.mjs drives it.
// Beats: keeper's ground rule (crash-zoom) -> tile falls -> hero drops an empty
// chest -> by his own rule it is the keeper's. Captions are drawn on #ov.
import * as THREE from 'three';

const stage = document.getElementById('stage');
const ov = document.getElementById('ov');
const octx = ov.getContext('2d');
const W = window.innerWidth, H = window.innerHeight;
ov.width = W; ov.height = H;
ov.style.width = W + 'px'; ov.style.height = H + 'px';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#a8c8e0');
scene.fog = new THREE.Fog('#a8c8e0', 18, 40);
const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 100);

const hemi = new THREE.HemisphereLight('#cdeaff', '#7a9c5a', 0.9);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff2d8', 2.2);
sun.position.set(6, 10, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -8; sun.shadow.camera.right = 8;
sun.shadow.camera.top = 8; sun.shadow.camera.bottom = -8;
scene.add(sun);

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const easeIn = (t) => { t = clamp01(t); return t * t * t; };
const easeOut = (t) => { t = clamp01(t); return 1 - Math.pow(1 - t, 3); };
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
const brickMat = (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.32, metalness: 0 });

function studTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#58a83c';
  x.fillRect(0, 0, 128, 128);
  x.fillStyle = '#4c9a34';
  x.beginPath(); x.arc(32, 32, 15, 0, 7); x.fill();
  x.beginPath(); x.arc(96, 96, 15, 0, 7); x.fill();
  x.fillStyle = '#67b84c';
  x.beginPath(); x.arc(30, 30, 10, 0, 7); x.fill();
  x.beginPath(); x.arc(94, 94, 10, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(14, 14);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const base = new THREE.Mesh(new THREE.BoxGeometry(20, 0.35, 15),
  new THREE.MeshStandardMaterial({ map: studTexture(), roughness: 0.35 }));
base.position.set(0, -0.18, 1);
base.receiveShadow = true;
scene.add(base);

// backdrop desk props: book stack + teapot-ish spheres far behind
for (let i = 0; i < 3; i++) {
  const book = new THREE.Mesh(new THREE.BoxGeometry(3.4 - i * 0.4, 0.5, 2.4),
    brickMat(['#7a4a6b', '#3a6280', '#a84a35'][i]));
  book.position.set(-5.5, 0.25 + i * 0.52, -5.5);
  book.rotation.y = i * 0.18;
  book.castShadow = book.receiveShadow = true;
  scene.add(book);
}
const teapot = new THREE.Group();
const tpMat = brickMat('#e8e2d4');
const tpBody = new THREE.Mesh(new THREE.SphereGeometry(0.9, 20, 14), tpMat);
tpBody.scale.set(1, 0.78, 1);
tpBody.castShadow = true;
teapot.add(tpBody);
const tpSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 0.9, 10), tpMat);
tpSpout.position.set(-0.95, 0.25, 0);
tpSpout.rotation.z = 0.7;
teapot.add(tpSpout);
teapot.position.set(5.6, 0.75, -4.6);
scene.add(teapot);

function faceTexture(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.clearRect(0, 0, 256, 256);
  x.fillStyle = '#241a12';
  x.strokeStyle = '#241a12';
  x.lineCap = 'round';
  const eye = (ex) => {
    x.beginPath(); x.ellipse(ex, 118, 17, 22, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#fff';
    x.beginPath(); x.arc(ex - 6, 110, 5, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#241a12';
  };
  eye(84); eye(172);
  x.lineWidth = 12;
  if (kind === 'smug') {
    x.beginPath(); x.moveTo(60, 96); x.lineTo(108, 92); x.stroke();
    x.beginPath(); x.moveTo(96, 188); x.quadraticCurveTo(132, 214, 166, 180); x.stroke();
  } else if (kind === 'shock') {
    x.beginPath(); x.ellipse(128, 196, 20, 26, 0, 0, Math.PI * 2); x.fill();
  } else if (kind === 'grin') {
    x.beginPath(); x.moveTo(88, 172); x.quadraticCurveTo(128, 232, 168, 172);
    x.quadraticCurveTo(128, 196, 88, 172); x.fill();
  } else {
    x.lineWidth = 13;
    x.beginPath(); x.arc(128, 168, 40, Math.PI * 0.18, Math.PI * 0.82); x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const FACE_TEX = {};
for (const k of ['smug', 'shock', 'grin', 'smile', 'flat']) FACE_TEX[k] = faceTexture(k === 'flat' ? 'smile' : k);

function box(w, h, d, hex, x = 0, y = 0, z = 0, parent = scene) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), brickMat(hex));
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

function person({ body, skin, hat, face, x, z, s = 1, jacket = null }) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  scene.add(g);
  box(0.3, 0.55, 0.34, '#2b2f3a', -0.17, 0.28, 0, g);
  box(0.3, 0.55, 0.34, '#2b2f3a', 0.17, 0.28, 0, g);
  box(0.92, 0.95, 0.44, body, 0, 1.02, 0, g);
  if (jacket) {
    box(0.2, 0.9, 0.47, jacket, -0.36, 1.04, 0, g);
    box(0.2, 0.9, 0.47, jacket, 0.36, 1.04, 0, g);
    box(0.3, 0.85, 0.02, '#f7f3e8', 0, 1.04, 0.235, g);
  }
  const armL = new THREE.Group(); armL.position.set(-0.58, 1.42, 0); g.add(armL);
  box(0.24, 0.8, 0.28, body, 0, -0.4, 0, armL);
  const armR = new THREE.Group(); armR.position.set(0.58, 1.42, 0); g.add(armR);
  box(0.24, 0.8, 0.28, body, 0, -0.4, 0, armR);
  const head = box(0.66, 0.66, 0.66, skin, 0, 1.82, 0, g);
  const faceMat = new THREE.MeshBasicMaterial({ map: FACE_TEX[face], transparent: true });
  const faceMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.64), faceMat);
  faceMesh.position.set(0, 1.82, 0.335);
  g.add(faceMesh);
  if (hat === 'tophat') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.06, 20), brickMat('#1f1a17'));
    brim.position.set(0, 2.18, 0); brim.castShadow = true; g.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.5, 20), brickMat('#1f1a17'));
    crown.position.set(0, 2.44, 0); crown.castShadow = true; g.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.335, 0.09, 20), brickMat('#c9a227'));
    band.position.set(0, 2.26, 0); g.add(band);
  } else {
    box(0.72, 0.18, 0.72, body, 0, 2.2, 0, g);
    box(0.6, 0.06, 0.36, body, 0, 2.12, 0.48, g);
  }
  return { g, armL, armR, faceMat, head };
}

const keeper = person({ body: '#2a2a33', skin: '#f0b98a', hat: 'tophat', face: 'smug', x: -1.7, z: -0.6, s: 1.08, jacket: '#ffcf3f' });
const hero = person({ body: '#2f4a6b', skin: '#f1c27d', hat: 'cap', face: 'grin', x: 1.9, z: 0.9 });
person({ body: '#c0392b', skin: '#e0a97c', hat: 'cap', face: 'flat', x: -3.4, z: 1.4, s: 0.92 });
person({ body: '#2e8b57', skin: '#b98159', hat: 'cap', face: 'flat', x: 3.6, z: -1.2, s: 0.95 });

const tile = box(0.8, 0.18, 0.6, '#b5563f', -0.4, 5, -0.2);
const chest = new THREE.Group();
chest.position.set(0.4, 5, 0.6);
scene.add(chest);
box(1.25, 0.85, 0.95, '#f2b632', 0, 0.43, 0, chest);
box(1.32, 0.2, 1.0, '#ffd25e', 0, 0.95, 0, chest);
box(0.16, 0.95, 0.98, '#c98f1a', 0, 0.48, 0, chest);

const confetti = [];
{
  const rnd = mulberry(7);
  const cols = ['#ffd21f', '#e8574b', '#4fae62', '#3f8fd2', '#ef7aa5'];
  for (let i = 0; i < 26; i++) {
    const m = box(0.16, 0.24, 0.05, cols[i % cols.length], 0, -5, 0);
    confetti.push({ m, vx: (rnd() - 0.5) * 3.4, vy: 2.2 + rnd() * 2.2, vz: (rnd() - 0.5) * 3.4, spin: (rnd() - 0.5) * 14, ph: rnd() * 6 });
  }
}

const LINES = [
  'In this town, anything that hits the ground belongs to Mister Buck.',
  'Then a roof tile fell. Right in front of him.',
  'So I put an empty chest on the ground.',
  'By his own rule, it was his. He got nothing.',
];
const STARTS = [0, 5, 9, 15];
function segAt(t) {
  let i = 0;
  for (let k = 0; k < STARTS.length; k++) if (t >= STARTS[k]) i = k;
  return i;
}
function drawCaptions(t) {
  octx.clearRect(0, 0, W, H);
  const i = segAt(t);
  const next = STARTS[i + 1] ?? 20;
  const local = t - STARTS[i];
  const span = Math.max(1, next - STARTS[i]);
  const words = LINES[i].split(' ');
  const active = Math.min(words.length - 1, Math.floor((local / span) * words.length));
  const size = Math.round(H * 0.052);
  octx.font = `${size}px Anton, Impact, sans-serif`;
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';
  const gap = size * 0.3;
  const widths = words.map((w) => octx.measureText(w.toUpperCase()).width);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (words.length - 1);
  let x = W / 2 - total / 2;
  const y = H * 0.86;
  words.forEach((w, wi) => {
    octx.save();
    octx.translate(x + widths[wi] / 2, y);
    const pop = wi === active ? 1 + 0.16 * Math.exp(-((local / span) * words.length - wi) * 3) : 1;
    octx.scale(pop, pop);
    octx.lineJoin = 'round';
    octx.lineWidth = size * 0.17;
    octx.strokeStyle = '#120d08';
    octx.fillStyle = wi === active ? '#ffd21f' : '#ffffff';
    octx.strokeText(w.toUpperCase(), 0, 0);
    octx.fillText(w.toUpperCase(), 0, 0);
    octx.restore();
    x += widths[wi] + gap;
  });
}

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function setCam(pos, target) {
  camera.position.copy(pos);
  camera.lookAt(target);
}

window.DUR = 20;
window.render = (t) => {
  const seg = segAt(t);
  const local = t - STARTS[seg];
  // keeper faces + point arm
  keeper.faceMat.map = FACE_TEX[seg >= 3 ? 'flat' : t >= 6.1 && seg === 1 ? 'shock' : 'smug'];
  keeper.armR.rotation.x = -1.5 * smooth((t - 2.2) / 0.5) * (seg === 0 ? 1 : 0.35);
  keeper.g.position.y = Math.abs(Math.sin(t * 1.6)) * 0.02;
  // tile: falls during seg1, bounces once, rests
  if (seg === 0) {
    tile.position.set(-0.4, 5, -0.2);
    tile.rotation.set(0, 0, 0);
  } else {
    const u = clamp01((t - 5.2) / 0.9);
    let y = lerp(5, 0.1, u * u);
    if (t > 6.1) y += 0.14 * Math.exp(-(t - 6.1) * 3.5) * Math.abs(Math.sin((t - 6.1) * 13));
    tile.position.set(-0.4, y, -0.2);
    tile.rotation.set(u * 4.2, u * 2.0, u * 3.1);
  }
  // hero jumps in at seg2; chest drops at 10.2 and slides to keeper at seg3
  const heroIn = smooth((t - 9.2) / 1.1);
  hero.g.position.x = lerp(5.2, 1.9, heroIn);
  hero.g.position.y = t > 9.2 && t < 10.4 ? Math.sin((t - 9.2) / 1.2 * Math.PI) * 0.7 : 0;
  if (t < 10.2) {
    chest.position.set(0.4, 5, 0.6);
    chest.rotation.set(0, 0, 0);
  } else {
    const u = clamp01((t - 10.2) / 0.85);
    let y = lerp(5, 0, u * u);
    if (t > 11.05) y += 0.12 * Math.exp(-(t - 11.05) * 4) * Math.abs(Math.sin((t - 11.05) * 12));
    const slide = smooth((t - 15.2) / 1.4);
    chest.position.set(lerp(0.4, -0.95, slide), y, lerp(0.6, -0.35, slide));
    chest.rotation.set(0, lerp(0.2, 0.5, slide), 0);
  }
  // confetti burst at the twist
  for (const c of confetti) {
    const tau = t - 15.25;
    if (tau < 0) { c.m.position.y = -5; continue; }
    c.m.position.set(
      -0.9 + c.vx * tau,
      Math.max(0.12, 1.4 + c.vy * tau - 3.4 * tau * tau),
      -0.3 + c.vz * tau,
    );
    c.m.rotation.set(tau * c.spin, tau * c.spin * 0.7, c.ph);
  }
  // cameras: crash-zoom intro, low wide for the fall, medium for the chest, pull-back ending
  if (seg === 0) {
    const u = clamp01(local / 0.5);
    const d = lerp(4.6, 2.5, easeIn(u));
    const over = local > 0.5 ? Math.sin(Math.min(1, (local - 0.5) / 0.4) * Math.PI) * 0.12 : 0;
    setCam(V3(-1.7 + Math.sin(0) * 0, 1.9, -0.6 + d - over), V3(-1.7, 1.75, -0.6));
  } else if (seg === 1) {
    setCam(V3(0.4, 1.1, 6.4), V3(-0.4, 1.0, -0.4));
  } else if (seg === 2) {
    const u = smooth(local / 2);
    setCam(V3(lerp(1.2, 0.6, u), 1.9, lerp(6.2, 5.2, u)), V3(0.5, 1.1, 0.3));
  } else {
    const u = easeOut(local / Math.max(1, 20 - STARTS[3]));
    setCam(V3(lerp(0.2, 0.4, u), lerp(2.0, 3.4, u), lerp(5.2, 9.0, u)), V3(-0.6, 1.2, -0.3));
  }
  renderer.render(scene, camera);
  drawCaptions(t);
};
window.render(0);
window.READY = true;
