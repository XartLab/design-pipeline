## ADDED Requirements

### Requirement: Owner verdicts are recorded with their context

`designer-pipeline taste verdict` SHALL record one owner verdict (accept or reject) in the project's `.design-pipeline/taste/verdicts.json` with what it was about, the owner's redacted reason, the command, optional component and tags, the artifact path and SHA-256 and the measured values given, and SHALL refuse a reject without a reason, a verdict without a command, or an artifact outside the project.

#### Scenario: A reject with its measurements

- **WHEN** the owner rejects a card border with a reason, and the agent passes `--command review --component Card --artifact src/Card.css --measured borderWidth=1`
- **THEN** the verdict SHALL store the file's SHA-256 and `borderWidth: 1` beside the reason

#### Scenario: No reason

- **WHEN** a reject is recorded without `--reason`
- **THEN** it SHALL be refused and nothing SHALL be written

#### Scenario: An artifact outside the project

- **WHEN** `--artifact` names a file outside the project root, by an absolute path or through `..`
- **THEN** the verdict SHALL be refused and nothing SHALL be written

### Requirement: Taste rules are distilled from verdicts and never invented

`taste distill --input` SHALL store a proposed rule only when it cites at least two verdicts inside its `when`, or one stated by the owner as a rule, its quote appears in a cited verdict's reason, its `when` is not empty, and it does not reverse an existing rule; component names SHALL be compared case-insensitively for a rule's identity and for reversals, as matching compares them; each stored rule SHALL carry its cites, count and last date, and refused proposals SHALL be listed with exit 2.

#### Scenario: One unstated verdict

- **WHEN** a proposal cites a single verdict that the owner did not state as a rule
- **THEN** it SHALL be refused and no rule SHALL be written for it

#### Scenario: Invented reason

- **WHEN** a proposal's quote appears in none of its cited verdicts' reasons
- **THEN** it SHALL be refused

#### Scenario: A component in another casing

- **WHEN** a rule exists for component `Card` and a proposal names `card` with the same alternatives, the reversed alternatives, or after the owner deleted the rule
- **THEN** the first SHALL merge into the existing rule, the reversal SHALL be refused, and the deleted rule SHALL stay out until newer verdicts support it

### Requirement: Judged steps apply taste rules before asking the owner

Every generated judged or computed+judged command that makes, stresses or reviews a surface (the explicit `TASTE_COMMANDS` list in `scripts/build-commands.cjs`) SHALL run `taste match` for its command before handing judged items to the owner, mark each item a rule decides with the rule id, hand only the rest to the owner, and record the owner's answers as verdicts.

#### Scenario: A covered item

- **WHEN** a review finds a solid border on a Card and a matching rule prefers a shadow
- **THEN** the report SHALL list the item as decided by that rule id and SHALL NOT ask the owner about it

#### Scenario: A think command

- **WHEN** `name-it`, `eng-words` or `spark` is generated
- **THEN** it SHALL NOT carry the step

### Requirement: Taste rules stay editable and deletable by the owner

`taste delete` SHALL remove a rule and keep it out until verdicts recorded after the deletion support it, or remove a verdict and every rule it leaves without support; a rule edited by hand SHALL be kept, returned as edited, and listed by `taste check` with its diff against the last validated words; a broken store SHALL fail closed without being reset, and a rule that fails validation SHALL still be deletable by its id.

#### Scenario: A deleted rule proposed again

- **WHEN** the agent proposes a deleted rule citing only verdicts older than the deletion
- **THEN** it SHALL be refused

#### Scenario: An owner edit

- **WHEN** the owner rewrites a rule's `because` in `rules.json`
- **THEN** `taste check` SHALL list the rule with the old and new `because`, and `taste match` SHALL return it with `edited: true`

#### Scenario: Deleting a broken rule

- **WHEN** a hand-edited rule cites a verdict that does not exist and the owner runs `taste delete --id` for it
- **THEN** the rule SHALL be removed and recorded as deleted, and `taste check` SHALL pass when no other rule is broken

### Requirement: Taste rules travel with the project and reach DESIGN.md

Every rules write SHALL rewrite only the marked taste block under `## Do's and Don'ts` in the project `DESIGN.md`, creating the section after the official sections when missing and reporting a skip when there is no `DESIGN.md`; it SHALL report when the project's `.gitignore` hides `.design-pipeline/taste/`, with the lines that share it.

#### Scenario: Content outside the block

- **WHEN** a rule is added to a project whose `DESIGN.md` has its own Do's and Don'ts lines
- **THEN** those lines SHALL be unchanged and the block SHALL follow them

#### Scenario: Ignored folder

- **WHEN** the project's `.gitignore` has `.design-pipeline/`
- **THEN** `taste check` SHALL report `ignored` with `!.design-pipeline/`, `.design-pipeline/*` and `!.design-pipeline/taste/`

### Requirement: Workflow decisions feed the taste store

An owner record through `decide` SHALL also record taste verdicts with source `decide`: the verdict with its answer, each anti-goal and `--taste` statement as stated, and a `--scope project` answer as stated; a taste store failure SHALL be returned and SHALL NOT block the decision.

#### Scenario: Playback with an anti-goal

- **WHEN** the owner accepts the web playback with one anti-goal
- **THEN** two verdicts SHALL be recorded: the accept, and a stated reject holding the anti-goal

### Requirement: Judged reviews can be merged from blind reviewers

The review guidance SHALL describe a critique run through at least two reviewers that do not see each other or the producer's context, with one reviewer prompt, and SHALL report agreed findings, single-reviewer findings labelled as such, and contradictions side by side without averaging; a finding the owner answers SHALL be recorded as a verdict.

#### Scenario: Two reviewers disagree

- **WHEN** one reviewer asks for a larger heading and another for a smaller one
- **THEN** both SHALL be reported as a contradiction for the owner, and neither SHALL be dropped
