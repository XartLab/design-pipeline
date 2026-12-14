## 1. Remove the parallel verifier

- [x] 1.1 Delete `verify ui`, `ui-layout.json` handling, `capture-hierarchy.cjs`, `ui-layout.cjs` and their test and package entries.

## 2. Guide

- [x] 2.1 Rewrite `skill/references/ui-structure.md`; update the pointers in `SKILL.md`, `design-spec.md` and `qa-checklist.md`.
- [x] 2.2 Commands `rank`, `structure`, `decode`, `reflow`, `walk` and `tune` with routes; regenerate command files.

## 3. Journey extension

- [x] 3.1 `type` input and `reachable` assertion in the contract, capture and evaluation, with tests.
- [x] 3.2 Document both in `stages.md`.

## 4. Fixture and regressions

- [x] 4.1 Members-page fixture with an audit probe and three task journeys.
- [x] 4.2 Seven defect variants fail at the named step or check; four harmless variants pass.

## 5. Forward test and repairs

- [x] 5.1 Blind forward test of `walk` against a bare review; record the result in design.md.
- [x] 5.2 Repair the fixture baseline; five more defect variants; `select` input.
- [x] 5.3 Journey probe section in the guide; `walk` rewritten around it; a test that every named section exists.

## 6. Verification

- [x] 6.1 Focused tests, `npm run specs:check`, `npm test`, packaging.
