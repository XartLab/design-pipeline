# Tasks

- [x] 1.1 Research the Rive web runtime surface (typings and the running 2.60.0 runtime); proposal, design and spec delta; Refs #533.
- [x] 2.1 `skill/tools/rive-scene/rive-core.cjs` and `capture-rive.cjs`; both in `package-resources.json`.
- [x] 2.2 `@rive-app/canvas-advanced` 2.60.0 devDependency, `sources.lock.json` entry, notices.
- [x] 2.3 Fixtures from `rive-app/rive-wasm` (MIT) with provenance; `tests/rive-scene.test.cjs` in `scripts/test-manifest.json`.
- [x] 2.4 `interrupt-core`: a run-on that holds at the end or returns within two frames is `interrupt.ignored` (plus the jump); a smooth momentum carry passes; pure tests in `tests/interrupt.test.cjs`.
- [x] 2.5 Review of #541: the reversal point (`rive-core` `halfway`) measures travel with `interrupt-core` `geoStep`, so a node turning in place is reversed halfway through its turn; `fps` and `targets.step` must be positive numbers; pure tests in `tests/rive-scene.test.cjs`.
- [x] 3.1 `math-first-rules.md` section and `tools/README.md` row.
- [x] 4.1 Focused tests: `tests/rive-scene.test.cjs`, `tests/commands.test.cjs`, `tests/ablation-eval.test.cjs`, `npm run change-record:check`, `openspec validate rive-scene-geometry --strict`.
- [ ] 4.2 `npm test` in CI.
- [ ] 5.1 Follow-up: a `verify` subcommand once the probe shape has been used on KatanaUI scenes; semantics-based checks once a fixture carries semantics.
