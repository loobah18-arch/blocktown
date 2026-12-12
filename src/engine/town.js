import * as THREE from 'three';
import { box, prism, signTexture, skyTexture, mulberry32 } from './util.js';

const PASTEL = ['#ffe6b3', '#c9e8c6', '#ffd3bd', '#d9cdf2', '#f4f1e6', '#bfe3f2', '#ffd9e2'];
const ROOFS = ['#c45a3c', '#8a4a34', '#3f6b8a', '#7a5c8a', '#b5503a'];

export function buildTown(scene, seed = 7) {
  const rng = mulberry32(seed);
  const root = new THREE.Group();
  scene.add(root);

  scene.background = skyTexture();

  // --- ground -------------------------------------------------------------
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(260, 260),
    new THREE.MeshLambertMaterial({ color: '#9ecb7d' })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  root.add(ground);

  const plaza = new THREE.Mesh(
    new THREE.PlaneGeometry(44, 26),
    new THREE.MeshLambertMaterial({ color: '#e5ded0' })
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(0, 0.01, -2);
  plaza.receiveShadow = true;
  root.add(plaza);

  // road behind the plaza, running left-right
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 8),
    new THREE.MeshLambertMaterial({ color: '#53565f' })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.02, -10);
  road.receiveShadow = true;
  root.add(road);

  for (let x = -44; x < 44; x += 6) {
    root.add(box(3.4, 0.02, 0.3, '#f0eee2', x, 0.04, -10, { cast: false, receive: false }));
  }

  // sidewalk along the road
  for (const z of [-5.6, -14.4]) {
    root.add(box(90, 0.22, 1.9, '#cfcabb', 0, 0.11, z, { receive: true }));
  }

  // --- houses -------------------------------------------------------------
  function house(x, z, w, h, d, roofColor, bodyColor, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const body = box(w, h, d, bodyColor, 0, h / 2, 0);
    g.add(body);
    const rf = prism(w * 1.12, h * 0.55, d * 1.12, roofColor);
    rf.position.y = h;
    rf.castShadow = true;
    g.add(rf);
    // door
    g.add(box(w * 0.2, h * 0.42, 0.1, '#6b4a33', 0, h * 0.21, d / 2 + 0.03));
    // windows
    const winMat = new THREE.MeshLambertMaterial({ color: '#8fd4ef', emissive: '#1d4a63', emissiveIntensity: 0.15 });
    for (const sx of [-1, 1]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.22, h * 0.24), winMat);
      win.position.set(sx * w * 0.28, h * 0.62, d / 2 + 0.04);
      g.add(win);
      g.add(box(w * 0.26, h * 0.28, 0.05, '#faf7ee', sx * w * 0.28, h * 0.62, d / 2 + 0.01, { cast: false }));
      win.position.z = d / 2 + 0.05;
    }
    // chimney
    g.add(box(w * 0.12, h * 0.5, d * 0.12, '#b0655a', w * 0.28, h + h * 0.28, -d * 0.2));
    root.add(g);
    return g;
  }

  const lots = [
    [-15, -19, 9, 6.2, 8], [-4.5, -21, 8, 5.4, 7], [5.5, -20, 8.5, 6.8, 7.5],
    [16, -18.5, 9, 5.6, 8], [-24, -17, 7, 4.8, 6.5], [25, -17, 7.5, 5.2, 6.5],
  ];
  lots.forEach(([x, z, w, h, d], i) => {
    house(x, z, w, h, d, ROOFS[i % ROOFS.length], PASTEL[i % PASTEL.length], (rng() - 0.5) * 0.12);
  });

  // far row, simple silhouettes
  for (let i = 0; i < 9; i++) {
    const x = -46 + i * 12 + rng() * 3;
    house(x, -34 - rng() * 6, 9, 6 + rng() * 3, 8, ROOFS[i % ROOFS.length], '#e7e1d4', 0);
  }

  // the low building Neo stands on (flat roof, near the plaza)
  const roofHouse = house(-7.5, 2.2, 6.5, 3.4, 6, '#a8503a', '#f6dfc0', 0.06);
  roofHouse.children.forEach((c) => { if (c.type === 'Mesh' && c.geometry.type !== 'BoxGeometry') c.visible = false; });
  const flatRoof = box(6.8, 0.25, 6.3, '#c9705a', 0, 3.45, 0);
  roofHouse.children.forEach((c) => { if (c.type === 'Mesh' && c.geometry.type === 'BufferGeometry') c.visible = false; });
  roofHouse.add(flatRoof);
  roofHouse.add(box(6.7, 0.12, 6.2, '#e0d5c4', 0, 3.58, 0, { cast: false }));

  // --- archway sign -------------------------------------------------------
  const arch = new THREE.Group();
  arch.position.set(0, 0, -6.4);
  const postMat = new THREE.MeshLambertMaterial({ color: '#f2e8d2' });
  for (const sx of [-1, 1]) {
    arch.add(box(0.75, 5.2, 0.75, '#f2e8d2', sx * 4.6, 2.6, 0, { material: postMat }));
    arch.add(box(0.95, 0.35, 0.95, '#d8c8a8', sx * 4.6, 0.18, 0));
    arch.add(box(0.95, 0.3, 0.95, '#d8c8a8', sx * 4.6, 5.1, 0));
  }
  const boardMat = new THREE.MeshLambertMaterial({ map: signTexture(['IN THIS', 'TOWN'], { font: 'bold 150px Anton' }) });
  const board = new THREE.Mesh(new THREE.BoxGeometry(9.6, 2.2, 0.4), [
    new THREE.MeshLambertMaterial({ color: '#f6efdc' }),
    new THREE.MeshLambertMaterial({ color: '#f6efdc' }),
    new THREE.MeshLambertMaterial({ color: '#f6efdc' }),
    new THREE.MeshLambertMaterial({ color: '#f6efdc' }),
    boardMat,
    new THREE.MeshLambertMaterial({ color: '#f6efdc' }),
  ]);
  board.position.set(0, 4.05, 0);
  board.castShadow = true;
  arch.add(board);
  root.add(arch);

  // --- trees, lamps, benches, bushes --------------------------------------
  function tree(x, z, s = 1) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.34, 2.2, 7),
      new THREE.MeshLambertMaterial({ color: '#8b6142' })
    );
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    g.add(trunk);
    const leaf = new THREE.MeshLambertMaterial({ color: '#57a94f' });
    const leaf2 = new THREE.MeshLambertMaterial({ color: '#6cbd5f' });
    for (let i = 0; i < 3; i++) {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(1.5 - i * 0.25, 8, 6), i % 2 ? leaf2 : leaf);
      ball.position.set((rng() - 0.5) * 0.6, 2.6 + i * 0.95, (rng() - 0.5) * 0.6);
      ball.castShadow = true;
      g.add(ball);
    }
    g.scale.setScalar(s);
    root.add(g);
    return g;
  }
  [[-11, -6, 1.1], [11.5, -4, 1.0], [-18, 1.5, 1.2], [17, 2, 0.95], [-4, 5.5, 0.85],
   [7, 6.5, 0.9], [-25, -8, 1.15], [26, -9, 1.05]].forEach(([x, z, s]) => tree(x, z, s));

  function lamp(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.12, 4, 6),
      new THREE.MeshLambertMaterial({ color: '#3d4450' })
    );
    pole.position.y = 2;
    pole.castShadow = true;
    g.add(pole);
    const arm = box(0.9, 0.12, 0.12, '#3d4450', 0.4, 3.95, 0);
    g.add(arm);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 8),
      new THREE.MeshLambertMaterial({ color: '#fff6cf', emissive: '#ffe9a8', emissiveIntensity: 0.6 })
    );
    bulb.position.set(0.8, 3.82, 0);
    g.add(bulb);
    root.add(g);
  }
  lamp(-5.4, 3.5); lamp(5.4, 3.2); lamp(-13, 1.5); lamp(13, 2.5);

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
  bench(-3.2, 2.2, 0.1); bench(4.2, 1.6, -0.2); bench(-9.5, -1.5, 0.6);

  function bush(x, z, s = 1) {
    const g = new THREE.Group();
    const m = new THREE.MeshLambertMaterial({ color: '#4f9c4a' });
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
  [[-2, -5], [2.5, -5.2], [-8.5, 5], [9, 4.5], [-14, 4], [15, 3.5]].forEach(([x, z]) => bush(x, z, 0.9 + rng() * 0.4));

  // flower boxes for colour
  for (let i = 0; i < 16; i++) {
    const x = -18 + rng() * 36;
    const z = -6 + rng() * 12;
    const m = new THREE.MeshLambertMaterial({ color: ['#ff8fa3', '#ffd166', '#f7a1f7'][i % 3] });
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), m);
    f.position.set(x, 0.16, z);
    root.add(f);
  }

  // --- clouds -------------------------------------------------------------
  const clouds = [];
  const cloudMat = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#eaf4ff', emissiveIntensity: 0.35 });
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group();
    const n = 3 + Math.floor(rng() * 3);
    for (let j = 0; j < n; j++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(1.4 + rng() * 1.3, 8, 6), cloudMat);
      b.position.set((j - n / 2) * 2.1 + rng(), rng() * 0.9, rng() * 1.5);
      b.scale.y = 0.62;
      g.add(b);
    }
    g.position.set(-46 + rng() * 92, 17 + rng() * 9, -46 + rng() * 26);
    g.userData.baseX = g.position.x;
    g.userData.speed = 0.25 + rng() * 0.3;
    root.add(g);
    clouds.push(g);
  }

  // --- distant hills ------------------------------------------------------
  const hillMat = new THREE.MeshLambertMaterial({ color: '#7fb46f' });
  for (let i = 0; i < 7; i++) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(14 + rng() * 10, 12, 8), hillMat);
    h.position.set(-80 + i * 28 + rng() * 12, -8 - rng() * 4, -78 - rng() * 20);
    h.scale.y = 0.55;
    root.add(h);
  }

  // --- story props --------------------------------------------------------
  const props = {};

  const tile = box(0.7, 0.14, 0.55, '#b5563f', -7.5, 3.72, 2.2);
  root.add(tile);
  props.tile = tile;

  const chest = new THREE.Group();
  const goldMat = new THREE.MeshLambertMaterial({ color: '#f2b632', emissive: '#7a5200', emissiveIntensity: 0.25 });
  chest.add(box(1.5, 0.9, 1.1, '#f2b632', 0, 0.45, 0, { material: goldMat }));
  const lid = box(1.58, 0.22, 1.18, '#ffd25e', 0, 0.98, 0);
  chest.add(lid);
  chest.add(box(0.18, 1.1, 1.14, '#c98f1a', 0, 0.55, 0, { cast: false }));
  chest.position.set(0.5, 0, 1.5);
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
      c.position.x = (((c.userData.baseX + t * c.userData.speed + 46) % 92) + 92) % 92 - 46;
    }
  }

  return { root, props, resetProps, update };
}
