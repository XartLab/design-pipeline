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

### Requirement: Anchor-derived screens and faithful briefs

The creative-prompting guide SHALL tell agents to build and review one anchor screen first, record its system and composition idea, and derive every further screen, slide or medium from the nearest anchor element without new tokens. Briefs to a generator or worker SHALL carry the owner's words, facts and decided direction without invented style.

#### Scenario: A flow or deck needs more screens in one look

- **WHEN** an agent builds a second screen of a site, flow or deck
- **THEN** it SHALL take type, colour, spacing and shape from the nearest anchor element
- **AND** a later anchor that disagrees on families or palette SHALL be set to the first anchor's.

#### Scenario: The first anchor fails its own review

- **WHEN** the first anchor is judged averaged or breaks a brief fact before a third screen is built
- **THEN** it MAY be replaced once, with the reason recorded
- **AND** the old anchor SHALL be dropped and the two systems SHALL NOT be mixed.

#### Scenario: A worker or image model is briefed

- **WHEN** the owner gave no style, palette or mood
- **THEN** the brief SHALL NOT add one
- **AND** a returned price, name, date or claim the owner did not give SHALL be replaced with the owner's fact.
