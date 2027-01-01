---
sourceMeta:
  id: hallmark
  kind: github
  url: https://github.com/nutlope/hallmark/tree/04977e15f3dfd6ee4b74c887dac3eb52665d6c92
  reviewedRevision: 04977e15f3dfd6ee4b74c887dac3eb52665d6c92
  reviewedContentHash: 13e99b3c8676facd0840171767e19b8342cb4608deea97e5823e4ba629686154
  contentHashScope: ordered UTF-8 sourceFiles with path-and-newline separators
  sourceFiles: skills/hallmark/SKILL.md, skills/hallmark/references/gates.md, skills/hallmark/references/redesign.md, skills/hallmark/references/anatomy.md
  reviewedAt: 2026-12-11T00:00:00.000Z
  freshnessDays: 365
  license: MIT
  useBoundary: reference-only; its gates and methods are held as this project's rubric rules and guide text; do not install the upstream skill, run its scripts or copy its themes
---

# Hallmark (distilled)

Hallmark (Together AI, MIT) is an anti-AI-slop design skill for new web pages. It holds a numbered
gate list in three tiers (Floor, Reflex, Finish), a static and rendered linter, a redesign mode that
records a page before changing it, and fifty material themes. Most of its floor already lives here,
because both projects learned from the same sources (Impeccable, taste-skill, frontend-design, Emil
Kowalski, Web Interface Guidelines). This page maps every Floor item and method to where this
project holds it, and records what was added from Hallmark and what was declined.

## Tiers map onto the rubric

| Hallmark | Here |
| --- | --- |
| Floor (never waivable) | `hard` rules in `anti-slop-rubric.json`, which cannot take `accepted-context` |
| Reflex (waivable with guard evidence and a reason) | `contextual` rules; `accepted-context` needs evidence and a product-specific rationale the evaluator length- and reuse-checks |
| Finish (craft detail, never blocks) | Visual Acceptance and `craft-density-and-review-loop.md` |
| Ledger (repetition across runs) | Mirror test in `direction-preview.md` |

Hallmark makes four style reflexes Floor as a house rule (the eyebrow, tracked-caps labels,
template punctuation, an 80-word screen budget). Here they stay in `fashion-tell-advisory`: a HUD,
a terminal or a dense trading screen uses tracked caps, status dots and dense copy on purpose, and the
rubric's preference rule keeps named styles advisory.

## Floor items

| # | Hallmark floor | Held here |
| --- | --- | --- |
| 1 | Colours and fonts only through tokens past `:root` | `references/schemas/design-tokens.schema.json`, project `DESIGN.md`; `interface-defaults.md` (project tokens always win) |
| 2 | No `transition: all`; never animate width, height, top, left | `interface-defaults.md` (name animated properties); `animation-opportunity-and-review.md` |
| 3 | No one italic word inside a roman heading | `fashion-tell-advisory` (added) |
| 4 | `overflow-x: clip` on html and body, never `hidden` or `100vw` | `good-css.md` `overflow-clip-over-hidden`: clip at the owning element; blanket root and body clipping is declined because it hides real overflow bugs and breaks sticky descendants |
| 5 | Image grid tracks `minmax(0, 1fr)`; display heads wrap with `min-width: 0` | `interface-defaults.md` (added); `responsive-content-integrity` |
| 6 | `:focus-visible` on every control, instant | `interface-defaults.md`, `ui-craft-sources.md`; `controls-are-real-and-operable` |
| 7 | Reduced-motion fallback; content visible without script | `reduced-motion-path`, `content-available-without-motion` (measured by `verify interaction`) |
| 8 | No invented metric, testimonial, logo wall or case count | `no-invented-proof` (added, hard) |
| 9 | No eyebrow; no tracked-caps or small-caps labels | `fashion-tell-advisory`; `craft-density-and-review-loop.md` section 2 |
| 10 | No middle-dot meta strings, glued arrows, decorative status dots | `fashion-tell-advisory` (status dots added) |
| 11 | No purple-to-blue gradient, card in card, emoji icon, drawn browser or OS window | `fashion-tell-advisory` (gradient and drawn window added); `interface-defaults.md` (nested cards); craft item 11 (no emoji stand-ins) |
| 12 | Hero headline, sentence and action visible at 1280 x 800 | `craft-density-and-review-loop.md` round one (hero first, added) |
| 13 | About 80 words per screen | Declined as a rule; density follows the surface (`craft-density-and-review-loop.md`) |
| 14 | Container capped and centred; at 1920 gutters grow, measure does not | `qa-checklist.md` 1920 x 1080 capture; `interface-defaults.md` (added) |
| 15 | Stamp line first in the CSS | Declined; receipts and the change record carry decisions |
| 16 | Run the linter before handing back | `verify composition`, `verify interaction`, `evaluate-anti-slop.cjs` |

## Methods added

- **Redesign keeps the wiring** (`redesign-keeps-wiring`, hard). Before rebuilding an existing page,
  record its links, forms, fields, handlers, routes, ids, test hooks and headings; after, compare.
  A missing item is restored or listed as an owner-approved drop. Content and wiring stay; terms,
  disclaimers and consent text are never reworded. Depths do not blend: *polish* fixes only named
  findings, *restyle* keeps the layout, *full* changes system and composition. A polish that finds the
  concept wrong recommends the full run instead of smuggling one in.
- **Proof is supplied, not invented** (`no-invented-proof`, hard). A metric, quote, logo or case
  count the owner did not give is absent; a picture not given is a stand-in marked replaceable.
- **Material and job first** (`direction-preview.md`). Inventory what is real, what can be pictured
  and what is absent before shaping; name the visitor's job and place the action where real sites in
  that category put it, never a default run of figures, steps and an email band.
- **Mirror test** (`direction-preview.md`). Would a neighbouring brief in the same category get this
  exact version? If so, change one decision and say which.
- **Hero first** (`craft-density-and-review-loop.md`). Build the first screen alone, render it and
  critique it cold before the rest of the page exists.
- **Repeated waivers become a house rule** (`anti-slop-review.md`). The same contextual rule
  accepted on three consecutive changes belongs in the project `DESIGN.md`.

## Declined

The fifty themes and the dealer (material catalogue, not a method; `design-direction-library.md`
holds this project's directions), the photo library, the stamp line, the per-screen word budget,
and Hallmark's linter code. Its evaluation harness (briefs, model matrix, judge) is the shape of
`evals/ablation/`, which this project already runs.
