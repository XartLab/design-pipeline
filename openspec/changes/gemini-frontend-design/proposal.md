## Why

Google published `gemini-frontend-design` in google-gemini/demolab (`skills/gemini-frontend-design/SKILL.md`,
Apache-2.0, v1.0.0, upstream `6a5e364`, 2026-11-27). It is one compact web-design skill with three
things our guides do not state as plainly:

- An opening-format decision: news, blogs, dashboards, docs, tools and resumes open straight into
  content; only brand, product, storefront, event, portfolio and long-form pages earn a hero, and that
  hero is not the 50/50 split with a KPI strip.
- Four hero spatial directions (centered monumental headline over a wide stage, full-bleed takeover,
  layered depth with occlusion, wall-to-wall poster) as a menu, not an assignment by business type.
- A pre-delivery checklist and a two-viewport rendered critique (desktop above and below the fold,
  390x844 phone).

It also names two current AI defaults our `fashion-tell-advisory` list lacks (dark slate with a neon
purple glow; a display serif paired with a generic sans by reflex) and template chrome we only partly
name (decorative `01`/`02` numbering, fake "LIVE"/"SCROLL" cues, decorative chips over headings).

Most of its rules are absolute bans (no eyebrows, at most three body sizes, two families, no em-dashes).
Our rubric policy keeps named colors, fonts, punctuation and layout families advisory, and every layer
has to earn its place by ablation (#260). Copying the bans in as gates would contradict both.

## What Changes

- Vendor the skill byte-preserved under `skill/vendor/gemini-frontend-design/` with the existing
  scoped-snapshot importer (scope: root `LICENSE` and `skills/gemini-frontend-design/**`), recorded in `sources.lock.json` as `vendored` so `sources:update` tracks upstream HEAD.
- Add `references/gemini-frontend-design.md`: when to open it, the opening-format decision, the hero
  menu, typography defaults with the CJK and dense-terminal exceptions, and a rule map that marks each
  upstream rule as already covered (with our owner), adopted as a default, advisory, or not adopted
  with a reason.
- Calibrate `fashion-tell-advisory` with the new defaults and record the source in the rubric's
  `sources` (paraphrased, preference severity unchanged).
- Route to the guide from `capability-routing.md`.
- Add an ablation layer `gemini-frontend-design` so the guide is measured like the other layers.
- Notices, package resources, vendor index, a focused test and the changelog.

Not in this change: new hard rubric rules or audit codes for any upstream ban (each would need its own
ablation evidence first); running the eval itself.

## Capabilities

- `design-pipeline`: ADDED `Bundled Gemini frontend design guide`.

## Reuse

Existing importer (`scripts/import-scoped-snapshot.cjs`), lock and `sources:check`, `upstream-path`
stored-name mapping, anti-slop rubric, ablation `layers.json` and `variants.mjs`. No new gate, receipt
schema, CLI command or flag.
