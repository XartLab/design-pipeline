# Screen UI structure and hierarchy

## Runtime

For screen UI use ui-layout.json in the project root. Record goal, paths (each with grouping, steps and tradeoff), selected (zero-based) and reason. For a single fixed path include constraint. Run verify ui before delivery. Web interaction checks also read the file when verifying index.html.

For a local page set target to "html", map title, detail, primary and secondary to distinct
visible CSS selectors, and list local stylesheets, scripts and other dependencies in assets.
Run designer-pipeline verify ui --json from the project root. It loads index.html offline at 390, 768 and 1440px. Inspect views[].before and
views[].trial. Apply suggested fixes
to the source with project tokens, then rerun. Only an unmodified render can pass. Replica
mode suppresses trial edits. For native UI set target to "native", use component IDs for
the four roles and follow the existing manual render review.
These comparisons are heuristics for prominence and bounds. Inspect semantics, actual task
success, states and focus separately.

Reuse the project's existing components first. Inspect modules.components for catalog
alternatives matched to goal (optional capabilities array or --catalog override). Use the
existing component fit workflow before adopting an alternative. Routing is advisory.
Set componentStates and motionReceipt to project-relative files when available. The existing
component matrix and motion validators check these and bind their inputs to the gate.
Keep matrix evidence paths relative to the project. Missing optional reports are unverified.
Review views[].layout for action alignment, small targets and table overflow. Page overflow
greater than one pixel blocks delivery. Compare views[].feedback for primary hover and
reduced-motion styling. Keep verify interaction for actual input journeys and lifecycle checks.

Use existing project artifacts, fixtures and approval rules. Skip non-UI work.

## Structure

For open layout exploration, name the user's goal, required content, permissions and success
state. Hold these constant. Give each existing candidate a different organizing principle.
Vary grouping, navigation, placement of context or the point of review within allowed behavior.
Describe the first action, path to completion, likely mistake and recovery for each.
If two candidates differ only in styling, replace one with a different task layout.

Example for uploads: compare an inline queue, an issue-first review pane and a selection-led
table. Use the same four valid and two invalid files. Check whether users can locate both
errors and predict which files will be submitted. Keep submission rules identical.
Prefer the clearest scope and recovery, then the shorter path. Cite observed preview evidence
and label predicted outcomes as hypotheses. Preserve any fixed reference or approved flow.

## Hierarchy

In Stage 3, carry the chosen structure and reason forward. For each distinct task, write one
short entry with the following decisions. Reuse existing component and token names.

- Information priority: what must be read first, what must be checked before acting, and
  what can recede. Specify how errors or a changed task alter that order.
- Information types: distinguish identity, metadata, status and action by grouping, labels,
  alignment and typography. Keep critical distinctions visible without color.
- Component priority: identify the primary action, supporting controls and repeated row
  actions. Map emphasis to existing variants and spacing tokens. Specify narrow-screen
  reading order, keyboard order and visible focus.

Example: for inviting a member, group address, role and Invite. Keep the role legible before
submission. Show Pending as text. Use quieter row controls unless editing roles is the task.

## Render

At first render inspect real content at the target widths, including a relevant stress case
such as a long name, error or mixed selection. Compare the intended reading order with the
visible grouping and focus path. Locate the specific competing element or ambiguity.

Within implementation scope, automatically apply the smallest local correction using existing
tokens. Try spacing or alignment for grouping, type weight for reading priority, or a quieter
variant for competing actions. Change one cause at a time. Preserve semantics, permissions,
defaults, interaction order, contrast, focus and hit areas. Respect reference fidelity.

Recapture with the same fixture, state and viewport. Keep a change only if it resolves the
identified issue without regressions. Otherwise revert that change. If the structure itself
must change, route it through the existing direction decision. Stop when checks pass or the
next change requires a decision. Never manufacture a change for an already clear layout.

In existing QA notes record issue, before/after evidence paths, adjustment and verification
result. If unchanged, cite the inspected render and reason. Record reference discrepancies
in the existing reconciliation table where applicable. Mark missing evidence as unverified.
