# Proposal: skeleton, keyboard walk and font bytes

## Why

#538 asks for three things the rendered page can show and the audit did not measure: a skeleton that
is not the size of the content it stands for (the content jumps when the data arrives), a page whose
controls cannot all be reached, seen or followed with the Tab key, and web fonts sent whole for a
page that renders a few dozen characters. A fourth, implicit state machines, is judgment.

## What changes

- Two optional audit checks in `verify interaction`: `audit.skeleton-match` (`declare.skeletons`) and
  `audit.keyboard-walk` (`declare.keyboard`).
- `verify shift` reports the transferred font bytes per width (each file, and the distinct characters
  rendered) and takes `--max-font-kb <n>`, which gates only when given.
- The `components` command gains one judged step for implicit state machines (the booleans that
  together encode one state, the impossible combinations, one explicit state instead); the `shift`
  command describes the font report.
- Fixtures, tests and references (`math-first-rules.md`, `ui-craft-sources.md`, `workflow-web.md`),
  CHANGELOG.

## Reused

The audit probe contract and its declaration validators, the state-room state application (one
function now serves both), the audit summary and coverage, the shift report and its option
forwarding. No new gate, receipt schema, CLI command or flag besides `--max-font-kb`.

## Out of scope

Reading order across columns (a two-column layout in DOM order reads as one out-of-order pair),
focus inside iframes and closed shadow roots, and the contrast of the focus ring (already
`audit.state-contrast`). Font bytes after the page has been still for 2 s are not counted.
