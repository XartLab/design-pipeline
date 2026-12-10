---
schema: design-pipeline.motion-foundation.v0.1
name: Relay Terminal motion
posture: minimal
primitiveRegistry: design-pipeline.motion-primitives.v1
---

# Relay Terminal motion

## Motion Thesis
Motion only reports. A screen that is watched for a whole shift moves for three causes and nothing else: a value
changed, a state changed, or the user acted. Everything else is still, so the one thing that moves is the news.

## Motion Principles
- Cause 1, a value changed: the number is replaced in place (tabular figures, no shift) and gets one
  `dur-flash` (300ms) underlay of accent at 18% that fades out with `ease-in`. Never loops, never counts up.
- Cause 2, a state changed: the current nav block and the selected tab bar wipe in from the left over
  `dur-bleed` (160ms, `ease-out`); an alert arrives as a hard cut (the row, lamp and word switch in one frame);
  a dialog or toast rises 8px over `dur-toast` and leaves with a hard cut.
- Cause 3, the user acted: hover steps a fill over `dur-hover` (120ms); press moves 1px over `dur-press` (80ms).
- Animate transform, opacity and background only; never layout. Every entrance ends where the static page is.

## Motion Vocabulary
- primitive: reveal.trim-line — the current nav block and the selected tab bar scale in from the left edge
  (`transform-origin: left`) over `dur-bleed`.
- Supporting transitions: the value underlay (`dur-flash`), hover fills (`dur-hover`), press (`dur-press`), the
  dialog and toast rise (`dur-toast`), the loading half ring on a busy button (1 turn per second, the only loop,
  shown only while an action is pending).
- Not measured yet: the reference's own transition grammar (cut points, durations, easing, entrance directions)
  is still to be measured from source clips, tracked in XartLab/design-pipeline#457. Until then this file holds
  only the three causes above; no value here claims to come from the reference.

## Procedural Motion
Disabled. Every duration and curve is a token; no random or physics-driven motion. The demo value tick in
`templates/kit.js` changes data, not motion.

## Runtime Policy
CSS owns every animation and transition; `kit.js` only toggles attributes and classes (`aria-selected`,
`hidden`, `is-changed`, `showModal`). No animation library and no animation loop in JavaScript.

## Reduced Motion
Fallback: under `prefers-reduced-motion: reduce` every animation and transition runs for 1ms once, so wipes,
rises and the value underlay show their end state immediately and the busy ring stops after one step.

## Source Decisions
- Adopted: the three causes and the press/hover timing from the owner's product motion rules (a value change, a
  state change, a direct response; nothing decorative), rebuilt as this kit's tokens.
- Deferred: the reference's transition grammar, pending measurement (#457).
- Rejected: looping glows, scanlines, scramble or count-up numerals, entrance choreography on page load.
