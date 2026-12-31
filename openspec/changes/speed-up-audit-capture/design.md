# Design

## Why a browser per probe and not a page per probe

Pages of one browser share focus, storage and the window that produces frames. A launch takes about 0.2 s against several seconds for a probe, so full separation is cheap, and no probe depends on which one ran before it.

## Why only local files

A development server has state of its own. The view pass presses tabs and switches, so two probes could change what the other reads.

## Why timed probes run alone

Overlay, transition, state-room and layout-shift checks read the clock or single frames. Load from a neighbouring browser could change what they measure.

## Why the resting view is read before the state passes

Forced states and stress rewrite the page. The read happens right after the audit pass, on the same load, when nothing has been pressed or scrolled.

## Why half the cores

With four browsers per probe file on four cores, and four test files at once as in CI, one `verify interaction` capture passed its 60 s limit. Half the cores leaves room for the renderers.
