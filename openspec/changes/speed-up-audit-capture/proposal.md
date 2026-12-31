## Why

An audit probe spends almost all of its time waiting. On a nearly empty page one probe at two viewports took 12.5 s: six page loads (5.7 s) and six fixed one-second settles, with under 0.5 s of measuring (#575). Time grows with the number of probes, so a CI test with 28 probes took 330 s.

Two of those costs buy nothing. Every viewport loads the page a third time for the view pass, even when the page has no tab, switch or scroll region. And probes that cannot affect each other wait in line for one page.

## What Changes

- The view pass reads the page the audit has already loaded when that page has a single view and no declaration made the audit drive it. Otherwise it keeps its own fresh load.
- When every probe of a file is an audit and the page is a local file, each probe gets its own browser and several run at once: half the cores, at most four. Probes that measure against the clock (overlays, transitions, state rooms, layout shift) run alone afterwards.
- Reused: `recordViews`, `auditPage`, the probe schema, the capture schema and every threshold. Settle times do not change.

## Impact

- `skill/scripts/interaction-capture-core.cjs`, `skill/scripts/interaction/views.cjs`.
- Probe results stay in file order, and each probe's request log holds only its own requests.
- Local audit probes no longer inherit storage that an earlier probe of the same file wrote.
- Pages behind a server, and files that mix in journeys, settle or scroll probes, keep one page and run in order.
