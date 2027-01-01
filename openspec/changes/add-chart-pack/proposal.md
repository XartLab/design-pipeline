## Why

The skill tells an agent which chart to choose (#549) and audits whether a chart is honest (#551), but
every chart is still drawn from nothing. The results differ in labels, detail and interaction, and the
owner corrects the same things again. Tracked in
[#584](https://github.com/XartLab/design-pipeline/issues/584).

## What Changes

- `skill/tools/chart-pack/`: nineteen charts in six looks from one JSON spec. `render` writes a
  self-contained page and the probe for the existing `verify interaction` audit, `gallery` writes one page
  with all of them, `kit` writes a module for a project without this skill.
- `skill/references/chart-pack.md`: which chart, which look, the spec and the three handoff lines.
- Links from `xy-charting.md`, `graphics-runtime-routing.md` and `skill/tools/README.md`.
- `docs/research/chart-pack-study.md`: what was studied, taken and left.

- `skill/scripts/interaction/audit-page.cjs`: the contrast check reads an embedded picture (the paper
  grain) by its darkest and lightest points, and judges an SVG shape by its ink instead of its box.
- `docs/chart-pack/`: the gallery and a one-file chart for tools without Node, such as a Gemini sandbox.
- `gallery --spec`: the owner's own data in every look, to pick from in the page.

No gate, receipt schema, public CLI command or dependency is added. The pages are checked by the
existing interaction audit.

## Capabilities

- `design-pipeline`: ADDED `Chart pack`, `Chart pack handoff`, `Contrast on embedded pictures and beside shapes`.
