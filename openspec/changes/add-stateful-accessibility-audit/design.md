## Context and decisions

Use the existing `design-pipeline.interaction-probe.v1` journey contract: one journey, ordered click/key inputs and literal state assertions. `--probe` opts capture and check into the same scope; no second step language or workflow gate is introduced. Capture normalizes the declaration once and binds its original bytes by SHA-256. The declared URL and viewport must match capture.

The bundled Playwright adapter executes the whole journey in one browser session. After assertions reach each state it scans WCAG 2.0/2.1 A/AA tagged axe rules. Assertion failures and engine errors preserve the scene and stop later actions. Unreached states remain explicitly unmeasured. The accessibility artifact contains raw axe results and per-state screenshots/DOM with hashes; the existing evidence receipt binds that artifact. Performance remains unknown, so the receipt stays partial.

Checking recomputes coverage, assertion results and quality from the declared probe and bound files. It rejects changed declarations, reordered/omitted states, mismatched actual targets, escaped/missing files and tampering. Nonzero violations fail; inconclusive results require review; missing measurements cannot pass. A clean result covers only the declared states and automated rule subset. It grants no creative acceptance or compliance certification.

## Ownership and compatibility

- `state-audit-core.cjs`: journey validation, Playwright observation, accessibility artifact semantics and verification.
- `playwright.cjs`: existing browser lifecycle and receipt; opt-in audit invocation.
- `capture-web-evidence.cjs`: project containment, explicit tools, probe binding and atomic publication.
- `check-evidence.cjs` and public CLI: shared check implementation and exit codes (0 scoped pass, 2 measured failure/incomplete/unknown, 1 invalid contract/tool failure).
- Tests reuse a local HTTP fixture with normal, error and recovery states; dependencies remain project-local and explicit.

Non-audit capture/check paths preserve their current contracts. Audits reject unsupported adapters instead of ignoring requested scans. The installed skill has additional adapters; synchronize only this change and preserve those files and options. Source checkout contains unrelated edits which remain untouched.

## Risks and limits

Browser/runtime absence fails explicitly. A declared journey is not exhaustive state discovery. axe cannot replace manual keyboard/screen-reader or inclusive user testing. Captures may include application data, so the MVP fixture contains no credentials or personal information. No baseline suppression, CI service, dashboard, token migration or automatic repair is added.

The existing installed capture surface's optional `--chrome` executable selection is also supported
in source and by the Playwright adapter. This makes isolated-home verification use an explicitly
provisioned browser without relying on another user's browser cache. Project-local module containment
remains unchanged. Ordinary captures may still use Playwright's bundled browser by omitting it.
