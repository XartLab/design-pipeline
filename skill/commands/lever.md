---
description: "Build a small tool (tuning panel, sliders) to find a value by feel instead of guessing."
argument-hint: "<the value or values to find by feel, and the page>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Build a small tool (tuning panel, sliders) to find a value by feel instead of guessing.

Request: $ARGUMENTS

Deliver: A local tuning panel (one control per value, live preview) for the page, the check that every control changes something, and the values the owner saved, folded back into the project tokens.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command lever [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Name the values to tune (at most six, each decided by looking: a duration, a delay, an accent, a radius, a density). Read `designer-pipeline skill --reference tunables --section what-to-expose`; give each a range the design survives and a default equal to the current look.
2. Run `designer-pipeline tunables init --project-root <dir>`, add the printed `<script src="tunables.js"></script>` as the first script of `<head>`, and declare the params in `tunables.json`. Read each value at the one place that builds the thing it changes (`--reference tunables --section read`); never copy the number elsewhere.
3. Run `designer-pipeline tunables check --project-root <dir>` (every param read, every `tunable()` id declared) and `tunables probe --project-root <dir>`. A `param-no-visible-effect` warning means the control does nothing: fix it before showing it. These are computed.
4. Run `designer-pipeline tunables panel --project-root <dir>` in the background and give the user its local URL; only Save writes the files. The owner finds the value by eye, which is judgment; the panel previews and does not render or accept.
5. After Save, run `tunables list`, report each chosen value against its default, and write the chosen values into the project's tokens (`DESIGN.md` or `MOTION.md`) so the number lives in one place. Keep `tunables.json` only if the owner wants the panel kept.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
