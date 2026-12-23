# Proposal: Haz's measured rules

## Why

#469 lists eight of Haz's rules that only a rendered page can show (H-04, H-10, H-14, H-15, H-18,
H-21, H-22, H-36), and `boxInsets` (H-06, H-08) had no measured counterpart. `verify interaction`
measured none of them.

## What changes

- Six optional audit checks in `skill/scripts/interaction-audit.cjs`: `audit.dead-zone`
  (`declare.hoverLists`), `audit.boundary-contrast` (`declare.boundaries`), `audit.focus-obscured`
  (`declare.scrollers`), `audit.label-proximity` (`declare.fieldGroups`), `audit.cursor`
  (`declare.cursors`) and `audit.even-inset` (`declare.evenBoxes`).
- Two inputs on existing checks: `thresholds.contrastMax` on `audit.text-contrast` (no default) and
  `"measure": "text"` on `declare.alignGroups` entries of `audit.layout-alignment`.
- `thresholds.contrastBoundary` (default 3, WCAG 1.4.11).
- `audit.control-gap` measures the visible boxes, not the hit areas, of a declared hover list's items.
- Fixtures, tests and references (`ui-craft-sources.md`, `workflow-web.md`, `math-first-rules.md`),
  problem matrix, Haz inventory, CHANGELOG.

## Reused

The audit probe contract, its list-declaration validator, the in-page colour, background and
geometry helpers, the summary and coverage. No new gate, receipt schema, CLI command or flag.

## Out of scope

H-14's hover-held disabled arrow; measuring the rendered notch, press and keycap (H-12, H-37, H-24).
