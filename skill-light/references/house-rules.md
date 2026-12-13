# House rules

These rules sit on top of every upstream skill this package routes to. Where an upstream skill and a
rule here disagree, the rule here wins; where the user or the project disagrees with both, they win.

## Precedence

1. The user's instruction in this conversation.
2. The project's own `DESIGN.md`, `MOTION.md`, design tokens, component library and existing
   conventions. Reuse its durations, easings, radii and shadows before inventing values; an upstream
   default is a starting point only when the project has none.
3. These house rules.
4. The upstream skill.

## Upstream paths

Upstream skills link to each other as `../<skill>/SKILL.md`. In this package every upstream
`SKILL.md` is stored as `UPSTREAM-SKILL.md`, so open:

- `../<skill>/SKILL.md` → `vendor/emil-skills/upstream/skills/<skill>/UPSTREAM-SKILL.md`
  (for example `../choreograph/SKILL.md` →
  `vendor/emil-skills/upstream/skills/choreograph/UPSTREAM-SKILL.md`).
- `../emil-design-eng/SKILL.md` → `vendor/emil-skills/upstream/skills/emil-design-eng/UPSTREAM-SKILL.md`.
- Other files next to a skill (`RECIPES.md`, `STANDARDS.md`, `CATALOG.md`, `AUDIT.md`) keep their names
  in the same folder.
- Use `ask-emil` for a request to choose a skill. Keep the job within this package's scope and follow the handoff rule for complete deliverables.
- Select `animate-expo`, `ask-sonner` or `write-swift` when the target stack matches. Preserve the app's toolkit. A general toast request does not authorize installing a new library.

## Design judgment

For a visual choice use [Design judgment](emil-tutorials.md#design-judgment). Separate the source principle, your own preference and the user’s decision. Preserve what already works. Give a concrete reason when a change matters.

## Motion

- Honour `prefers-reduced-motion`: keep the state change, drop or shorten the movement (opacity or an
  instant swap instead of travel, scale or blur).
- Never block input while something animates. A user action interrupts a running animation and the
  new target starts from the current value.
- Keyboard actions and high-frequency surfaces (typing, list navigation, command menus, data that
  updates every second) do not animate their content.
- Use the project's motion tokens. Without them, enter with an ease-out curve, exit faster than enter,
  and keep UI transitions within the upstream skill's duration bands.
- Accordion, disclosure and level changes follow [continuity motion](continuity-motion.md).

## Chinese and other CJK text

- Body and controls stay on the project's UI font or the system stack
  (`system-ui, -apple-system, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei",
  "Noto Sans CJK SC", sans-serif`); do not fetch a full CJK webfont for interface copy.
- CJK paragraph `line-height` 1.5–1.75; body `letter-spacing: 0`, never negative tracking on CJK.
- No synthesized italic or invented weights for CJK faces; emphasis uses a real 500/600 face.
- Full-width punctuation in Chinese sentences; `line-break: strict` and `word-break: normal`, never
  `break-all` as an overflow fix. Data uses ASCII digits with `tabular-nums`.
- Upstream tracking and text-wrapping advice is written for Latin text; apply it to Latin strings only.
- Test with real long, short and mixed Chinese/Latin strings (`break-ui` adds non-Latin cases).

## Reproduce the reported failure

- For an interrupted transition, use a safe local fixture or demo account. Reverse the action during travel, then repeat quickly. Check that input takes effect immediately, the next frame continues from the visible position and the final state matches the last intent. Test a one-way control with its actual return action. Report missing observations explicitly.
- For layout shift, start with the affected surface and state. Compare a cold load and the reported interaction at narrow and wide sizes. Try a value crossing a digit boundary. Identify what changed above or beside the moving element and reserve the correct space. Check movement after input separately because CLS can exclude it.
- Reproduce the same sequence after the fix. Keep broader audits and recordings proportional to the request. Use tools already available in the project.

## Check before done

- Motion: play it. Capture frames or a recording at the real speed, then at reduced motion. A still
  screenshot does not show motion.
- Layout and polish: render the actual surface at desktop and phone width, light and dark when the
  project has both.
- Report what you checked, how, and what you did not check. Never say the owner accepted something
  they have not seen, and never treat a passing check as visual approval.

## Scope

- Change only what the job needs. Upstream skills that edit code (`animate`, `remove-animations`)
  still follow the project's review and commit process.
- `improve-animations` and `find-animation-opportunities` are read-only planners here too.
- `ui-perspective-shots` copies its `kit/` into a separate shots folder outside the product and installs
  `playwright-core` there; capture only from test or disconnected accounts.
