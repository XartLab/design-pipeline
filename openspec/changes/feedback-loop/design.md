# Design

## Files and ownership

| File | Role | Maintained by |
| --- | --- | --- |
| `skill/scripts/record-feedback.cjs` | New kind, options, fingerprint branch, `--report` | By hand |
| `skill/references/feedback-observation.schema.json` | Optional `component`, `code`, `versions`; kind enum | By hand |
| `skill/tools/product-feedback/product-feedback.cjs` | `validateErrorInfo`, `buildReport`, `signalToReport` | By hand |
| `skill/scripts/interaction-audit.cjs` | `audit.feedback-entry`, `declare.feedbackEntry` | By hand |
| `skill/references/feedback-loop.md` | Product section | By hand |
| `tests/record-feedback.test.cjs`, `tests/product-feedback.test.cjs` | Registered in `scripts/test-manifest.json` | By hand |

Existing observations stay valid: the new fields are optional and the old fingerprint formula is
unchanged for every other kind. No path moves, so there is nothing to migrate.

## ErrorInfo

```text
{ code, cause, impact, action, severity?, component? }
```

`code`, `cause`, `impact` and `action` are required non-empty strings. `cause` says what happened,
`impact` what it does to the person, `action` what they can do now. The three-part wording has
several published precedents (Microsoft: problem, cause, solution; Atlassian: what happened,
consequence, what to do; Adobe Spectrum); the four required fields are this repository's own
convention. When the cause is not known, the field says so in plain words ("cause unknown, symptom
recorded") rather than inventing one. `severity` uses the existing
four levels. A report built from an `ErrorInfo` with a missing field is rejected, not filled in.

## Fingerprint and versions

For `product-issue` the fingerprint is `sha256(kind, component, code)` after the same normalisation
the other kinds use. The version is not part of it. An earlier draft of #407 put the version in
the fingerprint; that would split one recurring error into one observation per release and hide
that it survived a fix. The observation instead records the versions it was seen in. A later change
can use that list to reopen an observation seen again in a version after its fix.

## ReportProblem

```text
{ note?, errorInfo?, context: { appVersion, component, route, viewport, recentErrors[], snapshot }, origin: "user" | "signal" }
```

- `buildReport(input, policy)` keeps a `snapshot` field only if `policy.snapshotAllowlist` names it.
  Keys matching `balance`, `position`, `account`, `token`, `secret`, `password`, `cookie`,
  `authorization`, `apikey`, `holding`, `equity` and `asset` (case-insensitive, any depth) are
  always dropped, even when allowed. An allowlist, not a blocklist, is the default so that a field
  nobody thought about is not sent.
- Free text in the note and in `recentErrors` goes through the existing `redactText` when the report
  is recorded.
- The result carries the list of dropped paths. A product shows the reporter the final payload before
  sending; the helper makes that possible and does not draw the preview.
- A report whose percent-encoded form is longer than 6000 characters is cut at a field boundary with
  a visible marker. Encoded length is what a link carries: one Chinese character encodes to nine.
  GitHub publishes no limit for `issues/new` links (the figure of about 8,000 is unconfirmed), so
  6000 is a conservative default to check against a long Chinese body before it is relied on; the
  full payload stays local. A public link uses only `title`, `body` and `template`; `labels`,
  `assignees`, `milestone` and `projects` return 404 for a reader without write access.

## Passive signals (phase 2)

| Signal | Default threshold | Source |
| --- | --- | --- |
| Caught render error | Any | Product error boundary |
| Failed request | Network error or status 500 and above | Product fetch layer |
| Slow interaction | INP above 200 ms | `web-vitals` `onINP` |
| Layout shift | CLS above 0.1 | `web-vitals` `onCLS` |
| Click burst | Three or more clicks within 1000 ms inside a 30 px radius | Product listener |

The thresholds are defaults a product may override. 200 ms and 0.1 are the "good" boundaries
web.dev publishes for Core Web Vitals, but those are judged at the 75th percentile of many page
loads; here they are applied to one session's value, which is this change's own signal definition
and is written that way. The click-burst numbers (3 clicks, 1000 ms, 30 px) equal the defaults of
PostHog's rage-click detection; other products default anywhere from 3 to 5 clicks, 0.75 to 2
seconds and 8 to 50 px, so all three are configurable. `web-vitals` may never call back (INP waits
for an interaction, CLS for the page to be hidden); no report is not evidence of health.
`signalToReport` maps a signal to a `ReportProblem` with `origin: "signal"` and the component that
raised it; it never samples more than one report per fingerprint per session.

## audit.feedback-entry

```json
{ "declare": { "feedbackEntry": { "selector": "[data-feedback-entry]", "panel": "[data-feedback-panel]" } } }
```

At each viewport the check requires the entry to exist (a selector that matches nothing fails, as for every declared selector), be visible, be inside the viewport, not be
covered at its centre, and have an accessible name. When `panel` is declared and present in the
document, it requires at most one control with `required` or `aria-required="true"`. A panel that is not in the document, because the product renders it only when opened, is not checked and does not fail. The panel is
not opened: the audit does not click, so "reachable in one click" is not claimed; it is a review
item. The entry's size is not measured here: it is an interactive element, so the existing
`audit.target-size` (24 px, WCAG 2.5.8) already covers it. Without the declaration the check
reports `not-declared`.

## Result classes

As in `math-first-checks`: the helpers' tests and the measured audit are Component Conformance
evidence; whether a message is understood, kind or blameless, and whether the entry is found in time,
are Visual or human review items and are listed as not verified.

## Order of the loop

Observe, normalize, redact, deduplicate, draft: all local and immediate. Audit, review, authorize,
publish and reconcile keep the existing rule: no remote publication without explicit authority.
