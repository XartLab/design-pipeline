# Film replication: fidelity follows the request, and the reference soundtrack is reused within limits

## Why

Film replicate mode says the reference "is the thing being reproduced", and
`product-film-direction.md` keeps observed facts apart from a proposed adaptation. Nothing says how
faithful the replication is meant to be. "复刻这个" (rebuild it as it is) and "照这个给我的品牌做一个"
(keep its form, change the content) enter the same reference step and get the same handling. Two
failures follow:

- An adapted film carries the reference's words, logo, people or places into the user's brand, or a
  scene whose point only holds for the reference's brand (what its name means, its founding story)
  survives with the user's name pasted on.
- A faithful remake is "improved" with a look the agent brings along (the default warm cream, serif and
  terracotta look `SKILL.md` warns about, or a material world of its own) that contradicts what was
  measured, and the departure is never stated.

Reusing the reference's soundtrack has no rule at all. A remake of a different length stretches the
music until it is audibly wrong, or swaps in other music, and nothing records whether the track may be
reused.

OpenDesign's motion replication guide (nexu-io/open-design, Apache-2.0,
`skills/motion-design/references/replicate.md` at `f9de920748f52f80a5d67a42b158b83b08d699f1`,
2026-10-29) answers both: fidelity follows the request, precedence runs from what was measured to what
the user said to the agent's own taste, and the reference soundtrack is cut at scene boundaries and
retimed within fixed tempo limits. Ideas only: the guide text below is written here, and the limits are
adopted as starting rules.

## What Changes

- Film replicate mode records the request's fidelity in `reference.md`: `faithful` (rebuild the beats,
  timing, copy, composition, palette and motion as they are) or `adapted` (keep beat structure, rhythm,
  motion grammar, composition and palette mood; change only the content the user names). When the
  request does not settle it, the agent asks once before planning.
- Precedence when instructions conflict: the measured reference, then what the user said about it, then
  the agent's own taste. The review lists every intended departure with its reason.
- Adapted films do not carry the reference's words, phrasing, logo, footage, people or places unless the
  user asks to keep them. A scene that only holds for the reference's brand is rewritten in the same
  form for the user's brand, or cut with its time given to a neighbour.
- A faithful film with `referenceAnalysis` sets `parityStrict: true`, so cut, motion and sync departures
  from the reference fail instead of warn; an adapted film keeps them as warnings.
- Reusing the reference soundtrack: only with the user's statement that it may be reused, recorded in
  `sound.assets` (`source: "reference"`, the licence the user gave, `commercialUse` false unless the user
  says otherwise, so the existing audio gate flags it in a commercial film). A different-length film
  cuts the track at the reference's scene boundaries, moved to the nearest quiet point, and changes each
  piece's tempo within 0.8–1.25x for music or 0.95–1.05x when a voice is heard; pieces join with
  20–50 ms crossfades, a 0.15 s fade-in and a fade-out over the last second. A piece that needs more is
  trimmed or padded with its own tail instead of stretched further, and the review names the scenes the
  sound no longer lines up with. A kept voice whose words no longer match the new copy is disclosed.
- No new command, gate, schema or receipt. The guide shows the ffmpeg filters (`atrim`, `atempo`,
  `acrossfade`, `afade`) and the existing `audio master` and `verify audio` steps.

## Capabilities

- `design-pipeline`: ADDED `Film replication records how faithful it is`, `Adapted replication changes
  only the named content`, `A reused reference soundtrack is retimed within limits`.

## Reuse

- The replicate reference step and `reference.md` (`workflow-film.md#reference`), the observed versus
  proposed split in `product-film-direction.md`.
- `referenceAnalysis` and `parityStrict` (change `film-gate-reference-compare`).
- `sound.assets`, `sound.usage` and the audio gate's licence check (`audio-gate.md`), `audio master`.

## Impact

- Guides only: `skill/references/workflow-film.md`, `skill/references/product-film-direction.md`.
- `THIRD_PARTY_NOTICES.md` concept credit; CHANGELOG.
- Stacked on `film-gate-reference-compare` (#229), which adds `referenceAnalysis`.
