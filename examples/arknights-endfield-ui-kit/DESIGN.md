---
version: "1.0"
name: Relay Terminal
description: An operations terminal kit in an industrial field-terminal grammar
colors:
  ground: "#1b1c1f"
  panel: "#232428"
  panel-raised: "#2d2e33"
  panel-deep: "#121315"
  rule: "#34353a"
  rule-strong: "#7a7b82"
  ink: "#f0f0ea"
  ink-muted: "#c2c2bb"
  ink-dim: "#9a9a94"
  accent: "#dcf23a"
  accent-strong: "#e8ff4a"
  primary: "#dcf23a"
  on-accent: "#121315"
  focus-ring: "#dcf23a"
  alert: "#ff6a5f"
  caution: "#f0b43c"
  ok: "#6fcf8e"
  scrim: "#000000"
typography:
  title-page:
    fontFamily: "\"Noto Sans CJK SC\", \"Noto Sans SC\", \"Source Han Sans SC\", \"PingFang SC\", \"Microsoft YaHei\", system-ui, sans-serif"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0.04em
  title-dossier:
    fontFamily: "\"Noto Serif CJK SC\", \"Noto Serif SC\", \"Source Han Serif SC\", \"Songti SC\", serif"
    fontSize: 36px
    fontWeight: 900
    lineHeight: 1.2
    letterSpacing: 0.02em
  head-section:
    fontFamily: "\"Noto Sans CJK SC\", \"Noto Sans SC\", \"Source Han Sans SC\", \"PingFang SC\", \"Microsoft YaHei\", system-ui, sans-serif"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: 0.12em
  body:
    fontFamily: "\"Noto Sans CJK SC\", \"Noto Sans SC\", \"Source Han Sans SC\", \"PingFang SC\", \"Microsoft YaHei\", system-ui, sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.6
  body-strong:
    fontFamily: "\"Noto Sans CJK SC\", \"Noto Sans SC\", \"Source Han Sans SC\", \"PingFang SC\", \"Microsoft YaHei\", system-ui, sans-serif"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.5
  label:
    fontFamily: "\"Noto Sans CJK SC\", \"Noto Sans SC\", \"Source Han Sans SC\", \"PingFang SC\", \"Microsoft YaHei\", system-ui, sans-serif"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0.08em
  readout:
    fontFamily: "\"Noto Sans CJK SC\", \"Noto Sans SC\", \"Source Han Sans SC\", \"PingFang SC\", \"Microsoft YaHei\", system-ui, sans-serif"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.2
  readout-lg:
    fontFamily: "\"Noto Sans CJK SC\", \"Noto Sans SC\", \"Source Han Sans SC\", \"PingFang SC\", \"Microsoft YaHei\", system-ui, sans-serif"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.1
  code:
    fontFamily: "\"JetBrains Mono\", \"IBM Plex Mono\", \"DejaVu Sans Mono\", ui-monospace, monospace"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0.04em
  slogan:
    fontFamily: "\"JetBrains Mono\", \"IBM Plex Mono\", \"DejaVu Sans Mono\", ui-monospace, monospace"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0.6em
rounded:
  radius-none: 0px
  radius-pill: 9999px
spacing:
  space-1: 4px
  space-2: 8px
  space-3: 12px
  space-4: 16px
  space-5: 20px
  space-6: 24px
  space-8: 32px
  space-10: 40px
  space-12: 48px
  space-16: 64px
---

# Relay Terminal

## Product Context
An operations terminal for automated industrial systems: an operator keeps it open through a shift, glances at
it most of the time, and must notice within a second when a unit goes over a limit or a feed goes stale. Desktop
and large screens first; phones stay readable. The kit ships the grammar, a design-system package and three page
templates (run center, task panel, unit dossier); the demo content is an original fictional institution,
北嶂矿务联合体 · 第七中继站 (BEIZHANG MINING CONSORTIUM · RELAY 07). Real brands: none.

## Overview
A field-terminal reading of an industrial game UI grammar: one shared left line, a fluorescent current block that
bleeds to the screen edge, a right-aligned bracketed title with a `//` section line, rows of state on a neutral
dark ground, drawn condensed Latin and drawn geometric numerals. Rules for agents live in
`design-system/README.md`; the measured grammar and its sources are in `GRAMMAR.md`.

## Colors
`ground` (#1b1c1f, L* 10) under everything; `panel`, `panel-raised`, `panel-deep` for raised, hover and recessed
surfaces; text in `ink`, `ink-muted`, `ink-dim` (the darkest text, 4.5:1). `accent` (#dcf23a, L* 91, h 110°) is the
only accent and marks only what is current or actionable. `alert`, `caution` and `ok` are small status marks,
always beside a word.

## Typography
CJK sans for text and the page title (32px, at most about three times the 12px label); CJK serif once, for the
unit name on the dossier; mono for codes and times; drawn condensed lettering for Latin display and drawn
geometric bold outlines for key numerals, both set at build time so no display font is needed.

## Layout
Left line at 0.06W, nav rail to 0.20W, right line at 0.94W; two content panels about 1 : 1.35 with the status bar
and footer full width. At least a third of each screen stays empty. Under 760px everything stacks.

## Elevation & Depth
Flat; shadows only on the dialog and toasts.

## Shapes
Square everywhere; capsules only for buttons, tags and lamps; the current nav block ends in a 12px tip.

## Components
Nav rail, page title, section head, readout, stat grid, key-value table, status lamp, tag, task row, terrain,
legend, terminal log, source line, slogan, buttons, tabs, dialog, toast, art slot, mission row — one folder each
under `design-system/components/`.

## Do's and Don'ts
Do keep every label on the left line, mark state with a lamp and a word, and keep the accent for the one current or
actionable thing per area. Don't use the accent on data or categories, set text darker than `ink-dim`, add a second
accent, round panels, or draw figures, machines or logos in code: art slots carry a task sheet instead.

## Source Decisions
- Adopted: the layout grammar measured in `docs/research/arknights-endfield-template-study.md` (24 in-game UI
  screenshots: nav 0.06–0.20W with the current block bleeding to x = 0, title right-aligned to 0.94W, content panel
  0.545–0.94W, fluorescent yellow-green only on primary buttons, tags and current items in 14 of 24, dark scene
  L* median 15) and the terminal dialect of `skill/references/industrial-document-sheets.md`. Values were
  re-entered as our tokens and rebuilt in our own CSS.
- Changed: the content panel starts under the title block instead of at 0.475H, so a data screen keeps the title
  and the readouts on one screen; the ground is darker than the measured scene (L* 10 against 15) because the
  scene there is a picture behind the UI and here it is the UI itself; the accent hue was set to 110° inside the
  measured 92–115° band and checked at 13.6:1 on the ground.
- Rejected: any character art, logos, names, numbering, event names, faction marks or place names of the reference;
  its red NEW dots and decorative thin vertical lines (decoration without a job here); glow, scanlines and hazard
  stripes.
