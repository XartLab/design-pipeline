# Web Motion

A short guide to motion on interactive web pages: what makes a response feel physical, how to
build one without a library, and how `verify interaction` (a headless probe, built separately)
checks a page actually behaves the way its motion claims to.

## Motion as material

Treat motion as a property of the object, not a coat of paint over a static layout:

- **No opacity-only entrances.** If an element only fades in while its position, size and rotation
  stay fixed, nothing moved — the interface reported a state change without acting on it. A card
  that "enters" should travel, scale, or rotate into place; opacity may accompany that but must
  never carry it alone.
- **No linear easing for things that have mass.** A constant-velocity move looks like a slide
  projector, not an object responding to a force. Anything driven by a pointer, a state change, or
  a scroll position should accelerate and decelerate, because everything with mass does.

## Spring-damper basics

A spring-damper response is defined by three physical quantities:

- **stiffness** — how hard the spring pulls toward its rest value; higher means a faster, snappier
  approach.
- **damping ratio** — how quickly the oscillation loses energy, relative to critical damping for
  that stiffness and mass:
  - below 1: **underdamped** — overshoots the rest point, then settles through decaying oscillation;
  - exactly 1: **critically damped** — the fastest approach that never overshoots;
  - above 1: **overdamped** — approaches from one side, more sluggish the higher it goes.
- **mass** — how much the value resists acceleration; heavier mass makes the same stiffness feel
  slower and rounder.

A response also has a **rest value** and, for underdamped springs, an implicit **overshoot
limit** worth capping so a snappy interaction cannot fling an element far past its target.

### Typical UI ranges

Starting points to tune by eye, not physical constants:

| Feel | stiffness | dampingRatio | mass | reads as |
| --- | --- | --- | --- | --- |
| snappy | 300–500 | 0.6–0.8 | 0.5–1 | button press, toggle, small hover response |
| soft | 120–220 | 0.7–0.9 | 1–2 | card follow, panel open, drag release |
| heavy | 60–120 | 0.85–1.0 | 2–4 | large surface, page-level transition, hero element |

Snappy responses lean underdamped on purpose — a small overshoot reads as responsive; heavy ones
lean critical — a large element overshooting reads as an error.

## A minimal spring integrator

No animation library is required. Semi-implicit (symplectic) Euler with a fixed timestep is stable
enough for UI motion and fits in about twenty lines:

```js
function createSpring({ stiffness, dampingRatio, mass, restValue }) {
  let value = restValue;
  let velocity = 0;
  const dampingCoefficient = 2 * dampingRatio * Math.sqrt(stiffness * mass);

  return {
    setTarget(target, dt = 1 / 60) {
      // Update velocity first, then position, with the new velocity (semi-implicit): stable
      // while dt * sqrt(stiffness / mass) stays small, true for the ranges above.
      const springForce = -stiffness * (value - target);
      const dampingForce = -dampingCoefficient * velocity;
      const acceleration = (springForce + dampingForce) / mass;
      velocity += acceleration * dt;
      value += velocity * dt;
      return value;
    },
    get value() { return value; },
    get velocity() { return velocity; },
  };
}
```

This takes one fixed timestep per call; it is not itself a frame loop. Drive it from a
variable-rate `requestAnimationFrame` with a small time accumulator — step `setTarget` in fixed
`dt` increments until each frame's elapsed time is consumed, carrying the remainder forward,
rather than calling it once per frame with a hardcoded `dt`, which ties simulated speed to refresh rate.

## Stepped motion is a style, not an accident

Quantizing a spring's output — rounding `value` to a grid, or writing it to the DOM only every
Nth frame — produces a stuttering, low-frame-rate look. That is a legitimate choice for a
mechanical or retro feel, but it must be declared: a stepped response still needs to reach its
rest value and stop drifting, exactly like a smooth one; unintentional quantization is a bug.

## Self-contained pages

Runtime motion must not depend on the network being available or fast:

- no CDN-hosted script tags (bundle or inline any animation helper);
- no remote font loading at runtime (self-host or system-stack fonts);
- no runtime requests to any origin other than the page's own (or `file:`) during load or while an
  interaction is being driven — a stalled request can eat the exact frame a spring needed to update.

## How `verify interaction` checks this

`verify interaction` drives real input against a page (pointer sweeps, wheel, clicks) and samples
the target element every frame, then flags:

- `dead-interaction` — the input fired but the target's box and transform never changed;
- `no-settle` — the target is still moving more than the settle threshold after the declared
  settle window;
- `rest-drift` — the element claimed it would return to rest but the final position differs from
  the pre-input position;
- `linear-response` (warn) — a response declared as `spring` shows no overshoot and no
  acceleration/deceleration phase, i.e. it is linear in practice;
- `opacity-only` — opacity changed while the box and transform stayed fixed;
- `external-request` — any request during load or probing left the page's own origin;
- `scroll-never-started` (scroll probe) — with motion allowed, a scroll scene measures the same at
  every point of its progress from 0 % to 100 %;
- `scroll-never-rests` (scroll probe) — at a held scroll position the scene is still moving after
  the settle time, with motion allowed or under reduced motion.

Smooth scrolling (Lenis, Locomotive, ScrollSmoother, a hand-written lerp) eases toward the scroll
position, so it must converge inside the probe's settle: after `settleMs` (1200 ms by default) the
scene may still drift at most 2 px during the 300 ms rest window. With a per-frame lerp `k` at
60 fps a jump of `J` px leaves `J (1 - k)^72` to go after 1.2 s and drifts `J (1 - k)^72 (1 -
(1 - k)^18)` in the window, so the largest jump that still rests is about 250 px for `k` 0.06, 1000
px for 0.08 and 4600 px for 0.1 (a GSAP `scrub` lag of 1 s or less rests). One progress step of a
default probe on a scene three screens tall is about 300 px at 1440x900 (measured: a 0.06 lerp
drifted 2.2 to 2.6 px after a 300 px jump, 0.8 to 0.9 px after a 100 px one). Under `prefers-reduced-motion: reduce`
stop the easing (jump straight to the scroll position): the reduced pass allows 0.5 px.

Each finding operationalizes a rule above: `dead-interaction`/`no-settle` and the two scroll findings are "responses settle",
`rest-drift` is the rest-value guarantee, and the rest map to the material and self-contained-page rules.

## Gestures: drag, swipe and pull

A gesture is direct manipulation: while a finger or pointer is down the element is where the pointer
is, and when it lets go the element carries the pointer's speed on into a settle. Sources: MDN on
Pointer Events, `setPointerCapture`, `pointercancel` and `touch-action`; Apple's Human Interface
Guidelines on gestures and the WWDC 2018 talk Designing Fluid Interfaces. The formulas below are this
repository's own.

1. **Follow 1:1 while down.** Write the position straight to `style.transform` on a ref, with
   `transition: none` for the duration of the drag. Any smoothing, delay or transition between the
   pointer and the element reads as lag. Only a boundary changes the ratio (item 6).
2. **Capture the pointer.** On `pointerdown` call `setPointerCapture(event.pointerId)` and listen for
   `pointermove`, `pointerup`, `pointercancel` and `lostpointercapture` on the element. Treat
   `pointercancel` and `lostpointercapture` as the end of the gesture: settle from where it is, never
   leave the element parked mid-drag. Ignore any pointer that is not the first (`isPrimary`).
3. **Hand the axes to the browser before the touch starts.** `touch-action` is read when the touch
   begins and cannot change mid-gesture. A horizontal swipe sets `touch-action: pan-y` so vertical
   scroll stays native; a free drag sets `none`; a drag handle on a sheet sets `pan-x`. Add
   `user-select: none`; while dragging, text selection is off and the dragged element is `inert` (UC-34).
4. **Lock the axis once.** After the pointer has moved a few pixels (8 to 10 is a starting value to
   tune), compare `|dx|` and `|dy|`, lock to the larger and ignore the other axis until release.
5. **Measure velocity over a window.** Keep the last 100 ms of `(event.timeStamp, position)` samples
   and take the slope over them, in px/ms. The last two points alone are noise.
6. **Resist at the edges, do not wall.** Past a limit the element moves less than the pointer. For a
   distance `over` beyond the limit and a resistance scale `D` (often the element or container size)
   use `resisted = D * over / (over + D)`: it starts with slope 1, so there is no kink at the limit,
   and never passes `D`. Letting go past the limit settles back to it, with the release velocity as
   the settle's starting velocity.
7. **Land by projection, not by position.** On release compute where the motion would stop under
   friction, `end = position + velocity * tau` (an exponential decay of speed with time constant
   `tau`; choose `tau` per surface and keep it in tokens), then pick the snap point or the dismissal
   from `end`. A short fast flick then counts as much as a long slow drag; interface-defaults.md puts
   the dismiss speed near 0.1 px/ms as a starting value. Start the settle spring from the release
   position and velocity (let the integrator above be seeded with both), so the step at release is zero.
8. **Stay interruptible.** Touching the element during its settle grabs it: stop the settle, read the
   current value, and continue 1:1 from there. A settle that restarts from the old position, or that
   ignores the touch until it ends, is the failure `verify interrupt` reports.
9. **Give every gesture another way.** A button or key does the same job (UC-08); under
   `prefers-reduced-motion: reduce` the drag stays (it is the user's own movement) but the settle
   loses its overshoot and its travel.

Measure it with a motion probe: a `pointer-sweep` input with `expect.response: "spring"` reads
`responds`, `settleWithinMs` and `returnsToRest` (see the checks below), and `verify interrupt` grabs
the settle halfway. The pointer-to-element ratio during the drag, the projection and the edge
resistance are arithmetic on your own handler: test them as pure functions with the numbers above.
How the drag feels is judged on a real touch device.

## Slowed, frame-by-frame review

At speed the eye merges frames, and a slowed screen recording repeats and smears them. A page can
instead be stopped and stepped exactly: the Web Animations API (`document.getAnimations()`, then
`animation.pause()` and `animation.currentTime`) lets a script put every CSS transition, CSS animation
and `element.animate()` at any moment of its timeline and read the page there (MDN `getAnimations`; W3C
Web Animations).

`node <skill-root>/scripts/capture-motion.cjs lapse --url <page> --selector <trigger> --output <new-dir>`
starts the change, pauses what it began, seeks it frame by frame (60 fps by default, at most 240
frames) and writes `frames/*.png` cropped around the moving elements, `lapse.json` and `lapse.html`.
Open the viewer and play at 0.25x, 0.1x or 0.05x, step with the arrow keys, or scrub; it also shows
the progress curve and a contact sheet. Without `--selector` it reads the animations the page already
holds (motion on load). `--targets <n>` follows up to 12 elements, `--fps` changes the frame rate.

Measured in the report, per element: the declared timing (duration, delay, easing string,
properties), when it starts, how long it is active, when it reaches 50, 90 and 99 percent, the
fastest frame and where it falls, overshoot, stalls, single-frame spikes, and the standard easing and
length nearest to the frames. Findings carry their numbers: `lapse.arrives-at-full-speed`,
`lapse.stall`, `lapse.spike`, `lapse.overshoot`, `lapse.over-budget`, `lapse.long-tail`. For several
elements, `sequence` gives the order, the gaps between starts and the distinct curves and durations.

Judged in the viewer, and never reported as passed: whether the start reads as a response to the
input (movement should begin on the first frame after it), whether the arrival feels abrupt, whether
any frame shows something wrong (a flash, a clipped edge, a wrong origin), and whether simultaneous
elements read as one gesture. Then watch it at speed once, because slow is for finding faults and
speed is for judging feel.

It cannot seek motion that a script writes every frame (a `requestAnimationFrame` loop, a canvas, a
Rive or Lottie player): it stops with `NO_MOTION`. For those, record the result as video and read it
with `reference track-video`, which follows regions frame by frame and fits an easing.

## Provenance

The idea that interactive responses should have mass, damping and overshoot — rather than
settling linearly to a target — is adapted, in our own words, from the reference skill recorded at
`references/reference-skill-motion-web.md` (CC BY-NC 4.0, ideas only, no upstream code, text or assets used here); the integrator, ranges, and prose here are original.
