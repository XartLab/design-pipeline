## ADDED Requirements

### Requirement: The audit loads a page only when a measurement needs it

The audit SHALL read the view pass from the load it already measured when the page has a single view and no declaration drove the page, and SHALL use a fresh load otherwise.

#### Scenario: A page with nothing to open

- **WHEN** a page has no tab, no declared switch and no scroll region
- **THEN** each viewport SHALL load the page twice and still record its view

#### Scenario: A page with tabs or a scroll region

- **WHEN** a page has a tab, a declared switch or a region that scrolls
- **THEN** the view pass SHALL start from a fresh load

#### Scenario: A declaration drives the page

- **WHEN** a declared check sets states, moves focus, scrolls or switches the page's motion off and on
- **THEN** the view pass SHALL start from a fresh load, so a restarted entrance animation is not measured

### Requirement: Independent audit probes run side by side

Audit probes of a local file SHALL run in separate browsers with a bounded number at once, and SHALL return results in file order with only their own requests.

#### Scenario: Probes of one local page

- **WHEN** a probe file holds several audit probes of a local page
- **THEN** no probe SHALL see storage, focus or requests of another

#### Scenario: Probes that measure time

- **WHEN** an audit probe declares overlays, transitions, state rooms or layout shift
- **THEN** it SHALL run while no other probe runs

#### Scenario: Shared state is possible

- **WHEN** the page is served over http, or the file mixes in another kind of probe
- **THEN** the probes SHALL run in order on one page

#### Scenario: Several probes fail

- **WHEN** more than one probe fails to record
- **THEN** the failure of the earliest failed probe in the file SHALL be reported
