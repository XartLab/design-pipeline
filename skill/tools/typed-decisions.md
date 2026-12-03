# Typed judgments over inspected state

Use [TypeSafe Jev](https://docs.typesafe.ai/introduction) for a small, explicit judgment over
text or JSON that the task already has: select a next investigation, classify a known failure,
or rate a stated evidence gap. Use the existing tools/workflow when ordinary deterministic
checks already answer the question. Jev does not author an asset or observe source pixels.

## Prepare the actual state and questions

The [official model](https://docs.typesafe.ai/models) accepts textual state, not images,
audio or video. Supply inspected observations and their exact scope; distinguish predicted
relations from observed facts, and preserve unknown identity or coverage. Never replace a
missing visual inspection with an inferred text description. Keep state/source files and
hashes in ordinary task inputs, not another report or receipt.

Use the [native question types](https://docs.typesafe.ai/primitives):

| Type | Declare | Inspect in the actual answer |
| --- | --- | --- |
| Choice | An explicit map of allowed options, including an uncertainty option when needed | Selected option, per-option probabilities and confidence |
| Score | Ordered levels with concrete descriptions | Score, legend, probabilities and confidence; score may fall between levels |
| Noul | One explicit yes/no proposition | The `noul` yes-probability in [0, 1]; it has no separate confidence field |

Every question needs complete instructions; its ID only maps the answer and is not model context.
Questions in one call see the same state independently. Put a previous answer explicitly in
the next state when a later judgment depends on it. Supply the selected official model ID in
the task request; pin a version when comparing results instead of installing a pipeline default.

## Call the native endpoint

Use an existing official SDK or this Node.js standard-library call to the
[official HTTP API](https://docs.typesafe.ai/api). The task supplies `request.json` with
`model`, `state` and `questions`, and a fresh output path. Keep the key in the existing
`TYPESAFE_API_KEY` environment variable; do not put it in an input, log or browser page.
Save the following as a task-local CommonJS file and call it with the two paths:

```javascript
const fs = require("node:fs/promises");
(async () => {
  const [inputPath, outputPath] = process.argv.slice(2);
  if (!inputPath || !outputPath) throw new Error("Supply request and fresh response paths");
  const request = JSON.parse(await fs.readFile(inputPath, "utf8"));
  if (!request.model || request.state == null || !request.questions ||
      Object.keys(request.questions).length === 0) throw new Error("Incomplete native request");
  const key = process.env.TYPESAFE_API_KEY;
  if (!key) throw new Error("TYPESAFE_API_KEY unavailable");
  const response = await fetch("https://api.typesafe.ai/v1/systemone", {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(30000),
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify(request)
  });
  const raw = (await response.text()).replaceAll(key, "[REDACTED]");
  await fs.writeFile(outputPath, raw + "\n", {flag: "wx"});
  if (!response.ok) throw new Error("Official API HTTP " + response.status);
  const result = JSON.parse(raw);
  if (!result.model || !result.answers || !result.usage) throw new Error("Incomplete native response");
})().catch(error => { console.error(error.message); process.exitCode = 1; });
```

Validate answer IDs/types, allowed choices, finite probability/confidence ranges and the
Score legend against the actual request before consuming the answer. Verify the returned
model version when the request was pinned. Record the raw request/response hashes, actual
model, usage tokens and request duration; elapsed request time is not pure inference time.
Preserve errors as failed evidence: a 402 billing response contains no model answer and needs
account credits, not automatic retries. Other authentication, access, validation and transport
errors remain failures; never synthesize an answer or silently switch models/endpoints.

## When the user chooses an existing gateway

Use that provider's own credentials and its Jev-specific endpoint. A catalog's generic
chat-compatible registration does not establish the correct transport for Jev. When the
provider exposes the native SystemOne API, send `model`, `state` and `questions` directly;
do not wrap them in `messages` or ask the model to generate its own probability fields.
Use the preceding standard-library call with the task-approved native endpoint and that
provider's key source. Do not send an official TypeSafe key to the gateway or modify host
provider configuration for this operation.

In the bounded futureppo trial, `/v1/chat/completions` returned HTTP 400 `invalid_request`.
After the user corrected the interface, `/v1/systemone` with the original native body and
`model: "jev-latest"` returned four HTTP 200 responses reporting `jev-1.13.0`. The actual
Choice/Score/Noul fields and usage were checked; the partial-contour Score was `0.9`, not
an integer. The official account's earlier HTTP 402 and the failed chat response remain
failure history, not failed model judgments.

Record the requested alias separately from the returned version. This observed native
route is not a default for other providers, and an alias does not pin future calls. Validate
the actual response rather than inferring availability from a model listing. A chat response
that resembles native JSON does not establish the native contract. Four choices matching
four explicitly described states do not establish general accuracy or empirical probability
calibration; preserve uncertainty and mismatches before broader use.

## Adopt within the existing task

Treat judgments as candidate suggestions. Typed output and confidence do not establish
geometric correctness, source observation, stable object identity or user Visual Acceptance.
Keep explicit user rejections and acceptance scope authoritative. Do not promote a rejected
method, approve a visual result, or bypass an existing gate on a model's answer.

Declare the actual files through existing task inputs/outputs and this guide through
`visual.guides` when applicable; normal hashes and downstream invalidation still apply.
This is a callable native capability, not another LLM provider, automatic judge, backend,
gate or packaged model dependency. Test representative task states and preserve mismatches
before using it for more than exploratory triage.
