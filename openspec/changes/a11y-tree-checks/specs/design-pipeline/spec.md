## ADDED Requirements

### Requirement: Accessibility tree checks in the interaction audit

The interaction audit SHALL offer `audit.accessible-name`, `audit.role-match` and `audit.state-announced`, each optional and reported as `not-declared` without its declaration (`declare.a11yTree` for the first two, `declare.announce` for the third).

#### Scenario: A control with no name

- **WHEN** a node in the accessibility tree with a control role that is not ignored has a blank computed name
- **THEN** `audit.accessible-name` SHALL fail naming its selector, and a `within` region that matches nothing SHALL fail.

#### Scenario: An element that acts like a control

- **WHEN** a generic element outside a native control has a click handler, a tabindex of 0 or more or its own pointer cursor, or an element with a control role cannot take focus, or an ARIA state sits on a role that does not expose it
- **THEN** `audit.role-match` SHALL fail with the role the tree reports, and a scroll container, a wrapper of a real control, a disabled element and an item inside a focusable container that carries `aria-activedescendant` SHALL pass.

### Requirement: State changes and messages reach the accessibility tree

`audit.state-announced` SHALL apply each declared state through the state application the room and skeleton checks use, read the tree in each, and put the page back.

#### Scenario: A state the tree does not show

- **WHEN** the tree after the last state does not hold the declared expanded, checked, pressed, selected, busy or disabled value, exposes no such state, or already held it in the first state
- **THEN** the check SHALL fail naming both readings.

#### Scenario: A message nobody hears

- **WHEN** a declared message, after the declared states, has no live region on or above its node, or the nearest politeness set on or above it (an explicit `aria-live`, else the role's default) is off
- **THEN** the check SHALL fail; a message with no node SHALL fail when it is visible and be indeterminate when it is hidden.
