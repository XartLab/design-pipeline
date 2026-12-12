# Proposal: color measured checks

## Why

Color is the weakest measured axis of the page audit. Of the common interface color rules
(collected 2026-12-09 from a practitioner article, "Color for Designers", checked against the
problem matrix), only text contrast is gated: `audit.text-contrast` and `audit.state-contrast`.
Everything else is prose or absent:

| Rule | Today |
| --- | --- |
| Hierarchy survives without color (greyscale test) | absent; `png-core.cjs` greys images but no check uses it for rank |
| Area split among dominant, secondary and accent color (60-30-10 is one example) | absent for pages; `template check` has `hue-budget` for templates only |
| One color marks everything clickable; status colors (error, success) are not decoration | absent |
| States take colors from the declared ramp rather than new shades | `audit.scale-adherence` covers px and ms ladders, not colors |
| Neutrals tinted toward the brand hue, or kept clean | `audit.neutral-gray` caps chroma only; the hue direction is undecided (math-first-rules, V-01d) |
| Shadows pick up the surrounding hue | not read ("Hue, gradients and shadows are not read") |
| Dark mode: no pure black base, raised surfaces lighter, accents less saturated | absent |
| Status not carried by color alone (icon or text present) | prose in a few templates; matrix G-03 lists it, no check |

An agent that ships a page with a decorative error-red heading, hover shades invented per
component, grey-black shadows on a blue surface or a pure-black dark mode passes every gate.

## What changes

Extend the interaction audit (`skill/scripts/interaction-audit.cjs`); every check is optional,
declared, and has no default number:

- Extend `audit.neutral-gray`: an entry may declare a target `hue` with `hueTolerance` and
  `minChroma`, so a project chooses tinted neutrals; without them the current clean-grey check stays.
- Extend `audit.scale-adherence` with `property: "color"`: a ramp of colors with an OKLab
  distance tolerance; the ramp's lightness must be monotone (checked at declaration).
- New `audit.greyscale-rank`, `audit.color-area`, `audit.color-roles`, `audit.shadow-tint`,
  `audit.dark-surface`, `audit.color-alone`.

## Reused

The optional-check pattern (`declare.*`, `not-declared`, `tolerances`, probe validator, FIX table),
the OKLab arithmetic already inside `audit.neutral-gray`, forced states from `audit.state-room`, and
the pixel classifier of `hue-budget` in `tools/template-bank/page-check.cjs` (moved to a shared
helper both callers require, not copied). No new gate, receipt field, schema id, CLI command or flag.
The checks belong to the existing `math-first-checks` ablation layer.

## Out of scope

Judging a color in place, perceived balance, and whether a palette is good: these stay Visual
Acceptance. APCA (licence) is not used; contrast stays WCAG 2. No default ratio (60-30-10 appears
only as a probe example), no default brand hue, no default dark-mode lightness.
