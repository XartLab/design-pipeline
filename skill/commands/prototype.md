---
description: "Several versions of one component or screen behind a switcher, to compare side by side."
argument-hint: "<the component or screen, and what should differ between versions>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Several versions of one component or screen behind a switcher, to compare side by side.

Request: $ARGUMENTS

Deliver: One HTML page holding three or four versions of the same component or screen behind a switcher: keys 1 to 4 and the arrow keys change the version, the address hash records it, and every version reads the same data.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Use the passage relevant to this request in `<skill-root>/vendor/emil-skills/upstream/skills/prototype/UPSTREAM-SKILL.md` before choosing an approach. Apply it within the project's constraints. Distinguish design judgment from measured behavior.
2. Put the versions on one primary axis from the table in `<skill-root>/vendor/interface-discipline/upstream/skills/variant/UPSTREAM-SKILL.md` (structure, density, emphasis, type, voice), each at a different position, with secondary choices following from it. Every version first clears the same floor, the escalation triggers in `<skill-root>/vendor/interface-discipline/upstream/skills/better-interface/UPSTREAM-SKILL.md`; a direction that only works by breaking it is dropped and said so.
3. Read `designer-pipeline skill --reference direction-preview --section versions` and `--reference tweaks-variants --section principles`. Name what varies (layout, density, hierarchy, interaction model), at least two real axes apart, and what stays fixed.
4. Write one fixture of real content for the component, including a long, an empty and a missing case. Every version renders from that one object; no version has its own copy.
5. Build `prototype.html` as one page: each version is a function from the fixture to markup with styles scoped under `[data-version="a"]`, so one cannot leak into another. The switcher is a visible row of buttons with labels, plus keys 1 to 4 and left/right arrows, and it writes the id to `location.hash` so a version can be linked. Version a is the one you would ship.
6. Run `designer-pipeline verify interaction --page prototype.html` and report the measured findings per version (reach by keyboard, focus, overflow at 1280 and 390, hit areas) as computed. Which version is better is judgment; the user picks, and only the pick is built for real.
7. Hand over the page and one line per version: what it bets on and what it gives up. Do not recommend by default; recommend only if asked.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
