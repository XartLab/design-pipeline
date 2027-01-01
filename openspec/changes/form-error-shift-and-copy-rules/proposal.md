## Why

Pressing a submit button first takes focus from the field being edited. A form that checks the field
at that moment and inserts an error line pushes the button away between press and release, and the
click is lost. `audit.layout-shift` measures the cold load and, by design, ignores movement within
500 ms of input, so nothing measures this (#588). Three guides also miss or contradict rules worth
having: a busy button is told to use native `disabled`, which drops keyboard focus; the difference
between delete, remove and archive, short Chinese labels and `text-autospace` are not written down.

## What Changes

- The `verify interaction` audit probe accepts an optional `formErrors` field (`{}` or
  `{ "settleMs": 300 }`), reporting `audit.form-error-shift` in the existing finding shape, outside
  the audit's fixed check list. Native completion requires its coverage when it is declared.
- `interface-defaults.md` gains the reserved error line and replaces native `disabled` on busy
  buttons with `aria-disabled`; `plain-language.md` gains the verb table and Chinese label rules;
  `cjk-typography.md` gains `text-autospace`. Each names its source, thecuvii/skills (MIT).

No gate, state, schema or command is added. thecuvii/skills is not vendored: its rules overlap ours,
and a second copy would leave two answers to one question. Its advice to drop dividers between list
rows is left out because it does not suit dense tables.

## Capabilities

### Modified Capabilities

- `design-pipeline`: the interaction audit measures submit buttons moved by field errors.

## Impact

- `skill/scripts/interaction/form-errors.cjs` and its wiring in the interaction audit, capture and
  core modules; five guides; notices; tests.
