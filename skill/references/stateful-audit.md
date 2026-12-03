# Stateful accessibility audit

Use this supporting tool when a UI defect may appear only after interaction. It extends the
existing evidence capture/check commands and uses Playwright plus axe-core. It does not add a
workflow gate or change visual acceptance. The automated scope is the declared states and
WCAG 2.0/2.1 A/AA tagged axe rules, not full WCAG conformance.

## Declare and capture

Install exact reviewed versions of `playwright` and `axe-core` in the target project's own
dependencies and provision the matching Chromium browser. Supply their explicit absolute module
paths; ambient/global resolution is not used. The repository maintenance fixtures use
Playwright 1.63.0 and axe-core 4.14.0. axe-core is MPL-2.0; Playwright is Apache-2.0.
Use optional `--chrome <absolute-executable>` to reuse an explicit installed Chrome/Chromium,
especially in isolated CI homes where Playwright's normal browser cache is unavailable. Without
that flag the adapter uses Playwright's matching bundled browser. An absent browser fails clearly.

Reuse `design-pipeline.interaction-probe.v1` with exactly one journey (`probes[0].steps`).
Each step declares literal assertions proving its state; optional inputs are real click/key
actions. Arbitrary script execution, motion probes and multiple journeys are outside this MVP.
Use a credential-free HTTP(S) URL and an explicit viewport. Probe, modules and output must stay
inside the target project. Audit capture requires the bundled Playwright adapter.
Use the journey's default 1000 ms observation budget for ordinary UI states; very short budgets
also constrain click actionability and can fail under concurrent machine load.

```sh
node <skill-root>/scripts/designer-pipeline.cjs evidence capture --root <project> --project-root <project> --adapter-path <skill-root>/adapters/playwright.cjs --url http://127.0.0.1:4173/ --probe <project>/journey.json --playwright-module <project>/node_modules/playwright --axe-core-module <project>/node_modules/axe-core --output-root <project>/.design-pipeline/audit-run --timeout-ms 120000 --json
```

Save the returned evidence receipt JSON to `audit-run/receipt.json`. Public CLI capture wraps
the kernel response under `receipt`; the actual receipt is that response's `receipt` property.
Capture exit 0 means evidence was collected, even if a state has defects. The receipt remains
`partial` because this adapter does not measure performance. Do not overwrite an earlier run.

## Check the same declaration

```sh
node <skill-root>/scripts/designer-pipeline.cjs evidence check --root <project> --receipt <project>/.design-pipeline/audit-run/receipt.json --evidence-root <project>/.design-pipeline/audit-run --probe <project>/journey.json --require-files --json
```

The `audit` field reports `passed`, `failed`, `incomplete` or `unknown`, findings and coverage.
Exit 0 means only the declared automated scope passed; exit 2 means measured defects,
inconclusive findings or missing measurements; exit 1 means an invalid contract, changed probe,
tampered/missing evidence or unavailable required tool. Audit checks always verify bound files,
even if `--require-files` is omitted. Without `--probe`, the command retains legacy receipt
validation and does not evaluate state accessibility quality.

## Read the evidence

`accessibility.json` holds ordered states, assertion observations and raw axe results, including
violations and incomplete checks. It also binds screenshots and DOM per state by SHA-256. States
that cannot be reached are not scanned; later states are explicitly unmeasured. Rerun the same
declaration after a fix and compare state-specific findings. Changing the declaration invalidates
the previous audit, including whitespace changes, because its original bytes are hash-bound.

Keyboard/screen-reader behavior beyond declared assertions, contrast requiring manual review,
other pages, breakpoints and undeclared states remain unassessed. Keep manual assessment and
visual acceptance separate. Use non-sensitive fixtures for the first run: screenshots, DOM and
axe node snippets may contain application data.

Official method and API sources:
[Playwright accessibility testing](https://playwright.dev/docs/accessibility-testing),
[axe-core API](https://github.com/dequelabs/axe-core/blob/master/doc/API.md).
