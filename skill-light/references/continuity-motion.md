# Continuity motion

For accordions, disclosures, expandable form sections and any change where content grows, shrinks or
moves to another level. Use it with `choreograph`, which decides order and overlap; this page decides
how the pieces should feel connected. Source: a 2026 post by Kubai (@Kubai087) on continuous UI,
restated here in our own words.

## Expanding

1. Height changes on a non-linear curve: a strong ease-out or a critically damped spring. Never
   linear; a linear height change reads as mechanical.
2. Content revealed by the expansion rides the same momentum. Each new item enters with one of:
   - blur to sharp: `filter: blur(4px)` to `0` with opacity `0` to `1`;
   - a short top-down drift: `translateY(-4px…-8px)` to `0` with opacity.
   Pick one per surface and keep it.
3. Revealed items follow the opening edge in reading order, 30–50 ms apart and non-uniform
   (`choreograph`), and the last one lands before the height settles or with it.
4. The height animation and the first item start together; content never waits for the container
   to finish.

## Collapsing

- Collapse faster than expand (about two thirds of the time).
- Items leave with opacity only, together, at the start; no reverse drift or blur.
- Focus stays on the trigger; nothing inside the collapsed region stays focusable.

## Level changes

When an element changes level or place, for example a large section title becoming the compact
title of a collapsed header:

- Get the first and last frames exactly right (position, size, weight, colour). The eye fills in the
  path; a fully choreographed middle adds cost and rarely reads.
- Implement it as a FLIP or a View Transition between the two states; do not hand-animate every
  intermediate property.
- Keep it short (the project's short duration token, or about 200–250 ms) and skip it under reduced
  motion.

## Check

- Play it at real speed and at 0.25× to see the overlap and the start and end frames.
- Interrupt it: expand, then collapse halfway. It reverses from where it is, without a jump.
- Reduced motion: the section opens and closes at once, with content visible immediately.
- Long content: a section taller than the viewport still opens without the page jumping.
