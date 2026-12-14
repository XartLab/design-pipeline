---
description: "One component, motion, shot or fix, built and measured in the browser."
argument-hint: "<the component or fix>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

One component, motion, shot or fix, built and measured in the browser.

Request: $ARGUMENTS

## Focused edit

For a requested local UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Start with one existing primitive or a small component for a distinct responsibility. Connect its event to a real caller and verify the next user action there.
Report the change and what you verified, then stop. Use the full procedure below for a requested audit, specification or broader deliverable. A review alone stays read-only.

## Full procedure

Deliver: The change, plus measured checks reported separately from the owner's visual acceptance.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Run `designer-pipeline next --project-root . --deliverable ui` (or web, film, edit). Without --tier it starts quick.
2. Follow each returned action. Use the project's existing tokens, components and helpers before writing new ones.
3. Report the checks and ask the owner to accept the result; a passing check is not visual acceptance.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
