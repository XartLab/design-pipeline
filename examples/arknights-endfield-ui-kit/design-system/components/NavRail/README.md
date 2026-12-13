# NavRail

The page navigation on the shared left line; the current item is an accent block that bleeds to the left edge of the screen and ends in a 12px tip.

## Provide

A list of pages: code (`K-01` … ), Chinese name, href, and which one is current (`aria-current="page"`). Built by `navRail(current)` in `build/parts.cjs`.

## When to use

Every page of the product, in the left column (`nav-w`). On the task page the same rail lists task categories with counts instead of codes.

## States

- Rest: `ink-muted` text, code in `ink-dim`.
- Hover: `panel-raised` fill, `ink` text.
- Current: `accent` fill, `on-accent` text, the tip in `accent`; wipes in from the left over `dur-bleed` when the current item changes.
- Current hover: `accent-strong`.
- Focus: 2px `focus-ring`, offset 2px.
- Under 760px: wraps into rows under the brand, no tip, no codes.

## Don'ts

- Never two accent blocks; the current item is the only accent fill in the left column.
- Never clip the block with `clip-path` (it would cut the focus ring); the tip is a border triangle.
- Never move the left line: labels start at `--edge`.
