## ADDED Requirements

### Requirement: Taste canvas route keeps references private

The skill SHALL route taste-canvas studies through `references/taste-canvas.md`, which states that the canvas is a study artifact whose reusable output becomes components in the target library, and that reference images and frames of copyrighted works stay out of the repository.

#### Scenario: Worked example ships without reference media

- **WHEN** `examples/monitor-taste-canvas/` is inspected
- **THEN** it SHALL hold no image or video, its `canvas.js` and `annotate.js` SHALL equal the packaged bytes, and it SHALL name no work.
