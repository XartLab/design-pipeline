# Buttons

The accent capsule is the one filled control; the ghost capsule is everything else; an icon button closes.

## Provide

Label; kind `primary` or `ghost`; size default (40px) or `sm` (32px); `disabled`; `aria-busy`.

## When to use

One primary per panel: the action the panel exists for.

## States

- Hover: `accent-strong` (primary) or `panel-raised` (ghost).
- Pressed: 1px down over `dur-press`.
- Focus: 2px `focus-ring`, offset 2px.
- Disabled: `panel-raised` with `ink-dim` (never opacity).
- Loading: `aria-busy` with a turning half ring.

## Don'ts

- Never two primary buttons in one panel.
- Never a primary for a destructive confirmation without the dialog.
