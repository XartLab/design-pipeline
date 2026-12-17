---
description: "Product thinking before design: who, the job, what success is, what not to build."
argument-hint: "<the product idea or feature>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Product thinking before design: who, the job, what success is, what not to build.

Request: $ARGUMENTS

Deliver: A one-page product brief: who it is for and under what pressure, the job in plain words, what success looks like (observable), what not to build, the riskiest assumption and the cheapest way to test it.

Judged job: say which findings are judgment; nothing here is measured.

Steps:

1. Read `designer-pipeline skill --reference ux-research-methods --section select-by-question-not-by-fashion` and `designer-pipeline skill --reference stages --section stage-1-guided-design-intake` (the brief fields, reference rating and the form check). Then read `designer-pipeline skill --reference product-principles --section index` and pick the principles (P1 to P20) that bear on this idea; read only those sections.
2. Ask at most four questions in one numbered round, each with your recommendation so the owner can answer yes: who uses it and in what situation; the one job it must do; how we would know it worked; what it must not become. When the owner cannot name the target, offer two or three concrete reference products and take a 1 to 5 rating with a reason each, instead of asking for a description.
3. Write the brief with the Stage 1 fields: Goal, Audience, Visitor mode (`Persuade`, `Operate`, `Read` or `Experience`) with its success condition, Surface, Non-goals, real content ranges, and acceptance checks that someone could observe. Add the riskiest assumption and the cheapest check from `ux-research-methods` (an interview, a prototype, a measured trial). Tag each judgment with the principle it comes from (for example `P11`: a step that changes no decision), so the owner can disagree with the principle rather than the sentence.
4. Mark each line as given by the owner, taken from a reference, or your inference. Do not invent users, numbers or competitors; a missing fact stays a question.
5. Stop and let the owner correct it. Then point to the next command: `/design-pipeline:directions` for the look, or `/design-pipeline:build` for a component. Do not start a build.

Owner taste: before handing judged items to the owner, run `designer-pipeline taste match --project-root <project> --command product [--component <name>] [--tag <tags>] --json`. Apply each rule to the items it covers and mark them `decided by <rule id>`; hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
