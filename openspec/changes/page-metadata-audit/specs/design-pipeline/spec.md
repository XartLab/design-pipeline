## ADDED Requirements

### Requirement: The page head is audited

The interaction audit SHALL provide the required check `audit.page-metadata`, which reads the rendered head and fails a missing or blank title, a duplicated title, description, canonical or robots tag, a non-plain-text description, unparseable JSON-LD, and a missing icon link.

#### Scenario: Empty title

- **WHEN** the page has an empty `<title>`
- **THEN** the check SHALL fail naming the title and what was read.

#### Scenario: Duplicate canonical

- **WHEN** the head holds two canonical links
- **THEN** the check SHALL fail naming both values.

#### Scenario: Invalid JSON-LD

- **WHEN** a JSON-LD script does not parse
- **THEN** the check SHALL fail naming the script and the parse error.

#### Scenario: Clean head

- **WHEN** the head has one title, an icon and no duplicate tags
- **THEN** the check SHALL pass with a non-zero checked count.

### Requirement: A shareable page declares its social card

The interaction audit SHALL provide the optional check `audit.share-card`, declared with `declare.metadata.shareable` set to true, which fails a missing or relative social-card field and an `og:url` that differs from the canonical.

#### Scenario: Relative og:image

- **WHEN** a shareable page has `og:image` content that is not an absolute http(s) URL
- **THEN** the check SHALL fail naming the value.

#### Scenario: og:url differs from canonical

- **WHEN** `og:url` and the canonical differ
- **THEN** the check SHALL fail naming both.

#### Scenario: Not declared

- **WHEN** a probe has no `declare.metadata`
- **THEN** the check SHALL report `not-declared` with its hint, and an invalid `declare.metadata` SHALL be a contract error.
