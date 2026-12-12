---
sourceMeta:
  id: blender-2d-kits-beta
  kind: github
  url: https://github.com/2233admin/blender-2d-kits-beta/tree/7a8ed928941167715eb587adea4f5b1e9e55f668
  reviewedRevision: 7a8ed928941167715eb587adea4f5b1e9e55f668
  reviewedContentHash: c91a20cca94fccd47257e422e61c1f911a5ba3eee262ce88a7a2cc2a4a98de15
  contentHashScope: ordered UTF-8 sourceFiles with path-and-newline separators
  sourceFiles: blender2dkits/docs/API.md, blender2dkits/docs/translate.md
  reviewedAt: 2026-12-11T00:00:00.000Z
  freshnessDays: 120
  license: MIT for this use, by the owner's agreement of 2026-12-11 (upstream GPL-3.0-or-later; see THIRD_PARTY_NOTICES.md)
  useBoundary: the effect list and the After Effects / Fusion / Resolve translation rows are imported as data by scripts/import-blender2dkits.cjs; the toolkit's Python is not bundled or run
---

# Effect catalog and render runtimes

Design the effect first, pick the runtime last. A visual effect is chosen by what it says on the
screen; whether it ships as CSS, a shader, a Rive file, Lottie, Vello or a Blender render is an
expression decision made against the matrix below, not a constraint that shrinks the design.

## The three files

The layer model, units, effect-stack and easing rules these files assume are in
[layer-scene-contract.md](layer-scene-contract.md).

| File | What it holds | Who writes it |
| --- | --- | --- |
| `effect-catalog.json` | 77 effects (id, stage, parameters with defaults and ranges, summary) and 242 After Effects, Fusion and Resolve effects mapped to them, with route and estimated fidelity | Generated: `node scripts/import-blender2dkits.cjs <blender-2d-kits-beta checkout>` |
| `render-runtimes.json` | Each effect's family and what it needs (pixel, neighbourhood, warp, generate, mask, temporal, global); for each adapter of `adapter-registry.json`, the effects it has built in, the ones it composes, the needs its programmable stage meets, and the sources | Hand-maintained; every native claim cites a source. Adapter identity, support, licence and family stay in `adapter-registry.json` |
| `scripts/effect-runtime.cjs` | Resolves an effect on a runtime to `native`, `composed`, `shader` or `bake` | Code |

## Resolve

```sh
node skill/scripts/effect-runtime.cjs --effects glow,chromatic_aberration,duotone --runtimes rive-runtime,lottie-thorvg,webgpu-wgsl
node skill/scripts/effect-runtime.cjs --family light --runtimes rive-runtime+wgpu
node skill/scripts/effect-runtime.cjs --json
```

The order is fixed: a native feature wins, then a composition of the runtime's own primitives, then a
custom program on a stage that covers every need of the effect, and otherwise the effect is baked into
an image, sequence or video. Baking always works but freezes the effect: no live parameters, no data
binding, no resolution independence. A runtime joined with `+` (`rive-runtime+wgpu`) takes the best level
any part reaches, which is how a vector runtime is paired with a pass layer.

## What the matrix says today

- Vector runtimes carry few effects natively: `rive-runtime` 3 (glow, drop and inner shadow through Vector
  Feathering), Lottie on ThorVG 4 (blur, drop shadow, tint as duotone, tritone as a gradient map),
  Vello 2 (blur, drop shadow), Velato none verified.
- Programmable passes carry everything: WebGPU and wgpu reach all 77 as shaders, WebGL 2 all but the
  whole-row sort. PixiJS adds five built-in filters on top.
- So a component that needs rich effects pairs a vector runtime (shape, state, data binding) with a
  pass layer (WebGPU in the browser, wgpu in Rust). `rive-runtime+wgpu` and `lottie-thorvg+webgpu-wgsl` leave
  nothing to bake.
- Blender (blender2dkits) has every effect, measured, but only offline: it is the reference render
  and the asset factory, never the component runtime.

## Writing it into a design

A change that uses effects lists them by catalog id with parameter values in its `motion.md` (or the
design notes when nothing moves), names the target runtime or stack, and records the level the resolver
returned for each. An effect that resolves to `bake` in a live, data-bound component is a design
problem to settle before build: drop it, move to a stack that runs it, or accept the frozen version on
purpose.

When a reference names a tool's effect ("AE Glow", "Resolve Halation"), look it up in
`effect-catalog.json` `translations` (names and Chinese aliases) to get the catalog id, then resolve.

Runtimes are named by their `adapter-registry.json` id (`dom-css-waapi` covers CSS filters and SVG filter
primitives; `webgl2-glsl`, `webgpu-wgsl`, `pixijs-v8`, `wgpu`, `vello`, `velato`, `lottie-thorvg`, `rive-runtime`,
`blender2dkits`). Rive, Lottie and Velato form the `vector-animation` family in `graphics-runtime-catalog.json`.

## Keeping it current

Rerun the importer when blender2dkits gains effects, then classify each new id in
`render-runtimes.json` `effects`; the test fails until every catalog id is classified. When a runtime
ships a new built-in effect, add it to that runtime's `native` list with the source that says so. A new runtime
is registered in `adapter-registry.json` first; the test rejects a matrix entry the registry does not know.
