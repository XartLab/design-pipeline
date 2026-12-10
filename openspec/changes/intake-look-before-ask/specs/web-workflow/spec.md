## MODIFIED Requirements

### Requirement: Web intake asks about a page

`next` for a standard or full web project SHALL open intake with one ask whose `first` has the agent look before asking and whose `question` is the skip line and one open question about the page's purpose (in replicate mode, what must stay as it is). It SHALL contain exactly one `?` and no question list, options or recommended answer, and carry the conversation rules in its `instruction`. No web intake text SHALL ask for a duration or use the words film, promo, video, footage or beat.

#### Scenario: The opening uses its fixed wording

- **WHEN** `next` opens a standard web intake
- **THEN** the skip line SHALL read "If you'd rather skip these questions, say so: I'll tell you what I assumed, then show you options."
- **AND** the question SHALL read "What is this page for, and what should a visitor do when they arrive?", or in replicate mode "What must stay exactly as it is in the page you want reproduced?"


#### Scenario: A web intake has no film or duration wording

- **WHEN** `next` runs for a standard web project with no intake recorded
- **THEN** the action SHALL be an `ask` whose `first` is the read-only look, and whose `question` is the skip line followed by one open question about the page
- **AND** it SHALL have no `questions`, `options` or `recommended` field
- **AND** its `record`, `correction` and `skip` commands SHALL record `--stage intake` with `--verdict accept`, `--verdict reject` and `--choice skip`
- **AND** the serialized action SHALL NOT match `how long`, `duration`, `film`, `promo`, `video`, `footage` or `beat` (case-insensitive).

#### Scenario: The intake instruction carries the conversation rules

- **WHEN** `next` returns the standard web intake ask
- **THEN** its `instruction` SHALL tell the agent to look up facts instead of asking for them, ask one open question per message, and play the page back as a short card, one line each (three intent lines, the open uncertainties and the delegation line), that marks what the owner said apart from what the agent guessed
- **AND** it SHALL tell the agent to send the opening question as its own message after the look and to add each anti-goal to the record or skip command as its own `--anti-goal "<text>"`
- **AND** the `question` SHALL contain exactly one `?`.

#### Scenario: `first` is a step for the agent

- **WHEN** a web ask follows a playback correction, or a variants, description or section rejection of work that has not changed since
- **THEN** its `first` SHALL tell the agent what to do before asking, and its `question` SHALL be the text the owner is asked

#### Scenario: The opening looks first, read-only

- **WHEN** `next` opens a standard or full web intake
- **THEN** its `first` SHALL tell the agent to read the conversation, any link or file the owner gave and the project's README, pages and `DESIGN.md`, to change no file or approve any design, to tell the owner what it saw, and to ask the one remaining gap when that already answers the question.

#### Scenario: A replicate intake asks about the reference

- **WHEN** `next` runs for a standard web project in replicate mode with no intake recorded
- **THEN** the `question` SHALL be the skip line followed by one open question asking what must stay exactly as it is in the page the owner wants reproduced
- **AND** it SHALL contain exactly one `?`, and its `first` SHALL be the same read-only look.
