# Design

All checks read computed style, geometry or one screenshot, never change the page, and report
`not-declared` without their declaration. Colors are compared in OKLab/OKLCH with the arithmetic
already in `audit.neutral-gray` (no dependency). "Distance" below is Euclidean OKLab distance
(ΔEok). Every number comes from the probe; the check holds no default.

## Extended checks

- `audit.neutral-gray`: an entry `{ selector, maxChroma }` keeps today's meaning. Adding
  `{ hue, hueTolerance, minChroma }` turns it into a tinted-neutral check: chroma must lie in
  `[minChroma, maxChroma]` and the hue within `hueTolerance` degrees of `hue`. `hue` without the
  other two is a declaration error. This settles V-01d by declaration: clean or tinted is the
  project's choice.
- `audit.scale-adherence`, `property: "color"`: `values` is a list of CSS colors (the ramp),
  `tolerance` a ΔEok. Read on `color`, `background-color` and drawn `border-color` of matches, in
  the default state and in each state `audit.state-room` forces for that element. Declaration
  error when the ramp's OKLCH lightness is not strictly monotone, so a ramp built by eye that
  folds back fails before the page is read.

## New checks

| Code | Declaration | Fails when |
| --- | --- | --- |
| `audit.greyscale-rank` | `declare.greyscaleRank`: `[{ above, below, minRatio }]` | the WCAG contrast of `above` against its own backdrop, computed on luminance only, is less than `minRatio` times that of `below`. Each side's backdrop is the nearest ancestor with an opaque background. |
| `audit.color-area` | `declare.colorAreas`: `{ selector, roles: [{ name, colors, min, max }] }` | a role's share of the screenshot area of `selector` falls outside `[min, max]`. Pixels go to the role whose color is nearest within the `hue-budget` matching rule; unassigned pixels are reported, not failed. |
| `audit.color-roles` | `declare.colorRoles`: `[{ name, color, tolerance, allowed }]` | a visible element outside `allowed` (selector) paints `color` (within `tolerance`) as text, background or drawn border; or, when the role also sets `required: true`, an `allowed` match does not paint it. Covers "one color for clickable things" and "error red only for errors". |
| `audit.shadow-tint` | `declare.shadowTint`: `[{ selector, minChroma, hueTolerance }]` | a `box-shadow` color of a match has chroma below `minChroma`, or its hue is further than `hueTolerance` from the hue of the backdrop it falls on. A backdrop whose chroma is below `minChroma` is reported `indeterminate`. |
| `audit.dark-surface` | `declare.darkSurface`: `{ base, raised: [selectors low→high], minLightness, accents: [{ selector, maxChroma }] }` | with `prefers-color-scheme: dark` emulated: `base` lightness below `minLightness`; a raised layer not lighter than the one below it; an accent above `maxChroma`. The emulation is undone after reading. |
| `audit.color-alone` | `declare.statusCues`: `[{ selector }]` | a visible match has no non-empty text, no `aria-label`, and no `svg`, `img` or `[role=img]` descendant, so its color is the only cue. |

Failure messages give expected, actual and fix for the named element (docs/agent-friendly-checks.md).

## Shared helper

The pixel-to-role assignment in `tools/template-bank/page-check.cjs` (`hueBudget`) moves into one
function both `page-check.cjs` and `audit.color-area` require. `hue-budget` results and tests stay
byte-identical; that is the move's acceptance test.

## Tests and mutants

Per check: a passing fixture, a violating fixture, no-match, not-declared, one test per failure
message, page HTML unchanged after reading. Mutants that must turn a test red: drop the hue window
of the tinted neutral, skip forced states in the color ramp, drop the monotone ramp test, invert the
rank comparison, count unassigned pixels as a role, ignore `allowed`, skip the backdrop hue, leave
dark emulation off, accept an empty `svg`-less node.

## Ablation

The section goes into `references/math-first-rules.md`, which the `math-first-checks` layer in
`evals/ablation/layers.json` already removes; add the pointer phrase "color checks". `measure.mjs`
writes the color findings of each run into `measure.json` (not `results.tsv`, whose columns are
pinned). The claim that these checks improve output is tested by `full` against
`full-minus-math-first-checks` on `workbench-list` and `settings-page`, whose briefs already carry
an error state and status labels; scenarios' `DESIGN.md` supplies the declared colors.

## Ownership and compatibility

Only `interaction-audit.cjs`, `page-check.cjs` (helper move), their tests and fixtures, and reference
docs change. Existing declarations keep their meaning; no path or artifact shape moves.
