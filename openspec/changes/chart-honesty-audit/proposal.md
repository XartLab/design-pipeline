## Why

#549 wrote down how to encode a chart honestly, but nothing checks it. A bar axis that starts above 0,
a circle whose radius follows the raw value, and a dozen categories told apart by hue can all be
computed from the rendered page. Tracked in
[#551](https://github.com/XartLab/design-pipeline/issues/551).

## What Changes

- Two optional checks in the existing audit probe of `verify interaction`, declared in
  `declare.charts`: `audit.chart-scale` (bar lengths and mark areas proportional to their values) and
  `audit.chart-hues` (at most `thresholds.maxCategoryHues` hues tell categories apart).
- `math-first-rules.md`, `workflow-web.md` and `xy-charting.md` document them and their limits.

The rules restate ideas recorded in `skill/references/reference-skill-lieflat-charts.md` (PolyForm
Noncommercial, ideas only); the code is this project's own. No gate, command, receipt schema or
dependency is added, and a probe that declares no chart keeps its result.

## Capabilities

- `design-pipeline`: ADDED `Chart encoding audit`.
