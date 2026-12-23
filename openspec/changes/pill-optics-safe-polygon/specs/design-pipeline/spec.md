## ADDED Requirements

### Requirement: Rounded-end insets are tested functions

`skill/tools/room-model/room-model.cjs` SHALL export `cornerLoss` and `pillInsets`, dependency-free, returning zero values instead of throwing for input outside the domain and citing the source's CSS in a comment.

#### Scenario: The label's mean space is the padding

- **WHEN** `pillInsets` receives any one-line button and the label at an end takes `labelEdge` as extra margin
- **THEN** the mean space between the rounded edge and the label, sampled over the height, SHALL equal `px`.

#### Scenario: The icon is concentric

- **WHEN** a 1lh icon at an end takes `iconEdge` as margin
- **THEN** it SHALL sit `py` from the top, the bottom and the end, and on a round end its centre SHALL be the arc's centre.

#### Scenario: A radius beyond the half height

- **WHEN** `cornerLoss` receives a radius above the half height, such as `999px`
- **THEN** it SHALL return what a round end takes.

### Requirement: Hover intent uses the safe polygon

`hoverIntent`'s safe zone SHALL be the convex hull of the pointer's previous position and the popover's four corners with a 0.5 px buffer, and the item under a pointer that rests inside SHALL respond after 50 ms.

#### Scenario: The source's three pointer paths

- **WHEN** the diagonal, stop and hover-card paths are simulated
- **THEN** the popover SHALL stay open on the diagonal and hover-card paths, and on the stop path the item under the pointer SHALL respond within 55 ms.

#### Scenario: A pointer that turns away

- **WHEN** the pointer moves against the direction of every corner of the popover
- **THEN** it SHALL NOT be safe and the item under it SHALL respond at once.

#### Scenario: A mutant survives

- **WHEN** a mutant such as the triangle to the two nearest corners passes every property
- **THEN** the test SHALL fail and name the mutant.
