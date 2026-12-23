## ADDED Requirements

### Requirement: Surface proof is supplied, not invented

The anti-slop rubric SHALL hold a hard rule `no-invented-proof` for every surface: each metric, quote, testimonial, logo, award, rating and customer or case count traces to the owner's material or a cited source, missing proof is left out, and a stand-in picture is declared. The rule SHALL take no `accepted-context`.

#### Scenario: Invented logos

- **WHEN** an evidence file marks `no-invented-proof` `fail` and every other hard rule `pass`
- **THEN** the review SHALL be `blocked` with `no-invented-proof` as its only blocker

#### Scenario: No proof on the surface

- **WHEN** the surface shows no proof element and the evidence says so
- **THEN** the rule MAY pass

### Requirement: A redesign keeps the content and the wiring

The anti-slop rubric SHALL hold a hard rule `redesign-keeps-wiring`: a change that rebuilds, restyles or polishes an existing page keeps every link, form, field, handler, route, id, test hook, script and heading unless the owner approved the drop, and does not reword terms, disclaimers or consent text. Its evidence SHALL be a before record compared with the result.

#### Scenario: A new surface

- **WHEN** the target is a new surface with no existing page
- **THEN** the rule SHALL be `not-applicable` with a rationale the evaluator accepts

#### Scenario: Missing evidence

- **WHEN** an evidence file has no outcome for the rule
- **THEN** the review SHALL be `blocked`

### Requirement: Distilled Hallmark and cut-in methods stay guidance with provenance

`references/hallmark.md` SHALL map every Hallmark Floor item to where the project holds it and SHALL record its locked revision. Hallmark's style reflexes SHALL stay preference-only in `fashion-tell-advisory`. Methods from Hallmark and the OneShot cut-in workflow SHALL live in existing guides as guidance, without a new gate, command or flag, and SHALL name their source.

#### Scenario: Style reflexes stay advisory

- **WHEN** a surface uses tracked-caps labels or decorative status dots
- **THEN** only `fashion-tell-advisory` SHALL report it, and it SHALL NOT block

#### Scenario: Locked record

- **WHEN** `sources.lock.json` records Hallmark at a revision
- **THEN** `references/hallmark.md` SHALL carry `reviewedRevision` with that revision
