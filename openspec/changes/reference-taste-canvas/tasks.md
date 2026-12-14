# Tasks

## 1. Change records

- [x] 1.1 proposal.md, design.md and the `design-pipeline` spec delta.
- [x] 1.2 `npm exec -- openspec validate reference-taste-canvas --strict` and `npm run specs:check`.

## 2. Canvas

- [x] 2.1 Canvas writer: palette roles, fonts, type scale, spacing, radius, components from measured values only.
- [x] 2.2 Screenshot path: pixel measures, `unmeasured` for font family and weight.
- [x] 2.3 `reference canvas` subcommand; flags registered in `KNOWN_OPTIONS`.

## 3. Refine

- [x] 3.1 Round module: render, compare (look + drift), delta list, stop rules.
- [x] 3.2 `reference refine` subcommand; rounds recorded in the review record.

## 4. Records and tests

- [x] 4.1 `reference-spec.md`, `SKILL.md`, `package-resources.json`.
- [x] 4.2 `tests/reference-taste-canvas.test.cjs` registered in `scripts/test-manifest.json`.
- [x] 4.3 CHANGELOG.

## 5. QA

- [ ] 5.1 Focused tests, then `npm test` and `npm run specs:check`.
