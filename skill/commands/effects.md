---
description: "Pick the visual effects a design needs, then see how each ships on the target runtime: native, composed, shader or baked."
argument-hint: "<what the effects must say, and the target runtime>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Pick the visual effects a design needs, then see how each ships on the target runtime: native, composed, shader or baked.

Request: $ARGUMENTS

Deliver: The chosen catalog effects with parameters, the target runtime or stack, and each effect's level; anything that would be baked in a live component is raised before build.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Read only `designer-pipeline skill --reference effect-catalog --list` and, for compositions, `--reference layer-scene-contract --list`.
2. Choose effects by what they must say on screen, from `effect-catalog.json`; when a reference names a tool's effect ("AE Glow", "Resolve Halation"), find its catalog id in `translations`.
3. Run `node <skill-root>/scripts/effect-runtime.cjs --effects <ids> --runtimes <runtime or stack such as rive-runtime+wgpu>` and report the level of each effect.
4. Record the effects with their parameters, the runtime and the levels in the change's motion.md. An effect that resolves to bake in a live, data-bound component goes to the user: drop it, change the stack, or accept the frozen version.
5. For a component whose states follow data or input, write its interaction contract (`designer-pipeline skill --reference interaction-state-contract --list`) with each transition's effects, and run `node <skill-root>/scripts/check-component-states.cjs --matrix <matrix>`: it reports each transition's effect level and blocks an effect that bakes on a data-driven state.

Owner taste: before handing judged items to the owner, run `designer-pipeline taste match --project-root <project> --command effects [--component <name>] [--tag <tags>] --json`. Apply each rule to the items it covers and mark them `decided by <rule id>`; hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
