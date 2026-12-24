# Design

- **Always on, not opt-in.** The missed faults came from a pass nobody had asked for. Tabs carry a
  standard role, so the audit finds them without a declaration. What cannot be inferred is declared:
  switches without the role, and which boxes a board is made of.
- **Tiles are declared, and a board must declare them.** Empty space is normal on a landing page and
  a fault on a board, so the blank rule cannot run on every element. Two tab lists on one screen is
  the measurable sign of a board.
  Side by side means in the same panel and within one screen height, so nested tabs and the far ends
  of a long page do not count.
- **A tab is known by its place and its words.** Digits are left out, because a live count changes
  between the scan and the press; every attempt counts towards the limit, so the pass always ends.
- **Hidden body overflow clips at the viewport.** CSS hands it over, so the clip edge is the viewport,
  or the body where its box reaches further.
- **Blank is a corner rectangle.** Counting covered pixels flags every table with a label on the left
  and its value on the right. The largest empty rectangle against a corner catches a short list, a
  sparse column and an unfilled last row, and leaves those tables alone. A painted wrapper larger
  than half the tile counts as its surface.
- **Half rows are allowed, half columns are not.** A list that scrolls may end mid-row. Cards that
  must stay whole are named in `items`.
- **Order.** Tabs before switches and inner tabs before outer ones, so a view is finished before it
  is left. Each control remembers the route that showed it, so one that went out of sight is reached
  by opening that route again; if that fails it is reported, never dropped.
- **Animations run out.** Finishing them early left the sample in a layout no visitor sees, so the
  pass waits for quiet, for at most 1.5 seconds.
- **A light pass per stop.** `auditPage` gains the pass kind `view`: the shared bounds code and the
  tile rules only. The full audit at each stop would take several times longer.
- **Not covered:** menus, dialogs, sideways scrolling, blank space inside a chart.
