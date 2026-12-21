# Focused frontend checks

<!-- Generated from command-routes.json by scripts/build-commands.cjs. -->

## compare-directions

Name what becomes easier and what is sacrificed in each version. Set aside variants that only change the palette.

## animation-vocabulary

Rephrase the request with the term. A second person should be able to reproduce the timing and direction.

## effect-budget

Toggle the effect with identical data. Check adjacent peaks, text legibility, frame cost and the fallback with effects disabled.

## kubai-ascii-dither

Change each slider through its range on a light and a dark image. The picture stays readable and the frame rate holds on a phone.

## kubai-shockwave-glow

Trigger it over light and dark content at 60 and 30 frames per second. It reads as one expanding wave and leaves nothing behind.

## kubai-holo-card

Tilt with the pointer and on a phone, then flip. The sheen follows the angle, text stays readable, and reduced motion shows a still card.

## kubai-ring-cards

Drag and let go, then use the keyboard. The front card is sharp, the rest fall back in depth, and it settles on a card.

## kubai-image-loading

Generate fast, slow and failing. The waiting pattern holds the final size, the image arrives through it, and a failure leaves a clear state.

## single-change

Exercise the main action and a second distinct input. Verify the caller receives each intended change and the displayed result agrees.

## selection-binding

Select different rows by click and Enter. Check the field value and selection state, then type a manual override and make sure an unrelated render keeps it.

## animate

Repeat at normal speed and with reduced motion. The end state and access to the next action must agree.

## better-motion

Play the change at normal and reduced speed, interrupt it once and check the reduced-motion result.

## kubai-book-cards

Hover in and out quickly across several cards. Each opens and closes without a jump, and with reduced motion they do not fan.

## kubai-easing-curves

Play each kind of motion at normal and slow speed: entrances decelerate, exits leave promptly, and nothing uses the default ease by accident.

## kubai-card-delete

Delete the first, a middle and the last card, and two in quick succession. The rest close up smoothly and focus lands on a neighbour.

## kubai-scroll-cards

Scroll through with a wheel, a trackpad and touch, forwards and back. The cards follow the scroll position exactly and the page never traps the scroll.

## kubai-elastic-entrances

Open and close each surface quickly, several times. It enters from its trigger with a small settle, exits faster than it enters, and can be interrupted.

## kubai-streaming-text

Stream a short, a long and an interrupted answer. Text appears evenly, the page follows without jumping, and stopping leaves a clean end.

## kubai-popover-origin

Open each popover from triggers at different corners. It grows from the trigger's side, not from its own centre.

## template-content

Render at the target size. Try the longest real title and inspect line breaks, crops and safe margins before export.

## break-ui

At the narrowest supported width check the primary action, overflow, reading order and recovery to normal content.

## break

Look at every scenario on the temporary page once. Report each that clips, overlaps or loses an action, then remove the page.

## kubai-text-overflow

Narrow each screen with the longest real data. Similar items can still be told apart, no number is cut, and every cut text can be read in full.

## measure-interaction

Repeat with the keyboard and a changed data state. Distinguish a reproduced failure from missing evidence and from a visual preference.

## ui-review

Point to the state or element that supports each finding. Separate reproduced failures, untested risks and taste preferences.

## unslop-design

Hide the brand name. Check whether the real task is still recognizable and whether removing the decoration lost a useful distinction.

## first-read

Compare with identical content at peak density. Keep enough of the weaker cue for the secondary task, such as estimating a value.

## better-interface

Each finding names its domain, its severity and the element that shows it. Say which domains were not covered.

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

## kubai-layout-shift

Reload on a slow connection and watch each region. Nothing that was already on screen moves when later content arrives.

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

## kubai-ui-continuity

Open and close the detail from several rows, and interrupt it midway. The shared element travels both ways along the same path.

## gestures

Try a short fast flick, a long slow drag and cancellation. Also confirm normal page scroll outside the gesture.

## kubai-drag-ripple

Drag an item across the list fast and slow, drop it, and cancel with Escape. Neighbours make room before the drop and the order is right after it.

## animation-performance

Record the same path on the same viewport after the edit. Compare frame times and watch for a lost visual cue.

## ask-lapse

Replay at normal speed before deciding. Report any motion the available capture could not sample.

## animate-expo

On a supported device, reverse the gesture during release and test reduced motion. Identify any device path left untested.

## ask-sonner

Trigger a retry and a second independent action. The first updates in place, the second remains distinct and focus stays with the task.

## kubai-toast-or-notification

List every message by what triggered it. Results of the person's own action are toasts, events from elsewhere are notifications, and each can be found again if it matters.

## design-foundations

Compare at the busiest state. Can you find the action and still tell which value it affects?

## token-drift

Compare one affected and one unaffected consumer in each theme. Check the resolved values before expanding the token scale.

## kubai-design-system-pass

Compare three screens before and after. Spacing, type and colour come from one scale, and copy says only what the screen needs.

## typography

Check the longest label, a mixed-script line and a fallback font at narrow width. Declare `typeCurve` so `audit.type-curve` measures tracking and leading at each element's size; Chinese and Japanese never tighten below 0.

## decimal-alignment

Compare a sign change, a new digit and the longest localized value. Check decimal positions and confirm no precision was lost.

## better-typography

Reflow the text at the narrowest width and with the longest string. Report wraps, truncation and punctuation that still read wrongly.

## kubai-type-switches

Read a real mixed paragraph, a table of figures and a long translated label. Wrapping, figures and punctuation follow the rules in both languages.

## color

Remove hue mentally or in a preview. Distinguish the two states and check contrast on their actual backgrounds in each supported theme.

## disabled-state

Try pointer and keyboard activation while unavailable, then meet the requirement. Confirm the visual change and the ability to act agree in both states.

## better-colors

Measure contrast for each text and surface pair the palette creates, in both themes, and report the pairs that fail.

## surfaces

Check the quietest and busiest backgrounds. Every level's shadow falls the same way and grows with height; remove a redundant shadow if the boundary and nesting remain just as clear.

## better-ui

Compare the nested corners and icon positions at 2x zoom against the values chosen. Report any that still look off-centre.

## kubai-skeuomorphic-buttons

Hover, press and disable the button on its real background. One primary per region, and the press reads from depth and light, not from colour alone.

## kubai-continuous-corners

Measure one nested pair: inner radius equals outer radius minus the gap, never below the floor, and siblings share one value.

## kubai-liquid-glass

Put the surface over a light, a dark and a busy background. Text stays readable on all three and the edge highlight follows the shape.

## component-design

Exercise an unchanged caller and the new path. Check default semantics, focus and whether the new behavior could stay at the call site.

## table-sort

Try both directions and reset to the original order. Keep the same row selected and verify its activation still returns the original item, including after a tie.

## refresh-retry

Fail a refresh with a filter active, retry, then return an empty result. Check what remains visible, whether the filter survives and whether clearing it restores the full list.

## kubai-overlays

List each overlay with what triggers it and how much it interrupts. Each uses the least interrupting kind that still does the job.

## kubai-message-bubbles

Send, receive, show thinking and delete a message. Each has its motion, neighbours close the gap, and long text keeps the bubble shape.

## kubai-overlay-avoidance

Open each overlay with its trigger at all four edges and in a short window. It flips or shifts to stay in view and scrolls inside when it cannot fit.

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

## kubai-cascade-menu

Move diagonally from a parent item into its submenu at normal and slow speed. The submenu stays open, and a deliberate move to the next parent still switches.

## kubai-loading-states

Load each view fast, slow and failing. Fast loads show no flash, slow ones show the right pattern, and the content arrives without a jump.

## kubai-empty-states

Show each view with no data, with a search that finds nothing and with an error. Each says why it is empty and offers the next step.

## kubai-hover-timing

Sweep the pointer across a row of triggers, then rest on one, then move to the next. Passing over opens nothing, resting opens after the wait, and the next opens at once.

## forms-and-inputs

Submit a bad value, follow the error reference, then correct and retry. Check the draft, error clearing and final focus.

## ime-commit

Confirm a candidate with Enter, then submit deliberately. Check zero sends on confirmation, one on submission and intact composed text.

## submit-once

Hold the response, double-activate and press Enter. Count one request, then reject it and confirm one deliberate retry is possible.

## latest-result

Start A then B, finish B first, then resolve or reject A. The visible results and pending state still belong to B.

## kubai-choice-controls

For each control say when the choice takes effect and how many options it has. The control matches, and each works by keyboard.

## touch-and-accessibility

Tab both ways and activate by keyboard. Tap near the shared edge of adjacent targets and check which control receives it.

## focus-return

Open by keyboard and dismiss with Escape. Repeat after removing the opener. Check the active element and the next Tab stop.

## neighbor-targets

Hit-test each center and both sides of the shared edge at the narrow width. Confirm the wrong action never fires.

## better-accessibility

Walk the flow with the keyboard and read the accessibility tree. Report each control without a name, role or announced state.

## mobile-native

Try rotation, collapsed browser chrome and a focused input. Check that the final action stays reachable.

## keyboard-occlusion

On a phone, focus the last field, type, dismiss and reopen the keyboard. Check reachability and restored scroll position.

## kubai-mobile-web

On a real phone: tap, scroll to both ends, rotate and open the keyboard. No tap flash, nothing under the system bars, and no zoom on focus.

## performance

Retest under the same cache, viewport and network conditions. Compare the relevant timing and confirm the task still works.

## engineering-vocabulary

Trace a burst of inputs and label which callbacks run. The proposed term should predict the observed behavior.

## ask-emil

Explain what that command would resolve. Ask only when the missing fact changes the choice.

## pick-ui-library

Try the awkward interaction, such as reopening a nested menu by keyboard, and name any remaining gap.

## ui-research

Every finding carries a source and how it was known; delete any value that came only from memory.

## prototype

Switch at the same scroll and selection position. State which task is easier and what the other version preserves.

## variant

Confirm the variants differ on a named axis, each clears the same floor, and the picker switches them in the real page.

## unslop-writing

Read the button out of context and compare it with the handler and recovery path. Remove any promise the product cannot keep.

## better-writing

Read each changed string in its place. Confirm it names the action and the next step in the product's voice.

## prep-for-prod

Use the project build and an actual narrow screen or viewport: `verify shift --max-lcp 2500 --inp auto --max-inp 200` for CLS, LCP and INP, `audit.touch-hover`, `audit.share-card` and the empty list once. Record the blocked step and any untested path separately.

## package-my-work

Compare the opening frame and input timing, then export with `tools/export-presets` for the destination; it fails a file whose size, rate or encoding differs. Remove real identifiers and avoid implying a gain from different playback speeds.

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

## state-machine

Flip through every state on the page and confirm each renders with its mock data. Name any state in the code that the page does not show.

## build-design

Place the build beside the design at the design's size. List every difference as a deviation with its value in both.

## better-layout

Resize to the narrowest supported width, lengthen the labels and mirror the direction. Report any clip, overlap or group that reads wrongly.

## interface-review

Each finding names its surface and whether the change introduced it, regressed it or found it already there. The working tree is unchanged.

## viewport-audit

Re-run the same route at the same width after the fix and compare the two captures. Report widths that were not reached.

## explain-interface

Every claim carries measured, derived or inferred. The answer ends with the part that transfers, and gives no verdict.

## task-rank

Switch to the screen's other task and confirm the ranking moves. Confirm two same-name rows can still be told apart.

## task-structure

Change a filter mid-task and state exactly which items the action will apply to in each version.

## kubai-wiki-layout

Scroll a long article on desktop and on a phone. The contents stay reachable, the current chapter is marked, and the end of the page leads somewhere.

## reference-decode

Drop each emphasised element one level and say what breaks. Carry over no sizes or colours.

## task-walk

Re-run after a filter change and after a failure. Confirm scope matches its label and the needed control is reachable.

## table-reflow

Reach the last column by keyboard and by touch. Confirm sort, filter, the selection count and row actions survive at 390.

## local-tune

Keep it only if the observation is gone and every state sharing the element holds at both widths. Otherwise discard it and say the screen stands.
