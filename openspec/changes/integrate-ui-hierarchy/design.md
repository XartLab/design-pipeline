## Decisions

**Code proves behaviour; people judge prominence.** A check belongs in code when its answer does
not depend on taste: who was submitted, how many times, whether input survived, whether a control
can be reached, whether the page fits. Whether the right thing is prominent for a task has no
such answer, and the rule tried in PR #511 (primary heavier than secondary) fails on equal peers,
on a single action and on a screen that was already right. That judgement is written as a
procedure in `ui-structure.md` and stays with the agent's eyes and the owner.

**No second verifier.** The audit probe already measures horizontal overflow, viewport bounds,
target size, alignment, primary count, state contrast and room, reduced motion and long-content
behaviour at a desktop and a phone width. The journey probe already drives real input in one page
and asserts visible readouts step by step, which is exactly the state a dialog or an error lives
in. `verify ui` duplicated the first and could not do the second, so it is removed instead of
repaired. This departs from [claude-ops.md](claude-ops.md), which proposed fixing its four
defects in place; the eleven regression cases it lists are kept and met through the existing
probes.

**Two additions to journeys, nothing else.** `type` enters text with real keystrokes so an invite
can be driven. `reachable` hit-tests the centre of an element after scrolling it into view and
restores every scroll position, so a covered retry button or an unreachable last column is a
finding. Observation changes neither focus nor scroll.

**Behavioural readouts are product UI.** The fixture shows a result line and a recent-activity
list that say what was submitted and to whom. A person needs them, and they let a journey catch a
repeat submit with a plain text assertion. No request-counting assertion is added.

**Counterexamples run both ways.** Each defect variant changes one thing and must fail at a named
step or audit check. Each harmless variant (theme swap, equal view toggles, single action,
relabel) must still pass, which is the evidence against false positives.

## Coverage

Where each requested ability lives. "Guide" is a section of `ui-structure.md`; commands in
backticks. Evidence is what exists in this change, not a claim that output improves.

| Ability or reference ([playbook.md](playbook.md)) | Held by | Evidence here |
| --- | --- | --- |
| Design judgement: defects apart from suggestions and gaps | Guide Render; `walk` | Seven defect and four harmless fixture variants |
| Task awareness: one screen, three tasks | Guide Task, Hierarchy; `rank` | Three journeys on the members fixture |
| Structure (10-25 upload queue) | Guide Structure; `structure`, `prototype` | Text only; no fixture yet |
| Hierarchy auto-adjust (10-30) | Guide Adjust; `tune`, `lever` | Text only; the loop is run by the agent |
| Share micro-interaction (10-23) | Guide Feedback and motion; `walk`, `interrupt`, `motion` | Existing interrupt and motion checks; no share fixture |
| Complex form and table to phone (12-02) | Guide Narrow screens; `reflow`, `mobile` | `reachable` in a contained scroll region |
| Visual precision (11-14) | `craft`, `foundations`, `measure` | Existing audit checks |
| Component guide (11-23) | Guide Choosing a control; `components`, `pick-library` | Text only |
| Dynamic navigation (11-02) | Guide Contextual actions; `rank`, `walk` | Bulk journey on the fixture |
| Liquid Glass (11-07), cinematic UI (11-18) | Guide Material and pacing; `surfaces`, `apple`, `choreograph`, `quiet` | Text only |
| Reverse-deriving a reference | Guide Reading a reference; `decode`, `borrow` | Text only |

The eleven regression inputs in [claude-ops.md](claude-ops.md): equal toggles, single action,
relabel and theme swap are the harmless variants; covered target and contained scroll are
`reachable`; dialog-only state is a journey step; narrow overflow and clipped roles are audit
checks; missing browser, fonts or motion evidence stay unverified under the existing rules;
changed inputs reopen the interaction gate as before; projects without a product screen run
nothing new. "Primary one RGB step from secondary" has no check by design: it is a suggestion.

## Not done here

Journeys still run at one viewport; phone-width behaviour is covered by the audit and by review.
Generating structure candidates, automatic local adjustment, and the navigation, material and
film-like pacing ideas in [playbook.md](playbook.md) stay as guidance until a real project needs
them. Whether the guide improves output is an open question for the ablation runner.
