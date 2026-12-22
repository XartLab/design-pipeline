## ADDED Requirements

### Requirement: Skeleton and keyboard checks in the interaction audit

The interaction audit SHALL offer `audit.skeleton-match` and `audit.keyboard-walk`, each optional and reported as `not-declared` without its declaration.

#### Scenario: A skeleton of another size

- **WHEN** a declared element's height in its loading state differs from its loaded height by more than the larger of 4px and 5% of the loaded height, or its top or left edge moves by more than 1px
- **THEN** `audit.skeleton-match` SHALL fail with both boxes, and every class and attribute it set SHALL be put back.

#### Scenario: A control Tab does not reach

- **WHEN** a visible interactive element in the declared scope never receives focus in a walk of real Tab presses
- **THEN** `audit.keyboard-walk` SHALL fail naming its selector, unless the walk stopped at its 80-press cap, when it SHALL list the element as not measured.

#### Scenario: Stops the browser decides outside the scope or inside a frame

- **WHEN** a radio group's checked member lies outside the declared scope, or Tab moves through several controls inside an iframe
- **THEN** `audit.keyboard-walk` SHALL NOT require the group's unchecked members in the scope to receive focus, and SHALL count the iframe as one stop and go on to the controls after it.

#### Scenario: Focus that cannot be seen, followed or left

- **WHEN** a stop's style does not change on focus, a stop sits earlier in reading order than the one before it, or Tab leaves focus on one element or cycles among several
- **THEN** `audit.keyboard-walk` SHALL fail naming the selectors, and focus and scroll SHALL be as they were before the walk.

### Requirement: Font bytes in the shift report

`verify shift` SHALL report, for each width, the transferred bytes of each font file and the distinct characters the page renders, and SHALL fail a width over `--max-font-kb` only when that option is given.

#### Scenario: A font over budget

- **WHEN** `--max-font-kb 100` is given and a width transfers more than 100 KB of fonts
- **THEN** that width SHALL fail with the files and a subsetting fix.

#### Scenario: No budget given

- **WHEN** `--max-font-kb` is not given
- **THEN** the font bytes SHALL be reported and SHALL NOT change the status.
