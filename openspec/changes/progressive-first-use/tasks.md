# Tasks

## 1. Change records

- [x] 1.1 proposal.md and the `design-pipeline` spec delta.
- [x] 1.2 `npm exec -- openspec validate progressive-first-use --strict`.

## 2. Behaviour

- [x] 2.1 `initState` default tier `quick` (`standard` with a bound Stage 0 plan); start ask wording.
- [x] 2.2 `raiseTier` and `next --tier` on an existing project; `raise` on done below full.
- [x] 2.3 `raiseTier` records `added` and `reopened` stage ids; `next` holds them until recorded after the raise (gate pass, `decide` stamp in `state.recordedAt`, or stage `evidence` files); ui/web raised to full wait for an `openspec/changes/<id>/` directory.

## 3. Documentation and tests

- [x] 3.1 SKILL.md no-request reply and the start-light ladder.
- [x] 3.2 `docs/skills/index.html`, linked from README and docs/README.
- [x] 3.3 Tests: default tier, raise keeps decisions and never lowers, job-route note.
- [x] 3.4 Tests: raised quick edit redoes cut/render/check/review under a new style; completed standard ui raised to full asks for OpenSpec; every stage can be re-recorded after a raise.
