# Replicate measures with extract-taste and binds an optional taste canvas

## Why

Closes #431. Depends on `bundle-ibelick-skills`, which ships ibelick's `extract-taste` under
`skill/vendor/ibelick-skills/upstream/skills/extract-taste/`.

The replicate extract step measures a live page with `reference extract`, which covers the palette,
type scale and spacing. Letter spacing, radii, shadows, gradients, transitions, keyframes and hover
states are still read by eye, so `DESIGN.md` and `MOTION.md` carry estimates for them. The packaged
`measure.mjs site` measures these from the rendered page and captures desktop and phone screenshots.
`measure.mjs image` gives an image reference's palette shares and a labelled pixel grid. The extract
step names neither.

`extract-taste` also builds a taste canvas, the reference's palette, fonts, type scale and key
elements rebuilt as live code in `taste/<slug>/`. A canvas helps when the task borrows a style for
something new, or when the owner wants to see the elements rebuilt. The replicate flow neither checks
nor binds one, so a canvas edited after the owner confirmed the extraction drifts past that
confirmation.

## What Changes

- The extract instruction measures first. For a live page it runs `reference extract`, then the
  packaged `measure.mjs site`, and names what the second adds. For an image it runs
  `measure.mjs image` and `pick`. `DESIGN.md` and `MOTION.md` take their values from these
  measurements. `reference extract` stays the only source of `palette-evidence.json`, and
  `measure.mjs` writes no evidence file.
- A taste canvas is optional at every tier. The instruction offers it in one sentence, with its
  `measure.mjs check` command.
- When `taste/<slug>/index.html` exists, `next` checks two things. `taste-canvas-script-edited`
  reports a `canvas.js` that is missing or differs from the packaged `canvas/canvas.js`.
  `taste-canvas-template` reports an `index.html` that is the packaged example, unchanged.
- The owner's extraction confirmation binds each canvas `index.html` beside the four files it already
  binds, and the ask shows each canvas before the design-system previews. A canvas edited, added or
  removed after the confirmation reopens it. The web interaction pass binds the canvases too.
- With a canvas, the ui work step and the web build step tell the agent to build with it as the
  packaged "Building with a taste" section says.

## Capabilities

- `design-pipeline`: MODIFIED `Replicate mode extracts the reference before it builds` and
  `The owner confirms the extraction and later stages stay bound to it`. ADDED
  `Replicate builds follow an existing taste canvas`.

## Boundaries

No new gate, receipt schema, CLI command or option. The canvases join the existing extraction digest.
`next` launches no browser and never runs `measure.mjs`. The agent runs `site`, `image` and `check` as
the instruction says. The canvas findings compare bytes with the packaged files only, and the canvas
rules stay in the upstream `measure.mjs check`. The confirmation records the owner's words, never
Visual Acceptance.
