# Motion composition templates

Nineteen runnable motion films from OpenDesign (`skill/vendor/open-design-motion/`, Apache-2.0,
pinned in `manifest.json`): each is one HTML composition on a GSAP timeline with a guide that names
its scenes, cues, what may be adapted and how its sound is laid out. Use one as a starting
composition or as a worked example of a grammar (kinetic type, data dashboard, UI morph, explainer,
product launch, procedural art), never as a finished film for a brief.

```
designer-pipeline film templates --query "<terms>"      # recipes plus compositions
designer-pipeline film templates --template <id>        # one composition: files, media, rights
designer-pipeline sources fetch --bundle open-design-motion   # soundtracks, images, fonts (about 30 MB)
```

The search result lists compositions under `compositions` beside the recipe templates; ids do not
collide. The detail gives the composition, guide and every file to copy with absolute paths, and
`media.status`: `missing` with the fetch command until the media is downloaded.

## Use one

1. Read the template's guide (`files.guide`). Its scene table names each scene's id in the
   composition's configuration, its length and what may change; its sound section says how the
   track was cut.
2. Run `film scaffold --output <dir>` into an empty directory. It writes the storyboard, notes and
   tunables files, and refuses to write over existing files without `--replace`.
3. Copy `files.shipped` and `files.media` into that directory with their layout relative to
   `files.root` (the detail's `media.root` for media), so the composition finds `assets/` and
   `references/`. Replace the scaffold's `index.html` with the template's `example.html`. Put
   `<script src="tunables.js"></script>` first in its `<head>` if the film keeps tunables, and
   remove the preview bar (`#controls`) and the `data-od-preview-audio` script, which serve
   OpenDesign's own player.
4. Write `storyboard.json` from the guide's scene table: one beat per scene, the same lengths.
5. Replace the copy, brand, people and reference media for the brief (rights below), keeping the
   composition and timing until the owner asks to change them, then run `film check`. Nothing in
   this bundle has passed the pipeline's gates; a copied template is checked like any other film.

Capture: 18 templates register `window.__timelines.main` on a paused GSAP timeline once their fonts
load, which `film capture-timeline` and `film check` read. Each draws the film on a canvas from a
single clock tween, so the timeline shows one procedural driver (`targets: ["object"]`, prop `t`):
the timeline gate cannot see individual elements, and motion is measured from the rendered frames.
When the bundle was imported (2026-11-18), 17 of the 18 captured this way; `superx-audience-growth`
never let the page go network-idle within 150 s, so its capture fails until that is fixed in the copy.
Their handles for a later one-element change are the configuration keys and cue ids
(`tunables.md#change-one-element`). `frames` is a looping CSS poster with no timeline; capture
refuses it, so it is a still or a loop, not a film to check.

## Rights

The code and text are Apache-2.0. Every template except `frames` remakes a film another author
posted (`source.credit`, `source.url`): its `assets/soundtrack.*` is that film's own soundtrack, the
files in `rights.referenceMedia` include crops of it, and its brands, people and copy are the source
film's. None of that is licensed by this package. Study and rebuild with it; replace it before a film
ships, and never ship it in commercial work. Record what you keep in `sound.assets` with
`commercialUse: false` so the audio gate flags it in a commercial film. Fonts keep the OFL notices
beside them. Full notice: `THIRD_PARTY_NOTICES.md` ("nexu-io/open-design (motion composition
templates)").

## Related

- Rebuilding a reference film: `workflow-film.md#reference` (fidelity, precedence) and
  `product-film-direction.md#reusing-the-reference-soundtrack`.
- Comparing the rebuild with its reference: `verify film-render` with `referenceAnalysis`
  (`workflow-film.md`).
- Changing one element of a finished film: `tunables.md#change-one-element`.
