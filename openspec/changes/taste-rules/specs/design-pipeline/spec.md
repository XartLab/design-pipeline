## ADDED Requirements

### Requirement: Owner verdicts are recorded with their context

`designer-pipeline taste verdict` SHALL record one owner verdict (accept or reject) in the project's `.design-pipeline/taste/verdicts.json` with what it was about, the owner's redacted reason, the command, optional component and tags, the artifact path and SHA-256 and the measured values given, and SHALL refuse a reject without a reason or a verdict without a command.

#### Scenario: A reject with its measurements

- **WHEN** the owner rejects a card border with a reason, and the agent passes `--command review --component Card --artifact src/Card.css --measured borderWidth=1`
- **THEN** the verdict SHALL store the file's SHA-256 and `borderWidth: 1` beside the reason

#### Scenario: No reason

- **WHEN** a reject is recorded without `--reason`
- **THEN** it SHALL be refused and nothing SHALL be written

### Requirement: Taste rules are distilled from verdicts and never invented

`taste distill --input` SHALL store a proposed rule only when it cites at least two verdicts inside its `when`, or one stated by the owner as a rule, its quote appears in a cited verdict's reason, its `when` is not empty, and it does not reverse an existing rule; each stored rule SHALL carry its cites, count and last date, and refused proposals SHALL be listed with exit 2.

#### Scenario: One unstated verdict

- **WHEN** a proposal cites a single verdict that the owner did not state as a rule
- **THEN** it SHALL be refused and no rule SHALL be written for it

#### Scenario: Invented reason

- **WHEN** a proposal's quote appears in none of its cited verdicts' reasons
- **THEN** it SHALL be refused

### Requirement: Judged steps apply taste rules before asking the owner

Every generated judged or computed+judged command SHALL run `taste match` for its command before handing judged items to the owner, mark each item a rule decides with the rule id, hand only the rest to the owner, and record the owner's answers as verdicts.

#### Scenario: A covered item

- **WHEN** a review finds a solid border on a Card and a matching rule prefers a shadow
- **THEN** the report SHALL list the item as decided by that rule id and SHALL NOT ask the owner about it

### Requirement: Taste rules stay editable and deletable by the owner

`taste delete` SHALL remove a rule and keep it out until verdicts recorded after the deletion support it, or remove a verdict and every rule it leaves without support; a rule edited by hand SHALL be kept and marked edited, and a broken store SHALL fail closed without being reset.

#### Scenario: A deleted rule proposed again

- **WHEN** the agent proposes a deleted rule citing only verdicts older than the deletion
- **THEN** it SHALL be refused

### Requirement: Judged reviews can be merged from blind reviewers

The review guidance SHALL describe a critique run through at least two reviewers that do not see each other or the producer's context, with one reviewer prompt, and SHALL report agreed findings, single-reviewer findings labelled as such, and contradictions side by side without averaging; a finding the owner answers SHALL be recorded as a verdict.

#### Scenario: Two reviewers disagree

- **WHEN** one reviewer asks for a larger heading and another for a smaller one
- **THEN** both SHALL be reported as a contradiction for the owner, and neither SHALL be dropped
