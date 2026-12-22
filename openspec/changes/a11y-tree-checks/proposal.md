# Proposal: accessibility tree checks

## Why

#534 asks for what a screen reader actually gets, read from the browser's accessibility tree. The
audit measured geometry and style, and `audit.feedback-entry` read one name; a button with no name,
a div that acts as a button, or a state that never reaches the tree passed every check.

## What changes

- Three optional audit checks in `verify interaction`: `audit.accessible-name` and `audit.role-match`
  (`declare.a11yTree`: `true` for the page or `{ "within": selector }`) and `audit.state-announced`
  (`declare.announce`).
- A driver module `interaction/a11y-tree.cjs` reads the tree with `Accessibility.getFullAXTree` and
  `Accessibility.getPartialAXTree`, the click listeners with `DOMDebugger.getEventListeners`, and the
  DOM facts the tree lacks (pointer cursor, tabindex, ARIA state attributes) in one page call.
- Fixtures, browser tests, `math-first-rules.md`, `ui-craft-sources.md`, `workflow-web.md`, CHANGELOG.

## Reused

The audit probe contract, declaration validators, the state application of `audit.state-room` and
`audit.skeleton-match` (one function, now awaiting its reader), the audit summary and coverage, and the
driver pattern of `audit.keyboard-walk`. No new gate, receipt schema, command or flag.

## Out of scope

What a screen reader says aloud (it differs between readers), the order the tree is read in beyond
the DOM order, elements inside iframes and shadow roots (open or closed), listeners attached to a parent for
delegation, and whether a name is a good one.
