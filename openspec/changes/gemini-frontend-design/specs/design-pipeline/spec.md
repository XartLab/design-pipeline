## ADDED Requirements

### Requirement: Bundled Gemini frontend design guide

The pipeline SHALL ship the google-gemini/demolab `gemini-frontend-design` skill byte-preserved with its Apache-2.0 license, tracked in the sources lock, and a maintained guide that maps each upstream rule to an existing owner, a default, an advisory signal or a recorded non-adoption. Upstream bans SHALL NOT become gates; the guide SHALL be removable as an ablation layer.

#### Scenario: A web page or site is built from a brief

- **WHEN** the frontend route builds or redesigns a web page or site
- **THEN** capability routing SHALL reach the guide for the opening-format decision, hero menu and pre-delivery checklist
- **AND** content formats (news, blog, dashboard, docs, tool, resume) SHALL open into content without a marketing hero.

#### Scenario: An upstream ban conflicts with the brief or locale

- **WHEN** the brief, project DESIGN.md or CJK typesetting asks for an eyebrow, a third family, monospace data, a fourth size or a dash
- **THEN** the guide SHALL treat the upstream rule as a default the brief overrides
- **AND** the finding SHALL stay at preference or contextual severity and SHALL NOT fail a stage or gate.

#### Scenario: The snapshot cannot be trusted

- **WHEN** a vendored byte changes, a file is added or removed, or upstream drops the skill or its license
- **THEN** `sources:check` or the import SHALL fail and the prior snapshot SHALL remain.
