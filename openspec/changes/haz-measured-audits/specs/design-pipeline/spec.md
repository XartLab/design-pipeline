## ADDED Requirements

### Requirement: Haz's measured rules in the interaction audit

The interaction audit SHALL offer `audit.dead-zone`, `audit.boundary-contrast`, `audit.focus-obscured`, `audit.label-proximity`, `audit.cursor` and `audit.even-inset`, each optional and reported as `not-declared` without its declaration.

#### Scenario: A gap between a list's items

- **WHEN** a point between the first and the last item of a declared hover list hits no item
- **THEN** `audit.dead-zone` SHALL fail with the dead pixels out of the span.

#### Scenario: A faint boundary

- **WHEN** a declared part's drawn border, or its fill when it has no border, is under `thresholds.contrastBoundary` against its surface
- **THEN** `audit.boundary-contrast` SHALL fail with the ratio and both colours.

#### Scenario: A focused item under an arrow

- **WHEN** a focused item of a declared scrolling row overlaps a visible declared cover by more than 0.5px
- **THEN** `audit.focus-obscured` SHALL fail, and focus and scroll SHALL be as they were before the reading.

#### Scenario: Uneven insets

- **WHEN** the space beside a declared box's first text differs from the space above its capitals by more than 1px
- **THEN** `audit.even-inset` SHALL fail with both measurements.

### Requirement: Contrast cap and text alignment

`audit.text-contrast` SHALL fail text above `thresholds.contrastMax` when the probe sets it, and `audit.layout-alignment` SHALL compare the items' rendered text when a group declares `"measure": "text"`.

#### Scenario: Pure white on pure black

- **WHEN** the probe sets `contrastMax` to 18 and text is 21:1
- **THEN** `audit.text-contrast` SHALL fail it with the ratio above the cap.
