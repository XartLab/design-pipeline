# Tasks

- [x] 1.1 proposal, design and spec delta.
- [x] 2.1 `skill/scripts/taste-core.cjs` and the `taste verdict|distill|match|delete|check` CLI subcommand.
- [x] 2.2 `tests/taste-rules.test.cjs` with the fixture `tests/fixtures/taste-rules/` (store, validation, distill input and output contract, matching, provenance, deletion, CLI).
- [x] 3.1 `references/taste-rules.md`; `anti-slop-review.md` section `multi-model-critique`.
- [x] 3.2 `commands.json`: Owner taste step for judged commands via `build-commands.cjs`, `review` critique step, `learn` through the store; generated commands rebuilt.
- [x] 3.4 Review follow-up: no approval round; `.gitignore` exception and `sharing` report; DESIGN.md Do's and Don'ts block; `decide` verdicts with source `decide` (`tests/workflow-next.test.cjs`); Owner taste step only for make, stress and review commands; hand edits kept with a diff against the validated words.
- [x] 3.5 PR review follow-up: component casing ignored for rule identity and reversals; a rule that fails validation can be deleted; `--artifact` contained to the project (`tests/taste-rules.test.cjs`).
- [x] 3.3 CHANGELOG, package-resources, test-manifest. Checks: `tests/taste-rules.test.cjs`, `tests/commands.test.cjs`, `tests/job-route.test.cjs`, `tests/ablation-eval.test.cjs`, `npm run change-record:check`, `openspec validate taste-rules --strict`.
