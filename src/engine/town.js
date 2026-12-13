import * as THREE from 'three';
import { box, prism, signTexture, canvasTexture, skyTexture, mulberry32, lerp } from './util.js';

const PASTEL = ['#ffe0a8', '#bfe4bb', '#ffccb3', '#d6c9f0', '#f5f1e2', '#b9e0f0', '#ffd2dd'];
const ROOFS = ['#b9503a', '#7f4530', '#3a6280', '#6d5280', '#a84a35'];

const ROOF_HOUSE = { x: 7.8, z: -1, w: 6, h: 3.55, d: 6 };

export function buildTown(scene, seed = 7, theme = 'plaza', preset = {}) {
  const rng = mulberry32(seed);
  const root = new THREE.Group();
  scene.add(root);

  scene.background = theme === 'dusk'
    ? canvasTexture(64, 512, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#6673b8');
        g.addColorStop(0.55, '#c97e7a');
        g.addColorStop(0.8, '#f2a56b');
        g.addColorStop(1, '#ffd9a3');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      })
    : skyTexture();

  // --- ground -------------------------------------------------------------
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(300, 300),
    new THREE.MeshLambertMaterial({ color: '#79b457' })
  );
  grass.rotation.x = -Math.PI / 2;
  grass.receiveShadow = true;
  root.add(grass);

  const paving = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#d9d2c3';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#c3bba9';
    ctx.lineWidth = 3;
    for (let i = 0; i <= w; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = `rgba(120,112,98,${0.03 + rng() * 0.05})`;
      ctx.fillRect(rng() * w, rng() * h, 4 + rng() * 10, 4 + rng() * 10);
    }
  });
  paving.wrapS = paving.wrapT = THREE.RepeatWrapping;
  paving.repeat.set(6, 5);
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(26, 20), new THREE.MeshLambertMaterial({ map: paving }));
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(0, 0.01, -2);
  plaza.receiveShadow = true;
  root.add(plaza);

  const road = new THREE.Mesh(new THREE.PlaneGeometry(110, 9), new THREE.MeshLambertMaterial({ color: '#4f525b' }));
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.02, -13.5);
  road.receiveShadow = true;
  root.add(road);

  for (let x = -52; x < 52; x += 7) {
    root.add(box(4, 0.02, 0.34, '#efe9d8', x, 0.045, -13.5, { cast: false, receive: false }));
  }
  for (const z of [-8.7, -18.3]) {
    root.add(box(110, 0.22, 1.7, '#cec7b7', 0, 0.11, z));
  }

  // --- houses -------------------------------------------------------------
  function house(x, z, w, h, d, roofColor, bodyColor, rotY = 0, detail = true) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    g.add(box(w, h, d, bodyColor, 0, h / 2, 0));
    const rf = prism(w * 1.14, h * 0.5, d * 1.14, roofColor);
    rf.position.y = h;
    rf.castShadow = true;
    g.add(rf);

    if (detail) {
      g.add(box(w * 0.19, h * 0.44, 0.12, '#6b4a33', 0, h * 0.22, d / 2 + 0.04));
      g.add(box(w * 0.26, h * 0.48, 0.06, '#faf7ee', 0, h * 0.22, d / 2 + 0.02, { cast: false }));
      const glass = new THREE.MeshLambertMaterial({ color: '#7fc6e8', emissive: '#1d4a63', emissiveIntensity: 0.25 });
      for (const sx of [-1, 1]) {
        g.add(box(w * 0.24, h * 0.26, 0.06, '#faf7ee', sx * w * 0.3, h * 0.66, d / 2 + 0.02, { cast: false }));
        const win = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.18, h * 0.18), glass);
        win.position.set(sx * w * 0.3, h * 0.66, d / 2 + 0.06);
        g.add(win);
      }
      g.add(box(w * 0.1, h * 0.46, d * 0.1, '#a8564a', w * 0.3, h + h * 0.32, -d * 0.22));
      // awning strips so the walls are not flat colour
      g.add(box(w * 0.62, 0.14, 0.5, '#f4ede0', 0, h * 0.52, d / 2 + 0.22));
    }
    root.add(g);
    return g;
  }

  // close houses that frame the plaza
  house(-14.5, -2.5, 9, 7.2, 9, ROOFS[0], PASTEL[0], 0.16);
  house(16, -1.5, 8.5, 6.4, 9, ROOFS[3], PASTEL[3], -0.12);
  // back row along the road
  const back = [
    [-19, -21, 9, 6.4, 8], [-9, -22, 8, 5.6, 7], [0.5, -23, 8.5, 7, 7.5],
    [10, -21.5, 9, 5.8, 8], [20, -20, 8, 5.2, 7],
  ];
  back.forEach(([x, z, w, h, d], i) => house(x, z, w, h, d, ROOFS[i % ROOFS.length], PASTEL[(i + 2) % PASTEL.length], (rng() - 0.5) * 0.14));
  for (let i = 0; i < 8; i++) {
    house(-52 + i * 14 + rng() * 4, -32 - rng() * 8, 9, 6 + rng() * 3, 8, ROOFS[i % ROOFS.length], '#e7e1d4', 0, false);
  }

  // --- the low building Neo stands on -------------------------------------
  const roofHouse = new THREE.Group();
  roofHouse.position.set(ROOF_HOUSE.x, 0, ROOF_HOUSE.z);
  const RH = ROOF_HOUSE;
  roofHouse.add(box(RH.w, RH.h, RH.d, '#f3dcbc', 0, RH.h / 2, 0));
  roofHouse.add(box(RH.w + 0.35, 0.3, RH.d + 0.35, '#c9705a', 0, RH.h + 0.05, 0));
  roofHouse.add(box(RH.w - 0.2, 0.12, RH.d - 0.2, '#d8cbb4', 0, RH.h + 0.22, 0, { cast: false }));
  // trim + door + window so it reads as a building from below
  roofHouse.add(box(RH.w * 0.2, 2.1, 0.12, '#6b4a33', -RH.w * 0.22, 1.05, RH.d / 2 + 0.03));
  roofHouse.add(box(1.5, 1.2, 0.12, '#8fd4ef', RH.w * 0.22, 2.1, RH.d / 2 + 0.03));
  roofHouse.add(box(RH.w * 0.86, 0.16, 0.5, '#e8dcc6', 0, 0.45, RH.d / 2 + 0.2));
  roofHouse.add(box(RH.w + 0.4, 0.18, RH.d + 0.4, '#e8dcc6', 0, 0.09, 0, { cast: false }));
  root.add(roofHouse);

  // --- archway sign -------------------------------------------------------
  const arch = new THREE.Group();
  arch.position.set(0, 0, -10.2);
  for (const sx of [-1, 1]) {
    arch.add(box(0.8, 5.4, 0.8, '#f2e8d2', sx * 4.1, 2.7, 0));
    arch.add(box(1.05, 0.32, 1.05, '#d8c8a8', sx * 4.1, 5.25, 0));
    arch.add(box(1.05, 0.3, 1.05, '#d8c8a8', sx * 4.1, 0.15, 0));
  }
  const boardTex = signTexture(['IN THIS TOWN'], {
    width: 1024,
    height: 232,
    font: '118px Anton',
    bg: '#f7efdc',
    fg: '#2a2118',
  });
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 1.9, 0.36),
    [
      new THREE.MeshLambertMaterial({ color: '#f7efdc' }),
      new THREE.MeshLambertMaterial({ color: '#f7efdc' }),
      new THREE.MeshLambertMaterial({ color: '#f7efdc' }),
      new THREE.MeshLambertMaterial({ color: '#f7efdc' }),
      new THREE.MeshLambertMaterial({ map: boardTex }),
      new THREE.MeshLambertMaterial({ color: '#f7efdc' }),
    ]
  );
  board.position.set(0, 4.1, 0);
  board.castShadow = true;
  arch.add(board);
  root.add(arch);

  const trees = [];
  const flags = [];
  const birds = [];

  // --- trees, lamps, benches, bushes --------------------------------------
  function tree(x, z, s = 1) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 2.4, 7), new THREE.MeshLambertMaterial({ color: '#8b6142' }));
    trunk.position.y = 1.2;
    trunk.castShadow = true;
    g.add(trunk);
    const leaf = new THREE.MeshLambertMaterial({ color: '#4f9c48' });
    const leaf2 = new THREE.MeshLambertMaterial({ color: '#62b356' });
    for (let i = 0; i < 3; i++) {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(1.7 - i * 0.28, 8, 6), i % 2 ? leaf2 : leaf);
      ball.position.set((rng() - 0.5) * 0.7, 2.8 + i * 1.0, (rng() - 0.5) * 0.7);
      ball.castShadow = true;
      g.add(ball);
    }
    g.scale.setScalar(s);
    root.add(g);
    trees.push(g);
    return g;
  }
  [[-8.5, -6.5, 1.05], [8.5, -6.8, 1.0], [-19, 3, 1.15], [17.5, 3.5, 1.1], [-4.5, 6.8, 0.9]].forEach(([x, z, s]) => tree(x, z, s));

  function lamp(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 4.2, 6), new THREE.MeshLambertMaterial({ color: '#3d4450' }));
    pole.position.y = 2.1;
    pole.castShadow = true;
    g.add(pole);
    g.add(box(0.9, 0.12, 0.12, '#3d4450', 0.4, 4.15, 0));
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshLambertMaterial({ color: '#fff6cf', emissive: '#ffe9a8', emissiveIntensity: theme === 'dusk' ? 2.0 : 0.6 }));
    bulb.position.set(0.8, 4.0, 0);
    g.add(bulb);
    root.add(g);
  }
  lamp(-5.2, 2.6); lamp(5.2, 3.4); lamp(-11.5, -7.5); lamp(11.5, -7.5);

  function bench(x, z, rot) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    const wood = new THREE.MeshLambertMaterial({ color: '#b1764c' });
    g.add(box(2, 0.12, 0.7, '#b1764c', 0, 0.55, 0, { material: wood }));
    g.add(box(2, 0.55, 0.12, '#b1764c', 0, 0.85, -0.3, { material: wood }));
    for (const sx of [-1, 1]) g.add(box(0.12, 0.55, 0.6, '#4a4f58', sx * 0.85, 0.28, 0));
    root.add(g);
  }
  bench(-3.4, 1.4, 0.1); bench(2.6, 1.2, -0.15);

  function bush(x, z, s = 1) {
    const g = new THREE.Group();
    const m = new THREE.MeshLambertMaterial({ color: '#489544' });
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.55 - i * 0.08, 7, 5), m);
      b.position.set((i - 1) * 0.55, 0.4 + i * 0.12, (rng() - 0.5) * 0.3);
      b.castShadow = true;
      g.add(b);
    }
    g.position.set(x, 0, z);
    g.scale.setScalar(s);
    root.add(g);
  }
  [[-4.6, -7.2], [4.4, -7.6], [-10, 5], [13.5, 3.4], [-6.2, 3.2]].forEach(([x, z]) => bush(x, z, 0.9 + rng() * 0.3));

  // small planters near the action, so the foreground is not bare pavement
  for (const [x, z] of [[-2.4, -1.4], [2.2, -0.6], [-4.2, 2.4]]) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.add(box(1.1, 0.55, 1.1, '#c8875d', 0, 0.28, 0));
    const m = new THREE.MeshLambertMaterial({ color: '#4f9c48' });
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.26, 6, 5), m);
      b.position.set((rng() - 0.5) * 0.6, 0.62 + rng() * 0.12, (rng() - 0.5) * 0.6);
      g.add(b);
    }
    root.add(g);
  }


  // --- per-story environment dressing -------------------------------------
  // The town re-dresses itself for the episode: market stalls for sharing tales,
  // bunting for a shouting-at-noon festival, string lights for a hushed dusk.
  function stripeTexture(a, b) {
    return canvasTexture(128, 64, (ctx, w, h) => {
      for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? a : b; ctx.fillRect((w / 8) * i, 0, w / 8, h); }
    });
  }
  function stall(x, z, rotY, c1, c2) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    for (const [px, pz] of [[-1.15, -0.7], [1.15, -0.7], [-1.15, 0.7], [1.15, 0.7]])
      g.add(box(0.14, 2.3, 0.14, '#8b6142', px, 1.15, pz));
    g.add(box(2.6, 0.14, 1.7, '#a9764f', 0, 1.0, 0));
    g.add(box(2.6, 0.5, 1.6, '#96683f', 0, 0.55, 0));
    const awn = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.1, 2.1),
      new THREE.MeshLambertMaterial({ map: stripeTexture(c1, c2) }));
    awn.position.set(0, 2.45, 0.15);
    awn.rotation.x = -0.32;
    awn.castShadow = true;
    g.add(awn);
    // crates of round fruit on the counter
    for (const cx of [-0.75, 0.1, 0.85]) {
      g.add(box(0.62, 0.3, 0.5, '#b98a5a', cx, 1.22, 0.35));
      for (let i = 0; i < 5; i++) {
        const f = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6),
          new THREE.MeshLambertMaterial({ color: ['#e8862e', '#d63b3b', '#7fb069'][(i + Math.round(cx * 10)) % 3 < 0 ? 0 : (i + Math.abs(Math.round(cx * 10))) % 3] }));
        f.position.set(cx - 0.18 + (i % 3) * 0.18, 1.42, 0.28 + Math.floor(i / 3) * 0.18);
        f.castShadow = true;
        g.add(f);
      }
    }
    root.add(g);
    return g;
  }
  function triangleFlag(color) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.19, 0, 0, 0.19, 0, 0, 0, -0.44, 0], 3));
    geo.setIndex([0, 1, 2]);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
    m.castShadow = false;
    return m;
  }
  function bunting(x1, y1, z1, x2, y2, z2, sag, n) {
    const cols = ['#e8574b', '#f6b73c', '#4fae62', '#3f8fd2', '#9b7bd4', '#ef7aa5'];
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const f = triangleFlag(cols[i % cols.length]);
      f.position.set(lerp(x1, x2, u), lerp(y1, y2, u) - Math.sin(u * Math.PI) * sag, lerp(z1, z2, u));
      root.add(f);
      flags.push({ o: f, ph: i * 0.7, amp: 0.22 });
    }
  }
  function bulbString(x1, y1, z1, x2, y2, z2, sag, n) {
    const mat = new THREE.MeshLambertMaterial({ color: '#ffe9bb', emissive: '#ffcf8a', emissiveIntensity: 1.8 });
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mat);
      b.position.set(lerp(x1, x2, u), lerp(y1, y2, u) - Math.sin(u * Math.PI) * sag - 0.08, lerp(z1, z2, u));
      root.add(b);
    }
  }
  function crates(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.add(box(1.1, 1.1, 1.1, '#b98a5a', 0, 0.55, 0));
    g.add(box(0.9, 0.9, 0.9, '#a87c50', 0.35, 1.55, 0.1));
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.0, 10),
      new THREE.MeshLambertMaterial({ color: '#96683f' }));
    barrel.position.set(1.15, 0.5, 0.3);
    barrel.castShadow = true;
    g.add(barrel);
    root.add(g);
  }
  if (theme === 'market') {
    stall(-4.9, 1.0, Math.PI / 2 - 0.3, '#e8574b', '#f7efdc');
    stall(-4.9, -3.4, Math.PI / 2 - 0.15, '#3f8fd2', '#f7efdc');
    stall(4.9, 0.6, -Math.PI / 2 + 0.3, '#4fae62', '#f7efdc');
    stall(4.9, -3.8, -Math.PI / 2 + 0.15, '#f6b73c', '#f7efdc');
  } else if (theme === 'festival') {
    bunting(-5, 4.9, -4.6, 5, 4.9, -4.6, 0.5, 11);
    bunting(-4.1, 5.6, -9.8, 4.1, 5.6, -9.8, 0.35, 9);
    bulbString(-4.1, 5.4, -9.8, 4.1, 5.4, -9.8, 0.4, 9);
  } else if (theme === 'dusk') {
    bulbString(-4.1, 5.5, -9.8, 4.1, 5.5, -9.8, 0.45, 9);
    bulbString(-5, 4.7, -4.6, 5, 4.7, -4.6, 0.45, 11);
    crates(-5.8, -5.2);
  } else {
    crates(-6.0, 3.4);
    crates(6.2, -5.4);
  }

  // --- birds crossing the sky (ambient life in every theme) ----------------
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Group();
    const bodyM = new THREE.MeshLambertMaterial({ color: '#40506b' });
    const bd = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.16), bodyM);
    b.add(bd);
    const wings = [];
    for (const s of [-1, 1]) {
      const piv = new THREE.Group();
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.05, 0.05), bodyM);
      w.position.x = s * 0.45;
      piv.add(w);
      b.add(piv);
      wings.push({ piv, s });
    }
    b.scale.setScalar(1.5);
    b.userData = { baseX: -55 + i * 38, y: 11 + i * 2, z: -17 - i * 4, speed: 2.2 + i * 0.5, wings, ph: i * 2.1 };
    root.add(b);
    birds.push(b);
  }

  // --- clouds -------------------------------------------------------------
  const clouds = [];
  const cloudMat = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#eaf4ff', emissiveIntensity: 0.4 });
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group();
    const n = 3 + Math.floor(rng() * 3);
    for (let j = 0; j < n; j++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(1.5 + rng() * 1.4, 8, 6), cloudMat);
      b.position.set((j - n / 2) * 2.3 + rng(), rng() * 0.9, rng() * 1.5);
      b.scale.y = 0.6;
      g.add(b);
    }
    g.position.set(-50 + rng() * 100, 18 + rng() * 10, -50 + rng() * 26);
    g.userData.baseX = g.position.x;
    g.userData.speed = 0.25 + rng() * 0.3;
    root.add(g);
    clouds.push(g);
  }

  // --- distant hills ------------------------------------------------------
  const hillMat = new THREE.MeshLambertMaterial({ color: '#6fae66' });
  for (let i = 0; i < 7; i++) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(16 + rng() * 10, 12, 8), hillMat);
    h.position.set(-90 + i * 30 + rng() * 12, -9 - rng() * 4, -86 - rng() * 20);
    h.scale.y = 0.5;
    root.add(h);
  }

  // --- story props --------------------------------------------------------
  const props = {};

  const tile = box(0.75, 0.16, 0.6, '#b5563f', RH.x - 0.6, RH.h + 0.4, RH.z + 2.4);
  root.add(tile);
  props.tile = tile;

  const chest = new THREE.Group();
  const goldMat = new THREE.MeshLambertMaterial({ color: '#f2b632', emissive: '#7a5200', emissiveIntensity: 0.25 });
  chest.add(box(1.2, 0.75, 0.9, '#f2b632', 0, 0.38, 0, { material: goldMat }));
  chest.add(box(1.26, 0.18, 0.96, '#ffd25e', 0, 0.81, 0));
  chest.add(box(0.15, 0.9, 0.94, '#c98f1a', 0, 0.46, 0, { cast: false }));
  chest.scale.setScalar(0.78);
  chest.position.set(1.5, 0, 4.2);
  chest.visible = false;
  root.add(chest);
  props.chest = chest;

  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), new THREE.MeshLambertMaterial({ color: '#e8474b' }));
  ball.position.set(-1.5, 1.1, 3.2);
  ball.castShadow = true;
  ball.visible = false;
  root.add(ball);
  props.ball = ball;

  const defaults = {};
  for (const [name, obj] of Object.entries(props)) {
    defaults[name] = { p: obj.position.clone(), r: obj.rotation.clone(), show: obj.visible };
  }

  function resetProps() {
    for (const [name, obj] of Object.entries(props)) {
      obj.position.copy(defaults[name].p);
      obj.rotation.copy(defaults[name].r);
      obj.visible = defaults[name].show;
    }
  }

  function update(t) {
    for (const c of clouds) {
      c.position.x = ((((c.userData.baseX + t * c.userData.speed + 50) % 100) + 100) % 100) - 50;
    }
    trees.forEach((g, i) => {
      g.rotation.z = Math.sin(t * 1.2 + i * 1.7) * 0.02;
      g.rotation.x = Math.cos(t * 0.9 + i * 2.3) * 0.012;
    });
    for (const f of flags) f.o.rotation.z = Math.sin(t * 2.3 + f.ph) * f.amp;
    for (const b of birds) {
      const u = b.userData;
      b.position.set(((((u.baseX + t * u.speed + 60) % 120) + 120) % 120) - 60, u.y + Math.sin(t * 0.7 + u.ph) * 0.5, u.z);
      const flap = 0.55 + Math.sin(t * 9 + u.ph) * 0.5;
      for (const w of u.wings) w.piv.rotation.z = w.s * flap;
    }
  }

  return { root, props, resetProps, update, roof: RH };
}
