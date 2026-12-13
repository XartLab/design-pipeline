## 1. Sources

- [x] 1.1 Extend `scripts/import-ui-craft-sources.cjs` records with `skills`, `paths` and a boundary override; keep single-skill records unchanged.
- [x] 1.2 Add lock entries `emilkowalski-skills` and `ui-perspective-shots`; run `node scripts/sources-update.cjs --only emil-design-eng,emilkowalski-skills,emilkowalski-animation-review,ui-perspective-shots --reimport` to move emil to `64eb3deb` and import both bundles.
- [x] 1.3 List the new bundles in `skill/references/package-resources.json`, `skill/vendor/README.md`, `skill/references/ui-craft-sources.md` and `THIRD_PARTY_NOTICES.md`; update `tests/ui-craft-sources.test.cjs` for seven bundles and multi-skill scopes.
- [x] 1.4 `npm run sources:check` passes.

## 2. Light skill

- [x] 2.1 Write `skill-light/SKILL.md` (route table, hand-off, finish) and `references/house-rules.md`, `continuity-motion.md`, `ui-vocabulary.md`.
- [x] 2.2 Write `skill-light/references/package-resources.json` with the shared bundles.

## 3. Packaging and release

- [x] 3.1 `scripts/package.cjs --manifest`, `package` identity and `shared` paths; default output unchanged (compared `checksums.txt` against the previous script).
- [x] 3.2 Release builds `dist-light` and uploads its three files; marketplace lists `design-pipeline-light`; `.gitignore` ignores `dist-light/`.
- [x] 3.3 `tests/design-pipeline-light.test.cjs` (routes resolve, house rules, links, manifest, archive contents and reproducibility, bad shared path, release files), registered in `scripts/test-manifest.json`; `tests/install-doctor.test.cjs` expects two plugins.

## 4. Verification

- [x] 4.1 `npm run specs:check`.
- [x] 4.2 `npm test`.
