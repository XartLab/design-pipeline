# Learn taste from corrections, across projects

Tracking: #450; covers the cross-project memory item of #166.

## Why

The owner corrects the same things again in every project. `taste` (change `taste-rules`) can already
turn verdicts into cited rules, but nothing reaches the next project, and little reaches the next step:

- **Rules stop at the project.** The store is `<project>/.design-pipeline/taste/`. A new project starts empty.
- **Rules arrive late.** Commands run `taste match` before handing over, after the surface is made.
- **Rules from the workflow never match.** `decide` records the deliverable (`web`, `ui`) as the verdict's
  `command`. Match is called with `build`, `polish` and so on, so a rule scoped to `web` applies to none of
  them. Reproduced on `d5efbc22`: "no pill buttons" stated at the web concept stage is not returned for `build`.
- **Corrections outside `decide` are lost** unless the agent thinks of recording them. No `verdicts.json`
  was found under the owner's project folders on 2027-01-01.
- **A rule has no exception.** In the 2026-12-10 ablation, "colours must stay apart" turned red and green
  trade buttons blue and orange in 4 of 4 runs.
- **Accepted work is not kept.** A verdict stores an artifact's hash, not something to look at next time.

## What changes

- A user-level store, `~/.design-pipeline/taste/`, with the same files, schemas and validation.
- `taste confirm` takes a rule to the user level, or activates a candidate, on the owner's own answer.
- Verdicts from silent edits and from notes, whose rules stay candidates until confirmed.
- `surface` as a context dimension; `decide` records the deliverable there.
- `workflow next` and the making commands read matching rules and samples before work starts.
- Rules may carry `unless` and `check`; accepted or rejected work can be kept as a sample.
- Later verdicts can say a rule was broken or overruled, which shows whether it works.

## Reused

The `taste` command, its two stores and schemas, `decide`, the ledger's user-level location, existing
audit and lint codes, `evals/ablation`. No new gate, receipt or scoring profile.

## Out of scope

- The public chart pack and other shipped style packs: a later change, on the template bank's style packs.
- Weighted preference scores and image similarity (see `docs/research/taste-memory-study.md`).
- Host hooks that capture corrections without the agent: they differ per host.

## Impact

`taste-core.cjs`, `workflow-core.cjs`, `cli-core.cjs`, `build-commands.cjs` and the generated commands,
`SKILL.md`, `references/taste-rules.md`, `evals/ablation/layers.json`, tests. Personal rules never enter
the package, a project's `DESIGN.md` or its repository.
