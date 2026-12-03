## ADDED Requirements

### Requirement: UI intake uses frontend decisions

The UI workflow SHALL use frontend-specific intake covering user workflow, page/state scope,
redesign depth, direction and constraints. It SHALL instruct the executor to reuse known answers
and ask only unresolved decisions through the existing intake stage.

#### Scenario: Existing product interface needs improvement

- **WHEN** standard or full UI next returns intake
- **THEN** it asks frontend questions rather than promo duration or site-hero questions
- **AND** existing conversation facts and brief answers are reused rather than requested again.

### Requirement: Redesign expands from a reviewed sample

UI work SHALL link the frontend redesign guide. Wider redesign guidance SHALL start with a
representative real page and matching-condition before/after evidence, using existing native
visual.review and dependent tasks before expansion. Quick fixes SHALL remain bounded.

#### Scenario: User has already selected Linear as the direction

- **WHEN** the redesign inherits the user's chosen direction
- **THEN** it records the existing direction-preview waiver without inventing alternatives
- **AND** the implementation sample still uses the existing owner review before dependent work.

#### Scenario: Owner rejects the representative sample

- **WHEN** the existing native visual-review decision rejects the bound sample evidence
- **THEN** the existing task and dependent work remain open and old evidence is retained
- **AND** a test pass or screenshot path does not grant owner acceptance.

### Requirement: Completion preserves verification boundaries

Frontend guidance SHALL reconcile declared routes and journeys against the brief and record
actual state/input/viewport results and gaps. It SHALL report Component Conformance, functional
coverage and Visual Acceptance separately; legacy UI delivery SHALL report visualAcceptance
as not-evaluated rather than infer approval from a delivered path.

#### Scenario: Pages open but controls have not been exercised

- **WHEN** only route opening or simulated function checks have passed
- **THEN** QA records that limited coverage and the untested operations
- **AND** the final result does not claim whole-site visual improvement or full usability.
