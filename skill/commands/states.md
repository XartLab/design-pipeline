---
description: "Render one component in every state it can be in on a throwaway page, with mock data and a switcher."
argument-hint: "<component>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Render one component in every state it can be in on a throwaway page, with mock data and a switcher.

Request: $ARGUMENTS

Deliver: A throwaway page showing each state of the component, the states found in the code, and the one step that removes the page.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Follow `<skill-root>/vendor/interface-discipline/upstream/skills/state-machine/UPSTREAM-SKILL.md`: scope one component, find its states in the code, feed each state at the data boundary and add the switcher. `switcher.md` beside it covers the switcher.
2. Confirm in the browser that every state renders before handing over. Name any state found in the code that the page cannot reach, and why.
3. Leave the page up while the user works on the visuals and re-check every state after each change. Remove it in one step, only when the user says so.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
