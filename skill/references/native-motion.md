# Native motion

Motion for native mobile apps (iOS, Android, Flutter, React Native) that matches the web version of
the same product. Sources: Rive documentation (runtimes for Apple, Android, Flutter, React Native and
web; state machines; data binding), LottieFiles documentation for the dotLottie players, Apple's
`UIAccessibility.isReduceMotionEnabled` and App Store Connect's Reduced Motion evaluation criteria,
Android's animator duration scale and `ValueAnimator.areAnimatorsEnabled()`, Flutter's
`MediaQueryData.disableAnimations` and React Native's `AccessibilityInfo`. Check each API against the
current documentation of the version you ship; platforms rename and deprecate.

## 1. Decide once, in the web vocabulary

The decision (purpose, frequency, budget, curve, duration, interruption, exit) is made by
[animation thinking](animation-thinking.md) and
[animation opportunity and review](animation-opportunity-and-review.md), in the project's motion tokens,
and does not change by platform. Native work is a translation of those tokens. Keep one token file
(durations in ms, easings as four-number cubic Beziers, springs as stiffness, damping ratio and mass)
and generate the platform constants from it; do not retype numbers per platform.

| Token | Web | iOS | Android | Flutter | React Native |
| --- | --- | --- | --- | --- | --- |
| Cubic Bezier `(a, b, c, d)` | `cubic-bezier(a,b,c,d)` | `CAMediaTimingFunction(controlPoints: a, b, c, d)`; SwiftUI `.timingCurve(a, b, c, d, duration:)` | `PathInterpolator(a, b, c, d)`; Compose `CubicBezierEasing(a, b, c, d)` | `Cubic(a, b, c, d)` | `Easing.bezier(a, b, c, d)` |
| Spring | integrator in [web-motion.md](web-motion.md) | SwiftUI `.spring(response:dampingFraction:)`; UIKit spring timing | `SpringForce` and Compose `spring(dampingRatio, stiffness)` take stiffness and damping ratio | `SpringDescription(mass, stiffness, damping)` | `Animated.spring` |

The spring rows are not interchangeable numbers. Compose and Android's `SpringForce` use stiffness and
damping ratio as the web table does; SwiftUI takes a response (an approximate duration) and a damping
fraction. A starting conversion is `response = 2 * pi * sqrt(mass / stiffness)`, with the damping
ratio carried over; check it by eye and by the parity read in section 5.

## 2. Which runtime

| The motion is | Use | Why |
| --- | --- | --- |
| An ordinary state change: press feedback, a sheet, a list insert, a fade | The platform's own animation (UIKit or SwiftUI, Compose or the View system, Flutter animations) | No file to ship, system speed settings and reduced motion apply for free |
| Designed, state-driven or data-bound: a toggle with states, a character that reacts, a progress mascot | Rive | State machines and data binding are the model; the runtimes cover Apple, Android, Flutter and React Native |
| A linear timeline designed in After Effects: an onboarding loop, an icon, a success mark | Lottie or dotLottie | Play, pause and progress control are enough; dotLottie adds themes and state machines |

Resolve effects before promising them: `node <skill-root>/scripts/effect-runtime.cjs --effects <ids> --runtimes rive-runtime`
(or `lottie-thorvg`) reports native, composed, shader or bake per effect from
[effect-catalog.md](effect-catalog.md). An effect that bakes is a frozen video in a live component; most After
Effects effects are dropped on a Lottie export, and Rive's vector feathering needs its own renderer
rather than the Canvas2D one. `velato` is the Rust renderer for Lottie and has gaps (position keyframe
easing and time remapping); do not choose it for a native app without checking.

## 3. Reduced motion

Respect the setting, and respect it while the app runs, not only at launch.

| Platform | Read it | Change notification |
| --- | --- | --- |
| iOS | `UIAccessibility.isReduceMotionEnabled`; SwiftUI `@Environment(\.accessibilityReduceMotion)` | `UIAccessibility.reduceMotionStatusDidChangeNotification` |
| Android | "Remove animations" sets the animator duration scale to 0: `ValueAnimator.areAnimatorsEnabled()`, or `Settings.Global.ANIMATOR_DURATION_SCALE` | A content observer on that setting |
| Flutter | `MediaQuery.of(context).disableAnimations` | Rebuilds with `MediaQuery` |
| React Native | `AccessibilityInfo.isReduceMotionEnabled()` | `AccessibilityInfo.addEventListener("reduceMotionChanged", ...)` |

What to do when it is on follows Apple's criteria: motion that spins, scales or sweeps across the
periphery is the problem, and a cross-fade or no movement replaces it; animations that carry
information stay in a calmer form, because removing every animation can make the app harder to
understand. Duration-scaled platform animations end at once; a Rive or Lottie player is not scaled by
that setting, so check the flag yourself and show the end state (Lottie: set progress to 1 and do not
play; Rive: set the state machine to its final state or do not advance it), and replace a looping
decoration with its still frame. On Android check on a device, because React Native's flag has not
always followed "Remove animations".

## 4. Cost

A frame is 16.7 ms at 60 Hz and 8.3 ms at 120 Hz. Pause a Rive or Lottie player when it is off screen
or the app is in the background, do not loop one on a persistent element (the subtract pass in section 6
of the review guide applies), and release it with its screen. Lottie on Android has a render mode
(software, hardware or automatic); measure on a mid-range device before forcing one.

## 5. Parity with the web version

The web side is measured by `capture-motion.cjs lapse`, which gives the active time, the times to 50,
90 and 99 percent and the fitted easing. Read the native side the same way: record the same
interaction on the device (a 60 fps screen recording) and follow the element with
`designer-pipeline reference track-video --path <video> --output <new-dir> --frames <a-b> --track <name=x,y,w,h>`,
which writes per-frame positions, holds and an easing fit. Then compare the two in a table:

| Quantity | Web (`lapse.json`) | Native (`track.json`) | Starting tolerance |
| --- | --- | --- | --- |
| Active time | `activeMs` | frames from first change to hold, at the recording's frame time | one frame (16.7 ms) |
| Fitted easing | `fit.ease` | `ease fit` | same family |
| Distance | `travel.px` | tracked displacement | 2 px |

A difference larger than the tolerance is a finding with its measured values. The tolerances are
starting values, and a recording adds one frame of uncertainty at each end. Whether the two feel the
same is judged on both devices.

## 6. Interruption on native

Interruptible means a new input mid-motion continues from the current value. UIKit: start the new
animation with `.beginFromCurrentState`, or drive a `UIViewPropertyAnimator` and reverse or retarget it.
Compose: `Animatable.animateTo` continues from the current value; `animate*AsState` retargets.
Android views: `ObjectAnimator` and `SpringAnimation` can be reversed or retargeted from their current
value. Flutter: an `AnimationController` driven from its current value. Rive: change the state machine
input; the transition runs from the current pose. Test it by interrupting at half way on the device;
`verify interrupt` is a web tool and does not reach a native app.

## 7. What is measured and what is judged

Measured: the token translation (a unit test that every generated constant equals its token), the
parity table above, the reduced-motion branch (a test that sets the flag and asserts the end state),
and `effect-runtime.cjs` levels. Judged: whether the spring feels right under a thumb, whether a Rive
or Lottie asset matches the web art, and whether the reduced version still explains the change. A
passing check is Component Conformance, never Visual Acceptance.
