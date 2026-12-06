## ADDED Requirements

### Requirement: Committed-decision and data-surface review

The anti-slop rubric SHALL carry the contextual rules `committed-decision` for every surface and `data-surface-hierarchy` for product UI and component libraries. Missing or failed evidence SHALL yield needs-review, never a blocker, and an explicit product rationale MAY accept either. No hard rule SHALL cite the vendor benchmark source.

#### Scenario: A surface is competent everywhere and leads nowhere

- **WHEN** a direction or rendered surface cannot name one focal subject and one committed axis
- **THEN** `committed-decision` SHALL fail or stay unverified
- **AND** the review status SHALL be needs-review, not blocked.

#### Scenario: A marketing page is reviewed

- **WHEN** the evidence target surface is `marketing`
- **THEN** `data-surface-hierarchy` SHALL NOT apply.

#### Scenario: A dashboard uses equal-weight panels and decorative hue

- **WHEN** the target surface is `product-ui` and evidence lacks the core object, panel weight order or hue map
- **THEN** `data-surface-hierarchy` SHALL report missing contextual evidence.

#### Scenario: Quiet is deliberate

- **WHEN** the brief asks for a restrained surface with no dominant element
- **THEN** the reviewer MAY record `accepted-context` with a product-specific rationale
- **AND** the evaluator SHALL refuse a short or copied rationale as it does for other waivers.
