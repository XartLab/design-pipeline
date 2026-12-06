# Tasks

## 1. Change records

- [x] 1.1 proposal.md, design.md and the `design-pipeline` spec delta; Closes #406.
- [x] 1.2 `npm exec -- openspec validate math-first-checks --strict` and `npm run specs:check`.

## 2. Reference implementation

- [x] 2.1 `skill/tools/room-model/room-model.cjs`: `reserve`, `digitRoom`, `insidePolygon`, `overshoot`, `innerRadius`; neutral values outside the domain.
- [x] 2.2 `skill/references/math-first-rules.md`: one section per function with the definition, the protected rule and the result class.
- [x] 2.3 `skill/references/package-resources.json`: both files in `required`.
- [x] 2.4 `package.json`: `fast-check` at the latest release as a root dev dependency, pinned by the lock file.

## 3. Properties and mutants

- [x] 3.1 `tests/room-model.test.cjs` registered in `scripts/test-manifest.json`: properties for every function with the `Intl.NumberFormat` oracle for `digitRoom`, pinned counterexamples (`-0`, `999.96`), mutants that must each be rejected.
- [x] 3.2 Run the test with each mutant enabled by hand once and record which property rejected it in the test file's comments.

## 4. Measured check

- [x] 4.1 `interaction-audit.cjs`: `audit.state-room` in `AUDIT_CODES`, `DECLARATIONS`, `OPTIONAL_CODES`, `DECLARE_KEYS`, probe validation, `FIX` hint, `tolerances.roomPx`.
- [x] 4.2 Page-side measurement: wait for `document.fonts.ready`, apply a state, disable transitions, force reflow, measure, restore; report `indeterminate` for an element whose transform is not `none`; run last in the `audit` pass, read geometry directly, restore in a `finally`.
- [x] 4.3 Fixtures under `tests/fixtures/ui-audit/`: a tab that grows when selected (fails), a tab that reserves the bold width (passes), a selector with no match (fails), a state that scales with `transform` (indeterminate), a malformed declaration (rejected).
- [x] 4.4 `tests/interaction-audit.test.cjs`: cover each fixture and the restore scenario. Update what counts or lists the codes: the code count and slice (about `:105-108`), the `OPTIONAL_CODES` list (`:117`), the `tolerances` object (`:121`, gains `roomPx`), the `auditOptions` declare object (`:153`), the "exactly the N audit checks" message (`:284`); `violating` must fail the new check at both viewports (`violating.html`, `probes.json`), `undeclared` must show it `not-declared` with a `Declare ...declare.` hint, and `clean` must declare and pass it.
- [x] 4.5 Counts in prose: `workflow-web.md` ("Eight optional checks" and its list), `ui-craft-sources.md` code table, `undeclared.html` comments; `NOT_DECLARED_HINT` entry; the page-side `CODES` and `OPTIONAL` lists, kept in the same order as `AUDIT_CODES`; `interaction-capture-core.cjs` where results are assembled.

## 5. Reading rule

- [x] 5.1 `stages.md`: the three result classes and the "not verified" rule, worded as a reading of the existing Component Conformance / Visual Acceptance split.
- [x] 5.2 `ui-craft-sources.md`: point the existing layout-stability rows at `math-first-rules.md`; no new `UC-` id unless a row has none.

## 6. Verification

- [x] 6.1 Focused: `node --test tests/room-model.test.cjs tests/interaction-audit.test.cjs` (the audit test runs in this sandbox: 29 tests in about four minutes).
- [ ] 6.2 `npm run specs:check` and `npm test`.
- [ ] 6.3 Report Property, Measured and Visual separately in the pull request; Visual stays "not verified" until the owner accepts rendered evidence.
