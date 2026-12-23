# Tasks

## 1. Change records

- [x] 1.1 proposal.md, design.md and the `design-pipeline` spec delta; Closes #407.
- [x] 1.2 `npm exec -- openspec validate feedback-loop --strict` and `npm run specs:check`.

## Phase 1: contract, context, local report

## 2. Recorder

- [x] 2.1 `record-feedback.cjs`: kind `product-issue`, options `--component`, `--code`, `--app-version`, `--report`; fingerprint branch; `versions` list.
- [x] 2.2 `feedback-observation.schema.json` and the issue draft renderer: optional `component`, `code`, `versions`.
- [x] 2.3 `tests/record-feedback.test.cjs`: two versions merge, a different component or code splits, other kinds unchanged, no network call.

## 3. Product helpers

- [x] 3.1 `skill/tools/product-feedback/product-feedback.cjs`: `validateErrorInfo`, `buildReport`.
- [x] 3.2 `tests/product-feedback.test.cjs` registered in `scripts/test-manifest.json`: missing-field rejection per field, allowlist, always-drop patterns at depth, dropped paths, truncation by percent-encoded length (a Chinese body is cut earlier than an ASCII one), free-text redaction. Properties with `fast-check` where `math-first-checks` has added it, otherwise plain cases.
- [x] 3.3 `package-resources.json`: the helper in `required`.

## 4. Entry check

- [x] 4.1 `interaction-audit.cjs`: `audit.feedback-entry`, `declare.feedbackEntry`, validation, `FIX` hint, `not-declared` coverage.
- [x] 4.2 Fixtures under `tests/fixtures/ui-audit/`: a visible entry (passes), a covered entry, an entry outside the viewport at a small viewport, an unnamed entry, a panel with two required controls.
- [x] 4.3 `tests/interaction-audit.test.cjs`: each fixture; the same code-count, list, declare-object, `violating`, `undeclared` and `clean` updates as `math-first-checks` task 4.4 and 4.5, and one implementation of both changes must not edit the same counts twice. There is no accessible-name or `elementFromPoint` precedent in the audit; both are written new.

## 5. Reference

- [x] 5.1 `references/feedback-loop.md`: product section covering the contract, the order of the loop, the transport options (prefilled issue link and its length limit, a collection endpoint), the redaction rule and what stays human review.

## Phase 2: passive signals

- [x] 6.1 `signalToReport` with the default thresholds and per-session, per-fingerprint limit.
- [x] 6.2 Tests at and around each boundary (200 ms, 0.1, three clicks, 1000 ms, 30 px) and for the repeat limit.
- [x] 6.3 `references/feedback-loop.md`: how to wire `web-vitals`, an error boundary, the request layer and a click listener to `signalToReport`.

## 7. Verification

- [x] 7.1 Focused: `node --test tests/record-feedback.test.cjs tests/product-feedback.test.cjs tests/interaction-audit.test.cjs`.
- [x] 7.2 `npm run specs:check` and `npm test`. (`specs:check` 122 passed; `npm test` fails only in tests that also fail on origin/main, except the ablation test, which reads `git ls-files` and needs the new files tracked.)
- [ ] 7.3 Report Component Conformance and the human-review items separately; message clarity and tone stay "not verified" until a person reads them.
