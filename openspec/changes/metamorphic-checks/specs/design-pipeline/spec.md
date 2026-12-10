## ADDED Requirements

### Requirement: Box relations have pure, tested definitions

`skill/tools/room-model/room-model.cjs` SHALL export `rectsEqual`, `overlapArea`, `containsRect` and `orderedNonDecreasing`, dependency-free, returning a neutral value for input outside the domain, with properties and mutants that must be rejected.

#### Scenario: Disjoint rectangles

- **WHEN** `overlapArea` receives two rectangles that do not intersect
- **THEN** it SHALL return 0.

### Requirement: A page is compared with itself under a declared change

The interaction audit SHALL provide the optional check `audit.metamorphic`, declared in `declare.metamorphic` with the relations `theme-invariant`, `idempotent`, `text-fits` and `density-ordered`. It SHALL apply the declared variation, read boxes, restore the page, and fail when the relation does not hold.

#### Scenario: A theme switch moves an element

- **WHEN** switching the declared theme attribute changes a box by more than the tolerance
- **THEN** the check SHALL fail naming the element, both values and both boxes.

#### Scenario: A longer text overlaps

- **WHEN** a declared text makes an element leave its container or overlap a sibling
- **THEN** the check SHALL fail naming the text and the overlap.

#### Scenario: Compact is roomier than comfortable

- **WHEN** the declared metric decreases along the compact-to-roomy order
- **THEN** the check SHALL fail.

#### Scenario: Not declared and no match

- **WHEN** a probe has no `declare.metamorphic`
- **THEN** the check SHALL report `not-declared`, and a selector matching nothing SHALL fail.

#### Scenario: The page is left as found

- **WHEN** the check finishes
- **THEN** attributes and text SHALL be restored and the page HTML SHALL be unchanged.
