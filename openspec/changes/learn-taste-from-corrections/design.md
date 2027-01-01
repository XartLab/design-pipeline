# Design

## One store format, two places

`taste-core.cjs` takes a store directory instead of deriving it from the project. The project store stays
`<project>/.design-pipeline/taste/`. The user store is `~/.design-pipeline/taste/`, next to the appearance
ledger; `DESIGN_PIPELINE_TASTE` names another folder for tests and CI. Both hold `verdicts.json`,
`rules.json`, `TASTE.md` and `samples/`.

The user store is written only by `taste confirm`, `taste delete --scope user` and `taste verdict --rule`
on a user rule. It is never written to `DESIGN.md`, since that file is shared with other people.

## When the owner is asked

The owner chose in `taste-rules` (PR #543) that project rules are written without an approval round, and that
stays: they quote the owner and are easy to delete. Two cases need an answer, because a mistake there is
repeated where nobody is looking or was never the owner's claim:

| Case | State until answered |
| --- | --- |
| Taking a rule to every project | applies in its project only |
| A rule cited only by `edit` or `notes` verdicts, whose reason an agent wrote | `candidate`: listed, never applied |

`taste confirm --id tr-… --scope project|user --answer "<owner's words>"` records the answer as a stated
verdict and cites it. Questions are asked once, as one list, at delivery or when the owner asks to learn.

Copying to the user store keeps the cited verdicts' reason, about, context and measured values, already
redacted, and replaces the artifact path by the project hash the ledger uses.

## Precedence

Measured checks, then the project's `DESIGN.md` tokens, then project rules, then user rules. A project rule
with the same `when` and the reverse choice hides the user rule; `match` lists it under `overridden` with
the rule that hid it. An unreadable user store is reported in the result and the project rules still apply.

## Context: surface

`surface` is `web`, `ui`, `film` and the other deliverables. `decide` records `surface: <deliverable>` and
`command: decide`, and `match` takes `--surface`, by default the project state's deliverable. A rule learned
at the web concept stage then applies to `build` and `polish` in any web project. `when` treats `surface`
like the other dimensions. Stage tags stay for provenance and are left out of suggested `when` values.

Verdicts already recorded with a deliverable as `command` are not migrated: none were found in use, and
`taste check` names them so the owner can record them again.

## Before, not only after

- `workflow next` returns `taste: { rules, samples, overridden }` for stages that make a surface. The agent
  gets the rules without having to remember to ask.
- Generated make commands run `match` as their first step. The step before handing over stays.
- `SKILL.md` says in its always-read part: when the owner corrects something, record it in the same turn.

`match` returns at most 20 rules, the narrowest `when` first and then the latest; the result says how many
were left out. Long rule lists were followed too literally in the 2026-12-10 ablation.

## Rule fields

- `unless`: when the rule does not hold ("red and green for buy and sell stay as the market uses them").
- `check`: an existing audit or design-lint code, whose threshold stays in the probe or lint config. The code must exist. Where the check
  ran, its result decides the item and the rule only explains it.

Both are optional, and `unless` belongs to the words the owner may edit.

## Samples

`taste verdict --artifact <file> --keep-sample` copies the file into `samples/<sha256>.<ext>`. Images, HTML, SVG, CSS and
source text up to 5 MB are accepted. `match` returns up to three accepted and one rejected sample for the
context, newest first, each with the owner's reason. A sample leaves with its verdict. Samples show what
was liked; they are never copied into output.

## Does it work

`taste verdict --rule tr-… --outcome broken|overruled` links a later correction to a rule. `taste check` counts
both per rule since it became active or was last confirmed. A rule that holds in every project is counted in
the user store wherever the answer was given, its original project included. Two overrules make a rule `contested`: `match` hands its items to the owner
again. These counts come from real use and need no experiment.

The ablation layer `owner-taste` removes the guide and the step, so the layer can be compared as a whole. The
first replay uses recorded rejects as the cases: the same brief with and without the rules, counting how many
rejects come back. Numbers and blind votes are reported apart, and a rule that changes nothing is offered
to the owner for deletion.

## Starting from existing notes

The agent reads notes the owner points to and records each preference with `--source notes`. They become
candidates, shown as one list. The CLI does not search for notes or read another tool's memory by itself.

## Files

| File | Change |
| --- | --- |
| `skill/scripts/taste-core.cjs` | store directory, `surface`, candidates, confirm, samples, outcomes |
| `skill/scripts/workflow-core.cjs` | `surface` in `recordTaste`; `taste` in the `next` packet |
| `skill/scripts/cli-core.cjs` | `taste confirm`, `--scope`, `--surface`, `--keep-sample`, `--rule`, `--outcome` |
| `scripts/build-commands.cjs` | first step of make commands |
| `skill/references/taste-rules.md`, `skill/SKILL.md` | guide and the capture rule |
| `evals/ablation/layers.json` | `owner-taste` |

New fields are optional, so the v1 schemas stay. `command` stops accepting deliverable names from `decide`.
