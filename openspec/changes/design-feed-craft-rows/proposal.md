# Proposal: review rows from the followed designers' public posts

## Why

The owner follows ten designers (Emil Kowalski, Kevin, Marvin Schwaibold and others). Reading their
timelines (docs/research/design-feed-sources.md) showed that most rules are already held: layout
shift (`verify shift`), tabular numbers, nested radius, tooltip warm-up. Four have no review
row yet: skeleton fidelity, menu width, notification grouping and the base grid layer. Overlay
origin is already `UC-05`, which did not say how to measure it.

## What changes

- `skill/references/ui-craft-sources.md` gains review rows `UC-59` to `UC-62` and the source key `DF`;
  `UC-05` names the audit that measures a declared overlay origin.
- `skill/references/qa-checklist.md` names the four rows so the review records them.
- `tests/ui-craft-sources.test.cjs` accepts the key `DF` and the new row count.
- No audit code, upstream pin or vendored byte changes. Rows are review records, never Visual Acceptance.
