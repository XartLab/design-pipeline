## ADDED Requirements

### Requirement: Page style rules are measured by optional checks

The interaction audit SHALL provide the optional checks `audit.primary-count`, `audit.neutral-gray`, `audit.text-wrap`, `audit.last-line` and `audit.touch-hover`, each declared in its own `declare.*` key, each reading style and geometry only, and each reporting `not-declared` without a declaration.

#### Scenario: Two primary actions in one zone

- **WHEN** a declared zone holds two visible primary controls
- **THEN** `audit.primary-count` SHALL fail naming the zone and the count.

#### Scenario: A tinted neutral

- **WHEN** a declared neutral surface's colour chroma exceeds the declared maximum
- **THEN** `audit.neutral-gray` SHALL fail naming the colour and its chroma.

#### Scenario: Orphan last line

- **WHEN** a declared heading's last rendered line holds fewer characters than the declared minimum
- **THEN** `audit.last-line` SHALL fail naming the heading and the count.

#### Scenario: A selector matches nothing

- **WHEN** any declared selector matches no element
- **THEN** the check SHALL fail for that selector.

#### Scenario: The page is left as found

- **WHEN** any of the five checks runs
- **THEN** the page's HTML and styles SHALL be unchanged afterwards.
