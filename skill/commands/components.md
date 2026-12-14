---
description: "Design a component: anatomy, variants, states, sizes and its contract."
argument-hint: "<component>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Design a component: anatomy, variants, states, sizes and its contract.

Request: $ARGUMENTS

## Focused edit

For a requested local UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Prefer a prop, slot or callback in the caller. Extend the component for a missing behavior. Keep the default and one existing caller working. For sorting, verify row identity, the row action and reset. For refresh, keep the filter and exercise retry.
Report the change and what you verified, then stop. Use the full procedure below for a requested audit, specification or broader deliverable. A review alone stays read-only.

## Full procedure

Deliver: A component spec: anatomy, variants, sizes and every state in one matrix, each part bound to tokens, with a preview page of variant x state; then the measured state checks (contrast, focus, hit area, room, fit) with fixes, and judged notes apart.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Find before drawing: read `designer-pipeline skill --reference component-capabilities --section public-lifecycle` and the project's design-system package; reuse an existing component or a catalogued source before designing a new one.
2. Write the spec: parts (container, label, icon, indicator), variants, sizes, and the states it has (default, hover, focus-visible, pressed, selected, disabled, loading, error), each part bound to tokens. One `preview.html` shows every variant in every state, laid out as `designer-pipeline skill --reference design-system-package --section layout` describes.
3. Measure the preview: `designer-pipeline verify interaction --page <preview.html>` checks state contrast and focus rings (`audit.state-contrast`) and hit areas (`audit.target-size`, `audit.control-gap`). In the written probe declare `stateRooms` (the box must not change between states), `scales` for padding and radius, `radiusPairs`, and `metamorphic` (`density-ordered` across sizes, `text-fits` with long labels); run it again with `--probe`. With a package, also `designer-pipeline design-system check --project-root .`.
4. Report the spec and preview, the measured results with fixes, then judged notes (too many variants, naming, two variants that should be one).
5. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/ui-cheatsheet.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
