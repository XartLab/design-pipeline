## MODIFIED Requirements

### Requirement: text and layout checks
When element data is supplied, the pipeline SHALL fail text below WCAG AA contrast against a known
opaque background and text outside the viewport, and SHALL warn on near-miss edge alignment, flat
type hierarchy and excessive distinct text sizes. Text on an image, gradient or texture SHALL be
judged by the same `text-contrast` check against the worst 5% of the ground pixels that
`composition capture` samples.

#### Scenario: Text fails a measurable constraint
- **WHEN** supplied element data shows text below WCAG AA contrast against a known opaque background or text outside the viewport
- **THEN** the pipeline SHALL fail with a concrete fix

#### Scenario: Text on a textured ground
- **WHEN** captured text sits on a background image or gradient and the 5th percentile of its contrast against the ground pixels under it (text hidden) is below 4.5:1, or 3:1 for large text
- **THEN** the pipeline SHALL fail with `text-contrast`, stating the worst-5% and mean contrast, and a fix that names lowering the texture's strength or backing the text
- **AND** `composition capture` SHALL sample only the screenshot pixels under the text's own line boxes (its text nodes' client rects, not the element's padding or the rest of a block's row), with all text hidden

#### Scenario: Ground not sampled
- **WHEN** element data has text with an unknown background and no ground sample
- **THEN** the pipeline SHALL warn `contrast-unmeasured` with the recapture fix
- **AND** the text SHALL NOT be skipped

#### Scenario: Layout has a near miss
- **WHEN** supplied element data shows near-miss edge alignment, flat type hierarchy, or excessive distinct text sizes
- **THEN** the pipeline SHALL warn with a concrete fix
