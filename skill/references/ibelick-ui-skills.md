---
sourceMeta:
  id: ibelick-ui-skills-rules
  kind: github
  url: https://github.com/ibelick/skills/tree/aa3806d9817883d1c9d7a0a31d14d22d2da06571
  reviewedRevision: aa3806d9817883d1c9d7a0a31d14d22d2da06571
  reviewedContentHash: d74377eed8c3234594d7236d216aeba4f7bb01dcbdd22139f2b69d094b5578bb
  contentHashScope: ordered UTF-8 sourceFiles with path-and-newline separators
  sourceFiles: skills/baseline-ui/SKILL.md, skills/fixing-metadata/SKILL.md, skills/fixing-motion-performance/SKILL.md
  reviewedAt: 2026-12-06T00:00:00.000Z
  freshnessDays: 365
  license: MIT
  useBoundary: reference-only; rules are held as this project's own audit codes, review rows and guides; do not install or execute the upstream skills
---

# ibelick/skills rule lists (reference only)

Three rule lists from Julien Thibeaut's `ui-skills` are compared with this project's rules:
`baseline-ui` (a UI baseline against generic output), `fixing-metadata` (page titles, canonical
URLs, social cards, icons, structured data) and `fixing-motion-performance` (animation cost). Every
skill of that repository ships in the `ibelick-skills` bundle; `fixing-accessibility` is described
in [ui-craft-sources.md](ui-craft-sources.md#fixing-accessibility).

- Source: [ibelick/skills](https://github.com/ibelick/skills/tree/aa3806d9817883d1c9d7a0a31d14d22d2da06571), MIT, `Copyright (c) 2026 Julien Thibeaut`. The skills moved from `ibelick/ui-skills` to this repository on 2026-11-30 (same paths, same MIT license and author).
- Bundled for comparison only: the three skill files ship in the `ibelick-skills` bundle, and their rules are held as this project's own audit codes and review rows. Do not install or execute them for this pipeline.

## Where the rules are

[`ui-rule-coverage.json`](ui-rule-coverage.json), source `ibelick-ui-skills-rules`, has one row per
rule with its local target.

- `baseline-ui`: most rules are already in the measured audit, the review checklist
  ([ui-craft-sources.md](ui-craft-sources.md); `UC-37` and `UC-38` were added from this list) or
  the motion gate. Its stack prescriptions are not adopted: Tailwind defaults, `motion/react`,
  `tw-animate-css`, `cn`, Base UI, the Tailwind shadow scale and `size-*` utilities. The pipeline
  works in the project's existing styling system and adds a design dependency only when the user
  asks or the repository already uses it. "Never modify letter-spacing" is not adopted either:
  tracking follows size in the bundled `better-typography` text and stays at `0` for CJK body text.
- `fixing-metadata`: `audit.page-metadata` (title, duplicate tags, plain-text description, JSON-LD
  syntax, icon link) runs on every page and `audit.share-card` (`declare.metadata.shareable`) measures
  the social card; the rules a rendered head cannot show are review row `UC-45`.
- `fixing-motion-performance`: the property tiers, `will-change`, inherited custom properties and
  blur limits are in [animation-opportunity-and-review.md](animation-opportunity-and-review.md#5-compositor-cost)
  and [ui-transition-rules.md](ui-transition-rules.md). `audit.motion-properties` measures
  `transition: all`, animated layout properties, endless blur and loops running off screen; the
  source-level rules (scroll-linked motion, one-shot over continuous, View Transitions, FLIP, one
  animation API per component) are review rows `UC-42` to `UC-44`.

## Keeping it current

`sources.lock.json` pins the revision (`ibelick-ui-skills-rules`, the same commit as the
`ibelick-skills` bundle). `npm run sources:update` moves it and rewrites
`reviewedContentHash` above when one of the three files changed; the coverage test then fails until
the pinned rule list is regenerated and each changed rule has a row (see
[ui-craft-sources.md](ui-craft-sources.md#maintaining-the-snapshots)).
