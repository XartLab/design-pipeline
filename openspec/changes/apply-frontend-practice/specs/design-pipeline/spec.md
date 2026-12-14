## ADDED Requirements

### Requirement: A local change carries a bounded design check

Both skill entries SHALL apply one relevant design decision to a local frontend change and check the closest affected state, including functional fixes. They SHALL preserve the existing project workflow and keep visual judgment separate from measured results.

#### Scenario: A caller has the needed event

- **WHEN** an order book already emits a selected price
- **THEN** use the public event at the caller and check the next action without redesigning the order book or requiring a full audit

#### Scenario: One symptom has a matching exercise

- **WHEN** an existing form submits on input method confirmation
- **THEN** guide the edit with the composition case and check confirmation followed by ordinary submission

### Requirement: Each recommendation exposes only relevant practice

The command router SHALL distinguish a public skill, a locally inferred course topic and an independent local case. A ready match SHALL return at most one practice with an action and a way to check it. Both packages SHALL provide the same practices on demand.

#### Scenario: Explicit topic

- **WHEN** a public or inferred skill is named directly
- **THEN** its owning command and the matching practice are available without opening the whole catalog or reading private course materials

#### Scenario: Unresolved request

- **WHEN** commands tie or none matches
- **THEN** the route contains no practice, runs no command and writes no project plan

### Requirement: Invalid fields have checkable references

The existing interaction audit SHALL measure the integrity of explicit error references on rendered invalid controls without storing any input values. Unexercised cases SHALL remain unmeasured.

#### Scenario: Broken reference

- **WHEN** an invalid control points to a missing error element
- **THEN** the audit identifies the control, the broken reference and a repair

#### Scenario: Dormant reference

- **WHEN** a valid field has an unmounted error target
- **THEN** the audit does not report a failure or count it as a measured invalid state

### Requirement: A rejected preview edit leaves the panel usable

The existing tuning panel SHALL finish its error response for a malformed or oversized edit and keep the current draft and saved project unchanged.

#### Scenario: An oversized draft is followed by another request

- **WHEN** a valid 64 KiB edit is followed by a larger request
- **THEN** the panel returns 413 once and the next state read still reports the last accepted draft

#### Scenario: A JSON null reaches the editor

- **WHEN** the editor receives a non-object JSON value
- **THEN** it responds with a 400 error without waiting for the connection to close
