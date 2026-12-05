## ADDED Requirements

### Requirement: Single-source updates and reviewed license changes

`npm run sources:update -- --only <id>` SHALL select the named source and its repository or bundle siblings, including a source that has neither. A license change SHALL stop a source until a person names it with `--license-reviewed`, which SHALL waive only the license findings for the named sources.

#### Scenario: An npm source without a repository is updated alone

- **WHEN** `--only` names an npm source that has no repository or bundle
- **THEN** that source SHALL be resolved and moved to its latest release.

#### Scenario: A reviewed license change moves the source

- **WHEN** a source's root or cited license file changed and `--license-reviewed` names it
- **THEN** the source SHALL move
- **AND** a cited file that was removed, an importer failure or a companion problem SHALL still stop it.

#### Scenario: An unknown reviewed id

- **WHEN** `--license-reviewed` names an id that is not in the lock
- **THEN** the update SHALL fail before fetching anything.
