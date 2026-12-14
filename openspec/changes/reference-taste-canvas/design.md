# Design

## File ownership

- Canvas data model: built from `extraction.json` / `palette-evidence.json`; no second extraction.
- Output stays in ignored `.design-pipeline/taste/<slug>/`; nothing is copied from the reference
  (ids, hashes, numbers and source URL only, as `distill.cjs`).
- Refine rounds append to the existing review record; no new receipt schema.

## Screenshot path

Pixels give palette, balance, rhythm and radius candidates. Font family, weight and component
structure are not recoverable from pixels with the current tools: the canvas shows them as
`unmeasured` and the agent asks for the page or the font, never picks one.

## Refine loop

1. Render the canvas (or built surface) at the reference viewport.
2. Compare: pixel-measure deltas and palette match of the render against the reference still.
3. Emit one list of deltas, each with property, measured, reference, tolerance.
4. The agent edits tokens or CSS; the next round re-measures. Stop on all within tolerance,
   no improvement for two rounds, or the round limit.

Tolerances are new, starting values in `reference-refine-core.cjs` (not calibrated against a reference set); the tolerances the first draft planned to reuse live in `look-core.cjs`, which is not on main. Page references (token drift against an extraction) are not refined yet.

## Compatibility

No path or artefact shape changes. New flags are registered in `KNOWN_OPTIONS`. Disk note: this
change was written while the volume had about 3 MB free; run `npm test` after space is freed.
