# Study a video with existing tools

Choose the source operation before writing a script. Check the project's tools and the
[capability discovery method](open-source-design.md), then use a suitable maintained tool's
native command or API. A new wrapper is unnecessary when its ordinary outputs answer the task.
Execution success does not establish a usable method. A user-rejected trial is excluded from
the current route; retain its failures for debugging instead of automatically retuning or rerunning it.

## Choose the method for the source and required result

The named tools below are examples of callable operations, not a required stack or a closed
candidate list. First identify the needed result: visible-pixel masks, editable filled paths,
stroke centerlines, consistent point correspondences, or object transforms/deformations over time.
Check source geometry, occlusion, later entering objects and actual runtime before choosing.

For flat motion graphics, investigate native contour/centerline tools and reconstruction that
fits a persistent shape with its transforms across frames. A thin line needs an open stroke and
its width when that is the authoring goal; an outlined filled ribbon is a different result.
Confirm whether a stable shape explains the passage. Preserve observed deformation, projection
or unknown motion causes instead of forcing every object into a rigid 2D transform. Prompted
segmentation, point tracking and authoring-assisted methods remain eligible when they meet the
actual target; a failed trial is a reason to return to capability discovery.

Inspect the selected implementation and its real output before adoption. An SVG container may
hold embedded PNGs instead of editable vector paths; independent per-frame paths do not establish
one persistent object. Tracing does not solve temporal identity, and tracking does not recover
authoring geometry. Keep method findings, source mappings, raw failures and acceptance in the
existing task evidence; do not create another selector, analysis backend or default model.

| Source operation | Start with | What still needs inspection |
| --- | --- | --- |
| Separate specified objects and follow visible masks | A method suited to the source and required masks; SAM 2 is one prompted-mask option, SAM 3.1 one discovery candidate when access is available | Inspect actual source/output and prompts for drift, leakage, occlusion and later entering objects; an unchanged model ID does not prove identity |
| Investigate relationships between already specified regions | Optional native RelateAnything image/region prediction below | Inspect spatial ordering and contact/containment counterexamples; region labels and scores do not establish pixel contact, temporal identity or motion |
| Recover editable shapes or stroke centerlines | Investigate native vector authoring/tracing or shape reconstruction suited to filled contours versus thin strokes; test on the actual passage before adopting | Inspect path versus embedded-image output, corners, missing short segments, stroke width, topology and cross-frame consistency |
| Recover object motion and deformation | Investigate correspondence, planar tracking or joint shape/transform fitting according to the visible source | Confirm actual point/object identity, direction changes, occlusion and re-entry; masks or centroid displacement alone do not recover rotation or animation curves |
| Understand phases inside a shot | Existing `reference analyze-video` on a short original-source interval at sufficient cadence | Entry, key poses, direction changes, occlusion and settling; no detected cut does not mean no action |
| Optionally orient across whole-source cuts and candidate ranges | PySceneDetect scene list, frame statistics and HTML image page | Confirm boundaries from source pixels; flashes, camera movement and transitions can mislead detection |
| Store already generated image channels together | Official OpenEXR Python API in the task environment | Check pixel/metadata readback and colour encoding; storage does not perform segmentation or tracking |
| Judge a small question over already inspected text/JSON observations | Optional [Jev decision guidance](typed-decisions.md), using the user-selected working endpoint | Preserve actual protocol/model/usage and errors; native types/probabilities require native evidence, and text does not inspect pixels or grant identity/visual acceptance |
| Adopt evidence for production | Existing reference report, observations and `visual.sourceObservation` | Actual local pixels, confirmed shot/target/property, hashes, coverage and separate visual acceptance |

## One prompted-mask option: SAM 2

For already specified objects and visible masks, use the
[official SAM 2 video predictor](https://github.com/facebookresearch/sam2) and its video example.
Follow the selected revision's [INSTALL.md](https://github.com/facebookresearch/sam2/blob/main/INSTALL.md)
in an isolated task environment. Record the source revision, selected checkpoint/config and
checkpoint hash, runtime and actual inputs; choose the model for the trial rather than setting a
pipeline default. Installation or GPU availability alone does not establish usable masks.

Inspect an actual source frame and use the user's point/box prompt, or choose and record one
from the visible target. Prepare a short sequence in the official predictor's supported input
format, retaining each local frame's mapping to the existing report's decoded source time/index,
frame id and hash. Converted input copies remain derived assets. Use the official API directly:

```python
from sam2.build_sam import build_sam2_video_predictor

predictor = build_sam2_video_predictor(selected_config, selected_checkpoint)
state = predictor.init_state(video_path=prepared_sequence)
predictor.add_new_points_or_box(state, frame_idx=prompt_frame, obj_id=target_id, **inspected_prompt)
for local_frame, object_ids, mask_logits in predictor.propagate_in_video(state):
    masks = mask_logits > 0
```

Supply the explicit task values and point/label or box arguments shown in the official example.
Record the target ID, but do not treat an unchanged model ID as proof of object identity. Inspect
later entering objects and give them their own prompts and IDs when needed. Mark the old target's
departure; do not presume that a similar new object is its reappearance. Inspect the initial mask and source overlays throughout
the sequence, particularly direction changes, touching objects, occlusion and reappearance.
Check identity drift, background leakage and lost regions. Correct prompts on inspected frames
and propagate again when needed; preserve the previous output and unresolved failures. A
successful mask is evidence about visible pixels, not the original artwork's layers, hidden
geometry, true camera motion or visual acceptance. Keep this as a bounded task-local use of the
official predictor; no new pipeline wrapper, backend or plugin is required.

If the gap is discovering later entering matching instances, investigate the official
[SAM 3 / SAM 3.1 detector and tracker](https://github.com/facebookresearch/sam3), not only a
larger SAM 2 checkpoint. Check the current native example, runtime, SAM License and official
checkpoint access before a bounded trial. SAM 3.1 requires authorized checkpoint access; an
access denial or an unrun candidate remains pending. Continue independent source operations
when the user defers access. Installation and published benchmarks do not establish improvement
on flat graphics, thin lines or the current passage.

## One region-relation option: RelateAnything

Use the [official Maelic RelateAnything API](https://github.com/Maelic/RelateAnything/blob/06766fdf56752ca535fc9b971fca99ce563676d0/relsgg/api.py)
to explore relations between already specified regions. This is the open-vocabulary relation
model, distinct from the older SAM/RAM project with the same name. It consumes an image and
caller-supplied boxes, optionally masks; it does not find the regions itself.

The inspected trial uses code revision `06766fdf56752ca535fc9b971fca99ce563676d0` and
the official `maelic/relsgg-vits16plus` weights at revision
`2db90096be5217bdc7a9003c042950f45723d105`. Keep the released checkpoint, matching
text student/tokenizer and calibration together. Record their hashes and runtime in an isolated
task environment; do not bundle weights or set a pipeline model default. Code is AGPL-3.0-only
with its NOTICE attribution terms; the weights retain the separate DINOv3 licence and model card.

Inspect actual original frames and prepare the region annotations before inference. A manual
label names that local-frame region; it is not a tracked ID. Retain exact source frame IDs,
decoded times/index and hashes. Use a PIL RGB image to the native API rather than another
video slicer or detector. For the already downloaded official checkpoint:

```python
import numpy as np
from PIL import Image
from relsgg import RelateAnything

model = RelateAnything.from_checkpoint(checkpoint_path, predicates=selected_predicates,
                                     device="cuda", weights="ema", strict=True, img_size=448)
image = Image.open(source_png).convert("RGB")
boxes = np.asarray(inspected_boxes_xyxy, dtype=np.float32)  # original-image pixels
triplets = model.predict(image, boxes, box_labels=local_region_names, topk=1000)
```

Supply the task's real values and use its suitable device. Labels are display names, not
object-class input. `set_vocabulary` selects different predicate strings without retraining;
retain the previous output when comparing vocabularies. The selected API returns the best
predicate per candidate ordered pair, then ranks those triplets; a large topk does not expose
every predicate logit or prove that an absent relation is false.

Predeclare source-based expectations and counterexamples. Inspect the same source pixels and
regions against actual subject/predicate/object/score outputs, not just a count of returned
triplets. The six-frame trial used a fixed seven-word spatial vocabulary and the native default:
basic ordering was useful discovery material, but frame 61 predicted crown `inside` stairs
under the custom vocabulary and `resting on` under the default despite a visible gap. An open
thin polyline and its broad box convey different containment/contact evidence. Inspect real
masks when the task needs them rather than assuming box relations describe the artwork.

Keep raw scores and calibration settings. A new vocabulary has no inherited per-predicate
threshold guarantee; scores are not measured correctness or pixel contact. A different valid
predicate such as `beside` is not an exact-string failure. These six independently annotated
frames do not demonstrate 120-frame tracking or action understanding; the video demo's box
association is separate from the relation model. Use results as prompts for local inspection,
not production geometry or accepted observed relations. Preserve errors and disagreements in
ordinary task outputs and return to source evidence before adoption.

## One filled-outline option: native Potrace

For high-contrast, nearly monochrome artwork, test the
[official Potrace CLI](https://potrace.sourceforge.net/) on the source before adopting it.
The local study uses the official 1.16 Windows archive with its published checksum and retained
GPL-2.0-or-later licence, outside the packaged skill. Potrace accepts BMP/PNM inputs; when converting
a decoded PNG to RGB BMP, check unchanged dimensions and RGB pixels. Use its native threshold
and inversion controls for the actual foreground/background instead of writing another segmenter.
For the studied light artwork on a dark background, the native command is:

```text
potrace --svg --invert --blacklevel 0.5 --color "#eff6bf" --resolution 96 --output contour.svg source-frame.bmp
```

The displayed colour is task-specific, not a recovered palette. Preserve source time/hash and
input/output mapping, inspect actual rendered paths at the source size, and keep prior settings
when testing a different native tolerance. SVG point units and its viewBox must map correctly to
source pixels; 96dpi keeps this study's intrinsic CSS pixel size equal to the input.

The three-frame study produced filled closed paths without embedded images. This operation
does not recover open stroke centerlines, original layers, semantic object IDs, hidden contours
or motion. Touching regions can be one path; per-frame paths need separate temporal inspection.
Check thin-segment loss, width, rounding and topology before choosing a contour for production.

## Optional multichannel results with OpenEXR

Use [OpenEXR's native Python API](https://openexr.com/en/latest/python.html) when an actual task
needs to store existing RGB, masks or other image channels together. Use the project's suitable
installation or an isolated task environment; record the selected version and wheel hash.
The bounded study uses OpenEXR 3.5.2 and its
[BSD-3-Clause license](https://github.com/AcademySoftwareFoundation/openexr/blob/v3.5.2/LICENSE.md).
Use the supported `OpenEXR.File` API, not the deprecated `InputFile`/`OutputFile` API.
This is an optional derived output, not a packaged dependency, video decoder or analysis backend.

Prepare the actual channels first. For an 8-bit decoded RGB image, `rgb` below is a contiguous
`float32` array of those pixel values divided by 255; `mask_channels` holds named `mask.*`
`uint32` arrays with values 0 or 1. Keep overlapping masks in separate channels. Supply
`source_mapping` from the existing frame/report and mask records, including their hashes, frame
id, decoded times/index and actual prompted labels/model IDs. Serialize precise metadata as a
string rather than losing timestamp precision through a floating-point EXR attribute. Use a
fresh output path and the official API directly:

```python
import json
import numpy as np
import OpenEXR

assert rgb.dtype == np.float32 and rgb.ndim == 3 and rgb.shape[2] == 3
assert np.isfinite(rgb).all() and ((rgb >= 0) & (rgb <= 1)).all()
assert all(name.startswith("mask.") and pixels.dtype == np.uint32
           and pixels.shape == rgb.shape[:2] and ((pixels == 0) | (pixels == 1)).all()
           for name, pixels in mask_channels.items())
channels = {name: np.ascontiguousarray(rgb[..., i]) for i, name in enumerate("RGB")}
channels.update(mask_channels)
header = {"compression": OpenEXR.ZIP_COMPRESSION, "type": OpenEXR.scanlineimage,
          "metadataJSON": json.dumps(source_mapping, ensure_ascii=False, sort_keys=True),
          "colourEncoding": "decoded display-referred normalized RGB; transfer unknown; not scene-linear"}
with OpenEXR.File(header, channels.copy()) as output:
    output.write(output_path)
with OpenEXR.File(output_path, separate_channels=True) as restored:
    assert len(restored.parts) == 1 and set(restored.channels()) == set(channels)
    assert restored.header()["metadataJSON"] == header["metadataJSON"]
    assert restored.header()["colourEncoding"] == header["colourEncoding"]
    for name, pixels in channels.items():
        recovered = restored.channels()[name].pixels
        assert recovered.dtype == pixels.dtype and recovered.shape == pixels.shape
        np.testing.assert_array_equal(recovered, pixels)
```

The constructor wraps values in its supplied channel dictionary as `OpenEXR.Channel` objects;
pass a shallow dictionary copy when retaining the original arrays for comparison.

This example preserves decoded display values; it does not recover the source transfer function,
scene-linear light or HDR. When the actual source has another known encoding, prepare and label
that representation explicitly. [OpenEXR colour guidance](https://openexr.com/en/latest/SceneLinear.html)
requires the reader to know the stored encoding; a viewer's default colour transform may differ.
Keep the current PNG preview unless the actual EXR viewer and colour processing have been checked.

Read back each written frame and check dimensions, channel names/types, pixels and source metadata;
also verify reconstructed 8-bit RGB against the original when using this representation. Record
actual input/output hashes, write/read runtime and disk size in existing task notes. The Python
API loads a frame's pixel arrays into memory, so process one frame at a time. For untrusted EXR
inputs, set the native image/tile size limits before reading and validate the expected channels.
Only save channels the upstream operation actually produced: do not fabricate confidence, flow,
object IDs or hidden layers. A model's stable ID remains a model label, not proven identity.

Retain the strict reference report's PNG `frame.path` and JSON observations/trajectories. Declare
EXR files and their mapping through ordinary task inputs/outputs and existing hashes/invalidation;
do not append an EXR field to the source report or create another receipt. Successful storage
does not certify mask quality, tracked identity, observed motion or Visual Acceptance.

## Rejected tracking and vector trials

TAPNext++ and VTracer are excluded from the current video-analysis recommendations. The user
rejected both after the same-source flat-graphic sequence trial. TAPNext++ drifted and lost
points in both sparse and official-support-point runs; VTracer produced fragmented edges,
thicker lines and a missing region under coarser colour grouping. Their outputs and native
calls remain in the task's historical trial files for debugging, not as a production route.

The user also rejected the current Blender native 2D point-tracking trial: all eight points
were muted or missing by frame 23 in Affine mode and frame 25 in LocRotScale mode, with a
surviving point already matching a wrong repeated corner at frame 21. Exclude this tracking
route from current recommendations; preserve its native rows and overlays without automatic
retuning or reruns. This decision concerns the tested tracking route, not Blender modelling
or rendering. It does not grant acceptance to another shape or motion trial.

Corresponding-point tracking and usable vector reconstruction remain unresolved. Invisible
predictions are not observed geometry or motion; per-frame paths do not establish stable
identities, original layers or animation curves. Do not restore rejected tools because a run
completed or a benchmark looks promising.

## Optional whole-source cut orientation with PySceneDetect

[PySceneDetect 0.7.1 CLI documentation](https://www.scenedetect.com/docs/latest/cli.html)
describes native detection and outputs; its [tagged license](https://github.com/Breakthrough/PySceneDetect/blob/v0.7.1/LICENSE)
is BSD-3-Clause. Verify the selected release and installed command when using another version.
Use the existing installation when suitable. Otherwise prepare an isolated project environment;
this optional tool is not a packaged pipeline dependency. From the project root in PowerShell:

```powershell
uv venv .design-pipeline/video-tools
uv pip install --python .design-pipeline/video-tools/Scripts/python.exe scenedetect==0.7.1
& ./.design-pipeline/video-tools/Scripts/python.exe -m scenedetect version
& ./.design-pipeline/video-tools/Scripts/python.exe -m scenedetect -i reference/original.mp4 -o .design-pipeline/video-scenes-v1 -s stats.csv detect-adaptive list-scenes save-images --width 480 save-html --image-width 320
```

On Unix, use `.design-pipeline/video-tools/bin/python` for that environment's interpreter.
Use a fresh output directory for each trial: statistics files can be overwritten. Version 0.7.1
uses the plain `scenedetect` distribution.

Read `stats.csv`, the generated `*-Scenes.csv` and `*-Scenes.html` in the output directory.
The page's three images per candidate range help locate passages; they cannot establish the
action between them. Adaptive detection compares frame changes with a rolling average. Use
`detect-threshold` when the actual operation is detecting fades to/from black; inspect statistics
and source pixels before changing a detector's threshold. Record the command, version, source
hash and actual output paths in existing task notes.

Use this optional cut index when whole-source orientation needs it. A result with no detected
cuts can still contain several motion phases, target changes or occlusions.
Detector ranges and times are navigation candidates. They do not author confirmed `shots`,
identify objects, recover layers or establish observed motion.

## Inspect the sequence inside a candidate range

Choose the uncertain action from the source or optional scene page and prepare timed frames
from the original video using the existing entry, for example:

```text
designer-pipeline reference analyze-video --path reference/original.mp4 --output .design-pipeline/video-detail-v1 --start 7 --end 8 --fps 30 --max-frames 400
```

Set the interval and cadence for the actual source and question. Use measured source cadence
when necessary, up to the existing 60fps ceiling; retain limitations for faster sources. The
default 4fps overview and candidate context capped at 24fps can miss a short internal action.
Keep each preparation within the 400-frame budget and read `budgetLimited` and `limitations`.
Shorten the interval when it cannot retain the required states; a failed budget remains pending.

Inspect the actual ordered PNG inputs with the host image tool. Describe visible states and
their change before naming a cause: which contour stays stable, which point moves, what becomes
occluded, where a direction changes and what settles. Separate object motion from camera motion
using stable background evidence when available; a moving highlight alone does not establish
rotation or material change. State what the samples do not resolve. Three contact images, a
heatmap or a successful detector run cannot certify a complete action or its easing.

## Adopt only inspected evidence

Keep wheel outputs as discovery material outside the adopted report; masks, point paths and SVGs are derived
outputs, not observed source pixels. Use their times to locate an interval, then rely on the
existing report's decoded `sourcePtsSec`, `sourceFrameIndex`, frame
ids and byte hashes for observations. Do not convert a detector's index divided by nominal fps
into source evidence, especially for variable cadence or nonzero time origins.

Confirm shot bounds and applicable target properties from actual source pixels, and author
observations in the existing report as [reference-spec.md](../references/reference-spec.md#video-content-and-project-analysis)
requires. Local detail reports do not merge themselves into adopted evidence or replace
whole-source coverage. Refresh `videoAnalysis.sha256` after editing the adopted report; preserve
old versions and existing downstream invalidation. If a wheel output is used by a production
task, declare its actual file in ordinary task `inputs`; retain SAM 2 prompts, masks and source
mapping in those ordinary inputs/outputs. Bind source claims through the existing
`visual.sourceObservation` and method guidance through `visual.guides`. Preserve raw failures when
a method is not adopted. A scene CSV or HTML page
cannot substitute for that binding. Structural readiness and Component Conformance do not grant
Visual Acceptance.
