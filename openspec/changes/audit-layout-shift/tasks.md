# Tasks

## 1. Change records

- [x] 1.1 proposal.md, design.md and the `design-pipeline` spec delta.
- [x] 1.2 `npm exec -- openspec validate audit-layout-shift --strict` and `npm run specs:check`.

## 2. Behaviour

- [x] 2.1 `layoutShift` probe key: contract, validation and rejection cases in `interaction-audit.cjs`.
- [x] 2.2 Session throttling, pre-navigation observer, session-window CLS, per-shift element list.
- [x] 2.3 `audit.layout-shift` code, fix hints from the cause table, per-viewport coverage with `blind` list.
- [x] 2.4 Native completion requires the coverage row when the probe declares `layoutShift`.

## 3. Tests and docs

- [x] 3.1 `tests/interaction-layout-shift.test.cjs` with fixtures (unsized image that pushes a button, stable page; font swap, late banner and proportional digits are not fixtured yet); register in `scripts/test-manifest.json`.
- [x] 3.2 `workflow-web.md`, `package-resources.json` for any new file, CHANGELOG, THIRD_PARTY_NOTICES if upstream wording is quoted.

## 4. Verification

- [ ] 4.1 Existing focused checks: `tests/interaction-audit.test.cjs`, `interaction-cli`, `interaction-capture`.
- [ ] 4.2 Repository QA: `npm test`.
