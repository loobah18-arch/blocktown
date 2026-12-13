# blocktown

Blocky story shorts, made from a text file and rendered on hardware you do not own.

No models, no textures, no assets to buy. The town, the people and the faces are
built out of boxes in code, so the whole look is one JSON file away from changing.

## What it makes

A vertical 1080x1920 short: bright blocky town, characters with painted faces,
hard cuts, an AI voice reading the story, big karaoke captions with the spoken
word in yellow, and a quiet music bed.

## Making an episode

Every run can invent its own: leave the story as `auto` (the default) and the
build writes a new episode of the day before rendering it. The seed is the
GitHub run id, so the same run always makes the same video and the next run
makes a different one. `node src/build.mjs auto --seed 42` repeats a specific
episode; `node src/build.mjs auto` makes a fresh one.

Invented episodes pick one of four different town rules, each with its own
story arc, shot plan and closing line:

| Family | The rule | The turn |
| --- | --- | --- |
| `ground` | anything that hits the ground belongs to the keeper | the kid makes the keeper's own rule empty his hands |
| `loud` | the loudest person is always right | the whole town shouts at once at noon |
| `word` | everything you say comes true | the kid asks the keeper for everything he owns |
| `share` | everything in town is shared | the town comes to collect its half |

Every episode plants one detail early (a habit, a brag, a number, a hat the
keeper says will never come off), lets the kid's first attempt fail, and pays
the planted detail off in the twist. That callback is what makes it a story
instead of a rule with a joke stuck on the end.

Each family also re-dresses the town for its tale (`story.env`): market stalls
for `share`, festival bunting for `loud`, warm string lights at dusk for
`word`, a plain morning plaza for `ground` — lighting preset included. Cast
members are invented per episode too: colours, hairstyles (including mohawks
and hoods), and sometimes glasses or the keeper's monocle.

Each family varies its keeper, cast colours, item list, voice, camera framing
and one of two endings, so two runs never write the same episode and two
families never look the same. The hero stays the same kid in every video — same
cap, same colours — because a channel needs a face people recognise. Add more
line pools in `src/storygen.mjs` to widen a family, or copy a family function
to add a fifth rule.

To make an episode by hand instead:

1. Copy `story/pilot.json` to `story/my-idea.json`.
2. Change the `shots`. Each shot is one narration line plus a camera:

Keep each line to about one breath. Long lines turn into long shots, and long
shots are what makes a short feel slow. The engine now cuts them for you: any
shot longer than `cutAt` (2.6 s by default, set it in the story) is split at a
word boundary and the second half gets a different angle. Shots where someone
walks in, something falls, or a prop is on screen are left whole, because a cut
would restart the move or lose the thing the line is about.

Whoever the camera points at moves their mouth on every word, so a line reads as
spoken. Every cut gets a soft whoosh and anything that hits the ground gets a
thud; both are generated in code, no sound files.
```json
{
  "line": "Because whatever touches the ground... belongs to Mister Gold.",
  "cam": { "type": "medium", "a": "gold", "dist": 3.4, "height": 1.6 },
  "cast": { "gold": { "at": [-1.6, -2.4], "yaw": 0, "anim": "point" } }
}
```

3. Render it: Actions tab -> **render** -> Run workflow (or `gh workflow run render.yml`).
4. Download the mp4 from the finished run.

Quick look without a full render: set `stills` to `0.9,4,8` and you get PNGs instead.

### Camera types

`wide` `medium` `close` `low` `follow` `two` `over` `orbit`

All of them frame whoever is named in `a` (and `b` for two-shots) and drift
slightly so nothing feels frozen.

`dist` is in metres and optional: leave it out and the shot works out the
distance from the person's real height, hat included, so a tall character and a
short one both sit properly in the frame.

### Character moves

`at: [x, z]` is where the person stands in that shot. Add `from: [x, z]` to walk
them there during the shot instead of cutting. `yaw` is degrees, 0 looks at the
default camera side. `anim` is one of
`idle walk run jump point shrug cheer cower`, `face` is one of
`smile grin angry shock flat smug`. `y0` lifts someone onto a roof.
Poses blend in over the first moments of a shot, walks are distance-synced so
feet don't slide, each person moves on their own phase (the crowd never acts
in unison), hair and hats trail the body a beat behind, and the framed
speaker's mouth follows the actual word timings. A cast member may also wear
`accessory: glasses` or `accessory: monocle`.

### Props

`tile`, `chest`, `ball`. Give a prop `at: [x, y, z]`, and `fall: true` or
`spin: 1` to animate it inside the shot.

## Running it yourself

```bash
npm install
npx puppeteer browsers install chrome
pip install edge-tts
node src/build.mjs auto                           # a new episode, invented for this run
node src/build.mjs auto --preview                 # same, fast half-size pass
node src/build.mjs auto --stills 1,4,9            # just pictures, for checking
node src/build.mjs auto --seed 42                 # repeat one specific episode
node src/build.mjs story/pilot.json               # a story file you wrote
```

Output lands in `out/`.

If you would rather watch it render on a free Google Colab machine, open
`colab/render.ipynb` in Colab and run the cells.

## How the pieces fit

| file | job |
| --- | --- |
| `src/timeline.mjs` | turns story + measured voice into a frame-exact timeline |
| `src/storygen.mjs` | invents an episode (rule, cast, ending) from the run seed |
| `src/voice.mjs`, `src/tts.py` | one narration mp3 per line, with word timings |
| `src/engine/` | the 3D town, the characters, the camera, the captions |
| `src/render.mjs` | headless chrome renders frames, ffmpeg encodes them |
| `src/mux.mjs` | drops the voice lines onto the picture at their timestamps |

Everything is a pure function of time, so a frame is identical on your phone or
on a cloud runner.

## Money

GitHub Actions is free for public repositories. A 50 second short costs about
twelve minutes of runner time. Nothing else is paid for: the voice is Microsoft's
free endpoint, the music is generated, the font is Anton (SIL Open Font License).

## Limits worth knowing

- It is a story-short factory, not an animation studio: no cloth, no physics,
  no facial performance beyond six expressions.
- One 1080p frame is roughly half a second on a CPU-only runner.
- Voice needs a network route to Microsoft's speech endpoint; if it is blocked
  the build falls back to silence rather than failing.
