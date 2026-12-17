# Reference taste canvas: a reference's design language as a measured, reusable page, refined against the reference

## Why

`reference extract` measures a reference page's palette, type scale and spacing, and
`template-bank/reference-measure.cjs` measures a still's pixel distributions, but the result is JSON
and a DESIGN.md draft. Nothing puts the measured palette, fonts, sizes and real components on one
page that a later agent can read as material, a screenshot or poster reference yields no font,
weight, radius or component measurement, and UI work has no loop that renders, compares with the
reference and narrows the gap. The owner compared this tool with ibelick's extract-taste and
refine-taste (2026-12-15): measurement and reusable artefacts exist here, the canvas and the
refine loop do not.

## What Changes

- `reference canvas`: from an existing extraction (and the template-bank style pack when present),
  write `taste/<slug>/index.html` + `canvas.js` under the ignored `.design-pipeline/`: palette with
  roles and shares, font families and weights, the type scale, spacing and radius steps, and a row
  of real components built only from measured values. Every number on the page carries its source
  (computed style, pixel measurement, or `(low confidence)`).
- Screenshot references: measure what pixels allow (palette, rhythm, radius candidates from edge
  curvature, type-size ratios from text boxes) and mark font family and weight as `unmeasured`
  unless the page itself is available. Nothing is guessed from the picture.
- `reference refine`: render the canvas or the built surface, compare it with the reference still using the
  template bank's pixel measures, and report per-property deltas with what to change. A round is recorded; the loop stops on a stated tolerance or a round limit.

Not in this change: browser-side comments that the agent applies live. It needs a long-running
local server and an edit channel; it is a follow-up once the loop above exists.

## Capabilities

- `design-pipeline`: ADDED `A reference's design language is written as a measured canvas` and
  `A canvas is refined against its reference in recorded rounds`.

## Reuse

- `reference-extract-core.cjs` (palette, type, spacing evidence) and `reference-measure.cjs` (pixels).
  `look-core.cjs` is not on main (it is on the film branch), so look comparison and
  `built-style-drift-core.cjs` token drift are follow-ups, not used here. No new gate, receipt schema, target resolver or policy digest;
  Component Conformance and Visual Acceptance stay separate and the canvas claims neither.

## Impact

- New: canvas writer and refine round module under `skill/scripts/`, `tests/reference-taste-canvas.test.cjs`.
- Changed: `cli-core.cjs` (subcommands, flags in `KNOWN_OPTIONS`), `reference-spec.md`, `SKILL.md`,
  `package-resources.json`, `scripts/test-manifest.json`, `CHANGELOG.md`.
