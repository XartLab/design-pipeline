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
  `routes`, `haze`, `finish`, `light` (the ground shaded towards black far off and lit again around each light);
  `finish` spreads a soft light around every line (diffusion) and applies a contrast curve.
- [x] 2.6 A `fixed:` part that names the filmed-screen look (glow, blur, scan lines, fringe,
  vignette, grain, dust) is a load error whose fix is `parts/finish.cjs` and a `finish` parameter.

- [x] 2.7 `tools/template-bank/camera.cjs`: a pinhole camera (`fov`, 0 = orthographic; the optical axis runs
  through the middle of the box and what lies behind the lens is cut off) with the line of sight
  through a screen point (`ray`); `parts/rings.cjs` draws through it, the rings stay concentric on
  one plane and `floor()` draws the plane grid on its own.
- [x] 2.8 `parts/terrain.cjs`: a seeded land under the camera (level low ground, creased massifs,
  an optional valley), sampled once as a `surface` that answers height, screen point and whether a
  ridge hides a point; `shade` lights it (a greyscale raster with stored bytes as the mask of the
  ground colour over the shadow colour) and `strata` draws its level lines. `parts/halftone.cjs`
  lays its dots on a surface and shrinks them as the ground rises (`follow`). `parts/finish.cjs`
  takes a depth of field (`focus`) and a `bleed` past the frame.
- [x] 2.9 Lettering faces: a `lettering` slot may name a `face` (`tools/template-bank/faces.cjs`):
  an open font set as outlines (`font-outline.cjs` reads WOFF/TrueType; the files live in
  `tools/template-bank/fonts/<family>/` with their OFL text) or seven-segment bars (`segments.cjs`).
  `bank.cjs` sets such a slot through the face, marks it `data-face`, and the check's
  `lettering-fallback` rule names the characters the face cannot draw. Slots without a face render as before.

## 3. Pilots

- [x] 3.1 Palette roles for the pilots in `styles/arknights-endfield/style.json`.
- [x] 3.2 `texture.ef-contour-field` (`dark`, `overlay`; under the finish), `texture.ef-chart-ground` (`grid`,
  `clean`), `texture.ef-halftone-band` (`relief`: dots laid on a lit relief seen through a long lens, with a depth of field; `flat`), `hud.ef-locator-rings` (`flat`, `tilted`, `bare`; lays the
  chart ground, a floor grid or a haze underneath and lights it, with route arcs, links, a lens
  and the finish):
  manifest, layout, template.svg, spec.md with measured and estimated numbers.
- [x] 3.3 Evidence: each state at 1920x1080 beside its source frame and one very different size,
  kept outside the repository.

- [x] 3.4 Type pilots: `type.ef-geometric-title` (`plain`, `slab`, `sticker`; Inter ExtraBold),
  `type.ef-segment-counter` (`slatted`, `bare`; segments behind louvre slats),
  `type.eva-condensed-caps` (`card`, `header`; Oswald Regular), `type.eva-segment-readout` (`lcd`,
  `emissive`), each with manifest, layout, template.svg and spec.md; the EVA two carry their own
  palette on the `crisis-command` style. The cap or digit height is a share of min(height, 9/16 width),
  so every parameter extreme passes the check at 360x1440, 360x360, 1440x360 and the listed sizes.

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
