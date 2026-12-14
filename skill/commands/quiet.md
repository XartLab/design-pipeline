---
description: "Remove the motion a surface does not need, keeping the changes it must explain."
argument-hint: "<surface or page to calm down>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Remove the motion a surface does not need, keeping the changes it must explain.

Request: $ARGUMENTS

## Focused edit

For a requested local UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Remove the unnecessary delay or movement. Keep state feedback and check that rapid input and reduced motion reach the same end state.
Report the change and what you verified, then stop. Use the full procedure below for a requested audit, specification or broader deliverable. A review alone stays read-only.

## Full procedure

Deliver: Per animation: kept (with its purpose), reduced (old value to new value) or deleted (with the code that waited for it), the cleanup done, and the page re-measured before and after.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Read `designer-pipeline skill --reference animation-opportunity-and-review --section 6-subtract-pass` and, for the visual side, `designer-pipeline skill --reference refine-intents --section quieter`. Name the visitor mode first; quieter means different things for Persuade and Operate.
2. Take the numbers before touching anything: `designer-pipeline verify interaction --page <page.html>` (`audit.motion-properties`, `audit.reduced-motion`) and per trigger `node <skill-root>/scripts/capture-motion.cjs lapse --url <page> --selector <trigger> --output .design-pipeline/lapse-<name>` for active time and, with `--targets`, the start gaps of a group. Over 300 ms, a stagger step over 80 ms or a spread over 300 ms are the measured reduce candidates.
3. Walk the decision tree of the subtract pass for every animation: delete, reduce or keep. Reduce, do not redesign. Check the hazards before each deletion (hidden start states, `transitionend` waits, exits that delay unmount, focus moved after motion, tests that wait for classes).
4. Delete the orphans (`@keyframes`, utilities, presence wrappers, imports) and grep each removed name. Run the same measurements again and report before and after. List two to five animations kept with the purpose that kept them, the badly built ones for `/design-pipeline:review-motion`, and what needs a human on a device.
5. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/skills/remove-animations/UPSTREAM-SKILL.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
