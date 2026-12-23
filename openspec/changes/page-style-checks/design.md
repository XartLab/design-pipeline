# Design

All five read computed style and geometry only and do not change the page.

- `audit.primary-count`: `declare.primaryZones` = `[{ zone, primary }]` (selectors). Fails a zone
  whose visible `primary` matches count 0 or more than 1 in the zone; a selector matching nothing fails.
- `audit.neutral-gray`: `declare.neutralSurfaces` = `[{ selector, maxChroma }]`. Reads each
  background and border colour with culori-free arithmetic (OKLCH chroma computed in the check) and
  fails a surface whose chroma exceeds `maxChroma` (supplied by the probe; no default).
- `audit.text-wrap`: `declare.wrapText` = `[{ selector, expect }]` with expect `balance` or `pretty`;
  fails an element whose computed `text-wrap` differs.
- `audit.last-line`: `declare.headings` = `[{ selector, minLastLineChars }]`; measures the last
  rendered line with a `Range` and fails when it holds fewer characters than the minimum
  (the probe supplies the number; the note's "single orphan" means 1).
- `audit.touch-hover`: `declare.touch` = `[{ selector }]`; fails an element whose `:hover` rule is not
  inside `@media (hover: hover)` (read from the stylesheets) or whose
  `-webkit-tap-highlight-color` is not transparent when the probe says `expectTapHighlight: "none"`.

Each: no declaration -> `not-declared`; selector with no match -> fail; transform -> `indeterminate`
only where geometry is read (last-line). Tests: a passing page, a violating page, no-match,
not-declared, one test per failure message, and the page's HTML unchanged after the reading.
Mutants of each check must make a test fail (disable the count, the chroma compare, the line-length
read, the media-query lookup).
