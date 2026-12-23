## Why

GitHub reported 22 open Dependabot alerts on `main` (8 high). `npm audit` at the root found 8 (2
critical): `cross-spawn` through `@fission-ai/openspec` 1.16.0, `undici`, `puppeteer-core`,
`chromium-bidi`, `ws` and `zod` through the golden-case `hyperframes` 0.9.15. The rest sit in two
vendored upstream lockfiles (`answer-me-with-html`, `holosticker`), which are already at upstream HEAD
and are never installed.

Both npm pins had a newer release in the lock's own terms, yet nothing moved them:

- `npm run sources:update -- --only openspec` selected nothing. `--only` matched siblings by shared
  repository or bundle, so an npm entry with neither never matched itself.
- A full run stops on seven sources (moved cited files, importer drift, one changed `NOTICE.md`), and a
  changed root license file had no way through after a person read it, so the weekly bump stayed red
  and every other source fell behind with it (50 behind on 2026-12-06).

`main` also carried two failing tests: a fixed 800 ms wait in `vector80.cjs` (browser practice lint)
and `ff-tracking-hud` sound synthesis, which used `-/filter_complex`, an ffmpeg 7 spelling that the
ffmpeg 6.1 shipped by Ubuntu 24.04 rejects.

## What Changes

- `--only` also selects the named entry itself.
- New `--license-reviewed <id>[,<id>]`: after a person reads a license change, it waives only the
  license findings for those sources; every other check still stops them. Unknown ids fail.
- Every source the updater can move goes to upstream HEAD or the latest release, including
  `@fission-ai/openspec` 2.3.0 and golden-case `hyperframes` 0.10.15, and `impeccable` after reviewing
  its `NOTICE.md` (new entries cover its browser extension's OFL fonts and an MPL-2.0 consent rule file;
  the skill stays Apache-2.0 and we only catalog it).
- Root `overrides` pins `tar` 8.1.3 under `skills` (pulled in by OpenSpec 2.3.0) until `skills` moves.
- OpenSpec 2.x rejects requirement bodies over 500 characters; four pending change deltas move their
  edge cases into scenarios without changing what they require.
- The maintenance workspace needs Node.js 22.20+ (OpenSpec 2.3.0); the packaged skill's floor is
  unchanged.
- `vector80.cjs` waits for `document.fonts.ready` instead of a fixed timeout; `ff-tracking-hud` tries
  `-/filter_complex` and falls back to `-filter_complex_script` on ffmpeg 6.

## Capabilities

- `design-pipeline`: ADDED `Single-source updates and reviewed license changes`.
