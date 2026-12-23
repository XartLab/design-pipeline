## ADDED Requirements

### Requirement: Editorial methods and visual kits are reusable data

The pipeline SHALL hold the blender2dkits editorial method library and film study as data in which every primitive names its scene-contract slot, and the five visual kits as data in which every numeric law has a metric, a range and a unit and every effect is a catalog id.

#### Scenario: A primitive without a slot

- **WHEN** the importer reads a primitive that has no slot mapping
- **THEN** the import SHALL fail

#### Scenario: Method steps

- **WHEN** a method step binds an input
- **THEN** it SHALL bind to an earlier step of the same method, and its operation SHALL be a known primitive

### Requirement: Adapted references regenerate their generated data on every bump

An `adapted-reference` lock entry whose data files are generated from upstream SHALL name its importer, which reads `{source}`, and the files it writes as `outputs`. `sources:update` SHALL run that importer on the checkout of the new revision before rewriting any pin, and SHALL keep the source at its locked revision, with every output restored, when the importer fails, an output is missing, or an output still pins another revision of the same repository.

#### Scenario: Upstream changes a file the data is generated from

- **WHEN** the upstream moves and the importer succeeds
- **THEN** each output SHALL hold the data and the revision of the new commit, and the lock SHALL agree with it

#### Scenario: The importer fails or writes a stale pin

- **WHEN** the importer exits non-zero or an output pins the old revision
- **THEN** the outputs, the vendored bundles of that repository and the lock SHALL be as they were, and the update SHALL report the failure
