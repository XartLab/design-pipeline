# Look measurement: a picture's look in CIELAB, and a render against its reference

## Why

A film or a page built from reference stills had no measure of whether it kept their look: the
key, contrast, saturation, warmth and palette were judged by eye, and a remake that came out a
stop darker and greyer than its reference passed every gate. cinecode (sarpstar/cinecode, MIT)
measures reference stills into a look's starting values (`direction.py measure`). The owner asked
to take what fits, for films and front-end work alike, locally (2026-11-19).

## What Changes

- `skill/scripts/look-core.cjs`: `measureLook(file)` for an image, a video (one frame a second, at
  most 60) or a screenshot: key, contrast, chroma, colourful share, warmth, hue spread and a
  five-colour Lab palette. `compareLooks(reference, render)` returns the deltas, the palette match
  and warnings `look-key-off`, `look-contrast-off`, `look-chroma-off`, `look-warmth-off`,
  `look-palette-missing`.
- CLI `look measure --input` and `look compare --reference --input`; `--reference` registered.
- Guide section `picture-checks.md#a-look-against-its-reference`.

The camera-move library cinecode keeps is not added: the motion recipes already carry 20 camera
descriptors (`references/motion-recipes/families/scene.md`). Lemo-Opuscar's style recipes are not
packaged: since its 2.0.0 (2026-11-12) the recipe documents are CC BY-NC 4.0 with a permission
limited to making one's own films, which excludes putting them in a product; the decision about
the earlier MIT revision is the owner's.

## Capabilities

- `design-pipeline`: ADDED `A picture's look is measured in CIELAB and compared with its reference`.

## Reuse

- ffmpeg decoding as in the picture checks; no gate, receipt or schema. Findings are warnings.

## Impact

- New: `skill/scripts/look-core.cjs`, `tests/look-measure.test.cjs`.
- Changed: `cli-core.cjs`, `picture-checks.md`, `SKILL.md`, `package-resources.json`,
  `scripts/test-manifest.json`, `THIRD_PARTY_NOTICES.md`, `CHANGELOG.md`.
