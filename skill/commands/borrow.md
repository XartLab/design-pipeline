---
description: "Borrow how a named practitioner thinks about a problem, from their published work."
argument-hint: "<a person or studio, and the problem to think through>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Borrow how a named practitioner thinks about a problem, from their published work.

Request: $ARGUMENTS

Deliver: A table of three to seven principles in our words, each with its source link and what in the source supports it, mapped to a pipeline check or a named judgment; plus the source list and what was not found.

Judged job: say which findings are judgment; nothing here is measured.

Steps:

1. Take the name and the problem in one line each. If the name could mean several people, ask which. Use only the person's or studio's own published work: their site, essays, talks and interviews, open repositories and docs. Paid courses, leaked material and second-hand summaries are out; a summary may only point to a primary source.
2. Gather with web search, then open and read each source (do not work from snippets). Keep four to ten, with title, URL, date and the date you read it. If too little is public, say so and stop at what exists.
3. Distill three to seven principles in our own words. Each cites the source URL and the passage that supports it. A direct quote is a short phrase in quotation marks (at most about 15 words); everything else is paraphrase. A principle no source states is dropped, or marked `inferred` with the sources it was inferred from. Never write that the person said or believes something no source shows.
4. Map each principle to one thing in the pipeline: a measured check (name the command, such as `verify interaction`, `verify interrupt`, `verify shift`), a guide section (`designer-pipeline skill --reference <name> --section <heading>`), or a judgment to apply, labelled as judgment. A principle with no honest mapping is listed as unmapped.
5. Present the table and the source list and stop. Write a principle into the project's rules only when the user approves it (`/design-pipeline:learn`), citing its source; copy none of their text into the repository.

Owner taste: before handing judged items to the owner, run `designer-pipeline taste match --project-root <project> --command borrow [--component <name>] [--tag <tags>] --json`. Apply each rule to the items it covers and mark them `decided by <rule id>`; hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
