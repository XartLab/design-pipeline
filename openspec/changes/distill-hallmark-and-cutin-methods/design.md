# Design

## Sources

- `nutlope/hallmark` at `04977e15f3dfd6ee4b74c887dac3eb52665d6c92`, MIT. Read: `skills/hallmark/SKILL.md`,
  `references/gates.md`, `references/redesign.md`, `references/anatomy.md`, the linter's gate list and
  the `eval/` harness.
- `2233admin/blender-2d-kits-beta` at `6faf9e93afd9b361fb96353de7bb897e2844d718`, GPL-3.0-or-later. Read:
  `blender2dkits/workflows/oneshot_cutin/SKILL.md`, `oneshot-studio/skills/oneshot-cutin/references/`
  (composition grammar, craft pitfalls), `blender2dkits/docs/recreation-workflow.md`,
  `editorial-motion-study.md` and the five `kits_*.md`. Ideas only: nothing of its text or code is used,
  so its licence does not reach this repository.

## Gap analysis

Hallmark's tiers map onto the rubric: Floor to `hard`, Reflex to `contextual` (its guard-evidence
waiver is our `accepted-context` with the evaluator's length and reuse checks), Finish to Visual
Acceptance. Most of its sixteen Floor items were already held (tokens, named transitions, focus,
reduced motion, content without script, nested cards, emoji icons, eyebrows and tracked caps,
middle-dot meta, running checks before handing back). `references/hallmark.md` lists each with its
owner, or what was added or declined.

Added:

| Gap | Lands in | Why |
| --- | --- | --- |
| Invented metrics, quotes, logos, counts | `no-invented-proof`, hard | Honesty, not taste; `content-specificity` only asked for plausibility |
| Redesign drops links, fields, handlers | `redesign-keeps-wiring`, hard | A restyle that breaks a form is a defect at any taste |
| Redesign depths blend | `anti-slop-review.md` | polish, restyle and full stay separate |
| Shape before material and job | `direction-preview.md` | Inventory and category anatomy stop the default figures-steps-email page |
| Consecutive builds converge | `direction-preview.md` mirror test | The appearance ledger covers styles, not whole combinations |
| Hero judged inside a finished page | `craft-density-and-review-loop.md` | Critique the first screen alone first |
| Grid tracks that cannot shrink, unbounded measure | `interface-defaults.md` | Not stated anywhere |
| Same waiver every change | `anti-slop-review.md` | Three in a row belongs in `DESIGN.md` |
| Template tells not yet named | `fashion-tell-advisory` | Status dots, drawn windows, closing email band, purple-blue gradient |

From the cut-in workflow:

| Gap | Lands in |
| --- | --- |
| A version without a named load-bearing relationship | `direction-preview.md`: name it and what covering it breaks; cut layers whose removal loses nothing |
| The build gets flatter than the chosen preview | `craft-density-and-review-loop.md`: `composition compare` preview against build at the same size, scale blur and texture with resolution |
| Hierarchy only readable large | `craft-density-and-review-loop.md`: the 320 px read |
| Layered motion all on one beat, linked parts drifting, dead holds, clipped titles, kinked joins | `animation-thinking.md`, each measurable on the timeline |

## Declined

- Hallmark's house rules as hard rules (eyebrow, tracked caps, template punctuation, an 80-word screen
  budget): HUD, terminal and dense product screens use them on purpose, and the rubric keeps named styles
  advisory. They stay in `fashion-tell-advisory`.
- Root and body `overflow-x: clip`: `good-css.md` clips at the owning element and avoids blanket root
  clipping, which hides overflow bugs and breaks sticky descendants.
- The fifty themes, dealer, photo list and stamp line; Hallmark's linter code.
- The cut-in workflow's matting, render farm and QA scripts (engineering, not design method), its style
  kits' palettes, and its admission rule that a technique enters a library on its second use (the owner
  folds finished work back into the tools at once).
