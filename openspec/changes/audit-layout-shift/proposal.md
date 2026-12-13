## Why

The `verify interaction` audit measures overflow, clipping, motion properties and interruption, but
nothing measures layout shift. The only trace of CLS in `skill/` is `product-feedback.cjs`, which
records a number a visitor reports and says the cause is unknown. A page that assembles itself in
four jumps on a slow connection passes every audit today, and the jump that matters most (a button
moving just before it is clicked) is never seen on a developer machine with a warm cache (#449).

## What Changes

- The `verify interaction` audit probe accepts an optional `layoutShift` field (`{}` or
  `{ "settleMs": 3000, "holdMs": 500 }`). After the other passes each viewport is loaded once more
  with the cache disabled and every image, font, media and fetch request held `holdMs` before it is
  answered; a `layout-shift` observer installed before any page script records each shift with the
  elements that moved, their rects before and after, whether any is a control, and whether it
  followed input.
- Findings reuse the audit finding shape under a finding code `audit.layout-shift` (outside the
  audit's fixed check list, like `external-request`), one per element, with how far and how often it
  moved, a likely cause and a fix. A viewport fails when the session-window score is above 0.1 or a
  control moved 4 px or more. Shifts within 500 ms of an input are listed as `afterInput` and are not
  findings.
- Coverage records for each viewport the session-window CLS, the shift count, the count that moved an
  interactive element, and what the measurement cannot see (cross-origin frames, `transform`
  movement, off-screen elements).
- `workflow-web.md` documents the field; a short cause table (font swap, unsized media, late
  banner, proportional digits, scrollbar loss) is added to the fix hints.

Not in scope: the stress rewrite of text (that is `stress`), flow-driven shifts after scripted
clicks, before/after video of fixes, and any visual judgement of whether a movement looks good.

## Capabilities

### Modified Capabilities

- `design-pipeline`: ADDED `Interaction audit measures layout shift`.

## Reuse

- The audit probe contract and `PROBE_KEYS`, `AUDIT_CODES`, the viewport loop, the finding shape and
  `FIX` hints in `interaction-audit.cjs`; gate record, lineage and staleness of `verify interaction`;
  `auditResultFailure` for native completion.
- Upstream idea: `emilkowalski/skills` `fix-layout-shift` at `5feb474` (MIT). Read only, never run;
  the code here is ours. No new gate, schema, state or CLI flag beyond the probe key.

## Impact

- `interaction-audit.cjs` (probe key, validation, throttling hook, summary), the capture path that
  loads the page per viewport, new fixtures under `tests/fixtures/ui-layout-shift/`.
- A probe without `layoutShift` captures, summarizes and completes exactly as before.
- Cost: one extra throttled load per viewport, only when `layoutShift` is declared.
