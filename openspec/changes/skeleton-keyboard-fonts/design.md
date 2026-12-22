# Design

## Measurements

- Skeleton match: the declared element is put in its `loaded` state (default: as the page rests) and
  then in its `loading` state, through the same state application `audit.state-room` uses (attributes
  set, classes toggled, transitions off, forced reflow, put back in a `finally`). The border box is
  read in each. The height may differ by `max(4px, 5% of the loaded height)`; top and left by 1px
  (`alignmentPx`). A transform on the element is indeterminate, as in `audit.state-room`.
- Keyboard walk: Tab is pressed for real (puppeteer), so the browser's own focus order decides. This
  cannot run inside `auditPage`, so the driver (`interaction-capture-core.cjs`) runs it after the state
  passes, the way `audit.state-contrast` is filled in, and `auditPage` only reports whether it was
  declared. Page-side functions blur, set the sequential-focus starting point to the document start
  (a removed sentinel node), list the targets with their resting boxes and styles, and read each stop.
  Stops are capped at 80; a walk that hits the cap lists what it did not reach as not measured.
- Targets: a radio group's Tab stop (its checked radio, or the first when none is checked) is chosen
  among the group's members across the whole document, and only then are the targets cut to the
  declared scope. Choosing inside the scope first would take an unchecked in-scope radio as the stop
  when the checked one lies outside, and fail it although the browser correctly skips it.
- Focus visibility is a change of the stop's own computed style (outline, ring, border, background,
  text colour or decoration) against its resting style. The contrast of a ring stays in
  `audit.state-contrast`, whose measurement is internal to the forced-state pass and is not
  duplicated here. An element under 2px or transparent is listed as not measured.
- Reading order: boxes share a row when they overlap vertically by at least half the shorter one;
  the next stop is out of order when it is in an earlier row or earlier inline in the same row
  (reversed for right-to-left). Positions are those of the resting page, so a scrolling row does not
  reorder itself while it scrolls.
- Trap: Tab leaving focus on the same element, or a cycle that does not include the first stop.
  Returning to the document or to the first stop ends the walk. An iframe is the exception: while Tab
  moves through its controls the page's active element stays the iframe, so consecutive reads of the
  same iframe are one stop and the walk goes on, neither a trap nor a cycle.
- After the walk, focus emulation is turned off again and the page is brought to the front: Tab past
  the last element hands focus to the browser, and a page without focus never runs the focus
  handlers the next load's checks depend on (found as `audit.focus-obscured` failing at the second
  viewport).
- Font bytes: `Network.responseReceived` with type Font or a font MIME type, bytes from
  `Network.loadingFinished.encodedDataLength` (the received data length for a `file:` URL). Network is
  now enabled for every run, and the cache is off, so the bytes are a first visit's.

## Decisions

- Both new checks are optional and report `not-declared` without their declaration.
- `--max-font-kb` follows `--max-cls`; without it font bytes are reported, never failed. The
  report carries `thresholds.maxFontKb` only when the flag was given.
- The `loading` state must set something; a probe that sets nothing compares an element with itself.

## Result classes

Measured: `audit.skeleton-match`, `audit.keyboard-walk`, font bytes. Judged: implicit state machines.
Visual: not verified.
