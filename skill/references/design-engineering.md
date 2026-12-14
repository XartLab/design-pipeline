# Design Pipeline decisions

These additions are ours. Keep the project's interaction conventions, accessibility commitments and accepted visual direction. Open the one decision that changes this task.

## Toolbar intent

**What did the pointer tell us?** Crossing a dense toolbar on the way to a document tells us very little. Pausing long enough to read a hint tells us the person is exploring the controls. That intent belongs to the toolbar, not to every icon on the page.

Use the existing tooltip provider or delay group around the related buttons. Start the group only when a hint has actually opened. Keep the small gap between neighbors traversable. A cancelled first hover must not unlock the group. Leaving the group restores the initial precaution. Preserve Escape dismissal and the ability to reach the hint itself. Keep a separate, immediate keyboard focus path. Touch users still need a discoverable name or action.

Changing every delay from 500 ms to 100 ms would make incidental crossings noisier while continuing to charge for each subsequent hint. Keep a working first delay. The right change may be a single provider at the shared caller.

## Contact and commit

**What can the control promise right now?** A save button can acknowledge contact before it can promise a successful write. On contact, change the existing surface or inset. A small button that contains finely drawn type may read more clearly with a tonal change than a scale. Keep its hit area fixed.

Release outside cancels the press. Only the accepted action starts pending feedback. Reserve enough space for completion and retry so the next target stays under the pointer. On rejection, keep the draft and put the recovery action where the commitment was made. For frequent commands, remove ceremonial success animation first.

## Floating surfaces

**Where does this surface belong?** A price menu belongs to the row that opened it. Keep that row visually legible under the menu. If the overlay flips above the anchor, grow from the lower edge facing the button. Use the placement engine's actual origin after collision handling. A center-screen confirmation about the whole account can stay centered.

On a dense ladder a shadow that hides the next price destroys useful context. Start with an opaque surface, one restrained edge and enough separation to track the active row. Only use a heavier shadow if the boundary is still lost.

## Live prices

**What should remain easy to follow during a burst?** On a quote ladder, the reader tracks a price, its distance from the spread and the next action. Hold the row identity and action target steady. Reserve space for the integer range and align the decimal point without dropping meaningful precision.

If each tick lights the entire row, peripheral movement competes with the one change the trader is following. Keep the latest value legible immediately. Confine emphasis to the changed price or its direction marker, coalesce overlapping highlights and preserve a sign or arrow when color is unavailable. A warning about a stale feed deserves stronger emphasis than another ordinary tick.

In a chart, lower the contrast of minor grid lines before hiding reference marks. Preserve enough major ticks to estimate a value. In an order-entry view give the editable value and side priority over the chart.

## Loading geometry

**What should survive every frame?** For a workspace opening, keep its name and loading message readable and still. Give a repeated drawing a fixed coordinate system. A faint center cross and construction bounds let separate outlines read as one object even when a stroke is missing.

Let one contour establish the path. Start the next while the eye is already following that direction. A shared edge can hand off to an arc and then to a diagonal. Give the resolved composition a quiet beat. Removing every shape simultaneously makes the reset visible, so let the guides bridge the loop.

The drawing communicates activity. Use real completion data for progress. Show the workspace as soon as it is ready, even halfway through a stroke. For reduced motion, keep a resolved drawing and the status text. On a frequent refresh, leave existing content visible and use a quieter local update.
