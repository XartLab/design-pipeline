# Apple Design on the Web

Apple's interface and fluid-motion principles, carried to web pages and components, each mapped to
how the pipeline measures it or, where nothing measures it, marked judged. Written in our own words
from Apple's public sources listed at the end; numbers are Apple's unless marked derived.
On iOS Safari one CSS px equals one UIKit point, so point values carry over as px.

## Fluid interaction

From WWDC18 "Designing Fluid Interfaces" [1] and WWDC23 "Animate with springs" [2].

| Principle | On the web | Pipeline |
| --- | --- | --- |
| Respond at once: latency is felt on taps as well as swipes; no timers or waits added in design | Act on `pointerdown` for feedback; no `setTimeout` before a response; a pause is detected from the pointer stopping, not a hold timer | Judged; `verify interaction` journey probes time real input |
| Redirect and interrupt: a gesture or animation can change course mid-way | Animate with transitions, Web Animations or springs that retarget from the current value, never restart keyframes | `verify interrupt` (jump, snap, ignored reversal); audit `transition-continuity` with `reverse`/`retrace` |
| 1:1 tracking: content stays under the finger at the point it was grabbed, not its centre | Store the grab offset; move with `transform` in the same frame as `pointermove` | Judged on a slowed recording; audit `motion-properties` keeps it to compositor properties |
| Hand velocity over on release: use recent pointer history, not only the last point | Estimate velocity over the last ~100 ms of samples (derived) and pass it as the spring's initial velocity | Judged; `verify interrupt` catches the jump a dropped velocity makes |
| Project the resting point from velocity, then pick the nearest snap point to that projection | With per-ms decay `r`, travel = `v·r/(1−r)` for `v` in px/ms (derived; UIKit's normal rate reads 0.998) | Property: write a project test for the projection function, as [math-first-rules.md](math-first-rules.md) does for its functions |
| Springs are set by damping and response (later: duration and bounce, bounce = 1 − damping ratio [2]) | Express motion tokens as damping ratio and response; generate CSS `linear()` or use the runtime's spring | `overshoot(zeta)` in [math-first-rules.md](math-first-rules.md) states each token's overshoot; [motion-spec.md](motion-spec.md) holds the tokens |
| Start at 100% damping; add bounce only when the gesture carried momentum (Music: tap 100%, swipe-dismiss 80%) | Bounce 0 for clicks and toggles; about 0.2 for a flung sheet | Computed: `overshoot(0.8)` is 1.5% of the travel; judged whether it fits |
| Spatial consistency: what leaves one way comes back the same way | Exit path mirrors the entry path; the back action reverses the forward one | Audit `transition-continuity` (`reverse` with `retrace`); judged for direction |
| Hint toward the end state: a transition grows from where it starts toward where it ends | Origin-aware popovers (`transform-origin` at the trigger) | Audit `transition-continuity` (`anchor` with `originMaxPx`) |
| Soft edges: past a boundary motion slows (rubber band) instead of stopping dead | Damped overscroll on custom drags; `overscroll-behavior` on scrollers | Judged on a slowed recording |
| Tap: highlight on touch-down, commit on lift, cancel by dragging off, extra margin around the target | `:active` styles; act on `click`, not `pointerdown`; enlarge the hit area with padding or a pseudo-element | Audit `target-size`, `control-gap`; judged for the cancel path |
| Decide among gestures by direction after a small travel (about 10 pt) and start all candidates together | A drag threshold of about 10 px before choosing an axis; `touch-action` to hand the other axis to scroll | Judged; [mobile-web.md](mobile-web.md) for touch handling |

## Visual foundations

From the HIG [3][4][5][6] and WWDC25 [7].

| Principle | On the web | Pipeline |
| --- | --- | --- |
| Text contrast: 4.5:1 up to 17 pt, 3:1 at 18 pt or bold; check light and dark | WCAG AA in every theme | Audit `text-contrast`, `state-contrast`; `design-system check` per theme |
| Minimum text: 11 pt on iOS (17 default), 10 pt on macOS (13 default); thin weights need more | Body 16–17 px on touch, 13–14 px in dense desktop tools | Audit `font-size` with `minFontPx` set to the platform floor |
| Text can grow to 200% | Sizes in `rem`; layouts that reflow at 200% zoom | Judged; `/design-pipeline:break` with long content |
| Controls: 44×44 pt default, 28×28 minimum on touch; 28/20 on macOS | Touch targets 44 px; pointer targets at least 24 px | Audit `target-size` (`minTargetPx` 44 for touch; default 24) |
| Spacing between controls matters as much as size: about 12 pt around bezeled controls, 24 pt around bare ones | Gap tokens of 12 and 24 px around icon buttons | Audit `control-gap` (`minControlGapPx`) |
| Never colour alone; offer an increased-contrast scheme | Shape or label beside hue; `@media (prefers-contrast: more)` | Judged; `design-system check` can measure the high-contrast theme as its own theme |
| Dark mode: base colours recede, elevated colours are lighter and advance | Raise a dark surface by lightness, not shadow | Judged; lightness steps read with `reference measure-pixels`; [tactile-product-ui.md](tactile-product-ui.md) |
| Concentric shapes: an inner radius is the outer radius minus the padding; a capsule's radius is half its height [7] | `border-radius: calc(var(--outer) - var(--inset))`; pills at `9999px` | Audit `nested-radius`; `innerRadius` in [math-first-rules.md](math-first-rules.md) |
| Keep content and controls in consistent, predictable positions across sizes | The same control stays in the same place at 390 and 1280 | Judged on the two audit widths; `verify shift` for movement on load |

## Motion restraint

From HIG Motion [8] and Accessibility [4].

| Principle | On the web | Pipeline |
| --- | --- | --- |
| Motion has a purpose; none on interactions that repeat often | No animation on keyboard shortcuts, list typing, frequent toggles | Judged; [animation-thinking.md](animation-thinking.md) frequency step |
| Brief and precise feedback | Short state transitions from the motion tokens | Audit `scale-adherence` (`transition-duration`) against the duration scale |
| Never make people wait for an animation; let them cancel it | Input works during transitions | `verify interrupt` (`ignored`) |
| Motion is optional; meaning never rides on motion alone | Every animated state also has a static cue | Audit `reduced-motion` |
| Reduce Motion: tighter springs, no zoom, scale, depth or blur transitions; slides become fades | `@media (prefers-reduced-motion: reduce)` swaps transforms for opacity | Audit `reduced-motion` (only fades and colour keep running) |

## Principles behind them

From HIG Design principles, reintroduced June 2026 [9].

Purpose, agency, responsibility, familiarity, flexibility, simplicity, craft and delight. The ones
that bear on a screen: keep people's place and context, make every action reversible, include only
what is needed, establish hierarchy with recognisable controls, and never treat decoration as
delight. All judged; review them with [design-review-dimensions.md](design-review-dimensions.md)
and [anti-slop-review.md](anti-slop-review.md).

## What not to carry over

Platform chrome (Liquid Glass bars, SF Symbols, system fonts as a brand) is Apple's look, not a
principle; copy it only when the brief asks for an Apple-native look.

## Sources

1. Apple, "Designing Fluid Interfaces", WWDC18 session 803 — https://developer.apple.com/wwdc18/803
2. Apple, "Animate with springs", WWDC23 session 10158 — https://developer.apple.com/wwdc23/10158
3. Apple HIG, Typography — https://developer.apple.com/design/human-interface-guidelines/typography
4. Apple HIG, Accessibility — https://developer.apple.com/design/human-interface-guidelines/accessibility
5. Apple HIG, Color — https://developer.apple.com/design/human-interface-guidelines/color
6. Apple HIG, Dark Mode — https://developer.apple.com/design/human-interface-guidelines/dark-mode
7. Apple, "Get to know the new design system", WWDC25 session 356 — https://developer.apple.com/videos/play/wwdc2025/356/
8. Apple HIG, Motion — https://developer.apple.com/design/human-interface-guidelines/motion
9. Apple HIG, Design principles — https://developer.apple.com/design/human-interface-guidelines/design-principles

Read 2026-12-12.
