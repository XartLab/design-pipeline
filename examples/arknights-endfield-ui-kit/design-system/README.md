A field-terminal kit for running automated industrial systems: one shared left line, a fluorescent current block
that bleeds to the screen edge, a right-aligned bracketed title, rows of state on a neutral dark ground. One theme
(Field terminal), because the grammar has one: a dark scene and one accent.

## Content fundamentals

- Write Chinese first. English appears only as small captions under readout labels (`code`, 0.12em) and in the
  footer slogan; it names, it never translates a sentence.
- Page and section names start with the drawn `//` mark; the page title sits in `[ ]` brackets. Titles are short
  nouns: 运行中心, 本周维护委托, H-03 档案.
- State words are fixed: 运行, 暂停, 越限, 待命, 离线; a stale feed reads 过期 · time · source. One state, one word.
- Codes are fixed-format and set in `code`: pages `K-01`, units `H-03`, tasks `M-01`, log sources `ERR`, `SYS`, `OPS`.
- Numbers: tabular figures, a narrow space every three digits (`1 284.6`, `18 406`), one space before a unit
  (`312.4 t/h`, `118 °C`), the minus sign `−`, times `HH:MM:SS`, dates `YYYY-MM-DD`. Every number answers where
  from and when: the source line names the feed and its sampling.
- Alert copy says what happened, the measured value and the limit (牵引电机温度 118 °C，超过上限 110 °C，已降速); no
  exclamation marks, no adjectives about urgency. Log lines have no full stop.
- Fixed actions: 领取, 前往, 未解锁, 全部领取, 确认停车, 取消, 关闭.

## Visual foundations

- Colour: `ground` everywhere; `panel` for raised surfaces (dialog, toast, tab panels); `panel-deep` for wells
  (terrain, slots); `panel-raised` for hover. Text is `ink`, then `ink-muted`, then `ink-dim` (the darkest text, still
  4.5:1; nothing darker is ever text). `rule` is decoration, `rule-strong` is a control edge.
- One accent: `accent` (fluorescent yellow-green) marks only what is current or actionable: the current nav block,
  the primary capsule, the selected tab bar, a claimable progress bar, a time-limited tag, the focus ring. Never on
  data, never on a category.
- Status colours are small and always with a word: `alert` (over limit), `caution` (stale or near limit), `ok`
  (the running lamp only). Pages declare these roles on `<html>` (`data-hue-*`) so `template check --browser`
  measures the budget: alert and caution together under 1% of the canvas.
- Type: `title-page` (32px) once per page; `title-dossier` (serif 36px) once on the dossier; `head-section` for
  section heads; `body`, `body-strong`, `label` (12px, the smallest Chinese); `readout` and `readout-lg` for numbers;
  `code` for codes and times; `slogan` for the footer line. Titles stay at most about three times the label; key
  readouts are two steps above their labels. Latin display (`//`, codes in display, the dossier code) is drawn
  condensed lettering; key numerals are drawn geometric bold outlines, both set at build time.
- Layout: the shared left line at `--edge` (6vw, 0.06W): brand, nav labels, footer. The nav rail is `nav-w`
  (0.20W); content runs to the right line (`--right`, 0.94W); the title is right-aligned to it. Two content panels
  split about 1 : 1.35; status bar and footer run the full width. Keep at least a third of the screen empty.
- Borders and radii: square (`radius-none`) everywhere; capsules (`radius-pill`) only on buttons, tags and lamps.
  Rows are separated by 1px `rule`; the selected or over-limit row has a 2px left `bar`.
- Depth: flat. `shadow-dialog` and `shadow-toast` only.
- States: hover steps a fill (`ground` → `panel-raised`, `accent` → `accent-strong`); pressed moves 1px over
  `dur-press`; focus is a 2px `focus-ring` outline offset 2px (nothing is clipped, so the ring reads all round);
  disabled is `panel-raised` with `ink-dim`, never opacity; loading is `aria-busy` with a turning half ring.
- Motion has three causes only (see `MOTION.md`): a value changed (one `dur-flash` underlay), a state changed (the
  current block or tab bar wipes in over `dur-bleed`; alerts are a hard cut), the user acted (hover, press). Nothing
  loops; under `prefers-reduced-motion` everything resolves in 1ms.
- Responsive: under 1100px the edges shrink to 24px; under 760px the rail wraps into rows under the brand, panels
  stack, the row trace and codes drop, key-value values move under their labels.

## Iconography

- One icon: a 2px close cross in `currentColor` on a 24px grid, 16px in the icon button. State is lamps and words,
  not icons; the `//` mark is drawn lettering, not an icon.
- No logo file ships: the mark is a relay mast over a ground line drawn from bars (`MARK` in `build/parts.cjs`), 32px
  beside the site name at the top of the left line. Replace it with the product's own mark at the same size; never
  redraw a real organisation's logo.
