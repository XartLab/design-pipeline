# Full frontend procedures

<!-- Generated from commands.json by scripts/build-commands.cjs. -->

Use one heading for a requested audit, specification or broader deliverable. Keep reviews read-only unless the user asks for edits.

## build

Deliver: The change, plus measured checks reported separately from the owner's visual acceptance.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command build [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Run `designer-pipeline next --project-root . --deliverable ui` (or web, film, edit). Without --tier it starts quick. A ui or web project first asks for a design-system decision; references/stages.md, Decision request files, has the short form for building from scratch.
2. Follow each returned action. Use the project's existing tokens, components and helpers before writing new ones.
3. Report the checks and ask the owner to accept the result; a passing check is not visual acceptance.

## motion

Deliver: Either no animation with the reason, or the implementation with the curve and duration taken from the project's tokens.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command motion [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Use the passage relevant to this request in `<skill-root>/vendor/emil-skills/upstream/skills/animate/UPSTREAM-SKILL.md` before choosing an approach. Apply it within the project's constraints. Distinguish design judgment from measured behavior.
2. Read `designer-pipeline skill --reference animation-thinking --list`, then only the sections for this decision; for ordinary state changes also `ui-transition-rules`.
3. Decide in order: should it move at all (frequency), purpose, properties (transform and opacity first), curve, duration, interruption, exit.
4. Take curves and durations from the project's motion tokens; never invent a cubic-bezier.
5. Implement it, then run `/design-pipeline:interrupt` on the page to check it can be interrupted.
6. Second reference: the heading that matches this request in `<skill-root>/vendor/interface-discipline/upstream/skills/better-motion/UPSTREAM-SKILL.md`. Project tokens, an earlier decision and a measured result win over it.

## break

Deliver: A fix list: scenario, what broke (measured), the fix.

Computed job: every result is measured; report the numbers.

Steps:

1. Use the passage relevant to this request in `<skill-root>/vendor/emil-skills/upstream/skills/break-ui/UPSTREAM-SKILL.md` before choosing an approach. Apply it within the project's constraints. Distinguish design judgment from measured behavior.
2. Choose the scenarios before rendering: walk `<skill-root>/vendor/interface-discipline/upstream/skills/break/scenarios.md` and keep only the axes whose cue matches what the component accepts (a fixed label never gets the long-text axis, a text input never gets item quantity). Write the kept scenarios one line each and the dropped axes with one reason, so a wrong inference is cheap to catch. This decides which axes count; the next steps supply the content, and a finding on a dropped axis is left out of the fix list.
3. Run `designer-pipeline verify interaction --page <page.html> --stress`. After the normal audit it lengthens prose and labels 2.5x, turns every fourth cell or list item into one unbroken word and numbers into 9,999,999, then reads only what that newly breaks (overflow, clipping, truncation with no way back).
4. For worst cases the stress pass cannot produce (empty lists, missing fields, one-letter names, non-Latin text), pick them from `designer-pipeline skill --reference worst-case-content --list`, render them as a fixture page and run the same command on it.
5. Report a fix list: scenario, what broke (measured), the fix, and the owner of the break (`better-typography`, `better-layout`, `better-writing`). A scenario without evidence is not covered.
6. Second reference: the heading that matches this request in `<skill-root>/vendor/interface-discipline/upstream/skills/break/UPSTREAM-SKILL.md`. Project tokens, an earlier decision and a measured result win over it.

## review

Deliver: A Before / After / Why table, one row per issue, hard problems first.

Judged job: say which findings are judgment; nothing here is measured.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command review [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Read `designer-pipeline skill --reference anti-slop-review --section boundary`; run the mechanical lint the review names when a page or URL is available.
2. Sort findings into hard (accessibility, interaction, responsive, motion safety), contextual (needs a product reason) and preference (advisory).
3. For a judged review the owner or the request asks to be thorough about, run the multi-model critique in `designer-pipeline skill --reference anti-slop-review --section multi-model-critique`: the same reviewer prompt through at least two independent reviewers, each blind to the others, merged into Agreed, Contradictions and One reviewer. Contradictions go to the owner side by side, never averaged.
4. Answer with one Before / After / Why table, hard first. Do not edit until the user picks rows.
5. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/ui-cheatsheet.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.
6. Second reference: the heading that matches this request in `<skill-root>/vendor/interface-discipline/upstream/skills/better-interface/UPSTREAM-SKILL.md`. Project tokens, an earlier decision and a measured result win over it.

## interrupt

Deliver: Per animation: interruption result (measured position jump, restart, dropped input) and the fix.

Computed job: every result is measured; report the numbers.

Steps:

1. Use the passage relevant to this request in `<skill-root>/vendor/emil-skills/upstream/skills/interrupt-ui/UPSTREAM-SKILL.md` before choosing an approach. Apply it within the project's constraints. Distinguish design judgment from measured behavior.
2. Run `designer-pipeline verify interrupt --url <page> --output .design-pipeline/interrupt.json` (add `--selector <css>` to limit it to some triggers). It finds buttons, toggles and hover transitions itself; no probe file.
3. For each animated element it runs the change to the end and closed again, then again reversed halfway through its travel (Escape when a modal covers its trigger), and samples every frame. A jump is a frame-to-frame step over 3x the faster of the opening and closing speeds and over 4 px (or opacity over 0.15); reaching the end sooner than the uninterrupted run is a snap even under that limit.
4. Use a local demo with safe controls. If no reversal was measured, report unmeasured and check the selector and viewport. List one-way controls separately. Report each measured animation as passed or give the finding (snapped-to-end, snapped-to-start, jump, ignored) with its measured values and fix. Keyframe animations usually snap; CSS transitions and retargeting springs do not. A carry past the reversal that slows and comes back smoothly (a retargeting spring) passes; a run-on that holds at the end (0.98 or more for two frames) or comes back covering 0.7 of the span in two frames or fewer is ignored, and that return is a jump even when the closing animation itself jumps.
5. Fix the failing ones, then run the same command again; report the before and after counts.

## shift

Deliver: Per width: CLS, each shift with its score, what moved, the cause (content inserted above, an image without reserved size, a font swap) and the fix, with the screen before and after.

Computed job: every result is measured; report the numbers.

Steps:

1. Use the passage relevant to this request in `<skill-root>/vendor/emil-skills/upstream/skills/fix-layout-shift/UPSTREAM-SKILL.md` before choosing an approach. Apply it within the project's constraints. Distinguish design judgment from measured behavior.
2. Run `designer-pipeline verify shift --url <page> --frames .design-pipeline/shift --output .design-pipeline/shift.json`. It loads the page on a slow 4G network at 390 and 1280 px (`--widths` to change) and records every layout shift until the page has been still for 2 s.
3. Each shift comes with what moved and its cause, worked out from what changed just before it above the moved element: content inserted, an image or video that got its size on load, or a font that finished loading. `--frames` saves the screen just before and after each shift.
4. A session CLS of 0.001 or more fails by default, including accumulated small shifts; pass `--max-cls 0.1` to accept Web Vitals' "good". Report per width: CLS, and per shift its value, cause, fix and the frame pair.
5. Each width also lists the font files the page transferred with their bytes, and how many distinct characters the page renders, so a reader can judge subsetting (a 100 KB font for 40 characters is not subset). `--max-font-kb <n>` fails a width whose font bytes exceed n; without it font bytes are reported, never failed.
6. Fix the causes (reserve the size, put late content below, match the fallback font), run the same command again and report CLS before and after at each width.

## quiet

Deliver: Per animation: kept (with its purpose), reduced (old value to new value) or deleted (with the code that waited for it), the cleanup done, and the page re-measured before and after.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command quiet [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Use the passage relevant to this request in `<skill-root>/vendor/emil-skills/upstream/skills/remove-animations/UPSTREAM-SKILL.md` before choosing an approach. Apply it within the project's constraints. Distinguish design judgment from measured behavior.
2. Read `designer-pipeline skill --reference animation-opportunity-and-review --section 6-subtract-pass` and, for the visual side, `designer-pipeline skill --reference refine-intents --section quieter`. Name the visitor mode first; quieter means different things for Persuade and Operate.
3. Take the numbers before touching anything: `designer-pipeline verify interaction --page <page.html>` (`audit.motion-properties`, `audit.reduced-motion`) and per trigger `node <skill-root>/scripts/capture-motion.cjs lapse --url <page> --selector <trigger> --output .design-pipeline/lapse-<name>` for active time and, with `--targets`, the start gaps of a group. Over 300 ms, a stagger step over 80 ms or a spread over 300 ms are the measured reduce candidates.
4. Walk the decision tree of the subtract pass for every animation: delete, reduce or keep. Reduce, do not redesign. Check the hazards before each deletion (hidden start states, `transitionend` waits, exits that delay unmount, focus moved after motion, tests that wait for classes).
5. Delete the orphans (`@keyframes`, utilities, presence wrappers, imports) and grep each removed name. Run the same measurements again and report before and after. List two to five animations kept with the purpose that kept them, the badly built ones for `/design-pipeline:review-motion`, and what needs a human on a device.

## choreograph

Deliver: A choreography table (member, start, delay, duration, curve, origin) taken from the project tokens, the implementation with one owner, and the slowed lapse report with the measured start gaps, end time and distinct curves.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command choreograph [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Use the passage relevant to this request in `<skill-root>/vendor/emil-skills/upstream/skills/choreograph/UPSTREAM-SKILL.md` before choosing an approach. Apply it within the project's constraints. Distinguish design judgment from measured behavior.
2. Read `designer-pipeline skill --reference animation-opportunity-and-review --section 7-choreographing-several-elements` and `designer-pipeline skill --reference ui-transition-rules --section tr-04--entrance-and-exit-have-one-coordination-owner`. If whether the group should move at all is not settled, run `/design-pipeline:motion` first.
3. Describe which parts move together, overlap or wait, including the still reference. Use one timeline. Only stagger when the sequence conveys meaning. Use the project's timing family. Frequent controls and keyboard actions respond immediately.
4. Implement it with one owner: a parent state or one timeline starts every member in the same turn, nothing starts itself on mount. Reversing retargets every member together; reduced motion drops stagger and travel for one opacity change.
5. For requested timing evidence, use `node <skill-root>/scripts/capture-motion.cjs lapse --url <page> --selector <trigger> --targets <n> --output .design-pipeline/lapse-<name>`. Compare actual starts, ends and interruption against the chosen relationship. A simultaneous change has no stagger budget. Check interrupted transitions with `designer-pipeline verify interrupt --url <page> --selector <trigger>`.
6. Report measured and judged apart. Watching `lapse.html` at 0.25x and then at speed, to decide whether the group reads as one gesture, is judgment and stays "not verified" until the user accepts it.

## gestures

Deliver: The gesture implemented 1:1 with pointer capture, axis lock, velocity projection, edge resistance and an interruptible settle; the arithmetic as tested pure functions; the probe and interrupt reports. Feel is left to a touch device.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command gestures [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Use the passage relevant to this request in `<skill-root>/vendor/emil-skills/upstream/skills/gestures/UPSTREAM-SKILL.md` before choosing an approach. Apply it within the project's constraints. Distinguish design judgment from measured behavior.
2. Read `designer-pipeline skill --reference web-motion --section gestures-drag-swipe-and-pull` and `designer-pipeline skill --reference mobile-web --section 4-tap-latency-and-touch-action`; for sortable lists also the `insertionIndex` and `neighbourShift` rows of `designer-pipeline skill --reference math-first-rules --list`.
3. Decide before coding: the axes (and so `touch-action`), the limits and snap points, what dismisses (distance or speed, about 0.1 px/ms as a starting value), the friction time constant and the settle spring, all in the project's tokens, and the button or key that does the same job.
4. Write the arithmetic as pure functions and test them with properties: edge resistance `D * over / (over + D)` has slope 1 at the limit and stays under `D`; the projected end is `position + velocity * tau`; the snap or dismissal choice reads the projected end, not the position; the settle starts from the release position and velocity, so the step at release is zero.
5. Implement on pointer events with `setPointerCapture`, `transition: none` while down, `pointercancel` and `lostpointercapture` treated as release, and a grab during the settle. Then measure: a motion probe in `interaction.json` (`input: pointer-sweep`, `expect.response: "spring"`; shape in `designer-pipeline skill --reference workflow-web --list`) run with `designer-pipeline verify interaction --probe interaction.json`, `designer-pipeline verify interrupt --url <page> --selector <trigger>` for the settle, and `designer-pipeline verify interaction --page <page.html>` for hit areas and reduced motion.
6. Report the property tests and measurements apart from the judged parts: how it feels under a finger and whether the edge resistance reads as natural, both on a real touch device.

## toast

Deliver: Toast behaviour decided and implemented: kind and dismiss time from the rule model, placement, stacking, pause-and-resume timer, swipe dismissal and the live region; measured checks listed apart from the hand tests (screen reader, touch).

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command toast [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Use the passage relevant to this request in `<skill-root>/vendor/emil-skills/upstream/skills/ask-sonner/UPSTREAM-SKILL.md` before choosing an approach. Apply it within the project's constraints. Distinguish design judgment from measured behavior.
2. Ask the rule model whether it is a toast: `node -e "console.log(require('./skill/tools/rule-model/rule-model.cjs').chooseFeedback({ cause: 'own-now', need: 'none' }))"` with the real cause and need. A kind other than a toast (inline, notification, confirm-before, badge), or null, is the answer; say so and stop.
3. Read `designer-pipeline skill --reference toast --list`. Fix the placement (one fixed place, inside the window less 16 px, above sticky bars and the safe-area inset; `placeOverlay` computes the rect), the stack cap, and the dismiss time from the kind (an action or error never times out; a timed toast lasts at least 5 s, UC-19).
4. Implement: an empty live region in the page at load with `role="status"` (`alert` only for an error that must interrupt), no focus taken, a timer that pauses on hover, focus and a hidden document and resumes with the time left, swipe dismissal per `designer-pipeline skill --reference web-motion --section gestures-drag-swipe-and-pull`, a named close button of at least 24 px, and enter and exit from the project tokens with an opacity-only reduced-motion form.
5. Measure with a probe: `audit.overlay-room` (`declare.overlays` with the trigger, the toast selector, `action: "click"`, the sticky bars), `audit.target-size`, `audit.reduced-motion`, `audit.motion-properties` through `designer-pipeline verify interaction --probe interaction.json`; then `designer-pipeline verify interrupt --url <page> --selector <trigger>` and `node <skill-root>/scripts/capture-motion.cjs lapse --url <page> --selector <trigger> --output .design-pipeline/lapse-toast` for the enter and exit curve.
6. Report those apart from the hand tests that stay judgment: announcement by a real screen reader, pause and resume of the timer, swipe on a touch screen, and how the placement looks.

## type

Deliver: A type specimen page: each style at its size with leading, its ratio to the step below and its measure in characters, the families with measured glyph coverage of the real copy; then measured findings with fixes, and judged notes apart.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command type [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Fonts first: `designer-pipeline fonts query --text-file <real copy> [--style <style>]` lists the families whose measured cmap covers every character, with the missing ones for near misses. For Chinese or Japanese also read `designer-pipeline skill --reference cjk-typography --section system-font-default-and-project-choice` and `--section size-line-height-and-measure`.
2. Scale by arithmetic: take the sizes from the tokens, DESIGN.md or `designer-pipeline reference extract --url <page> --output .design-pipeline/type`, compute each step's ratio to the one below and compare with the presets in `references/scales.json` (`major-third` 1.25, `perfect-fourth` 1.333). Report the ratios; name merged steps and mixed ratios. Choosing the ratio stays the owner's.
3. Tracking and leading by size: compute them with `tools/scale-model` instead of choosing per style. `tracking(size, curve)` gives letter-spacing in em from `a + b * e^(c * size)` (preset `inter-dynmetrics` for Inter; take the family's own numbers when it publishes them; `cjk-no-tighten` holds Chinese and Japanese at 0 or above). `leading(size, { body, display })` gives line-height falling linearly from the body ratio to the display ratio. Write the values into the tokens; picking the two leading points stays the owner's. Text wrap by use: `text-wrap: balance` for headings and short centred text, `pretty` for paragraphs, neither for numbers, code or single-line labels.
4. Measure on the page: `designer-pipeline verify interaction --page <page.html> --fonts <family,...>` checks the family (`audit.font-family`), its loading (`audit.font-loading`) and the size floor. In the written probe set `thresholds.fontSizes` to the scale and `maxLineCh` and `minLineHeight` to the project's measure and leading, declare `bodyText`, `numbers`, `wrapText`, `headings` and `typeCurve` (the selectors with the tracking and leading curves from the previous step), and run it with `--probe`: off-scale sizes, measure (`audit.line-length`), leading (`audit.line-height`), tracking and leading off the curve (`audit.type-curve`), tabular figures, wrap and last lines become measured.
5. Render the specimen as one HTML page from the tokens with the product's own copy, run the same probe on it, and report: the specimen, the measured findings with values and fixes, then judged notes (pairing, voice, weight contrast).
6. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/ui-cheatsheet.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.
7. Second reference: the heading that matches this request in `<skill-root>/vendor/interface-discipline/upstream/skills/better-typography/UPSTREAM-SKILL.md`. Project tokens, an earlier decision and a measured result win over it.

## color

Deliver: A palette table: every text and mark colour against each ground it sits on, its contrast ratio in each theme and pass or fail against 4.5:1 or 3:1; neutral chroma; then a fix list with before and after ratios, and judged notes on roles and mood apart.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command color [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. With a design-system package run `designer-pipeline design-system check --project-root .`: it measures every `contrast` pair of `tokens.json` in every theme, names `on-<fill>` and focus-ring colours no pair measures, and reports `out-of-gamut` oklch values. Without one, write the roles and pairs first as `designer-pipeline skill --reference design-system-package --section tokensjson` describes.
2. On a rendered page run `designer-pipeline verify interaction --page <page.html>` for text and hover/focus contrast (`audit.text-contrast`, `audit.state-contrast`); declare `neutralSurfaces` with the owner's `maxChroma` in the written probe and rerun with `--probe` to measure tinted greys (`audit.neutral-gray`). To start from a reference site, `designer-pipeline reference extract --url <url> --output .design-pipeline/palette` gives its measured roles.
3. Data and status colours are marks: add each as a contrast pair with `min: 3` against its ground. A state or series told apart by hue alone also gets a shape, icon or label (judged). Dark mode is its own theme, measured on its own, never an inversion. Text that sits on a coloured fill and should read as a lighter tint of it (a badge, a chip, a label on a chart band): prefer `mix-blend-mode: plus-lighter` on a light text colour over lowering its opacity. Opacity mixes the text toward the fill and goes muddy; plus-lighter adds the text to the fill, so it behaves like light (Emil Kowalski, 2026-12-15). Measure the result with `audit.text-contrast` on the rendered page, since the blend changes the colour that reaches the eye.
4. For each failing pair compute the nearest passing colour by moving OKLCH lightness only (hue and chroma kept) and give its ratio. Report the palette table, then the fixes, then the judged notes.
5. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/ui-cheatsheet.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.
6. Second reference: the heading that matches this request in `<skill-root>/vendor/interface-discipline/upstream/skills/better-colors/UPSTREAM-SKILL.md`. Project tokens, an earlier decision and a measured result win over it.

## surfaces

Deliver: A layer map (ground, panel, raised, well, overlay) with each surface's fill, edge, shadow and radius; measured nesting, radius, neutral and layer-contrast findings with fixes; the computed elevation tokens; judged elevation notes apart.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command surfaces [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Read `designer-pipeline skill --reference interface-defaults --section surfaces`; for a layered, quiet product UI also `--reference tactile-product-ui --section 3-surfaces-take-their-look-from-their-parent`.
2. Run `designer-pipeline verify interaction --page <page.html>`, then declare in the written probe: `radiusPairs` (each rounded surface inside a rounded one; inner must equal outer minus inset, `audit.nested-radius`), `scales` for `border-radius` with the radius tokens, `neutralSurfaces` with the owner's `maxChroma`, and `overlays` for menus and popovers (`audit.overlay-room`); run it again with `--probe`.
3. Elevation steps from one light: compute them with `tools/scale-model` `elevation({ levels, base, ratio, angle })` (each level base * ratio^(n-1) px high, a key and an ambient shadow falling at one angle, blur growing with height) and write the `css` of each level into the elevation tokens. Then measure: `designer-pipeline composition capture --url <page> --output .design-pipeline/surfaces`, `designer-pipeline reference measure-pixels --path .design-pipeline/surfaces/screenshot.png --region <x,y,w,h>` across each layer edge for the exact fills, and compute the contrast between adjacent layers. In a dark theme each step up must be lighter, separated by fill or a hairline edge rather than a deeper shadow.
4. Report the layer map, the measured findings with fixes, then judged notes: shadow direction and softness, cards inside cards, borders doubled by shadows.
5. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/ui-cheatsheet.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.
6. Second reference: the heading that matches this request in `<skill-root>/vendor/interface-discipline/upstream/skills/better-ui/UPSTREAM-SKILL.md`. Project tokens, an earlier decision and a measured result win over it.

## components

Deliver: A component spec: anatomy, variants, sizes and every state in one matrix, each part bound to tokens, with a preview page of variant x state; then the measured state checks (contrast, focus, hit area, room, fit) with fixes, and judged notes apart.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command components [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Find before drawing: read `designer-pipeline skill --reference component-capabilities --section public-lifecycle` and the project's design-system package; reuse an existing component or a catalogued source before designing a new one.
2. Write the spec: parts (container, label, icon, indicator), variants, sizes, and the states it has (default, hover, focus-visible, pressed, selected, disabled, loading, error), each part bound to tokens. One `preview.html` shows every variant in every state, laid out as `designer-pipeline skill --reference design-system-package --section layout` describes. Record the component's metadata in the project's `design-lint.json` under `components`: `whenToUse`, `whenNotToUse`, `aliases`, `replaces` (the bare HTML tags it stands in for, such as `button`), `source` (its own folder) and `limits` (for example one primary per file). Agents read it with `node <skill-root>/tools/design-lint/design-lint.cjs --root <project>` `--explain <Component>` before choosing a component, and the lint enforces it.
3. Judged, not measured: look for an implicit state machine. List the booleans that together encode one state (`isLoading`, `isError`, `isOpen`, `hasData`, `disabled`), the impossible combinations they allow (loading and error at once, open and disabled), and replace them with one explicit state (`idle | loading | error | ready`) whose transitions are listed; use pstack's `/statechart` if it is available. Report this as judgment: no check can tell that two flags are one state.
4. Measure the preview: `designer-pipeline verify interaction --page <preview.html>` checks state contrast and focus rings (`audit.state-contrast`) and hit areas (`audit.target-size`, `audit.control-gap`). In the written probe declare `stateRooms` (the box must not change between states), `scales` for padding and radius, `radiusPairs`, and `metamorphic` (`density-ordered` across sizes, `text-fits` with long labels); run it again with `--probe`. With a package, also `designer-pipeline design-system check --project-root .`.
5. Lint the source: `node <skill-root>/tools/design-lint/design-lint.cjs --root <project>` reports, with file and line, literal colours outside the token files, spacing, radius and font sizes off the scale (with the nearest step), primitive tokens used in components, bare HTML where the component exists, and limits broken. It needs no browser and finishes in under a second, so run it after every edit; exit 2 means findings.
6. Report the spec and preview, the measured results with fixes, then judged notes (too many variants, naming, two variants that should be one, flags that encode one state).
7. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/ui-cheatsheet.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

## craft

Deliver: For a review, show Before, After and Why for each finding. For a requested audit, report the relevant measurements separately from visual judgments.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command craft [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Use the passage relevant to this request in `<skill-root>/vendor/emil-skills/upstream/skills/emil-design-eng/UPSTREAM-SKILL.md` before choosing an approach. Apply it within the project's constraints. Distinguish design judgment from measured behavior.
2. For feedback, give a Before, After, Why table and stop. For an audit, scope it to the requested surface and read `designer-pipeline skill --reference ui-craft-sources --section measured-audit` (what the browser decides) and `designer-pipeline skill --reference ui-craft-sources --section review-checklist` (the UC rows nothing measures). For CSS items read `designer-pipeline skill --reference good-css --section interaction--8` and `--section scroll-and-viewport--6`; for the order of finishing work, `designer-pipeline skill --reference refine-intents --section Polish`.
3. Measure first: copy the probe `designer-pipeline verify interaction --page <page.html>` writes next to the page to a new name and run that copy with `--probe` (a rerun of `--page` overwrites the written one), adding the declarations each `not-declared` coverage entry asks for that the surface needs (`declare.touch`, `declare.stateRooms`, `declare.controlContainers`, `declare.stacks`, `declare.wrapText`, `declare.scales`). Add `--stress` for the worst-case content pass. Every finding carries its audit code, viewport, measured value and fix.
4. Walk the UC rows that apply and mark each one measured (name the audit code that covers it, for example UC-08 focus: `audit.state-contrast`; UC-04 interruption: `designer-pipeline verify interrupt --url <page>`; UC-06 reduced motion: `audit.reduced-motion`), judged (read from the render or source, say what was looked at), or not applicable (say why). A row with neither a measurement nor a stated judgment is not covered.
5. For a judgment call, use `designer-pipeline skill --reference emil-tutorials --section design-judgment`. Distinguish Emil’s principles from the reviewing model’s preference. Tie the recommendation to an observable detail, explain the tradeoff and keep working choices intact. Do not turn a preference into an audit failure.
6. Deliver one fix list in two parts, kept apart: Measured (code, value, threshold, fix) and Judged (UC id, observation, fix, severity). End by saying which checks could not run. The result is Component Conformance evidence; it never claims Visual Acceptance, and a clean audit does not mean the surface is finished.

## polish

Deliver: A before and after table for the last ten percent of one surface: measured details with values before and after the fix, then the judged details fixed or recorded with a reason.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command polish [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Check the starting conditions in `designer-pipeline skill --reference refine-intents --section Polish`: the path works end to end and the direction is right. If either fails, stop and say so; polish never changes the concept.
2. Measure the small details with a copy of the probe `designer-pipeline verify interaction --page <page.html>` writes (run it with `--probe`): hit areas and spacing (`audit.target-size`, `audit.control-gap`, `audit.control-inset`), focus and hover contrast (`audit.state-contrast`), controls that resize between states (`audit.state-room`), hover gating and tap highlight (`audit.touch-hover`), balanced headings and orphans (`audit.text-wrap`, `audit.last-line`), spacing and radius on the project scale (`audit.scale-adherence`, `audit.nested-radius`), number alignment (`audit.tabular-numbers`). Keep the first run's report as the before.
3. Walk the path with mouse, keyboard and touch for what no audit decides: press and busy feedback, empty, loading and error states, copy and terms. Take the rules from `designer-pipeline skill --reference interface-defaults --section forms-and-feedback`, the same guide's `--section waiting`, and the UC rows of `designer-pipeline skill --reference ui-craft-sources --section review-checklist`; note each as judged.
4. Fix across the whole path at one bar, touching only the target, then run the same probe again. Deliver a table: detail, before (measured value or judged observation), after, and the rows left open with the reason. Visual Acceptance stays with the owner.
5. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/ui-cheatsheet.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

## forms

Deliver: A field-by-field table for one form (and each of its states: empty, invalid, busy, success): measured values from the browser, judged items, and the fix for each.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command forms [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Read what forms are held to: `designer-pipeline skill --reference interface-defaults --section forms-and-feedback`, UC-12, UC-16, UC-33 and UC-40 in `designer-pipeline skill --reference ui-craft-sources --section review-checklist`, and `designer-pipeline skill --reference mobile-web --section 3-input-zoom-and-the-16px-rule` for keyboard type and zoom.
2. Measure with a copy of the probe `designer-pipeline verify interaction --page <page.html>` writes (run with `--probe`, add `--stress` for long values and long error text): field and button size and spacing (`audit.target-size`, `audit.control-gap`), field stack gaps (`declare.stacks` with `audit.layout-gap`), focus ring and error-text contrast (`audit.state-contrast`, `audit.text-contrast`), a submit button that keeps its width idle versus busy (`declare.stateRooms` with `audit.state-room`), a submit button that stays put when an error appears (`formErrors: {}` with `audit.form-error-shift`), and fields that stay at 16px or more (`declare.scales`: property `font-size`, selector `input, textarea, select`, whole-number steps from 16 to 79, tolerance 0.05). In the rendered invalid state, `audit.error-reference` checks the provided error and description IDs and whether an active error target is visible.
3. Judge what no audit decides, per field: a visible label tied to the control (wrapped or `for`), hint before the mistake, validation timing (after the first blur or on submit, not on every key), whether the right error is present, understandable and announced for its field, focus on the first error, correct `type`, `inputmode` and `autocomplete`, paste allowed, Enter submits, submit stays enabled until the request starts, updates announced in a polite status region. Then go through `product-principles` P20 field by field: drop every field the system could already know (the code the message just delivered, the last value, what is on screen), give each remaining field the `autocomplete` token the browser fills (`one-time-code`, `email`, `tel`, `current-password`, `new-password`), and replace a Save button with saving as you type where the work allows, keeping undo.
4. Deliver the table with the two kinds of result in separate columns, then the fixes ordered by severity. Say which states were not rendered, so their rows read as not verified.
5. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/ui-cheatsheet.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

## touch

Deliver: Per touch and accessibility item: the audit that measures it, the measured value at 390 and 1280 px, the threshold and the fix; then a list of what the audit cannot see, marked not verified.

Computed job: every result is measured; report the numbers.

Steps:

1. Run `designer-pipeline verify interaction --page <page.html>` (both widths). To hold primary controls to 44 px instead of the 24 px floor, copy the written probe to a new name and set `thresholds.minTargetPx` to 44 (a token may raise the floor, never lower it); run the copy with `--probe`.
2. In the copy, declare `declare.touch` for controls that restyle on hover (`expectTapHighlight`: `none` when the page removes the tap highlight) and `declare.controlContainers` for toolbars and input groups, then rerun.
3. Report one row per item from the audit that measures it: hit area (`audit.target-size`), spacing between targets (`audit.control-gap`), inset from container edges (`audit.control-inset`), hover only for a mouse and tap highlight (`audit.touch-hover`), visible focus and state contrast (`audit.state-contrast`), text contrast (`audit.text-contrast`), reflow at 390 px (`audit.horizontal-overflow`, `audit.viewport-bounds`), text floor (`audit.font-size`), heading order (`audit.heading-levels`), reduced motion (`audit.reduced-motion`). Each row has the measured value, the threshold and the fix.
4. List what no audit measures and mark it not verified, never passed: accessible names, keyboard order and traps, gestures that need a pointer alternative, screen-reader flow (UC-08 to UC-11 and UC-19 in `designer-pipeline skill --reference ui-craft-sources --section review-checklist`). Re-run after fixing and report the same rows.
5. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/ui-cheatsheet.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.
6. Second reference: the heading that matches this request in `<skill-root>/vendor/interface-discipline/upstream/skills/better-accessibility/UPSTREAM-SKILL.md`. Project tokens, an earlier decision and a measured result win over it.

## mobile

Deliver: Mobile traps for one page: a measured list (value, threshold, fix) from the 390 px audit, a scanned list of source lines for the traps no audit measures, and the rules that need a real phone.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command mobile [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Use the passage relevant to this request in `<skill-root>/vendor/emil-skills/upstream/skills/mobile-native/UPSTREAM-SKILL.md` before choosing an approach. Apply it within the project's constraints. Distinguish design judgment from measured behavior.
2. Run `designer-pipeline verify interaction --page <page.html>`; read the 390 px column: sideways overflow (`audit.horizontal-overflow`), boxes outside the viewport (`audit.viewport-bounds`), hit areas and spacing (`audit.target-size`, `audit.control-gap`), clipped text (`audit.content-clipping`), type floor (`audit.font-size`). Add `--stress` for long text and unbroken words.
3. Copy the written probe to a new name, add the declarations below and run the copy with `--probe`. Input zoom: `declare.scales` with property `font-size`, selector `input, textarea, select`, whole-number values 16 to 79 and tolerance 0.05, so a field under 16px is off the scale and fails with its value. Tap highlight and sticky hover: `declare.touch` on `a, button, [role=button]` with `expectTapHighlight` `none`. Fixed bars and sheets: `declare.overlays` with the bars in `sticky`.
4. Traps the audit does not measure are scanned from source, not measured: run `grep -nE "100vh|user-scalable|maximum-scale|viewport-fit|safe-area-inset|overscroll-behavior|touch-action" <html and css files>` and read each hit against `designer-pipeline skill --reference mobile-web --section 1-viewport-units` (also `--section 4-tap-latency-and-touch-action`, `5-overscroll-and-pull-to-refresh`, `6-safe-area-insets`). Report a hit as a finding only when the rule is broken (for example `100vh` on a shell, `env(safe-area-inset-*)` without `viewport-fit=cover`, `user-scalable=no`), with the line.
5. Deliver measured findings and scanned findings in separate lists. A headless desktop browser cannot reproduce browser-bar viewport changes, sticky hover timing, input zoom, overscroll, safe areas or the software keyboard; list which of these were checked from code only and need a real device (`designer-pipeline skill --reference mobile-web --section 10-status-bar-and-verification`).

## copy

Deliver: A fix list for the words on the surface: every proof element with its source or marked unsupported, every generic label with a replacement that says what happens, every placeholder; each item has the text, where it is, and the fix.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command copy [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Capture the visible text: `designer-pipeline composition capture --composition <page> --output .design-pipeline/copy` writes `elements.json` with every visible string. For copy without a page, use the text as given.
2. Scan the strings, computed: list every number with a unit or sign (%, +, x, currency), every quotation or testimonial, rating, award, customer or case count, and every logo or person's name. Each needs a source in the owner's material or a cited link; with none it is unsupported, and the fix is to remove it (`anti-slop-rubric.json` rule `no-invented-proof`, hard; read `designer-pipeline skill --reference anti-slop-review --section evidence-file`).
3. Scan the same strings for placeholders and filler: lorem ipsum, `Acme`, `John Doe`, `Your Company`, `TODO`, repeated identical card text, and buttons or links labelled `Submit`, `Click here`, `OK` or `Learn more`. Report each with its location. A label the user can act on names the result (`Save changes`, `Send invoice`).
4. Judge the rest and mark it judgment: read `designer-pipeline skill --reference plain-language --section interface-copy` and put the consequence or action first, keep scope and limits, and check the copy fits the product (`content-specificity`). Names, prices and facts come from `brand-facts` or the owner, never from you.
5. Write the fix list, hard items (unsupported proof) first. Do not edit terms, disclaimers or consent text; list them for the owner. Re-run steps 1 to 3 after the fixes and report the counts before and after.
6. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/ui-cheatsheet.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.
7. Second reference: the heading that matches this request in `<skill-root>/vendor/interface-discipline/upstream/skills/better-writing/UPSTREAM-SKILL.md`. Project tokens, an earlier decision and a measured result win over it.
