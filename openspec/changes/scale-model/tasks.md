# Tasks

- [x] 1.1 proposal.md, design.md and the spec delta; Closes #426.
- [x] 2.1 `skill/tools/scale-model/scale-model.cjs` with six functions.
- [x] 2.2 `skill/references/scales.json` presets; `package-resources.json` lists the module and the file.
- [x] 2.3 `tests/scale-model.test.cjs` registered in `scripts/test-manifest.json`: properties and mutants.
- [x] 3.1 `audit.scale-adherence` in `interaction-audit.cjs`, following `audit.overlay-room` for the code list, `DECLARATIONS`, validation, `FIX`, page side, optional list.
- [x] 3.2 Fixtures and `tests/interaction-audit.test.cjs`: on-scale page passes, off-scale fails with the nearest step, selector with no match fails, not-declared; update counts once.
- [x] 4.1 `math-first-rules.md` section and `stages.md` text.
- [ ] 5.1 Focused tests, `npm exec -- openspec validate scale-model --strict`, `npm run specs:check`, `npm test` with failures compared to clean origin/main.
- [ ] 5.2 Report Property, Measured and Visual separately; Visual stays "not verified".
