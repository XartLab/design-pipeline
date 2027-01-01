---
description: "Read-only: where motion would explain a change, and where it should not be added."
argument-hint: "<page, screens or diff to read>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Read-only: where motion would explain a change, and where it should not be added.

Request: $ARGUMENTS

Deliver: A short list of motion candidates (place, what changes, the one purpose, the budget) and a separate list of candidates rejected with the reason (frequency, purpose, function or budget). Read-only: nothing is edited.

Judged job: say which findings are judgment; nothing here is measured.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command find-motion [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Use the passage relevant to this request in `<skill-root>/vendor/emil-skills/upstream/skills/find-animation-opportunities/UPSTREAM-SKILL.md` before choosing an approach. Apply it within the project's constraints. Distinguish design judgment from measured behavior.
2. Read `designer-pipeline skill --reference animation-opportunity-and-review --section 1-opportunity-screen-before-implementation` and `designer-pipeline skill --reference ui-transition-rules --section select-by-the-state-change`.
3. Walk the surfaces for state changes that are static today: show and hide, insert, remove, reorder, loading to loaded, an error appearing, a selection moving. Put each through the screen: frequency, one named purpose, function, budget. Keyboard-driven and high-frequency actions are rejected here, with the reason written down.
4. Keep only high-conviction candidates. For each, name the effect with a term from `designer-pipeline skill --reference motion-vocabulary --list` (or `designer-pipeline design-system search --kind doc --query "<description>"`) and give the budget from section 1 (press 100 to 160 ms, small popovers 125 to 200 ms, dropdowns 150 to 250 ms). Do not invent a count; if nothing survives, say so.
5. Label everything as judgment: nothing in this command is measured. Finish by offering `/design-pipeline:motion` for the candidates the user picks.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
