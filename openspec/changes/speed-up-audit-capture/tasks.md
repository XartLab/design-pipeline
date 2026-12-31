## 1. Capture

- [x] 1.1 Read the view pass from the measured load when the page has a single view and nothing drove it.
- [x] 1.2 Give each audit probe of a local file its own browser, half the cores and at most four at once; run probes that measure time alone.
- [x] 1.3 Keep file order, per-probe requests and the earliest failure.

## 2. Verification

- [x] 2.1 Add `tests/interaction-audit-apart.test.cjs` and register it in `scripts/test-manifest.json`.
- [x] 2.2 Run the interaction suites before and after, compare verdicts, findings and requests, and record the times in the pull request.
- [ ] 2.3 Repository QA (`npm test`) passes in CI.
