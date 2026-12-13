## ADDED Requirements

### Requirement: Rendered hierarchy comparison
When arithmetic leaves competing visual choices open, the review guidance SHALL compare rendered evidence against the intended task and distinguish reviewer preference from owner acceptance.

#### Scenario: Both options conform
- **WHEN** two variants meet the same measured constraints
- **THEN** the reviewer identifies a visible difference, the tradeoff and a reason to reverse the preference.

#### Scenario: No render
- **WHEN** only measurements are available
- **THEN** the reviewer states what to render and leaves Visual Acceptance unverified.
