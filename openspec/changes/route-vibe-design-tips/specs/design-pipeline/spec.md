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

### Requirement: The guide gives every companion tip a page

The command guide SHALL have a Vibe Design Tips section with one page per companion practice. A page SHALL show a before/after comparison built from the values the tip states, then the tip's prompt, then the request that routes to it. The comparison's title and request SHALL route to that companion practice, and its explanation SHALL say which part of the tip it leaves out.

#### Scenario: Opening a tip

- **WHEN** a reader opens a tip's page
- **THEN** the comparison, the prompt or its headings, and the request are shown in that order

#### Scenario: The full text is not installed

- **WHEN** the git-ignored prompt file written by `scripts/build-tip-pages.cjs` is absent
- **THEN** the page shows the tip's section headings and where the text is installed, and no tip text is read from the repository

### Requirement: A tip page shows the author's own demo when it is on the machine

`scripts/fetch-tip-demos.cjs` SHALL copy each numbered tip's demo page and the files it loads from vibedesign.tips into git-ignored paths. A tip page SHALL show that copy above the comparison when it is present, and SHALL read nothing of it from the repository.

#### Scenario: The demos were fetched

- **WHEN** the reader opens a tip whose demo copy is on the machine
- **THEN** the original demo plays at the top of the page, followed by the comparison, the prompt and the request

#### Scenario: A fresh checkout

- **WHEN** the demo copies are absent
- **THEN** the page shows the comparison, the prompt or its headings, and the request, with no network request

### Requirement: A tip comparison plays by itself

A tip comparison SHALL start without a click and repeat while it is on screen and the reader is not using it. It SHALL offer at least one control that changes the result in place, and SHALL stop moving by itself when the reader turns motion off on the page.

#### Scenario: The reader takes over

- **WHEN** the reader moves a control or uses the comparison
- **THEN** the loop waits until they have been idle for a few seconds

#### Scenario: Motion turned off

- **WHEN** the reader turns motion off on a tip page
- **THEN** nothing on the comparison moves by itself, each effect shows its reduced form, and the choice holds on the next page

#### Scenario: A comparison finishes or is left

- **WHEN** an animated comparison has settled, or the reader leaves its page
- **THEN** it requests no further animation frames
