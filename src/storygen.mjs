// Invents a blocktown episode: same proven shot staging, new town rule,
// new cast, new names and a different ending. Pure and seeded, so a run id
// always produces the same video and two runs produce different ones.
export function generateStory(seed = 7) {
  const rng = mulberry32(seed);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const take = (list, n) => {
    const pool = [...list];
    const out = [];
    while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    return out;
  };

  const hero = pick(['Neo', 'Milo', 'Ravi', 'Kai', 'Theo', 'Luis', 'Toby', 'Omar', 'Finn', 'Sam']);
  const keeper = `Mister ${pick(['Gold', 'Voss', 'Pike', 'Hale', 'Flint', 'Grubb', 'Sable', 'Quill', 'Buck'])}`;
  const ending = rng() < 0.5 ? 'chest' : 'ball';
  const items = take(['coin', 'ball', 'shoe', 'hat', 'kite', 'marble', 'bucket', 'book'], 3);

  const rule = pick([
    `In this town, nothing is allowed to fall.`,
    `In this town, anything that falls belongs to ${keeper}.`,
    `In this town, the ground is ${keeper}'s property.`,
  ]);
  const ruleDetail = pick([
    `Everything that touches it is mine.`,
    `If it lands, he owns it. No questions.`,
    `Coins, shoes, homework. The ground keeps it all.`,
  ]);
  const itemLine = `Every ${items[0]}. Every ${items[1]}. Every ${items[2]}.`;
  const slip = pick([
    `So when ${hero}'s roof tile slipped...`,
    `Then ${hero}'s roof tile slipped...`,
    `Until one roof tile slipped.`,
  ]);
  const fall = pick(['Down it came.', 'It fell.', 'Then it fell.']);
  const crowd = pick(['The whole town ran.', 'Everyone ran.', 'The square emptied.']);
  const stayed = pick([`But ${hero} didn't run.`, `But ${hero} didn't move.`, `Only ${hero} stayed.`]);

  const planChest = pick([
    `${hero} had a plan. A big empty chest.`,
    `${hero} came back with a chest.`,
    `So ${hero} brought out a chest.`,
  ]);
  const placeChest = pick([
    `He set it down. Right on the ground.`,
    `Then he put it on the ground.`,
    `Not on the roof. On the ground.`,
  ]);
  const ownedChest = pick([
    `By ${keeper}'s own rule, it belonged to him.`,
    `The rule said anything on the ground was his.`,
    `So the chest was his now.`,
  ]);
  const endChest = pick([
    `${keeper} carried an empty chest home all day.`,
    `${keeper} walked off with nothing inside it.`,
    `The town laughed about it for a week.`,
  ]);

  const planBall = pick([
    `${hero} rolled a ball across the square.`,
    `${hero} had a plan. It was round.`,
    `So ${hero} kicked a ball into the square.`,
  ]);
  const chase = pick([
    `The keeper ran. Of course he ran.`,
    `${keeper} went after it. He always does.`,
    `And ${keeper} came running.`,
  ]);
  const trip = pick([
    `The ball stopped. ${keeper} did not.`,
    `He tripped over his own rule.`,
    `Then the keeper hit the ground.`,
  ]);
  const endBall = pick([
    `Everything that falls is his. Even him.`,
    `The ground took him too.`,
    `By his own rule, the keeper was his own.`,
  ]);

  const planLine = ending === 'chest' ? planChest : planBall;
  const endLines = ending === 'chest' ? [placeChest, ownedChest, endChest] : [chase, trip, endBall];

  const skin = () => pick(['#f6c9a0', '#e0a97c', '#b98159', '#8d5a3b', '#f1c27d', '#c68642']);
  const shirt = () => pick(['#2f4a6b', '#c0392b', '#2e8b57', '#6b5bd2', '#e07a5f', '#118ab2', '#d62828', '#ffb703']);
  const pants = () => pick(['#1e2533', '#2b2f3a', '#264653', '#3d405b']);
  const hair = () => pick(['#3b2314', '#1f1a17', '#6b4226', '#8a5a2b', '#d9c7a7', '#e8b53a']);
  const hairstyle = () => pick(['spiky', 'bob', 'cap', 'bun', 'curly', 'short']);
  const face = () => pick(['smile', 'grin', 'shock', 'flat']);

  const outfit = () => ({
    skin: skin(),
    shirt: shirt(),
    pants: pants(),
    hair: hair(),
    hairStyle: hairstyle(),
    face: face(),
  });

  const titleLine =
    ending === 'chest'
      ? pick([`${keeper} and the Empty Chest`, `The Day ${hero} Beat the Ground`, `In This Town, Gravity Is Illegal`])
      : pick([`The Ball That Broke the Rule`, `Nobody Outruns Gravity`, `${keeper} vs a Red Ball`]);

  const gateCam = { type: 'wide', at: [0.8, 4.2, 9.2], target: [0, 2.1, -7.5], fov: 54 };
  const roofCam = { type: 'wide', at: [7.9, 2.2, 10.1], target: [7.0, 3.5, 2.2], fov: 50 };
  const impactCam = { type: 'wide', at: [9.6, 1.0, 8.0], target: [6.5, 1.9, 2.4], fov: 46, shake: true };
  const crowdCam = { type: 'wide', at: [0, 5.2, 9.5], target: [0, 2.4, -8], fov: 56 };
  const planCam = { type: 'wide', at: [0.4, 1.6, 11.0], target: [0.8, 1.3, 3.8], fov: 44 };
  const keeperSpot = [-1.6, -2.4];
  const heroSpot = [0.4, 3.4];
  const chestAt = [0.85, 0, 4.0];

  const shots = [
    {
      line: rule,
      cam: { type: 'close', a: 'keeper', fov: 36 },
      cast: { keeper: { at: keeperSpot, yaw: 0, face: 'smug' } },
    },
    {
      line: ruleDetail,
      cam: gateCam,
      cast: { keeper: { at: keeperSpot, yaw: 0, face: 'smug', anim: 'point' } },
    },
    {
      line: itemLine,
      cam: { type: 'medium', a: 'keeper', fov: 40 },
      cast: { keeper: { at: keeperSpot, yaw: 0, face: 'smug', anim: 'point' } },
    },
    {
      line: slip,
      cam: roofCam,
      cast: { hero: { at: [7.8, 1.3], y0: 3.83, yaw: 0, face: 'shock', anim: 'cower' } },
      props: { tile: { from: [7.0, 3.95, 1.9], at: [6.5, 1.0, 2.7], fall: true, spin: 1 } },
    },
    {
      line: fall,
      cam: impactCam,
      props: { tile: { from: [7.2, 4.0, 2.1], at: [6.5, 0.35, 2.9], fall: true, spin: 2 } },
    },
    {
      line: crowd,
      cam: crowdCam,
      cast: {
        crowd1: { from: [-2.0, 1], at: [-3.6, -9], yaw: 180, anim: 'run' },
        crowd2: { from: [0.4, 1.5], at: [0, -10], yaw: 180, anim: 'run' },
        crowd3: { from: [2.4, 0.6], at: [4.0, -9], yaw: 180, anim: 'run' },
      },
    },
    {
      line: stayed,
      cam: { type: 'close', a: 'hero', fov: 36 },
      cast: { hero: { at: heroSpot, yaw: 0, face: 'grin' } },
    },
    ending === 'chest'
      ? {
          line: planLine,
          cam: planCam,
          cast: { hero: { at: heroSpot, yaw: 0, face: 'grin' } },
          props: { chest: { from: chestAt, at: chestAt, show: true } },
        }
      : {
          line: planLine,
          cam: planCam,
          cast: { hero: { at: heroSpot, yaw: 0, face: 'grin', anim: 'cheer' } },
          props: { ball: { from: [0.4, 0.4, 3.4], at: [-1.2, 0.34, -1.0] } },
        },
    ending === 'chest'
      ? {
          line: endLines[0],
          cam: { type: 'wide', at: [3.6, 1.3, 7.4], target: [0.7, 1.2, 3.6], fov: 44 },
          cast: { hero: { at: heroSpot, yaw: 0, face: 'grin' } },
          props: { chest: { from: chestAt, at: chestAt, show: true } },
        }
      : {
          line: endLines[0],
          cam: { type: 'medium', a: 'keeper', dist: 4.0, fov: 40 },
          cast: {
            keeper: { from: keeperSpot, at: [-1.2, -1.1], yaw: 180, anim: 'run' },
            hero: { at: heroSpot, yaw: 0, face: 'grin' },
          },
          props: { ball: { from: [-1.2, 0.34, -1.0], at: [-1.35, 0.34, -1.3] } },
        },
    ending === 'chest'
      ? {
          line: endLines[1],
          cam: { type: 'close', a: 'keeper', fov: 34 },
          cast: { keeper: { at: keeperSpot, yaw: 0, face: 'flat' } },
          props: { chest: { from: chestAt, at: chestAt, show: true } },
        }
      : {
          line: endLines[1],
          cam: { type: 'close', a: 'keeper', fov: 34 },
          cast: { keeper: { at: [-1.2, -1.1], yaw: 0, face: 'shock', anim: 'cower' } },
          props: { ball: { from: [-1.35, 0.34, -1.3], at: [-1.4, 0.34, -1.4] } },
        },
    ending === 'chest'
      ? {
          line: endLines[2],
          cam: { type: 'orbit', a: 'keeper', dist: 3.4, from: -20, to: 14, fov: 40 },
          cast: { keeper: { at: keeperSpot, yaw: 0, face: 'flat' } },
        }
      : {
          line: endLines[2],
          cam: { type: 'orbit', a: 'keeper', dist: 3.4, from: -20, to: 14, fov: 40 },
          cast: { keeper: { at: [-1.2, -1.1], yaw: 0, face: 'shock', anim: 'cower' } },
          props: { ball: { from: [-1.4, 0.34, -1.4], at: [-1.4, 0.34, -1.4] } },
        },
  ];

  return {
    title: titleLine,
    seed,
    fps: 30,
    voice: {
      name: pick([
        'en-US-BrianMultilingualNeural',
        'en-US-GuyNeural',
        'en-US-EricNeural',
        'en-US-ChristopherNeural',
        'en-US-AndrewMultilingualNeural',
      ]),
      rate: '+10%',
      lead: 0.25,
      tail: 0.3,
    },
    size: { final: [1080, 1920], preview: [540, 960] },
    quality: { dof: true, shadows: true, msaa: true },
    cast: {
      hero: { ...outfit(), face: 'grin', height: 1.0 },
      keeper: {
        skin: skin(),
        shirt: '#2a2a33',
        pants: '#2a2a33',
        hair: '#1f1a17',
        hairStyle: 'tophat',
        face: 'smug',
        height: 1.1,
        jacket: pick(['#ffcf3f', '#c0392b', '#118ab2', '#5b8c5a', '#7d5ba6']),
        undershirt: '#f7f3e8',
      },
      crowd1: outfit(),
      crowd2: outfit(),
      crowd3: outfit(),
    },
    start: {
      hero: [10, 10],
      keeper: keeperSpot,
      crowd1: [-2, 1],
      crowd2: [0.4, 1.5],
      crowd3: [2.4, 0.6],
    },
    shots,
  };
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
