## Why

The pipeline now learns from what the owner picks, and is itself changed by what its use shows. Nothing
says whether either loop improves anything: more rules is not better taste, and an agent saying it
understands the owner is not evidence. Two costs also fall on every step an agent takes. `next` sent each
instruction twice, once in its field and once in `line` (3,444 of 7,149 characters at the direction
stage), and help on any one command printed all 28,695 characters of help (#450, #462).

Anthropic's recent posts point the same way: say what good looks like and how it is judged and leave the
steps open (Getting the most out of Opus 5.6, 2026-12-21); tell a model what its memory is for, since
fixed rules about what to keep made it worse (The components of agent memory, 2026-11-06); load little,
and compare with and without before keeping a change (When to fold subagents into your main agent loop,
2026-10-22).

## What Changes

- Before the owner picks a direction, `next` asks the agent to lock which one they will take and why
  (`--forecast`, `--because`). `decide` grades it and sets the two reasons side by side.
- The same for versions shown in conversation, where most choices are made: `taste forecast` locks the guess
  and `taste verdict --forecast <id> --took <number>` records the pick from the lock and grades it. In 75 days
  of local sessions, 1 of 72 that worked on the owner's main product used the workflow.
- A count without words is kept for all projects and printed by `taste check`, with what chance would earn.
- `line` says where the work stands and no longer repeats the fields. `<command> --help` and `help <command>`
  print that command's entry.
- The guides ask agents to record choices and praise as well as corrections, in and out of the workflow.

## Impact

- `workflow-core.cjs`, `taste-core.cjs`, `cli-core.cjs`, `SKILL.md`, `taste-rules.md`, `stages.md`.
- No gate. The owner answers nothing new.
