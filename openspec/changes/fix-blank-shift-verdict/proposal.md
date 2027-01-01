## Why

`verify shift` reported `passed` with exit 0 on a page whose script threw before painting anything: nothing moved, so the score was 0 (#577).

## What Changes

- A width with no largest-contentful-paint, no first-contentful-paint and no visible characters is `unmeasured`; the command exits 2 and says the page did not paint. First-contentful-paint keeps canvas-only pages measurable.
- Each width lists the page's uncaught errors in `errors`.
- Native-interaction tests that spawn the runner are skipped on win32, and one test asserts the win32 `unsupported` result (#579). No runtime behaviour changes there.

Not in scope: failing a width because the page threw, and native runner execution on Windows.

## Capabilities

### Modified Capabilities

- `design-pipeline`: ADDED `Shift verification does not pass a page that painted nothing`.

## Reuse

`verify shift` and its `design-pipeline.shift-report.v1` report; the `unmeasured` status and exit 2 already used by `verify interrupt`. No gate or schema is added.
