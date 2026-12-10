# Design

## Sources

- Notch: 2026-12-10, https://x.com/diegohaz/status/2130820943236730979 (video, frame by frame):
  `r = check/2 + gap`, `c = r·√2`, `border-shape: polygon(round r, 0 c, c 2c, 2c c, c 0, …)`.
  2026-02-06, https://x.com/diegohaz/status/2019751466169229542 (image): `corner-shape: scoop` with
  radius `r + gap` for a check centred on the corner, and a `border-shape: shape()` form with a
  shoulder of `0.2r`.
- Press: 2025-09-08, https://x.com/diegohaz/status/2097278674626031885: `scale: calc(100% - 1px)`.
- Keycap: CodePen "A keyboard key in pure CSS", codepen.io/diegohaz/pen/EamrLez (read from the
  pen's CSS panel, 2026-12-10): `--light: clamp(0, (l - 0.65) * 100, 1)`, lip `l - 0.08 - 0.09 *
  light`, dish `l + 0.08 - 0.03 * light`, both `c h` kept; text `contrast-color(var(--face))`,
  fallback `oklch(from var(--face) calc(1 - var(--light)) 0 0)`; `border-bottom: max(1px, 0.2em)`;
  `border-radius: 0.27em 0.27em 0.4em 0.4em`.

## Oracles

- Notch: the test rounds the source's polygon the way CSS Shapes does (a circle tangent to both
  edges, its radius cut to `tan(angle/2)` times half the shorter edge; csswg-drafts #9843 and the WPT
  `polygon-function-rounding-clamp`). With `c = r√2` the inner vertices keep the full radius, their
  centres coincide with the check, and every tangent point meets its neighbour's at an edge's middle.
- Keycap text: an sRGB colour is converted to OKLCH in the test with Ottosson's forward matrices
  (the module goes the other way), and the expected text is WCAG 2 computed straight from sRGB,
  the pen's six faces included. Near-ties (contrasts within 0.05) are skipped, since `contrast-color()`
  is UA-defined there.

## Decisions

- Press: the fixed 0.95–0.98 range becomes 1px in per axis; for a 20–50px control that is the same
  range, for a wider one less. Gated by reduced motion as before.
- Keycap: the pen's fallback turns black between l 0.65 and 0.66, WCAG at about 0.57 for a grey, so
  the fallback gives white text under 4.5:1 between them. The reference says to use the computed text
  where `contrast-color()` is missing.

## Result classes

Property: the three functions. Measured: none. Visual: not verified.
