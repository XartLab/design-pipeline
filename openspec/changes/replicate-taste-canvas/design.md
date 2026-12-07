# Design

## File ownership

- `skill/scripts/workflows/replicate.cjs` owns the canvas lookup (`canvases`), the packaged-file
  lookup (`tasteFile`), the two canvas findings, the bound inputs (`currentInputs`, `changedFiles`,
  `boundReferenceFiles`), the extract instruction and ask, and `tasteBuild`, the build sentence.
- `workflows/web.cjs` (`BUILD`) and `workflow-core.cjs` (the ui `work` stage) append `tasteBuild` in
  replicate mode.
- `skill/vendor/ibelick-skills/` belongs to `bundle-ibelick-skills`. This change reads
  `UPSTREAM-SKILL.md`, `measure.mjs`, `canvas/canvas.js` and `canvas/index.html` there and writes
  nothing.

## What a canvas is

A canvas is `taste/<slug>/index.html` at the project root, with its `canvas.js` beside it. Every
`taste/*/index.html` counts, sorted by path. A project at any tier may hold none.

## What `next` checks

For each canvas, `next` compares bytes with the packaged files:

1. `taste-canvas-script-edited`: `canvas.js` is missing or differs from the packaged
   `canvas/canvas.js`. Upstream copies that file and never edits it.
2. `taste-canvas-template`: `index.html` equals the packaged `canvas/index.html`, the example
   template.

The rules on a canvas's values, header rules and pieces have one source, the upstream
`measure.mjs check`, and this change does not restate them. A missing packaged file fails `next` with
a reinstall fix instead of skipping the comparison.

## Binding

`extractions[].inputs` holds the four fixed files plus one key per canvas `index.html`.
`changedFiles` compares the union of stored and current keys. An edited, added or removed canvas is a
change, and a record made before this change has no canvas key, so it reopens once a canvas exists.
`extractionDigest` hashes the same `inputs`, so the web description approval and the ui delivery and
review bind the canvases with no second list.

`boundReferenceFiles` adds the canvases to the web interaction pass. Without them, a re-confirmed
canvas would leave a quick web project's probe and review passed over the old canvas, while a
re-confirmed `reference.md` reopens both.

## Guides

`GUIDES` lists paths relative to the skill root, and agents read them from the action. The packaged
`UPSTREAM-SKILL.md` joins the list because it documents the `site`, `image` and `check` commands the
instruction names. The component-source catalog already cites
`vendor/emil-design-eng/upstream/skills/emil-design-eng/UPSTREAM-SKILL.md` as a guide.

## Tradeoffs

- The canvas is optional. Replicate reproduces the reference from measured values in `DESIGN.md` and
  `MOTION.md`, with or without a canvas. A canvas pays off when the task borrows a style for
  something new, or when the owner wants to see the reference's elements rebuilt.
- The agent runs `measure.mjs check` by the instruction, and `next` does not require its pass. `next`
  re-runs the findings on every call, and `check` launches a browser. Requiring the pass needs a pass
  record bound to the canvas hash, which this change does not add.
- The agent runs `measure.mjs site` by the instruction, and it writes no evidence. It fills the gap
  until `replicate-measured-extraction` lands, which has `reference extract` measure radii, shadows
  and motion itself. After that, narrow the instruction to what `reference extract` still does not
  capture: hover states, screenshots and image references.
- `next` names the absolute paths of the packaged files and never spawns `measure.mjs`.

## Compatibility and migration

None. A project without `taste/` behaves as before. A stored confirmation with no canvas key reopens
once when the project holds a canvas. No stored decision is rewritten.
