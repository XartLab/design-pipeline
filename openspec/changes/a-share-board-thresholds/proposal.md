# A-share board: linked themes, thirteen filled gaps and draggable thresholds

## Why

Issue #553. The board example (#554) answered 271 of the 288 catalogued components in full and 13 only
in part, and had no view for how one theme leads another. Its answers were also fixed: a viewer could
read "33 of 44 high openers held" but could not ask from which opening gain that stops being true.

## What changes

- Six views: linked themes, events, seat buying by theme, futures heat, search, company background.
- One slider mechanism (`knobs.js`) used by 11 views: the threshold moves the picture, the result and
  the difference from its baseline together. It extends the existing view object, no second renderer.
- A cover with one card per question (`home.js`).
- `EVERY`, `EXIST`, `COUNT` and `CROSS` keep unknown history unknown, so `NOT` cannot turn it into a match.

- Three workspaces (before, during and after the session) in front of the existing views, built from
  KatanaUI parts in `desk/` and shipped as `desk.js` and `desk.css`. They read the same stocks, themes
  and daily bars as the 47 views. Up to 9:52 each stock's move, each theme's net flow, turnover, the
  number of rising stocks and the number of limit-downs are the same figures as in those views.
- Sector rotation with a date slider, and a leader/follower table with a threshold slider.

## Impact

- `examples/a-share-board/`, `docs/research/a-share-data-questions.md`, `tests/a-share-board-formula.test.cjs`.
- The packaged skill, its CLI, gates and receipts are unchanged. All market data stays invented.
- Not included: live commentary (two components) and seat alerts, which need a person, an agent or a backend.
