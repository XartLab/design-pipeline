# Layer scene contract

How a layered composition is described so that any renderer can play it: a key visual, a cut-in, a
title card, a HUD panel built from effect stacks, a product film shot. It is the design-side contract
behind [effect-catalog.md](effect-catalog.md); the renderer (CSS, a shader stack, Rive, Lottie, Vello,
Blender) only reads it. Component interaction motion (hover, press, open, springs) stays with the
motion foundation and `motion.md`; this contract is for compositions.

The rules are adapted from the blender2dkits architecture and contract, which proved them on a
Blender 5.3 pipeline; here they are written without Blender.

## One layer model, four slots

Everything on screen is a layer in one ordered stack. A capability enters through exactly one of four
slots and never as a parallel system:

| Slot | Question | Examples |
| --- | --- | --- |
| Source | What does this layer draw? | Image, solid, gradient, shape path, text, SVG, image sequence, video, particles, a shader picture, a 3D scene rendered as one layer |
| Effects | How is it processed? | An ordered list of catalog effects with parameters |
| Drivers | How does it change over time? | Keyframes with explicit easing, springs, stagger, wiggle, loop, follow-path, beat sync, parallax by depth |
| Structure | How is it organised? | Group, nesting, track matte, clip to the layer below, pre-composition with its own clock, adjustment layer, multiplane parallax |

A new tool, plugin or import format maps into these slots (an After Effects glow becomes an effect
entry, a Lottie file a source, a beat grid a driver). If something cannot be written as one of them,
the model is extended once for everyone, not bypassed for one shot.

## Units and directions

- Positions in frame pixels, origin at the top left of the full frame, x right, y down. Every imported
  coordinate system (SVG bottom-left, a renderer with y up) is converted at the boundary.
- Time in frames at a declared frame rate; angles in degrees; blur as Gaussian sigma in output pixels.
- Colours as CSS sRGB code values. Blending happens on those values (normal, multiply, screen, W3C soft
  light) and the result is decoded once at output, so the same numbers match the browser.
- Order is the layer index (`z`), not depth.

## Effect stacks

Each layer or group carries an ordered effect list. Every effect declares its stage (pixel,
neighbourhood or composite, bake) in `effect-catalog.json`; the renderer schedules the passes, the
designer only orders the list. The same list resolves per runtime through `render-runtimes.json`.

## Keys and easing

- A key without a curve is a hard cut. A smooth move names its curve: a CSS easing keyword or
  `cubic-bezier(x1, y1, x2, y2)`, or a spring with its parameters.
- The curve belongs to the segment that starts at that key; the last key's curve has no effect.
- A key call that fits no form or gives a value twice is an error, never a guess.

## The scene describes itself

Every parameter is stored as data on the layer, so the scene can be read back as a table (name, kind,
z, rect, blend, effect stack, keyed parameters with frame ranges, curves as cubic-bezier). Three
operations follow and every renderer integration should offer them:

- **describe**: list the current scene before changing it, so nothing is edited blind;
- **diff**: compare the scene a script built with one a person adjusted by hand, value by value;
- **to-script**: write the adjusted scene back to the source description, so a rebuild keeps the
  manual edits.

## Determinism and acceptance

The same description renders the same pixels. Parameters are plain data (numbers, strings, lists,
maps). Each source, effect and driver comes with a measured check that prints its numbers and fails on
a miss: acceptance is a measurement, and the metric used to tune a value is not the one used to accept
it.

## Provenance

Adapted from 2233admin/blender-2d-kits-beta (`blender2dkits/ARCHITECTURE.md`, `blender2dkits/CONTRACT.md`) at
commit `7a8ed928941167715eb587adea4f5b1e9e55f668`, used under the MIT licence with its owner's agreement
(2026-12-11). Its rule that a technique enters the toolkit only on its second, general use is not
adopted: finished work is folded back into the pipeline at once.
