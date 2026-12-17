---
description: "Pick a component or motion library instead of hand-building, with licence and fit."
argument-hint: "<the component or motion you need, and the stack>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Pick a component or motion library instead of hand-building, with licence and fit.

Request: $ARGUMENTS

Deliver: A short list (selected plus up to two alternatives) with licence, install route, dependencies and degradation for each, one recommendation, and the fallback; nothing is installed until the user approves.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Use the passage relevant to this request in `<skill-root>/vendor/emil-skills/upstream/skills/pick-ui-library/UPSTREAM-SKILL.md` before choosing an approach. Apply it within the project's constraints. Distinguish design judgment from measured behavior.
2. Name the need in one phrase and read the stack from the project (`package.json`, `components.json`): framework, UI base, styling. A need that spans several parts goes through `designer-pipeline design-system decompose --query "<brief>" --json` first.
3. Run `designer-pipeline design-system route --query "<the need and stack>" --platform web --json` (`--platform react-native` or `expo` for native). It searches `references/component-source-catalog.json` and returns the selected source and alternatives; exit 2 means blocked.
4. Per candidate report what the route returns, computed: name, mode (package, registry-copy, reference-adaptation), licence and its evidence state, `licenseNotice`, install command, dependencies, `degradation`, `evidenceStatus`. When the pick is Animate UI also read `designer-pipeline skill --reference animate-ui --section pick-the-path`.
5. Judge the fit separately and say it is judgment: does it match the stack, how heavy is the dependency, does its licence allow the use. Recommend one, name the route's `fallback` (build by hand only when every candidate fails the stack or the licence), and ask before installing.

Owner taste: before handing judged items to the owner, run `designer-pipeline taste match --project-root <project> --command pick-library [--component <name>] [--tag <tags>] --json`. Apply each rule to the items it covers and mark them `decided by <rule id>`; hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
