# Design

## Seeking, not timing

Real-time sampling flakes. The check triggers the declared action, collects `document.getAnimations()`,
pauses them, and for `i = 0..N` (N = 20) sets every animation's `currentTime` to `i/N` of the longest
end time, forcing layout, and reads the declared boxes. The result is deterministic. If no animation
runs after the action, the check fails with "no transition". If the target moves by script per frame
(no seekable animation yet the box changes over two rAF ticks), it is `indeterminate`.

## Declaration

`declare.transitions` = `[{ trigger, action, target, neighbours, maxStepPx, endShiftPx?, anchor?,
originMaxPx?, requireEaseOut?, retrace?, reverse? }]`, `action` one of `click`, `hover`, `focus`.
Optional keys switch the matching measurement on; `maxStepPx` is required and has no default.

## Measurements and the pure function behind each

- Has a transition: at least one animation, total duration above 0.
- Not only opacity: when the box of `target` or a neighbour changes between first and last sample,
  some animation animates a transform, size or position property, not opacity alone.
- Origin: distance from `transform-origin` (in page coordinates) to the `anchor` box centre is at most
  `originMaxPx`.
- Neighbours continuous: `stepContinuity(samples, maxStepPx)` returns the largest per-sample step; fails
  above `maxStepPx` and names the neighbour and sample index.
- End shift: `endShift(before, after)` equals the declared `endShiftPx` within 0.5 px (the content height
  difference); neighbours are not clipped.
- Ease out: `easesOut(timingFunction)` is true when the speed at the start is above the speed at the
  end (cubic-bezier derivative at 0 above at 1; `ease-out`, `ease-in-out`-start rules from the keyword
  table); used when `requireEaseOut` is set.
- Retrace: run `action` then its reverse (`reverse` selector, e.g. the close control); `retraces(forward,
  backward, tolerancePx)` compares the mirrored path.
- Interruptible: reverse at 50 % progress; the position at the reversal sample equals the position
  just before within the step limit (no jump back to the start).

Missing selector: fail. Transform on a tracked element: its box is read through
`getBoundingClientRect` (the transform is the thing being sampled), so there is no transform
`indeterminate` here. The page is restored in a `finally` (animations cancelled, attributes put
back) and runs after `audit.overlay-room`, last among the page-changing checks.

## Tests must be able to fail

Properties: `stepContinuity` is the max of absolute differences and unchanged by prefix order shifts;
`retraces` is true for a path against its mirror and false when one sample moves by more than the
tolerance; `easesOut` agrees with a numeric derivative oracle for random cubic-bezier parameters.
Fixtures: dropdown, drawer, accordion each with a passing page and failing pages: 0 ms jump, opacity
only, sibling jumps in one sample, reversal jumps back to the start. Mutants of each pure function and
each measurement; the test fails when a mutant survives.

## As built (choices the design left open)

- `neighbours` is a list of one to six selectors; each is the first match. `maxStepPx` is positive and has no default; `retrace` is a tolerance in px (so it carries the number the source does not give) and needs `reverse`; `reverse` also switches the interruption on, so there is no separate key for it. `anchor` and `originMaxPx` come together.
- A box is its four edges (left, top, right, bottom) read with `getBoundingClientRect`; the step between two samples is the largest edge difference. The path of a neighbour starts with the box before the action, then the 21 seeked moments (0 to 20 of 20), so a jump at the first frame is a step like any other. Only neighbours are judged for steps, as the spec says: the target travels by design.
- The end shift is the vertical shift of a neighbour's top edge, signed (negative when it moves up). Clipping is judged on the same entries: a neighbour newly cut at the end by an ancestor with `overflow: hidden` or `clip`.
- `reverse` is the control the inverse of the action is sent to: a click, the pointer leaving (hover) or a blur (focus). Retrace compares the 21 target and neighbour samples of the entrance with those of the way back, mirrored. The interruption repeats the action, seeks it to 50 %, sends the reverse and reads the boxes at the reversal sample (0 of the new animations) against the 50 % boxes.
- Easing is read from the effect of each animation on the target or a neighbour (a keyframe animation: from its keyframes), discrete properties such as `visibility` excluded; a keyword or `cubic-bezier()` is judged by `easesOut`, anything else is indeterminate.
- Animations a reading finds still running (overlay-room's put-back starts one) are taken to their end first; endless ones are held and run again after.
- Only the first wave is seeked: an animation started by another animation's end is not seen.

## Rules that the design meets (kept as written, listed here)

- UC-03 has exits ease out and be faster than entrances; `retrace` wants the way back to be the entrance mirrored (an ease-in exit). The two cannot both hold, so `retrace` is the owner's choice and never implied; `ui-transition-rules.md` says so.
- UC-25 (context menus animate only their exit) and TR-01 (no motion is a valid choice) conflict with a declared change that must animate: the owner declares only transitions that animate, and a declared one with no animation fails.
- `ui-transition-rules.md` says its matrix is manual and "not measured `audit.*` checks": kept; the optional check is named there as an aid that replaces none of the cases.
