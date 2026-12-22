# Design

## File ownership

- `reference-refine-core.cjs` owns the comparison, tolerances, stop rules and the rounds record; the
  CLI function only measures, calls it and shapes the result.
- Rounds are written to `.design-pipeline/refine/<slug>/rounds.json` with the reference hash. No gate
  or receipt reads it.

## Tolerances

New starting values in one table in the core (ground lightness 0.05, chroma 0.03, accent share 0.05,
neutral share 0.1, hue spread 20, weight offset 0.1, symmetry 0.1, whitespace 0.1; reference colour
distance 8 in OKLab x 100). They are not calibrated against a reference set; a result inside them is
conformance with the measured reference, not visual acceptance.

## Not included

Token drift for page references, and the canvas page. Page references already go through
`reference extract` and `replicate-taste-canvas`.

## Compatibility

No path or artefact shape changes. `--render` and `--max-rounds` are registered in `KNOWN_OPTIONS`.
