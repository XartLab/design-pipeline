---
description: "A cover, key visual, banner, title card or UI panel rendered from a style pack template."
argument-hint: "<what image, which style>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

A cover, key visual, banner, title card or UI panel rendered from a style pack template.

Request: $ARGUMENTS

Deliver: The rendered SVG or HTML, with its render-time check.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command template [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Run `designer-pipeline template list --style <style>` and pick the closest template.
2. Run `designer-pipeline template render <id>`; for SVG or HTML also `template check --browser`.
3. Show the result and the check; the owner judges how it looks.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
