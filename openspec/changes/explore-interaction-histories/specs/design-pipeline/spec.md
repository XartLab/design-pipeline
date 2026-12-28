## ADDED Requirements

### Requirement: Bounded interaction exploration
The capture kernel SHALL explore trusted local fixtures within depth and path limits, preserve distinct histories, report divergent successors and emit candidate v1 journeys. Exploration SHALL NOT grant verification, receipt or visual acceptance.

#### Scenario: A history reveals a hidden choice
- **WHEN** two equal observations yield different successors after the same action
- **THEN** the report identifies both paths and their journeys for replay

#### Scenario: A wide fixture exceeds the budget
- **WHEN** the action count exceeds the remaining budget
- **THEN** the report identifies omitted branches and reserves capacity for deeper actions

#### Scenario: Invalid or incomplete input
- **WHEN** the caller supplies invalid bounds or a remote entry
- **THEN** exploration rejects the request before launching a browser

#### Scenario: Incomplete observation
- **WHEN** a path fails or an action has no usable observed change
- **THEN** the report identifies blocked paths or weak steps without creating passing receipts

### Requirement: Observe offline writes and compare cold starts
Exploration SHALL report Web Storage operations and net changed paths without serializing raw storage snapshots. Optional restart sampling SHALL use fresh temporary profiles, distinguish storage survival from control restoration, bound the number of histories and leave the existing verification receipt unchanged.

#### Scenario: Two indistinguishable visible outcomes write different values
- **WHEN** the same visible observation and action yield distinct stored results
- **THEN** the trace identifies the histories and changed fields independently of visible differences

#### Scenario: A mounted control ignores a stored choice
- **WHEN** the value survives process restart but its control returns to the initial value
- **THEN** the report identifies control drift even if the startup code read the key

#### Scenario: A control follows the stored choice
- **WHEN** the changed controls and local state survive restart
- **THEN** an independent cold launch omits the surviving changed local keys to test the dependency

#### Scenario: Invalid limits
- **WHEN** the restart budget exceeds 30 or the observation window exceeds 2000 milliseconds
- **THEN** the command rejects the request before opening a browser

### Requirement: Disposable recovery observations
The capture kernel SHALL require explicit trusted adapter selection for isolated service runs, separate private data from the checkout, clean up after success or failure and keep observations outside verification receipts.

#### Scenario: Managed service
- **WHEN** a managed backend is exercised
- **THEN** the kernel waits for loopback readiness, observes the seeded state, reopens twice after forced exits and checks a fresh directory

#### Scenario: Native project lifecycle
- **WHEN** project tests already own their temporary stores and service restart
- **THEN** the adapter can reuse those tests and missing observations fail the run

#### Scenario: Incompatible modes
- **WHEN** an isolation adapter is combined with browser capture or exploration
- **THEN** the kernel rejects the arguments before module loading
