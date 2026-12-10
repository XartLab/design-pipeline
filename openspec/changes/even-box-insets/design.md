# Design

## Sources

- 2026-01-17, https://x.com/diegohaz/status/2012202785551327265 (image): "--py: 0.875em (the only
  thing you set)", "--px: calc(var(--py)+(1lh-1cap)/2)", "padding: var(--py) var(--px)", icon
  "size: 1lh", "margin-right: calc(var(--py)-var(--px))".
- CodePen "CSS 🤝🏽 Math" (codepen.io/diegohaz/pen/yyJMYEV): the same, with `gap: var(--px)` and
  `margin-inline: calc(var(--py) - var(--px))` on a 1lh icon.
- 2026-11-23, https://x.com/diegohaz/status/2124543392705364262 (video, frame by frame): 16px at
  1.5 with `padding: 8px 16px` measures 14 ≠ 16; with the formula 28 = 28 at 32px; the 1lh icon is
  8 from the top, the end and the text; text only, text with icon and icon only.
- 2026-11-25, https://x.com/diegohaz/status/2125355755851153836 (video, frame by frame):
  `align-items: start`; `margin-block: calc((1lh - var(--size)) / 2)`; `margin-inline:
  calc((1cap - var(--size)) / 2)`; "Same space on each side", "Centered at each size".

The 1lh rule of the first three is the general rule of the fourth at `iconSize = lineHeight`:
`(1cap - 1lh) / 2 = py - px`.

## Model

The source's: the caps sit in the middle of the line box, so the visible space above one line of
text is `py + (lineHeight - capHeight) / 2`. The tests lay the box out by hand from that model:
text start, icon box, icon-to-text distance, centres and the width of an icon-only box. With the
derived `px`, `pillInsets` gives the same icon edge and gap, which the tests check.

## Tests

Properties: even space around one line of text; the same space above, before and after an icon;
one centre for icons of any size, on the first line; a square icon-only box; a 1lh icon at `py` on
three sides, equal to `pillInsets`; the domain. Mutants: `px = py`, `px` with the whole leading, the
icon centred on the caps, a line-high inline slot, no inline margin, its sign flipped, `gap = py`, a
cap above the line and an icon of no size accepted; each is rejected.

## Result classes

Property: the function. Measured: none yet. Visual: not verified.
