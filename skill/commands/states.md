---
description: "Render one component in every state it can be in on a throwaway page, with mock data and a switcher."
argument-hint: "<component>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Render one component in every state it can be in on a throwaway page, with mock data and a switcher.

Request: $ARGUMENTS

Deliver: A throwaway page showing each state of the component, the states found in the code, and the one step that removes the page.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command states [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Follow `<skill-root>/vendor/interface-discipline/upstream/skills/state-machine/UPSTREAM-SKILL.md`: scope one component, find its states in the code, feed each state at the data boundary and add the switcher. `switcher.md` beside it covers the switcher.
2. Confirm in the browser that every state renders before handing over. Name any state found in the code that the page cannot reach, and why.
3. Leave the page up while the user works on the visuals and re-check every state after each change. Remove it in one step, only when the user says so.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
