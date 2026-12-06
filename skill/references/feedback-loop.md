# Feedback and contribution loop

Use this module when a pipeline run exposes a pipeline bug, stale companion, missing capability, quality gap, documentation gap, or reusable feature request. A product built with the pipeline uses it too, for reports from its own users: see [Reports from a product's own users](#reports-from-a-products-own-users).

## Principle

Capture immediately, publish deliberately.

“Real-time” means the observation is normalized and written during the command that detects it. The module does not install a watcher, poll a remote, or publish with ambient credentials.

## Issue and PR writing

Write the smallest useful story, not a polished performance:

- Lead with what happened and who or what is affected. Keep one finding per draft.
- Use this order when it fits: observed behavior -> scope and impact -> evidence -> suspected cause or open question -> smallest next check.
- Separate facts from hypotheses. Preserve exact counts, limits, timestamps, exclusions, and uncertainty.
- Prefer one concrete, non-sensitive reproduction detail over generic context. Never invent a user story, quote, metric, or personal experience.
- Keep useful headings and action steps. Remove ritualized empathy, marketing language, predictable “not X but Y” turns, and empty future-looking conclusions.
- If the evidence is incomplete, say `待验证` and name the missing input instead of filling the gap with plausible prose.

Before publication, do two passes: first make the consequence and next action easy to find; then compare the draft against the evidence and restore anything that widened its claim.

## Local flow

```text
Observe -> Normalize -> Redact -> Deduplicate -> Draft -> Audit -> Review -> Authorize -> Publish -> Reconcile
```

Record a finding:

```powershell
node <design-pipeline>/scripts/record-feedback.cjs `
  --kind capability-gap `
  --source runtime `
  --skill animejs `
  --title "Anime.js companion lacks adapter guidance" `
  --summary "The requested Three.js target is supported upstream but missing from the installed companion." `
  --evidence "Self-check missing marker: adapters"
```

Record self-check warnings synchronously:

```powershell
node <design-pipeline>/scripts/check-deps.cjs --json --record-feedback
```

Artifacts are written under `.design-pipeline/feedback/` in the target repository unless `--feedback-root` selects another root.

Before writing, the recorder:

- replaces longer nested paths before parent paths so the feedback root remains identifiable;
- redacts common tokens, authorization headers, credential-bearing URLs, and machine paths;
- normalizes scalar programmatic inputs into the same arrays produced by the CLI;
- validates existing observation and index JSON before an update.

Corrupt feedback state fails closed with a contextual error and is not silently overwritten or
reset.

## Routing

- Use an Issue draft for an unconfirmed bug, stale companion, missing capability, or feature request.
- Use a PR draft only when a concrete patch exists and changed files plus validation evidence are available.
- `auto` routes to Issue because a finding alone is not proof that a patch is ready.

## Publish gate

The bundled scripts never create a remote Issue or PR. See
`references/upstream-capability-sync.md` for the host-adapter contract.

Before publication:

1. Confirm the intended upstream repository.
2. Re-read the draft for private paths, user data, screenshots, tokens, and proprietary source.
3. Link reproducible evidence and the relevant capability-registry source.
4. For a PR, verify the diff, tests, package output, and compatibility fallback.
5. Prepare a deterministic request with `scripts/prepare-publication.cjs`.
6. Obtain explicit authority for that action and repository.
7. Use an authorized GitHub, browser, or ship host adapter to create or reuse the remote artifact.
8. Capture a schema-valid receipt containing the same idempotency key, action, and repository.
9. Reconcile it with `scripts/reconcile-publication.cjs`; do not hand-edit published state.

## Reports from a product's own users

The aim: a person who meets a problem in a product built with the pipeline can tell its maker at
once, and the report reaches development with enough context to act on. The kind is `product-issue`;
everything else in the local flow (normalize, redact, deduplicate, draft, audit, review, authorize,
publish, reconcile) is the loop above. Helpers: `tools/product-feedback/product-feedback.cjs`
(`validateErrorInfo`, `buildReport`, `signalToReport`; CommonJS, no dependencies, no network, no disk).

### Order of the loop

Observe, normalize, redact, deduplicate and draft happen locally and immediately. Audit, review,
authorize, publish and reconcile keep the existing rule: nothing is published to a remote without
explicit authority. The helpers and `record-feedback.cjs` write only local observations and drafts
(`privacy.remotePublished` stays `false`).

### The error contract

Every error a person can see carries `ErrorInfo`:

```text
{ code, cause, impact, action, severity?, component? }
```

`code`, `cause`, `impact` and `action` are required non-empty strings: what happened, what it does to
the person, what they can do now. Published precedents use three parts (Microsoft: problem, cause,
solution; Atlassian: what happened, consequence, what to do; Adobe Spectrum); requiring all four is
this repository's convention. When the cause is not known, write that ("cause unknown, symptom
recorded") instead of inventing one. `validateErrorInfo` names every missing field; a report built from
an `ErrorInfo` that lacks one is rejected, and nothing is filled in with a default.

### What a report carries

`ReportProblem = { note?, errorInfo?, context: { appVersion, component, route, viewport, recentErrors[], snapshot }, origin: "user" | "signal" }`.

- `buildReport(input, { snapshotAllowlist })` keeps a `snapshot` field only if the allowlist names it
  (a dotted path such as `cart.items.price`, array indexes ignored; naming a path keeps what is below
  it). A field nobody thought about is not sent.
- Keys matching `balance`, `position`, `account`, `token`, `secret`, `password`, `cookie`,
  `authorization`, `apikey` (also `api_key`, `api-key`), `holding`, `equity` and `asset`, in any case
  and at any depth, are always dropped, even when allowed.
- The result lists the dropped paths. Show the reporter the final payload before it is sent; the
  helper makes that possible and does not draw the preview.
- Free text (the note, recent errors, the cause) is redacted by the recorder's `redactText` when the
  report is recorded, not by `buildReport`.
- A report whose percent-encoded form is longer than 6000 characters is cut: snapshot keys first, then
  recent errors, from the end, then the longest free-text field is shortened with an ellipsis (the
  last resort, so a very long note is shortened rather than lost), and a visible `truncated` marker is
  added. Encoded length is what a link carries, and one Chinese character encodes to nine. The full
  payload stays local.

### Recording

```powershell
node <design-pipeline>/scripts/record-feedback.cjs `
  --kind product-issue --report report.json `
  --component chart --code E_CHART_EMPTY --app-version 2.3.1
```

`--report` reads a `ReportProblem` file; `--title`, `--summary`, `--source`, `--component`, `--code`
and `--app-version` default from it, and an explicit option wins. The fingerprint is kind, component
and code only, after the usual normalization. The version is not part of it: an error that survives a
release stays one observation, and the observation lists the app versions it was seen in (`versions`),
so a later change can reopen one seen again after its fix. `component` and `code` are required.

### Transport

The recorder is the product's or the maker's machine's. How a report gets there is the product's
choice; this module builds the payload and does not send it:

- A prefilled issue link: `https://github.com/<owner>/<repo>/issues/new?title=...&body=...&template=...`.
  Only `title`, `body` and `template` work for a reader without write access; `labels`, `assignees`,
  `milestone` and `projects` return 404 for one. GitHub publishes no length limit for the link; 6000
  encoded characters is a conservative default, to check against a long Chinese body before relying
  on it. The reporter opens the link and submits it, so the issue is theirs.
- A collection endpoint the product hosts: it receives the `buildReport` output, writes it to a file
  and runs the recorder. This module describes where it plugs in and ships none. A product's own
  backend or bot may open issues in its own repository with its own credentials; that is the
  product's decision.

### The entry

Declare the entry in the audit probe: `"declare": { "feedbackEntry": { "selector": "[data-feedback-entry]", "panel": "[data-feedback-panel]" } }`.
At each viewport `audit.feedback-entry` requires the entry to exist, be visible, lie wholly inside the
viewport (as loaded, before any scroll), be uncovered at its centre and have an accessible name, and the
panel, when it is in the document, to hold at most one required control: ask for one thing first. A
panel the product renders only when opened is not in the document and is not checked. The audit
clicks nothing and does not claim a click count. Its size is `audit.target-size`'s.

### Passive signals

`signalToReport(signal, { thresholds, session, appVersion, route, viewport, recentErrors, snapshot, policy })`
files a report with `origin: "signal"` without the person doing anything. It returns
`{ report, reason }`; `report` is `null` below the threshold, for a repeat, or for an invalid signal.

| Signal | Default threshold (a report needs more than it) | Source |
| --- | --- | --- |
| `render-error` | Any | Product error boundary |
| `request-failed` | Network error, or status 500 and above | Product fetch layer |
| `inp` | Above 200 ms | `web-vitals` `onINP` |
| `cls` | Above 0.1 | `web-vitals` `onCLS` |
| `click-burst` | Three or more clicks within 1000 ms inside a 30 px radius of the first | Product click listener |

The limits are inclusive at the click burst (a third click exactly 1000 ms or 30 px from the first
counts) and exclusive at INP and CLS (exactly 200 ms or 0.1 does not file). 200 ms and 0.1 are the
"good" boundaries web.dev publishes for Core Web Vitals, which are judged at the 75th percentile over
many page loads; here they are applied to one session's value, which is this module's own signal
definition. The click-burst numbers equal PostHog's rage-click defaults; products use anywhere from 3
to 5 clicks, 0.75 to 2 seconds and 8 to 50 px, so all three are configurable
(`thresholds: { inpMs, cls, requestStatus, clickBurst: { clicks, windowMs, radiusPx } }`).

At most one report per component and code is produced per session (`createSession()` gives a fresh
one; without `session` the module keeps one per page load). A signal below its threshold uses none.

Wiring, in the product:

```js
import { onCLS, onINP } from "web-vitals";
import { signalToReport } from "./product-feedback.cjs";

const send = (signal) => {
  const { report } = signalToReport(signal, { appVersion: APP_VERSION, route: location.pathname, viewport: { width: innerWidth, height: innerHeight }, policy: { snapshotAllowlist: ["theme", "locale"] } });
  if (report) enqueue(report); // the product's transport
};
onINP((metric) => send({ type: "inp", value: metric.value, component: "app" }));
onCLS((metric) => send({ type: "cls", value: metric.value, component: "app" }));
// Error boundary: componentDidCatch(error) / the framework's equivalent.
const onRenderError = (error, component) => send({ type: "render-error", component, message: error.message });
// Request layer: after a failed fetch or a response with status >= 500.
const onRequestFailed = (component, response) => send({ type: "request-failed", component, ...(response ? { status: response.status } : { networkError: true }) });
// Click listener: keep the last clicks as { t, x, y } and send the list.
const clicks = [];
addEventListener("click", (event) => {
  clicks.push({ t: event.timeStamp, x: event.clientX, y: event.clientY });
  clicks.splice(0, Math.max(0, clicks.length - 10));
  send({ type: "click-burst", component: event.target.closest("[data-component]")?.dataset.component ?? "app", clicks: [...clicks] });
});
```

`web-vitals` reports CLS and INP when the page becomes hidden or the value changes, and INP only after
an interaction: a callback that never fires is not evidence that the page is healthy. Every
callback may fire more than once per load; the per-session limit absorbs it.

### What stays with a person

The helpers' tests and the measured audit are Component Conformance evidence. These are review items
and are reported as not verified until a person reads the product: whether a message is understood,
whether its tone blames the person, whether the entry is found in time, whether one click reaches it,
and whether the interface is easy to understand.

## Learning

### Visual calibration and RSI

RSI here is a reviewable loop that improves an artifact and, when a reusable defect is found,
the tool's guidance or code. It uses existing tasks, feedback and OpenSpec contracts. It does not
update model weights or prove general aesthetic improvement from one accepted artifact.

1. **Observe:** inspect a real frame or short clip beside the reference. Name the target, one
   visible property, the difference and any uncertainty; paths and technical passes are not observation.
2. **Calibrate:** at a meaningful visual decision or uncertain critical difference, set the existing
   `visual.review: true`. Show that version and ask the owner a concrete question, such as whether
   the blue glaze should have a broad reflection or small ripples. Record the actual reply against
   the output metadata. Silence is not acceptance; routine checks do not need a user decision.
3. **Repair:** change the named property, preserve its invariants, and invoke the applicable
   capability with real inputs. Keep immutable before/after evidence. The customer sees the intended
   experience; development controls and records stay in an explicit inspection entry.
4. **Compare:** use the same view/time and rerun affected checks, then obtain the owner's scoped
   decision. A rejected completed target returns through existing `decide` and dependency invalidation.
   Preserve old evidence and decisions; do not fill in user scores or infer acceptance from a gate.
5. **Improve the tool:** if the cause recurs in decomposition, dispatch, capability selection or
   guidance, use existing `feedback record --source user|runtime`, make the smallest OpenSpec repair
   and retain a regression check. Compare old/new tool versions on the frozen case before claiming
   a measured improvement. One badge does not establish gains across all frontend work.

Select capabilities from the observed difference, loading only the current guide:

| Visible difference | Existing capability | Compare |
| --- | --- | --- |
| Contour, thickness, overlap | Reference measurements, reconstruction and real 3D geometry | Locked front and side views |
| Glaze, metal, foil or reflection | `film-materials.md`, enamel helper, selected renderer's shader and lighting | Separate regions at fixed view/time/light |
| Pose, timing or motion readability | Animation thinking, motion and choreography guides | Playback plus transition frames |
| Generic layout or misplaced controls | Existing product workflow, DESIGN and applicable frontend/interface guides | Primary user action and responsive surface |

Record the choices actually executed and their limits. A helper's defaults do not prove a reference
match. Packaged skill defects follow the maintainer loop below. External project/user preferences
may use `adaptation record/propose/evaluate/promote` after delivery, retaining independent evaluation
and explicit promotion approval. That evaluator checks evidence; it does not run models, upgrade
this packaged tool or authorize silently rewriting installed skills.

After a finding is resolved:

- update `companion-capabilities.json` when the durable fact is compatibility-related;
- update the reference or script when the pipeline behavior changed;
- preserve the regression test;
- mark the observation `resolved` or `superseded`;
- if gstack is installed, log only a durable reusable learning, never raw user evidence.

## Maintainer self-hosting loop

For an explicitly requested search over a bounded design instruction, use the independent
[GEPA supporting tool](gepa.md). Its native search runs comparable cases and exports a candidate
diff, history and final-test evidence. Inspect those results as input to this maintainer loop;
search does not promote packaged guidance or alter the finite project/user adaptation contract.
Component Conformance and Visual Acceptance remain separate from the search score.

When changing `design-pipeline` itself:

1. Start or link an OpenSpec change.
2. Run self-check with feedback recording.
3. Treat new observations as input evidence, not automatic scope.
4. Implement the smallest design-outcome-focused change.
5. Run repository QA, tests, package checks, installed self-check, and structural analysis.
6. Prepare a PR draft from the resolved observation.
7. Publish only with explicit user authority.

This keeps the pipeline capable of improving itself without turning it into a general-purpose autonomous package manager.
