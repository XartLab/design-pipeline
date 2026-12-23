# Engineering vocabulary

Scope: the exact front-end engineering term for a behaviour someone describes loosely ("it jumps
when the image loads", "search fires on every key"). Each row gives what people say, the term, what
it means, and where this pipeline checks it. Motion effects have their own list in
[motion-vocabulary.md](motion-vocabulary.md); use that for animation names.

How to use it: find the row whose first column sounds like the behaviour, answer with the term and
its one-line meaning, and name the near-miss in the same group when two terms are easy to confuse.
If no row fits, say so and give the nearest two terms with the difference; do not coin a term.

"Measured" names the audit code or CLI command that decides it on a rendered page. "Judged" means
the rule is read from source or behaviour by a person or an agent, and nothing in the pipeline
computes it. Report the two apart; a measured pass is Component Conformance evidence, never
Visual Acceptance. Row ids in `UC-nn` are in the review checklist of
[ui-craft-sources.md](ui-craft-sources.md#review-checklist).

## Timing and input

| You say | Term | Means | Pipeline check |
| --- | --- | --- | --- |
| "wait until they stop typing, then search" | Debounce | Run once, after calls have stopped for a quiet period. Near miss: throttle. | Judged. Per-keystroke cost: UC-31. |
| "at most once every 100 ms while scrolling or resizing" | Throttle | Run at a fixed maximum rate while calls keep coming. Near miss: debounce. | Judged. Scroll listeners: UC-42. |
| "do it right before the next paint" | `requestAnimationFrame` batching | Collect changes and apply them once per frame instead of per event. | Judged: UC-42 (grep for loops that read scroll). |
| "the listener makes scrolling stutter" | Non-passive listener | A touch or wheel listener that may cancel scrolling makes the browser wait for script; a passive one cannot cancel. | Judged: [mobile-web.md](mobile-web.md#5-overscroll-and-pull-to-refresh). |
| "one handler for the whole list" | Event delegation | Listen on a parent and read `event.target`, so added items need no new listener. | Judged. |
| "the button stays highlighted after I tap" | Sticky hover | A touch screen keeps `:hover` applied after a tap. | Measured: `audit.touch-hover`. |
| "taps feel delayed" | Tap delay | The browser waits for a possible double tap; `touch-action: manipulation` removes it. | Judged: [mobile-web.md](mobile-web.md#4-tap-latency-and-touch-action). |
| "the area that reacts is bigger than the icon" | Hit area (target) | The box a pointer press counts toward, apart from the visible glyph. | Measured: `audit.target-size`, `audit.control-gap`. |
| "the page behind scrolls when the sheet hits its end" | Scroll chaining | Leftover scroll passes to the next scrollable ancestor; `overscroll-behavior: contain` stops it. | Judged: [mobile-web.md](mobile-web.md#5-overscroll-and-pull-to-refresh). |
| "arrow keys move between tabs, Tab leaves the group" | Roving tabindex | One member of a composite widget is a Tab stop; arrows move it. | Judged: UC-09. |
| "Tab must not leave the dialog" | Focus trap | Keyboard focus cycles inside an open modal; focus returns to the opener on close. | Judged: UC-10. |
| "nothing behind the modal can be clicked or reached" | Inert | The `inert` attribute removes a subtree from clicks, focus and the accessibility tree. | Judged: UC-10, UC-34. |
| "the screen reader should say it saved" | Live region | An element whose text changes are announced; it must exist empty before the text arrives. | Judged: [interface-defaults.md](interface-defaults.md#forms-and-feedback) (announce updates). |

## Data and state

| You say | Term | Means | Pipeline check |
| --- | --- | --- | --- |
| "show it done right away, fix it if the server says no" | Optimistic update | Render the expected result at once and roll back on failure. | Judged: [interface-defaults.md](interface-defaults.md#waiting). |
| "show the old data now, refresh behind it" | Stale-while-revalidate | Serve the cached copy immediately and refetch in the background to replace it. | Judged: [interface-defaults.md](interface-defaults.md#navigation-and-state) (cached views render at once). |
| "an old answer overwrote the new one" | Race condition (stale response) | Responses return out of order; cancel the old request with an `AbortController` or ignore it by sequence number. | Judged. |
| "clicking twice created two orders" | Idempotency key (double-submit guard) | A per-attempt token that makes a repeated write apply once; the button ignores repeats while running. | Judged: UC-40. |
| "the spinner flashes on fast loads" | Delayed spinner with minimum display | Show nothing for the first 150 to 300 ms, then keep the spinner for at least a few hundred. | Judged: [interface-defaults.md](interface-defaults.md#waiting). |
| "load more as I scroll" | Infinite scroll | Appending pages on scroll; compare with pagination, which keeps position addressable in the URL. | Judged: [interface-defaults.md](interface-defaults.md#navigation-and-state) (state lives in the URL). |
| "the field is wired to state on every key" | Controlled input | The component state owns the value; an uncontrolled one reads it from the DOM when needed. | Judged: UC-30, UC-31. |
| "the page flashes or resets what I typed after loading" | Hydration mismatch | Server markup and the first client render differ, so the client discards or patches it. | Judged: UC-30. |
| "try again, waiting longer each time" | Exponential backoff | Retry delays grow by a factor each attempt, usually with random jitter. | Judged. |

## Rendering and performance

| You say | Term | Means | Pipeline check |
| --- | --- | --- | --- |
| "the page jumps while loading" | Layout shift (CLS) | Visible content moves without input; the score sums movement fraction times distance fraction. | Measured: `verify shift`. |
| "text flashes in another font, then changes" | Flash of unstyled text (font swap) | The fallback font shows, then the web font replaces it and metrics change. Near miss: FOIT. | Measured: `verify shift` (cause "font swap"), `audit.font-loading` (a face that failed). UC-41. |
| "the text is invisible until the font arrives" | Flash of invisible text | The browser hides text while the web font loads (`font-display: block`). | Judged: UC-41. |
| "the image box collapses, then pushes everything down" | Reserved size (aspect ratio) | Width and height or `aspect-ratio` on media so layout is known before the file arrives. | Measured: `verify shift` (cause "image without reserved size"). |
| "the main thing on screen shows up late" | Largest Contentful Paint (LCP) | Time until the largest image or text block in view is painted. | `verify shift` reports it per width with the element (lab, slow 4G; `--max-lcp` to gate); UC-41 for the loading hints. |
| "taps and keys feel late" | Interaction to Next Paint (INP) | The slow end of the delay from an input to the next frame, over a visit. | `verify shift --inp auto` clicks the controls on a slowed CPU and reports it with the slowest control (lab; `--max-inp` to gate). |
| "the main thread is busy" | Long task | A script task over 50 ms that blocks input and paint; move it to a worker or split it. | Judged: UC-31. |
| "reads and writes mix, and it's slow" | Layout thrashing (forced synchronous layout) | Alternating DOM reads of geometry with writes, forcing layout each time; batch reads, then writes. | Judged: UC-31, UC-34. |
| "a huge list is slow" | Virtualization (or `content-visibility: auto`) | Render only rows near the viewport, or let the browser skip off-screen work. | Judged: UC-31. |
| "load it only when needed" | Lazy loading (code splitting) | Defer images below the fold, or script chunks, until close to use. | Judged: UC-41. |
| "load the hero first" | Preload and `fetchpriority` | Tell the browser early about the critical image or font and its priority. | Judged: UC-41. |
| "animation stutters" | Jank (main-thread animation) | Dropped frames because the animated property forces layout or paint; `transform` and `opacity` can run on the compositor. | Measured: `audit.motion-properties` (layout properties, `all`, blur). |
| "slide from where it was to where it is" | FLIP | Measure first and last position, invert with a transform, play it to zero. | Judged: UC-44. |
| "reversing mid-animation jumps or ignores me" | Interruptible animation (retargeting) | A change in flight continues from the current value rather than restarting. | Measured: `verify interrupt`. UC-04. |
| "it moves when I scroll" | Scroll-linked animation | Motion driven by scroll position; prefer scroll or view timelines over scroll listeners. | Judged: UC-42. |

## Layout and CSS

| You say | Term | Means | Pipeline check |
| --- | --- | --- | --- |
| "z-index 9999 and it's still behind" | Stacking context | An isolated painting layer made by `position` with z-index, `transform`, `opacity` and others; z-index only competes inside it. | Judged: UC-29. |
| "a fixed element moves with its parent" | Containing block | The box that percentages and absolute or fixed offsets resolve against; a `transform` ancestor becomes one for fixed children. | Judged: UC-29. |
| "the space between two blocks is smaller than expected" | Margin collapsing | Adjoining vertical margins merge into the larger one. | Measured result: `audit.layout-gap`; the cause is judged. |
| "one long word pushes the grid wider" | Min-content sizing | A flex or grid item will not shrink below its content unless `min-width: 0` or `minmax(0, 1fr)`. | Measured: `verify interaction --stress` (`audit.content-overflow`, `audit.horizontal-overflow`). |
| "text is cut off with no way back" | Clipping (truncation without recovery) | An ancestor's `overflow` hides content that has no scroll or expand path. | Measured: `audit.content-clipping`. |
| "the button changes size when its state changes" | State room | The box must keep its size across hover, focus, busy and selected. | Measured: `audit.state-room`. |
| "full height on a phone sits under the toolbar" | Dynamic viewport units | `svh`, `dvh` and `lvh` replace `vh`, which equals the tallest viewport. | Judged: [mobile-web.md](mobile-web.md#1-viewport-units). |
| "content sits under the notch" | Safe-area inset | `env(safe-area-inset-*)` with `viewport-fit=cover`; without it the values are zero. | Judged: [mobile-web.md](mobile-web.md#6-safe-area-insets). |
| "iOS zooms in when I tap the field" | Input zoom (16 px rule) | Focused fields under 16 px make iOS Safari zoom. | Measured: `audit.scale-adherence` with a font-size scale starting at 16 on the fields (recipe in the `mobile` command). |
| "list items snap into place" | Scroll snap | `scroll-snap-type` on a native scroller; use it before scripting a carousel. | Judged: [good-css.md](good-css.md) (carousel on native scroll). |

## Sources

Definitions are written from public documentation, not copied.

- Core Web Vitals: [CLS](https://web.dev/articles/cls), [LCP](https://web.dev/articles/lcp), [INP](https://web.dev/articles/inp), [reducing CLS](https://web.dev/articles/optimize-cls), [long tasks](https://web.dev/articles/optimize-long-tasks).
- Caching: [stale-while-revalidate](https://web.dev/articles/stale-while-revalidate) and [RFC 5861](https://www.rfc-editor.org/rfc/rfc5861).
- Layout work: [avoiding layout thrashing](https://web.dev/articles/avoid-large-complex-layouts-and-layout-thrashing), [`content-visibility`](https://developer.mozilla.org/en-US/docs/Web/CSS/content-visibility), [`requestAnimationFrame`](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame).
- CSS: [stacking context](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_positioned_layout/Understanding_z-index/Stacking_context), [containing block](https://developer.mozilla.org/en-US/docs/Web/CSS/Containing_block), [margin collapsing](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_box_model/Mastering_margin_collapsing), [`overscroll-behavior`](https://developer.mozilla.org/en-US/docs/Web/CSS/overscroll-behavior).
- Fonts: [font best practices](https://web.dev/articles/font-best-practices).
- Requests and rendering: [`AbortController`](https://developer.mozilla.org/en-US/docs/Web/API/AbortController), [`hydrateRoot`](https://react.dev/reference/react-dom/client/hydrateRoot), [pointer events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events/Using_Pointer_Events), [Intersection Observer](https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API).

Debounce, throttle, optimistic update, FLIP, retry with backoff and virtualization are common
engineering terms with no single standards document; the rows above describe them in this guide's
own words.
