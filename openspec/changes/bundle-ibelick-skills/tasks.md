# Tasks

## 1. Change records

- [x] 1.1 proposal.md, design.md and the `design-pipeline` spec delta.
- [x] 1.2 `npm exec -- openspec validate bundle-ibelick-skills --strict` and `npm run specs:check`.

## 2. Bundle

- [x] 2.1 `SKILL_SETS` record `ibelick-skills` in `scripts/import-ui-craft-sources.cjs`; `fixing-accessibility` leaves `REVIEWED`.
- [x] 2.2 Import from a clean checkout of ibelick/skills `aa3806d9817883d1c9d7a0a31d14d22d2da06571`.
- [x] 2.3 Lock entry `ibelick-skills` replaces `fixing-accessibility`.
- [x] 2.4 Move every reference to the old bundle and delete the old `fixing-accessibility` bundle folder: `.gitattributes`, `THIRD_PARTY_NOTICES.md`, `evals/ablation/layers.json` and its README, the catalog record, `package-resources.json`, `vendor/README.md`, `ui-craft-sources.md`, `ibelick-ui-skills.md`, `skill/SKILL.md`.
- [x] 2.5 `tests/ui-craft-sources.test.cjs`: four UI craft bundles; skill-set integrity, package resources, release archive and importer cases.

## 3. Guide

- [x] 3.1 `skill/references/ibelick-skills.md`: one row per skill, the execution boundary, `extract-taste` output and the stored-name rule.
- [x] 3.2 Route from `skill/SKILL.md`; catalog `localPaths.guide`, `vendor/README.md` row and `package-resources.json` point at the guide.
- [x] 3.3 Guide test: one row per manifest skill, entry paths resolve, runnable scripts equal the manifest boundary.
- [x] 3.4 `CHANGELOG.md`.
- [x] 3.5 Guide section for a video reference: which footage to measure, one canvas per edition, contact-sheet Source, source frame rate, flashing, the 14-piece limit and unchecked motion.

## 4. Verification

- [x] 4.1 Manifest file count and Git blob ids equal upstream `git ls-tree -r` for `LICENSE` and `skills/**`.
- [x] 4.2 `node --test tests/ui-craft-sources.test.cjs tests/sources-lock.test.cjs tests/component-source-completeness.test.cjs tests/source-governance.test.cjs tests/ablation-eval.test.cjs tests/guide-section-reads.test.cjs`.
- [ ] 4.3 `npm run sources:check` and `npm run specs:check`.
- [x] 4.4 `node skill/vendor/ibelick-skills/upstream/skills/extract-taste/measure.mjs site https://vercel.com <scratch>` exits 0.
- [ ] 4.5 Repository QA: `npm test`.
