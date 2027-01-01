## ADDED Requirements

### Requirement: The final review carries the agent's own account

At the final review `next` SHALL accept `--weakest`, `--gave-up` and `--unsure` together, each of at
least three words, and bind them to the inputs under review. The review ask SHALL carry a current
account or say how to give one. The diligence statement SHALL print it or say it was not given.

#### Scenario: The account is current

- **WHEN** the agent gave its account and the reviewed inputs are unchanged
- **THEN** the review ask SHALL return it with an instruction to tell the owner.

#### Scenario: The work changed or no account was given

- **WHEN** the reviewed inputs changed since, or nothing was given
- **THEN** the ask SHALL return the command that records one
- **AND** the owner's review SHALL NOT be blocked.

#### Scenario: Given too early

- **WHEN** the options are used before the final review
- **THEN** the command SHALL refuse and change nothing.

### Requirement: Taste rules can be tested against the owner's past verdicts

`taste test` SHALL return the store's verdicts, except those that only confirm a rule or name
only a workflow step, without the
owner's answer or reason, each with the rules that match it. With `--input` it SHALL compare one answer per verdict with the owner's. It SHALL
write nothing and SHALL NOT claim Visual Acceptance.

#### Scenario: Grading

- **WHEN** every case is answered with accept, reject or unsure
- **THEN** the result SHALL count agreement apart for verdicts a rule cites and verdicts none cites
- **AND** treat a verdict cited by a rule kept for all projects as cited
- **AND** give the share of always giving the more common answer, and the owner's reason for each
  disagreement.

#### Scenario: Every verdict is the same

- **WHEN** the store holds only accepts or only rejects
- **THEN** the result SHALL say that the test cannot tell rules from habit.

#### Scenario: Answers that cannot be graded

- **WHEN** a case is missing, a rule was not offered, or the verdicts or rules changed since
- **THEN** the command SHALL refuse and name what to do.
