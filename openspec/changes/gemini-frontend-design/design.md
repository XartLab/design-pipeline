## Context

The upstream skill is one `SKILL.md` of absolute rules. The pipeline already owns most of them through
the anti-slop rubric, the Impeccable contract, interface discipline, the motion gate and the audit
probe, and its rubric policy keeps named colors, fonts, punctuation and layout families advisory.

## Decisions

- **Vendored, not catalog-only.** A byte-preserved snapshot keeps the original reachable offline and
  lets `sources:update` move it to upstream HEAD with the existing scoped-snapshot importer (new
  `BUNDLES` entry, scope `LICENSE` plus `skills/gemini-frontend-design/**`, no remap). The entry is
  stored as `UPSTREAM-SKILL.md` by the shared stored-name rule so hosts do not load a second skill.
- **One guide, one rule map.** `references/gemini-frontend-design.md` owns the three new ideas
  (opening-format decision, hero menu, pre-delivery pass) and maps every other rule to its existing
  owner. Statuses: covered, default, advisory, not adopted. The focused test fails if a row has no
  status.
- **No hardening.** Bans become defaults the brief, project `DESIGN.md` or CJK typesetting override.
  Only `fashion-tell-advisory` (preference) cites the source; the test fails if a hard rule does.
  The em-dash ban is not adopted.
- **Measured like the others.** The guide is ablation layer `gemini-frontend-design` (removes the guide
  and the vendor folder; pointer phrase "Gemini frontend design"). Adding a sixth layer exposed that
  `power.mjs` hard-coded a Holm family of 5; it now reads the layer count from `layers.json`.

## File ownership

| Path | Owner |
| --- | --- |
| `skill/vendor/gemini-frontend-design/` | importer only; never hand-edited |
| `skill/references/gemini-frontend-design.md` | maintained guide |
| `sources.lock.json` entry | `sources:update` after this first record |

## Compatibility

Additive. No path, artifact shape, gate, receipt, CLI command or flag changes. `power.mjs` callers that
relied on the implicit family of 5 now get 6; `--family` still overrides.
