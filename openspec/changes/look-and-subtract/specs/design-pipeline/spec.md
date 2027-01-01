## ADDED Requirements

### Requirement: The build step looks outside and takes away

For a ui or web deliverable that is not a replicate, the build instruction SHALL send the agent to the
strongest outside works of the same kind and the owner's kept samples before it makes anything visible, and
to take away what is not missed afterwards. The build guide SHALL NOT require a number of decorative details.

#### Scenario: A page is built from a brief

- **WHEN** `next` returns the build step
- **THEN** its instruction SHALL name both and the guide that explains them.

#### Scenario: A replicate

- **WHEN** the project reproduces a reference
- **THEN** the instruction SHALL NOT ask the agent to take things away.

### Requirement: The agent's account says what was taken away

`next` SHALL take `--removed` together with `--weakest`, `--gave-up` and `--unsure`. The review ask and the
diligence statement SHALL carry it. An account without it SHALL be asked for again and SHALL NOT block the review.
A replicate SHALL NOT be asked to take anything away, and its account SHALL be complete without `--removed`.

#### Scenario: The account is complete

- **WHEN** the four options are given at the final review
- **THEN** the ask SHALL return what was taken away with the rest.

### Requirement: The workflow keeps the picture of what the owner takes

When the owner picks one rendered direction or accepts the final work, `decide` SHALL keep its picture with the
verdict when a contained picture exists. For work delivered with a note, the note names the picture only when
it names exactly one. The picture SHALL stay in the project's store when a rule is confirmed
for every project. A picture that is missing or cannot be kept SHALL NOT stop the verdict.

#### Scenario: Accepted with a screenshot

- **WHEN** the owner accepts work whose delivery evidence names a screenshot in the project
- **THEN** the verdict SHALL carry it as a sample.

#### Scenario: The rule goes to every project

- **WHEN** a rule citing that verdict is confirmed for every project
- **THEN** the user store SHALL receive neither the picture nor a reference to it.

#### Scenario: No picture

- **WHEN** no picture exists, the delivery note names more than one, or the owner combined several directions
- **THEN** the verdict SHALL be recorded without one.
