# Proposal: even box insets

## Why

A button with `padding: 8px 16px` and 16px text at line height 1.5 shows 14px above its label and
16px beside it: the line box adds half its leading above the caps. Icons centred with
`align-items: center` leave the first line once the text wraps, and icons of different sizes do not
line up. Haz (@diegohaz) gives the arithmetic in three posts and a CodePen (H-06 and H-08 of the
problem matrix, #469). `pillInsets` (#466) takes the inline padding as given; nothing computes it.

## What changes

- `skill/tools/room-model/room-model.cjs` gains `boxInsets({ py, lineHeight, capHeight, iconSize })`
  returning `{ px, gap, iconMarginBlock, iconMarginInline }`.
- Properties and mutants in `tests/room-model.test.cjs`, checked against the box laid out by hand
  and against `pillInsets` for a 1lh icon.
- `math-first-rules.md` section; a "Control insets" rule in `ui-craft-sources.md`, so generated
  controls use it; the problem matrix, the Haz inventory and the CHANGELOG.

## Reused

room-model, its mutant harness and the pixel generators of #470. No new gate, audit code, receipt
field, schema id, CLI command or flag.

## Out of scope

Measuring a rendered box (no audit reads cap heights yet; #469); an icon drawing that does not fill
its box; fonts whose caps are not centred in the line box.
