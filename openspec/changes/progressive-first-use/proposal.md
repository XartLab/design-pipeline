# Start light: first use picks the lightest rung, tiers move up without starting over

## Why

On first use the entry skill sent every deliverable through `next`, whose omitted tier was
`standard`: intake questions, directions, DESIGN.md, the design-system package and a review round
for what was often one component or a first try. Emil Kowalski's skills (aiforui.dev/skills) take the
opposite shape: one small skill per job, a router that recommends one skill, and the heavy audit
skills only when asked. A quick project also had no way up except `--replace`, which discards its
decisions, so agents picked `standard` up front to be safe.

## What Changes

- `initState` defaults the tier to `quick`; a film with a bound Stage 0 plan stays `standard`
  because the plan already sized the work. The start ask recommends starting light.
- New `raiseTier` in `workflow-core.cjs`; `next --tier standard|full` on an existing project raises
  it, keeps decisions, gates and rules, records the step in `state.raised`, and refuses to lower.
- A `done` action below `full` carries its `raise` command.
- `skill/SKILL.md` gains the no-request reply and the five-rung ladder (answer, one tool, quick,
  standard, full) with the first-use rule: no `doctor`, browser install, bundle download, OpenSpec
  change or full reference read before a step needs it.
- `docs/skills/index.html`: a per-route guide page (what it does, when to use it, before/after,
  prompts to try), linked from README and docs/README. The tier ladder is agent architecture and
  stays in SKILL.md, not in user docs.

## Capabilities

- `design-pipeline`: ADDED the start-light requirement.

## Boundaries

No new gate, receipt or schema. `--tier` already existed in `KNOWN_OPTIONS`. Lowering a tier stays
`--replace`.
