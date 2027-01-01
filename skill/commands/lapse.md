---
description: "Play a motion slowed down and frame by frame, so its timing and curve can be judged."
argument-hint: "<page url or html file, and the trigger>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Play a motion slowed down and frame by frame, so its timing and curve can be judged.

Request: $ARGUMENTS

Deliver: A slow-motion viewer (lapse.html: play at 1x to 0.05x, step by frame, progress plot, contact sheet), the frames, and lapse.json with start, active time, times to 50, 90 and 99 percent, the fastest frame, overshoot, stalls, the declared and fitted curve; the judged questions listed apart.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command lapse [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Run `node <skill-root>/scripts/capture-motion.cjs lapse --url <page> --selector <trigger> --output .design-pipeline/lapse` (the output directory must not exist; `--action hover` for hover, `--targets <n>` for a group, `--fps` to change the 60). It starts the change, pauses every animation it began and seeks them frame by frame, so every frame is exact. With no `--selector` it reads the motion the page holds on load.
2. Read lapse.json. Per element it gives the declared timing (duration, delay, easing, properties), the observed start and active time, the times to reach 50, 90 and 99 percent, the frame with the most travel and where it falls, overshoot, stalls and single-frame spikes, and the standard easing and length nearest the frames. Findings carry their numbers: `lapse.arrives-at-full-speed`, `lapse.stall`, `lapse.spike`, `lapse.overshoot`, `lapse.over-budget`, `lapse.long-tail`.
3. Open `.design-pipeline/lapse/lapse.html` and judge at 0.25x and 0.1x, then once at speed: does movement start on the first frame after the input, does the arrival feel abrupt, is any frame wrong (a flash, a clipped edge, a wrong origin), do the elements read as one gesture. These are judgment and are listed apart from the numbers; read `designer-pipeline skill --reference web-motion --section slowed-frame-by-frame-review` for the method.
4. A `NO_MOTION` stop means the motion is written by script every frame (requestAnimationFrame, canvas, a Rive or Lottie player), which cannot be seeked. Record it as video and read it with `designer-pipeline reference track-video`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
