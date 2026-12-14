## Why

Product screens were reviewed without asking what the person is there to do, so the same advice
(make the main button heavier) came back for every task (#510). The first attempt (PR #511) added
a second verifier, `verify ui` with `ui-layout.json`, that ranked elements by font size and
weight, confirmed its own trial edits with the same rule, measured a fresh page that could not
reach dialogs or error states, and repeated overflow, target-size and state checks the audit
probe already performs.

## What Changes

- Remove `verify ui`, `ui-layout.json`, `capture-hierarchy.cjs` and `ui-layout.cjs` before they
  ship. Prominence is judged from a task card on the real render; it is not scored by code.
- Rewrite `skill/references/ui-structure.md` around the task card, reading a reference, structure
  candidates, the emphasis order, control choice, narrow screens, contextual actions, the adjust
  loop, material and pacing, the three kinds of observation and one-variable comparisons.
- Reach the guide through six one-job commands in the existing catalog, each reading only the
  section it needs: `rank` (task card, hierarchy, control choice), `structure` (candidates for
  one task), `decode` (a reference's decisions), `reflow` (tables and long forms on a phone),
  `walk` (prove each task on the built screen) and `tune` (adjust one cause at a time, or leave
  it). The guide opens with a situation-to-command map.
- Extend the existing journey probe with `type` and `select` inputs and a `reachable` assertion,
  so typed input, a chosen option and covered or unreachable controls are provable in the state
  a journey reached.
- Add a members-page fixture with three task journeys, twelve defect variants that must fail and
  four harmless variants that must still pass.

## Capabilities

### Modified Capabilities

- design-pipeline: interaction journeys accept typed text and reachability assertions.

## Impact

`interaction-core.cjs`, `interaction-capture-core.cjs`, `stages.md`, the screen UI guide and its
three pointers, and tests. No new gate, receipt or declaration file. Projects without product
screens are unaffected. Input and review notes: [claude-ops.md](claude-ops.md),
[handoff.md](handoff.md), [playbook.md](playbook.md).
