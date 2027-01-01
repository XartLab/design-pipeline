---
description: "Several versions of one component or screen behind a switcher, to compare side by side."
argument-hint: "<the component or screen, and what should differ between versions>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Several versions of one component or screen behind a switcher, to compare side by side.

Request: $ARGUMENTS

Deliver: One HTML page holding three or four versions of the same component or screen behind a switcher: keys 1 to 4 and the arrow keys change the version, the address hash records it, and every version reads the same data.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command prototype [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Use the passage relevant to this request in `<skill-root>/vendor/emil-skills/upstream/skills/prototype/UPSTREAM-SKILL.md` before choosing an approach. Apply it within the project's constraints. Distinguish design judgment from measured behavior.
2. Read `designer-pipeline skill --reference direction-preview --section versions` and `--reference tweaks-variants --section principles`; from the first take only the shared content and scoped styles, because its version count and axis count are for whole-direction previews. Name what varies and what stays fixed. Versions of one component take one primary axis (structure, density, emphasis, type or voice), each at a different position on it; a secondary choice that follows from the position is coherence, not a second axis. Versions of a whole screen differ on at least two real axes (layout, density, hierarchy, interaction model); that is this project's own rule. Every version first clears the same floor, the escalation triggers in `<skill-root>/vendor/interface-discipline/upstream/skills/better-interface/UPSTREAM-SKILL.md`; a direction that only works by breaking it is dropped and said so.
3. Write one fixture of real content for the component, including a long, an empty and a missing case. Every version renders from that one object; no version has its own copy.
4. Build `prototype.html` as one page: each version is a function from the fixture to markup with styles scoped under `[data-version="a"]`, so one cannot leak into another. The switcher is a visible row of buttons with labels, plus keys 1 to 4 and left/right arrows, and it writes the id to `location.hash` so a version can be linked. Version a is the one you would ship.
5. Run `designer-pipeline verify interaction --page prototype.html` and report the measured findings per version (reach by keyboard, focus, overflow at 1280 and 390, hit areas) as computed. Which version is better is judgment; the user picks, and only the pick is built for real.
6. Hand over the page and one line per version: what it bets on and what it gives up. Do not recommend by default; recommend only if asked.
7. Second reference: the heading that matches this request in `<skill-root>/vendor/interface-discipline/upstream/skills/variant/UPSTREAM-SKILL.md`. Project tokens, an earlier decision and a measured result win over it.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
