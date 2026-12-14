# Focused frontend checks

<!-- Generated from command-routes.json by scripts/build-commands.cjs. -->

## compare-directions

Name what becomes easier and what is sacrificed in each version. Set aside variants that only change the palette.

## animation-vocabulary

Rephrase the request with the term. A second person should be able to reproduce the timing and direction.

## effect-budget

Toggle the effect with identical data. Check adjacent peaks, text legibility, frame cost and the fallback with effects disabled.

## single-change

Exercise the main action and a second distinct input. Verify the caller receives each intended change and the displayed result agrees.

## selection-binding

Select different rows by click and Enter. Check the field value and selection state, then type a manual override and make sure an unrelated render keeps it.

## animate

Repeat at normal speed and with reduced motion. The end state and access to the next action must agree.

## template-content

Render at the target size. Try the longest real title and inspect line breaks, crops and safe margins before export.

## break-ui

At the narrowest supported width check the primary action, overflow, reading order and recovery to normal content.

## measure-interaction

Repeat with the keyboard and a changed data state. Distinguish a reproduced failure from missing evidence and from a visual preference.

## ui-review

Point to the state or element that supports each finding. Separate reproduced failures, untested risks and taste preferences.

## unslop-design

Hide the brand name. Check whether the real task is still recognizable and whether removing the decoration lost a useful distinction.

## first-read

Compare with identical content at peak density. Keep enough of the weaker cue for the secondary task, such as estimating a value.

## repair-frontend

Repeat the failing path and a neighboring path that already worked. Check empty, pending and error states where the changed flow reaches them.

## learn-taste

Try one case where the rule should apply and one where it should stay out. Confirm inferred preferences before saving them.

## writing-skills

Try one request that should invoke it and a nearby one that should not. Keep project-specific assumptions local and save only when authorized.

## interrupt-ui

Open, reverse before completion and reopen. Inspect the reversal frame and verify the final focus, visibility and hit target.

## fix-layout-shift

Compare its bounding box before and after a cold load or value update at narrow and wide widths. Check input-triggered moves even if CLS is zero.

## live-values

Swap 99.99, 100.00 and a signed extreme while the pointer stays still. Compare the adjacent button bounds and hit-test the original point.

## review-animations

Replay that path with the previous and current code. Attribute each issue to a changed line or a specific frame.

## find-animation-opportunities

Explain what would be harder to follow without it. Leave the interface alone if there is no such case.

## improve-animations

Replay a frequent interaction and one exception to the pattern. Keep uncovered paths explicit in the plan.

## remove-animations

Repeat the shortcut and reverse it. Check that orientation, focus and confirmation still make sense without movement.

## choreograph

Interrupt the sequence in the middle. Make sure the next action works immediately, including with reduced motion.

## loading-geometry

Compare the same drawing at the same elapsed time. Finish while the drawing is incomplete, then restart. The real result takes priority. Check pause, resumption and the still reduced-motion state.

## gestures

Try a short fast flick, a long slow drag and cancellation. Also confirm normal page scroll outside the gesture.

## animation-performance

Record the same path on the same viewport after the edit. Compare frame times and watch for a lost visual cue.

## ask-lapse

Replay at normal speed before deciding. Report any motion the available capture could not sample.

## animate-expo

On a supported device, reverse the gesture during release and test reduced motion. Identify any device path left untested.

## ask-sonner

Trigger a retry and a second independent action. The first updates in place, the second remains distinct and focus stays with the task.

## design-foundations

Compare at the busiest state. Can you find the action and still tell which value it affects?

## token-drift

Compare one affected and one unaffected consumer in each theme. Check the resolved values before expanding the token scale.

## typography

Check the longest label, a mixed-script line and a fallback font at narrow width. Preserve readability and the intended grouping.

## decimal-alignment

Compare a sign change, a new digit and the longest localized value. Check decimal positions and confirm no precision was lost.

## color

Remove hue mentally or in a preview. Distinguish the two states and check contrast on their actual backgrounds in each supported theme.

## disabled-state

Try pointer and keyboard activation while unavailable, then meet the requirement. Confirm the visual change and the ability to act agree in both states.

## surfaces

Check the quietest and busiest backgrounds. Remove a redundant shadow if the boundary and nesting remain just as clear.

## component-design

Exercise an unchanged caller and the new path. Check default semantics, focus and whether the new behavior could stay at the call site.

## table-sort

Try both directions and reset to the original order. Keep the same row selected and verify its activation still returns the original item, including after a tie.

## refresh-retry

Fail a refresh with a filter active, retry, then return an empty result. Check what remains visible, whether the filter survives and whether clearing it restores the full list.

## design-vocabulary

Describe a single edit using the term. If two different edits still fit, add the relevant axis or reference edge.

## apple-design

Catch it mid-flight and drag in the other direction. Check continuity and provide the same destination with reduced motion.

## emil-design-eng

Follow the affected control from first contact to its next use. For a review, show Before, After and Why. Keep observations separate from measured defects.

## toolbar-intent

Sweep across without stopping. Pause over one control, cross its gap to the next, leave the group and re-enter. Only a shown hint should unlock instant neighbors. Focus by keyboard, dismiss with Escape, and check for a late reopen.

## contact-and-commit

Press, move outside and release. Repeat with the keyboard. One accepted activation should commit once, and cancel or rejection should leave the next attempt available.

## floating-surfaces

Open near opposing edges. Match the start to the actual anchor after collision handling. Reverse midway, dismiss and confirm focus returns to the trigger.

## live-prices

Replay a burst, a reversal and an extra integer digit. Compare the action position, the identity of the row under the pointer and the last displayed value. Judge the reading order separately.

## ui-polish

Switch between rest, focus and busy states using actual labels. Inspect the edge and the surrounding rhythm at normal size.

## interaction-details

Press and cancel, then try success and failure on a slow request. Check that the state clears, the target holds still and retry works.

## hover-stability

Park the pointer on each edge. Move diagonally to the panel and confirm neither flicker nor immediate dismissal.

## popup-origin

Open near opposite viewport edges. When placement flips, verify the attached edge stays still and the first option remains reachable.

## forms-and-inputs

Submit a bad value, follow the error reference, then correct and retry. Check the draft, error clearing and final focus.

## ime-commit

Confirm a candidate with Enter, then submit deliberately. Check zero sends on confirmation, one on submission and intact composed text.

## submit-once

Hold the response, double-activate and press Enter. Count one request, then reject it and confirm one deliberate retry is possible.

## latest-result

Start A then B, finish B first, then resolve or reject A. The visible results and pending state still belong to B.

## touch-and-accessibility

Tab both ways and activate by keyboard. Tap near the shared edge of adjacent targets and check which control receives it.

## focus-return

Open by keyboard and dismiss with Escape. Repeat after removing the opener. Check the active element and the next Tab stop.

## neighbor-targets

Hit-test each center and both sides of the shared edge at the narrow width. Confirm the wrong action never fires.

## mobile-native

Try rotation, collapsed browser chrome and a focused input. Check that the final action stays reachable.

## keyboard-occlusion

On a phone, focus the last field, type, dismiss and reopen the keyboard. Check reachability and restored scroll position.

## performance

Retest under the same cache, viewport and network conditions. Compare the relevant timing and confirm the task still works.

## engineering-vocabulary

Trace a burst of inputs and label which callbacks run. The proposed term should predict the observed behavior.

## ask-emil

Explain what that command would resolve. Ask only when the missing fact changes the choice.

## pick-ui-library

Try the awkward interaction, such as reopening a nested menu by keyboard, and name any remaining gap.

## prototype

Switch at the same scroll and selection position. State which task is easier and what the other version preserves.

## unslop-writing

Read the button out of context and compare it with the handler and recovery path. Remove any promise the product cannot keep.

## prep-for-prod

Use the project build and an actual narrow screen or viewport. Record the blocked step and any untested path separately.

## package-my-work

Compare the opening frame and input timing. Remove real identifiers and avoid implying a gain from different playback speeds.

## product-thinking

Walk a real success case and a recovery case. Keep the step only if it changes a decision or protects a meaningful constraint.

## get-creative

Compare the experiment with the current version during the busiest task. Keep the distinctive cue only if it still helps.

## build-a-tool

Compare both extremes, reset, then transfer only the chosen value to its source. Confirm production has no stray controls.

## borrow-a-brain

Test it on the current task and name a case where it fails. Distinguish a sourced statement from your interpretation.

## write-swift

Use the project build and focused tests if available. Navigate away before completion and verify no stale result updates the next view.

## task-rank

Switch to the screen's other task and confirm the ranking moves. Confirm two same-name rows can still be told apart.

## task-structure

Change a filter mid-task and state exactly which items the action will apply to in each version.

## reference-decode

Drop each emphasised element one level and say what breaks. Carry over no sizes or colours.

## task-walk

Re-run after a filter change and after a failure. Confirm scope matches its label and the needed control is reachable.

## table-reflow

Reach the last column by keyboard and by touch. Confirm sort, filter, the selection count and row actions survive at 390.

## local-tune

Keep it only if the observation is gone and every state sharing the element holds at both widths. Otherwise discard it and say the screen stands.
