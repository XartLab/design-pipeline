---
description: "Build UI from a Figma file or a design image so it matches, using the project's tokens and components."
argument-hint: "<Figma link or design image>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Build UI from a Figma file or a design image so it matches, using the project's tokens and components.

Request: $ARGUMENTS

Deliver: The built UI, a comparison against the design, and the deviations left for the user to decide.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Follow `<skill-root>/vendor/interface-discipline/upstream/skills/build-design/UPSTREAM-SKILL.md`: read the design at its source (`figma.md` beside it covers Figma), map it onto the project's tokens and components, and build only what the design shows.
2. Compare the result against the design side by side. Values come from the design, not from taste.
3. Report each deviation and stop. A change the design does not show is the user's call.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
