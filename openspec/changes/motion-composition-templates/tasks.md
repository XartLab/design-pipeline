# Tasks

## 1. Change records

- [x] 1.1 proposal.md and the `design-pipeline` spec delta.
- [x] 1.2 `npm exec -- openspec validate motion-composition-templates --strict` and `npm run specs:check`.

## 2. Bundle

- [x] 2.1 `scripts/import-open-design-motion.cjs`: scope, text shipped, media fetched, template index with source credit and rights, deterministic manifest.
- [x] 2.2 Import at `5a0c47777975ddb91d09c1c16b423a3ef74bf572` (reviewed 2026-11-18): 109 shipped files (1,784,622 bytes), 245 fetched (29,823,096 bytes).
- [x] 2.3 Registration: `sources.lock.json`, `package.json` import script, `vendor-cache.cjs` partial schema, `fetch-sources.cjs` verification, doctor download list and `scripts/qa.cjs`, `.gitattributes`, `skill/vendor/README.md`, `package-resources.json`.
- [x] 2.4 Real fetch into a scratch cache: 245 files ready in 22 s.

## 3. Command and guide

- [x] 3.1 `skill/scripts/motion-template-core.cjs` (verify, search, detail) and `film templates` compositions.
- [x] 3.2 `skill/references/motion-composition-templates.md`.
- [x] 3.3 Capture: all 18 timeline templates copied with their media into scratch projects; 17 captured one clock driver tween each; `superx-audience-growth` never reached network idle within 150 s (recorded in the guide); `frames` has no timeline.

## 4. Records and tests

- [x] 4.1 `THIRD_PARTY_NOTICES.md` (licence, revision, the rights of the reference media, the owner's decision) and CHANGELOG.
- [x] 4.2 `tests/motion-templates.test.cjs` registered in `scripts/test-manifest.json`.
- [ ] 4.3 `npm test` green. Run 2026-11-19: 2341 tests, 2323 pass, 7 fail, 11 skipped; the 7 (template-distill, measured-spec-drift x2, template-style-pack, browser-locate, atomic-age-kit, browser-practice-lint) fail the same way on a clean `origin/main` on this machine.
