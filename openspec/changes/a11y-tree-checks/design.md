# Design

## Measurements

- The tree is read once per viewport at rest, after the state passes and the keyboard walk. Every
  element in scope is tagged with its index, `DOM.getFlattenedDocument` maps protocol nodes to the
  tags, `Accessibility.getFullAXTree` gives roles, names and properties, and the tags are removed.
  `getEventListeners` on `body` with depth -1 reports the click, mousedown, mouseup, pointerdown and
  pointerup listeners by node. A page call reads the facts of the elements that might be controls.
- `audit.accessible-name`: every node that is not ignored and has a control role (button, link,
  checkbox, radio, switch, tab, menuitem and its variants, textbox, searchbox, combobox, slider,
  spinbutton, option, treeitem) needs a non-blank computed name. An ignored node is not reached by a
  screen reader and is not judged.
- `audit.role-match`: a generic or none node that is not a native control or inside one fails when it
  has a click handler, a tabindex of 0 or more, or its own pointer cursor, unless it is a scroll
  container (tabindex 0 is how a keyboard scrolls it) or holds a real control (a wrapped card).
  A node with a control role that is not native, not focusable and not disabled fails, unless it sits
  inside a container that can take focus and carries `aria-activedescendant` (even empty): the
  container holds focus for its items. An ARIA state attribute (expanded, pressed, checked, selected)
  on a role that does not support it fails.
- `audit.state-announced`: `inStates` (shared with the room and skeleton checks) is now awaited, so
  its `read` may call the tree. The driver exposes `window.__dpAxRead`; the page marks the element
  for one read, and the reader takes `DOM.querySelector` and `Accessibility.getPartialAXTree`. An
  `expect` entry compares the last state with the declared value and fails when the first state
  already has it. A `message` entry is live when the nearest node, its own or an ancestor, that sets a
  politeness says something other than off: the element's `aria-live` (from `DOM.describeNode`, since
  the tree reports only regions that are on), else the tree's `live` property, else the role default
  (status and log polite, alert assertive, timer and marquee off). An explicit value wins over the
  role, and an off region stops a live ancestor.
- Elements are tagged with a temporary `data-dp-a11y` attribute, and every such attribute is removed
  afterwards; a page's own use of that attribute is not supported. Shadow roots (open or closed) and
  iframes are not tagged, so their elements are not judged.

## Decisions

- All three are optional: a core check would judge every existing page, and a name or role fix
  changes markup the owner has to decide. `declare.a11yTree` serves two codes, as `bodyText` does.
- A bare in-page call has no reader, so `audit.state-announced` is indeterminate there with the fix
  that names the driver; through `verify interaction` it always has one.
- A hidden message is indeterminate (declare the states that show it); a visible but aria-hidden one fails.

## Result classes

Measured: the three checks. Visual: not verified.
