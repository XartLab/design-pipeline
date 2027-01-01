## Why

Anthropic's AI Fluency Index found that people question a polished result less, not more. The pipeline
hands the owner a finished page and a list of passed checks, and nothing says where the agent itself
is unsure, so the owner has to find the weak part alone. And the taste store keeps growing with no way
to tell whether its rules decide as the owner does (#110, #450, #462).

## What Changes

- `next` accepts `--weakest`, `--gave-up` and `--unsure` at the final review. The review ask carries
  the account while the reviewed work is unchanged and asks for a new one when it moved. The diligence
  statement prints it, or says it was not given.
- `taste test` hands back the owner's past verdicts without answers or reasons, and grades the answers
  of an agent that has not read them, keeping verdicts no rule cites apart from cited ones.
- The phase 3 work of `adopt-ai-fluency-decision-roles` (reasons, recommendations, the optional
  retrospective) ships with this change, with its missing shadow-candidate test.

No gate, receipt schema or blocking step is added.

## Capabilities

### Modified Capabilities

- `design-pipeline`: the final review carries the agent's own account; taste rules can be tested.

## Impact

- `workflow-core.cjs`, `workflows/roles.cjs`, `cli-core.cjs`, new `taste-test.cjs`; `SKILL.md`,
  `stages.md`, `taste-rules.md`; tests.
