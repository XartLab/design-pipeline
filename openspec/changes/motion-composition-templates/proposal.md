# Motion composition templates: OpenDesign's 19 motion films as fetched-on-demand starting compositions

## Why

`film templates` answers with recipes: a grammar, parameters and a motion plan, never a composition
that runs. An agent rebuilding a kinetic-type reel, a data dashboard or a UI morph starts from an
empty `index.html` every time, and has no worked example of a whole film built the way the pipeline
asks (one configuration holding scenes and cues, a paused GSAP timeline registered as
`window.__timelines`, a sound map).

OpenDesign (nexu-io/open-design, Apache-2.0) ships 19 such films under
`plugins/_official/examples/motion-*`, each one HTML composition with a guide naming its scenes, cues,
what may be adapted and how its sound was cut. The owner asked to absorb them as they are, including
their third-party media, as reference material (2026-11-18).

## What Changes

- New partial vendor bundle `skill/vendor/open-design-motion/` imported by
  `scripts/import-open-design-motion.cjs` at the reviewed commit
  `5a0c47777975ddb91d09c1c16b423a3ef74bf572` (the revision the brand design systems already follow).
  The package ships the 109 text files (guides, compositions, manifests, sound maps, scripts, licences:
  1.78 MB); `sources fetch --bundle open-design-motion` downloads the other 245 files (soundtracks,
  images, fonts, minified libraries: 29.8 MB) from the pinned commit into the user cache and checks
  each by size, Git blob id and SHA-256. `skills/motion-design/SKILL.md` and
  `references/replicate.md` come along as the authoring guide; `SOURCES.md` is not taken.
- The manifest (`design-pipeline.motion-template-source.v1`) indexes each template: id, title,
  summary, tags, composition, guide, length, size, soundtrack, its credited source film and its
  rights (`code: "Apache-2.0"`, `referenceMedia`, `referenceMediaCommercialUse: false`).
- `film templates --query` lists matching compositions under `compositions` beside the recipe
  templates; `film templates --template <id>` with a composition id returns `status: "composition"`
  with the composition, guide, every shipped and media file to copy, whether the media is downloaded,
  the upstream revision and the rights note.
- `skill/references/motion-composition-templates.md`: how to copy one into a scaffolded project,
  what the capture sees (18 register a paused timeline driven by one clock tween; `frames` is a CSS
  loop), and the rights.
- Registered like the other fetched bundles: `sources.lock.json` (`kind: fetched-on-demand`),
  `npm run sources:import:open-design-motion`, the doctor download list, the `vendor-cache.cjs`
  partial schemas, `fetch-sources.cjs` verification, `.gitattributes` (upstream bytes kept as they
  are), `skill/vendor/README.md`, `package-resources.json`, `THIRD_PARTY_NOTICES.md`.
- No gate, receipt or render step. The pipeline never runs a template in place; a copied composition
  is checked by the project's own `film check`.

## Rights

Each template except `frames` remakes a film another author posted. Its `assets/soundtrack.*` is that
film's own soundtrack, the images in `rights.referenceMedia` include crops of it, and its brands,
people and copy come from the source film. The upstream licence cannot license that material and the
package grants nothing for it: it is kept for study and reconstruction, marked
`referenceMediaCommercialUse: false`, and a film that keeps any of it records it in `sound.assets`
with `commercialUse: false`, so the audio gate flags a commercial film.

## Capabilities

- `design-pipeline`: ADDED `Motion composition templates are fetched on demand and opened by film templates`.

## Reuse

- Partial bundles and the user cache (`vendor-cache.cjs`, `fetch-sources.cjs`, `sources.lock.json`),
  as for `design-direction-library` and `brand-design-systems`.
- `film templates` and the recipe library (`skill/tools/prompt-motion/library.cjs`); a composition
  id is tried only after the library reports `TEMPLATE_UNKNOWN`, so recipe ids keep their meaning.
- The component-source catalog keeps excluding reference-material bundles (as for the direction
  library), so the templates do not become a second record for nexu-io/open-design.
- `film scaffold`, `film check`, `sound.assets` and the audio gate's licence check.

## Impact

- New: `scripts/import-open-design-motion.cjs`, `skill/scripts/motion-template-core.cjs`,
  `skill/vendor/open-design-motion/`, `skill/references/motion-composition-templates.md`,
  `tests/motion-templates.test.cjs`.
- Changed: `skill/scripts/cli-core.cjs` (`film templates` merges compositions; the recipe library
  `skill/tools/prompt-motion/library.cjs` stays self-contained), `skill/scripts/vendor-cache.cjs`,
  `skill/scripts/fetch-sources.cjs`, `skill/scripts/doctor-report.cjs`, `scripts/qa.cjs`,
  `sources.lock.json`, `package.json`, `.gitattributes`, `skill/vendor/README.md`,
  `skill/references/package-resources.json`, `THIRD_PARTY_NOTICES.md`, `CHANGELOG.md`.
- Release zip: text only (about 1.8 MB more); the media stays out of the package.
