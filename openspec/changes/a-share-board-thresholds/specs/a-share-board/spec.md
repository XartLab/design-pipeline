## ADDED Requirements

### Requirement: A threshold moves the picture and the conclusion together

A view with a slider SHALL recompute the picture, the result and the difference from its baseline from
the same threshold and the same minute, using only data available at that minute.

#### Scenario: Early minute
- **WHEN** the time is 09:31 and the turnover threshold is 2 billion yuan
- **THEN** stocks are kept by their turnover up to 09:31, not by a later total

#### Scenario: Too few samples
- **WHEN** a threshold leaves fewer samples than the view's minimum
- **THEN** the panel says there are too few instead of giving a difference

### Requirement: Chance links are labelled

The linked-themes view SHALL call a pair a pattern only when it passes a cut-off set for the number of
pairs compared, and SHALL label any other selected pair as possibly chance.

#### Scenario: No pair passes
- **WHEN** no follower of the chosen leader passes the cut-off
- **THEN** the title says no theme clearly follows and the panel shows no coloured difference

### Requirement: One item has one time

A news item shown in several views SHALL have the same time in all of them, set independently of how the
market moved afterwards.

#### Scenario: Events and search
- **WHEN** the same item appears in the events view and in search
- **THEN** both show the same minute

### Requirement: Unknown history never matches

A formula SHALL NOT select a day whose result depends on history that is not available, including when
`EVERY`, `EXIST`, `COUNT` or `CROSS` is negated.

#### Scenario: Negated window
- **WHEN** `NOT EVERY(C>REF(C,1),2)` is evaluated on a day whose window reaches before the first bar and no known day in it fails
- **THEN** that day is not selected
