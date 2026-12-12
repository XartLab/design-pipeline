# Tasks

## 1. Change records

- [x] 1.1 proposal.md, design.md and the `design-pipeline` spec delta.
- [x] 1.2 `npm run specs:check`.

## 2. Behaviour

- [x] 2.1 `reference-evidence-core.cjs`: the optional `footage` block (`validateFootage`), its
  comparison with the adopted video analysis report (`footageBlocker`) and the `footage-invalid`
  reason of `reference check`. `reference-evidence.schema.json` publishes the shape.
- [x] 2.2 `workflows/replicate.cjs`: the `reference-footage-missing` finding, `footage-invalid` as an
  extract blocker, the video sentence of the extract instruction and `footage` in the owner's ask.

## 3. Docs and tests

- [x] 3.1 `ibelick-skills.md` ("extract-taste from a video"), `workflow-web.md#extract`, `stages.md`,
  `pipeline-reference.md`, `reference-spec.md` and `CHANGELOG.md`.
- [x] 3.2 `tests/workflow-replicate.test.cjs` and `writeVideoEvidence` in
  `tests/helpers/replicate-flow.cjs`: a video with ranges passes, a video without footage fails with
  the fix, whole-video ranges without a reason fail, the frame rate is the one ffprobe reads, an
  image reference is unaffected.

## 4. Verification

- [x] 4.1 `node --test` on `tests/workflow-replicate.test.cjs`, `reference-analysis-entry`,
  `reference-video`, `workflow-next`, `workflow-action-commands`, `composition-structure`,
  `pending-source`, `round-two-findings` and `coderabbit-findings`.
- [ ] 4.2 `npm test` on the branch stacked on `replicate-taste-canvas`.
