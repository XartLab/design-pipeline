# Design

## Where the numbers come from

`capture-rive.cjs` imports `canvas_advanced.mjs` from `@rive-app/canvas-advanced` resolved from the
working directory (or `--rive-module <dir>`) and passes `rive.wasm` as `wasmBinary`. The runtime
runs in Node without a canvas; nothing is drawn. Each run makes a fresh artboard and state machine
instance, settles it (advance until it stops, at most two seconds so a looping idle does not stall)
and steps it at `1 / fps` seconds (default 60). Results are deterministic: no wall clock, no
browser scheduling.

## Probe

```json
{ "file": "switch.riv", "artboard": "Main Artboard", "stateMachine": "Main State Machine",
  "canvas": { "width": 600, "height": 500 }, "fit": "contain", "alignment": "center", "fps": 60,
  "targets": { "step": 1 }, "thresholds": { "minTargetPx": 24, "minControlGapPx": 8 },
  "transitions": [{ "input": "Click", "to": "fire", "back": "fire",
    "nodes": [{ "name": "Switch 2", "box": [-30, -30, 30, 30] }],
    "durations": { "base": 150, "ratio": 2, "steps": 4 }, "maxMs": 5000 }] }
```

`canvas` is the CSS size the component is shown at; `computeAlignment(fit, alignment, canvas,
artboard bounds)` gives the matrix from artboard units to CSS px. `targets: false` skips hit
areas. `to` / `back` are a number, a boolean or `"fire"` for a trigger. A node's `box` is its local
rectangle in artboard units; without it the node is a point (Rive exposes no node bounds).
`durations` is `{ values }` or a `durationScale` input, with an optional `tolerance` in ms (default
half a frame, the sampling error). `fps` and `targets.step` (artboard units per hit-test cell) must
be positive numbers; anything else fails naming the field instead of falling back to the default.

## Checks

- Hit areas: `listensToButtonAt` on a grid of cell centres (default half a CSS px per cell, capped
  at 2048 cells a side), 4-connected regions, each region's cell bounds mapped to CSS px. The
  bounds are exact to one cell (`resolutionPx`). Regions are judged by `audit.target-size` and every
  pair by `audit.control-gap` with the audit's own thresholds and edge distance. Listeners that
  touch or overlap merge into one region.
- Interrupt: run 1 sets `to`, waits until the sampled nodes have been still for ten frames, sets
  `back` and waits again (start, end, closing run). Run 2 sets `to` and sets `back` once the node
  that travels furthest is halfway. Both distances are `interrupt-core`'s `geoStep`, the measure
  `analyze` reads progress with, so a node turning in place counts the arc of its turn: a square
  turned 180 degrees ends with its starting box. Both go to `interrupt-core.analyze` per node, as in
  `verify interrupt`; a node that `back` does not return is `one-way`. Opacity is fixed at 1.
- Duration: the last frame in which a sampled node moved, in ms from the input change, against the
  declared scale with `onScale`.

The output is `{ scene, targets, transitions, status }` in the `cli-result` envelope; statuses are
`passed`, `failed`, `unmeasured`, `not-declared`, `not-applicable`, as elsewhere. Measured results
are Component Conformance; Visual Acceptance stays with the owner.

## Files

`skill/tools/rive-scene/` (both files, listed in `package-resources.json`); the runtime is not
bundled. Test fixtures are not packaged.
