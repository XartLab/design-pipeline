# Emil's UI tutorials and working references

Start with the symptom. Apply one exercise to the current component. These are Design Pipeline exercises based on the public articles linked below. See the [official demonstrations](https://aiforui.dev/skills), [bundled README](../vendor/emil-skills/upstream/README.md) and [MIT license](../vendor/emil-skills/upstream/LICENSE). The local references work offline.

## Decide which motion earns its place

[You Don’t Need Animations](https://emilkowal.ski/ui/you-dont-need-animations) · [Remove animations](../vendor/emil-skills/upstream/skills/remove-animations/UPSTREAM-SKILL.md)

Repeat the action with the keyboard, then try it once with a pointer. For a frequent action, try immediate state changes. For an occasional change of location, try a short transition that reveals the destination. Keep the version that preserves orientation without delaying the next input. Check reduced motion with the same task.

## Make a control respond to intent

[7 Practical Animation Tips](https://emilkowal.ski/ui/7-practical-animation-tips) · [Animation recipes](../vendor/emil-skills/upstream/skills/animate/RECIPES.md) · [Choreography recipes](../vendor/emil-skills/upstream/skills/choreograph/RECIPES.md)

Hover a toolbar tooltip, cross to its neighbor and leave the group. Guard against accidental entry and remove repeated waiting inside the group. Open a popover near both screen edges. Its origin should follow the trigger even when placement flips. Reverse during entry and confirm the next frame starts where the panel was. For Expo use the [native recipes](../vendor/emil-skills/upstream/skills/animate-expo/RECIPES.md) in the existing app.

## Keep a reveal registered

[The Magic of Clip Path](https://emilkowal.ski/ui/the-magic-of-clip-path) · [Prototype picker](../vendor/emil-skills/upstream/skills/prototype/PICKER.md)

For a comparison slider, give both layers identical bounds and cropping. Compute the handle fraction from the pointer relative to the track, clamped to zero through one. Clip the upper layer from the right by the remaining fraction. At the ends and midpoint check that a shared landmark stays fixed. Provide keyboard steps and a readable value.

## Stack notifications with variable content

[Building a Toast Component](https://emilkowal.ski/ui/building-a-toast-component) · [Sonner docs](https://sonner.emilkowal.ski/) · [Bundled API](../vendor/emil-skills/upstream/skills/ask-sonner/API.md)

Mix a short success message, a wrapping error and an action. In expanded mode position each item by the sum of preceding measured heights and gaps. Repeat after resizing and dismissing the middle item. In collapsed mode check the exposed edges and ensure hidden actions cannot steal focus. Verify dismiss, undo and announcements. Check the installed Sonner version before applying a recipe.

## Separate scrolling from dragging

[Building a Drawer Component](https://emilkowal.ski/ui/building-a-drawer-component) · [Gestures](../vendor/emil-skills/upstream/skills/gestures/UPSTREAM-SKILL.md)

Open a drawer with a long list and a text input. Scroll back to the top fast. Let that gesture finish before a fresh downward drag can dismiss the drawer. Test slow release, a short flick, cancellation and a visible software keyboard. Focus should stay reachable and return to the opener after dismissal.

## Build judgment with a controlled comparison

[Developing Taste](https://emilkowal.ski/ui/developing-taste) · [UI cheatsheet](../vendor/emil-skills/upstream/ui-cheatsheet.md) · [Review standards](../vendor/emil-skills/upstream/skills/review-animations/STANDARDS.md)

Choose a reference for one property, such as the contrast between a chart and its grid. Hold data, viewport and labels fixed. Vary only that property. Identify which value attracts attention first, what disappears and whether the change helps the reading task. Keep this comparison internal when the user already accepted the design.

## Turn a correction into a reusable rule

[Agents with Taste](https://aiforui.dev/agents-with-taste) · [Learn taste](../vendor/emil-skills/upstream/skills/learn-taste/UPSTREAM-SKILL.md)

Extract the situation, observed problem, preferred result and exception. When a live price badge collides with an axis label, keep the badge and hide only the overlapping tick label. With no collision, preserve the scale. Test both cases. Persist a preference only when requested and keep it scoped to the project.

## Diagnose the failure before tuning

| Symptom | Local reference | First comparison |
| --- | --- | --- |
| Number or button jumps | [Layout shift catalog](../vendor/emil-skills/upstream/skills/fix-layout-shift/CATALOG.md) | Compare cold load with interaction and cross a digit boundary. |
| Long or mixed text breaks a component | [Content stress cases](../vendor/emil-skills/upstream/skills/break-ui/CATALOG.md) | Try short, long and mixed-script labels at the smallest supported size. |
| Dropped frames | [Performance cheatsheet](../vendor/emil-skills/upstream/performance-cheatsheet.md) | Replay a fixed input with the expensive layer enabled and disabled. Measure rendering separately from data work. |
| Whole-codebase motion review requested | [Audit](../vendor/emil-skills/upstream/skills/improve-animations/AUDIT.md) and [plan template](../vendor/emil-skills/upstream/skills/improve-animations/PLAN-TEMPLATE.md) | Prioritize reproducible high-frequency problems. Keep the planning pass read-only. |
