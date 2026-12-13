# Tasks

- [x] 1.1 proposal.md, design.md and the spec delta; refs #469 (H-03).
- [x] 2.1 `nestedRadius` in `room-model.cjs` replaces `innerRadius`, with the source quoted and what is ours.
- [x] 2.2 Properties and mutants in `tests/room-model.test.cjs`; generators in hundredths of a pixel; rejection record.
- [x] 3.1 `audit.nested-radius` reads `own` past half the outer radius; validation, options, hint and fixes.
- [x] 3.2 Validation, options and browser tests in `tests/interaction-audit.test.cjs`.
- [x] 4.1 `math-first-rules.md`, `ui-craft-sources.md`, `workflow-web.md`, problem matrix, Haz inventory, CHANGELOG.
- [x] 5.1 `tests/room-model.test.cjs` and `tests/rule-model.test.cjs` (292 pass); the six `tests/interaction-audit.test.cjs` tests that touch radius pairs, the violating page, the clean page and undeclared pages, with Chrome (6 pass; the whole file did not finish within 30 minutes on two cores and is left to CI); `npm exec -- openspec validate nested-radius-steps --strict`; `npm run specs:check` (132 pass).
- [x] 5.2 Property: `nestedRadius`. Measured: `audit.nested-radius` on a rendered page. Visual: not verified.
