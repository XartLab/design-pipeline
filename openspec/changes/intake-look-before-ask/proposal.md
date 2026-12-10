## Why

The web intake opens cold: its first question asks which site the owner saw recently and liked,
before the agent has looked at anything or knows what the page is for. The owner has to answer a
taste question about a page they have not yet described, and the agent asks for things it could
read from the project. Issue #66 already settled the order: look first (read-only, scoped), say what
was seen, then ask only the gap that changes the direction.

## What Changes

- The standard and full web intake opening carries a `first` step: look at the conversation, any
  link or file the owner gave, and the project's README, pages and `DESIGN.md` (run `project
  inspect` in an existing project), change nothing, tell the owner what was seen in one or two
  lines, and when that already answers the question ask the one remaining gap instead.
- The opening question for a new page becomes purpose-first: "What is this page for, and what
  should a visitor do when they arrive?" The "site you saw and liked" question stays in the
  conversation rules as a later follow-up.
- Replicate mode keeps its question and gains the same look step.

Not in scope: the deliverable/tier entry question, the three #66 starting paths, the output shape of
`next`, quick intake, film and edit intake.

## Capabilities

### Modified Capabilities

- `web-workflow`: MODIFIED `Web intake asks about a page`.

## Impact

- `skill/scripts/workflows/web.cjs` (`OPENING`, `LOOK_FIRST`, `INTAKE.action`),
  `skill/references/workflow-web.md`, and the intake tests that pin "no `first`".
