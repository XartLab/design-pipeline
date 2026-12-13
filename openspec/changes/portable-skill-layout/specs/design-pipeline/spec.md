## ADDED Requirements

### Requirement: Portable skill entry and schema layout
Each release SHALL expose a single SKILL.md in a folder matching its name and provide interface metadata. The full release SHALL keep its machine-readable JSON Schema documents under references/schemas without changing their identifiers.

#### Scenario: Discover a skill
- **WHEN** a host reads either package
- **THEN** the name and description identify its scope before the host loads supporting guides.

#### Scenario: Validate an existing workflow
- **WHEN** a command loads a schema
- **THEN** it resolves the document from the packaged directory and uses the existing schema contents.

### Requirement: Verified source upgrades
The updater SHALL preserve license checks and update shared snapshot identifiers when any member of a bundle changes. A published npm version without a Git tag SHALL require a matching repository and commit from Git and npm.

#### Scenario: One member advances
- **WHEN** the first repository stays current and another member updates
- **THEN** the importer rebuilds the bundle and records the new snapshot for each included member.

#### Scenario: An illustration pack becomes available
- **WHEN** the explicitly selected illustration source has a verified license and matching snapshot
- **THEN** it is available on request without changing automatic routing.
