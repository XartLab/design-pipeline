# Template bank screen components

## Why

The template bank holds 78 whole-screen layouts. A screen in a style pack is built from smaller
measured elements (a contour field, a chart ground, a halftone band, a locator ring) that agents
redraw by eye every time, and the owner has picked about 49 such elements from reference films of one
pack. There is no place in the bank for an element that is not a full layout, no way to name the
looks one element takes in different shots, no free aspect, and every layout lives in a shared
`layouts*.cjs` table, so parallel workers adding elements would collide on shared files.

## What changes

- A manifest may declare `kind: "component"`: one measured element, rendered as a pure function of
  parameters, slots, size, seed and palette roles to one still SVG, checked by the existing check.
- Optional manifest keys, validated at load: `parts`, `states`, `provenance.confidence`, and
  `aspect: "free"` with `aspectRange` and `minSize`.
- A template folder may carry its own `layout.cjs`; the registry reads the shared tables and these
  files and fails on an id defined twice, naming both files.
- `template render --state <name>`; `template list` shows kind, parts and states and takes
  `--kind layout|component`.
- Text-free component renders carry `data-no-text="1"`.
- The static check fails motion markup (`<animate*>`, `<set>`, `<script>`, CSS `animation`,
  `transition`, `@keyframes`) as `unsupported-geometry`: motion is exposed as parameters.
- Shared drawing primitives in `tools/template-bank/parts/`.
- Four pilots in `arknights-endfield`: `texture.ef-contour-field`, `texture.ef-chart-ground`,
  `texture.ef-halftone-band`, `hud.ef-locator-rings`, with palette roles added to the pack.

## Scope

Phase 1 is static and parametric. Out of scope: frame addressing, a web or film player, drives that
animate parameters over time, and the other 45 picked elements (later workers add them with this
contract). Nothing here blocks those.

## Affected capabilities

- `design-pipeline`: template bank (manifest contract, render, list, static check).

## Reused

The manifest schema `design-pipeline.template-bank-template.v1`, `bank.render` and `Doc`, the static
check and its `unsupported-geometry` rule, the browser half's `data-no-text`, style-pack palettes,
`template list` / `template render` and their exit codes, `tests/template-bank.test.cjs`. No new
schema, gate, receipt or command.
