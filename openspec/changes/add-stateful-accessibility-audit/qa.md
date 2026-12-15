# Verification

Verified 2026-10-18. Technical checks below do not grant visual acceptance or full accessibility compliance.

## Results

- Final `npm test`: exit 0. Repository suite: 1062 tests, 1059 passed, 0 failed, 3 optional GEPA runtime tests skipped; 114 test files. Packaged public CLI smoke: 12/12. Both browser automation workspace self-tests passed. QA left repository status byte-identical.
- `npm run specs:check`: 57 items passed, 0 failed.
- Stateful browser suite: 6/6 passed, 0 skipped, including a separately exercised isolated HOME/USERPROFILE with explicit host Chrome. Legacy evidence receipt/custom adapter regressions remain passing.
- Packaging validated required audit resources, deterministic archives, isolated installation and existing artifact preservation. A standalone development package was also built successfully.
- Independent read-only review found one state-drift defect. The implementation now rechecks state and target after axe and after scene capture; the reviewer confirmed the finding closed. Final Chrome/installation-boundary review found no additional actionable issue.

## Actual public-entry evidence

The active installed skill ran a real local HTTP fixture in one page session:

| Run | Initial | Error | Recovery | Check |
| --- | --- | --- | --- | --- |
| Before repair | No violations | `color-contrast`, `label` | No violations | failed / exit 2 |
| Repaired | No violations | No violations | No violations; focus and counter asserted | passed / exit 0 |
| Drift during engine injection | State changed after its first assertions | Unmeasured | Unmeasured | unknown / exit 2 |

Both bundled-browser and explicit-Chrome runs were retained. The explicit-browser run also verified legacy capture without an audit remains partial and validates without an audit verdict. Archived copies of all four explicit-browser runs were checked again offline with expected exit codes 2/0/2/0.

Negative coverage includes unavailable axe, unsupported custom adapters, missing/changed screenshot and DOM, changed probe bytes, omitted/reordered states, mismatched actual URL, path escape, empty engine results and inconclusive results. Missing or directory-valued Chrome paths fail before publishing evidence. No automatic retry masks failed checks.

## Failures investigated

The first full suite had five failures, all in new real-browser cases: isolated HOME/USERPROFILE redirected Playwright's default browser cache to an empty directory. Reused the installed capture surface's explicit `--chrome` option in source and the Playwright adapter. Tests use the existing Chrome resolver and the QA-provided executable; isolated-home and final full-suite runs passed.

One earlier concurrent focused run returned an unexpected quality exit 2 without sufficient retained diagnostics. Its exact cause could not be attributed. Tests now retain diagnostic stdout and failed baseline evidence; fixture state budgets were raised from 80 to 500 ms because the same budget also constrains Playwright click actionability. The default production observation budget remains 1000 ms. Subsequent full and isolated runs passed without retries.

## Evidence and ownership

Local logs: `.design-pipeline/stateful-audit-full-test-final.log`, `stateful-audit-specs.log`, `stateful-audit-browser-tools.log` and `stateful-audit-package.log`. The task's exported MVP bundle contains declarations, receipts, raw axe results, state screenshots/DOM, traces, an offline verification summary and a patch based on the task-start working tree.

Source checkout had substantial pre-existing changes. Only this change's files/hunks were exported; nothing was reset, committed with other work or pushed. Active installation changes were backed up and merged narrowly, preserving agent-browser, private saved-state cleanup, Chrome and film extensions. The project tracker returned service unavailable; no issue was created. This change remains open and is not archived.
