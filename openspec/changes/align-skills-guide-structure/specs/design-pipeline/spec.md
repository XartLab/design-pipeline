## ADDED Requirements

### Requirement: Present the skills guide as a catalog and single-column skill pages

The frontend guide home SHALL show the skill count, the install command as copyable text, each group as compact cards naming a skill and its command, a usage section and installation questions. A skill page SHALL be one column that states its position in the catalog and its command before the comparison.

#### Scenario: Read the catalog

- **WHEN** a visitor opens the guide home
- **THEN** both install lines are visible and one control copies them
- **AND** every installed command appears once as a card under its group
- **AND** the usage section shows the same request as a plain description and with its command

#### Scenario: Open a skill

- **WHEN** a visitor opens a skill page
- **THEN** its position, purpose and command precede the comparison
- **AND** when to use, requests, related skills and sources follow in one column with previous and next links

#### Scenario: Narrow viewport

- **WHEN** the guide is 390 CSS pixels wide
- **THEN** cards stack in one column and no page scrolls horizontally
