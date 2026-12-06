# Tasks

## 1. Change records

- [x] 1.1 proposal.md, design.md and the `design-pipeline` spec delta.
- [x] 1.2 `npm exec -- openspec validate committed-decision-calibration --strict` and `npm run specs:check`.

## 2. Rubric and guide

- [x] 2.1 Rubric 1.1.0: source `juice-slop-off`, rules `committed-decision` and `data-surface-hierarchy`, `fashion-tell-advisory` calibration.
- [x] 2.2 `anti-slop-review.md`: averaging veto, Stage 2 direction check, Stage 3 committed-decision record.

- [x] 2.3 `creative-prompting.md` §2.3 extend one anchor, §3.1 briefing a generator or worker, source record for the Juice plugin `SKILL.md`.

## 3. Verification

- [x] 3.1 Focused tests in `tests/anti-slop-review.test.cjs` (severity, surface scoping, no hardening from the source, guide anchors, creative-prompting sections and source hash).
- [x] 3.2 Focused checks: `anti-slop-review`, `gemini-frontend-design`.
- [ ] 3.3 Repository QA: `npm test` (cloud run timed out at ~500 tests; the only failure, `doctor lists the catalog download`, is the mengto-skills bundle missing 4 files in a shallow clone, unrelated).
- [ ] 3.4 Next `anti-slop-rubric` ablation run keeps or cuts the two rules.
