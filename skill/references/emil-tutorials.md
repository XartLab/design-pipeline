# Emil's UI tutorials and working references

Start with the symptom. Apply one exercise to the current component. These are Design Pipeline exercises based on the public articles linked below. See the [official demonstrations](https://aiforui.dev/skills), [bundled README](../vendor/emil-skills/upstream/README.md) and [MIT license](../vendor/emil-skills/upstream/LICENSE). The local references work offline.

## Design judgment

Use this when choosing a direction or reviewing a detail. Apply it inside the current task. The user’s intent, accepted choices, accessibility needs and project conventions take priority.

### Emil’s design philosophy

The original [design engineering skill](../vendor/emil-skills/upstream/skills/emil-design-eng/UPSTREAM-SKILL.md#core-philosophy) describes three ideas. Here is how to use them.

- **Train observation.** Pick one detail in a reference and explain the effect it creates. Rebuild the relationship in the current project. A popover that seems attached to its trigger may owe that impression to the point it grows from. Copying its duration alone loses that relationship.
- **Make small interactions agree.** Check press, release, reversal, focus return and the next action as one sequence. A menu can open beautifully and still feel broken if the second click does nothing.
- **Treat beauty as a reason to choose a product.** Spend care on what people see before they customize anything and on the actions they repeat. A clear first chart and a quiet live update can earn more trust than a spectacular loading sequence.

### Codex’s design judgment

These are design preferences to test against the work. They are independent of Emil’s guidance and do not set acceptance criteria.

- **Choose what deserves the first glance.** On a live price screen I want the current value and the nearest change to read together. If the brightest mark is a decorative title, move some contrast to the data. On a launch poster I would give the title that contrast and let the data recede.
- **Give the work one recognizable detail.** In the EVA scope I would keep the phosphor trail because it shows time passing. I would keep the seven-segment numerals for the large fixed readout and use plain tabular digits for the ladder. Repeating the display face on every row slows comparison.
- **Use space to show relationships.** Let aligned numbers and shared units hold a dense book together. Leave a stronger gap at the spread, where the meaning changes. Keep a divider when removing it makes a value look attached to the wrong label.
- **Let the material have a consequence.** A glass effect can soften an old trace while leaving the live edge sharp. If it blurs the labels or makes two signals merge, confine it to the plot. A flat, precise plot is the better choice when exact comparison dominates.
- **Respect a quiet result.** When an interaction already lands cleanly, preserve it. If the user asks for more intensity, increase one meaningful contrast first, such as the difference between live and historical data. Check the busiest state before adding another layer.

### Review one decision

Use the current render or code and identify the evidence available. Name the intended first read, the competing cue and the smallest change worth making. Consider what would be lost. When the choice is unclear, compare one variable with the same content internally. A sound result can stay unchanged. Do not require a second render, approval step or score for every job.

For example, two labels clear the geometry check but the grid still draws the eye before the last trade. Keep the scale, lower the minor lines and retain stronger marks at the major intervals. If users need to interpolate exact values, test whether the lighter grid still supports that. Report the geometry result separately from this visual preference.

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
