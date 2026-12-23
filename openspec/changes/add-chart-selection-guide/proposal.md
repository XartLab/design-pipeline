## Why

`xy-charting.md` tells an agent how to compose a dashboard page, but not how to choose and encode a
single chart. An agent holding a table of data has no shared guidance on which family fits, when an
encoding misleads, or when a hover is worth adding. Tracked in
[#549](https://github.com/XartLab/design-pipeline/issues/549).

## What Changes

- `skill/references/xy-charting.md`: a Choosing One Chart subsection inside the existing Dashboard
  And Chart Composition section, so it applies to every `vector-data` runtime and is reached through
  the existing links from `stages.md` and `graphics-runtime-routing.md`.
- `skill/references/reference-skill-lieflat-charts.md`: provenance record for the ideas source
  (PolyForm Noncommercial 1.0.0, ideas only), with its `sources.lock.json` and package entries.
- `docs/research/lieflat-charts-study.md`: what was adopted, what was not, and why.

The guidance is advice for the author and reviewer. No gate, automatic check, receipt schema, CLI
command, dependency or vendored file is added.

## Capabilities

- `design-pipeline`: ADDED `Chart selection guidance`.
