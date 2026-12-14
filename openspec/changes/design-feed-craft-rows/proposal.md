# Proposal: review rows from the followed designers' public posts

## Why

The owner follows ten designers (Emil Kowalski, Kevin, Marvin Schwaibold and others). Reading their
timelines (docs/research/design-feed-sources.md) showed that most rules are already held: layout
shift (`verify shift`), tabular numbers, nested radius, tooltip warm-up. Five stay unheld and can be
checked on a page or reviewed from a screenshot: overlay origin, skeleton fidelity, menu width,
notification grouping and the base grid layer.

## What changes

- `skill/references/ui-craft-sources.md` gains review rows `UC-59` to `UC-63` and the source key `DF`.
- `skill/references/qa-checklist.md` names the five rows so the review records them.
- `tests/ui-craft-sources.test.cjs` accepts the key `DF` and the new row count.
- No audit code, upstream pin or vendored byte changes. Rows are review records, never Visual Acceptance.
