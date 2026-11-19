# Picture checks

What a viewer sees on a phone, measured on the render or the screenshot with ffmpeg and plain
pixel arithmetic, no model. The same module (`scripts/picture-qc-core.cjs`) serves the film render
gate and the composition gate, so a web page, a poster and a film are held to one ruler. Every
finding carries its `fix`; warnings are review prompts that a deliberate choice may allow
(`film check --allow <code>`, `verify composition --allow <code>`) with the reason in `qa.md`. A
clean result is not visual or creative acceptance.

## On a film render

`verify film-render` and `film check` run these after the cut, motion and sync checks:

| Code | Severity | Measured | Flags when |
|---|---|---|---|
| `picture-too-dark` | warn | mean L* of the middle 70% of the height, 2 samples a second | over 70% of samples under L* 20 and the brightest tenth under L* 35 |
| `ai-palette` | warn | pixels with hue 225-290°, saturation over 0.3, value over 0.18 | over 30% of samples have such a ground on over 40% of the picture |
| `colourless` | warn | pixels with saturation over 0.45 and value over 0.35 | the most colourful tenth of samples has under 6% |
| `blank-stretch` | error | `blackdetect`, then the stretch's middle frame | 0.3 s or more of near black inside the film with nothing over luma 60 on it |
| `one-frame-pop` | warn | every frame, 48 px grey | a frame at least 4 levels from both neighbours while they are within 35% of that of each other |
| `picture-repeats` | warn | one 48x27 grey frame a second | over 10% of seconds show a picture (mean difference under 5) seen 6 s or more earlier; a rest or loop film's return to its opening is not counted |
| `frozen-stretch` | warn | the 10 fps changed-pixel profile | 1.5 s or more with no changed pixel outside a title-hold or brand-hold beat |
| `slow-open` | warn | the first 2 s at 160 px grey, every frame | mean change under 0.5 levels, or two frames in a row under 0.02; not when the first beat is a hold |
| `camera-only-action` | warn | action beats at 4 samples a second, 80 px, blurred | once the best global shift and scale are removed, under 1 level or under 30% of the change remains; beats whose transformation is `camera-move` are skipped |

The render result lists the measures under `picture` (dark share, violet share, colourful tenth,
repeated seconds, pops, blank and frozen stretches, open motion, subject action per beat).

Beside `evidence/contact-sheet.png`, the render writes the same beat midpoints at phone width
(`phone-sheet.png`, 390 px a frame) and at feed-thumbnail size (`thumb-sheet.png`, 160 px): look
at both before showing a draft; type and subject that do not read there do not read for most
viewers.

## On the composition

When `film check` captures the composition, it also shoots three times seeking forward from the
start and again seeking backward from the end. A frame that differs in more than 0.2% of its
pixels fails `seek-nondeterministic`: the renderer seeks frames out of order, so state carried
from earlier frames (`Math.random` or `Date.now` in an update, an accumulator, a one-way flag, a
CSS animation or video on the wall clock) renders differently than it previews.

## On a still (web page, poster)

`verify composition --profile ui|poster` adds `picture-too-dark` (over 70% of the picture under
L* 20 and its brightest tenth under L* 35) and `ai-palette` (over 40% of the picture on the violet
ground) to the composition findings. The `frame` profile leaves them to the film-level checks.

## A look against its reference

```bash
designer-pipeline look measure --input refs/still.jpg
designer-pipeline look compare --reference refs/still.jpg --input out.mp4
```

`look measure` reads an image, a video (one frame a second, at most 60) or a page screenshot in
CIELAB: key (median L*), contrast (L* from the 5th to the 95th percentile), chroma (mean C*ab),
colourful share (C* over 20), warmth (mean b* of the coloured pixels), the hue spread of the
colourful pixels in twelve 30° bins, and a five-colour Lab palette with each colour's share. Use
it to turn reference stills into starting values for a look (the palette dark to light, the key
and contrast to grade toward). `look compare` measures both and warns `look-key-off` (key off by
more than 8 L*), `look-contrast-off` (12), `look-chroma-off` (8), `look-warmth-off` (6 b*) and
`look-palette-missing` (a reference colour holding 10% or more of the frame with no render colour
within 15 ΔE). It works the same on a film render against its reference and on a built page's
screenshot against the reference page's.

## In the storyboard

Sound and ending budgets warn before anything is built:

- `sound-risers-many`: more riser cues than `max(2, round(duration / 30))`.
- `sound-on-every-cut`: with four or more planned cuts, over 70% carry an impact, accent or riser cue within 0.15 s.
- `sound-thin`: a scored film with fewer impact or accent cues than `max(3, round(duration / 4))`.
- `end-card-long`: a film of 90 s or less whose last beat is a hold of more than 4 s.

The numbers come from cinecode's render checks (sarpstar/cinecode, MIT), restated and recalibrated
here.
