# Design: template bank screen components

## Contract for one component

A component is one folder, `skill/tools/template-bank/templates/<id>/`, holding four files, and the
four paths listed under `required` in `skill/references/package-resources.json`:

| File | Content |
| --- | --- |
| `manifest.json` | the existing template manifest plus `kind: "component"`, `parts`, `states`, `provenance.confidence`, `aspect: "free"` + `aspectRange` + `minSize` |
| `layout.cjs` | `module.exports = function layout(d)`, drawing with `Doc` and `parts/` primitives |
| `template.svg` | the default render, byte for byte |
| `spec.md` | purpose, states, measured numbers, estimated numbers, differences from the source |

Ids are family first with the pack prefix (`texture.ef-chart-ground`, `hud.ef-locator-rings`).
Adding one touches no shared file except `package-resources.json` (a list append) and, only when no
role fits, the pack's `style.json` palette. `tests/template-components.test.cjs` discovers it.

## Manifest keys

- `kind`: absent (layout template) or `"component"`; any other value is a load error.
- `parts`: `{ <measured element>: <parameter> | <slot> | "art-slot" | "fixed:<reason>" }`. Required
  and non-empty for a component; a value that names nothing is a load error with the list of names.
- `states`: `{ <lowercase-name>: { <param>: value, "palette.<role>": "#RRGGBB" } }`. Values are
  validated with the same coercion as `--param`. `--state` applies the preset, `--param` wins.
- `provenance.confidence`: `measured` or `estimated`; required for a component.
- `aspect: "free"`, `aspectRange: [min, max]` (width / height), `minSize: "WxH"`: `--size` accepts
  any size inside; the canvas and every listed size must be inside too. Other aspects keep the
  existing same-ratio rule; `aspectRange` / `minSize` without `aspect: "free"` is a load error.

## Layout registry

`bank.cjs` no longer names the layout modules. On first use it reads every
`layouts(-<name>)?.cjs` beside it (each exporting `LAYOUTS`) and every `templates/<id>/layout.cjs`
(exporting one function), and `collectLayouts` merges them; an id defined twice throws
`layout <id> is defined twice, in <file a> and in <file b>. Fix: keep one of them`. A manifest
without a layout fails at load with the path to add.

## Render

`render(id, { state, seed, ... })`: `resolveParams` merges the state preset under the explicit
overrides. `Doc.seed` (default 1, `--seed` overrides) feeds generated parts; for layouts `--seed`
still varies rhythm knobs as before. `Doc.text` and `Doc.lettering` mark the document as drawing
text; a component that drew none gets `data-no-text="1"` on the root, which the browser half
already honours. The 78 layout templates' renders are unchanged byte for byte (verified by hashing
every layout render at every listed size before and after).

## Motion

A render is one still frame. Anything that moves is an ordinary parameter (`progress`, `spin`,
`pan_x`, `position`, the seed), and a film renders one file per frame. `measure.unsupportedGeometry`
reports `<animate>`, `<animateTransform>`, `<animateMotion>`, `<animateColor>`, `<set>`,
`<script>` and CSS `animation`, `transition` and `@keyframes` (in `<style>` and `style=""`) with the
fix "Expose what moves as a parameter instead". Frame addressing and players are later work.

## Primitives

`tools/template-bank/parts/<name>.cjs` export `params` (ranges) and `draw(d, box, opts)`; options
are checked by `layout-kit.partOptions`, so an out-of-range value fails with a fix instead of
drawing garbage. Pilot primitives: `contours` (seeded gradient-noise height field, domain warp,
stretch, marching squares, simplified and smoothed polylines), `grid` (centre-anchored line grid,
intersection crosses, dot-grid pattern), `markers` (seeded sparse chart markers with a minimum gap
and pan reach), `arcs` (seeded long arcs, solid, hairline and dashed), `halftone` (rotated lattice
band with edge and end falloff), `rings` (rings on a tilted, projected ground plane with segments,
ticks, spokes, riding triangles, a flat centre mark and a glow filter).

## Lists and counts

`template list` entries gain `kind`, the free-aspect fields, `parts` and state names; `--kind`
filters. Style summaries count layout templates in `templates` and components in `components`, so
existing per-pack counts do not change. Distillation compares a draft against layout templates only.

## Evidence

Rendered evidence for the pilots (each state at 1920x1080 beside its source frame, plus one very
different size) is kept outside the repository; the reference footage is private and never copied.
Gate results are Component Conformance only; whether a pilot looks right is the owner's call.
