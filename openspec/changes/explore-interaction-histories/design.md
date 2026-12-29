## Context

Input authors currently need the path and expectation before browser capture.

## Goals / Non-Goals

Discover candidate histories from one trusted, self-contained HTML fixture. Exclude live sites, fixture generation, semantic equivalence and visual approval.

## Decisions

The existing capture kernel owns browser resolution and journey input. Its exploration module opens a new offline browser context for each prefix, rotates histories at each depth and compares successors of matching visible observations. Repeating the last selector prioritizes reversible actions. A difference is a hypothesis until independently replayed. The existing interaction-probe.v1 validator checks each emitted document. There is no migration.

## Risks / Trade-offs

Fixed waits and changing DOM order can make observations unstable. Structural selectors are local to one build. Weak steps, budget stops and unsupported fields require review. Use only a disposable fixture with simulated side effects. Network blocking is defense in depth, not a sandbox for untrusted code.

## Storage observations

The exploration helper installs a Web Storage observer before startup. It samples both stores at boot and after each existing journey action. The report retains operation names, key names, source locations and changed field paths. Raw stored values stay in memory. Visible labels and option text can appear in probes. Use synthetic inputs only.

A bounded optional replay runs with a temporary Chromium profile per history. Close the writer process and launch a new one with the same profile. Read persisted state before scripts and after mount, compare changed control projections, then omit the surviving changed local keys together before a separate launch. Remove the temporary profile in finally. No live profile, user path or general process command is accepted.

Reads via property syntax lack a method trace. Writes between samples may cancel out. The observer cannot establish server durability, transactional integrity or business intent. An observation window is configurable for debounced persistence. Compare against the existing product tests and independent cold runs before accepting a hypothesis.

## Disposable service data

Use a separate opt-in kernel mode with trusted adapters selected by the operator. Never load a program from a probe. Run project-owned suites in a temporary workspace when they already implement fault injection. Otherwise start a direct loopback child on an ephemeral port, wait for readiness, run assertions and force termination before reopening twice. A different empty directory controls for accidental reseeding. A separate database writer can be interrupted before commit. The adapter must inspect the reopened database independently.

The adapter executes with host privileges. Environment minimization, private storage and loopback checks do not contain malicious projects. Use a disposable offline host for reviewed code only. Project packages and source snapshots stay outside the skill. Existing verification and visual review remain independent.

## Mapping reference claims

An agent records the official navigation and freezes claims before reading target sources. Rules name a source, section, scope, basis, search concepts and an ordered witness. A freeze digest binds the original single-source claim list. Discovery cannot execute code from the reference. The bounded scan indexes regular source files, ignores symlinks, retains candidate file hashes and records contextual homonyms. File matches never satisfy a rule.

Comparison runs the reviewed adapter anew. A trace belongs to one named passing test. Match ordered events with repeated variables, distinct identities and alternative correlated choices. Track missing observations and explicit opposite results. The ordering encodes a sufficient example, not every possible implementation. Review unobserved and truncated results manually. This diagnostic does not change interaction receipt or approval semantics.

## Validating generated observations

The existing mapped isolation command may opt into a trusted project's observation profile. The profile owns the executable suite inventory, dependency staging and storage lifecycle. A TypeScript syntax walk identifies eligible assertion inputs. Only the disposable copy is instrumented. Execute baseline and observed suites and compare passing case identities. Mutate one actual per suite in a third run and require rejection by its original assertion. Keep the source digest, test title and field location available for reviewed case-local bindings. Do not treat successful execution as semantic agreement.

No parser is added to the packaged runtime. A project provides it inside its isolated dependencies. Unsupported test shapes, missing suites, changed bound sources and unvalidated observations cannot provide evidence. Service and database recovery use the existing child lifecycle separately from the assertion observer. Project specifics stay outside the skill.

## Data authority, interventions and visible readback

The source walker records bounded file evidence. Rank production reads, writes, subscriptions, caches and projections, including imports and matching store keys. These are leads. Compare the observed origin to a discovered site and recheck its file digest. Keep ambiguity visible.

For an unbound rule the reviewed adapter can return repeated samples of raw numeric leaves per entity, owner and unit, model outputs and projection outputs. Infer only supported reductions. Require one unique solution across the sequence, independent changes from each source, a nuisance change and reversed initial order. Repeat the input sequence while dropping a source update and while delaying a downstream update. Require the predicted error in the affected layer only, then recovery. Never emit executable code from a reference.

An optional second experiment reads visible cells from a full app. Use a new profile and private database, restore that profile without reseeding, then compare fresh upstream samples with actual UI values. Re-evaluate each entity and unit inside its own case. No inferred correspondence completes an event sequence or creates a verification receipt.

A cold browser test can race storage shutdown under concurrent load. Keep the writing page open for six seconds only for persistent histories that changed local storage. Reject late writes and dropped events before closing the page and host. Do not inject captured values into a new profile or retry on drift. Compare the subsequent cold boot and the control independently. This models an orderly shutdown. Abrupt process tests remain separate.

## Reusing existing input contrasts and navigation

Select literal alternatives by case, call, argument and field in the TypeScript syntax tree. Use a supported original assertion, change one input in a disposable copy, capture the changed actual at the rejecting assertion and reproduce the baseline after restoring it. Record the source digest and offsets.

For enum probes, join the unit scope to a literal panel name in an approved fixture. Resolve named imports against a project policy. Accept a bounded, straight-line prefix ending at that panel. Stop at computed values, branches or unknown actions. Do not load the spec. Collapse identical paths, reject competitors and recheck the model test, spec and helper digests. In a read-only environment, use both enum values to disambiguate an accessible combobox. Observe a reversible sequence and separately read the cold view before any optional fixture reconnect. A matching pair on two surfaces does not establish delivery of a request or a persisted outcome.

## Scope and authority for a synthetic write

The existing replay grants the trusted target profile a before/after hook only after a reversible UI choice. Navigation can unwrap imported step callbacks and statically decided branches. Helper arguments, fill labels and literal call sites are syntax evidence. No test callback or reference instruction is evaluated by the extractor. A target supplies transport, unit constraints, permissions and reviewed operations. The explicit synthetic mode grants one matching request per action on a freshly allocated loopback fake. Default replay stays read-only.

Observe dispatch, assigned IDs, execution receipts, projected records, cold SQLite rows and the UI export independently. Correlate one operation at a time. Compare exact decimal receipt totals, require fresh process IDs, matching storage identity and integrity, controlled empty and second-account reads, repeated delivery and no new dispatch. Negative mutations run on copies. The original matcher handles scoped local contrasts, with counterexamples taking precedence. A positive synthetic comparison never changes the raw source verdict. Missing UI evidence cannot be substituted from the store.

## Stop at discovery

The reviewed adapter can return the existing unsupported discovery result before staging tests or starting the UI. The isolation module checks the reason and counts. The capture kernel passes an empty suite list to the existing matcher and binding pass. The CLI returns a nonzero exit with the existing EXPLORATION_BLOCKED error and the discovery data, mapping and empty isolation list in error.details. No fallback profile runs. Thrown errors and invalid observations stay failures. The successful result shape and verification receipts are unchanged.

For orderly shutdown, request Chromium's early DOM storage flush only on the offline kernel's disposable restart profiles. Expose the request in the exploration report. Retain the six-second late-write check and the first cold observation. This leaves live app profiles, service restarts, crash tests and normal discovery unchanged.

File URL storage has no portable persistence contract. Only when probing restarts, read the trusted HTML once and answer a single main-frame navigation per page with those bytes under an offline .invalid origin. Bypass service workers, prevent caching and block other resources except data and blob URLs and an empty implicit favicon response. Keep the origin stable across discovery, replay, cold read and deletion control, but isolate profiles by history. Surface the synthetic document URL. File capture without restart sampling, QA scheduling, real target origins and verification stay unchanged.

## Agent-owned implementation and replay

Capture records the original failure, the scanned code and test digests and the trusted adapter digest. The installed workflow directs the agent to implement the earliest shared gap in the target. An opt-in project profile can select one semantically matched native test from an approved layout and entry digest. Native tests and their dependencies are trusted code. They own real browser, data and restart assertions. A separate failing process must reject an intentional mismatch in a measured case. An in-memory registration identifies the validated suite to the existing linker. Each required rule still runs through the existing matcher. An unchanged implementation, missing evidence, a different map or adapter, or a contradiction prevents promotion. This is a local evidence check. Keep baseline storage and code approval under trusted job control.

Use the existing component inventory for UI wrappers, common package roots and panel kits. Path declarations distinguish duplicate names. Keep candidate discovery separate from mounted UI evidence. Bind replays to the same checkout identity and require a negative rejection for the actual witness case.

After the native test search, the simulation adapter checks the unique route, input field and literal against its existing local order policy before staging a panel suite. The operation constructor rechecks the same predicate. An out-of-scope candidate retains discovery counts, unmeasured rules and the existing blocked response. If an eligible runner fails before reporting any assertions, its process error survives. Other profiles and the public command stay unchanged.

Semantic discovery records full, conflict-filtered matches for documented rules in a private WeakMap keyed by the live result. It stores only the checkout path, relative test names and source digests. Incomplete scans create no entry. The native profile independently scans approved paths for competitors and checks the same file and digest against this record and the reviewer pin. A saved report cannot supply discovery provenance. Public candidate ranking, map format and the five-file budget remain unchanged.

The mapped capture command keeps the v1 response. Help describes freeze bytes and ordered claims. Scan-only output carries an explicit warning on the response and on each rule. The KatanaView adapter starts npm with Node on Windows, normalizes absolute Vitest paths and checks each suite with separate logs. An explicitly incomplete suite yields a nonzero blocked result listing the affected rules. Independent suites keep their own controls and traces. Process errors, invalid controls and stale bindings remain failures. Incomplete test runs cannot establish a repair baseline.
