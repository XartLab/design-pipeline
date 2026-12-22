# Reference refine rounds: a numeric stop check for a render against its reference still

## Why

`refine-taste` (vendored in `ibelick-skills`) brings a taste canvas closer to its source version by
version, and decides by eye when to stop. It records no measured distance to the source, so a round
that moves a piece the wrong way, or a run that has stopped improving, shows only in the pictures.
`reference-measure.cjs` already measures a still's palette, balance, symmetry and whitespace without
a model. Nothing compares two stills with it, or counts rounds.

## What Changes

- `reference refine --image <reference> --render <screenshot>`: measures both stills with the existing
  pixel measures, lists each property's delta against its tolerance (and each reference colour with 5%
  or more of the picture against the nearest render colour), and records the round in
  `.design-pipeline/refine/<slug>/rounds.json`.
- Stop rules: `converged` (all within tolerance), `stalled` (two rounds without improvement),
  `round-limit` (`--max-rounds`, default 8). A changed reference file marks earlier rounds stale.
- It edits nothing and claims no acceptance. It is a check beside `refine-taste`, not a second
  canvas or a replacement for its versions and comments.

An earlier attempt (pull requests 527 and 528) also wrote a canvas page. That part duplicates the
vendored `extract-taste` canvas and is not carried over.

## Capabilities

- `design-pipeline`: ADDED `A render is compared with its reference still in recorded rounds`.

## Reuse

- `skill/tools/template-bank/reference-measure.cjs` for pixels; no gate, receipt schema, target
  resolver or policy digest.

## Impact

- New: `skill/scripts/reference-refine-core.cjs`, `tests/reference-refine.test.cjs`.
- Changed: `cli-core.cjs` (subcommand; `--render` and `--max-rounds` registered), `workflow-web.md`,
  `package-resources.json`, `scripts/test-manifest.json`, `CHANGELOG.md`.
