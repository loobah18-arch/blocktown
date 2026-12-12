// Invents a blocktown episode: one of four different town rules, with its own
// cast, camera plan, twist and closing line. Seeded, so a run id always makes
// the same video and the next run makes a different one.

const HERO_NAMES = ['Neo', 'Milo', 'Ravi', 'Kai', 'Theo', 'Luis', 'Toby', 'Omar', 'Finn', 'Sam', 'Ari', 'Jonah'];
const KEEPER_NAMES = ['Gold', 'Voss', 'Pike', 'Hale', 'Flint', 'Grubb', 'Sable', 'Quill', 'Buck', 'Moss', 'Dunn'];

// Shared staging. Coordinates are [x, z] on the plaza; the roof is y 3.83.
const KEEPER_SPOT = [-1.5, -1.6];
const HERO_SPOT = [1.2, 3.0];
const CHEST_AT = [1.3, 0, 3.4];
const ROOF = 3.83;

const gate = { type: 'wide', at: [0.8, 4.2, 9.2], target: [0, 2.1, -7.5], fov: 54 };
const crowdCam = { type: 'wide', at: [0, 5.2, 9.5], target: [0, 2.4, -8], fov: 56 };
const square = { type: 'wide', at: [0.6, 2.2, 10.4], target: [0, 1.5, -0.5], fov: 56 };
const roofCam = { type: 'wide', at: [7.9, 2.2, 10.1], target: [7.0, 3.5, 2.2], fov: 50 };
const impact = { type: 'wide', at: [9.6, 1.0, 8.0], target: [6.5, 1.9, 2.4], fov: 46, shake: true };

const closeUp = (a, extra = {}) => ({ type: 'close', a, fov: 36, ...extra });
const medium = (a, extra = {}) => ({ type: 'medium', a, fov: 40, ...extra });
const orbit = (a, extra = {}) => ({ type: 'orbit', a, dist: 3.4, from: -22, to: 16, fov: 40, ...extra });

export function generateStory(seed = 7) {
  const rng = mulberry32(seed);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const take = (list, n) => {
    const pool = [...list];
    const out = [];
    while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    return out;
  };

  const heroName = pick(HERO_NAMES);
  const keeperName = `Mister ${pick(KEEPER_NAMES)}`;
  const skin = () => pick(['#f6c9a0', '#e0a97c', '#b98159', '#8d5a3b', '#f1c27d', '#c68642']);
  const shirt = () => pick(['#2f4a6b', '#c0392b', '#2e8b57', '#6b5bd2', '#e07a5f', '#118ab2', '#d62828', '#ffb703']);
  const pants = () => pick(['#1e2533', '#2b2f3a', '#264653', '#3d405b']);
  const hair = () => pick(['#3b2314', '#1f1a17', '#6b4226', '#8a5a2b', '#d9c7a7', '#e8b53a']);
  const outfit = () => ({
    skin: skin(),
    shirt: shirt(),
    pants: pants(),
    hair: hair(),
    hairStyle: pick(['spiky', 'bob', 'cap', 'bun', 'curly', 'short']),
    face: pick(['smile', 'grin', 'shock', 'flat']),
  });

  const cast = {
    hero: { ...outfit(), height: pick([0.94, 1.0, 1.04]) },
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
  };

  const family = pick([
    () => groundStory(rng, pick, take, { heroName, keeperName }),
    () => loudStory(rng, pick, { heroName, keeperName }),
    () => wordStory(rng, pick, { heroName, keeperName }),
    () => shareStory(rng, pick, { heroName, keeperName }),
  ])();

  return {
    title: family.title,
    family: family.id,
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
    cast,
    start: {
      hero: [10, 10],
      keeper: KEEPER_SPOT,
      crowd1: [-2.4, 1.2],
      crowd2: [0.2, 1.6],
      crowd3: [2.8, 1.0],
    },
    shots: family.shots,
  };
}

// ---------------------------------------------------------------- the ground
// Anything that touches the ground belongs to the keeper. So nothing is ever
// dropped again until the day something falls.
function groundStory(rng, pick, take, { heroName, keeperName }) {
  const ending = rng() < 0.5 ? 'chest' : 'ball';
  const items = take(['coin', 'shoe', 'hat', 'kite', 'marble', 'bucket', 'book', 'ball'], 3);
  const keeper = { at: KEEPER_SPOT, yaw: 0, face: 'smug' };

  const shared = [
    {
      line: `In this town, anything that hits the ground belongs to ${keeperName}.`,
      cam: closeUp('keeper'),
      cast: { keeper },
    },
    {
      line: pick([
        'So nobody drops anything. Not once.',
        'Coins, shoes, homework. The ground keeps it all.',
        'Everything that lands is his. No questions.',
      ]),
      cam: gate,
      cast: { keeper: { ...keeper, anim: 'point' } },
    },
    {
      line: `Every ${items[0]}. Every ${items[1]}. Every ${items[2]}.`,
      cam: medium('keeper'),
      cast: { keeper: { ...keeper, anim: 'point' } },
    },
    {
      line: pick([`Then ${heroName}'s roof tile slipped.`, `Until one roof tile slipped.`, `One day a roof tile slipped.`]),
      cam: roofCam,
      cast: { hero: { at: [7.8, 1.3], y0: ROOF, yaw: 0, face: 'shock', anim: 'cower' } },
      props: { tile: { from: [7.0, 3.95, 1.9], at: [6.5, 1.0, 2.7], fall: true, spin: 1 } },
    },
    {
      line: pick(['Down it came.', 'It fell.', 'And down it went.']),
      cam: impact,
      props: { tile: { from: [7.2, 4.0, 2.1], at: [6.5, 0.35, 2.9], fall: true, spin: 2 } },
    },
    {
      line: pick(['The whole town ran.', 'Everyone ran.', 'The square emptied.']),
      cam: crowdCam,
      cast: {
        crowd1: { from: [-2.4, 1.2], at: [-3.6, -9], yaw: 180, anim: 'run' },
        crowd2: { from: [0.2, 1.6], at: [0, -10], yaw: 180, anim: 'run' },
        crowd3: { from: [2.8, 1.0], at: [4.0, -9], yaw: 180, anim: 'run' },
      },
    },
    {
      line: pick([`But ${heroName} didn't run.`, `But ${heroName} stayed.`, `Only ${heroName} stayed.`]),
      cam: closeUp('hero'),
      cast: { hero: { at: HERO_SPOT, yaw: 0, face: 'grin' } },
    },
  ];

  const tail =
    ending === 'chest'
      ? [
          {
            line: pick([`${heroName} came back with a chest.`, `So ${heroName} got a chest.`, `${heroName} had a plan. It was a chest.`]),
            cam: square,
            cast: { hero: { at: HERO_SPOT, yaw: 0, face: 'grin' } },
            props: { chest: { from: CHEST_AT, at: CHEST_AT, show: true } },
          },
          {
            line: pick(['He put it right on the ground.', 'Not on the roof. On the ground.', 'He set it down. Then he let go.']),
            cam: { type: 'wide', at: [3.6, 1.3, 7.4], target: [0.7, 1.2, 3.6], fov: 44 },
            cast: { hero: { at: HERO_SPOT, yaw: 0, face: 'grin' } },
            props: { chest: { show: true } },
          },
          {
            line: pick(['The rule said the ground was his.', `So by ${keeperName}'s own rule, the chest was his.`]),
            cam: closeUp('keeper'),
            cast: { keeper: { ...keeper, face: 'flat' } },
            props: { chest: { show: true } },
          },
          {
            line: pick([`${keeperName} carried an empty chest home.`, 'He walked off with nothing inside it.']),
            cam: orbit('keeper'),
            cast: { keeper: { ...keeper, face: 'flat' } },
            props: { chest: { show: true } },
          },
          {
            line: pick(['The rule never changed. Nobody dropped anything again.', 'So the town kept its stuff. And he kept an empty box.']),
            cam: gate,
            cast: { keeper: { from: KEEPER_SPOT, at: [-5.5, -8.5], yaw: 180, anim: 'walk' } },
            props: { chest: { show: false } },
          },
        ]
      : [
          {
            line: pick([`So ${heroName} rolled a ball into the square.`, `${heroName} had a plan. It was round.`]),
            cam: square,
            cast: { hero: { at: HERO_SPOT, yaw: 0, face: 'grin', anim: 'cheer' } },
            props: { ball: { from: [1.2, 0.34, 3.0], at: [-1.0, 0.34, -0.8] } },
          },
          {
            line: pick([`${keeperName} went after it.`, `And ${keeperName} came running.`, 'He always runs after it.']),
            cam: { type: 'wide', at: [0.4, 2.8, 10.0], target: [-0.6, 1.4, -0.4], fov: 52 },
            cast: {
              hero: { at: HERO_SPOT, yaw: 0, face: 'grin' },
              keeper: { from: KEEPER_SPOT, at: [-1.0, -2.2], yaw: 180, anim: 'run' },
            },
            props: { ball: { from: [-1.0, 0.34, -0.8], at: [-1.1, 0.34, -1.1] } },
          },
          {
            line: pick([`The ball stopped. ${keeperName} did not.`, `Then ${keeperName} hit the ground.`]),
            cam: closeUp('keeper', { fov: 34 }),
            cast: { keeper: { at: [-1.2, -2.2], yaw: 0, face: 'shock', anim: 'cower' } },
            props: { ball: { show: true } },
          },
          {
            line: pick(['Everything that falls is his. Even him.', `By his own rule, ${keeperName} was the ground's now.`]),
            cam: orbit('keeper'),
            cast: { keeper: { at: [-1.2, -2.2], yaw: 0, face: 'flat', anim: 'cower' } },
            props: { ball: { show: true } },
          },
          {
            line: pick(['The ball rolled home. He did not.', 'The town still talks about that ball.']),
            cam: gate,
            cast: { hero: { at: HERO_SPOT, yaw: 0, face: 'grin' } },
            props: { ball: { show: false } },
          },
        ];

  return {
    id: 'ground',
    title:
      ending === 'chest'
        ? pick([`${keeperName} and the Empty Chest`, 'In This Town, Gravity Costs Money'])
        : pick(['The Ball That Broke the Rule', `${keeperName} vs a Red Ball`]),
    shots: [...shared, ...tail],
  };
}

// ----------------------------------------------------------------- the loudest
// The loudest person is always right, so the quiet kid gets the whole town to
// shout at the same time.
function loudStory(rng, pick, { heroName, keeperName }) {
  const keeper = { at: KEEPER_SPOT, yaw: 0, face: 'smug' };
  return {
    id: 'loud',
    title: pick(['The Loudest Man in Town', 'In This Town, Volume Is Law', `${keeperName} Never Stops Talking`]),
    shots: [
      {
        line: `In this town, the loudest person is always right.`,
        cam: closeUp('keeper'),
        cast: { keeper },
      },
      {
        line: pick([`So ${keeperName} never stopped shouting.`, `So ${keeperName} shouted all day.`]),
        cam: gate,
        cast: { keeper: { ...keeper, anim: 'point' } },
      },
      {
        line: pick([
          'He shouted over the market. He shouted over the rain.',
          'He shouted over the school bell. He shouted over the rain.',
        ]),
        cam: medium('keeper'),
        cast: { keeper: { ...keeper, anim: 'point' } },
      },
      {
        line: pick([
          `${heroName} was quiet. So nobody listened to him.`,
          `${heroName} was quiet. So he was never right.`,
        ]),
        cam: closeUp('hero'),
        cast: { hero: { at: HERO_SPOT, yaw: 0, face: 'flat' } },
      },
      {
        line: pick([`But ${heroName} had an idea.`, `${heroName} had an idea.`]),
        cam: medium('hero'),
        cast: { hero: { at: HERO_SPOT, yaw: 0, face: 'grin' } },
      },
      {
        line: 'He told everyone one sentence.',
        cam: crowdCam,
        cast: {
          hero: { at: [0.4, 0.8], yaw: 0, face: 'grin', anim: 'point' },
          crowd1: { at: [-2.2, 0.4], yaw: 0, face: 'flat' },
          crowd2: { at: [0.1, 0.2], yaw: 0, face: 'flat' },
          crowd3: { at: [2.6, 0.5], yaw: 0, face: 'flat' },
        },
      },
      {
        line: 'At noon, the whole town shouted at once.',
        cam: gate,
        cast: {
          keeper: keeper,
          crowd1: { at: [-2.4, 1.2], yaw: 0, face: 'shock' },
          crowd2: { at: [0.2, 1.6], yaw: 0, face: 'shock' },
          crowd3: { at: [2.8, 1.0], yaw: 0, face: 'shock' },
          hero: { at: HERO_SPOT, yaw: 0, face: 'grin' },
        },
      },
      {
        line: pick(['The ground shook. Every roof rattled.', 'The whole town shook.']),
        cam: { type: 'wide', at: [0, 4.6, 10.2], target: [0, 2.6, -6], fov: 58, shake: true },
        cast: {
          keeper: { ...keeper, face: 'shock' },
          crowd1: { from: [-2.4, 1.2], at: [-3.2, -2], yaw: 180, anim: 'run' },
          crowd2: { from: [0.2, 1.6], at: [0, -2.5], yaw: 180, anim: 'run' },
          crowd3: { from: [2.8, 1.0], at: [3.4, -2], yaw: 180, anim: 'run' },
        },
      },
      {
        line: pick([`${keeperName}'s hat fell off.`, `Even ${keeperName} went quiet.`]),
        cam: closeUp('keeper', { fov: 34 }),
        cast: { keeper: { ...keeper, face: 'shock' } },
      },
      {
        line: pick(['Nobody had ever been louder than him.', 'It was everybody.']),
        cam: closeUp('hero'),
        cast: { hero: { at: HERO_SPOT, yaw: 0, face: 'grin' } },
      },
      {
        line: pick(['So the town changed the rule.', 'So the rule changed that day.']),
        cam: orbit('keeper'),
        cast: { keeper: { ...keeper, face: 'flat' } },
      },
      {
        line: pick([
          `Now the quietest person is right. ${keeperName} hasn't said a word since.`,
          `Now the quietest person is right. He has not spoken since.`,
        ]),
        cam: gate,
        cast: { crowd1: { at: [-2.4, 1.2], yaw: 0, face: 'smile' }, hero: { at: HERO_SPOT, yaw: 0, face: 'grin' } },
      },
    ],
  };
}

// --------------------------------------------------------------- the true word
// Everything you say comes true, so the town stays silent until the kid asks
// for the one thing the keeper cannot keep.
function wordStory(rng, pick, { heroName, keeperName }) {
  const keeper = { at: KEEPER_SPOT, yaw: 0, face: 'smug' };
  return {
    id: 'word',
    title: pick(['The Town Where Words Come True', 'In This Town, Never Say Gold', `${keeperName} Said Too Much`]),
    shots: [
      {
        line: 'In this town, everything you say comes true.',
        cam: closeUp('hero', { fov: 34 }),
        cast: { hero: { at: HERO_SPOT, yaw: 0, face: 'shock' } },
      },
      {
        line: pick(['So nobody said anything. Ever.', 'So the town went quiet. All of it.']),
        cam: crowdCam,
        cast: {
          hero: { at: [-1.0, 1.0], yaw: 0, face: 'flat' },
          crowd1: { at: [-2.4, 0.6], yaw: 0, face: 'flat' },
          crowd2: { at: [0.6, 0.4], yaw: 0, face: 'flat' },
          crowd3: { at: [2.8, 0.8], yaw: 0, face: 'flat' },
        },
      },
      {
        line: pick([`Then ${keeperName} said he owned this town.`, `Then ${keeperName} said the town was his.`]),
        cam: medium('keeper'),
        cast: { keeper: { ...keeper, face: 'smug', anim: 'point' } },
      },
      {
        line: pick(['And just like that, he did.', 'And it was. Just like that.']),
        cam: gate,
        cast: { keeper: { ...keeper, anim: 'point' } },
      },
      {
        line: pick([`So ${heroName} said he wanted a chest of gold.`, `${heroName} said one small thing: a chest of gold.`]),
        cam: closeUp('hero'),
        cast: { hero: { at: HERO_SPOT, yaw: 0, face: 'grin' } },
      },
      {
        line: pick(['One fell out of the sky.', 'And one landed in front of him.']),
        cam: { type: 'wide', at: [4.4, 2.0, 8.6], target: [1.0, 2.4, 3.2], fov: 48 },
        cast: { hero: { at: HERO_SPOT, yaw: 0, face: 'shock' } },
        props: { chest: { from: [1.3, 5.0, 3.4], at: CHEST_AT, fall: true } },
      },
      {
        line: pick([`${keeperName} said to hand it over.`, `Then ${keeperName} said it was his.`]),
        cam: closeUp('keeper', { fov: 34 }),
        cast: { keeper: { ...keeper, face: 'angry' } },
        props: { chest: { show: true } },
      },
      {
        line: pick([`So ${heroName} asked for everything ${keeperName} owned.`, `${heroName} said: give me everything you own.`]),
        cam: closeUp('hero', { fov: 32 }),
        cast: { hero: { at: HERO_SPOT, yaw: 0, face: 'grin' } },
        props: { chest: { show: true } },
      },
      {
        line: pick([`${keeperName}'s pockets turned inside out.`, 'His house, his hat, his pockets. All gone.']),
        cam: { type: 'wide', at: [0.4, 1.8, 10.6], target: [-0.8, 1.6, -1.6], fov: 50, shake: true },
        cast: {
          keeper: { ...keeper, face: 'shock', anim: 'cower' },
          crowd1: { at: [-2.4, 1.2], yaw: 0, face: 'shock' },
          crowd2: { at: [0.2, 1.6], yaw: 0, face: 'shock' },
        },
        props: { chest: { show: false } },
      },
      {
        line: pick(['Then he gave it all back.', `${heroName} gave it all back.`]),
        cam: medium('hero'),
        cast: { hero: { at: HERO_SPOT, yaw: 0, face: 'smile' } },
      },
      {
        line: pick(['The town had everything. He had a hat.', 'The town got it all. He was left with a hat.']),
        cam: gate,
        cast: {
          keeper: { ...keeper, face: 'flat' },
          crowd1: { at: [-2.4, 1.2], yaw: 0, face: 'smile', anim: 'cheer' },
          crowd2: { at: [0.2, 1.6], yaw: 0, face: 'smile', anim: 'cheer' },
          crowd3: { at: [2.8, 1.0], yaw: 0, face: 'smile', anim: 'cheer' },
        },
      },
      {
        line: pick(['He still says he owns the place. Nobody answers.', 'He still says the town is his. Nobody answers.']),
        cam: closeUp('keeper', { fov: 34 }),
        cast: { keeper: { ...keeper, face: 'flat' } },
      },
    ],
  };
}

// -------------------------------------------------------------------- sharing
// Everything is shared, so the keeper takes everything until the town comes to
// collect its half.
function shareStory(rng, pick, { heroName, keeperName }) {
  const keeper = { at: KEEPER_SPOT, yaw: 0, face: 'smug' };
  const CHEST_NEAR = [0.4, 0, 1.4];
  return {
    id: 'share',
    title: pick(['In This Town, Everything Is Shared', `${keeperName} Shares Nothing`, 'The Town Collected Its Half']),
    shots: [
      {
        line: 'In this town, everything is shared.',
        cam: gate,
        cast: { keeper: { ...keeper, anim: 'point' } },
      },
      {
        line: pick(['Everything. Food, shoes, houses.', 'Everything. Even the good stuff.']),
        cam: medium('keeper'),
        cast: { keeper: { ...keeper, anim: 'point' } },
      },
      {
        line: pick([`So ${keeperName} helped himself.`, `So ${keeperName} took a little of everything.`]),
        cam: crowdCam,
        cast: {
          keeper: { ...keeper, face: 'smug' },
          crowd1: { at: [-2.4, 1.2], yaw: 0, face: 'flat' },
          crowd2: { at: [0.2, 1.6], yaw: 0, face: 'flat' },
        },
      },
      {
        line: pick([`Even ${heroName}'s lunch. Every day.`, `Even ${heroName}'s lunch.`]),
        cam: closeUp('hero'),
        cast: { hero: { at: HERO_SPOT, yaw: 0, face: 'flat' } },
      },
      {
        line: pick([`So ${heroName} brought him a present.`, `${heroName} came with a gift.`]),
        cam: square,
        cast: { hero: { at: HERO_SPOT, yaw: 0, face: 'grin' } },
        props: { chest: { from: CHEST_NEAR, at: CHEST_NEAR, show: true } },
      },
      {
        line: pick([`${keeperName} took it. He always takes it.`, `He took it. Of course he did.`]),
        cam: medium('keeper'),
        cast: { keeper: { ...keeper, face: 'smug' } },
        props: { chest: { show: true } },
      },
      {
        line: pick([`Then ${heroName} asked for one small thing.`, `Then ${heroName} asked for something back.`]),
        cam: closeUp('hero'),
        cast: { hero: { at: HERO_SPOT, yaw: 0, face: 'grin' } },
        props: { chest: { show: true } },
      },
      {
        line: pick(['Half of everything he owned.', 'Half. That was all.']),
        cam: medium('hero'),
        cast: { hero: { at: HERO_SPOT, yaw: 0, face: 'grin' } },
        props: { chest: { show: true } },
      },
      {
        line: pick(['The whole town came to collect.', 'And everyone else asked for their half too.']),
        cam: { type: 'wide', at: [0.2, 2.6, 10.8], target: [-0.6, 1.6, 0.2], fov: 54 },
        cast: {
          keeper: { ...keeper, face: 'shock', anim: 'cower' },
          crowd1: { from: [-2.4, 1.2], at: [-0.4, -1.4], yaw: 180, anim: 'run' },
          crowd2: { from: [0.2, 1.6], at: [0.8, -1.2], yaw: 180, anim: 'run' },
          crowd3: { from: [2.8, 1.0], at: [2.4, -1.0], yaw: 180, anim: 'run' },
        },
        props: { chest: { show: false } },
      },
      {
        line: pick([`${keeperName} moved away that night.`, 'He left town before dinner.']),
        cam: orbit('keeper'),
        cast: { keeper: { ...keeper, face: 'flat' } },
      },
      {
        line: pick(['The town still shares everything. Just not with him.', 'Everything is still shared. He just is not invited.']),
        cam: gate,
        cast: {
          crowd1: { at: [-2.4, 1.2], yaw: 0, face: 'smile' },
          crowd2: { at: [0.2, 1.6], yaw: 0, face: 'smile' },
          crowd3: { at: [2.8, 1.0], yaw: 0, face: 'smile' },
          hero: { at: HERO_SPOT, yaw: 0, face: 'grin' },
        },
      },
    ],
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
