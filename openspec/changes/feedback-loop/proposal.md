# Proposal: extend the feedback loop to reports from a product's own users

## Why

The owner's aim for products built with the pipeline: a user who meets a problem can tell the
maker at once, and that report reaches development with enough context to act on. Today the
pipeline's own loop (`record-feedback.cjs`, `references/feedback-loop.md`) records only findings
about the pipeline: kinds are `pipeline-bug`, `companion-gap` and similar, and the fingerprint is
built from the kind, the skill and the title. A product's error report has none of those; what
identifies it is the component and an error code. A product built with the pipeline has no
contract for an error message, no rule for what a report may carry, no definition of the signals
that should file a report without the user doing anything, and no check that the entry point is
reachable. Closes #407.

## What changes

- `record-feedback.cjs` gains the kind `product-issue` with the options `--component`, `--code`,
  `--app-version` and `--report <file>`. For this kind the fingerprint is built from kind,
  component and code, and the observation keeps the list of app versions it was seen in.
  `design-pipeline-feedback.v1` gains optional `component`, `code` and `versions`; the schema file
  and the draft renderer follow.
- `skill/tools/product-feedback/product-feedback.cjs`: dependency-free helpers `validateErrorInfo`,
  `buildReport` and `signalToReport`. `ErrorInfo` requires `cause`, `impact`, `action` and `code`.
  `buildReport` keeps only the snapshot fields a product allows and always drops secrets and
  account-like keys.
- Phase 2 of this change adds the passive signals: the thresholds that turn a caught render error, a
  failed request, a slow interaction, a layout shift or a burst of clicks into a report.
- `audit.feedback-entry` in `skill/scripts/interaction-audit.cjs`: an optional measured check that the
  declared entry is visible, named and inside the viewport, and that its declared panel has at most
  one required control.
- `skill/references/feedback-loop.md`: a product section covering the contract, the transport
  options, the redaction rule and the order of the loop. `package-resources.json` lists the new
  helper.

## What is reused

- The whole local flow: normalize, redact, deduplicate, draft, audit, review, authorize, publish,
  reconcile. `redactText`, the local index, `occurrences`, the issue draft and the rule that nothing
  is published without explicit authority are unchanged.
- `source: user`, already a valid source, and the existing observation id `dpf-<fingerprint>`.
- `web-vitals` for the browser-side collection of INP and CLS. The pipeline ships thresholds and
  the mapping to a report, not a collector.
- The optional-check pattern of `interaction-audit.cjs` for `audit.feedback-entry`.

## Not in scope

- Publishing: the helpers write local observations and drafts like the rest of the loop. A product's
  own backend or a bot may open issues in its own repository with its own credentials; that is the
  product's decision and is not built here.
- Notifying a user that a fix shipped, and an agent that triages observations (#407 phases 3 and 4).
  They get their own issues once the first two phases are in.
- Reading a person's mind: whether a message is understood, whether its tone blames the user, and
  whether the interface is easy to understand stay with a human reviewer. No check here claims them.
- A hosted collection endpoint for outside users. The reference describes where one plugs in and
  nothing more.
