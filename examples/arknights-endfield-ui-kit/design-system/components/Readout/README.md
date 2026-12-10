# Readout

A key reading: a Chinese label with an English caption, a drawn numeral, a unit and a change line.

## Provide

Label, English caption, value string, unit, optional change text and tone (`up`, `down`).

## When to use

For the two to four numbers a screen is about; anything more goes to `StatGrid` or a row.

## States

- The numeral is set at build time as outlines (`inter-extrabold`) at 28px cap height; text alternative in `aria-label`.
- A value that just changed gets one `is-changed` underlay for `dur-flash`, then nothing.

## Don'ts

- Never colour the numeral by sign; the change line carries direction, and only `caution` marks a fall that matters.
- Never loop the flash or animate the digits.
