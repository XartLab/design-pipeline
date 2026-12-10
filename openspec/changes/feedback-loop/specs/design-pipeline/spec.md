## ADDED Requirements

### Requirement: Product reports reuse the feedback loop

`record-feedback.cjs` SHALL accept the kind `product-issue` with `--component`, `--code`, `--app-version` and `--report <file>`. For that kind the fingerprint SHALL be built from kind, component and code only, and the observation SHALL list the app versions it was seen in. The schema stays `design-pipeline-feedback.v1` with optional `component`, `code` and `versions`.

#### Scenario: The same error is reported twice in different versions

- **WHEN** two reports share component and code and carry different app versions
- **THEN** one observation SHALL exist with `occurrences` of 2 and both versions listed.

#### Scenario: A report differs in component or code

- **WHEN** the component or the code differs
- **THEN** the fingerprint SHALL differ and a second observation SHALL be created.

#### Scenario: Another kind is recorded

- **WHEN** a kind other than `product-issue` is recorded
- **THEN** its fingerprint, observation shape and draft SHALL be unchanged.

### Requirement: An error message states cause, impact and action

`validateErrorInfo` SHALL require non-empty `code`, `cause`, `impact` and `action`. A report built from an `ErrorInfo` that lacks one of them SHALL be rejected naming the field, and no field SHALL be filled in with a default.

#### Scenario: The action is missing

- **WHEN** an `ErrorInfo` has a cause and an impact but an empty action
- **THEN** validation SHALL fail with `action` named and no observation SHALL be written.

### Requirement: A report carries only allowed context

`buildReport` SHALL keep a snapshot field only when the product's allowlist names it, and SHALL drop every key whose name matches an account, balance, position, token, secret, password, cookie, authorization, API-key, holding, equity or asset pattern at any depth, even when allowed. It SHALL return the dropped paths and cut a report whose percent-encoded form exceeds 6000 characters at a field boundary with a visible marker.

#### Scenario: A field nobody listed

- **WHEN** the snapshot holds a field that is not on the allowlist
- **THEN** the report SHALL omit it and list its path as dropped.

#### Scenario: An allowed field has a sensitive name

- **WHEN** the allowlist names a key such as `accountBalance`
- **THEN** the report SHALL still drop it.

#### Scenario: Free text holds a credential

- **WHEN** a note or a recent error contains a token or a password assignment
- **THEN** the recorded observation SHALL show it redacted by the existing redaction.

### Requirement: Signals file a report without the user

`signalToReport` SHALL turn a caught render error, a failed request, an INP above 200 ms, a CLS above 0.1 and a burst of three clicks within 1000 ms inside a 30 px radius into a report with `origin: "signal"`. Thresholds SHALL be overridable by the product. At most one report per fingerprint SHALL be produced per session.

#### Scenario: A value at the boundary

- **WHEN** an INP of exactly 200 ms or a CLS of exactly 0.1 is given
- **THEN** no report SHALL be produced, and a value above the boundary SHALL produce one.

#### Scenario: The same signal repeats

- **WHEN** the same component and code raise a signal twice in one session
- **THEN** the second SHALL produce no report.

### Requirement: The feedback entry is measured where it can be

The interaction audit SHALL provide the optional check `audit.feedback-entry`, declared in `declare.feedbackEntry`. At each viewport it SHALL require the entry to be visible, inside the viewport, uncovered at its centre and named, and the declared panel, when present, to hold at most one required control. It SHALL NOT click anything and SHALL NOT claim a click count.

#### Scenario: The entry is covered

- **WHEN** another element covers the entry's centre at a viewport
- **THEN** the check SHALL fail naming the viewport and the covering element.

#### Scenario: The panel is not in the document

- **WHEN** the declared panel is absent because the product renders it only when opened
- **THEN** the panel SHALL NOT be checked and its absence SHALL NOT fail the check
- **AND** an entry selector that matches nothing SHALL fail, as for every declared selector.

#### Scenario: Not declared

- **WHEN** the probe has no `declare.feedbackEntry`
- **THEN** the check SHALL report `not-declared` and SHALL NOT pass or fail.

#### Scenario: The panel asks for more than one thing

- **WHEN** the declared panel holds two required controls
- **THEN** the check SHALL fail and name both.

### Requirement: Recording stays local

The product helpers and `record-feedback.cjs` SHALL write only local observations and drafts. They SHALL NOT publish to a remote, and publication SHALL still require explicit authority through the existing loop.

#### Scenario: A report is recorded

- **WHEN** a `product-issue` report is recorded
- **THEN** its observation SHALL show `privacy.remotePublished` as false and no network request SHALL be made.
