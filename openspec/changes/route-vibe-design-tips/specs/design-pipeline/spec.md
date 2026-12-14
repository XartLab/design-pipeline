## ADDED Requirements

### Requirement: A companion practice hands over to one whole tip

The command router SHALL accept a practice whose basis is `companion`. Such a practice SHALL name
one tip of the installed `kubai-design-tips` skill, and its action SHALL direct the agent to read
that whole file and follow it, including the questions it asks first, its report and its own
check list. The package SHALL NOT contain the tip's text.

#### Scenario: A request names what a tip is about

- **WHEN** the request is "发票号被省略号截掉后看起来都一样，处理文字溢出"
- **THEN** the route is `break` with practice `kubai-text-overflow`, and the action names `tips/029-text-overflow.md` and its demo address

#### Scenario: An effect with no bundled practice

- **WHEN** the request asks for liquid glass, a shockwave glow or a holo card
- **THEN** the owning command is returned with the matching companion practice

#### Scenario: The companion is not installed

- **WHEN** the tip file named by the action is missing
- **THEN** the agent offers the install line from the companion registry and does not improvise the tip

#### Scenario: A malformed companion practice

- **WHEN** a companion practice has no `tip`, or its action does not name that tip's file
- **THEN** the command catalog fails to load
