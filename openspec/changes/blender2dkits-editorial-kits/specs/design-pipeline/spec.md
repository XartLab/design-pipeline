## ADDED Requirements

### Requirement: Editorial methods and visual kits are reusable data

The pipeline SHALL hold the blender2dkits editorial method library and film study as data in which every primitive names its scene-contract slot, and the five visual kits as data in which every numeric law has a metric, a range and a unit and every effect is a catalog id.

#### Scenario: A primitive without a slot

- **WHEN** the importer reads a primitive that has no slot mapping
- **THEN** the import SHALL fail

#### Scenario: Method steps

- **WHEN** a method step binds an input
- **THEN** it SHALL bind to an earlier step of the same method, and its operation SHALL be a known primitive
