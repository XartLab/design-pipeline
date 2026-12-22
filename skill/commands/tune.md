---
description: "Adjust a built screen until it reads right for the task, one cause at a time in a throwaway copy, or leave it as it is."
argument-hint: "<the built screen, and what reads wrong (or 'check it')>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Adjust a built screen until it reads right for the task, one cause at a time in a throwaway copy, or leave it as it is.

Request: $ARGUMENTS

Deliver: For each observation: state and width, the one change tried, before and after captures under the same conditions, kept or discarded with the reason; the list of what was left unchanged because it already read correctly; and anything that needs the owner's eye.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Read `designer-pipeline skill --reference ui-structure --section adjust`. Name each observation against its task card with state and width. With no observation, report that the screen stands and stop.
2. Capture the baseline at every state and width that shares the element. Use the same fixture data, theme, fonts and motion preference for every later capture.
3. Try one cause in a copy or a disposable page, in the order grouping, alignment, spacing, component variant, type, with existing tokens and variants only. For a value found by eye, expose it with `/design-pipeline:lever`. Do not touch defaults, permissions, submit conditions, keyboard order or the meaning of a label.
4. Recapture and rerun the journeys and the audit (`designer-pipeline verify interaction --probe <file>`). Keep the change only if the observation is gone and no sharing state regressed at either width; judge by what the task needs (told apart, readable before submit, reachable), never by a number the change set for itself.
5. Write kept changes back to the source; discard the rest and record why. Stop when the card reads correctly, when the next step would change structure (`/design-pipeline:structure`), or when it is a matter of taste: show before and after and ask. For blur, depth and staged entrances read `designer-pipeline skill --reference ui-structure --section material-and-pacing`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
