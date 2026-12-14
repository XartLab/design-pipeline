---
description: "Mobile web traps: viewport height, safe areas, tap highlight, input zoom, overscroll."
argument-hint: "<page or app shell>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Mobile web traps: viewport height, safe areas, tap highlight, input zoom, overscroll.

Request: $ARGUMENTS

## Focused edit

For a requested local UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Use the project's existing viewport handling. Check that the focused field and action remain reachable as the visible area changes and returns.
Report the change and what you verified, then stop. Use the full procedure below for a requested audit, specification or broader deliverable. A review alone stays read-only.

## Full procedure

Deliver: Mobile traps for one page: a measured list (value, threshold, fix) from the 390 px audit, a scanned list of source lines for the traps no audit measures, and the rules that need a real phone.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Run `designer-pipeline verify interaction --page <page.html>`; read the 390 px column: sideways overflow (`audit.horizontal-overflow`), boxes outside the viewport (`audit.viewport-bounds`), hit areas and spacing (`audit.target-size`, `audit.control-gap`), clipped text (`audit.content-clipping`), type floor (`audit.font-size`). Add `--stress` for long text and unbroken words.
2. Copy the written probe to a new name, add the declarations below and run the copy with `--probe`. Input zoom: `declare.scales` with property `font-size`, selector `input, textarea, select`, whole-number values 16 to 79 and tolerance 0.05, so a field under 16px is off the scale and fails with its value. Tap highlight and sticky hover: `declare.touch` on `a, button, [role=button]` with `expectTapHighlight` `none`. Fixed bars and sheets: `declare.overlays` with the bars in `sticky`.
3. Traps the audit does not measure are scanned from source, not measured: run `grep -nE "100vh|user-scalable|maximum-scale|viewport-fit|safe-area-inset|overscroll-behavior|touch-action" <html and css files>` and read each hit against `designer-pipeline skill --reference mobile-web --section 1-viewport-units` (also `--section 4-tap-latency-and-touch-action`, `5-overscroll-and-pull-to-refresh`, `6-safe-area-insets`). Report a hit as a finding only when the rule is broken (for example `100vh` on a shell, `env(safe-area-inset-*)` without `viewport-fit=cover`, `user-scalable=no`), with the line.
4. Deliver measured findings and scanned findings in separate lists. A headless desktop browser cannot reproduce browser-bar viewport changes, sticky hover timing, input zoom, overscroll, safe areas or the software keyboard; list which of these were checked from code only and need a real device (`designer-pipeline skill --reference mobile-web --section 10-status-bar-and-verification`).
5. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/skills/mobile-native/UPSTREAM-SKILL.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
