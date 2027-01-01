## Why

The build guide pushed agents to add and kept them from looking. Every page had to land at least five of
twelve listed details (texture, tinted shadows, a custom scrollbar, a number roll), which is the look
generated pages share. Borrowing was allowed only from design systems held in this repository. A region with
nothing to see when zoomed was called unfinished. No step took anything away. The taste store could keep
pictures, but only by hand, and the owner's store held fourteen verdicts and none (#301, #450, #525).

## What Changes

- The quota and the menu go. Each detail answers what would be lost without it.
- Before making, the agent looks at the strongest outside work of the same kind and at the owner's kept
  samples, and says what leads, what it gave up, and what would be wrong here.
- The critique is made beside that work and names differences; the agent gives its own work no score.
- After the critique the agent takes away what is not missed, and reports it with the final review
  (`next --removed`, together with the three existing options).
- The picture of the direction the owner takes and of the work they accept is kept with the verdict. It
  stays in the project; only a picture kept with `--keep-sample` travels with a rule.

## Impact

- `skill/references/craft-density-and-review-loop.md`, `taste-rules.md`, `stages.md`, `SKILL.md`.
- `skill/scripts/workflow-core.cjs`, `taste-core.cjs`, `cli-core.cjs`, `workflows/{shared,web,roles}.cjs`.
- No new gate, receipt or store. `--weakest`, `--gave-up` and `--unsure` now also need `--removed`.
