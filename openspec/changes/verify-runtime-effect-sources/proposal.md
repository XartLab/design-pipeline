## Why

#481 left several cells of `render-runtimes.json` conservative because their sources were not read:
ThorVG's Lottie matrix, Velato's layer effects, Rive beyond feathering, the community `pixi-filters`
package, Canvas 2D `ctx.filter` and Skia's CanvasKit. A designer choosing a runtime for an effect-heavy
component (KatanaUI #405 leans to Rive) gets wrong answers in both directions: Rive's new GPU Canvas runs
WGSL shaders, so effects reported as bake actually run live, while Velato's blur is only parsed and
never drawn by the Vello sinks. `motion-primitives.json` also still keys runtimes as `css`, `waapi`,
`animejs` and `gsap`, names the registry does not know. Tracking issue #486.

## What Changes

- `render-runtimes.json`: ThorVG cites its Lottie support wiki and gains seven composed effects (glow, soft,
  vignette, four wipes from masks, mattes and blends); Velato explains why its parsed effects do not draw;
  Rive gains a programmable stage (GPU Canvas WGSL, no compute) with its experimental scope; three rows join:
  `pixi-filters` (22 native, 6 composed, resolved as `pixijs-v8+pixi-filters`), `canvas-2d` (CSS and SVG
  filters, Safari caveat) and `canvaskit` (Skia image filters and SkSL runtime effects).
- `adapter-registry.json` registers `pixi-filters`, `canvaskit`, `animejs` and `gsap` (reference-only,
  licences unverified); the graphics catalog routes them. No parallel runtime list.
- `motion-primitives.json` `runtimeCapabilities` is keyed by registry id: `dom-css-waapi` takes the better
  of the former `css` and `waapi` cells, `animejs` and `gsap` keep theirs, and Rive and Lottie on ThorVG
  are filled where a source covers the primitive (orbit, trim line). Absent means not assessed.
- `tests/runtime-capabilities.test.cjs` (in the manifest): registry ids only; one claim per effect with a
  source; bake equals what no claim or stage reaches; a stack is the minimum of its members in any order;
  the verified cells.
- `effect-catalog.md` and `motion-foundation.md` describe the new reading.

## Capabilities

- `design-pipeline`: ADDED `Runtime effect claims are verified at their source`, `Motion primitives name
  runtimes by registry id`.

## Reuse

- The resolver, its four levels, the registry, the graphics catalog and the motion vocabulary are unchanged;
  this only fills and corrects their data. No gate, receipt schema, CLI command or flag.

## Impact

- The `effect-catalog-runtime-matrix` scenario that used `rive-runtime` for "chromatic aberration bakes"
  now uses `vello`, since Rive reaches it as a shader.
