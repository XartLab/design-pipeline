## Context

Upstream measures with a Playwright harness: Slow 4G with the cache off, 390 and 1440 wide, mobile
CPU slowed 4 times, a 3 second wait after load, and a `PerformanceObserver` for `layout-shift`
entries. Network emulation does not slow a local `file://` page, which is what this audit loads, so
the late arrival is reproduced by holding the response instead. It separates shifts the user asked for from shifts nothing explains, and it checks shifts
after interaction. This repository already loads each viewport for the audit, so the measurement
belongs on that load, not in a second harness.

## Decisions

1. **A field of the audit probe.** Same reasoning as `stress`: page binding, local-files-only rule,
   gate record and lineage apply unchanged. No new gate or receipt.
2. **Hold the response, do not throttle the network.** Request interception answers each image,
   font, media, fetch and xhr request `holdMs` (default 500) late; the document, scripts and styles
   are not held. Cache is disabled for the pass; interception, cache setting and observer are undone
   afterwards. CPU slowdown is not applied: it would also stretch the settle window, and the
   deterministic hold already reproduces the ordering that causes shifts.
3. **Observer before page scripts.** Installed through the browser's pre-navigation script hook so
   early shifts are not lost; entries are buffered.
4. **CLS is the largest session window**, shifts less than 1 s apart, window at most 5 s, excluding
   shifts with recent input, as Chrome computes it. The per-shift list keeps `afterInput` ones so
   they can be judged, not hidden.
5. **Findings name the element, never its text.** Selector path by tag, id and first classes; page
   text is data and is never copied into the report.
6. **What it cannot see is stated.** Cross-origin frame content, transform-only movement, off-screen
   elements and growth that moves nothing are listed in coverage as `blind`, so a pass is never read
   as "no shifts".
7. **Technical conformance only.** A pass says the measured window held below the threshold; it does
   not say the load feels good.

8. **A control that jumps is a finding even when the score is tiny.** A button is small, so a
   200 px jump scored 0.0008 on the test page. Below 0.1 a viewport therefore also fails when a
   control (link, button, input, select, textarea, summary, role button, link or tab) moved 4 px or
   more; sub-pixel jitter is listed, not failed.
9. **A likely cause per element, from the page.** Newly inserted (`late-insert`), moved with no size
   change (`pushed`), media without declared size (`unsized-media`), text that changed size
   (`text-resize`), else `resized`. These are labelled "likely"; the fix text says where to look.

10. **Same-origin frames are read; the score does not depend on naming.** The observer is installed in
   every frame, so each readable child frame's entries are merged with selectors prefixed
   `iframe N:`; frame timelines start at their own navigation, so the session window across frames is
   approximate. A score above the bound with no nameable element is a `document` finding, so
   verification and native completion cannot disagree.

## Open questions

1. Flow-driven shifts (click through a declared flow, then measure) are left out of this change.
2. The 500 ms default hold and the 0.1 bound are assumptions, not measurements of real connections.
