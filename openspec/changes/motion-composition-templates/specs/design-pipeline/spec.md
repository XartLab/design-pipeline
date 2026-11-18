## ADDED Requirements

### Requirement: Motion template media is fetched on demand from the pinned revision

The package SHALL ship the text of the `open-design-motion` bundle pinned to one reviewed upstream revision and SHALL NOT ship its soundtracks, images, fonts or minified libraries. `sources fetch --bundle open-design-motion` SHALL download those from the pinned revision and SHALL refuse any file whose size, Git blob id or SHA-256 differs from the manifest.

#### Scenario: Media downloaded

- **WHEN** `sources fetch --bundle open-design-motion` has completed
- **THEN** the template detail SHALL report `media.status: "ready"` with the cache root, and the bundle verification SHALL report `ready`

#### Scenario: Tampered download

- **WHEN** a downloaded file does not match the manifest
- **THEN** the fetch SHALL fail, leave no cache entry, and the bundle SHALL still report the media missing

#### Scenario: Package contents

- **WHEN** the release package is built
- **THEN** it SHALL contain the bundle's manifest and text files and no file listed under the manifest's `fetched` tree

### Requirement: Film templates lists and opens motion composition templates with their rights

`film templates` SHALL list matching motion compositions beside the recipe templates and SHALL open one by id with the files to copy, its media status and its rights. Each template's soundtrack and reference media SHALL be recorded as unlicensed by the package and not for commercial use, and the pipeline SHALL NOT run a template in place.

#### Scenario: Search lists compositions beside recipes

- **WHEN** `film templates --query kinetic` runs
- **THEN** the result SHALL list `kinetic-motion-designer` under `compositions` with `kind: "composition"`, its length, size, soundtrack and source credit

#### Scenario: Open one before the media is downloaded

- **WHEN** `film templates --template kinetic-motion-designer` runs and the media is not in the cache
- **THEN** the result SHALL have `status: "composition"`, the composition and guide paths, every shipped and media file to copy, and `media.status: "missing"` with the fetch command

#### Scenario: Rights of a template

- **WHEN** a template is opened
- **THEN** its rights SHALL show `code: "Apache-2.0"`, `referenceMediaCommercialUse: false` and a note that the soundtrack and reference media carry no licence from the package and must be replaced before a film ships

#### Scenario: A template is not run in place

- **WHEN** a template is listed or opened
- **THEN** the pipeline SHALL NOT render, capture or gate it, and a copy in a film project SHALL be checked by that project's `film check`
