# Tasks

## 1. Change records

- [x] 1.1 proposal.md and the `design-pipeline` spec delta.
- [x] 1.2 `npm exec -- openspec validate film-replicate-fidelity --strict` and `npm run specs:check`.

## 2. Guides

- [x] 2.1 `references/workflow-film.md#reference`: fidelity `faithful` / `adapted`, the one question when unclear, precedence, departures in the review, `parityStrict` for faithful films with `referenceAnalysis`.
- [x] 2.2 `references/product-film-direction.md`: "Reusing the reference soundtrack" with the rights condition, the `sound.assets` record, the cut, tempo, crossfade and fade limits, trimming beyond the limit, the kept-voice disclosure and a working ffmpeg example.
- [x] 2.3 The ffmpeg example runs: a 15 s excerpt of the #192 reference cut at 6.42 s with the second piece at 1.1x gives 14.116 s (expected 14.099 s plus frame rounding).

## 3. Records

- [x] 3.1 `THIRD_PARTY_NOTICES.md`: concept credit to nexu-io/open-design (Apache-2.0) at `f9de920748f52f80a5d67a42b158b83b08d699f1`.
- [x] 3.2 CHANGELOG entry.

## 4. Verification

- [ ] 4.1 `npm test` green.
- [ ] 4.2 One faithful and one adapted film remake run through `next` in replicate mode, checking that `reference.md` records the fidelity and the review lists departures (needs a real brief; not run in this change).
