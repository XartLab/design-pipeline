# Design

## Sources

- `2233admin/blender-2d-kits-beta` at `7a8ed928941167715eb587adea4f5b1e9e55f668`: `blender2dkits/docs/API.md`
  (the generated fx table) and `blender2dkits/docs/translate.md` (generated from `translate_data.py`). Both are
  read by `scripts/import-blender2dkits.cjs`; nothing of the toolkit's Python is bundled or run. Two
  internal markers (`adjustment_in`, `adjustment_mix`, the adjustment-layer plumbing) are left out.
- Runtime facts, each cited in `render-runtimes.json`: W3C Filter Effects; PixiJS 8 filters guide;
  Vello's filter module (Gaussian blur, drop shadow, flood, offset, single primitive); Velato 0.11
  docs (missing position keyframe easing and time remap); ThorVG (blur, drop shadow, tint, tritone,
  fill), LottieFiles' After Effects compatibility page and dotlottie-web; Rive's Vector Feathering
  and data binding docs.

## Model

An effect has one family (colour, blur, light, distort, texture, glitch, transition, material, time) and
one or more needs (pixel, neighbourhood, warp, generate, mask, temporal, global). A runtime lists the
effects it has built in (`native`), the ones it composes from its own primitives without code
(`composed`), and the needs its programmable stage can meet (`program`). Resolution takes the first
of native, composed, shader (every need is programmable) and bake. Bake is always available because
every runtime draws images, so the matrix has no empty cell; it is also the honest signal that an
effect loses live parameters there. A `+` stack takes the best level of its parts.

## Findings

Vector runtimes carry two to four effects each natively; WebGPU and wgpu reach all 77, WebGL 2 all
but the row sort. Rich effects on a data-bound vector component therefore mean a vector runtime plus
a pass layer, and Blender stays the offline reference and asset source.

## Declined

- Per-effect shader code: the catalog says what an effect needs, not how a given engine writes it.
- Runtimes without a verifiable effect list (Canvas 2D `filter`, which is uneven across browsers;
  community filter packs) are left out until a source is recorded.
