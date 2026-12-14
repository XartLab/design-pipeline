# Frontend practice

<!-- Generated from command-routes.json by scripts/build-commands.cjs. -->

Use one matching heading. Each exercise is Design Pipeline's own interpretation. Public topics have a bundled original in [Emil's skills](https://github.com/emilkowalski/skills). Inferred topics use names visible on the [course page](https://aiforui.dev/). Local cases belong to this project. Keep the current task and project conventions in charge.

## animation-vocabulary

_Public skill_

Describe which property changes, what starts it and how it ends before naming the effect.

**Check** — Rephrase the request with the term. A second person should be able to reproduce the timing and direction.

## animate

_Public skill_

Name what the movement explains. For a transient panel, reveal it from its trigger and let it respond immediately.

**Check** — Repeat at normal speed and with reduced motion. The end state and access to the next action must agree.

## break-ui

_Public skill_

Replace normal content locally with a realistic extreme, then with an empty result. Preserve a way back to the original data.

**Check** — At the narrowest supported width check the primary action, overflow, reading order and recovery to normal content.

## ui-review

_Inferred from a public title_

Follow the primary task once. Identify the most costly obstacle and the smallest change that would remove it before commenting on style.

**Check** — Point to the state or element that supports each finding. Separate reproduced failures, untested risks and taste preferences.

## unslop-design

_Inferred from a public title_

Replace one repeated decorative block with the product's real content structure. Let rows support comparison or a single chart reveal the change.

**Check** — Hide the brand name. Check whether the real task is still recognizable and whether removing the decoration lost a useful distinction.

## first-read

_Local case_

Identify the intended first read and its strongest competitor. Reduce just the competing cue, such as minor grid lines beside a live trace.

**Check** — Compare with identical content at peak density. Keep enough of the weaker cue for the secondary task, such as estimating a value.

## learn-taste

_Public skill_

Extract the correction and its reason from the example. Prefer a local regression test when the failure is observable.

**Check** — Try one case where the rule should apply and one where it should stay out. Confirm inferred preferences before saving them.

## writing-skills

_Inferred from a public title_

Draft a narrow trigger, the decision and its reason, one concrete example and an explicit boundary. Keep checks next to the behavior.

**Check** — Try one request that should invoke it and a nearby one that should not. Keep project-specific assumptions local and save only when authorized.

## interrupt-ui

_Public skill_

Retarget from the current position to the latest intent. Prevent a stale completion callback from hiding the reopened view.

**Check** — Open, reverse before completion and reopen. Inspect the reversal frame and verify the final focus, visibility and hit target.

## fix-layout-shift

_Public skill_

Reserve space for the late content at the affected breakpoint. Keep the next target in place while the content changes.

**Check** — Compare its bounding box before and after a cold load or value update at narrow and wide widths. Check input-triggered moves even if CLS is zero.

## live-values

_Local case_

Reserve the formatted value range next to a fixed action. Tabular figures alone cannot absorb another integer digit or sign.

**Check** — Swap 99.99, 100.00 and a signed extreme while the pointer stays still. Compare the adjacent button bounds and hit-test the original point.

## review-animations

_Public skill_

Trace one changed transition from its trigger to cleanup. Look for a late first response or a property that moves a sibling.

**Check** — Replay that path with the previous and current code. Attribute each issue to a changed line or a specific frame.

## find-animation-opportunities

_Public skill_

Find the state change where users could lose track of an object. Suggest movement only if it clarifies the destination.

**Check** — Explain what would be harder to follow without it. Leave the interface alone if there is no such case.

## improve-animations

_Public skill_

Group the repeated motion patterns by trigger. Fix the shared cause of a bad pattern before adjusting individual instances.

**Check** — Replay a frequent interaction and one exception to the pattern. Keep uncovered paths explicit in the plan.

## remove-animations

_Public skill_

Remove waiting from repeated actions first. Preserve the cue that explains a change in location or ownership.

**Check** — Repeat the shortcut and reverse it. Check that orientation, focus and confirmation still make sense without movement.

## choreograph

_Public skill_

Start with the element that explains the state change. Overlap supporting movement so a long list cannot delay the task.

**Check** — Replay with one item and a full group. The user can act before decorative movement ends.

## gestures

_Public skill_

Keep the touched point attached to the finger. On release use the actual displacement and velocity to choose the destination.

**Check** — Try a short fast flick, a long slow drag and cancellation. Also confirm normal page scroll outside the gesture.

## animation-performance

_Public skill_

Profile one repeatable motion. Isolate the expensive layout, paint or script before changing how the movement looks.

**Check** — Record the same path on the same viewport after the edit. Compare frame times and watch for a lost visual cue.

## ask-lapse

_Inferred from a public title_

Isolate the trigger and scrub through first response, reversal and settling. Mark the frame where the intended relationship breaks.

**Check** — Replay at normal speed before deciding. Report any motion the available capture could not sample.

## animate-expo

_Public skill_

Use the existing native animation runtime. Keep gesture-driven position updates on its supported fast path.

**Check** — On a supported device, reverse the gesture during release and test reduced motion. Identify any device path left untested.

## ask-sonner

_Public skill_

Update one notification as its request progresses. Use the existing toast host and keep essential recovery actions available in place.

**Check** — Trigger a retry and a second independent action. The first updates in place, the second remains distinct and focus stays with the task.

## design-foundations

_Inferred from a public title_

Choose the first thing someone needs to read. Group its label, value and action, then reduce one competing cue before adding emphasis.

**Check** — Compare at the busiest state. Can you find the action and still tell which value it affects?

## token-drift

_Local case_

Trace the offending computed value to its semantic token and theme. Replace the local override at the smallest shared owner.

**Check** — Compare one affected and one unaffected consumer in each theme. Check the resolved values before expanding the token scale.

## typography

_Inferred from a public title_

Set the reading size and measure with real content in the target script. Separate heading from body with one strong cue before adding another size.

**Check** — Check the longest label, a mixed-script line and a fallback font at narrow width. Preserve readability and the intended grouping.

## decimal-alignment

_Local case_

Use the real script and values. In comparable numeric columns align the decimal anchors, keep units separate and use tabular figures where the font supports them.

**Check** — Compare a sign change, a new digit and the longest localized value. Check decimal positions and confirm no precision was lost.

## color

_Inferred from a public title_

Give each meaningful state a second signal such as a sign, label or shape. Reuse the semantic color token for that role.

**Check** — Remove hue mentally or in a preview. Distinguish the two states and check contrast on their actual backgrounds in each supported theme.

## disabled-state

_Local case_

Make availability clear in the actual control state. Pair the disabled treatment with a nearby reason when the user can resolve it.

**Check** — Try pointer and keyboard activation while unavailable, then meet the requirement. Confirm the visual change and the ability to act agree in both states.

## surfaces

_Inferred from a public title_

Use one edge cue to separate a surface from its surroundings. For an inset child derive its corner from the outer curve and inset.

**Check** — Check the quietest and busiest backgrounds. Remove a redundant shadow if the boundary and nesting remain just as clear.

## component-design

_Inferred from a public title_

Inspect the public API, one caller and one test. Wire an existing event first, extend the control for its own missing state, or compose a separate responsibility.

**Check** — Exercise an unchanged caller and the new path. Check default semantics, focus and whether the new behavior could stay at the call site.

## design-vocabulary

_Inferred from a public title_

Name the observable relationship between parts, such as a shared baseline, and distinguish it from its closest visual neighbor.

**Check** — Describe a single edit using the term. If two different edits still fit, add the relevant axis or reference edge.

## apple-design

_Public skill_

Preserve the connection between the touched object and its destination. Use current velocity when the gesture hands off to motion.

**Check** — Catch it mid-flight and drag in the other direction. Check continuity and provide the same destination with reduced motion.

## emil-design-eng

_Public skill_

Try the most repeated action first. Keep its target steady and let the user see the response on contact.

**Check** — Press, release outside and press again. Check that feedback clears on cancel and the next action remains available.

## ui-polish

_Inferred from a public title_

Compare the control with its nearest sibling. Resolve one inconsistent inset, optical alignment or edge before increasing decoration.

**Check** — Switch between rest, focus and busy states using actual labels. Inspect the edge and the surrounding rhythm at normal size.

## interaction-details

_Inferred from a public title_

Show contact immediately, then a distinct pending state when work begins. Reserve the label width and expose completion where the action happened.

**Check** — Press and cancel, then try success and failure on a slow request. Check that the state clears, the target holds still and retry works.

## hover-stability

_Local case_

Keep the hit region fixed and animate its child. For a submenu preserve a reachable path into the panel.

**Check** — Park the pointer on each edge. Move diagonally to the panel and confirm neither flicker nor immediate dismissal.

## popup-origin

_Local case_

Use the placement resolved after collision handling to anchor the reveal at the edge facing the trigger.

**Check** — Open near opposite viewport edges. When placement flips, verify the attached edge stays still and the first option remains reachable.

## forms-and-inputs

_Inferred from a public title_

Keep the entered value on failure. Place a specific recovery hint by its field and connect the invalid control to the message.

**Check** — Submit a bad value, follow the error reference, then correct and retry. Check the draft, error clearing and final focus.

## ime-commit

_Local case_

Let the browser finish text composition before acting on Enter. Guard the submit shortcut during composition and keep the normal submit path.

**Check** — Confirm a candidate with Enter, then submit deliberately. Check zero sends on confirmation, one on submission and intact composed text.

## submit-once

_Local case_

Guard the submit handler while the request is pending, including keyboard submission. Keep the draft available on failure.

**Check** — Hold the response, double-activate and press Enter. Count one request, then reject it and confirm one deliberate retry is possible.

## latest-result

_Local case_

Tie each result, error and pending flag to the current query. Ignore completion of superseded work, including after clearing the field.

**Check** — Start A then B, finish B first, then resolve or reject A. The visible results and pending state still belong to B.

## touch-and-accessibility

_Inferred from a public title_

Keep the visible control and its actual target in agreement. Give keyboard focus a visible boundary that survives clipping.

**Check** — Tab both ways and activate by keyboard. Tap near the shared edge of adjacent targets and check which control receives it.

## focus-return

_Local case_

Let the overlay primitive return focus to the opener. If the action removes it, choose the next logical survivor in the same task.

**Check** — Open by keyboard and dismiss with Escape. Repeat after removing the opener. Check the active element and the next Tab stop.

## neighbor-targets

_Local case_

Enlarge the interactive area within its own row or add space between adjacent actions. Keep any invisible extension clear of the neighbor.

**Check** — Hit-test each center and both sides of the shared edge at the narrow width. Confirm the wrong action never fires.

## mobile-native

_Public skill_

Fit the active surface to the visible area and respect the device insets. Preserve browser zoom and ordinary scrolling.

**Check** — Try rotation, collapsed browser chrome and a focused input. Check that the final action stays reachable.

## keyboard-occlusion

_Local case_

Keep the focused field and its next action inside the visible viewport. Let the content scroll before pinning another footer.

**Check** — On a phone, focus the last field, type, dismiss and reopen the keyboard. Check reachability and restored scroll position.

## performance

_Inferred from a public title_

Separate the cost of the first useful view from the cost of the first response. Trace the slower path to the blocking asset or long task.

**Check** — Retest under the same cache, viewport and network conditions. Compare the relevant timing and confirm the task still works.

## engineering-vocabulary

_Inferred from a public title_

Describe the event sequence first, then name the mechanism. Distinguish waiting for a pause from limiting the rate of updates.

**Check** — Trace a burst of inputs and label which callbacks run. The proposed term should predict the observed behavior.

## ask-emil

_Public skill_

Start from the failing action and name the smallest command that can examine it. Keep recommendations read-only.

**Check** — Explain what that command would resolve. Ask only when the missing fact changes the choice.

## pick-ui-library

_Public skill_

Check the installed primitive for the hardest requirement before considering a new dependency.

**Check** — Try the awkward interaction, such as reopening a nested menu by keyboard, and name any remaining gap.

## prototype

_Public skill_

Keep content and state identical across alternatives. Change the single relationship under debate, such as value versus label contrast.

**Check** — Switch at the same scroll and selection position. State which task is easier and what the other version preserves.

## unslop-writing

_Inferred from a public title_

Use the user's object and the actual outcome in the action label. For a destructive action say what disappears and whether recovery exists.

**Check** — Read the button out of context and compare it with the handler and recovery path. Remove any promise the product cannot keep.

## prep-for-prod

_Inferred from a public title_

Take the critical path with production content, including its failure and recovery. Fix an unreachable action before cosmetic issues.

**Check** — Use the project build and an actual narrow screen or viewport. Record the blocked step and any untested path separately.

## package-my-work

_Inferred from a public title_

Use the same data, viewport, zoom and action on both sides of the change. Start where the difference becomes meaningful.

**Check** — Compare the opening frame and input timing. Remove real identifiers and avoid implying a gain from different playback speeds.

## product-thinking

_Inferred from a public title_

Write down the user decision and the next action it unlocks. Remove a step on paper and identify the lost information or control.

**Check** — Walk a real success case and a recovery case. Keep the step only if it changes a decision or protects a meaningful constraint.

## get-creative

_Inferred from a public title_

Take a constraint from the product and exaggerate one useful relationship, such as live versus historical values. Keep the data fixed.

**Check** — Compare the experiment with the current version during the busiest task. Keep the distinctive cue only if it still helps.

## build-a-tool

_Inferred from a public title_

Expose just the uncertain variable with its real units, current value, useful bounds and reset. Keep the temporary control local.

**Check** — Compare both extremes, reset, then transfer only the chosen value to its source. Confirm production has no stray controls.

## borrow-a-brain

_Inferred from a public title_

Borrow one decision criterion from a published example or a named discipline. Explain the constraint behind it in your own words.

**Check** — Test it on the current task and name a case where it fails. Distinguish a sourced statement from your interpretation.

## write-swift

_Public skill_

Follow the target's Swift version and isolation rules. Keep a single owner for view state and cancel work when its owner ends.

**Check** — Use the project build and focused tests if available. Navigate away before completion and verify no stale result updates the next view.
