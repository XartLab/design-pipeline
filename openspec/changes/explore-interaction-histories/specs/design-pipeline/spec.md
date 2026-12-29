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

#### Scenario: Local fixture storage uses a stable origin
- **WHEN** exploration requests one or more cold starts
- **THEN** all phases load the same immutable local HTML under the same reported synthetic URL without a server, block external and sibling resources, and preserve profile isolation between histories

#### Scenario: An orderly local browser shutdown
- **WHEN** a temporary offline restart profile requests earlier DOM storage flushing
- **THEN** record the requested switch, keep the late-write observation window and report any drift on the first cold read without a retry or reseeding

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

### Requirement: Qualified cross-product evidence
The capture kernel SHALL distinguish reference claims, hypotheses and controls, preserve missing evidence and compare ordered observations within one isolated test. Candidate source text SHALL NOT grant verification.

#### Scenario: A changed frozen claim
- **WHEN** a bound source snapshot or its documented claim list changes
- **THEN** discovery fails before target execution

#### Scenario: Same words in different products
- **WHEN** a contextual exclusion identifies a conflicting use
- **THEN** discovery reports the conflict and suppresses that term for the affected file

#### Scenario: Different decisions in the same request
- **WHEN** one of several valid identifier pairs is selected
- **THEN** matching accepts that pair and requires consistent identities through subsequent events

#### Scenario: Evidence missing or contrary
- **WHEN** only static candidates exist or an experiment measures the specified opposite
- **THEN** the result distinguishes unmeasured evidence from a counterexample and requires review

### Requirement: Generated observation validation
The capture kernel SHALL generate observations only for explicit trusted project profiles, retain the original passing checks, require detected negative controls and scope raw fields to their observed source and test.

#### Scenario: Generated measurement
- **WHEN** a supported reviewed suite runs in automatic observation mode
- **THEN** its disposable copy captures actual scalar outputs without replacing expected values

#### Scenario: A disconnected observer
- **WHEN** a negative control survives or fails outside its selected case
- **THEN** the run rejects the evidence

#### Scenario: Source drift
- **WHEN** a raw observation references a changed source or missing case
- **THEN** the run rejects the stale binding

#### Scenario: Unknown project
- **WHEN** automatic observation is requested without an approved project profile
- **THEN** the kernel stops before running any target tests

### Requirement: Scoped authority and numeric comparison
The capture kernel SHALL keep candidate origins, measured numeric relationships, full UI evidence and rule completion distinct. It SHALL withhold automatic binding on ambiguous origins or selectors, missing independent interventions, unmatched units and ineffective fault controls.

#### Scenario: An upstream value drives a display
- **WHEN** a reviewed suite produces an unambiguous source location and a unique numeric relation under independent perturbations and reversed initial order
- **THEN** the report identifies its scoped producer, input, model and projection with digest evidence after both negative controls detect the predicted discrepancy

#### Scenario: A mirror or decoy also fits
- **WHEN** a second selector matches, an origin remains uncertain or a fault goes undetected
- **THEN** the report withholds the binding or rejects the invalid evidence

#### Scenario: Fresh UI values after restart
- **WHEN** a reviewed adapter provides a separate restored UI sequence
- **THEN** only cells consistent with that case's own identities, live inputs, independent interventions and changed values across restart can count as visible numeric evidence
- **AND** the original ordered event result and verification receipt remain unchanged

### Requirement: Scoped test-derived replay
The capture kernel SHALL keep input sensitivity, visible choices and cold recovery separate from business rule completion. It SHALL limit execution to a trusted project profile, reject ambiguous or stale replay paths, and require an original failing assertion, a changed actual and successful restoration for a sensitive input.

#### Scenario: Distinct sibling inputs in a reviewed case
- **WHEN** a supported case has two literals for the same input and a unique approved path
- **THEN** the experiment may observe the matching control in isolation and record the result separately from the input contrast

#### Scenario: Missing control after restart
- **WHEN** the restored panel lacks the control
- **THEN** the report records the cold observation before any optional reconnect and never counts a subsequent selection as cold recovery

#### Scenario: No approved path or matching suite
- **WHEN** the approved observation profile explicitly reports unsupported discovery
- **THEN** the kernel exits nonzero with EXPLORATION_BLOCKED, the reason, counts and original candidates
- **AND** every rule remains unmeasured with its next event and zero traces, without trying another profile or permitting writes

#### Scenario: An observer fails during execution
- **WHEN** the observer throws an exception or returns invalid evidence
- **THEN** the kernel preserves the failure and never treats it as an unsupported discovery result

#### Scenario: A unique enum falls outside the approved operation
- **WHEN** a project simulation discovers one matching literal on a field its operation cannot use
- **THEN** it returns unsupported with discovery counts before staging or executing the suite
- **AND** the original claims remain unmeasured and eligible for a blocked implementation baseline

#### Scenario: The test runner stops before writing its report
- **WHEN** an eligible test process fails without a JSON report
- **THEN** surface the process failure and leave the completion baseline absent

### Requirement: Operation-scoped recovery evidence
The capture kernel SHALL keep simulated outcomes scoped to one isolated execution. It SHALL require trusted project permissions for synthetic writes and correlate dispatch, receipts, restored storage and UI independently. An incomplete or contradictory chain SHALL NOT be treated as a complete observation.

#### Scenario: A receipt arrives twice
- **WHEN** a local fixture repeats a receipt and the service and browser restart
- **THEN** each receipt must have a unique identity and unchanged quantity without redispatch

#### Scenario: An account needs reauthorization
- **WHEN** the control is unavailable after restart
- **THEN** record the cold state before restoring the existing test connection and verify that the original identity was recovered

#### Scenario: Two references disagree
- **WHEN** two references place different constraints on the same local outcome
- **THEN** evaluate each scoped observation independently and preserve the original evidence status

### Requirement: Complete a documented business gap
Mapped automatic observation SHALL support an opt-in implementation cycle with a blocked baseline, ordered missing observations, target-specific tests and replay against the original contract. Completion SHALL require all documented rules, case-linked UI and recovery, reliable negative rejection and changed target implementation after a blocked baseline. It SHALL preserve separate visual and product approval.

#### Scenario: A native case witnesses the repaired operation
- **WHEN** a trusted target test demonstrates the required ordered identities in the browser and the same durable data after process replacement and rejects the deliberate mismatch
- **THEN** the original rule can be verified with the measured case as its witness

#### Scenario: A different contract or recovery substitutes for the original
- **WHEN** the mapping or adapter has changed, only tests change, a case lacks UI or cold recovery, or a replay repeats the dispatch
- **THEN** completion remains blocked even if a test process reports success

### Requirement: Existing controls and target identity
Completion SHALL expose project UI inventory for reuse and SHALL reject evidence from another checkout or a negative control unrelated to the case.

#### Scenario: A target owns similarly named widgets
- **WHEN** one project-relative widget declares a capability
- **THEN** the inventory attributes it to that file and leaves namesakes unverified

#### Scenario: Borrowed negative evidence
- **WHEN** only a different check produces the expected rejection
- **THEN** the witnessed rule remains incomplete

#### Scenario: A declared component has prerequisites
- **WHEN** the checkout declares a registered capability on an existing component
- **THEN** completion resolves its prerequisites through the existing provider registry and reports reusable paths and checks without treating those suggestions as verified runtime use

#### Scenario: A second native case has no restart
- **WHEN** a report satisfies a rule with its first case but omits the second case from UI, recovery or negative evidence
- **THEN** the completion gate returns a repair task

#### Scenario: A unique native test ranks below five suggestions
- **WHEN** a complete scan finds one fully matching test in the reviewed layout below the displayed candidates
- **THEN** the profile may run the uniquely rediscovered test with the same path, source digest and reviewer pin
- **AND** the public candidate limit stays at five

#### Scenario: Test provenance is uncertain
- **WHEN** only a saved report supplies a match, the checkout or test changes, or the reviewed layout contains competing matches at discovery or replay
- **THEN** no native test executes

### Requirement: Distinguish search leads and incomplete measurements
Mapped capture SHALL explain its frozen input format, identify unverified scans, and retain independent measurements on an incomplete suite with a nonzero exit. The Windows adapter SHALL resolve npm without shell expansion and match only unique absolute report paths.

#### Scenario: Search without execution
- **WHEN** a caller requests help or scans a map without an adapter
- **THEN** help succeeds with freeze instructions and a scan identifies its matches as unverified

#### Scenario: Windows runner paths
- **WHEN** Node ships npm as a command wrapper and a test report uses forward slashes
- **THEN** run the npm JavaScript entry with Node and match the normalized absolute suite path
- **AND** reject ambiguous or unrelated paths

#### Scenario: One reviewed suite has no usable report
- **WHEN** a selected suite is missing, empty or skipped while other suites have validated traces
- **THEN** retain the independent traces, list missing files and affected rule IDs, and leave those pinned rules unmeasured
- **AND** exit nonzero without creating a repair baseline or verifying a repair
