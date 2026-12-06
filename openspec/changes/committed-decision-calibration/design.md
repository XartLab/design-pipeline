## Context

The rubric splits hard (blocking), contextual (needs evidence or an accepted rationale) and
preference (advisory). Over-restraint and formula vetoes already exist; averaging, the third failure,
sits between them: nothing is wrong and nothing leads.

## Decisions

- **Contextual, not hard.** Commitment is a design judgment. A product can deliberately stay quiet;
  it records `accepted-context` with a reason, which the evaluator already length- and copy-checks.
- **Data rule scoped by surface.** `data-surface-hierarchy` applies to `product-ui` and
  `component-library` only, so marketing pages are not judged as dashboards. The evaluator's
  existing surface filter does the scoping; a test pins both sides.
- **Watchlist source.** The vendor runs its own benchmark and judge. The source hash covers the
  manifesto's rendered text, the thesis the rules answer; the observed pages are described in the
  usage note, not stored. No hard rule may cite it (tested).
- **Decision before code.** Stage 3 records the committed decision before implementation, so the
  review checks a stated intent rather than reverse-engineering one from the render.

## File ownership

| Path | Owner |
| --- | --- |
| `skill/references/anti-slop-rubric.json` | maintained rubric |
| `skill/references/anti-slop-review.md` | maintained guide |

## Compatibility

Additive. Evidence files without the two new rules now report them as missing contextual evidence
(`needs-review`), never as blockers; existing fixtures keep their blocker sets.
