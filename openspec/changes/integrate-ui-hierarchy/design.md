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

## Forward test, 2026-12-14

Fresh Haiku agents reviewed blinded copies of the fixture: two with one planted defect, one the
baseline; each once with only the task and once following `walk`. One run per cell.

- Both arms found both planted defects. `walk` did not raise detection; it cost about twice the
  tool calls. What it added was a failing journey left in the probe file (one of two runs).
- Every agent judged the baseline defective, and was right: an invite produced no Pending row, a
  failed change was logged like a successful one, a partial failure reported only the failure, a
  second Apply resent what had succeeded, and the pressed filter looked unpressed. None of the
  first twelve tests covered these. The fixture was repaired and five defect variants added.
- All three `walk` runs tripped on the command text: `--fonts` was unstated and the journey
  rules sat in a 12,000-character section. One concluded the subcommand did not exist. The guide
  gained a short Journey probe section with an example, and `walk` reads that instead.
- A journey could not choose an option of a native select; `select` was added.

Reading: on a small page a capable model finds behavioural defects unaided. The command's value
is the assertion that stays, and the task card's Proof line, which is what the baseline failed.

## `rank` as one whole skill, 2026-12-14

Emil Kowalski's skills and Kubai's tips share a shape the first six commands here lacked: one job
with its non-scope named, a posture, hard rules, phases with completion criteria, a symptom to
cause to change table, a required report, a stop before changing the product, and something the
owner flips with their own hand. `rank` is rewritten to that shape in `references/task-rank.md`;
the command now reads that whole file instead of sections of `ui-structure.md`.

One blind run on an unseen invoices page (Haiku; bare, the old command, the new skill):

| | Bare | Old `rank` | New `rank` |
| --- | --- | --- | --- |
| One filled action per task state | two remain | yes | yes |
| Commit moved beside its rows, scope in the label | moved, no scope | both | scope only; a hard rule forbade the move |
| Statuses, title and labels quieted; amounts aligned | no | no | yes |
| Row controls | quiet | quiet | bold on every row (misread the table) |
| Task switcher, Current / Ranked, Squint | no | no | yes |
| Report | summary | cards and changes | 12 findings by severity, decisions, what stands |
| Time, tokens | 1 min, 76k | 2 min, 99k | 5.5 min, 147k |

The new shape produced what the old one could not (subtraction, per-state ranking, the switcher),
and lost on a rule I wrote: "nothing the person clicks may move" stopped it from putting the
commit beside its rows. That rule and "project tokens only" are replaced: start from what the
product has, add a missing variant to the shared component, and move the commit to its object
while keeping it still inside a state. The row-control signature now says which rows are quiet.
One run per cell on a grey wireframe page; a product-like page and a second run are still owed.

## Coverage

Where each requested ability lives. "Guide" is a section of `ui-structure.md`; commands in
backticks. Evidence is what exists in this change, not a claim that output improves.

| Ability or reference ([playbook.md](playbook.md)) | Held by | Evidence here |
| --- | --- | --- |
| Design judgement: defects apart from suggestions and gaps | Guide Render; `walk` | Twelve defect and four harmless fixture variants; forward test above |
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

A journey cannot read a field's current value, so "typed input survives a failure" is provable
only through an echo on the page; a `value` assertion is the next small addition. Journeys still run at one viewport; phone-width behaviour is covered by the audit and by review.
Generating structure candidates, automatic local adjustment, and the navigation, material and
film-like pacing ideas in [playbook.md](playbook.md) stay as guidance until a real project needs
them. Whether the guide improves output is an open question for the ablation runner.
