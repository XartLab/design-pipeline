## Why

The taste store holds what the owner turned down and almost nothing they liked, and the workflow is the
reason. The moment an owner takes one of three directions is the best evidence of taste there is, and it
was recorded as "web concept b": not what b was, what it beat, or what the work was for. The rules made
from the rest are handed to agents as orders ("follow it"), whatever the occasion. Work that breaks no
rule can still be flat, and a rule that is right on a trading desk can be wrong on a landing page. The
owner: taste cannot be hard-coded (#450, #462).

## What Changes

- A direction pick records the version taken, each version passed over, and the occasion; turning all
  of them down records what they were. `decide --tag` names the kind of work. `taste verdict` takes
  `--over` and `--occasion` for choices made outside that stage.
- Rules carry `basis`: `said` by the owner or `learned` from their picks. Agents start from them, may
  leave them when the occasion calls for it, and say so; the owner's answer narrows the rule.
- The three directions are not three versions of one preference: one answers something still open.
- `taste test` asks the owner's own picks back, so its questions come from ordinary work and grow with it.

## Impact

- `taste-core.cjs`, `taste-test.cjs`, `workflow-core.cjs`, `workflows/directions.cjs`, `cli-core.cjs`.
- Guides: `taste-rules.md` and the generated command guides.
- No new gate, schema, command or question to the owner.
