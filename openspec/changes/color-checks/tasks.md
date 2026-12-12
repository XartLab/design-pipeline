# Tasks

- [x] 1.1 proposal.md, design.md and the spec delta.
- [ ] 2.1 Move the `hueBudget` pixel assignment to a shared helper; `page-check` tests unchanged and green.
- [ ] 2.2 Extend `audit.neutral-gray` (tinted neutral) and `audit.scale-adherence` (`property: "color"`, monotone ramp) in `interaction-audit.cjs`.
- [ ] 2.3 Add `audit.greyscale-rank`, `audit.color-area`, `audit.color-roles`, `audit.shadow-tint`, `audit.dark-surface`, `audit.color-alone` following `audit.overlay-room` (code list, DECLARATIONS, DECLARE_KEYS, NOT_DECLARED_HINT, validation, options, FIX, page-side lists).
- [ ] 2.4 Fixtures and `tests/interaction-audit.test.cjs`: pass, fail, no-match, not-declared, unchanged page, and the mutants listed in design.md; update counts once.
- [ ] 3.1 `math-first-rules.md` color section (remove the V-01d "not decided" note), `stages.md`, `ui-craft-sources.md`, `workflow-web.md`, `docs/agent-friendly-checks.md` counts, and problem-matrix rows V-01d, G-03, I-07.
- [ ] 3.2 Ablation: pointer "color checks" in `evals/ablation/layers.json`; color findings in `measure.json`.
- [ ] 4.1 Focused tests, `npm exec -- openspec validate color-checks --strict`, `npm run specs:check`, `npm test` compared with clean origin/main.
- [ ] 4.2 Report Property, Measured and Visual separately; Visual stays "not verified".
- [ ] 4.3 Ablation run `full` vs `full-minus-math-first-checks` on the product-ui set; record the result before any of these checks becomes a default.
