# Raw PixelFX run (tools/pixelfx branch)

Upstream repo vendored as a git submodule at `vendor/pixelfx`
(https://github.com/patch-gg/pixelfx, MIT) — including its Claude skill at
`vendor/pixelfx/skills/pixelfx`. Nothing upstream is modified.

This branch renders three of *its own* effects, untuned, with its own CLI:

    node tools/render.mjs "ui/confetti" --mp4 --scale 4
    node tools/render.mjs "impacts/ground-slam" --mp4 --scale 4
    node tools/render.mjs "spawn/poof" --mp4 --scale 4

Run it via the `raw-pixelfx` workflow (dispatch on master with
`ref=tools/pixelfx`). Outputs land in the run's `raw-pixelfx` artifact.
