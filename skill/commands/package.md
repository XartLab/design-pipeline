---
description: "Package finished work to show: a short video, before/after stills and a summary."
argument-hint: "<the work to show, and the before it is compared to>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Package finished work to show: a short video, before/after stills and a summary.

Request: $ARGUMENTS

Deliver: A folder with before and after stills at two widths, a short video when the work is worth one, and a one-paragraph summary whose every number comes from a check output.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command package [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Fix the subject and its before: a component, a page, a PR, a product. Get the before from a git ref or a saved capture (a scratch worktree of the ref; never overwrite the working tree).
2. Make the stills: `designer-pipeline composition capture --composition <page> --output .design-pipeline/package/before-1280 --width 1280 --height 800`, the same for after and at 390 by 844. Put each pair side by side in one `before-after.html` with the changes labelled; the images are the real captures, nothing redrawn.
3. Make the video only when motion or a flow is the point. A short video of a PR or change: use the `animatic` skill (repo 2233admin/animatic) if installed; if not, say so. A product promo or explainer: run `designer-pipeline route --query "<product> launch video" --write --output job-plan.json`, then `next --deliverable film --job-plan job-plan.json`, and follow `designer-pipeline skill --reference product-film-direction --section real-product-material-for-product-promos` (real captures, no invented screens).
4. Export for where it will be shown: `node <skill-root>/tools/export-presets/export-presets.cjs --preset <landscape-16x9|square-1x1|vertical-9x16|pr-inline> --input <capture> --output .design-pipeline/package/<name>.mp4` fits the clip inside the frame without cropping, holds 60 fps, encodes H.264 yuv420p with the index first, then checks the file with ffprobe (exit 2 names each field that differs). Capture at twice the target size where the capture tool allows it, so the downscale stays sharp. Look up the destination's current size limit at the platform when the file is large; none is assumed. Before and after use the same data, viewport, zoom, cursor and input timing, and both start at the same frame. Show input the way a viewer can follow it: a visible cursor on desktop and a touch indicator (a soft dot on press) for mobile captures, moved at human speed; then zoom in on the detail the clip is about rather than leaving it small in a full-screen frame (Emil Kowalski's package-my-work, 2026-11-17).
5. Write the summary: what changed and why in plain words, then each measured result copied from a check output (CLS before and after from `verify shift`, interrupt failures from `verify interrupt`, audit counts from `verify interaction`). A claim with no measurement is left out or marked as the author's view.
6. Hand over the folder and name what was not checked. The owner judges how it looks; nothing here claims Visual Acceptance.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
