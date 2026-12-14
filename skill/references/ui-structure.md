# Screen UI: task, structure and hierarchy

Use this for product screens: forms, tables, panels, dialogs, settings. A screen has no single
correct hierarchy. What should be loud depends on what the person is there to do, so the same
members page is ranked differently for inviting someone, changing roles in bulk and recovering
from a failed change. Decide from the task, check behaviour with the existing probes, and judge
the look with your eyes on a real render.

| Question | Who answers | With what |
| --- | --- | --- |
| Did the right thing happen to the right object, once? | The journey probe | Visible readouts asserted after real input (`stages.md`, journey) |
| Does it fit, reach, align, keep its states? | The audit probe | Declared checks at a desktop and a phone width (`workflow-web.md#probe`) |
| Is the right thing prominent for this task? | You, then the owner | Same-state screenshots, the task card below |

Code never scores prominence. A rule such as "the primary button is heavier than the secondary"
fails on equal peers, on a single action and on a quiet page that was already right, and a tool
that sets such a rule and then meets it has proved nothing.

## Map

One job per command; each reads only the section it names. Start from the situation.

| Situation | Command | Section here | Also uses |
| --- | --- | --- | --- |
| "What should stand out on this screen?" | `rank` | Task, Hierarchy | `foundations`, `type`, `color` |
| "Is there a better way to organise this task?" | `structure` | Structure | `prototype`, `directions` |
| "Why does this reference work?" | `decode` | Reading a reference | `borrow`, `words` |
| "Which control: select, radio, combobox, table?" | `rank` | Choosing a control | `components`, `pick-library` |
| "This table or long form has to work on a phone" | `reflow` | Narrow screens | `mobile`, `touch`, `break` |
| "Actions should follow what is selected" | `rank`, `walk` | Contextual actions | `forms` |
| "Did the right thing happen to the right object?" | `walk` | Render | `measure`, `break` |
| "Nudge it until it reads right, or leave it" | `tune` | Adjust | `lever`, `prototype` |
| "The button feels off" | `walk` | Feedback and motion | `motion`, `interrupt`, `polish`, `toast` |
| "Glass, depth, a cinematic entrance" | `tune` | Material and pacing | `surfaces`, `apple`, `choreograph`, `quiet` |
| "Is it precise?" (baselines, optical centre, rhythm) | `craft` | Hierarchy | `foundations`, `measure` |

## Task

Before structure or styling, write one card per task the screen serves. Four lines each:

- **Object**: what the action will apply to, and how the person tells it from its neighbours.
- **Check**: what they must be able to read before committing (scope, role, amount, consequence).
- **Act**: the one control that commits, and what stays available beside it.
- **Proof**: what the screen shows afterwards that says what happened and to whom, for every
  outcome. A partial failure states both halves ("Changed 1 · 1 failed: Morgan Lee"), a failed
  item is recorded as failed, and a new object appears where the person will look for it (an
  invite becomes a Pending row).

Members page, same data, three cards:

| Task | Object | Check | Act | Proof |
| --- | --- | --- | --- | --- |
| Invite one person | The address being typed | The role they will get | Invite | "Invited ada@… as Editor", a Pending row |
| Change roles in bulk | The selected rows and their count | Target role; what a filter has hidden | Apply to N | Rows show the new role; read-only rows unchanged |
| Recover a partial failure | The one member that failed | The reason; that the rest succeeded | Retry that one | Failure clears; nothing sent twice |

The card is the hierarchy brief: Object and Check must be readable without hunting, Act gets the
emphasis, everything else recedes. When the task changes, the ranking changes: row controls are
quiet while inviting and become the subject while editing roles. If a tool or a review gives the
same advice for two different cards, it has not read the task.

Data that makes the card honest belongs in the fixture: two people with the same name, one very
long address, a pending invite, a read-only member. Identity must survive all four.

## Reading a reference

When a reference screen feels right, recover its decisions before borrowing its look. Three
passes on the screenshot:

1. **Squint.** Blur it or step back. Write down the first three things still visible, in order.
   That is its hierarchy; count how few levels it uses.
2. **Remove.** For each emphasised element ask what breaks if it drops one level. What does not
   break was decoration, and the reference probably spent its emphasis elsewhere on purpose.
3. **Name the task.** Fill a task card for the reference. The grouping, the single accent and
   the quiet parts usually fall out of that card.

Carry over the decisions: what is grouped, what is one level, where the one accent goes, what is
plain text. Express them with this project's tokens and components (`DESIGN.md`, the component
inventory). Copying sizes and colours from a reference built for another task imports its
ranking along with its look.

## Structure

For an open layout, hold the task, the data, the permissions and the submit rules fixed, and give
each candidate a different organising principle: act in the row, review exceptions first, select
then act in bulk. Use the existing direction preview (`direction-preview.md`); show the same task
completed in each.

- Renaming a button or changing colours is the same candidate. Count candidates by what the
  person does and in what order.
- Drop first any candidate that can do the wrong thing: wrong object, action beyond permission,
  a repeat submit, lost input, a needed control that cannot be reached. A good screenshot does
  not buy that back.
- Then compare recovery, then steps and reading load, then the cost of building it from existing
  components. Frequent and undoable favours acting in the row; costly favours review first; one
  action over many objects favours selection.
- Step counts are a stand-in. Without people trying it, state the comparison as a prediction.
- A fixed flow or a replica keeps its structure. Say so and move on.

## Hierarchy

Emphasis is a budget and quiet is the default. Spend it in this order, stopping as soon as the
card reads correctly, because each later step is louder and harder to keep consistent:

1. **Grouping**: put Object, Check and Act together; separate what belongs to another task.
2. **Alignment**: one starting edge per group; numbers and statuses on their own column.
3. **Spacing**: more space between groups than inside them, from the spacing scale.
4. **Component variant**: one filled action per task region; the rest outline, ghost or text.
5. **Type**: weight before size. Identity in the stronger weight, metadata in the muted colour
   at the same size. Three text levels are usually enough for a working screen.

What restraint looks like in practice:

- One accent, spent on the current task's Act. If two things carry it, one of them is wrong or
  they are peers, and peers get no accent.
- Equal options stay equal: view toggles, filters and tabs share one weight. A screen with one
  action needs no secondary invented beside it.
- Status is a word first ("Pending", "Failed"), colour second. Remove the colour and check that
  nothing is lost.
- Repeated row controls are the quietest thing in the row until the row is the task.
- Long values keep their distinguishing part visible. An address cut after twelve characters
  makes two colleagues identical; keep the local part and let the domain shorten, or wrap.
- A selection states its scope where the action is: "Apply to 3", and "1 hidden by filter" when
  that is true.
- Errors sit by the thing that failed and keep what was typed.

"Leave it as it is" is a result. If the card already reads correctly at both widths, record the
render you looked at and why it stands. Do not add weight, colour or motion to show work.

## Choosing a control

Pick the control from four facts about the choice, then look for it in the project's inventory
before anything external (`components`, `pick-library`).

| Fact | Points to |
| --- | --- |
| One of 2 to 5, all worth seeing | Radio group or segmented control |
| One of many | Select; a combobox with search past about 15 options |
| Several of a few | Checkboxes; chips when the chosen set must stay visible |
| Several of many | Multi-select combobox with the chosen set shown and removable |
| On or off, applied at once | Switch. If it waits for Save it is a checkbox |
| A wrong pick is costly or hard to undo | Show the consequence beside the control; never preselect the risky option |

Say which options were dropped and why, which states the chosen component lacks (empty, loading,
error, disabled, long label), and what it costs to adapt.

## Narrow screens

A wide table or form does not shrink; it is re-ranked for the phone. Decide from how the rows are
used, per task:

- **Compared across rows** (prices, statuses, dates): keep those columns as columns and let the
  table scroll sideways inside its own region, first column pinned, with a visible cue that more
  follows. Page-level sideways scroll is a defect; a contained one that keyboard and touch can
  travel to the last column is a choice.
- **Handled one at a time** (approve, edit, retry): one card per row. Identity first, the field
  the task checks second, the action last. Keep every column's label on the card; a value without
  its label is lost data.
- **Rarely needed**: move to a detail view opened from the row. Hiding a field the task's Check
  line needs, to make the overflow go away, trades a layout defect for a behaviour defect.

Whatever the shape, these survive: column names, sort and filter, the selection and its count,
row actions, and the scope label on a bulk action. Sample at the phone and desktop widths and on
both sides of each width where the layout switches shape. Long forms: one column, labels above,
the commit control reachable without scrolling back, sections that can be left and resumed.

## Contextual actions

Actions that depend on selection have three states, and each needs an answer: nothing selected
(what is the entry point, and is it stable?), one selected, several selected (count and scope
shown where the action is). Put what depends on an object near the object; keep global entries
where they were.

- Nothing moves under the pointer between hover and click. A bar that appears may push content
  only if the thing being clicked stays put; otherwise reserve its room.
- Clearing the selection, Escape and finishing the action all return to the first state, with
  focus back on something sensible (the row, or the control that opened the bar).
- An action the person may not perform on part of the selection says so before the click:
  "Apply to 2 of 3 · 1 read-only".
- Walk it with a journey: select, filter, act, clear; assert count, scope and focus at each step.

## Adjust

When the render misses its card, try the smallest local change in a throwaway copy, and write the
change back only if it earns it. This is a loop with an exit, including the exit "leave it".

1. **Name one observation** against the card, with state and width: "at 390 the two Alex Kim rows
   cannot be told apart". No observation, no adjustment.
2. **Keep the baseline**: capture the untouched render at every state and width that shares the
   element.
3. **Try one cause**, in the Hierarchy order, using only existing tokens and variants. Work in a
   copy or a disposable page; the source is untouched until step 5. For a value that has to be
   found by eye, expose it with `lever` instead of guessing.
4. **Recapture under the same conditions**: data, state, theme, width, fonts loaded, motion
   preference. Compare against the baseline.
5. **Decide by something the change did not define.** Keep it only if the observation is gone
   and nothing regressed in any sharing state at either width. Otherwise discard it and record
   what was tried and why it failed. A replica keeps its reference; record the discrepancy
   instead of adjusting.
6. **Stop** when the card reads correctly, when the next step would change structure (back to
   Structure), or when it needs the owner's taste (show before and after and ask).

Off limits in this loop: defaults, permissions, submit conditions, keyboard order, copy meaning.

## Material and pacing

Blur, translucency, depth and staged entrances are allowed one job: showing which layer is in
front, or where attention should go next. Check them last, after the task works plain.

- **Material**: try it over a light, a dark and a busy background, and with the blur
  unsupported. Text, focus rings and disabled states must hold in all four; when they do not,
  use the solid surface token. See `surfaces` and `apple`.
- **Pacing**: split the flow into arrive, orient, act, confirm, and write what the person needs
  to see at each moment. Motion may lead the eye from one to the next; it may not delay the act.
  Repeated use must not wait for a transition to finish. See `choreograph` and `quiet`.
- **The off test**: with decoration and animation off, the same task completes in the same
  number of steps and every state is still told apart.

## Render

Look at the built screen with the fixture data, in each task's state, at the phone and desktop
widths, and at any width where the layout reflows. Reach a state through real input; a dialog or
an error is never judged from the first screen.

Sort every observation into one of three kinds, and keep them apart in `qa.md`:

- **Defect**: provable against the card. Wrong object, scope that differs from its label,
  resubmission, lost input, unreachable or covered control, overflow, a state that cannot be told
  apart without colour, a failure recorded as if it had worked, a result that names only half of
  what happened, a toggle that looks the same on and off, a new object that appears nowhere. Add or extend a journey assertion or declare the audit check so it stays
  caught, then fix it.
- **Suggestion**: a judgement about prominence, rhythm or density. Show before and after at the
  same state and width; the owner decides.
- **Unverified**: no browser, fonts not loaded, a state you could not reach, missing motion
  evidence. Name it. It is neither a pass nor a failure.

To change something, follow [Adjust](#adjust).

One-variable comparisons expose a shallow review. Same page, different task: the ranking should
move. Same task, different theme: behaviour and ranking should hold. Same structure, new label:
still one candidate. Longer address: still the same person.

## Journey probe

A journey is how a task card becomes a check that stays. It lives in the page's probe file
beside the audit probe and is run with `designer-pipeline verify interaction --probe <file>`.

Get the file: `designer-pipeline verify interaction --page index.html --fonts "<family,...>"`
writes `interaction.index.json` next to the page with one audit probe (1280 and 390 wide) and
runs it. `--fonts` is required unless `DESIGN.md` has fontFamily tokens; pass the families the
page really uses. If the browser driver is not found, add `--puppeteer-module <path>` and
`--chrome <exe>`. Then add journeys to `probes` and rerun with `--probe interaction.index.json`.

```json
{
  "id": "bulk-role-change",
  "target": "#access",
  "steps": [
    { "id": "name-it", "input": { "kind": "type", "selector": "#note", "text": "Q3 access review" },
      "assertions": [{ "selector": "#note", "kind": "focused", "equals": true }] },
    { "id": "pick-one", "input": { "kind": "click", "selector": "#pick-ada" },
      "assertions": [{ "selector": "#selected-count", "kind": "text", "equals": "1 selected" }] },
    { "id": "choose-role", "input": { "kind": "select", "selector": "#bulk-role", "value": "Viewer" },
      "assertions": [{ "selector": "#target-role", "kind": "text", "equals": "Viewer" }] },
    { "id": "apply", "input": { "kind": "click", "selector": "#apply" }, "timeoutMs": 300,
      "assertions": [
        { "selector": "#status", "kind": "text", "equals": "Changed 1 member to Viewer" },
        { "selector": "#retry", "kind": "reachable", "equals": false }
      ] }
  ]
}
```

- `target` is one wrapper that stays in the page for the whole journey. Every selector you click,
  type into or assert must match exactly one element inside it, the result line included.
- Inputs are real: `click`, `key` (Escape, Enter, ArrowDown, ArrowUp, Tab), `type` (text into a
  field), `select` (an option of a native `<select>` by value). Every step needs at least one
  assertion; a step may have no input and only assert. `timeoutMs` is how long to wait before observing (default 1,000, up to 5,000).
- Assertions compare literals: `text` (trimmed), `attribute` (with `name`), `visible`,
  `focused`, `reachable` (visible and not covered at its centre once scrolled into view).
  `text` is the whole trimmed text of the element, so point it at the one readout, not at a
  container or a `<select>`. There is no "does not contain" and no reading of a field's typed
  value: assert the exact line that should be there, and for a field let the page echo it (a
  summary line, the row it produced).
- Assert what the card's Proof line promises, in the words the screen shows: who, how many, and
  both halves of a partial result. Then assert what must not have changed: the read-only row,
  the unselected row, the typed value after a failure.
- One journey per task. Change one thing mid-task that the label must keep up with: a filter
  after selecting, a second press, a retry after a failure. That is where scope goes wrong.
- A step that fails names its step, selector, expected and actual. Fix the page. Change the
  assertion only when the card was wrong.
- At most 16 steps and 16 assertions per step. Full contract: `stages.md`, Stage 4.

## Feedback and motion

Name what the control does before judging its motion: opening a share menu is not sharing. Walk
the lifecycle with the journey probe and `verify interrupt`: press and release, press and leave,
slow response, repeat press, failure and retry, with keyboard and touch as well as the pointer.
One intent sends one request. With reduced motion, the progress and the result still show. Turn
material and transitions off and run the task once more; if it no longer completes, they were
carrying meaning they should not. Use the project's motion tokens and its motion receipt.

## Record

In the change `design.md`, one task card per task and the hierarchy decisions that follow from
it, in project component and token names. In `qa.md`, per observation: kind, state and width,
evidence paths before and after, what changed or why it stands. A structure change goes back
through the direction decision. Behaviour results never stand in for visual acceptance.
