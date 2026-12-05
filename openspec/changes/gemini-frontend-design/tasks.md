# Tasks

## 1. Change records

- [x] 1.1 proposal.md, design.md and the `design-pipeline` spec delta.
- [x] 1.2 `npm exec -- openspec validate gemini-frontend-design --strict` and `npm run specs:check`.

## 2. Vendor

- [x] 2.1 `BUNDLES` entry in `scripts/import-scoped-snapshot.cjs`; import from a clean checkout of google-gemini/demolab `6a5e364`.
- [x] 2.2 Lock entry, `.gitattributes`, `THIRD_PARTY_NOTICES.md`, `package-resources.json`, `vendor/README.md`.

## 3. Guide and calibration

- [x] 3.1 `references/gemini-frontend-design.md` with the opening-format decision, hero menu, typography defaults, rule map and pre-delivery pass.
- [x] 3.2 Route from `capability-routing.md`.
- [x] 3.3 `fashion-tell-advisory` calibration and rubric source record.

## 4. Ablation

- [x] 4.1 Layer `gemini-frontend-design` in `evals/ablation/layers.json` and its README.
- [x] 4.2 `power.mjs` defaults the Holm family to the layer count.

## 5. Verification

- [x] 5.1 `tests/gemini-frontend-design.test.cjs` registered in `scripts/test-manifest.json`.
- [x] 5.2 Focused checks: `gemini-frontend-design`, `anti-slop-review`, `sources-lock`, `ablation-eval`; `npm run sources:check`.
- [x] 5.3 Repository QA: `npm test` (2317 tests, 2307 pass; the two failures, `browser-practice-lint` on `vector80.cjs` and the ffmpeg sound test, fail identically on main).
