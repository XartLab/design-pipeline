---
description: "Motion for native mobile apps (Rive or Lottie runtimes, platform springs) that matches the web version."
argument-hint: "<the motion and the platform: iOS, Android, Flutter or React Native>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Motion for native mobile apps (Rive or Lottie runtimes, platform springs) that matches the web version.

Request: $ARGUMENTS

Deliver: The motion translated from the web tokens (platform constants generated from one token file), the runtime choice with effect levels, the live reduced-motion branch, and a web and native parity table from lapse.json and track-video.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command native-motion [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Use the passage relevant to this request in `<skill-root>/vendor/emil-skills/upstream/skills/animate-expo/UPSTREAM-SKILL.md` before choosing an approach. Apply it within the project's constraints. Distinguish design judgment from measured behavior.
2. Read `designer-pipeline skill --reference native-motion --list`. The decision (purpose, budget, curve, duration, interruption) is the web one, from `designer-pipeline skill --reference animation-thinking --list`; if it is not made yet, run `/design-pipeline:motion` first.
3. Pick the runtime by the table in the guide: the platform's own animation for ordinary state changes, Rive for state-driven or data-bound pieces, Lottie or dotLottie for a linear designed timeline. For any effect beyond that, run `node <skill-root>/scripts/effect-runtime.cjs --effects <ids> --runtimes rive-runtime` (or `lottie-thorvg`) and raise anything that resolves to bake in a live component before building.
4. Generate the platform constants from the project's motion tokens (cubic Beziers and springs per the translation table) instead of retyping them, and write a test that each constant equals its token. Implement the reduced-motion branch for the platform's flag, read live, with the end state for a Rive or Lottie player.
5. Measure parity: read the web motion with `node <skill-root>/scripts/capture-motion.cjs lapse`, record the same interaction on a device at 60 fps and follow the element with `designer-pipeline reference track-video --path <video> --output <new-dir> --frames <a-b> --track <name=x,y,w,h>`, then fill the guide's parity table (active time within a frame, same easing family, distance within 2 px).
6. Report the translation, parity and reduced-motion tests apart from the judged parts (how the spring feels, whether a Rive or Lottie asset matches the web art, whether the reduced version still explains the change).

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
