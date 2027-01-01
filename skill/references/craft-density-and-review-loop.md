# Look, Earn, Take Away

Use this in the build stage of a design, after the direction is fixed and before the first full render.
It raises the ceiling of a design, while `qa-checklist.md` and the preflight gates keep the floor.
Nothing here is a quota: a page is not better for carrying more.

## 1. Look before you make

Look at the strongest work that does the same job for the same kind of use, in the world outside this
repository. Start from the owner's kept `samples` and anything they pointed to, then search
([design sources](../tools/design-sources.md)). Open the real thing at full size and use it where you can;
a thumbnail, a memory or a description is not a look. For each work that earns attention, say:

- what leads, and what makes it lead: size, weight, space, colour, position, time. Measure what you can
  reach (`composition capture --url`), and say what you judged by eye;
- what it gave up to be that clear. This is the part that is usually missed;
- what in it comes from its own content and would be wrong here.

Then write into the plan which relationships this design takes, and which it refuses. Borrow relationships
and values, never another brand's assets, copy or code. Stop when another work no longer changes the plan.
A design system held in this repository shows how a system is built; it is not the standard to reach, and
working from it alone ends where everyone else's does. If nothing outside can be opened, say so in the
report instead of describing works you did not see.

## 2. Earned detail

Every visible thing says something the content needs, or helps the hand or the eye do the task. Ask of each
one what would be lost without it. "It adds texture", "it looks finished" and "a good page has one" are not
answers. A detail that only this product could have is worth more than several that any page could wear:
textures, tinted shadows, custom scrollbars, decorative labels and number rolls are the first thing a
generated page reaches for.

Empty space, one plain rule and a system font are finished work when they are chosen. Spend the effort where
the owner will look and touch most: the lead, its type and spacing, the states, the response to a press.

- Structure encodes the content: numbering only for a real sequence, a margin note that adds a fact, a rule
  that separates real groups. Eyebrows, hairlines and small-caps labels on every section are template chrome.
- Material and type serve the direction: no paper texture in a terminal, no display face in a dense table.
- Focus, selection and every other state still have to be visible and deliberate.

## 3. Two-round loop

Render, critique, refine. A single round is a gamble.

1. **Round one.** On a page with a hero, build the first screen alone from the direction and what section 1
   took, render it at 1280 x 800, and critique it cold before the rest exists: the headline, one sentence and the primary
   action are visible without scrolling, and the signature is on that screen. Then build the full page. An app
   screen, dashboard or tool has no hero stage: build it whole.
2. **Render.** Open it in a real browser, capture desktop at 1280px or wider. At 1x, check that the page reads
   at a glance. Then capture two or three 4x close-ups of the hero, the main illustration and key components:
   look for soft edges, broken lines, lines that touch nothing, and surfaces that were meant to carry
   something. A broken region is repaired; a quiet one is left quiet. When a
   direction preview was selected, put it and the build side by side at the same size with `composition compare
   --source <preview.png> --image <build.png>` and check that the selected relationship, its scale, material,
   depth and light did not shrink on the way to the build; recover what shrank before critiquing anything else.
   Scale the preview's blur radii and texture sizes with the resolution, or the build reads flatter than the
   preview. Shrink the capture to 320 px wide as well: if the main read and the reading direction are gone, the
   hierarchy is not strong enough. If motion
   exists, check frames at slow speed for jumps. If no browser is available, read the code and simulate the render.
3. **Critique beside the work you looked at.** Put the render next to the works from section 1 at the same size
   and name where it falls short of them, in things you can point at. You are a poor judge of whether your own
   work is good, and a better one of how it differs, so give no score. Then take four views:
   - *Art director:* which screen is most template-like? Does the hero earn the headline?
   - *Engineer:* what misaligns, overflows, lacks a state, or breaks spacing?
   - *Client:* in three seconds, what is remembered? If nothing, that is a blocker. Can the user start the
     page's task within three seconds? A failed page contract outranks any aesthetic point.
   - *Reader:* squint through the full body text: which passage is hardest, which control is unreadable, what
     texture or low contrast interferes?
4. **Take away.** Go through what is on the screen, one thing after another: hide it, render, look. If nothing
   is lost for the task or the character, it stays out; merge what says the same thing twice. Go on until each
   thing left is missed when it is gone. What the brief asks for, states, focus and accessible names are not
   candidates. In a replicate the reference decides what belongs: skip this step. Then look again: what remains often needs more size or space, not company.
5. **Round two.** Repair what the critique named, worst first. No rebuild and no unrequested redesign.
   Re-render, re-check, then deliver. Tell the owner what you took away (`next --removed`).

If a view finds nothing, say what you compared with; do not invent a finding to fill the place.

## 4. Priority

When time is short: look, then take away, then the critique. The gates (preflight) are never skipped: they
guarantee the floor, and this file is for reaching the ceiling.

## Provenance

The two-round loop, and the earlier borrowing and density rules this file replaced, are adapted concepts from
`qiaomu-design` (`references/craft-loop.md`, MIT, reviewed at commit `ccd9cecb5b1f1e994eebf7bd814f2f0c35fe3bea`).
Wording and constraints here are this repository's own. `codeCopied: false`.

Hero first is adapted from Hallmark's hero stage ([hallmark.md](hallmark.md)). The preview-to-build
comparison and the 320 px read are adapted from the OneShot cut-in workflow of `blender2dkits`
(`workflows/oneshot_cutin`, GPL-3.0-or-later, reviewed at commit `6faf9e93afd9b361fb96353de7bb897e2844d718`);
concepts only, no text or code copied.
