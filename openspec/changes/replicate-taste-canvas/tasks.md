# Tasks

## 1. Change records

- [x] 1.1 proposal.md, design.md and the `design-pipeline` spec delta. Closes #431.
- [x] 1.2 `npm run specs:check`.

## 2. Behaviour

- [x] 2.1 `workflows/replicate.cjs`: canvas lookup, the `taste-canvas-script-edited` and
  `taste-canvas-template` findings, the packaged-file failure, and the canvases in the confirmation
  inputs and the web interaction pass.
- [x] 2.2 The extract instruction (`measure.mjs site` and `image` beside `reference extract`, the
  optional canvas), the ask (`show`, question, instruction, why), and `tasteBuild` in the web `BUILD`
  and ui `work` steps.

## 3. Docs and tests

- [x] 3.1 `workflow-web.md#extract`, `stages.md`, `pipeline-reference.md`, `website-cloning.md` and
  `CHANGELOG.md`.
- [x] 3.2 `tests/workflow-replicate.test.cjs` and `writeCanvas` in `tests/helpers/replicate-flow.cjs`.

## 4. Verification

- [x] 4.1 `node --test` on `tests/workflow-replicate.test.cjs`, `workflow-next`,
  `workflow-action-commands`, `workflow-components`, `web-concept-screening`, `reference-extract`,
  `directions-three-sources` and `reference-analysis-entry`.
- [ ] 4.2 `npm test` on the branch stacked on `bundle-ibelick-skills`.
