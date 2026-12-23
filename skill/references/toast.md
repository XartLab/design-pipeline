# Toast

Behaviour of a toast, snackbar or other transient notification: where it sits, how several stack, how
long it stays, what pauses it, how it is dismissed and how it is announced. Sources: W3C WCAG 2.2
(SC 2.2.1 Timing Adjustable, SC 4.1.3 Status Messages), MDN on ARIA live regions and the `status` role,
MDN on Pointer Events. The numbers are this repository's rule model and review floor, in our words.
How a toast looks (surface, radius, colour) belongs to the design system; this guide covers behaviour.

## 1. Should it be a toast

Ask the rule model first; it returns the kind of feedback and, for a toast, how long it stays.

```sh
node -e "console.log(require('./skill/tools/rule-model/rule-model.cjs').chooseFeedback({ cause: 'own-now', need: 'none' }))"
```

| `chooseFeedback` kind | Meaning | Dismiss |
| --- | --- | --- |
| `toast-status` | The user's own action just finished and nothing is needed from them | 3000 to 5000 ms |
| `toast-action` | Their own action finished and one step is offered (undo, view) | 5000 ms or more, no upper limit |
| `toast-progress` | Their own action is running | 3000 ms after it completes |
| `notification`, `inline`, `confirm-before`, `badge` | Not a toast: a persistent list, next to the field or item, a question first, or a mark in place | not applicable |

A `kind` of `null` means the rule does not decide it; ask the owner. A toast is never the only carrier
of critical information or of undo (UC-19): the same fact lives somewhere the user can find it again.
Where the rule model's 3 s floor and UC-19's 5 s floor for a timed toast differ, review against UC-19
and record a 3 s choice as deliberate.

## 2. Placement

- One fixed place for every toast, at the viewport edge: a bottom corner or bottom centre on desktop,
  bottom centre on a phone. A place that changes with the page teaches nobody where to look.
- Stay inside the window less 16 px, above a fixed bottom bar and above the bottom safe-area inset
  (`env(safe-area-inset-bottom)`). `placeOverlay(anchor, size, viewport, { stickyBottom, edge: 16 })`
  from the rule model computes the rect; `audit.overlay-room` measures it on the page (section 7).
- It must not cover the control that caused it or the primary action. When it would, move the stack,
  do not shrink the toast below its text.
- It takes a named z-index token (UC-29) so it is never behind a dialog scrim or the content it
  overlaps while it enters or leaves.

## 3. Stacking

- Show at most three at once (a starting value). The newest sits nearest the edge; older ones step
  back by a few pixels and scale a little, or leave when the cap is reached. The rest wait in a queue.
- A toast with the same message as one on screen updates that one (a count, a restarted timer) instead
  of adding another.
- Moving the pointer over the stack, or focus entering it, expands it so every toast is readable and
  its actions reachable, and pauses every timer in it (section 4).
- Reflow animates with `transform`, never with `margin`, `top` or `height` (compositor cost, section 5
  of [animation opportunity and review](animation-opportunity-and-review.md)). Use the same stagger
  rule as any group: 30 ms or less.

## 4. Timing

WCAG 2.2 SC 2.2.1 calls a timer the content sets a time limit: the user must be able to turn it off,
adjust it, or extend it. The practical form for a toast:

- A toast with an action or an error never times out; it stays until dismissed (UC-19).
- A timed toast lasts at least 5 s, and its timer pauses while the pointer is over it, while focus is
  inside it, and while the document is hidden (`visibilitychange`). It resumes with the time that was
  left, not from the start.
- A long message needs longer; do not shorten it to fit the rule. Time is for reading, not for the
  animation.

```js
function timer(ms, onDone) {
  let left = ms, startedAt = 0, id = 0;
  const run = () => { startedAt = performance.now(); id = setTimeout(onDone, left); };
  return {
    start: run,
    pause() { clearTimeout(id); left -= performance.now() - startedAt; },
    resume() { if (left > 0) run(); },
    cancel() { clearTimeout(id); },
  };
}
```

## 5. Motion

- Enter from the edge the stack is anchored to: a short translate (10 to 20 px) with opacity, 150 to
  250 ms, ease-out, from the project tokens. Leave faster than it enters, with opacity and a smaller
  translate. See [motion rules](animation-opportunity-and-review.md) section 1 for the budget.
- Entering and leaving must be interruptible: a toast dismissed while it is still entering leaves from
  where it is, and a new toast arriving during a leave does not jump the stack.
- Under `prefers-reduced-motion: reduce` drop the translate and the stack reflow and keep a short
  opacity change; the toast and its timer behave the same.
- The status message is an essential change, not decoration, but the motion around it is
  decoration: `audit.reduced-motion` exempts only motion inside `role="status"` and `role="alert"`.

## 6. Dismissal

- A close button on every toast that has an action or error, at least 24 px square (`audit.target-size`),
  named for what it closes. Escape closes the newest when the stack has focus.
- Swipe away follows [Gestures](web-motion.md#gestures-drag-swipe-and-pull): the toast tracks the
  pointer 1:1 toward the edge it is anchored to (a right swipe for a right-hand stack, down for a
  bottom-centre stack), the timer pauses while the pointer is down, and release dismisses on distance
  or on speed (about 0.1 px/ms is the starting value), otherwise it settles back. Set `touch-action`
  for the axis you do not take (`pan-y` for a horizontal swipe).
- Swiping is never the only way: the button and the key do the same.

## 7. Announcement

- Put an empty live region in the page at load, and write each toast's text into it later. A region
  that is created together with its text is often not announced (MDN, ARIA live regions).
- Ordinary toasts use `role="status"` (polite, atomic, announced when the user is idle). Use
  `role="alert"` only for an error that must interrupt, and rarely. Do not nest a second live region
  inside the first: the text is read twice.
- A toast never takes focus (UC-10; SC 4.1.3 is met by announcement, not by moving focus). Because it
  disappears, an action inside it needs a keyboard route that does not depend on tabbing through the
  page to reach it in time: a documented shortcut that focuses the stack, and the stack pauses while
  it has focus.
- After the exit, remove the toast from the accessibility tree and the tab order.

## 8. What is measured and what is judged

Measured, on the page with the real trigger (`verify interaction --probe`, optional declarations in
[ui-craft-sources.md](ui-craft-sources.md#measured-audit)):

| Check | Reads |
| --- | --- |
| `audit.overlay-room` with `declare.overlays` `{ trigger, overlay: "<toast selector>", action: "click", sticky: [<bottom bar>] }` | The toast lies inside the viewport and clears the sticky bars |
| `audit.target-size` | Close and action buttons are at least 24 px |
| `audit.reduced-motion`, `audit.motion-properties` | Hidden content under reduced motion; `transition: all` and layout properties in the stack's reflow |
| `verify interrupt --url <page> --selector <trigger>` | The enter and exit retarget instead of snapping |
| `capture-motion.cjs lapse --selector <trigger>` | Enter and exit duration, curve and any overshoot, frame by frame |
| `chooseFeedback` and `stagger` | The kind and dismiss time, and the stagger step |

Judged, and reported apart: whether a screen reader announces it once and at a sensible time (test with
a real one), whether the timer really pauses on hover and focus and resumes with the time left (a unit
test with a fake clock covers the arithmetic; the feel is a hand test), whether swipe feels 1:1 on a
real touch screen, and whether the placement looks right. A passing measurement is Component
Conformance, never Visual Acceptance.
