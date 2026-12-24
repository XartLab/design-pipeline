## Why

`verify interaction` audits a page as it loads. A board keeps most of itself behind tabs and scroll
edges: the A-share sample has 51 tabs, and its first version cut +53 to "+5" on a tab nobody had
opened. Run on that version, the audit reported no clipped text at rest and 16 on one desk and at
least 100 on another once two tabs were open. It also had no rule for an empty tile or a half-shown
column, stopped with an error at 5,000 visible elements (the board has 7,327), and nothing said a
board has to be audited (#553).

## What Changes

- Every audit gets a view pass (`interaction/views.cjs`): press each `role="tab"` and declared
  switch, nested ones included, scroll each region of what opened, and read the four overflow codes
  again at each stop. Only what is new is reported, marked `"pass": "views"`.
- An audit probe accepts `views`: `switches` and `tiles`. Over the tiles two checks are read:
  `audit.blank-area` (an empty corner rectangle above `maxBlank`, default 25%) and `audit.cut-item`
  (a column header or declared card only partly shown).
- A page with two or more tab lists on one screen is a board. Without declared tiles it fails
  (`audit.board-tiles`); a tab that does not open fails (`audit.view-unreached`). Native completion
  needs a settled view record at every viewport.
- Two false alarms of the overflow checks are fixed: a font box taller than a tight line is not
  clipped text, and a body whose overflow the viewport takes over clips at the
  viewport, not at its own zoomed box. The element limit
  is 15,000.
- `evidence refs` waits for two drawn frames at each step of its scroll walk. It waited a fixed time,
  so a slow frame lost lazy images and appended content; its own test failed 6 of 7 runs on
  `01b07b57` on the maintainer's machine and passes 8 of 8 with the wait.
- The board sample carries its own probe, and a repository test runs its view pass.

## Impact

- Same gate, probe schema and result schema; coverage entries gain `views`. The 50 audit codes are
  unchanged. A page with tabs that passed at rest can now fail.
- One more page load per viewport, plus a fraction of a second per tab and scroll stop. The board
  (35 views, 106 stops) takes about a minute.
