## Why

Juice-1 (tryjuice.ai, MagicPath, 2026-12-04) is a design model built on the claim that general models
collapse to the mean. Its Slop Off page puts one-shot pages from Juice, Claude Opus 5.5 and GPT-6.2
Astra side by side on the same briefs. Read together on 2026-12-06, the frontier pages share one
grammar: on a lighting-studio site, gold on near-black, a centered serif headline with one italic
accent word, a round-number credential strip and a primary plus ghost button; on a meeting-analytics
dashboard, an equal-weight card grid in multi-hue with a reflex donut and heatmap. Juice's pages make
one decision and push it (a single sculptural lamp filling the hero in one oxblood hue; the meeting
itself, waveform and transcript, as the dashboard's center, with hue only on deltas).

Juice also publishes an MIT agent plugin whose `SKILL.md` shows how the taste is used, not only how it
looks: one anchor page sets the system, every other screen is derived from it, briefs stay in the owner's
words, and invented facts are replaced. The site pages do not show this; the plugin does.

Our rubric already names most template chrome, but it has no rule against a surface that is
competent everywhere and committed nowhere, which is the "太平庸" output the project rejects, and
nothing for data surfaces. The benchmark is self-reported and judged by the vendor's own model, so
it is evidence for names and principles, not for gates.

## What Changes

- Rubric 1.1.0: source `juice-slop-off` (watchlist, observation only, nothing bundled).
- Contextual rule `committed-decision` (all surfaces): one focal subject and one committed axis,
  with what was muted to keep it dominant.
- Contextual rule `data-surface-hierarchy` (`product-ui`, `component-library`): the domain object
  leads, panels are weighted, hue carries meaning, chart type follows the question.
- `fashion-tell-advisory` names the observed defaults; severity stays preference.
- `anti-slop-review.md`: an averaging veto beside the formula and over-restraint vetoes; Stage 2
  directions name their committed decision; Stage 3 `Anti-template Decisions` records it before
  implementation.
- `creative-prompting.md` §2.3 "Extend one anchor": the screen carrying the most design is built and
  reviewed first; its system (families, type steps, each colour's job, spacing, radii, image treatment,
  voice, the one idea) is written down; every further screen, slide or email derives from the nearest
  element on it with no new token; two or three anchors per product, the first wins (unless it fails its own review, then it is replaced once before a third screen); every screen is
  looked at beside the anchor before reporting. Today `ui-multi-screen-flow` (pending) only says screens
  share `DESIGN.md`, which keeps tokens but not the composition's idea.
- `creative-prompting.md` §3.1: briefs to an image model, design model or delegated worker carry the
  owner's words, real facts and the decided direction, with no invented style adjectives; returned work is
  checked against the facts; at most four directions, one line each on how they differ.
- Focused tests and the changelog.

Not in this change: hard rules, new audit codes, running the ablation eval. The rules ride the
existing `anti-slop-rubric` ablation layer and are kept or cut by its next run.

## Capabilities

- `design-pipeline`: ADDED `Committed-decision and data-surface review`.

## Reuse

Existing rubric, evaluator, evidence schema, surfaces and ablation layer. No new gate, receipt
schema, CLI command or flag.
