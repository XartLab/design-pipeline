# The owner's verdicts become taste rules; judged reviews get a second reviewer

## Why

Closes #535. Every command ends with "visual acceptance not verified" and waits for the owner, the
only visual reviewer. The owner answers the same kind of question again and again: their reasons are
lost after the session, so the next agent repeats the mistake. Emil Kowalski's `learn-taste` (vendored)
records corrections with their why and writes them as conditional rules; his AI for UI course also has
several models review the same output independently. The repository has the pieces around this but
not the loop: `record-feedback` records defects for maintainers, the web workflow keeps the owner's
"no"s for one run, and the `learn` command writes rules by hand without provenance.

## What Changes

- New CLI subcommand `taste` (`verdict`, `distill`, `match`, `delete`, `check`) over a per-project store
  `.design-pipeline/taste/` (`verdicts.json`, `rules.json`, rendered `TASTE.md`).
- A verdict records accept or reject, the owner's reason, what it was about, the command, component and
  tags, the artifact path and SHA-256, and the measured values at the time.
- `distill` gives the agent the open verdicts and the proposal contract; the agent writes the rules
  (an LLM step, by `references/taste-rules.md`); the CLI validates and stores them. A rule needs two
  consistent verdicts in its context, or one the owner stated as a rule; its quote must be the owner's
  words from a cited verdict; it cites its verdicts with a count and the last date.
- Every judged and computed+judged command gets an "Owner taste" step: `taste match`, apply the rules,
  report what each rule decided, hand only the rest to the owner, record the answers as verdicts.
- `review` gains the multi-model critique (`anti-slop-review.md` section `multi-model-critique`): one
  reviewer prompt through at least two blind reviewers, merged into agreed, contradictions and
  one-reviewer findings; a finding the owner answers becomes a verdict. `learn` records and distills
  through the store.

## Capabilities

- `design-pipeline`: ADDED `Owner verdicts are recorded with their context`, `Taste rules are distilled
  from verdicts and never invented`, `Judged steps apply taste rules before asking the owner`, `Taste
  rules stay editable and deletable by the owner`, `Judged reviews can be merged from blind reviewers`.

## Reuse

- `record-feedback.cjs`'s `redactText` for reasons; `DESIGN_PIPELINE_NOW` for the clock; the CLI's
  containment and option parsing; `skill --reference ... --section` for the guide.
- `commands.json` and `build-commands.cjs` carry the new step into every generated command.
- The anti-slop review's hard / contextual / preference split is the reviewer prompt's severity.

## Impact

- Owners answer fewer repeated questions; each rule is visible in `TASTE.md` and can be deleted.
- Agents run one more CLI call before asking the owner, and one after each answer.
- No gate, receipt schema or evidence lineage changes. A rule never grants Visual Acceptance.
