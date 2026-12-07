# Tasks

## 1. Change records

- [x] 1.1 proposal.md, design.md and the `design-pipeline` spec delta.
- [x] 1.2 `npm exec -- openspec validate template-bank-screen-components --strict` and `npm run specs:check`.

## 2. Foundation

- [x] 2.1 `tools/template-bank/bank.cjs`: layout registry from `layouts*.cjs` and
  `templates/<id>/layout.cjs` (`collectLayouts`, duplicate id names both files); component keys
  validated at load (`validateComponentKeys`); free aspect in `parseSize`; `--state` presets in
  `resolveParams`; `Doc.seed`; `data-no-text` on text-free components; `listTemplates` kind,
  parts, states and `--kind`; pack summaries count layouts and components apart.
- [x] 2.2 `tools/template-bank/measure.cjs`: motion markup is `unsupported-geometry` with the
  parameter fix.
- [x] 2.3 `scripts/cli-core.cjs`: `template list --kind`, `template render --state`, help lines.
- [x] 2.4 `tools/template-bank/distill.cjs` compares drafts with layout templates only;
  `layout-kit.cjs` `partOptions`.
- [x] 2.5 `tools/template-bank/parts/`: `contours`, `grid`, `markers`, `arcs`, `halftone`, `rings`,
  `routes`, `haze`, `finish`, `light` (the ground shaded and lit again around each light, with uneven patches under the
  emitters); `finish` spreads a soft light around every line (diffusion).
- [x] 2.6 A `fixed:` part that names the filmed-screen look (glow, blur, scan lines, fringe,
  vignette, grain, dust) is a load error whose fix is `parts/finish.cjs` and a `finish` parameter.

- [x] 2.7 `parts/rings.cjs`: a pinhole camera (`fov`, 0 = orthographic; the optical axis runs
  through the middle of the box and what lies behind the lens is cut off); `depth` and `skew` put the
  rings on a bowl over the plane (the widest ring floats highest); `floor()` draws the plane grid on
  its own.

## 3. Pilots

- [x] 3.1 Palette roles for the pilots in `styles/arknights-endfield/style.json`.
- [x] 3.2 `texture.ef-contour-field` (`dark`, `signal`), `texture.ef-chart-ground` (`grid`,
  `clean`), `texture.ef-halftone-band` (`relief`), `hud.ef-locator-rings` (`flat`, `tilted`, `bare`; lays the
  chart ground, a floor grid or a haze underneath and lights it, with route arcs, links, a lens,
  ring depth and the finish):
  manifest, layout, template.svg, spec.md with measured and estimated numbers.
- [x] 3.3 Evidence: each state at 1920x1080 beside its source frame and one very different size,
  kept outside the repository.

## 4. Docs

- [x] 4.1 `references/template-bank.md`: Screen components section and the add-a-component
  contract; commands; per-pack counts replaced by `template list`.
- [x] 4.2 `SKILL.md` route row, `references/package-resources.json`, `CHANGELOG.md`.

## 5. Checks

- [x] 5.1 `tests/template-components.test.cjs` (registered in `scripts/test-manifest.json`).
- [x] 5.2 `tests/template-bank.test.cjs` counts layout templates; `tests/template-style-pack.test.cjs`
  counts unchanged.
- [x] 5.3 Every layout template's render hashed before and after: identical.
- [ ] 5.4 `npm test` (repository QA): not run in this change; run before merge.
