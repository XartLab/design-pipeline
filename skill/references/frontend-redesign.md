# Frontend Redesign

For existing interfaces and UI deliverables, reuse [stages](stages.md), native tasks and existing
evidence contracts. A `quick` request stays one bounded fix with its affected-state check; a wider
redesign starts with a representative sample. This is not an approval gate for every edit.

## Establish the change

Read the conversation, brief and actual interface; carry forward the user's direction, density,
scope and rejected results. Ask only unknown high-impact decisions: the primary journey, redesign
depth, target surfaces or an open direction. Do not repeat known style questions. State routine
assumptions and continue within the authorized scope.

Distinguish the intended depth in the brief:

- **Refinement:** improve type, spacing, contrast and states within the existing structure.
- **Layout change:** reorganize navigation, panels and hierarchy while retaining the user journey.
- **Interaction redesign:** change journeys, controls or states; name outcomes and migration constraints.

Turn style words into decisions about task prominence, navigation hierarchy, real-content density
and narrow-panel behavior. Reuse components, tokens and runtime. A replacement chart library still
needs working selection/filter/reset/error journeys; renderer replacement is not the outcome.

Inventory affected routes and shared-component consumers in the brief or `tasks.md`: route/panel,
action, relevant states, defect, priority and intended improvement. Include split-pane/modal combinations.
For example: navigation × keyboard/narrow/reload → reachable destinations and restored selection;
details × empty/long/expand → readable content; plot × rapid filtering/error → current results and recovery.

Handle unusable controls, wrong results and state loss first; then hierarchy/readability defects,
then polish. Do not replace the inventory with a count of pages opened. Keep missing data and
unverified routes visible instead of silently reducing scope.

## Freeze a comparable baseline

For a new interface, record that no incumbent baseline exists and use real content/reference
fixtures and the first reviewed sample; do not invent a baseline or claim before/after improvement.
The existing-page captures below apply to surfaces that already exist.

Before editing, save the real page's affected states: application/source version, URL/route,
dataset/fixture, selected item, filters, theme, language, viewport, zoom and scroll. Capture a normal
operating viewport and relevant narrow viewport with action/result notes in change-local evidence.
Follow the project's privacy rules.

Compare the same dataset, content, state and viewports, with enough content to judge task hierarchy.
A shorter dataset, closed details or wider viewport can hide defects; record unavoidable differences
and limit the claim. Preserve baseline and reviewed versions during repair.

## Build one representative sample

Choose a real page containing the shared navigation, dense/long content and an important interaction.
Implement the smallest coherent slice that makes the intended improvement visible. Compare before
and after side by side under the frozen conditions, inspect the pixels and exercise the action.
Name the observed changes and regressions, not merely the CSS edited or files delivered.

Follow [direction-preview](direction-preview.md). Inherited/user-specified single directions use its
supported waiver. That selects the direction; it does not accept the implementation sample.

For wider redesign, use Stage 4's existing `design-plan.v1` native tasks. Split the sample into
observable properties, set `visual.review: true` on its first meaningful visual sample, and make
propagation tasks depend on the reviewed sample. This phase excerpt uses existing fields:

```json
{
  "id": "sample-navigation",
  "depends_on": [],
  "inputs": ["brief.md", "evidence/sample-v1.interaction.json"],
  "outputs": ["evidence/sample-v1.html", "evidence/sample-v1-desktop.png", "evidence/sample-v1-narrow.png"],
  "gates": [],
  "goal": "Make primary destinations readable and secondary destinations reachable at both baseline widths; retain the selected view and item.",
  "visual": {
    "target": "workspace-navigation",
    "property": "navigation-hierarchy",
    "references": ["evidence/before-desktop.png", "evidence/before-narrow.png"],
    "scope": ["src/workspace.html", "src/workspace.css"],
    "guides": ["guides/frontend-redesign.md"],
    "checks": ["evidence/sample-v1-check.json"],
    "verification": [{"kind": "interaction", "probe": "evidence/sample-v1.interaction.json", "target": "evidence/sample-v1.html", "check": "evidence/sample-v1-check.json"}],
    "review": true
  }
}
```

Adapt literal source paths to the project. Prepare the actual baseline files and a readable,
versioned guide snapshot at the declared change-contained paths. Add this phase to the existing
plan shape returned by `next`; this excerpt is not a standalone plan or a new template schema.
A later navigation propagation phase uses `depends_on: ["sample-navigation"]`. Each task's output
and check files are separate immutable evidence, not links to mutable application source.
The supported native completion slice opens that exact local HTML snapshot. Its probe URL is
`sample-v1.html`, relative to the probe file; preserve its local runtime resources in the bound
inputs/outputs or inline them in the snapshot. Other verifier kinds and remote targets remain
blocked. The interaction measurement does not certify screenshot fidelity or a complete journey.

Run `next --change-root <change> --plan <tasks-plan>` before editing in an owned Git window;
retries retain its original scope and baseline. Complete only its current task with
`decide ... --verdict complete --artifact sample-navigation-completion.json`: the harness runs the
declared browser check and generates artifact.v1 metadata bound to current inputs/outputs. Inspect the
returned review output. Show the actual comparison and obtain the owner's scoped reply before
`decide ... --verdict accept --artifact <same-metadata.json>`. Silence, an existing style preference,
a screenshot path or a technical pass does not grant acceptance. A pending review blocks dependent
tasks, not unrelated useful work.

On rejection, use the existing `--verdict reject --answer <concrete-feedback>`; reopening a completed
sample also supplies its stored metadata. Preserve the rejected version and repair the named
property. Changed inputs/outputs invalidate acceptance and dependent evidence through the existing
contracts. Legacy project-root delivery actions do not enforce this native sample checkpoint;
use the native task plan for that enforcement. Quick repairs do not need multiple styles or a new
owner review for every minor adjustment.

## Expand and verify the user journey

Apply the accepted treatment in bounded batches of related surfaces. Keep the inventory current
and check each batch's shared consumers. Verify the real journey with clicks and keyboard input:
select data → navigate → operate controls → inspect the result → reload/deep-link → recover from
empty/error states. Include rapid repeated input and stale requests where asynchronous work exists.
Check actual downloads or mutations when they are in scope. Moving the pointer or opening a view
does not verify a filter, selection, persistence or recovery flow.

Use the existing interaction matrix and `verify --gate state-coverage --artifact <matrix.json>`
for declared applicable states. The gate checks only declared entries; it neither discovers missing
routes/actions nor validates the truth of evidence strings. Reconcile the matrix against the
brief's inventory, open the cited files and read the actual results. Unit/VM checks, browser route
opening, completed business interactions and user visual feedback are different evidence scopes.
When a fixture, backend, viewport or error case cannot be exercised, record that gap and the
next input needed; do not mark the corresponding operation passed.

Finish with three separate conclusions in `qa.md`: **Component Conformance** for the checks that ran,
**functional coverage** for the actual journeys/states verified, and **Visual Acceptance** for the
owner's decision on the bound version and scope. Claims of visual improvement need an observed
same-condition comparison and user feedback; retain pending/rejected status. Page opening and test
passes cannot prove whole-site usability or visual improvement. Use [QA checklist](qa-checklist.md#frontend-redesign-evidence)
for the short record and [feedback-loop](feedback-loop.md#visual-calibration-and-rsi) for reusable tool defects.
